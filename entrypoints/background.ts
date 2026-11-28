import { browser, defineBackground } from '#imports';
import {
  eventsItem,
  getSettings,
  getUsageEngineState,
  sessionsItem,
  usageEngineItem,
  usageLockItem,
  warnedItem,
} from '@/lib/storage';
import { usageFor } from '@/lib/usage';
import { PROVIDER_IDS, PROVIDERS } from '@/lib/providers';
import {
  computeBucketView,
  getOrCreateAccount,
  ingestReadings,
  parseUsage,
  recordTurnEvent,
  redactSchema,
} from '@/lib/usage-engine';
import type { LimitWarning, ProviderId } from '@/lib/types';
import type { BucketReading, ComputedBucketView, TurnEvent } from '@/lib/usage-types';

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
 * Fetch Claude quota via opt-in internal endpoint with single-flight lock and exponential backoff.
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

  const state = await getUsageEngineState();
  if (!force && state.backoffUntil && now < state.backoffUntil) {
    return { ok: false, error: 'Backing off after recent rate limit or server error' };
  }

  await usageLockItem.setValue(now);

  try {
    // 1. Prefer same-origin fetch from an open claude.ai tab (avoids MV3 service-worker cookie/Cloudflare blocks)
    try {
      const claudeTabs = await browser.tabs.query({ url: '*://claude.ai/*' });
      for (const t of claudeTabs) {
        if (!t.id) continue;
        const tabRes: any = await browser.tabs.sendMessage(t.id, { type: 'SYNC_CLAUDE_SAME_ORIGIN' }).catch(() => null);
        if (tabRes?.schemaReport) lastSchemaReport = tabRes.schemaReport;
        if (tabRes?.ok && Array.isArray(tabRes.readings) && tabRes.readings.length > 0) {
          const nextState = ingestReadings(state, tabRes.readings as BucketReading[], Date.now());
          await usageEngineItem.setValue({
            ...nextState,
            backoffAttempts: 0,
            backoffUntil: undefined,
          });
          return { ok: true };
        }
      }
    } catch { /* fall back to background fetch */ }

    // 2. Background fetch fallback (uses credentials: 'include', no cookies permission needed)
    let orgId: string | null = null;
    const orgRes = await fetchJsonWithTimeout('https://claude.ai/api/organizations');
    if (orgRes.ok) {
      const ct = orgRes.headers.get('content-type') || '';
      if (ct.includes('application/json')) {
        const orgs = await orgRes.json();
        orgId = orgs?.[0]?.uuid || orgs?.[0]?.id || null;
      }
    } else if (orgRes.status === 401 || orgRes.status === 403) {
      return { ok: false, error: 'Not signed in to claude.ai' };
    }

    if (!orgId) return { ok: false, error: 'No Claude organization found' };

    const usageRes = await fetchJsonWithTimeout(`https://claude.ai/api/organizations/${orgId}/usage`);

    if (usageRes.status === 401 || usageRes.status === 403) {
      return { ok: false, error: 'Session unauthorized — please visit claude.ai' };
    }

    if (usageRes.status === 429 || usageRes.status >= 500) {
      const attempts = (state.backoffAttempts ?? 0) + 1;
      const delay = Math.min(30 * 60_000, 30_000 * Math.pow(2, attempts - 1));
      await usageEngineItem.setValue({
        ...state,
        backoffAttempts: attempts,
        backoffUntil: Date.now() + delay,
      });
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
      schema: redactSchema(data),
    };
    const readings = parsed.buckets;
    if (readings.length === 0) {
      if (parsed.shape === 'empty') {
        // Free plan or idle account with all-null fields and empty limits[] — valid, not schema drift
        return { ok: true };
      }
      // Schema drift protection: mark error without wiping existing anchor
      const acc = getOrCreateAccount(state, orgId);
      await usageEngineItem.setValue({
        ...state,
        accounts: {
          ...state.accounts,
          [orgId]: {
            ...acc,
            lastError: 'Schema drift: unrecognized usage response shape',
          },
        },
      });
      return { ok: false, error: 'Unrecognized response shape' };
    }

    const nextState = ingestReadings(state, readings, Date.now());
    await usageEngineItem.setValue({
      ...nextState,
      backoffAttempts: 0,
      backoffUntil: undefined,
    });
    return { ok: true };
  } catch (e: any) {
    return { ok: false, error: e?.message || 'Network error' };
  } finally {
    await usageLockItem.setValue(0);
  }
}

async function getClaudeBucketsSummary(): Promise<{
  accountKey: string;
  buckets: ComputedBucketView[];
  lastSyncAt: number;
  lastError?: string;
}> {
  const state = await getUsageEngineState();
  const acc = getOrCreateAccount(state, state.activeAccountKey || 'default');
  const now = Date.now();
  const buckets = Object.values(acc.buckets).map((b) => computeBucketView(b, now));
  return {
    accountKey: acc.accountKey,
    buckets,
    lastSyncAt: acc.lastSyncAt,
    lastError: acc.lastError,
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

async function updateBadge() {
  const [s, events] = await Promise.all([getSettings(), eventsItem.getValue()]);
  let top = 0;

  // Check Claude engine first
  const { buckets } = await getClaudeBucketsSummary();
  for (const b of buckets) {
    if (b.pct !== null) top = Math.max(top, b.pct / 100);
  }

  // Check other providers activity
  for (const p of PROVIDER_IDS) {
    if (p === 'claude') continue;
    top = Math.max(top, usageFor(events, p, s.limits[p]).ratio);
  }

  const pct = Math.round(top * 100);
  await browser.action.setBadgeText({ text: pct > 0 ? `${pct}` : '' });
  await browser.action.setBadgeBackgroundColor({ color: top >= s.threshold ? '#f43f5e' : '#6366f1' });
}

async function checkClaudeThresholdAlerts(tabId: number | undefined, threshold: number, now: number) {
  if (!tabId) return;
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
    await browser.tabs
      .sendMessage(tabId, {
        type: 'TOAST',
        text: `Claude (${hit.label}): ~${hit.pct}% used. Consider saving a handoff.`,
      })
      .catch(() => {});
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
    const state = await getUsageEngineState();
    const turn: TurnEvent = {
      id: msg.turnId || `${msg.sessionId}:${now}`,
      accountKey: msg.accountKey || state.activeAccountKey || 'default',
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
    const nextState = recordTurnEvent(state, turn);
    await usageEngineItem.setValue(nextState);

    // Check threshold across all buckets (exact_fresh or recent as_of_last_reply within 5m)
    await checkClaudeThresholdAlerts(tabId, settings.threshold, now);
  }

  await updateBadge();
}

export default defineBackground(() => {
  browser.runtime.onMessage.addListener((msg: any, sender, sendResponse) => {
    if (msg?.type === 'MSG_SENT') {
      onMessageSent(msg, sender.tab?.id).then(() => sendResponse({ ok: true }));
      return true;
    }

    if (msg?.type === 'INGEST_READINGS' && Array.isArray(msg?.readings)) {
      getUsageEngineState()
        .then((state) => ingestReadings(state, msg.readings as BucketReading[], Date.now()))
        .then((nextState) => usageEngineItem.setValue(nextState))
        .then(() => updateBadge())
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

          lastStreamIngestAt = now;
          const state = await getUsageEngineState();
          const acc = getOrCreateAccount(state, valid[0].accountKey);
          const hasApiPrimary = Object.values(acc.buckets).some(
            (b) => b.anchor?.source === 'provider_api' && now - b.anchor.at < 30 * 60_000,
          );

          // Gap 2: On paid plans where API is primary, treat stream as a throttled API refresh cue
          if (hasApiPrimary && settings.claudeEndpointOptIn) {
            await syncClaudeEndpoint(false);
            await updateBadge();
            return { ok: true, mode: 'api_cue' };
          }

          const nextState = ingestReadings(state, valid, now);
          await usageEngineItem.setValue(nextState);
          await checkClaudeThresholdAlerts(sender.tab?.id, settings.threshold, now);
          await updateBadge();
          return { ok: true };
        })
        .then((res) => sendResponse(res))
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

    if (msg?.type === 'GET_REDACTED_SCHEMA') {
      syncClaudeEndpoint(true)
        .then((res) => sendResponse({ ok: !!lastSchemaReport, schemaReport: lastSchemaReport, error: res.error }))
        .catch(() => sendResponse({ ok: false, schemaReport: lastSchemaReport }));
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

    if (msg?.type === 'TRANSFER' && msg?.to) {
      const url = PROVIDERS[msg.to as ProviderId]?.newUrl;
      if (url) {
        browser.tabs.create({ url }).then(() => sendResponse({ ok: true }));
        return true;
      }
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

  browser.runtime.onStartup.addListener(updateBadge);
  browser.runtime.onInstalled.addListener((details) => {
    updateBadge();
    if (details?.reason === 'install') {
      browser.tabs.create({ url: 'https://ai-context-companion.vercel.app/' });
    }
  });
  browser.alarms?.create?.('badge', { periodInMinutes: 5 });
  browser.alarms?.onAlarm.addListener(updateBadge);
});
