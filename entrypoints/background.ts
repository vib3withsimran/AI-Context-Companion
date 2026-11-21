import { browser, defineBackground } from '#imports';
import { eventsItem, getSettings, sessionsItem, warnedItem } from '@/lib/storage';
import { usageFor } from '@/lib/usage';
import { PROVIDER_IDS, PROVIDERS } from '@/lib/providers';
import type { LimitWarning, ProviderId } from '@/lib/types';

const WEEK = 7 * 24 * 3_600_000;

async function fetchRealQuotaFromBackground(provider: ProviderId): Promise<LimitWarning | null> {
  if (provider === 'claude') {
    try {
      // 1. Try finding org ID from cookie
      let orgId: string | null = null;
      try {
        const orgCookie = await browser.cookies.get({ url: 'https://claude.ai', name: 'lastActiveOrg' });
        if (orgCookie?.value) {
          orgId = orgCookie.value;
        }
      } catch {
        /* cookie read fallback */
      }

      // 2. Fallback: fetch organizations list
      if (!orgId) {
        const orgRes = await fetch('https://claude.ai/api/organizations', { credentials: 'include' });
        if (orgRes.ok) {
          const orgs = await orgRes.json();
          orgId = orgs?.[0]?.id || orgs?.[0]?.uuid;
        }
      }

      if (orgId) {
        const usageRes = await fetch(`https://claude.ai/api/organizations/${orgId}/usage`, { credentials: 'include' });
        if (usageRes.ok) {
          const data = await usageRes.json();
          const windowData = data?.five_hour || data?.session || data?.seven_day;
          // utilization from Claude API is already 0–100 (not 0–1)
          // For five_hour/session keys: direct percent. For manual calc (used/limit): multiply by 100.
          const rawUtil = windowData?.utilization;
          const utilization = rawUtil !== undefined && rawUtil !== null
            ? rawUtil  // already 0–100
            : (data?.used && data?.limit ? (data.used / data.limit) * 100 : null);
          if (utilization !== null && utilization !== undefined) {
            const pct = Math.round(utilization);
            let resetsIn: string | null = null;
            if (windowData?.resets_at) {
              const resetDate = new Date(windowData.resets_at);
              const now = new Date();
              const diffMs = resetDate.getTime() - now.getTime();
              const timeStr = resetDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
              if (diffMs > 0) {
                const diffMin = Math.round(diffMs / 60000);
                const hrs = Math.floor(diffMin / 60);
                const mins = diffMin % 60;
                const durStr = hrs > 0 ? `${hrs}h ${mins}m` : `${mins}m`;
                resetsIn = `Resets at ${timeStr} (in ${durStr})`;
              } else {
                resetsIn = `Resets at ${timeStr}`;
              }
            }
            return {
              detected: true,
              message: pct >= 80 ? `Claude Limit Warning (${pct}% used)` : `Claude Session: ${pct}% used`,
              resetsIn,
              percentage: pct,
              isRealQuota: true,
            };
          }
        }
      }
    } catch (e) {
      console.warn('Claude quota check failed:', e);
    }
  }

  if (provider === 'chatgpt') {
    try {
      const res = await fetch('https://chatgpt.com/backend-api/wham/usage', { credentials: 'include' });
      if (res.ok) {
        const data = await res.json();
        if (data?.cap || data?.limit) {
          const used = data.used || 0;
          const cap = data.cap || data.limit || 1;
          const pct = Math.round((used / cap) * 100);
          return {
            detected: true,
            message: `ChatGPT Quota: ${used}/${cap} used (${pct}%)`,
            percentage: pct,
            isRealQuota: true,
          };
        }
      }
    } catch (e) {
      console.warn('ChatGPT quota check failed:', e);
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
