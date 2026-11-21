import { browser, defineContentScript } from '#imports';
import { MATCHES, detectProvider } from '@/lib/providers';
import {
  detectLimitWarning,
  detectModel,
  findInput,
  getInputText,
  scrapeMessages,
  setInputText,
  userMessageCount,
} from '@/lib/scrapers';
import { pendingItem } from '@/lib/storage';
import type { LimitWarning, ProviderId } from '@/lib/types';

function toast(text: string) {
  const host = document.createElement('div');
  host.style.cssText = 'all:initial;position:fixed;z-index:2147483647;right:20px;bottom:20px';
  const root = host.attachShadow({ mode: 'closed' });
  root.innerHTML = `
    <style>
      .t{font:500 13px/1.4 ui-sans-serif,system-ui,sans-serif;color:#fff;max-width:320px;padding:12px 16px;border-radius:16px;
         background:rgba(20,22,40,.85);backdrop-filter:blur(20px) saturate(160%);-webkit-backdrop-filter:blur(20px) saturate(160%);
         border:1px solid rgba(255,255,255,.18);box-shadow:0 10px 40px rgba(0,0,0,.5),inset 0 1px 0 rgba(255,255,255,.15)}
    </style><div class="t"></div>`;
  root.querySelector('.t')!.textContent = text;
  document.body.appendChild(host);
  setTimeout(() => host.remove(), 6000);
}

async function fetchRealQuota(provider: ProviderId): Promise<LimitWarning | null> {
  if (provider === 'claude') {
    try {
      const orgsRes = await fetch('/api/organizations', { credentials: 'include' });
      if (orgsRes.ok) {
        const orgs = await orgsRes.json();
        const orgId = orgs?.[0]?.id;
        if (orgId) {
          const usageRes = await fetch(`/api/organizations/${orgId}/usage`, { credentials: 'include' });
          if (usageRes.ok) {
            const data = await usageRes.json();
            const fiveHour = data?.five_hour || data?.session;
            const resetsAt = fiveHour?.resets_at
              ? new Date(fiveHour.resets_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
              : null;
            const utilization =
              fiveHour?.utilization ?? (data?.used && data?.limit ? data.used / data.limit : null);
            if (utilization !== null && utilization !== undefined) {
              const pct = Math.round(utilization * 100);
              return {
                detected: true,
                message: `Claude Session Limit: ${pct}% used`,
                resetsIn: resetsAt ? `Resets at ${resetsAt}` : null,
                percentage: pct,
                isRealQuota: true,
              };
            }
          }
        }
      }
    } catch {
      /* fallback */
    }
  }

  if (provider === 'chatgpt') {
    try {
      const res = await fetch('/backend-api/wham/usage', { credentials: 'include' });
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
    } catch {
      /* fallback */
    }
  }

  return detectLimitWarning(provider);
}

export default defineContentScript({
  matches: MATCHES,
  runAt: 'document_idle',
  main() {
    const provider = detectProvider(location.hostname);
    if (!provider) return;

    // ---- usage tracking: a +1 jump in user messages = a sent prompt. Bigger jumps = history loading. ----
    const counts = new Map<string, number>();
    let timer: number | undefined;
    const check = () => {
      const key = location.pathname;
      const n = userMessageCount(provider);
      const prev = counts.get(key);
      counts.set(key, n);
      if (prev === undefined) return;
      if (n - prev === 1) {
        browser.runtime
          .sendMessage({
            type: 'MSG_SENT',
            provider,
            model: detectModel(provider),
            sessionId: `${provider}:${key}`,
            title: document.title,
          })
          .catch(() => {});
      }
    };
    const schedule = () => {
      clearTimeout(timer);
      timer = window.setTimeout(check, 600);
    };
    setTimeout(check, 1500); // baseline
    new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true });

    // ---- popup requests ----
    browser.runtime.onMessage.addListener((msg: any, _s, sendResponse) => {
      if (msg?.type === 'CHECK_LIMIT') {
        fetchRealQuota(provider).then((limitWarning) => {
          sendResponse({ limitWarning });
        });
        return true;
      }

      if (msg?.type === 'GET_CONVERSATION') {
        const { messages, structured } = scrapeMessages(provider);
        fetchRealQuota(provider).then((limitWarning) => {
          sendResponse({
            provider,
            title: document.title.replace(/\s*[-|–].*$/, '') || 'Untitled',
            url: location.href,
            model: detectModel(provider),
            messages,
            structured,
            limitWarning,
          });
        });
        return true;
      }

      switch (msg?.type) {
        case 'GET_INPUT': {
          const el = findInput();
          sendResponse({ text: el ? getInputText(el) : '' });
          break;
        }
        case 'SET_INPUT': {
          const el = findInput();
          if (el) setInputText(el, msg.text);
          sendResponse({ ok: !!el });
          break;
        }
        case 'TOAST':
          toast(msg.text);
          sendResponse({ ok: true });
          break;
      }
    });

    // ---- cross-model continuity: insert a pending handoff into this site's input ----
    (async () => {
      const pending = await pendingItem.getValue();
      if (!pending || pending.provider !== provider || pending.expires < Date.now()) return;
      const started = Date.now();
      const iv = setInterval(async () => {
        const el = findInput();
        if (el) {
          clearInterval(iv);
          setInputText(el, pending.text);
          await pendingItem.setValue(null);
          toast(`Context inserted into ${provider}. Review it, then press send.`);
        } else if (Date.now() - started > 20000) clearInterval(iv);
      }, 500);
    })();
  },
});
