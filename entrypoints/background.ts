import { browser, defineBackground } from '#imports';
import { eventsItem, getSettings, sessionsItem, warnedItem } from '@/lib/storage';
import { usageFor } from '@/lib/usage';
import { PROVIDER_IDS, PROVIDERS } from '@/lib/providers';
import type { LimitWarning, ProviderId } from '@/lib/types';

const WEEK = 7 * 24 * 3_600_000;

// ============================================================================
// REAL QUOTA FETCHING — runs in background service worker
//
// MV3 service workers do NOT have a cookie jar, so `credentials: 'include'`
// does nothing on cross-origin fetches.  Instead, we:
//   1. Read all cookies for the domain via `chrome.cookies.getAll()`
//   2. Build a manual `Cookie:` header string
//   3. Attach it to our fetch call
//
// This is exactly how other extensions (claude-meter, quota-tracker) do it.
// ============================================================================

/** Build a `Cookie: k1=v1; k2=v2` header value from all cookies for a domain. */
async function getCookieHeader(domain: string): Promise<string> {
  try {
    const cookies = await browser.cookies.getAll({ domain });
    return cookies.map((c) => `${c.name}=${c.value}`).join('; ');
  } catch {
    return '';
  }
}

/** Find a specific cookie value by name for a domain. */
async function getCookieValue(domain: string, name: string): Promise<string | null> {
  try {
    const c = await browser.cookies.get({ url: `https://${domain}`, name });
    return c?.value ?? null;
  } catch {
    return null;
  }
}

function buildResetString(resetsAt: string | null | undefined): string | null {
  if (!resetsAt) return null;
  try {
    const d = new Date(resetsAt);
    const now = new Date();
    const diffMs = d.getTime() - now.getTime();
    const timeStr = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    if (diffMs <= 0) return `Resets at ${timeStr}`;
    const mins = Math.round(diffMs / 60000);
    const hrs = Math.floor(mins / 60);
    const rem = mins % 60;
    const dur = hrs > 0 ? `${hrs}h ${rem}m` : `${rem}m`;
    return `Resets at ${timeStr} (in ${dur})`;
  } catch { return null; }
}

async function fetchRealQuotaFromBackground(provider: ProviderId): Promise<LimitWarning | null> {
  // ---- CLAUDE ----
  if (provider === 'claude') {
    try {
      const cookieHeader = await getCookieHeader('claude.ai');
      if (!cookieHeader) return null; // not logged in

      // 1. Get org ID from cookie
      let orgId = await getCookieValue('claude.ai', 'lastActiveOrg');

      // 2. Fallback: fetch organizations list with full cookie header
      if (!orgId) {
        try {
          const orgRes = await fetch('https://claude.ai/api/organizations', {
            headers: {
              'Accept': 'application/json',
              'Content-Type': 'application/json',
              'Cookie': cookieHeader,
            },
          });
          if (orgRes.ok) {
            const orgs = await orgRes.json();
            orgId = orgs?.[0]?.id || orgs?.[0]?.uuid || null;
          }
        } catch { /* ignore */ }
      }

      if (!orgId) return null;

      // 3. Fetch usage with full cookie header
      const usageRes = await fetch(`https://claude.ai/api/organizations/${orgId}/usage`, {
        headers: {
          'Accept': 'application/json',
          'Content-Type': 'application/json',
          'Cookie': cookieHeader,
        },
      });

      if (usageRes.ok) {
        const data = await usageRes.json();
        // Claude API returns: { five_hour: { utilization: 33, resets_at: "ISO" }, seven_day: {...} }
        // utilization is 0–100 (percent), NOT 0–1
        const win = data?.five_hour || data?.session;
        const weekly = data?.seven_day;

        if (win?.utilization !== undefined && win.utilization !== null) {
          const pct = Math.round(win.utilization);
          return {
            detected: true,
            message: pct >= 80 ? `Claude session at ${pct}% — approaching limit` : `Claude session: ${pct}% used`,
            resetsIn: buildResetString(win.resets_at),
            percentage: pct,
            isRealQuota: true,
          };
        }
        if (weekly?.utilization !== undefined && weekly.utilization !== null) {
          const pct = Math.round(weekly.utilization);
          return {
            detected: true,
            message: `Claude weekly quota: ${pct}% used`,
            resetsIn: buildResetString(weekly.resets_at),
            percentage: pct,
            isRealQuota: true,
          };
        }
      }
    } catch (e) {
      console.warn('[AI-CC] Claude quota check failed:', e);
    }
  }

  // ---- CHATGPT ----
  if (provider === 'chatgpt') {
    try {
      const cookieHeader = await getCookieHeader('chatgpt.com');
      if (!cookieHeader) return null;

      // Try /backend-api/conversation_limit first (the primary rate limit endpoint)
      let data: any = null;
      for (const endpoint of [
        'https://chatgpt.com/backend-api/conversation_limit',
        'https://chatgpt.com/backend-api/sentinel/chat-requirements',
      ]) {
        try {
          const res = await fetch(endpoint, {
            headers: {
              'Accept': 'application/json',
              'Content-Type': 'application/json',
              'Cookie': cookieHeader,
            },
          });
          if (res.ok) {
            data = await res.json();
            break;
          }
        } catch { /* try next */ }
      }

      if (!data) return null;

      // Parse the response — multiple possible shapes:
      // Shape 1: { message_limit: { remaining: 42, cap: 50, reset_time: epoch } }
      // Shape 2: { rate_limits: [{ message_window: { capacity, used, ... } }] }
      // Shape 3: { remaining_message_count: X, message_cap: Y }

      // Try shape 1
      const ml = data?.message_limit;
      if (ml && (ml.cap || ml.allowed !== undefined)) {
        const cap = ml.cap ?? 80;
        const remaining = ml.remaining ?? cap;
        const used = cap - remaining;
        const pct = Math.round((used / cap) * 100);
        const resetEpoch = ml.reset_time;
        return {
          detected: true,
          message: `ChatGPT: ${remaining} messages left of ${cap}`,
          resetsIn: resetEpoch ? buildResetString(new Date(resetEpoch * 1000).toISOString()) : null,
          percentage: pct,
          isRealQuota: true,
        };
      }

      // Try shape 2
      const rl = data?.rate_limits;
      if (Array.isArray(rl) && rl.length > 0) {
        const first = rl[0];
        const mw = first?.message_window;
        if (mw?.capacity) {
          const used = mw.used ?? 0;
          const cap = mw.capacity;
          const pct = Math.round((used / cap) * 100);
          const resetSec = first?.reset_after_seconds;
          let resetsIn: string | null = null;
          if (resetSec) {
            const resetDate = new Date(Date.now() + resetSec * 1000);
            resetsIn = buildResetString(resetDate.toISOString());
          }
          return {
            detected: true,
            message: `ChatGPT: ${used}/${cap} used (${first?.model_slug ?? 'gpt-4o'})`,
            resetsIn,
            percentage: pct,
            isRealQuota: true,
          };
        }
      }

      // Try shape 3 (simple remaining count)
      if (data?.remaining_message_count !== undefined) {
        const remaining = data.remaining_message_count;
        const cap = data.message_cap ?? 80;
        const used = cap - remaining;
        const pct = Math.round((used / cap) * 100);
        return {
          detected: true,
          message: `ChatGPT: ${remaining} messages left of ${cap}`,
          percentage: pct,
          isRealQuota: true,
        };
      }
    } catch (e) {
      console.warn('[AI-CC] ChatGPT quota check failed:', e);
    }
  }

  return null;
}

async function updateBadge() {
  const [s, events] = await Promise.all([getSettings(), eventsItem.getValue()]);
  let top = 0;
  for (const p of PROVIDER_IDS) top = Math.max(top, usageFor(events, p, s.limits[p]).ratio);
  const pct = Math.round(top * 100);
  await browser.action.setBadgeText({ text: pct > 0 ? `${pct}` : '' });
  await browser.action.setBadgeBackgroundColor({ color: top >= s.threshold ? '#f43f5e' : '#6366f1' });
}

async function onMessageSent(msg: any, tabId?: number) {
  const provider = msg.provider as ProviderId;
  const now = Date.now();
  const settings = await getSettings();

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

  const stat = usageFor(events, provider, settings.limits[provider]);
  if (stat.ratio >= settings.threshold && tabId) {
    const warned = await warnedItem.getValue();
    const windowMs = settings.limits[provider].windowHours * 3_600_000;
    if (!warned[provider] || now - warned[provider] > windowMs) {
      warned[provider] = now;
      await warnedItem.setValue(warned);
      const left = Math.max(0, stat.limit - stat.used);
      try {
        await browser.tabs.sendMessage(tabId, {
          type: 'TOAST',
          text: `${PROVIDERS[provider].name}: ${stat.used}/${stat.limit} messages used (${left} left). Consider saving a handoff.`,
        });
      } catch {
        /* tab gone */
      }
    }
  }
  await updateBadge();
}

export default defineBackground(() => {
  browser.runtime.onMessage.addListener((msg: any, sender, sendResponse) => {
    if (msg?.type === 'MSG_SENT') {
      onMessageSent(msg, sender.tab?.id).then(() => sendResponse({ ok: true }));
      return true;
    }
    if (msg?.type === 'GET_REAL_QUOTA' && msg?.provider) {
      fetchRealQuotaFromBackground(msg.provider as ProviderId)
        .then((quota) => sendResponse({ quota }))
        .catch(() => sendResponse({ quota: null }));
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

  // Handle keyboard shortcut (Alt+H / Cmd+Shift+H)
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
  browser.runtime.onInstalled.addListener(updateBadge);
  browser.alarms?.create?.('badge', { periodInMinutes: 5 });
  browser.alarms?.onAlarm.addListener(updateBadge);
});
