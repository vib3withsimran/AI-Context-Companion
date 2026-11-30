import { browser, defineBackground } from '#imports';
import { eventsItem, getSettings, sessionsItem, warnedItem } from '@/lib/storage';
import { usageFor } from '@/lib/usage';
import { PROVIDER_IDS, PROVIDERS } from '@/lib/providers';
import { improvePrompt } from '@/lib/improve';
import type { LimitWarning, ProviderId } from '@/lib/types';

const WEEK = 7 * 24 * 3_600_000;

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
  // ---- CLAUDE (Exact API reading with null bucket resilience) ----
  if (provider === 'claude') {
    try {
      let orgId: string | null = null;
      try {
        const lastOrgCookie = await browser.cookies.get({ url: 'https://claude.ai', name: 'lastActiveOrg' });
        if (lastOrgCookie?.value) orgId = lastOrgCookie.value;
      } catch { /* ignore */ }

      if (!orgId) {
        try {
          const orgRes = await fetch('https://claude.ai/api/organizations', {
            credentials: 'include',
            headers: { Accept: 'application/json' },
          });
          if (orgRes.ok) {
            const orgs = await orgRes.json();
            orgId = orgs?.[0]?.uuid || orgs?.[0]?.id || null;
          }
        } catch { /* ignore */ }
      }

      if (!orgId) return null;

      const usageRes = await fetch(`https://claude.ai/api/organizations/${orgId}/usage`, {
        credentials: 'include',
        headers: { Accept: 'application/json' },
      });

      if (usageRes.ok) {
        const data = await usageRes.json();
        const win = data?.five_hour || data?.session;
        const weekly = data?.seven_day;
        const opus = data?.seven_day_opus;
        const sonnet = data?.seven_day_sonnet;

        // Pick highest active bucket
        const target = (win?.utilization != null) ? win
          : (weekly?.utilization != null) ? weekly
          : (opus?.utilization != null) ? opus
          : (sonnet?.utilization != null) ? sonnet
          : null;

        if (target && typeof target.utilization === 'number') {
          const pct = Math.min(100, Math.max(0, Math.round(target.utilization)));
          return {
            detected: true,
            message: pct >= 80 ? `Claude at ${pct}% — limit approaching` : `Claude session: ${pct}% used`,
            resetsIn: buildResetString(target.resets_at),
            percentage: pct,
            isRealQuota: true,
            confidence: 'exact',
            source: 'api',
          };
        }
      }
    } catch (e) {
      console.warn('[AI-CC] Claude quota check:', e);
    }
  }

  // ---- CHATGPT (Check user accounts endpoint) ----
  if (provider === 'chatgpt') {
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
          const parsed = parseChatGPTData(data);
          if (parsed) return parsed;
        }
      } catch { /* try next */ }
    }
  }

  return null;
}

function parseChatGPTData(data: any): LimitWarning | null {
  if (!data) return null;

  // Rate limits progress / message limit
  const ml = data?.message_limit || data?.limits_progress?.default;
  if (ml && (ml.cap !== undefined || ml.remaining !== undefined)) {
    const cap = ml.cap ?? 80;
    const remaining = ml.remaining ?? cap;
    const used = cap - remaining;
    const pct = Math.round((used / cap) * 100);
    return {
      detected: true,
      message: `ChatGPT: ${remaining} messages left of ${cap}`,
      resetsIn: ml.reset_time ? buildResetString(new Date(ml.reset_time * 1000).toISOString()) : null,
      percentage: pct,
      isRealQuota: true,
      confidence: 'exact',
      source: 'api',
      remaining,
    };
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
