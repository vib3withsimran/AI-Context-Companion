import { browser, defineBackground } from '#imports';
import {
  DEFAULT_STREAM_DIAG,
  claudeOrgPinnedItem,
  claudeOrgsItem,
  streamDiagItem,
  eventsItem,
  getSettings,
  getUsageEngineState,
  sessionsItem,
  settingsItem,
  updateBannerItem,
  usageEngineItem,
  usageLockItem,
  usageWasActiveItem,
  warnedItem,
} from '@/lib/storage';
import { pickClaudeOrg } from '@/lib/claude-org';
import {
  computeGeminiUsageView,
  detectGeminiAccountSlot,
  geminiUsageUrlForSlot,
  getGeminiUsageState,
  getGeminiUsageTabSlot,
  isGeminiUsagePath,
  mergeGeminiUsageSnapshot,
  mutateGeminiUsage,
  reconcileGeminiAccount,
  sanitizeGeminiWindows,
} from '@/lib/gemini-usage';
import { SITE_URLS } from '@/lib/site';
import { detectProvider, PROVIDER_IDS, PROVIDERS } from '@/lib/providers';
import { usageFor } from '@/lib/usage';
import { improvePrompt } from '@/lib/improve';
import {
  clearCodingSnapshot,
  codingCheckpointOfferedItem,
  getCodingSnapshot,
  pruneExpiredCodingSnapshots,
  saveCodingSnapshot,
} from '@/lib/coding/storage';
import { versionArtifacts } from '@/lib/coding/versioning';
import type { CodingSnapshot } from '@/lib/coding/types';
import {
  computeBucketView,
  getOrCreateAccount,
  ingestReadings,
  parseUsage,
  recordTurnEvent,
  redactSchema,
  resolveAccountKey,
} from '@/lib/usage-engine';
import type { LimitWarning, ProviderId } from '@/lib/types';
import type { BucketReading, ComputedBucketView, TurnEvent, UsageEngineStorage } from '@/lib/usage-types';

const WEEK = 7 * 24 * 3_600_000;
const MAX_RESET_BOUND_MS = 8 * 24 * 3_600_000;
const LOCK_TTL_MS = 15_000;
let lastSchemaReport: unknown = null;
let lastStreamIngestAt = 0;

function formatLocalReset(resetsAt: number | null): string | null {
  if (!resetsAt) return null;
  try {
    const d = new Date(resetsAt);
    const diffMs = resetsAt - Date.now();
    const timeStr = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' }).format(d);
    if (diffMs <= 0) return `Resets at ${timeStr}`;
    const mins = Math.round(diffMs / 60000);
    const hrs = Math.floor(mins / 60);
    const rem = mins % 60;
    const dur = hrs > 0 ? `${hrs}h ${rem}m` : `${rem}m`;
    return `Resets at ${timeStr} (in ${dur})`;
  } catch {
    return null;
  }
}

async function fetchJsonWithTimeout(url: string, timeoutMs = 10_000): Promise<Response> {
  const ac = new AbortController();
  const id = setTimeout(() => ac.abort(), timeoutMs);
  try {
    return await fetch(url, {
      method: 'GET',
      credentials: 'include',
      headers: { Accept: 'application/json' },
      signal: ac.signal,
    });
  } finally {
    clearTimeout(id);
  }
}

/**
 * Serialize every read-modify-write of the usage engine state.
 * Turn recording, stream readings, endpoint syncs and UI ingests all run in this worker; without a queue,
 * two of them can read the same old state and the later write silently erases the earlier one
 * (for example a just-recorded turn or a fresh provider reading).
 */
let engineChain: Promise<unknown> = Promise.resolve();
function mutateEngine(fn: (state: UsageEngineStorage) => UsageEngineStorage): Promise<UsageEngineStorage> {
  const run = engineChain.then(async () => {
    const next = fn(await getUsageEngineState());
    await usageEngineItem.setValue(next);
    return next;
  });
  engineChain = run.catch(() => undefined);
  return run;
}

async function saveOrgs(orgs: Array<{ id: string; label: string; plan?: string | null }> | undefined) {
  if (!orgs?.length) return;
  await claudeOrgsItem.setValue(orgs.map((o) => ({ id: o.id, label: o.label, plan: o.plan ?? null })));
}

const MIN_SYNC_GAP_MS = 20_000;
let lastSyncAttemptAt = 0;

/**
 * Fetch Claude quota via opt-in internal endpoint with single-flight lock and backoff.
 * The organization is chosen deliberately (user pin > organization claude.ai is using > last synced > chat-capable),
 * never blindly `orgs[0]`, because each organization reports different usage.
 */
async function syncClaudeEndpoint(force = false): Promise<{ ok: boolean; error?: string }> {
  const settings = await getSettings();
  if (!force && !settings.claudeEndpointOptIn) {
    return { ok: false, error: 'Auto-sync disabled' };
  }

  const now = Date.now();
  const lockTs = await usageLockItem.getValue();
  if (!force && lockTs && now - lockTs < LOCK_TTL_MS) {
    return { ok: false, error: 'Sync already in progress' };
  }
  if (!force && now - lastSyncAttemptAt < MIN_SYNC_GAP_MS) {
    return { ok: false, error: 'Throttled' };
  }

  const state = await getUsageEngineState();
  if (!force && state.backoffUntil && now < state.backoffUntil) {
    return { ok: false, error: 'Backing off after recent rate limit or server error' };
  }

  await usageLockItem.setValue(now);
  lastSyncAttemptAt = now;

  const setBackoff = (attempts: number, delayMs: number) =>
    mutateEngine((s) => ({ ...s, backoffAttempts: attempts, backoffUntil: Date.now() + delayMs }));
  const clearBackoff = (s: UsageEngineStorage): UsageEngineStorage => ({
    ...s,
    backoffAttempts: 0,
    backoffUntil: undefined,
  });

  try {
    const pinned = await claudeOrgPinnedItem.getValue();
    const sticky = state.activeAccountKey && state.activeAccountKey !== 'default' ? state.activeAccountKey : null;

    // 1. Prefer same-origin fetch from an open claude.ai tab (avoids MV3 service-worker cookie/Cloudflare blocks)
    try {
      const claudeTabs = await browser.tabs.query({ url: '*://claude.ai/*' });
      for (const t of claudeTabs) {
        if (!t.id) continue;
        const tabRes: any = await browser.tabs
          .sendMessage(t.id, { type: 'SYNC_CLAUDE_SAME_ORIGIN', pinnedOrgId: pinned, stickyOrgId: sticky })
          .catch(() => null);
        if (tabRes?.schemaReport) lastSchemaReport = tabRes.schemaReport;
        if (tabRes?.ok && Array.isArray(tabRes.readings) && tabRes.readings.length > 0) {
          await saveOrgs(tabRes.orgs);
          await mutateEngine((s) => clearBackoff(ingestReadings(s, tabRes.readings as BucketReading[], Date.now())));
          return { ok: true };
        }
        if (tabRes?.ok && tabRes.shape === 'empty') {
          await saveOrgs(tabRes.orgs);
          return { ok: true };
        }
      }
    } catch { /* fall back to background fetch */ }

    // 2. Background fetch fallback (uses credentials: 'include', no cookies permission needed)
    const orgRes = await fetchJsonWithTimeout('https://claude.ai/api/organizations');
    if (orgRes.status === 401 || orgRes.status === 403) {
      await setBackoff(1, 15 * 60_000);
      return { ok: false, error: 'Not signed in to claude.ai' };
    }
    let pick = pickClaudeOrg(null, []);
    if (orgRes.ok && (orgRes.headers.get('content-type') || '').includes('application/json')) {
      pick = pickClaudeOrg(await orgRes.json(), [pinned, sticky]);
    }
    await saveOrgs(pick.orgs);
    const orgId = pick.id;
    if (!orgId) return { ok: false, error: 'No Claude organization found' };

    const usageRes = await fetchJsonWithTimeout(`https://claude.ai/api/organizations/${orgId}/usage`);

    if (usageRes.status === 401 || usageRes.status === 403) {
      await setBackoff(1, 15 * 60_000);
      return { ok: false, error: 'Session unauthorized — please visit claude.ai' };
    }

    if (usageRes.status === 429 || usageRes.status >= 500) {
      const attempts = (state.backoffAttempts ?? 0) + 1;
      await setBackoff(attempts, Math.min(30 * 60_000, 30_000 * Math.pow(2, attempts - 1)));
      return { ok: false, error: `HTTP ${usageRes.status} — backing off` };
    }

    if (!usageRes.ok) {
      return { ok: false, error: `HTTP ${usageRes.status}` };
    }

    const data = await usageRes.json();
    const parsed = parseUsage(data, orgId, Date.now());
    lastSchemaReport = {
      shape: parsed.shape,
      unknownKeys: parsed.unknownKeys,
      orgCount: pick.orgs.length,
      orgPick: { reason: pick.reason, ambiguous: pick.ambiguous },
      schema: redactSchema(data),
    };
    const readings = parsed.buckets;
    if (readings.length === 0) {
      if (parsed.shape === 'empty') {
        // Free plan or idle account with all-null fields and empty limits[] — valid, not schema drift
        return { ok: true };
      }
      // Schema drift protection: mark error without wiping existing anchor
      await mutateEngine((s) => {
        const acc = getOrCreateAccount(s, orgId);
        return {
          ...s,
          accounts: { ...s.accounts, [orgId]: { ...acc, lastError: 'Schema drift: unrecognized usage response shape' } },
        };
      });
      return { ok: false, error: 'Unrecognized response shape' };
    }

    await mutateEngine((s) => clearBackoff(ingestReadings(s, readings, Date.now())));
    return { ok: true };
  } catch (e: any) {
    return { ok: false, error: e?.message || 'Network error' };
  } finally {
    await usageLockItem.setValue(0);
  }
}

const KIND_RANK: Record<string, number> = { session: 0, weekly_all: 1, weekly_model: 2, other: 3 };

async function getClaudeBucketsSummary(): Promise<{
  accountKey: string;
  buckets: ComputedBucketView[];
  lastSyncAt: number;
  lastError?: string;
  orgs: Array<{ id: string; label: string; plan?: string | null }>;
  pinnedOrgId: string | null;
  plan: string | null;
  streamDiag: typeof DEFAULT_STREAM_DIAG;
}> {
  const [state, pinned, orgs, streamDiag] = await Promise.all([
    getUsageEngineState(),
    claudeOrgPinnedItem.getValue(),
    claudeOrgsItem.getValue(),
    streamDiagItem.getValue(),
  ]);
  const key = pinned && state.accounts[pinned] ? pinned : state.activeAccountKey || 'default';
  const acc = getOrCreateAccount(state, key);
  const now = Date.now();
  const buckets = Object.values(acc.buckets)
    .map((b) => computeBucketView(b, now))
    .sort((a, b) => (KIND_RANK[a.kind] ?? 9) - (KIND_RANK[b.kind] ?? 9) || a.label.localeCompare(b.label));
  return {
    accountKey: acc.accountKey,
    buckets,
    lastSyncAt: acc.lastSyncAt,
    lastError: acc.lastError,
    orgs,
    pinnedOrgId: pinned,
    // Plan of the organization being shown; with a single organization its plan applies
    plan: (orgs.find((o) => o.id === acc.accountKey) ?? (orgs.length === 1 ? orgs[0] : undefined))?.plan ?? null,
    streamDiag,
  };
}

async function fetchChatGPTQuota(): Promise<LimitWarning | null> {
  for (const endpoint of [
    'https://chatgpt.com/backend-api/accounts/check/v4-2023-04-27',
    'https://chatgpt.com/backend-api/sentinel/chat-requirements',
  ]) {
    try {
      const res = await fetch(endpoint, {
        credentials: 'include',
        headers: { Accept: 'application/json' },
      });
      if (res.ok) {
        const data = await res.json();
        const ml = data?.message_limit || data?.limits_progress?.default;
        if (ml && (ml.cap !== undefined || ml.remaining !== undefined)) {
          const cap = ml.cap ?? 80;
          const remaining = ml.remaining ?? cap;
          const used = cap - remaining;
          const pct = Math.round((used / cap) * 100);
          return {
            detected: true,
            message: `ChatGPT: ${remaining} messages left of ${cap}`,
            resetsIn: ml.reset_time ? formatLocalReset(ml.reset_time * 1000) : null,
            percentage: pct,
            isRealQuota: true,
            confidence: 'exact',
            source: 'api',
            remaining,
          };
        }
      }
    } catch { /* try next */ }
  }
  return null;
}

async function getClaudeLimitSummary(): Promise<LimitWarning | null> {
  const { buckets } = await getClaudeBucketsSummary();
  const session = buckets.find((b) => b.kind === 'session') ?? buckets[0];
  if (!session || session.pct === null) return null;

  return {
    detected: session.pct >= 80,
    message: session.pct >= 80
      ? `Claude ${session.label} at ${session.pct}%`
      : `Claude ${session.label}: ${session.pct}%`,
    resetsIn: formatLocalReset(session.resetsAt),
    percentage: session.pct,
    lo: session.lo,
    hi: session.hi,
    isRealQuota: session.source !== 'local',
    confidence:
      session.confidence === 'exact_fresh' || session.confidence === 'exact_stale'
        ? 'exact'
        : session.confidence === 'observed'
        ? 'observed'
        : 'estimated',
    source: session.source === 'provider_api' ? 'api' : session.source === 'provider_ui' ? 'dom' : 'estimate',
  };
}

async function getActiveTabProvider(): Promise<ProviderId | null> {
  try {
    const [tab] = await browser.tabs.query({ active: true, lastFocusedWindow: true });
    if (!tab?.url) return null;
    return detectProvider(tab.url);
  } catch {
    return null;
  }
}

async function sendToastToTab(text: string, preferredTabId?: number, provider?: ProviderId) {
  if (preferredTabId) {
    const sent = await browser.tabs
      .sendMessage(preferredTabId, { type: 'TOAST', text })
      .then(() => true)
      .catch(() => false);
    if (sent) return;
  }
  const [activeTab] = await browser.tabs.query({ active: true, currentWindow: true }).catch(() => []);
  if (activeTab?.id) {
    const sent = await browser.tabs
      .sendMessage(activeTab.id, { type: 'TOAST', text })
      .then(() => true)
      .catch(() => false);
    if (sent) return;
  }
  if (provider === 'claude') {
    const tabs = await browser.tabs.query({ url: '*://claude.ai/*' }).catch(() => []);
    if (tabs[0]?.id) {
      await browser.tabs.sendMessage(tabs[0].id, { type: 'TOAST', text }).catch(() => {});
    }
  }
}

async function updateBadge() {
  const [s, activeProvider] = await Promise.all([getSettings(), getActiveTabProvider()]);
  await browser.action.setTitle({ title: 'AI Context Companion' });

  // Only show the % badge when the active tab is a supported AI website
  if (!activeProvider) {
    await browser.action.setBadgeText({ text: '' });
    return;
  }

  const warnPct = s.threshold * 100;

  if (activeProvider !== 'claude') {
    const events = await eventsItem.getValue();
    const limit = s.limits[activeProvider];
    const stat = usageFor(events, activeProvider, limit);
    const pct = Math.min(100, Math.round(stat.ratio * 100));
    await browser.action.setTitle({
      title: `AI Context Companion — ${PROVIDERS[activeProvider].name}: ${pct}% (${stat.used}/${stat.limit})`,
    });
    await browser.action.setBadgeText({ text: `${pct}%` });
    await browser.action.setBadgeBackgroundColor({
      color:
        pct === 0
          ? '#10b981'
          : pct >= warnPct
          ? '#f43f5e'
          : pct >= 60
          ? '#f59e0b'
          : '#6366f1',
    });
    return;
  }

  const { buckets, lastError } = await getClaudeBucketsSummary();

  // Extension icon badge shows ONLY the 5-Hour (daily/session) limit, never weekly limits.
  const session = buckets.find((b) => b.kind === 'session');

  if (!session || session.pct === null) {
    const isAuthErr = typeof lastError === 'string' && /401|403|unauthorized|signed in/i.test(lastError);
    if (isAuthErr) {
      await browser.action.setBadgeText({ text: '?' });
      await browser.action.setBadgeBackgroundColor({ color: '#6b7280' });
    } else {
      await browser.action.setBadgeText({ text: '0%' });
      await browser.action.setBadgeBackgroundColor({ color: '#10b981' });
    }
    return;
  }

  const pct = session.pct;
  const badgeText = `${pct}%`;
  await browser.action.setBadgeText({ text: badgeText });
  await browser.action.setBadgeBackgroundColor({
    color:
      session.phase === 'expired_idle' || session.phase === 'not_started' || pct === 0
        ? '#10b981'
        : session.confidence === 'exact_stale'
        ? '#6b7280'
        : pct >= warnPct
        ? '#f43f5e'
        : pct >= 60
        ? '#f59e0b'
        : '#6366f1',
  });
}

async function checkClaudeThresholdAlerts(tabId: number | undefined, threshold: number, now: number) {
  const settings = await getSettings();
  if (settings.notificationsEnabled === false) return;

  const { buckets } = await getClaudeBucketsSummary();
  const hit = buckets.find(
    (b) =>
      b.pct !== null &&
      b.pct / 100 >= threshold &&
      (b.confidence === 'exact_fresh' ||
        (b.confidence === 'as_of_last_reply' && b.fetchedAt !== null && now - b.fetchedAt <= 300_000)),
  );
  if (!hit) return;

  const warned = await warnedItem.getValue();
  if (!warned.claude || now - warned.claude > 3_600_000) {
    warned.claude = now;
    await warnedItem.setValue(warned);
    await sendToastToTab(
      `Claude (${hit.label}): ~${hit.pct}% used. Consider saving a handoff.`,
      tabId,
      'claude',
    );
  }

  // Phase D: non-intrusive once-per-chat Coding Checkpoint offer when crossing threshold
  if (tabId) {
    try {
      const tab = await browser.tabs.get(tabId);
      const url = tab?.url ? new URL(tab.url) : null;
      if (url && url.hostname === 'claude.ai') {
        const chatId = `claude:${url.pathname}`;
        const offered = await codingCheckpointOfferedItem.getValue();
        if (!offered[chatId]) {
          await codingCheckpointOfferedItem.setValue({ ...offered, [chatId]: now });
          await browser.tabs.sendMessage(tabId, { type: 'OFFER_CHECKPOINT_TOAST' }).catch(() => {});
        }
      }
    } catch { /* ignore */ }
  }
}

async function checkUsageResets(preferredTabId?: number) {
  const [settings, events, wasActive, claudeSummary] = await Promise.all([
    getSettings(),
    eventsItem.getValue(),
    usageWasActiveItem.getValue(),
    getClaudeBucketsSummary(),
  ]);

  const nextActive: Record<string, boolean> = { ...wasActive };
  let changed = false;

  // 1. Check Claude buckets for >0% -> 0% / expired reset
  const usableClaude = claudeSummary.buckets.filter(
    (b) => !(b.confidence === 'estimated' && b.source === 'local'),
  );
  const claudeAboveZero = usableClaude.some(
    (b) => b.pct !== null && b.pct > 0 && b.phase !== 'expired_idle',
  );
  const claudeResetToZero =
    usableClaude.length > 0 &&
    usableClaude.every((b) => b.phase === 'expired_idle' || b.pct === 0 || b.pct === null);

  if (claudeAboveZero) {
    if (!nextActive.claude) {
      nextActive.claude = true;
      changed = true;
    }
  } else if (nextActive.claude && claudeResetToZero) {
    nextActive.claude = false;
    changed = true;
    if (settings.notificationsEnabled !== false) {
      await sendToastToTab('Claude usage window has reset to 0%.', preferredTabId, 'claude');
    }
  }

  // 2. Check all other AI tools for >0 -> 0% reset
  for (const p of PROVIDER_IDS) {
    if (p === 'claude') continue;
    const stat = usageFor(events, p, settings.limits[p]);
    if (stat.used > 0) {
      if (!nextActive[p]) {
        nextActive[p] = true;
        changed = true;
      }
    } else if (nextActive[p]) {
      nextActive[p] = false;
      changed = true;
      if (settings.notificationsEnabled !== false) {
        await sendToastToTab(`${PROVIDERS[p].name} usage window has reset to 0%.`, preferredTabId, p);
      }
    }
  }

  if (changed) {
    await usageWasActiveItem.setValue(nextActive);
  }
}

async function onMessageSent(msg: any, tabId?: number) {
  const provider = msg.provider as ProviderId;
  const now = Date.now();
  const settings = await getSettings();

  // Legacy event log for session history & activity stats
  const events = (await eventsItem.getValue()).filter((e) => e.t > now - WEEK);
  events.push({ t: now, provider, model: msg.model ?? null, session: msg.sessionId });
  await eventsItem.setValue(events.slice(-5000));

  const sessions = await sessionsItem.getValue();
  const cur = sessions[msg.sessionId] ?? {
    id: msg.sessionId,
    provider,
    model: msg.model ?? null,
    title: msg.title || PROVIDERS[provider].name,
    startedAt: now,
    lastActive: now,
    messages: 0,
  };
  cur.messages += 1;
  cur.lastActive = now;
  cur.model = msg.model ?? cur.model;
  cur.title = msg.title || cur.title;
  sessions[msg.sessionId] = cur;
  const keep = Object.values(sessions).sort((a, b) => b.lastActive - a.lastActive).slice(0, 50);
  await sessionsItem.setValue(Object.fromEntries(keep.map((x) => [x.id, x])));

  // Track 2: Record rich TurnEvent in Claude usage engine
  if (provider === 'claude') {
    const turn: TurnEvent = {
      id: msg.turnId || `${msg.sessionId}:${now}`,
      accountKey: msg.accountKey || 'default', // resolved against the account that has provider data
      t: now,
      model: msg.model ?? undefined,
      effort: msg.effort,
      ctxTok: msg.ctxTok ?? 0,
      outTok: 0, // Measured on response completion, never guessed at send time
      tools: [],
      attachments: msg.attachments ?? 0,
      aborted: false,
      settled: true,
    };
    await mutateEngine((state) => recordTurnEvent(state, turn));

    // Re-read the provider's number shortly after the reply instead of showing a guess in the meantime.
    // Re-creating the alarm debounces rapid consecutive sends. (Chrome alarms fire no sooner than ~30 s.)
    if (settings.claudeEndpointOptIn) {
      browser.alarms?.create?.('claude-post-send', { when: now + 30_000 });
    }

    // Check threshold across all buckets (exact_fresh or recent as_of_last_reply within 5m)
    await checkClaudeThresholdAlerts(tabId, settings.threshold, now);
  } else if (settings.notificationsEnabled !== false && tabId) {
    const stat = usageFor(events, provider, settings.limits[provider]);
    if (stat.ratio >= settings.threshold) {
      const warned = await warnedItem.getValue();
      const windowMs = settings.limits[provider].windowHours * 3_600_000;
      if (!warned[provider] || now - warned[provider] > windowMs) {
        warned[provider] = now;
        await warnedItem.setValue(warned);
        await sendToastToTab(
          `${PROVIDERS[provider].name}: ${stat.used}/${stat.limit} messages used (${Math.round(stat.ratio * 100)}%). Consider saving a handoff.`,
          tabId,
          provider,
        );
      }
    }
  }

  await checkUsageResets(tabId);
  await updateBadge();
}

const STREAM_SCRIPT_ID = 'ai-cc-claude-stream';
const STREAM_SCRIPT_FILE = '/content-scripts/claude-stream.js' as const;
let streamSyncChain: Promise<unknown> = Promise.resolve();

/**
 * The Claude reply reader is NOT in the manifest. It is registered here only while the user has opted in AND the
 * optional `scripting` permission is granted, and it is unregistered the moment either stops being true.
 */
function syncStreamScript(): Promise<unknown> {
  streamSyncChain = streamSyncChain.then(doSyncStreamScript).catch(() => undefined);
  return streamSyncChain;
}

async function doSyncStreamScript() {
  if (!browser.scripting?.registerContentScripts) return;
  const settings = await getSettings();
  const granted = await browser.permissions.contains({ permissions: ['scripting'] }).catch(() => false);
  const want = !!settings.claudeStreamOptIn && granted;
  const existing = await browser.scripting.getRegisteredContentScripts({ ids: [STREAM_SCRIPT_ID] }).catch(() => []);

  if (want && existing.length === 0) {
    await browser.scripting.registerContentScripts([
      {
        id: STREAM_SCRIPT_ID,
        matches: ['*://claude.ai/*'],
        js: [STREAM_SCRIPT_FILE],
        runAt: 'document_start' as const,
        world: 'MAIN' as const,
        persistAcrossSessions: true,
      },
    ]);
    // Registration only affects pages loaded from now on, so also start it in tabs that are already open
    const tabs = await browser.tabs.query({ url: '*://claude.ai/*' }).catch(() => []);
    for (const t of tabs) {
      if (!t.id) continue;
      await browser.scripting
        .executeScript({ target: { tabId: t.id }, files: [STREAM_SCRIPT_FILE], world: 'MAIN' as const })
        .catch(() => undefined);
    }
  } else if (!want && existing.length > 0) {
    await browser.scripting.unregisterContentScripts({ ids: [STREAM_SCRIPT_ID] }).catch(() => undefined);
  }
}

// A save reads and then writes in separate transactions. A clear must wait for
// both, and a later capture must read the cleared state. Other chats can proceed.
function withSnapshotLock<T>(chatId: string, operation: () => Promise<T>) {
  return navigator.locks.request(`coding-snapshot:${chatId}`, operation);
}

export default defineBackground(() => {
  browser.runtime.onMessage.addListener((msg: any, sender, sendResponse) => {
    if (sender.id !== browser.runtime.id) {
      sendResponse({ ok: false, error: 'Unauthorized sender' });
      return false;
    }

    if (msg?.type === 'MSG_SENT') {
      onMessageSent(msg, sender.tab?.id).then(() => sendResponse({ ok: true }));
      return true;
    }

    if (msg?.type === 'INGEST_READINGS' && Array.isArray(msg?.readings)) {
      mutateEngine((state) => ingestReadings(state, msg.readings as BucketReading[], Date.now()))
        .then(() => updateBadge())
        .then(() => sendResponse({ ok: true }))
        .catch(() => sendResponse({ ok: false }));
      return true;
    }

    if (msg?.type === 'STREAM_DIAG' && msg?.diag && typeof msg.diag === 'object') {
      const originOk = sender.id === browser.runtime.id && sender.tab?.url?.startsWith('https://claude.ai/');
      if (!originOk) {
        sendResponse({ ok: false });
        return false;
      }
      getSettings()
        .then(async (settings) => {
          if (!settings.claudeStreamOptIn) return;
          // Accept only short, safe names and size-capped shapes; nothing here can contain message text
          const safe = (v: unknown): v is string => typeof v === 'string' && /^[a-z0-9_.:/-]{0,120}$/i.test(v);
          const safeRequest = (v: unknown): v is string =>
            typeof v === 'string' && /^[A-Za-z0-9_.:/+\[\] -]{0,160}$/.test(v);
          const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.min(v, 1e6) : 0);
          const d = msg.diag as any;
          const prev = { ...DEFAULT_STREAM_DIAG, ...(await streamDiagItem.getValue()) };
          const inspected = Array.isArray(d.paths) && d.paths.length > 0;
          const newFrames = (Array.isArray(d.frames) ? d.frames : [])
            .filter((f: any) => f && safe(f.event) && safe(f.type) && JSON.stringify(f.shape ?? null).length <= 3000)
            .map((f: any) => ({ event: f.event, type: f.type, matched: !!f.matched, shape: f.shape ?? null }));
          const seen = new Set<string>();
          const frames = [...newFrames, ...prev.frames]
            .filter((f) => {
              const k = JSON.stringify([f.event, f.type, f.shape]);
              if (seen.has(k)) return false;
              seen.add(k);
              return true;
            })
            .slice(0, 10);
          const t = d.timeline && typeof d.timeline === 'object' ? d.timeline : {};
          await streamDiagItem.setValue({
            updatedAt: Date.now(),
            responses: prev.responses + (inspected ? 1 : 0),
            matchedReadings: prev.matchedReadings + num(d.matchedReadings),
            paths: Array.from(new Set([...(Array.isArray(d.paths) ? d.paths.filter(safe) : []), ...prev.paths])).slice(0, 10),
            eventTypes: Array.from(
              new Set([...(Array.isArray(d.eventTypes) ? d.eventTypes.filter(safe) : []), ...prev.eventTypes]),
            ).slice(0, 40),
            frames,
            requests: Array.from(
              new Set([...(Array.isArray(d.requests) ? d.requests.filter(safeRequest) : []), ...prev.requests]),
            ).slice(0, 30),
            timeline: {
              frames: prev.timeline.frames + num(t.frames),
              compressed: prev.timeline.compressed + num(t.compressed),
              decoded: prev.timeline.decoded + num(t.decoded),
              matched: prev.timeline.matched + num(t.matched),
            },
          });
        })
        .catch(() => {});
      sendResponse({ ok: true });
      return false;
    }

    if (msg?.type === 'STREAM_USAGE' && Array.isArray(msg?.readings)) {
      const originOk =
        sender.id === browser.runtime.id &&
        sender.tab?.url?.startsWith('https://claude.ai/');
      if (!originOk) {
        sendResponse({ ok: false, error: 'Invalid sender' });
        return false;
      }

      const now = Date.now();
      if (now - lastStreamIngestAt < 2_000) {
        sendResponse({ ok: false, error: 'Rate limited' });
        return false;
      }

      getSettings()
        .then(async (settings) => {
          if (!settings.claudeStreamOptIn) {
            return { ok: false, error: 'Stream reader disabled' };
          }
          const valid = (msg.readings as BucketReading[])
            .filter(
              (r) =>
                r &&
                typeof r.bucketId === 'string' &&
                typeof r.pct === 'number' &&
                Number.isFinite(r.pct) &&
                r.pct >= 0 &&
                r.pct <= 100 &&
                (r.resetsAt === null ||
                  (typeof r.resetsAt === 'number' &&
                    r.resetsAt > now - 60_000 &&
                    r.resetsAt <= now + MAX_RESET_BOUND_MS)),
            )
            .map((r) => ({ ...r, source: 'stream' as const }));

          if (valid.length === 0) return { ok: false };

          // The optional permission can be revoked at any time; without it nothing is accepted
          const granted = await browser.permissions.contains({ permissions: ['scripting'] }).catch(() => false);
          if (!granted) return { ok: false, error: 'Scripting permission not granted' };

          // Readings from the completion URL name their organization. A pinned organization wins.
          const pinned = await claudeOrgPinnedItem.getValue();
          const streamOrg = valid[0].accountKey;
          if (pinned && streamOrg && streamOrg !== 'default' && streamOrg !== pinned) {
            return { ok: false, error: 'Reading is for a different organization than the pinned one' };
          }

          lastStreamIngestAt = now;
          const state = await getUsageEngineState();
          const acc = getOrCreateAccount(state, resolveAccountKey(state, valid[0].accountKey));
          const hasApiPrimary = Object.values(acc.buckets).some(
            (b) => b.anchor?.source === 'provider_api' && now - b.anchor.at < 30 * 60_000,
          );

          // Gap 2: On paid plans where API is primary, treat stream as a throttled API refresh cue
          if (hasApiPrimary && settings.claudeEndpointOptIn) {
            await syncClaudeEndpoint(false);
            await updateBadge();
            return { ok: true, mode: 'api_cue' };
          }

          await mutateEngine((st) => ingestReadings(st, valid, now));
          await checkClaudeThresholdAlerts(sender.tab?.id, settings.threshold, now);
          await checkUsageResets(sender.tab?.id);
          await updateBadge();
          return { ok: true };
        })
        .then((res) => sendResponse(res))
        .catch(() => sendResponse({ ok: false }));
      return true;
    }

    if (msg?.type === 'SET_CLAUDE_ORG') {
      const id = typeof msg.orgId === 'string' && msg.orgId ? msg.orgId : null;
      claudeOrgPinnedItem
        .setValue(id)
        .then(() => syncClaudeEndpoint(true))
        .then(async (res) => ({ ...res, ...(await getClaudeBucketsSummary()), schemaReport: lastSchemaReport }))
        .then((out) => updateBadge().then(() => sendResponse(out)))
        .catch(() => sendResponse({ ok: false }));
      return true;
    }

    if (msg?.type === 'SYNC_CLAUDE_USAGE') {
      syncClaudeEndpoint(!!msg.force)
        .then(async (res) => ({ ...res, ...(await getClaudeBucketsSummary()), schemaReport: lastSchemaReport }))
        .then((out) => sendResponse(out))
        .catch(() => sendResponse({ ok: false }));
      return true;
    }

    if (msg?.type === 'GET_CLAUDE_BUCKETS') {
      getClaudeBucketsSummary()
        .then((out) => sendResponse(out))
        .catch(() => sendResponse({ accountKey: 'default', buckets: [], lastSyncAt: 0 }));
      return true;
    }

    if (msg?.type === 'GET_CLAUDE_STATUS') {
      getClaudeLimitSummary()
        .then((summary) => sendResponse({ summary }))
        .catch(() => sendResponse({ summary: null }));
      return true;
    }

    if (msg?.type === 'GET_REAL_QUOTA' && msg?.provider === 'chatgpt') {
      fetchChatGPTQuota()
        .then((quota) => sendResponse({ quota }))
        .catch(() => sendResponse({ quota: null }));
      return true;
    }

    if (msg?.type === 'OPEN_CLAUDE_USAGE') {
      browser.tabs
        .create({ url: 'https://claude.ai/settings/usage' })
        .then(() => sendResponse({ ok: true }));
      return true;
    }

    const validGeminiSlot = (value: unknown): string | null =>
      typeof value === 'string' && /^u:\d+$/.test(value) ? value : null;

    const isGeminiSender = (tab: { id?: number; url?: string } | undefined): boolean => {
      if (!tab?.id || !tab.url) return false;
      try {
        return detectProvider(new URL(tab.url).hostname) === 'gemini';
      } catch {
        return false;
      }
    };

    const isGeminiUsageTabUrl = (url: string | undefined): boolean => {
      if (!url) return false;
      try {
        const parsed = new URL(url);
        return detectProvider(parsed.hostname) === 'gemini' && isGeminiUsagePath(parsed.pathname);
      } catch {
        return false;
      }
    };

    const focusUsageTab = async (tab: { id?: number; windowId?: number }): Promise<void> => {
      if (!tab.id) return;
      if (tab.windowId != null) {
        await browser.windows.update(tab.windowId, { focused: true }).catch(() => {});
      }
      await browser.tabs.update(tab.id, { active: true }).catch(() => {});
    };

    if (msg?.type === 'CHECK_GEMINI_ACCOUNT') {
      if (!isGeminiSender(sender.tab)) {
        sendResponse({ ok: false, error: 'Unauthorized tab sender' });
        return false;
      }
      const slot = validGeminiSlot(msg.accountSlot);
      mutateGeminiUsage((st) => reconcileGeminiAccount(st, slot))
        .then((next) => sendResponse({ ok: true, view: computeGeminiUsageView(next) }))
        .catch(() => sendResponse({ ok: false }));
      return true;
    }

    if (msg?.type === 'INGEST_GEMINI_USAGE') {
      if (!isGeminiSender(sender.tab)) {
        sendResponse({ ok: false, error: 'Unauthorized tab sender' });
        return false;
      }
      const now = Date.now();
      const slot = validGeminiSlot(msg.accountSlot);
      const planTier = typeof msg.planTier === 'string' && msg.planTier.length <= 32 ? msg.planTier.trim() : null;
      const mode = msg.mode === 'explicit_sync' ? 'explicit_sync' : 'passive';
      const windows = sanitizeGeminiWindows(msg.windows, now);
      mutateGeminiUsage((st) => mergeGeminiUsageSnapshot(st, { accountSlot: slot, planTier, windows, mode }, now))
        .then((next) => sendResponse({ ok: true, view: computeGeminiUsageView(next) }))
        .catch(() => sendResponse({ ok: false }));
      return true;
    }

    if (msg?.type === 'GET_GEMINI_USAGE') {
      getGeminiUsageState()
        .then((st) => sendResponse({ ok: true, view: computeGeminiUsageView(st) }))
        .catch(() => sendResponse({ ok: false }));
      return true;
    }

    const findMatchingGeminiUsageTab = (
      tabs: Array<{ id?: number; windowId?: number; url?: string; active?: boolean }>,
      targetSlot: string | null,
    ) => {
      const usageTabs = tabs.filter((t) => isGeminiUsageTabUrl(t.url));
      if (targetSlot !== null) {
        return (
          usageTabs.find((t) => t.active && getGeminiUsageTabSlot(t.url) === targetSlot) ??
          usageTabs.find((t) => getGeminiUsageTabSlot(t.url) === targetSlot)
        );
      }
      return usageTabs.find((t) => t.active) ?? usageTabs[0];
    };

    if (msg?.type === 'OPEN_GEMINI_USAGE') {
      (async () => {
        const tabs = await browser.tabs.query({ url: 'https://gemini.google.com/*' }).catch(() => []);
        const activeGeminiTab = tabs.find((t) => t.active);
        const storedSlot = validGeminiSlot((await getGeminiUsageState()).accountSlot);
        const targetSlot =
          validGeminiSlot(msg.accountSlot) ??
          (activeGeminiTab?.url ? detectGeminiAccountSlot(activeGeminiTab.url) : null) ??
          storedSlot;
        const usageTab = findMatchingGeminiUsageTab(tabs, targetSlot);
        if (usageTab?.id) {
          await focusUsageTab(usageTab);
          sendResponse({ ok: true, reusedTab: true });
          return;
        }
        await browser.tabs.create({ url: geminiUsageUrlForSlot(targetSlot) });
        sendResponse({ ok: true, reusedTab: false });
      })().catch(() => sendResponse({ ok: false }));
      return true;
    }

    if (msg?.type === 'SYNC_GEMINI_USAGE') {
      (async () => {
        const tabs = await browser.tabs.query({ url: 'https://gemini.google.com/*' }).catch(() => []);
        const activeUsageTab = tabs.find((t) => t.active && isGeminiUsageTabUrl(t.url));
        const activeGeminiTab = tabs.find((t) => t.active);
        const usageTab = activeUsageTab ?? tabs.find((t) => isGeminiUsageTabUrl(t.url));
        const targetTab = activeUsageTab ?? activeGeminiTab ?? usageTab ?? tabs[0];
        let syncRes: Record<string, unknown> | null = null;
        if (targetTab?.id) {
          const rawRes: unknown = await browser.tabs
            .sendMessage(targetTab.id, { type: 'SYNC_GEMINI_SAME_ORIGIN' })
            .catch(() => null);
          syncRes =
            rawRes && typeof rawRes === 'object' && !Array.isArray(rawRes)
              ? (rawRes as Record<string, unknown>)
              : null;
          if (syncRes) {
            const now = Date.now();
            const slot = validGeminiSlot(syncRes.accountSlot);
            const windows = sanitizeGeminiWindows(syncRes.windows, now);
            if (syncRes.ok === true && slot && windows.length > 0) {
              const planTier =
                typeof syncRes.planTier === 'string' && syncRes.planTier.length <= 32 ? syncRes.planTier.trim() : null;
              const mode = syncRes.mode === 'passive' ? 'passive' : 'explicit_sync';
              const next = await mutateGeminiUsage((st) =>
                mergeGeminiUsageSnapshot(st, { accountSlot: slot, planTier, windows, mode }, now),
              );
              sendResponse({ ok: true, view: computeGeminiUsageView(next) });
              return;
            }
            if (slot === null || windows.length === 0) {
              await mutateGeminiUsage((st) => reconcileGeminiAccount(st, slot));
            }
          }
        }
        const state = await getGeminiUsageState();
        if (msg.openTabIfNeeded) {
          const targetSlot =
            syncRes !== null
              ? validGeminiSlot(syncRes.accountSlot)
              : targetTab?.url
                ? detectGeminiAccountSlot(targetTab.url)
                : validGeminiSlot(state.accountSlot);
          const matchingUsageTab = findMatchingGeminiUsageTab(tabs, targetSlot);
          if (matchingUsageTab?.id) {
            await focusUsageTab(matchingUsageTab);
            await browser.tabs.reload(matchingUsageTab.id).catch(() => {});
          } else {
            await browser.tabs.create({ url: geminiUsageUrlForSlot(targetSlot) }).catch(() => {});
          }
        }
        sendResponse({ ok: false, needsUsageTab: true, view: computeGeminiUsageView(state) });
      })().catch(() => sendResponse({ ok: false }));
      return true;
    }

    if (msg?.type === 'TRANSFER' && msg?.to) {
      const url = PROVIDERS[msg.to as ProviderId]?.newUrl;
      if (url) {
        browser.tabs.create({ url }).then(() => sendResponse({ ok: true }));
        return true;
      }
    }
    if (msg?.type === 'SAVE_CODING_SNAPSHOT' && msg?.snapshot && typeof msg.snapshot.chatId === 'string') {
      const incoming = msg.snapshot as CodingSnapshot;
      withSnapshotLock(incoming.chatId, async () => {
        const existing = await getCodingSnapshot(incoming.chatId);
        const mergedArtifacts = versionArtifacts(existing?.artifacts ?? [], incoming.artifacts);
        const nextSnap: CodingSnapshot = {
          ...incoming,
          artifacts: mergedArtifacts,
          updatedAt: Date.now(),
        };
        await saveCodingSnapshot(nextSnap);
        return { ok: true, snapshot: nextSnap };
      })
        .then((res) => sendResponse(res))
        .catch(() => sendResponse({ ok: false }));
      return true;
    }

    if (msg?.type === 'GET_CODING_SNAPSHOT' && typeof msg?.chatId === 'string') {
      withSnapshotLock(msg.chatId, () => getCodingSnapshot(msg.chatId))
        .then((snapshot) => sendResponse({ ok: true, snapshot }))
        .catch(() => sendResponse({ ok: false, snapshot: null }));
      return true;
    }

    if (msg?.type === 'CLEAR_CODING_SNAPSHOT' && typeof msg?.chatId === 'string') {
      withSnapshotLock(msg.chatId, () => clearCodingSnapshot(msg.chatId))
        .then(() => sendResponse({ ok: true }))
        .catch(() => sendResponse({ ok: false }));
      return true;
    }

    if (msg?.type === 'SHOULD_OFFER_CHECKPOINT' && typeof msg?.chatId === 'string') {
      codingCheckpointOfferedItem
        .getValue()
        .then(async (offered) => {
          if (offered[msg.chatId]) return { offer: false };
          await codingCheckpointOfferedItem.setValue({ ...offered, [msg.chatId]: Date.now() });
          return { offer: true };
        })
        .then((res) => sendResponse(res))
        .catch(() => sendResponse({ offer: false }));
      return true;
    }

    if (msg?.type === 'IMPROVE_INLINE' && typeof msg?.text === 'string') {
      getSettings()
        .then((s) => improvePrompt(msg.text, s, { targetProvider: msg.provider as ProviderId | undefined }))
        .then((result) => sendResponse({ ok: true, result }))
        .catch((e: any) => sendResponse({ ok: false, error: e?.message || 'Improve failed' }));
      return true;
    }
  });

  browser.commands?.onCommand?.addListener(async (command) => {
    if (command === 'capture-handoff') {
      try {
        await (browser.action as any).openPopup?.();
      } catch {
        const [activeTab] = await browser.tabs.query({ active: true, currentWindow: true });
        if (activeTab?.id) {
          await browser.tabs
            .sendMessage(activeTab.id, {
              type: 'TOAST',
              text: '⚡ Press extension icon to view or transfer your context handoff!',
            })
            .catch(() => {});
        }
      }
    }
  });

  browser.runtime.onStartup.addListener(() => {
    void syncStreamScript();
    void updateBadge();
  });
  // Keep the reader registered exactly while opt-in and permission both hold
  void syncStreamScript();
  settingsItem.watch(() => {
    void syncStreamScript();
    void updateBadge();
  });
  browser.tabs?.onActivated?.addListener(() => void updateBadge());
  browser.tabs?.onUpdated?.addListener((_tabId, info) => {
    if (info.url || info.status === 'complete') void updateBadge();
  });
  browser.windows?.onFocusChanged?.addListener(() => void updateBadge());
  browser.permissions?.onAdded?.addListener(() => void syncStreamScript());
  browser.permissions?.onRemoved?.addListener(() => void syncStreamScript());
  browser.runtime.setUninstallURL?.(SITE_URLS.uninstall).catch(() => {});
  browser.runtime.onInstalled.addListener(async (details) => {
    updateBadge();
    browser.runtime.setUninstallURL?.(SITE_URLS.uninstall).catch(() => {});
    if (details?.reason === 'install') {
      browser.tabs.create({ url: browser.runtime.getURL('/welcome.html') });
    } else if (details?.reason === 'update') {
      const version = browser.runtime.getManifest().version;
      await updateBannerItem.setValue({
        version,
        updatedAt: Date.now(),
        dismissed: false,
      });
    }
  });
  browser.alarms?.create?.('badge', { periodInMinutes: 5 });
  browser.alarms?.create?.('claude-sync', { periodInMinutes: 5 });
  browser.alarms?.onAlarm.addListener(async (alarm) => {
    // The badge used to be the only thing this alarm did, so provider readings only refreshed when the popup
    // happened to be opened on a Claude tab and went stale otherwise.
    if (alarm.name === 'claude-sync' || alarm.name === 'claude-post-send') {
      const settings = await getSettings();
      if (settings.claudeEndpointOptIn) await syncClaudeEndpoint(false);
    }
    await checkUsageResets();
    await updateBadge();
    await pruneExpiredCodingSnapshots().catch(() => {});
  });
});
