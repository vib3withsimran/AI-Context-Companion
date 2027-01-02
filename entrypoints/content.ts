import { browser, defineContentScript } from '#imports';
import { MATCHES, PROVIDER_IDS, PROVIDERS, detectProvider } from '@/lib/providers';
import {
  detectClaudeTurnFeatures,
  detectLimitWarning,
  detectModel,
  findInput,
  getInputText,
  scrapeClaudeUsagePage,
  isScratchRecord,
  scrapeMessages,
  setInputText,
  userMessageCount,
} from '@/lib/scrapers';
import { getSettings, pendingItem, settingsItem } from '@/lib/storage';
import { extractHandoffSections, renderCapsule } from '@/lib/handoff';
import {
  extractCodeArtifacts,
  extractClaudeTurnStatus,
  isProviderStreaming,
  shouldAutoCaptureCodingSnapshot,
} from '@/lib/coding/extractor';
import { CHECKPOINT_PROMPT } from '@/lib/coding/checkpoint';
import { attachMarkdownOrPaste } from '@/lib/coding/attach';
import { countTokens } from '@/lib/tokens';
import { pickClaudeOrg } from '@/lib/claude-org';
import {
  detectGeminiAccountSlot,
  extractGeminiUsageFromHtml,
  fingerprintGeminiWindows,
  geminiUsagePathFor,
  isGeminiUsagePath,
  resolveGeminiUsageResponse,
  scrapeGeminiUsagePage,
} from '@/lib/gemini-usage';
import { parseUsage, redactSchema } from '@/lib/usage-engine';
import type { Conversation, LimitWarning, ProviderId } from '@/lib/types';

function toast(text: string, onUndo?: () => void, actionLabel = 'Undo') {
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
    btn.textContent = actionLabel;
    btn.addEventListener('click', () => {
      onUndo();
      host.remove();
    });
    root.querySelector('.t')!.appendChild(btn);
  }
  document.body.appendChild(host);
  setTimeout(() => host.remove(), onUndo ? 8000 : 6000);
}

function getClaudeOrgIdFromDom(): string {
  const cookieMatch = document.cookie.match(/(?:^|;\s*)lastActiveOrg=([a-zA-Z0-9_-]+)/);
  if (cookieMatch) return cookieMatch[1];
  try {
    const ls =
      localStorage.getItem('lastActiveOrg') ||
      localStorage.getItem('currentOrganizationId') ||
      localStorage.getItem('activeOrgId');
    if (ls) return ls;
  } catch { /* sandboxed */ }
  return 'default';
}

function buildResetStringLocal(epochMs: number): string | null {
  try {
    const d = new Date(epochMs);
    const diffMs = epochMs - Date.now();
    const timeStr = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' }).format(d);
    if (diffMs <= 0) return `Resets at ${timeStr}`;
    const mins = Math.round(diffMs / 60000);
    const hrs = Math.floor(mins / 60);
    const rem = mins % 60;
    const dur = hrs > 0 ? `${hrs}h ${rem}m` : `${rem}m`;
    return `Resets at ${timeStr} (in ${dur})`;
  } catch { return null; }
}

function parseChatGPTLimitResponse(data: any): LimitWarning | null {
  if (!data) return null;

  const ml = data?.message_limit;
  if (ml && (ml.cap || ml.remaining !== undefined)) {
    const cap = ml.cap ?? 80;
    const remaining = ml.remaining ?? cap;
    const used = cap - remaining;
    const pct = Math.round((used / cap) * 100);
    return {
      detected: true,
      message: `ChatGPT: ${remaining} messages left of ${cap}`,
      resetsIn: ml.reset_time ? buildResetStringLocal(ml.reset_time * 1000) : null,
      percentage: pct,
      isRealQuota: true,
      confidence: 'exact',
      source: 'api',
      remaining,
    };
  }

  const rl = data?.rate_limits;
  if (Array.isArray(rl) && rl.length > 0) {
    const first = rl[0];
    const mw = first?.message_window;
    if (mw?.capacity) {
      const used = mw.used ?? 0;
      const cap = mw.capacity;
      const pct = Math.round((used / cap) * 100);
      return {
        detected: true,
        message: `ChatGPT: ${used}/${cap} used (${first?.model_slug ?? 'gpt-4o'})`,
        resetsIn: first?.reset_after_seconds ? buildResetStringLocal(Date.now() + first.reset_after_seconds * 1000) : null,
        percentage: pct,
        isRealQuota: true,
        confidence: 'exact',
        source: 'api',
      };
    }
  }

  if (data?.remaining_message_count !== undefined) {
    const remaining = data.remaining_message_count;
    const cap = data.message_cap ?? 80;
    const used = cap - remaining;
    return {
      detected: true,
      message: `ChatGPT: ${remaining} messages left of ${cap}`,
      percentage: Math.round((used / cap) * 100),
      isRealQuota: true,
      confidence: 'exact',
      source: 'api',
    };
  }

  return null;
}

async function checkQuotaViaBackgroundOrBanner(provider: ProviderId): Promise<LimitWarning | null> {
  // 1. Check targeted DOM banner first (fastest, observed signal)
  const banner = detectLimitWarning(provider);
  if (banner?.detected) return banner;

  // 2. ChatGPT same-origin quota endpoints + background fallback
  if (provider === 'chatgpt') {
    for (const path of [
      '/backend-api/accounts/check/v4-2023-04-27',
      '/backend-api/sentinel/chat-requirements',
      '/backend-api/wham/usage',
    ]) {
      try {
        const r = await fetch(path, { credentials: 'include', headers: { accept: 'application/json' } });
        if (r.ok) {
          const parsed = parseChatGPTLimitResponse(await r.json());
          if (parsed) return parsed;
        }
      } catch { /* try next */ }
    }
    try {
      const bgRes: any = await browser.runtime.sendMessage({ type: 'GET_REAL_QUOTA', provider: 'chatgpt' });
      if (bgRes?.quota?.detected) return bgRes.quota;
    } catch { /* ignore */ }
  }

  // 3. Claude engine summary
  if (provider === 'claude') {
    try {
      const bgRes: any = await browser.runtime.sendMessage({ type: 'GET_CLAUDE_STATUS' });
      if (bgRes?.summary) return bgRes.summary;
    } catch { /* ignore */ }
  }
  return null;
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
      <button class="btn" id="insert-checkpoint">
        <span>🏁 Insert Code Checkpoint</span>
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
  const checkpointBtn = root.getElementById('insert-checkpoint')!;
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

  checkpointBtn.addEventListener('click', () => {
    menu.classList.remove('open');
    if (isProviderStreaming(provider)) {
      toast('Wait for the current reply to finish streaming before inserting checkpoint.');
      return;
    }
    const el = findInput();
    if (!el) return;
    const prev = getInputText(el);
    setInputText(el, CHECKPOINT_PROMPT);
    toast('Checkpoint prompt inserted. Press Enter to send.', () => {
      const currentEl = findInput();
      if (currentEl) setInputText(currentEl, prev);
    });
  });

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
      const { messages } = scrapeMessages(provider);
      const userCount = messages.filter((m) => m.role === 'user').length || userMessageCount(provider);
      const ctxTok = messages.reduce((acc, m) => acc + countTokens(m.text), 0);
      const features = provider === 'claude' ? detectClaudeTurnFeatures() : { attachments: 0 };
      const accountKey = provider === 'claude' ? getClaudeOrgIdFromDom() : 'default';

      browser.runtime
        .sendMessage({
          type: 'MSG_SENT',
          provider,
          model: detectModel(provider),
          sessionId: `${provider}:${key}`,
          title: document.title,
          turnId: `${provider}:${key}:${userCount}`,
          accountKey,
          ctxTok,
          attachments: features.attachments,
          effort: features.effort,
        })
        .catch((error) => {
          console.error('[AI-CC] Background message failed:', error);
        });
    };

    // Fast-path: listen for Alt+I inline improve, Enter key submission, and send button click
    window.addEventListener(
      'keydown',
      (e) => {
        if (e.altKey && !e.ctrlKey && !e.metaKey && e.code === 'KeyI') {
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

      // Coding-aware snapshot: run ONLY after streaming completes, and by default only on claude.ai
      // (other providers require Coding mode enabled in Settings or manual Capture click).
      if (!isProviderStreaming(provider)) {
        void getSettings().then((settings) => {
          if (!shouldAutoCaptureCodingSnapshot(provider, settings.codingMode)) return;
          const { artifacts, health } = extractCodeArtifacts(provider);
          if (artifacts.length > 0 || !health.ok) {
            const chatId = `${provider}:${key}`;
            browser.runtime
              .sendMessage({
                type: 'SAVE_CODING_SNAPSHOT',
                snapshot: {
                  chatId,
                  provider,
                  title: document.title.replace(/\s*[-|–].*$/, '') || 'Untitled',
                  artifacts,
                  health,
                  messageCount: n,
                  updatedAt: Date.now(),
                },
              })
              .catch(() => {});
          }
        });
      }
    };
    const schedule = () => {
      clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (Date.now() - lastSentTime < 1500) return;
        const run = () => check();
        if (typeof (window as any).requestIdleCallback === 'function') {
          (window as any).requestIdleCallback(run, { timeout: 500 });
        } else {
          run();
        }
      }, 600);
    };
    setTimeout(check, 1500); // baseline
    // Batches made only of scrapeMessages() scratch holders are ignored so a scan cannot trigger another scan.
    new MutationObserver((records) => {
      if (!records.every(isScratchRecord)) schedule();
    }).observe(document.body, { childList: true, subtree: true });

    // ---- Passive UI capture on claude.ai/settings/usage + MAIN-world stream bridge ----
    if (provider === 'claude') {
      let streamEnabled = false;
      const pushStreamCtrl = (on: boolean) => {
        streamEnabled = on;
        window.postMessage({ source: 'ai-cc-stream-ctrl', enabled: on }, window.location.origin);
      };
      getSettings().then((s) => pushStreamCtrl(!!s.claudeStreamOptIn));
      settingsItem.watch((s) => pushStreamCtrl(!!s?.claudeStreamOptIn));

      window.addEventListener('message', (event) => {
        if (!streamEnabled) return;
        if (event.source !== window || event.origin !== window.location.origin) return;
        if (event.data?.source !== 'ai-cc-stream' || !Array.isArray(event.data?.readings)) return;
        // The completion URL names the organization the limits belong to; fall back to the page's own hint
        const urlOrg = typeof event.data.orgId === 'string' && /^[0-9a-f-]{36}$/i.test(event.data.orgId) ? event.data.orgId : null;
        const accountKey = urlOrg ?? getClaudeOrgIdFromDom();
        const stamped = event.data.readings.map((r: any) => ({ ...r, accountKey }));
        browser.runtime.sendMessage({ type: 'STREAM_USAGE', readings: stamped }).catch(() => {});
      });

      // Reader diagnostics (structure only): lets the popup show whether the reader sees any limit frames
      window.addEventListener('message', (event) => {
        if (!streamEnabled) return;
        if (event.source !== window || event.origin !== window.location.origin) return;
        if (event.data?.source !== 'ai-cc-stream-diag' || typeof event.data?.diag !== 'object') return;
        browser.runtime.sendMessage({ type: 'STREAM_DIAG', diag: event.data.diag }).catch(() => {});
      });

      let lastUiHash = '';
      const scanUsageUi = () => {
        if (!location.pathname.includes('/settings/usage')) return;
        const accountKey = getClaudeOrgIdFromDom();
        const readings = scrapeClaudeUsagePage(accountKey);
        if (readings.length > 0) {
          const hash = readings.map((r) => `${r.bucketId}:${r.pct}`).join('|');
          if (hash !== lastUiHash) {
            lastUiHash = hash;
            browser.runtime.sendMessage({ type: 'INGEST_READINGS', readings }).catch(() => { });
          }
        }
      };
      let uiTimer: number | undefined;
      setTimeout(scanUsageUi, 1200);
      new MutationObserver(() => {
        if (!location.pathname.includes('/settings/usage')) return;
        clearTimeout(uiTimer);
        uiTimer = window.setTimeout(scanUsageUi, 500);
      }).observe(document.body, { childList: true, subtree: true });
    }

    // ---- Passive UI capture + account isolation on gemini.google.com ----
    if (provider === 'gemini') {
      let lastGeminiSlot: string | null | undefined;
      let lastGeminiFingerprint = '';
      let lastUsagePathname = '';
      let syncedCurrentUsageVisit = false;

      const scanGemini = () => {
        const slot = detectGeminiAccountSlot(location.href, document);
        if (slot !== lastGeminiSlot) {
          lastGeminiSlot = slot;
          lastGeminiFingerprint = '';
          syncedCurrentUsageVisit = false;
          browser.runtime.sendMessage({ type: 'CHECK_GEMINI_ACCOUNT', accountSlot: slot }).catch(() => {});
        }

        const onUsage = isGeminiUsagePath(location.pathname);
        if (!onUsage) {
          lastUsagePathname = '';
          syncedCurrentUsageVisit = false;
          return;
        }

        if (location.pathname !== lastUsagePathname) {
          lastUsagePathname = location.pathname;
          syncedCurrentUsageVisit = false;
          lastGeminiFingerprint = '';
        }

        const result = scrapeGeminiUsagePage(document, location.href);
        if (!result.windows.length) return;

        const firstSyncForVisit = !syncedCurrentUsageVisit;
        const fp = fingerprintGeminiWindows(result.windows);
        if (!firstSyncForVisit && fp === lastGeminiFingerprint) return;
        syncedCurrentUsageVisit = true;
        lastGeminiFingerprint = fp;

        browser.runtime
          .sendMessage({
            type: 'INGEST_GEMINI_USAGE',
            accountSlot: result.accountSlot,
            planTier: result.planTier,
            windows: result.windows,
            mode: firstSyncForVisit ? 'explicit_sync' : 'passive',
          })
          .catch(() => {});
      };

      let geminiTimer: number | undefined;
      setTimeout(scanGemini, 1200);
      window.addEventListener('popstate', () => {
        clearTimeout(geminiTimer);
        geminiTimer = window.setTimeout(scanGemini, 300);
      });
      new MutationObserver(() => {
        clearTimeout(geminiTimer);
        geminiTimer = window.setTimeout(scanGemini, 500);
      }).observe(document.body, { childList: true, subtree: true });
    }

    // ---- popup requests ----
    browser.runtime.onMessage.addListener((msg: any, sender, sendResponse) => {
      if (sender.id !== browser.runtime.id) {
        sendResponse({ ok: false, error: 'Unauthorized sender' });
        return false;
      }
      if (msg?.type === 'SYNC_GEMINI_SAME_ORIGIN' && provider === 'gemini') {
        (async () => {
          const ac = new AbortController();
          const timer = setTimeout(() => ac.abort(), 10_000);
          let detectedSlot: string | null = null;
          try {
            detectedSlot = detectGeminiAccountSlot(location.href, document);
            if (!detectedSlot) {
              browser.runtime.sendMessage({ type: 'CHECK_GEMINI_ACCOUNT', accountSlot: null }).catch(() => {});
              sendResponse({
                ok: false,
                accountSlot: null,
                planTier: null,
                windows: [],
                mode: 'passive',
                fallbackToTab: true,
              });
              return;
            }
            const res = await fetch(geminiUsagePathFor(location.pathname, detectedSlot), {
              credentials: 'include',
              headers: { accept: 'text/html' },
              signal: ac.signal,
            }).catch(() => null);
            let canAcceptSsrResponse = !!res?.ok;
            if (res?.url) {
              const resolved = resolveGeminiUsageResponse(res.url);
              if (!resolved) {
                canAcceptSsrResponse = false;
              } else if (!resolved.isGeminiHost) {
                browser.runtime.sendMessage({ type: 'CHECK_GEMINI_ACCOUNT', accountSlot: null }).catch(() => {});
                sendResponse({
                  ok: false,
                  accountSlot: null,
                  planTier: null,
                  windows: [],
                  mode: 'passive',
                  fallbackToTab: true,
                });
                return;
              } else if (!resolved.isUsagePath || resolved.accountSlot !== detectedSlot) {
                canAcceptSsrResponse = false;
              }
            }
            if (res && canAcceptSsrResponse) {
              const html = await res.text().catch(() => null);
              if (html) {
                const extracted = extractGeminiUsageFromHtml(html);
                if (extracted.windows.length > 0) {
                  sendResponse({
                    ok: true,
                    accountSlot: detectedSlot,
                    planTier: extracted.planTier,
                    windows: extracted.windows,
                    mode: 'explicit_sync',
                    fallbackToTab: false,
                  });
                  return;
                }
              }
            }
            if (isGeminiUsagePath(location.pathname)) {
              const scraped = scrapeGeminiUsagePage(document, location.href);
              sendResponse({
                ok: scraped.windows.length > 0,
                accountSlot: scraped.accountSlot,
                planTier: scraped.planTier,
                windows: scraped.windows,
                mode: 'passive',
                fallbackToTab: scraped.windows.length === 0,
              });
              return;
            }
            sendResponse({
              ok: false,
              accountSlot: detectedSlot,
              planTier: null,
              windows: [],
              mode: 'passive',
              fallbackToTab: true,
            });
          } catch {
            sendResponse({
              ok: false,
              accountSlot: detectedSlot,
              planTier: null,
              windows: [],
              mode: 'passive',
              fallbackToTab: true,
            });
          } finally {
            clearTimeout(timer);
          }
        })();
        return true;
      }
      if (msg?.type === 'SYNC_CLAUDE_SAME_ORIGIN' && provider === 'claude') {
        (async () => {
          try {
            // Always read the organization list and choose deliberately. `orgs[0]` is wrong for accounts that belong
            // to several organizations (each reports different usage). Preference: user pin, then the organization
            // claude.ai itself is using (cookie/localStorage when readable), then the last synced one.
            const domOrg = getClaudeOrgIdFromDom();
            const r = await fetch('/api/organizations', { credentials: 'include', headers: { accept: 'application/json' } });
            if (!r.ok) {
              sendResponse({ ok: false, error: `No organization found (orgStatus=${r.status})` });
              return;
            }
            const pick = pickClaudeOrg(await r.json(), [msg.pinnedOrgId, domOrg, msg.stickyOrgId]);
            const orgId = pick.id;
            if (!orgId) {
              sendResponse({ ok: false, error: 'No organization found' });
              return;
            }
            const uRes = await fetch(`/api/organizations/${orgId}/usage`, {
              credentials: 'include',
              headers: { accept: 'application/json' },
            });
            if (!uRes.ok) {
              const errBody = await uRes.text().catch(() => '');
              sendResponse({ ok: false, error: `HTTP ${uRes.status} from /usage`, orgSource: pick.reason, bodyPreview: errBody.slice(0, 120) });
              return;
            }
            const data = await uRes.json();
            const parsed = parseUsage(data, orgId, Date.now());
            const schemaReport = {
              shape: parsed.shape,
              unknownKeys: parsed.unknownKeys,
              orgSource: pick.reason,
              orgCount: pick.orgs.length,
              orgPick: { reason: pick.reason, ambiguous: pick.ambiguous },
              schema: redactSchema(data),
            };
            sendResponse({
              ok: true,
              readings: parsed.buckets,
              shape: parsed.shape,
              orgId,
              orgs: pick.orgs.map((o) => ({ id: o.id, label: o.label, plan: o.plan })),
              schemaReport,
            });
          } catch (e: any) {
            sendResponse({ ok: false, error: e?.message || 'Fetch failed' });
          }
        })();
        return true;
      }

      if (msg?.type === 'CHECK_LIMIT') {
        const userMessages = userMessageCount(provider);
        checkQuotaViaBackgroundOrBanner(provider).then((limitWarning) => {
          sendResponse({ limitWarning, userMessages });
        });
        return true;
      }

      if (msg?.type === 'GET_CODING_STATE') {
        if (isProviderStreaming(provider)) {
          sendResponse({ ok: false, streaming: true });
          return false;
        }
        const { messages, structured } = scrapeMessages(provider);
        const { artifacts, health } = extractCodeArtifacts(provider);
        const uiTasks = provider === 'claude' ? extractClaudeTurnStatus() : [];
        const chatId = `${provider}:${location.pathname}`;
        sendResponse({
          ok: true,
          chatId,
          provider,
          title: document.title.replace(/\s*[-|–].*$/, '') || 'Untitled',
          url: location.href,
          model: detectModel(provider),
          messages,
          structured,
          artifacts,
          uiTasks,
          health,
        });
        return false;
      }

      if (msg?.type === 'ATTACH_CODING_MD' && typeof msg?.text === 'string') {
        if (isProviderStreaming(provider)) {
          sendResponse({ ok: false, error: 'Reply is still streaming.' });
          return false;
        }
        attachMarkdownOrPaste(msg.text, 'handoff-context.md')
          .then((res) => sendResponse(res))
          .catch(() => sendResponse({ ok: false, mode: 'failed' }));
        return true;
      }

      if (msg?.type === 'OFFER_CHECKPOINT_TOAST') {
        if (!isProviderStreaming(provider)) {
          const { artifacts } = extractCodeArtifacts(provider);
          const hasZipCard = !!document.querySelector('[data-testid="file-card-block"]');
          if (artifacts.length > 0 || hasZipCard) {
            toast(
              'Usage near limit — insert Coding Checkpoint?',
              () => {
                const el = findInput();
                if (!el) return;
                const prev = getInputText(el);
                setInputText(el, CHECKPOINT_PROMPT);
                toast('Checkpoint inserted. Press Enter to send.', () => {
                  const cur = findInput();
                  if (cur) setInputText(cur, prev);
                });
              },
              'Insert',
            );
          }
        }
        sendResponse({ ok: true });
        return false;
      }

      if (msg?.type === 'INSERT_CHECKPOINT') {
        if (isProviderStreaming(provider)) {
          sendResponse({ ok: false, error: 'Reply is still streaming — wait for completion.' });
          return false;
        }
        const el = findInput();
        if (!el) {
          sendResponse({ ok: false, error: 'Chat input not found.' });
          return false;
        }
        const prev = getInputText(el);
        setInputText(el, CHECKPOINT_PROMPT);
        toast('Checkpoint prompt inserted. Press Enter to send.', () => {
          const currentEl = findInput();
          if (currentEl) setInputText(currentEl, prev);
        });
        sendResponse({ ok: true });
        return false;
      }

      if (msg?.type === 'GET_CONVERSATION') {
        const { messages, structured } = scrapeMessages(provider);
        checkQuotaViaBackgroundOrBanner(provider).then((limitWarning) => {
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
          if (typeof msg.text !== 'string' || msg.text.length > 200_000) {
            sendResponse({ ok: false });
            break;
          }
          const el = findInput();
          if (el) setInputText(el, msg.text);
          sendResponse({ ok: !!el });
          break;
        }
        case 'TOAST':
          if (typeof msg.text === 'string' && msg.text.length <= 500) {
            toast(msg.text);
            sendResponse({ ok: true });
          } else {
            sendResponse({ ok: false });
          }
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
