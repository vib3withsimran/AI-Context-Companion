import { conversationTitle } from '@/lib/providers';
import { browser } from '#imports';
import { detectClaudeTurnFeatures, detectModel, findInput, getInputText, scrapeClaudeUsagePage, scrapeMessages, userMessageCount } from '@/lib/scrapers';
import { getSettings, settingsItem } from '@/lib/storage';
import { extractCodeArtifacts, isProviderStreaming, shouldAutoCaptureCodingSnapshot } from '@/lib/coding/extractor';
import { countTokens } from '@/lib/tokens';
import type { ProviderId } from '@/lib/types';
import { triggerInlineImprove } from './ui';

export function getClaudeOrgIdFromDom(): string {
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

export function observeConversation(provider: ProviderId) {
  // ---- usage tracking: a +1 jump in user messages = a sent prompt. Bigger jumps = history loading. ----
  const counts = new Map<string, number>();
  let timer: number | undefined;
  let candidate: { input: HTMLElement; before: number; path: string } | undefined;
  type Reply = { turnId: string; recorded: Promise<boolean> };
  const replies = new Map<string, Map<number, Reply>>();

  const notifySent = (ordinal: number) => {
    const key = location.pathname;
    const { messages } = scrapeMessages(provider);
    const turnId = crypto.randomUUID();
    const ctxTok = messages.reduce((acc, m) => acc + countTokens(m.text), 0);
    const features = provider === 'claude' ? detectClaudeTurnFeatures() : { attachments: 0 };
    const accountKey = provider === 'claude' ? getClaudeOrgIdFromDom() : 'default';

    const recorded = browser.runtime
      .sendMessage({
        type: 'MSG_SENT',
        provider,
        model: detectModel(provider),
        sessionId: `${provider}:${key}`,
        title: conversationTitle(document.title, provider),
        turnId,
        accountKey,
        ctxTok,
        attachments: features.attachments,
        effort: features.effort,
      })
      .then((response) => !!response?.ok)
      .catch(() => false);
    if (provider === 'claude') {
      const pending = replies.get(key) ?? new Map<number, Reply>();
      pending.set(ordinal, { turnId, recorded });
      replies.set(key, pending);
    }
  };

  // A cleared composer can precede the rendered user bubble. Reserve its ordinal
  // so the observer cannot count the same send again when the bubble appears.
  const confirm = () => {
    if (!candidate) return;
    const { input, before, path } = candidate;
    const current = location.pathname;
    const count = userMessageCount(provider);
    const cleared = input.isConnected && !(getInputText(input) ?? input.textContent ?? '').trim();
    if (!cleared && (current !== path || count !== before + 1)) return;
    candidate = undefined;
    const ordinal = Math.max(before + 1, count);
    counts.set(current, ordinal);
    notifySent(ordinal);
  };

  const watchSend = (input: HTMLElement | null) => {
    confirm();
    if (!input || !(getInputText(input) ?? input.textContent ?? '').trim()) return;
    const path = location.pathname;
    const before = Math.max(userMessageCount(provider), counts.get(path) ?? 0);
    const attempt = { input, before, path };
    candidate = attempt;
    for (const delay of [0, 300, 1200]) {
      window.setTimeout(() => {
        if (candidate !== attempt) return;
        confirm();
        if (delay === 1200) candidate = undefined;
      }, delay);
    }
  };

  // Send only a token count and opaque ID to the worker, never the reply text.
  const finishReplies = (path: string) => {
    const pending = replies.get(path);
    if (!pending?.size) return;
    let ordinal = 0;
    for (const message of scrapeMessages(provider).messages) {
      if (message.role === 'user') {
        ordinal++;
        continue;
      }
      const reply = pending.get(ordinal);
      if (!reply || message.role !== 'assistant' || !message.text.trim()) continue;
      pending.delete(ordinal);
      const index = ordinal;
      const outTok = countTokens(message.text);
      void reply.recorded.then(async (ok) => {
        if (!ok) return;
        const result = await browser.runtime.sendMessage({ type: 'TURN_COMPLETE', turnId: reply.turnId, outTok });
        if (!result?.ok) pending.set(index, reply);
      }).catch(() => pending.set(index, reply));
    }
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
        if (input instanceof HTMLElement) watchSend(input);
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
          (btn.type === 'submit' && btn.hasAttribute('type')))
      ) {
        watchSend(findInput());
      }
    },
    true,
  );

  const check = () => {
    const key = location.pathname;
    confirm();
    const n = userMessageCount(provider);
    const prev = counts.get(key);
    if (prev === undefined || n > prev) counts.set(key, n);
    if (prev !== undefined && n === prev + 1) notifySent(n);

    // Coding-aware snapshot: run ONLY after streaming completes, and by default only on claude.ai
    // (other providers require Coding mode enabled in Settings or manual Capture click).
    if (!isProviderStreaming(provider)) {
      finishReplies(key);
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
                title: conversationTitle(document.title, provider),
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
      const run = () => check();
      if (typeof (window as any).requestIdleCallback === 'function') {
        (window as any).requestIdleCallback(run, { timeout: 500 });
      } else {
        run();
      }
    }, 600);
  };
  setTimeout(check, 1500); // baseline
  new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true });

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
}
