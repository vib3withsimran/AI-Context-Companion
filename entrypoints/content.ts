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

function toast(text: string, onUndo?: () => void) {
  const host = document.createElement('div');
  host.style.cssText = 'all:initial;position:fixed;z-index:2147483647;right:20px;bottom:20px';
  const root = host.attachShadow({ mode: 'closed' });
  root.innerHTML = `
    <style>
      .t{display:flex;align-items:center;gap:10px;font:500 13px/1.4 ui-sans-serif,system-ui,sans-serif;color:#fff;max-width:340px;padding:12px 16px;border-radius:16px;
         background:rgba(20,22,40,.9);backdrop-filter:blur(20px) saturate(160%);-webkit-backdrop-filter:blur(20px) saturate(160%);
         border:1px solid rgba(255,255,255,.18);box-shadow:0 10px 40px rgba(0,0,0,.5),inset 0 1px 0 rgba(255,255,255,.15)}
      .u{background:rgba(99,102,241,.28);border:1px solid rgba(129,140,248,.5);color:#e0e7ff;border-radius:8px;padding:4px 9px;font-size:11px;font-weight:600;cursor:pointer;white-space:nowrap}
      .u:hover{background:rgba(99,102,241,.45)}
    </style><div class="t"><span class="m"></span></div>`;
  root.querySelector('.m')!.textContent = text;
  if (onUndo) {
    const btn = document.createElement('button');
    btn.className = 'u';
    btn.textContent = 'Undo';
    btn.addEventListener('click', () => {
      onUndo();
      host.remove();
    });
    root.querySelector('.t')!.appendChild(btn);
  }
  document.body.appendChild(host);
  setTimeout(() => host.remove(), onUndo ? 8000 : 6000);
}

async function fetchRealQuota(provider: ProviderId): Promise<LimitWarning | null> {
  // ---- Strategy ----
  // 1. Content script same-origin fetch (cookies auto-sent for same-origin)
  // 2. If that fails, ask background worker (which uses chrome.cookies.getAll
  //    to manually build Cookie headers — works for httpOnly cookies)
  // 3. Final fallback: DOM text pattern matching

  // ---- CLAUDE (content script same-origin) ----
  if (provider === 'claude') {
    try {
      // Get org ID — try multiple sources
      let orgId: string | null = null;

      // 1a. Non-httpOnly cookie
      const cookieMatch = document.cookie.match(/(?:^|;\s*)lastActiveOrg=([a-zA-Z0-9_-]+)/);
      if (cookieMatch) orgId = cookieMatch[1];

      // 1b. localStorage
      if (!orgId) {
        try {
          orgId =
            localStorage.getItem('lastActiveOrg') ||
            localStorage.getItem('currentOrganizationId') ||
            localStorage.getItem('activeOrgId');
        } catch { /* sandboxed */ }
      }

      // 1c. __NEXT_DATA__
      if (!orgId) {
        try {
          const nextData = (window as any).__NEXT_DATA__;
          orgId = nextData?.props?.pageProps?.organizationId || nextData?.query?.orgId || null;
        } catch { /* ignore */ }
      }

      // 1d. Same-origin fetch to /api/organizations (cookies auto-sent)
      // CRITICAL: MUST use `uuid` (UUID string), NOT numeric `id`!
      if (!orgId) {
        try {
          const r = await fetch('/api/organizations', { credentials: 'include', headers: { accept: 'application/json' } });
          if (r.ok) {
            const orgs = await r.json();
            orgId = orgs?.[0]?.uuid || orgs?.[0]?.id || null;
          }
        } catch { /* ignore */ }
      }

      if (orgId) {
        const r = await fetch(`/api/organizations/${orgId}/usage`, {
          credentials: 'include',
          headers: { accept: 'application/json' },
        });
        if (r.ok) {
          const data = await r.json();
          const win = data?.five_hour || data?.session;
          const weekly = data?.seven_day;
          const opus = data?.seven_day_opus;
          const sonnet = data?.seven_day_sonnet;

          const target =
            win?.utilization != null
              ? win
              : weekly?.utilization != null
              ? weekly
              : opus?.utilization != null
              ? opus
              : sonnet?.utilization != null
              ? sonnet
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
      }
    } catch { /* ignore */ }
  }

  // ---- CHATGPT (content script same-origin) ----
  if (provider === 'chatgpt') {
    // Try multiple known endpoints — ChatGPT changes these frequently
    for (const path of [
      '/backend-api/accounts/check/v4-2023-04-27',
      '/backend-api/sentinel/chat-requirements',
      '/backend-api/wham/usage',
    ]) {
      try {
        const r = await fetch(path, {
          credentials: 'include',
          headers: { accept: 'application/json' },
        });
        if (r.ok) {
          const data = await r.json();
          const result = parseChatGPTLimitResponse(data);
          if (result) return result;
        }
      } catch { /* try next */ }
    }
  }

  // ---- BACKGROUND WORKER FALLBACK ----
  // Background has chrome.cookies access and can build manual Cookie headers
  // for httpOnly cookies that content scripts can't read via document.cookie
  if (provider === 'claude' || provider === 'chatgpt') {
    try {
      const bgRes: any = await browser.runtime.sendMessage({ type: 'GET_REAL_QUOTA', provider });
      if (bgRes?.quota?.detected) return bgRes.quota;
    } catch { /* ignore */ }
  }

  // ---- Final fallback: DOM text pattern matching ----
  return detectLimitWarning(provider);
}

/** Parse the various ChatGPT rate limit response shapes into a LimitWarning */
function parseChatGPTLimitResponse(data: any): LimitWarning | null {
  if (!data) return null;

  // Shape 1: { message_limit: { remaining, cap, reset_time } }
  const ml = data?.message_limit;
  if (ml && (ml.cap || ml.remaining !== undefined)) {
    const cap = ml.cap ?? 80;
    const remaining = ml.remaining ?? cap;
    const used = cap - remaining;
    const pct = Math.round((used / cap) * 100);
    let resetsIn: string | null = null;
    if (ml.reset_time) {
      resetsIn = buildResetString(new Date(ml.reset_time * 1000).toISOString());
    }
    return {
      detected: true,
      message: `ChatGPT: ${remaining} messages left of ${cap}`,
      resetsIn,
      percentage: pct,
      isRealQuota: true,
    };
  }

  // Shape 2: { rate_limits: [{ message_window: { capacity, used } }] }
  const rl = data?.rate_limits;
  if (Array.isArray(rl) && rl.length > 0) {
    const first = rl[0];
    const mw = first?.message_window;
    if (mw?.capacity) {
      const used = mw.used ?? 0;
      const cap = mw.capacity;
      const pct = Math.round((used / cap) * 100);
      let resetsIn: string | null = null;
      if (first?.reset_after_seconds) {
        resetsIn = buildResetString(new Date(Date.now() + first.reset_after_seconds * 1000).toISOString());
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

  // Shape 3: { remaining_message_count, message_cap }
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

  return null;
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

async function triggerInlineImprove(provider: ProviderId) {
  const el = findInput();
  if (!el) {
    toast('No chat input box found.');
    return;
  }
  const original = getInputText(el);
  if (!original.trim()) {
    toast('Type a prompt first to improve it.');
    return;
  }
  try {
    const res: any = await browser.runtime.sendMessage({
      type: 'IMPROVE_INLINE',
      text: original,
      provider,
    });
    if (!res?.ok || !res?.result?.text) {
      toast('Could not improve prompt right now.');
      return;
    }
    const targetEl = findInput() || el;
    setInputText(targetEl, res.result.text);
    const label = res.result.mode === 'ai' ? res.result.providerUsed : 'Local';
    const shield = res.result.redactedCount > 0 ? ` · 🛡️ ${res.result.redactedCount} redacted` : '';
    toast(`✨ Improved (${label}${shield})`, () => {
      const restoreEl = findInput() || targetEl;
      setInputText(restoreEl, original);
    });
  } catch {
    toast('Extension updated — refresh this tab once.');
  }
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
      .pill-bar {
        display: flex; align-items: center;
        background: rgba(15, 17, 30, 0.9); backdrop-filter: blur(16px); -webkit-backdrop-filter: blur(16px);
        border: 1px solid rgba(255, 255, 255, 0.18); border-radius: 9999px;
        box-shadow: 0 4px 20px rgba(0, 0, 0, 0.35); overflow: hidden; user-select: none;
      }
      .pill-btn {
        display: flex; align-items: center; gap: 5px; background: transparent; border: none;
        color: #e2e8f0; font-size: 12px; font-weight: 500; padding: 7px 11px; cursor: pointer;
        transition: background 0.15s ease;
      }
      .pill-btn:hover { background: rgba(99, 102, 241, 0.25); color: #fff; }
      .pill-sep { width: 1px; height: 16px; background: rgba(255, 255, 255, 0.16); }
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
    <div class="pill-bar">
      <button class="pill-btn" id="pill-improve-quick" title="Improve current prompt (Alt+I)">
        <span>✨</span>
        <span>Improve</span>
      </button>
      <span class="pill-sep"></span>
      <button class="pill-btn" id="pill-trigger">
        <span>🧠</span>
        <span>Companion ▾</span>
      </button>
    </div>
    <div class="menu" id="pill-menu">
      <div class="menu-header">
        <span>AI Context Companion</span>
        <button class="close-btn" id="close-menu">✕</button>
      </div>
      <button class="btn" id="improve-inline">
        <span>✨ Improve Prompt</span>
        <span style="opacity:.55;font-size:10px">Alt+I</span>
      </button>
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
  const pillImproveQuick = root.getElementById('pill-improve-quick')!;
  const menu = root.getElementById('pill-menu')!;
  const closeBtn = root.getElementById('close-menu')!;
  const improveBtn = root.getElementById('improve-inline')!;
  const copyBtn = root.getElementById('copy-capsule')!;
  const targetContainer = root.getElementById('target-container')!;

  pill.addEventListener('click', () => menu.classList.toggle('open'));
  closeBtn.addEventListener('click', () => menu.classList.remove('open'));
  pillImproveQuick.addEventListener('click', async () => {
    menu.classList.remove('open');
    await triggerInlineImprove(provider);
  });

  improveBtn.addEventListener('click', async () => {
    menu.classList.remove('open');
    await triggerInlineImprove(provider);
  });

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
    await navigator.clipboard.writeText(text).catch(() => { });
    menu.classList.remove('open');
    toast('Context Capsule copied to clipboard!');
  });

  const primary: ProviderId[] = ['chatgpt', 'claude', 'gemini'];
  const targets = [
    ...primary.filter((p) => p !== provider),
    ...PROVIDER_IDS.filter((p) => p !== provider && !primary.includes(p)),
  ];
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
      await navigator.clipboard.writeText(text).catch(() => { });
      menu.classList.remove('open');
      browser.runtime.sendMessage({ type: 'TRANSFER', to }).catch(() => { });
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
    let lastSentTime = 0;

    const notifySent = () => {
      const now = Date.now();
      if (now - lastSentTime < 1500) return; // debounce duplicate trigger
      lastSentTime = now;
      const key = location.pathname;
      browser.runtime
        .sendMessage({
          type: 'MSG_SENT',
          provider,
          model: detectModel(provider),
          sessionId: `${provider}:${key}`,
          title: document.title,
        })
        .catch((error) => {
          console.error('[AI-CC] Background message failed:', error);
        });
    };

    // Fast-path: listen for Alt+I inline improve, Enter key submission, and send button click
    window.addEventListener(
      'keydown',
      (e) => {
        if (e.altKey && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'i') {
          e.preventDefault();
          triggerInlineImprove(provider);
          return;
        }
        if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
          const target = e.target as HTMLElement;
          const input = target?.closest(
            '#prompt-textarea, [contenteditable="true"], textarea, rich-textarea, .ProseMirror',
          );
          if (input) {
            const val =
              input instanceof HTMLTextAreaElement || input instanceof HTMLInputElement
                ? input.value
                : input.textContent || '';
            if (val.trim()) {
              setTimeout(notifySent, 300);
            }
          }
        }
      },
      true,
    );

    window.addEventListener(
      'click',
      (e) => {
        const btn = (e.target as HTMLElement)?.closest('button');
        if (
          btn &&
          (btn.getAttribute('data-testid')?.includes('send') ||
            btn.getAttribute('aria-label')?.toLowerCase().includes('send') ||
            btn.id === 'send-button' ||
            btn.closest('[class*="input"], fieldset, form'))
        ) {
          setTimeout(notifySent, 300);
        }
      },
      true,
    );

    const check = () => {
      const key = location.pathname;
      const n = userMessageCount(provider);
      const prev = counts.get(key);

      counts.set(key, n);

      if (prev === undefined) {
        return;
      }

      if (n > prev) {
        notifySent();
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
        const userMessages = userMessageCount(provider);
        fetchRealQuota(provider).then((limitWarning) => {
          sendResponse({ limitWarning, userMessages });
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
