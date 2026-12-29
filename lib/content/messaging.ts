import { conversationTitle } from '@/lib/providers';
import { browser } from '#imports';
import { detectLimitWarning, detectModel, findInput, getInputText, scrapeMessages, setInputText, userMessageCount } from '@/lib/scrapers';
import { pendingItem } from '@/lib/storage';
import { extractCodeArtifacts, extractClaudeTurnStatus, isProviderStreaming } from '@/lib/coding/extractor';
import { CHECKPOINT_PROMPT } from '@/lib/coding/checkpoint';
import { attachMarkdownOrPaste } from '@/lib/coding/attach';
import type { LimitWarning, ProviderId } from '@/lib/types';
import { fetchChatGPTQuota, fetchClaudeUsage } from '@/lib/quota';
import { toast } from './ui';
import { getClaudeOrgIdFromDom } from './scrape';

async function checkQuotaViaBackgroundOrBanner(provider: ProviderId): Promise<LimitWarning | null> {
  // 1. Check targeted DOM banner first (fastest, observed signal)
  const banner = detectLimitWarning(provider);
  if (banner?.detected) return banner;

  // 2. ChatGPT same-origin quota endpoints + background fallback
  if (provider === 'chatgpt') {
    const quota = await fetchChatGPTQuota(location.origin);
    if (quota) return quota;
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

export function registerMessages(provider: ProviderId) {
  // ---- popup requests ----
  browser.runtime.onMessage.addListener((msg: any, sender, sendResponse) => {
    if (sender.id !== browser.runtime.id) {
      sendResponse({ ok: false, error: 'Unauthorized sender' });
      return false;
    }
    if (msg?.type === 'SYNC_CLAUDE_SAME_ORIGIN' && provider === 'claude') {
      fetchClaudeUsage([msg.pinnedOrgId, getClaudeOrgIdFromDom(), msg.stickyOrgId])
        .then(sendResponse)
        .catch(() => sendResponse({ ok: false, error: 'Fetch failed' }));
      return true;
    }

    if (msg?.type === 'CHECK_LIMIT') {
      const userMessages = userMessageCount(provider);
      checkQuotaViaBackgroundOrBanner(provider).then((limitWarning) => {
        sendResponse({ limitWarning, userMessages });
      }).catch(() => sendResponse({ limitWarning: null, userMessages }));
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
        title: conversationTitle(document.title, provider),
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
      Promise.resolve().then(async () => {
        const { messages, structured } = scrapeMessages(provider);
        return {
          provider,
          title: conversationTitle(document.title, provider),
          url: location.href,
          model: detectModel(provider),
          messages,
          structured,
          limitWarning: await checkQuotaViaBackgroundOrBanner(provider).catch(() => null),
        };
      }).then(sendResponse).catch(() => sendResponse(null));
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

  void pickUpHandoff(provider);
}

export async function pickUpHandoff(provider: ProviderId) {
  const deadline = Date.now() + 20_000;
  let pending: Awaited<ReturnType<typeof pendingItem.getValue>> = null;
  while (Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 500));
    const current = await pendingItem.getValue().catch(() => undefined);
    if (current === undefined) continue;
    if (!current || current.provider !== provider || Date.now() >= Math.min(current.expires, deadline)) return;
    if (pending && (pending.expires !== current.expires || pending.text !== current.text)) return;
    pending = current;
    const el = findInput();
    if (!el) continue;
    // Await each claim before polling again. A failed write leaves the item
    // intact, while a successful claim or replacement ends this attempt.
    const result = await browser.runtime.sendMessage({ type: 'TAKE_HANDOFF', pending }).catch(() => null);
    if (!result?.ok) continue;
    setInputText(el, pending.text);
    toast(`Context inserted into ${provider}. Review it, then press send.`);
    return;
  }
}
