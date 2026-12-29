import { browser, defineBackground } from '#imports';
import {
  DEFAULT_STREAM_DIAG,
  claudeOrgPinnedItem,
  claudeOrgsItem,
  streamDiagItem,
  syncItem, streamTimeItem, schemaItem,
  getSettings,
  getUsageEngineState,
  sessionsItem, pendingItem,
  settingsItem,
  updateBannerItem,
  mutateEngine,
  usageWasActiveItem,
  warnedItem,
} from '@/lib/storage';
import { fetchChatGPTQuota, fetchClaudeUsage } from '@/lib/quota';
import { formatLocalReset, validReset } from '@/lib/limits';
import { acquireSync, releaseSync, claim, mutate } from '@/lib/mutate';
import { detectProvider, PROVIDER_IDS, PROVIDERS } from '@/lib/providers';
import { appendEvent, badge, shouldAlert, usageFor } from '@/lib/usage';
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
  finishTurn,
  getOrCreateAccount,
  ingestReadings,
  recordTurnEvent,
  resolveAccountKey,
} from '@/lib/usage-engine';
import type { LimitWarning, ProviderId } from '@/lib/types';
import type { BucketReading, ComputedBucketView, TurnEvent, UsageEngineStorage } from '@/lib/usage-types';

async function saveOrgs(orgs: ReadonlyArray<{ id: string; label: string; plan?: string | null }> | undefined) {
  if (!orgs?.length) return;
  await mutate(claudeOrgsItem, () => orgs.map((o) => ({ id: o.id, label: o.label, plan: o.plan ?? null })));
}

/**
 * Fetch Claude quota via opt-in internal endpoint with single-flight lock and backoff.
 * The organization is chosen deliberately (user pin > organization claude.ai is using > last synced > chat-capable),
 * never blindly `orgs[0]`, because each organization reports different usage.
 */
let syncTail: Promise<void> = Promise.resolve();

function syncClaudeEndpoint(force = false) {
  // Re-read the pin and acquire a fresh lease only after the previous sync
  // has finished its finally block. The persisted lease still guards restarts.
  const run = syncTail.then(() => runClaudeSync(force));
  syncTail = run.then(() => undefined, () => undefined);
  return run;
}

async function runClaudeSync(force: boolean): Promise<{ ok: boolean; error?: string }> {
  const settings = await getSettings();
  if (!force && !settings.claudeEndpointOptIn) {
    return { ok: false, error: 'Auto-sync disabled' };
  }

  const now = Date.now();
  const state = await getUsageEngineState();
  if (!force && state.backoffUntil && now < state.backoffUntil) {
    return { ok: false, error: 'Backing off after recent rate limit or server error' };
  }

  const owner = await acquireSync(syncItem, now, force);
  if (!owner) return { ok: false, error: 'Sync already in progress or throttled' };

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
        await saveOrgs(tabRes?.orgs);
        if (tabRes?.schemaReport) await mutate(schemaItem, () => tabRes.schemaReport);
        if (tabRes?.ok && Array.isArray(tabRes.readings) && tabRes.readings.length > 0) {
          await mutateEngine((s) => clearBackoff(ingestReadings(s, tabRes.readings as BucketReading[], Date.now())));
          return { ok: true };
        }
        if (tabRes?.ok && tabRes.shape === 'empty') {
          return { ok: true };
        }
      }
    } catch { /* fall back to background fetch */ }

    // 2. Background fetch fallback (uses credentials: 'include', no cookies permission needed)
    const result = await fetchClaudeUsage([pinned, sticky]);
    await saveOrgs(result.orgs);
    if (!result.ok) {
      const { status } = result;
      if (status === 401 || status === 403) {
        await setBackoff(1, 15 * 60_000);
        return { ok: false, error: 'Not signed in to claude.ai' };
      }
      if (status === 429 || status >= 500) {
        const attempts = (state.backoffAttempts ?? 0) + 1;
        await setBackoff(attempts, Math.min(30 * 60_000, 30_000 * Math.pow(2, attempts - 1)));
      }
      return { ok: false, error: status ? `HTTP ${status}` : result.orgs?.length ? 'Unable to load Claude usage' : 'No Claude organization found' };
    }
    const { readings, orgId } = result;
    await mutate(schemaItem, () => result.schemaReport);
    if (readings.length === 0) {
      if (result.shape === 'empty') {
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
    await releaseSync(syncItem, owner);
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
  const key = pinned || state.activeAccountKey || 'default';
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

async function getClaudeLimitSummary(): Promise<LimitWarning | null> {
  const { buckets } = await getClaudeBucketsSummary();
  const session = buckets.find((b) => b.kind === 'session');
  const { threshold } = await getSettings();
  if (!session || session.pct === null) return null;

  return {
    detected: session.pct / 100 >= threshold,
    message: session.pct / 100 >= threshold
      ? `Claude ${session.label} at ${session.pct}%`
      : `Claude ${session.label}: ${session.pct}%`,
    resetsIn: formatLocalReset(session.resetsAt),
    percentage: session.pct,
    lo: session.lo,
    hi: session.hi,
    isRealQuota: session.source !== 'local',
    confidence: session.confidence,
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

  if (activeProvider !== 'claude') {
    const engine = await getUsageEngineState();
    const limit = s.limits[activeProvider];
    const stat = usageFor(engine, activeProvider, limit);
    const { pct } = stat;
    await browser.action.setTitle({
      title: `AI Context Companion — ${PROVIDERS[activeProvider].name}: ${pct}% (${stat.used}/${stat.limit})`,
    });
    const { text, color } = badge(stat, s.threshold);
    await browser.action.setBadgeText({ text });
    await browser.action.setBadgeBackgroundColor({ color });
    return;
  }

  const { buckets } = await getClaudeBucketsSummary();

  // Extension icon badge shows ONLY the 5-Hour (daily/session) limit, never weekly limits.
  const session = buckets.find((b) => b.kind === 'session');

  const { text, color } = badge(session, s.threshold);
  await browser.action.setBadgeText({ text });
  await browser.action.setBadgeBackgroundColor({ color });
}

async function checkClaudeThresholdAlerts(tabId: number | undefined, threshold: number, now: number) {
  const settings = await getSettings();
  if (settings.notificationsEnabled === false) return;

  const { buckets } = await getClaudeBucketsSummary();
  const hit = buckets.find((view) => shouldAlert(view, threshold, now));
  if (!hit) return;

  if (await claim(warnedItem, 'claude', now, 3_600_000)) {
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
        if (await claim(codingCheckpointOfferedItem, chatId, now)) {
          await browser.tabs.sendMessage(tabId, { type: 'OFFER_CHECKPOINT_TOAST' }).catch(() => {});
        }
      }
    } catch { /* ignore */ }
  }
}

async function checkUsageResets(preferredTabId?: number) {
  const reset: ProviderId[] = [];
  const settings = await getSettings();
  await mutate(usageWasActiveItem, async (previous) => {
    const state = await getUsageEngineState();
    const { buckets } = await getClaudeBucketsSummary();
    const usable = buckets.filter((v) => v.source !== 'local' || v.confidence !== 'estimated');
    const next = { ...previous };
    let changed = false;
    for (const id of PROVIDER_IDS) {
      if (id === 'claude' && !usable.some((v) => v.pct !== null)) continue;
      const active = id === 'claude'
        ? usable.some((v) => (v.pct ?? 0) > 0 && v.phase !== 'expired_idle')
        : usageFor(state, id, settings.limits[id]).used > 0;
      if (active === !!previous[id]) continue;
      if (!active) reset.push(id);
      next[id] = active;
      changed = true;
    }
    return changed ? next : previous;
  });
  if (settings.notificationsEnabled !== false) {
    for (const id of reset) {
      await sendToastToTab(`${PROVIDERS[id].name} usage window has reset to 0%.`, preferredTabId, id);
    }
  }
}

async function onMessageSent(msg: any, tabId?: number) {
  const provider = msg.provider as ProviderId;
  const now = Date.now();
  const settings = await getSettings();

  const engine = await mutateEngine((state) => {
    const next = appendEvent(state, {
      t: now, provider, model: msg.model ?? null, session: msg.sessionId,
    });
    if (provider !== 'claude') return next;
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
      settled: false,
    };
    return recordTurnEvent(next, turn);
  });

  await mutate(sessionsItem, (previous) => {
    const sessions = { ...previous };
    const cur = sessions[msg.sessionId] ? { ...sessions[msg.sessionId] } : {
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
    return Object.fromEntries(keep.map((x) => [x.id, x]));
  });

  if (provider === 'claude') {
    // Re-read the provider's number shortly after the reply instead of showing a guess in the meantime.
    // Re-creating the alarm debounces rapid consecutive sends. (Chrome alarms fire no sooner than ~30 s.)
    if (settings.claudeEndpointOptIn) {
      browser.alarms?.create?.('claude-post-send', { when: now + 30_000 });
    }

    // Check threshold across all buckets (exact_fresh or recent as_of_last_reply within 5m)
    await checkClaudeThresholdAlerts(tabId, settings.threshold, now);
  } else if (settings.notificationsEnabled !== false && tabId) {
    const stat = usageFor(engine, provider, settings.limits[provider]);
    if (shouldAlert(stat, settings.threshold, now)) {
      const windowMs = settings.limits[provider].windowHours * 3_600_000;
      if (await claim(warnedItem, provider, now, windowMs)) {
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

export default defineBackground(() => {
  // Enqueue bootstrap before any messages, without delaying listener registration.
  void mutateEngine((state) => state).catch(() => {
    console.warn('Usage initialization failed. The next usage write will retry.');
  });
  browser.runtime.onMessage.addListener((msg: any, sender, sendResponse) => {
    if (sender.id !== browser.runtime.id) {
      sendResponse({ ok: false, error: 'Unauthorized sender' });
      return false;
    }

    if (msg?.type === 'QUEUE_HANDOFF' || msg?.type === 'TAKE_HANDOFF') {
      const pending = msg.pending;
      const take = msg.type === 'TAKE_HANDOFF';
      if (!pending || !PROVIDER_IDS.includes(pending.provider) || typeof pending.text !== 'string' ||
          !Number.isFinite(pending.expires) || pending.expires < Date.now()) {
        sendResponse({ ok: false });
        return false;
      }
      let ok = false;
      mutate(pendingItem, (current) => {
        if (take && (current?.provider !== pending.provider || current?.text !== pending.text ||
            current?.expires !== pending.expires)) return current;
        ok = true;
        return take ? null : pending;
      }).then(() => sendResponse({ ok })).catch(() => sendResponse({ ok: false }));
      return true;
    }

    if (msg?.type === 'MSG_SENT') {
      onMessageSent(msg, sender.tab?.id).then(() => sendResponse({ ok: true })).catch(() => sendResponse({ ok: false }));
      return true;
    }

    if (msg?.type === 'TURN_COMPLETE' && typeof msg.turnId === 'string' &&
        sender.tab?.url?.startsWith('https://claude.ai/')) {
      mutateEngine((state) => finishTurn(state, msg.turnId, msg.outTok))
        .then(() => sendResponse({ ok: true }))
        .catch(() => sendResponse({ ok: false }));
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
          await mutate(streamDiagItem, (current) => {
            const prev = { ...DEFAULT_STREAM_DIAG, ...current };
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
            return {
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
            };
          });
        })
        .then(() => sendResponse({ ok: true }))
        .catch(() => sendResponse({ ok: false }));
      return true;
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
                validReset(r.resetsAt, now),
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

          let accepted = false;
          await mutate(streamTimeItem, (last) => {
            accepted = now - last >= 2_000;
            return accepted ? now : last;
          });
          if (!accepted) return { ok: false, error: 'Rate limited' };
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
      mutate(claudeOrgPinnedItem, () => id)
        .then(() => syncClaudeEndpoint(true))
        .then(async (res) => ({ ...res, ...(await getClaudeBucketsSummary()), schemaReport: await schemaItem.getValue() }))
        .then((out) => updateBadge().then(() => sendResponse(out)))
        .catch(() => sendResponse({ ok: false }));
      return true;
    }

    if (msg?.type === 'SYNC_CLAUDE_USAGE') {
      syncClaudeEndpoint(!!msg.force)
        .then(async (res) => ({ ...res, ...(await getClaudeBucketsSummary()), schemaReport: await schemaItem.getValue() }))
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
        .then(() => sendResponse({ ok: true })).catch(() => sendResponse({ ok: false }));
      return true;
    }

    if (msg?.type === 'TRANSFER' && msg?.to) {
      const url = PROVIDERS[msg.to as ProviderId]?.newUrl;
      if (url) {
        browser.tabs.create({ url }).then(() => sendResponse({ ok: true })).catch(() => sendResponse({ ok: false }));
        return true;
      }
    }
    if (msg?.type === 'SAVE_CODING_SNAPSHOT' && msg?.snapshot && typeof msg.snapshot.chatId === 'string') {
      const incoming = msg.snapshot as CodingSnapshot;
      getCodingSnapshot(incoming.chatId)
        .then(async (existing) => {
          const mergedArtifacts = existing
            ? versionArtifacts(existing.artifacts, incoming.artifacts)
            : incoming.artifacts;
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
      getCodingSnapshot(msg.chatId)
        .then((snapshot) => sendResponse({ ok: true, snapshot }))
        .catch(() => sendResponse({ ok: false, snapshot: null }));
      return true;
    }

    if (msg?.type === 'CLEAR_CODING_SNAPSHOT' && typeof msg?.chatId === 'string') {
      clearCodingSnapshot(msg.chatId)
        .then(() => sendResponse({ ok: true }))
        .catch(() => sendResponse({ ok: false }));
      return true;
    }

    if (msg?.type === 'SHOULD_OFFER_CHECKPOINT' && typeof msg?.chatId === 'string') {
      claim(codingCheckpointOfferedItem, msg.chatId, Date.now())
        .then((offer) => ({ offer }))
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
  browser.runtime.setUninstallURL?.('https://ai-context-companion.vercel.app/uninstall').catch(() => {});
  browser.runtime.onInstalled.addListener(async (details) => {
    updateBadge();
    browser.runtime.setUninstallURL?.('https://ai-context-companion.vercel.app/uninstall').catch(() => {});
    if (details?.reason === 'install') {
      browser.tabs.create({ url: browser.runtime.getURL('/welcome.html') });
    } else if (details?.reason === 'update') {
      const version = browser.runtime.getManifest().version;
      await mutate(updateBannerItem, () => ({
        version,
        updatedAt: Date.now(),
        dismissed: false,
      }));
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
