import { browser, defineContentScript } from '#imports';
import { MATCHES, PROVIDER_IDS, PROVIDERS, detectProvider } from '@/lib/providers';
import {
  detectLimitWarning,
  detectModel,
  findInput,
  getInputText,
  scrapeMessages,
  setInputText,
  userMessageCount,
} from '@/lib/scrapers';
import { getSettings, pendingItem } from '@/lib/storage';
import { extractHandoffSections, renderCapsule } from '@/lib/handoff';
import type { Conversation, LimitWarning, ProviderId } from '@/lib/types';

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
  // 1. Try background cookie-privileged query first
  try {
    const bgRes: any = await browser.runtime.sendMessage({ type: 'GET_REAL_QUOTA', provider });
    if (bgRes?.quota?.detected) {
      return bgRes.quota;
    }
  } catch {
    /* fallback to content page queries */
  }

  // 2. Fallback to origin-level fetch if on claude.ai
  if (provider === 'claude') {
    try {
      const orgsRes = await fetch('/api/organizations', { credentials: 'include' });
      if (orgsRes.ok) {
        const orgs = await orgsRes.json();
        const orgId = orgs?.[0]?.id || orgs?.[0]?.uuid;
        if (orgId) {
          const usageRes = await fetch(`/api/organizations/${orgId}/usage`, { credentials: 'include' });
          if (usageRes.ok) {
            const data = await usageRes.json();
            const fiveHour = data?.five_hour || data?.session || data?.seven_day;
            const resetsAt = fiveHour?.resets_at
              ? new Date(fiveHour.resets_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
              : null;
            const utilization =
              fiveHour?.utilization ?? (data?.used && data?.limit ? data.used / data.limit : null);
            if (utilization !== null && utilization !== undefined) {
              const pct = Math.round(utilization * 100);
              return {
                detected: true,
                message: pct >= 80 ? `Claude Limit Warning (${pct}% used)` : `Claude Session: ${pct}% used`,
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

function mountFloatingPill(provider: ProviderId) {
  if (document.getElementById('ai-companion-pill-host')) return;

  const host = document.createElement('div');
  host.id = 'ai-companion-pill-host';
  host.style.cssText =
    'all:initial;position:fixed;z-index:2147483640;right:24px;bottom:80px;font-family:system-ui,-apple-system,sans-serif';
  const root = host.attachShadow({ mode: 'open' });

  root.innerHTML = `
    <style>
      .pill {
        display: flex; align-items: center; gap: 6px;
        background: rgba(15, 17, 30, 0.88); backdrop-filter: blur(16px); -webkit-backdrop-filter: blur(16px);
        color: #e2e8f0; font-size: 12px; font-weight: 500;
        padding: 7px 12px; border-radius: 9999px; cursor: pointer;
        border: 1px solid rgba(255, 255, 255, 0.18);
        box-shadow: 0 4px 20px rgba(0, 0, 0, 0.35);
        transition: all 0.2s ease; user-select: none;
      }
      .pill:hover { background: rgba(30, 35, 60, 0.95); transform: translateY(-1px); border-color: rgba(99, 102, 241, 0.5); }
      .menu {
        display: none; position: absolute; bottom: 42px; right: 0;
        width: 230px; background: rgba(18, 20, 36, 0.95);
        backdrop-filter: blur(20px); -webkit-backdrop-filter: blur(20px);
        border: 1px solid rgba(255, 255, 255, 0.15); border-radius: 14px;
        box-shadow: 0 10px 40px rgba(0, 0, 0, 0.5);
        padding: 10px; color: #fff; flex-direction: column; gap: 8px;
      }
      .menu.open { display: flex; }
      .menu-header { display: flex; justify-content: space-between; align-items: center; font-size: 11px; opacity: 0.6; text-transform: uppercase; font-weight: 600; padding: 0 2px; }
      .btn {
        background: rgba(255, 255, 255, 0.08); border: 1px solid rgba(255, 255, 255, 0.12);
        color: #f1f5f9; padding: 7px 10px; border-radius: 8px;
        font-size: 11px; font-weight: 500; cursor: pointer; text-align: left;
        transition: all 0.15s ease; display: flex; align-items: center; justify-content: space-between;
      }
      .btn:hover { background: rgba(99, 102, 241, 0.25); border-color: rgba(99, 102, 241, 0.4); }
      .targets { display: flex; flex-wrap: wrap; gap: 4px; }
      .target-btn {
        background: rgba(255, 255, 255, 0.06); border: 1px solid rgba(255, 255, 255, 0.1);
        color: #93c5fd; padding: 4px 8px; border-radius: 6px; font-size: 11px;
        cursor: pointer; transition: all 0.15s;
      }
      .target-btn:hover { background: rgba(147, 197, 253, 0.2); }
      .close-btn { background: none; border: none; color: rgba(255, 255, 255, 0.4); cursor: pointer; font-size: 13px; }
      .close-btn:hover { color: #fff; }
    </style>
    <div class="pill" id="pill-trigger">
      <span>🧠</span>
      <span>Quick Handoff</span>
    </div>
    <div class="menu" id="pill-menu">
      <div class="menu-header">
        <span>AI Context Companion</span>
        <button class="close-btn" id="close-menu">✕</button>
      </div>
      <button class="btn" id="copy-capsule">
        <span>📋 Copy Context Capsule</span>
      </button>
      <div class="menu-header">
        <span>Transfer To</span>
      </div>
      <div class="targets" id="target-container"></div>
    </div>
  `;

  document.body.appendChild(host);

  const pill = root.getElementById('pill-trigger')!;
  const menu = root.getElementById('pill-menu')!;
  const closeBtn = root.getElementById('close-menu')!;
  const copyBtn = root.getElementById('copy-capsule')!;
  const targetContainer = root.getElementById('target-container')!;

  pill.addEventListener('click', () => menu.classList.toggle('open'));
  closeBtn.addEventListener('click', () => menu.classList.remove('open'));

  const getHandoffText = () => {
    const { messages } = scrapeMessages(provider);
    if (!messages.length) return null;
    const conv: Conversation = {
      provider,
      title: document.title.replace(/\s*[-|–].*$/, '') || 'Untitled',
      url: location.href,
      model: detectModel(provider),
      messages,
      structured: true,
    };
    const sections = extractHandoffSections(conv);
    return renderCapsule(sections).text;
  };

  copyBtn.addEventListener('click', async () => {
    const text = getHandoffText();
    if (!text) {
      toast('No conversation found to copy.');
      return;
    }
    await navigator.clipboard.writeText(text).catch(() => {});
    menu.classList.remove('open');
    toast('Context Capsule copied to clipboard!');
  });

  const targets = PROVIDER_IDS.filter((p) => p !== provider).slice(0, 4);
  targets.forEach((to) => {
    const btn = document.createElement('button');
    btn.className = 'target-btn';
    btn.textContent = `→ ${PROVIDERS[to].name}`;
    btn.addEventListener('click', async () => {
      const text = getHandoffText();
      if (!text) {
        toast('No conversation found to transfer.');
        return;
      }
      await pendingItem.setValue({ provider: to, text, expires: Date.now() + 120_000 });
      await navigator.clipboard.writeText(text).catch(() => {});
      menu.classList.remove('open');
      browser.runtime.sendMessage({ type: 'TRANSFER', to }).catch(() => {});
    });
    targetContainer.appendChild(btn);
  });
}

export default defineContentScript({
  matches: MATCHES,
  runAt: 'document_idle',
  main() {
    const provider = detectProvider(location.hostname);
    if (!provider) return;

    // Mount In-Chat Floating Quick-Handoff Pill if enabled in Settings
    getSettings().then((s) => {
      if (s.showFloatingPill !== false) {
        mountFloatingPill(provider);
      }
    });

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
