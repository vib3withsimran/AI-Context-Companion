// DOM adapters for each AI site with resilient multi-selector fallbacks
// and real limit/quota banner detection.
import type { LimitWarning, Message, ProviderId } from './types';

const all = (s: string) => Array.from(document.querySelectorAll<HTMLElement>(s));

function toText(el: HTMLElement): string {
  const clone = el.cloneNode(true) as HTMLElement;
  clone.querySelectorAll('pre').forEach((pre) => {
    const codeEl = pre.querySelector('code');
    const code = codeEl?.textContent ?? pre.textContent ?? '';
    const lang = codeEl?.className?.match(/language-([a-z0-9_-]+)/i)?.[1] ?? '';
    pre.replaceWith(document.createTextNode(`\n\`\`\`${lang}\n${code.trim()}\n\`\`\`\n`));
  });
  const holder = document.createElement('div');
  holder.style.cssText = 'position:fixed;left:-99999px;top:0;opacity:0;pointer-events:none;width:800px';
  holder.appendChild(clone);
  document.body.appendChild(holder);
  const text = (clone.innerText || clone.textContent || '').trim();
  holder.remove();
  return text;
}

type Role = Message['role'];
const collect = (sel: string, role: (el: HTMLElement) => Role): Message[] =>
  all(sel)
    .map((el) => ({ role: role(el), text: toText(el) }))
    .filter((m) => m.text);

const SCRAPE: Record<ProviderId, () => Message[]> = {
  chatgpt: () => {
    // 1. Direct role elements or modern class-based turn elements
    const roleEls = collect(
      '[data-message-author-role], main [class~="group/user-message"], [data-testid*="user-message"], [data-testid*="assistant-message"]',
      (el) => {
        if (
          el.dataset.messageAuthorRole === 'user' ||
          el.classList.contains('group/user-message') ||
          el.className.includes('user-message') ||
          el.getAttribute('data-testid')?.includes('user')
        ) {
          return 'user';
        }
        return 'assistant';
      }
    );
    if (roleEls.length) return roleEls;

    // 2. Fallback: article conversation turns
    return collect('article, [data-testid*="conversation-turn"]', (el) => {
      const isUser = !!el.querySelector(
        '[data-message-author-role="user"], [class*="group/user-message"], [data-testid*="user"]'
      );
      return isUser ? 'user' : 'assistant';
    });
  },

  claude: () => {
    // Primary selectors for Claude 3.5 / 3.7 web UI
    const sel =
      '[data-testid="user-message"], .font-user-message, [class*="user-message"], [data-testid="assistant-message"], .font-claude-response, .font-claude-message, [class*="claude-message"]';
    const items = collect(sel, (el) =>
      el.matches('[data-testid="user-message"], .font-user-message, [class*="user-message"]') ? 'user' : 'assistant',
    );
    if (items.length) return items;

    // Fallback: conversation turns container
    return collect('div[data-is-streaming="false"], div[class*="Turn_turn"]', (el) =>
      el.querySelector('.font-user-message, [data-testid="user-message"], [class*="user"]') ? 'user' : 'assistant',
    );
  },

  gemini: () => {
    // 1. Modern Gemini custom tags and containers
    const primary = collect(
      'user-query, model-response, .user-query-container, .model-response-container, query-content, response-content, message-content, [data-test-id="user-query"], [data-test-id="model-response"]',
      (el) => {
        const tag = el.tagName.toLowerCase();
        const isUser =
          tag === 'user-query' ||
          tag.includes('user') ||
          el.classList.contains('user-query-container') ||
          el.getAttribute('data-test-id') === 'user-query' ||
          el.classList.contains('query-content');
        return isUser ? 'user' : 'assistant';
      },
    );
    if (primary.length) return primary;

    // 2. Fallback: chat turns and conversation wrappers
    const turns = all('.chat-turn, div[class*="chat-turn"], div[class*="conversation-container"] > div');
    if (turns.length) {
      const msgs: Message[] = [];
      for (const turn of turns) {
        const isUser = !!turn.querySelector('user-query, .query-content, [class*="user"]');
        const text = toText(turn);
        if (text) msgs.push({ role: isUser ? 'user' : 'assistant', text });
      }
      if (msgs.length) return msgs;
    }

    return [];
  },

  deepseek: () => {
    // DeepSeek web chat (.ds-markdown for assistant, .ds-user-message for user)
    const ds = collect('.ds-user-message, .ds-markdown, [class*="_user_message"], [class*="_assistant_message"]', (el) =>
      el.classList.contains('ds-user-message') || el.className.includes('_user_message') ? 'user' : 'assistant',
    );
    return ds;
  },

  perplexity: () =>
    collect('[class*="group/query"], [id^="markdown-content"]', (el) =>
      el.id.startsWith('markdown-content') ? 'assistant' : 'user',
    ),

  grok: () =>
    collect('div.message-bubble, [data-testid="message-bubble"]', (el) =>
      el.closest('.items-end') || el.classList.contains('user-bubble') ? 'user' : 'assistant',
    ),

  copilot: () =>
    collect('[data-content="user-message"], [data-content="ai-message"]', (el) =>
      el.dataset.content === 'user-message' ? 'user' : 'assistant',
    ),
};

export function scrapeMessages(p: ProviderId): { messages: Message[]; structured: boolean } {
  let messages: Message[] = [];
  try {
    messages = SCRAPE[p]();
  } catch {
    /* ignore */
  }
  if (messages.length) return { messages, structured: true };

  // Fallback: capture readable content from main
  const main = document.querySelector<HTMLElement>('main') ?? document.body;
  const text = (main.innerText || '').trim().slice(-30000);
  return { messages: text ? [{ role: 'user', text }] : [], structured: false };
}

export function userMessageCount(p: ProviderId): number {
  try {
    if (p === 'chatgpt') {
      const userEls = document.querySelectorAll(
        '[data-message-author-role="user"], [data-testid*="user-message"], [class*="group/user-message"], article:has([data-message-author-role="user"])'
      );
      if (userEls.length > 0) return userEls.length;
    }
    if (p === 'claude') {
      const userEls = document.querySelectorAll(
        '[data-testid="user-message"], .font-user-message, [class*="user-message"], [data-testid*="user"]'
      );
      if (userEls.length > 0) return userEls.length;
    }
    return SCRAPE[p]().filter((m) => m.role === 'user').length;
  } catch {
    return 0;
  }
}

// ---------------- Model Detection ----------------
const MODEL_SEL: Partial<Record<ProviderId, string>> = {
  chatgpt: '[data-testid="model-switcher-dropdown-button"], button[aria-label*="Model selector"], [id^="radix-"] span',
  claude: '[data-testid="model-selector-dropdown"], button:has([data-testid="model-selector-dropdown"])',
  gemini: 'bard-mode-switcher button, .current-mode-title, button[aria-label*="Gemini"], [data-test-id="bard-mode-switcher"]',
  deepseek: '.model-select-btn, [class*="model_selector"]',
};

export function detectModel(p: ProviderId): string | null {
  const sel = MODEL_SEL[p];
  if (!sel) return null;
  const el = document.querySelector<HTMLElement>(sel);
  const t = el?.innerText?.trim();
  return t ? t.replace(/\s+/g, ' ').slice(0, 40) : null;
}

// ---------------- Limit & Quota Warning Detection (DOM Fallback) ----------------
export function detectLimitWarning(p: ProviderId): LimitWarning | null {
  try {
    const bodyText = document.body?.innerText || '';

    if (p === 'claude') {
      const remainingMatch = bodyText.match(
        /(?:you have|you've|have)?\s*(\d+)\s+messages?\s+(?:remaining|left)(?:\s+(?:until|before)\s+([0-9:]+\s*(?:am|pm)?|[a-z0-9\s]+))?/i,
      );
      if (remainingMatch) {
        const remaining = parseInt(remainingMatch[1], 10);
        const resetAt = remainingMatch[2] ? remainingMatch[2].trim() : null;
        // Free plan limit is ~40-45 messages. Calculate percentage used:
        const pct = Math.max(10, Math.min(100, Math.round(((45 - remaining) / 45) * 100)));
        return {
          detected: true,
          message: `${remaining} message${remaining === 1 ? '' : 's'} remaining on Claude`,
          resetsIn: resetAt ? `Resets at ${resetAt}` : null,
          percentage: pct,
          isRealQuota: true,
          confidence: 'observed',
          source: 'banner',
        };
      }

      const limitReachedMatch = bodyText.match(
        /(?:free plan|message|usage)\s+limit reached(?:\s*[-–.]?\s*(?:resets|try again)?\s*(?:at|in)?\s*([0-9:]+\s*(?:am|pm)?|[a-z0-9\s]+))?/i,
      );
      if (limitReachedMatch) {
        return {
          detected: true,
          message: 'Claude message limit reached',
          resetsIn: limitReachedMatch[1] ? `Resets at ${limitReachedMatch[1].trim()}` : null,
          percentage: 100,
          isRealQuota: true,
          confidence: 'observed',
          source: 'banner',
        };
      }

      const outOfMessagesMatch = bodyText.match(
        /(?:you are|you're)\s+out of messages(?:\s+until\s+([0-9:]+\s*(?:am|pm)?|[a-z0-9\s]+))?/i,
      );
      if (outOfMessagesMatch) {
        return {
          detected: true,
          message: 'Out of messages on Claude',
          resetsIn: outOfMessagesMatch[1] ? `Resets at ${outOfMessagesMatch[1].trim()}` : null,
          percentage: 100,
          isRealQuota: true,
          confidence: 'observed',
          source: 'banner',
        };
      }

      // Check for Claude warning banner containers
      const banner = document.querySelector<HTMLElement>(
        '[data-testid*="banner"], [class*="banner"], [class*="warning-message"], div[role="alert"]',
      );
      if (banner && (banner.textContent || '').match(/limit|remaining|reset/i)) {
        return {
          detected: true,
          message: (banner.textContent || 'Claude limit warning').slice(0, 100).trim(),
          percentage: 90,
          isRealQuota: true,
          confidence: 'observed',
          source: 'banner',
        };
      }
    }

    if (p === 'chatgpt') {
      const gptMatch = bodyText.match(
        /you(?:'ve| have) reached (?:your|the current) (?:usage )?limit(?:\s+for\s+([a-zA-Z0-9.-]+))?(?:\.|\s+)*(?:try again (?:after|at)\s+([0-9:]+\s*(?:am|pm)?|[a-z0-9\s]+))?/i,
      );
      if (gptMatch) {
        return {
          detected: true,
          message: gptMatch[1] ? `Limit reached for ${gptMatch[1]}` : 'ChatGPT usage limit reached',
          resetsIn: gptMatch[2] ? `Resets after ${gptMatch[2].trim()}` : null,
          percentage: 100,
          isRealQuota: true,
          confidence: 'observed',
          source: 'banner',
        };
      }

      const gptFallback = bodyText.match(
        /responses will use (?:gpt-4o mini|another model) until your limit resets at\s+([0-9:]+\s*(?:am|pm)?|[a-z0-9\s]+)/i,
      );
      if (gptFallback) {
        return {
          detected: true,
          message: 'ChatGPT 4o limit reached',
          resetsIn: `Resets at ${gptFallback[1].trim()}`,
          percentage: 100,
          isRealQuota: true,
          confidence: 'observed',
          source: 'banner',
        };
      }

      const errorTurn = document.querySelector<HTMLElement>(
        '[data-testid="conversation-turn-error"], [data-testid*="error"], div[class*="text-token-text-error"]',
      );
      if (errorTurn && (errorTurn.textContent || '').match(/limit|try again/i)) {
        return {
          detected: true,
          message: (errorTurn.textContent || 'ChatGPT limit reached').slice(0, 100).trim(),
          percentage: 100,
          isRealQuota: true,
          confidence: 'observed',
          source: 'banner',
        };
      }

      // Check disabled textarea with limit placeholder
      const gptTextarea = document.querySelector<HTMLTextAreaElement>('#prompt-textarea');
      if (gptTextarea?.disabled && (gptTextarea.placeholder || '').match(/limit|reached/i)) {
        return {
          detected: true,
          message: gptTextarea.placeholder.slice(0, 100).trim(),
          percentage: 100,
          isRealQuota: true,
          confidence: 'observed',
          source: 'banner',
        };
      }
    }

    if (p === 'gemini') {
      const alert = document.querySelector<HTMLElement>(
        'div[role="alert"], snack-bar, .error-message, [class*="alert"], [class*="warning"]',
      );
      if (alert && (alert.textContent || '').match(/limit|try again|quota/i)) {
        return {
          detected: true,
          message: (alert.textContent || 'Gemini rate limit reached').slice(0, 100).trim(),
          confidence: 'observed',
          source: 'banner',
        };
      }
      if (bodyText.match(/(?:you've|you have)\s+reached (?:your|the) (?:limit|rate limit)/i)) {
        return {
          detected: true,
          message: 'Gemini rate limit reached',
          confidence: 'observed',
          source: 'banner',
        };
      }
    }

    if (p === 'deepseek') {
      if (bodyText.match(/server is busy|limit exceeded|rate limit|too many requests/i)) {
        return {
          detected: true,
          message: 'DeepSeek server busy / limit reached',
          confidence: 'observed',
          source: 'banner',
        };
      }
    }
  } catch {
    /* ignore */
  }

  return null;
}

// ---------------- Input Field Manipulation ----------------
export function findInput(): HTMLElement | null {
  return document.querySelector<HTMLElement>(
    '#prompt-textarea, textarea[data-id="root"], div.ProseMirror[contenteditable="true"], rich-textarea div[contenteditable="true"], #chat-input, .ql-editor, textarea, div[contenteditable="true"], [role="textbox"]',
  );
}

export function getInputText(el: HTMLElement): string {
  return el instanceof HTMLTextAreaElement || el instanceof HTMLInputElement ? el.value : el.innerText;
}

export function setInputText(el: HTMLElement, text: string) {
  el.focus();
  if (el instanceof HTMLTextAreaElement || el instanceof HTMLInputElement) {
    const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value')?.set?.call(el, text);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    return;
  }

  // ContentEditable elements (Claude ProseMirror, Gemini rich-textarea, etc.)
  const sel = window.getSelection();
  const range = document.createRange();
  range.selectNodeContents(el);
  sel?.removeAllRanges();
  sel?.addRange(range);

  if (!document.execCommand('insertText', false, text)) {
    el.textContent = text;
    el.dispatchEvent(new InputEvent('input', { bubbles: true, data: text }));
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }
}
