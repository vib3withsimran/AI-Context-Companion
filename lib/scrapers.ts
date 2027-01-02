// DOM adapters for each AI site with resilient multi-selector fallbacks
// and targeted limit/quota banner detection (never scanning assistant responses).
import type { LimitWarning, Message, ProviderId } from './types';
import type { BucketKind, BucketReading } from './usage-types';

const all = (s: string) => Array.from(document.querySelectorAll<HTMLElement>(s));

// Scratch holders toText() adds to body. The conversation observer ignores mutations made only of these.
const scratchHolders = new WeakSet<Node>();
export function isScratchRecord(record: MutationRecord): boolean {
  const nodes = [...Array.from(record.addedNodes), ...Array.from(record.removedNodes)];
  return nodes.length > 0 && nodes.every((node) => scratchHolders.has(node));
}

function toText(el: HTMLElement): string {
  const clone = el.cloneNode(true) as HTMLElement;
  const codeBlocks: { marker: string; markdown: string }[] = [];
  const markers = new Set<string>();
  clone.querySelectorAll('pre').forEach((pre) => {
    const codeEl = pre.querySelector('code');
    const code = codeEl?.textContent ?? pre.textContent ?? '';
    const lang = codeEl?.className?.match(/language-([a-z0-9_-]+)/i)?.[1] ?? '';
    let fenceLength = 3;
    for (const match of code.matchAll(/`{3,}/g)) {
      fenceLength = Math.max(fenceLength, match[0].length + 1);
    }
    const fence = '`'.repeat(fenceLength);
    const codeEnding = code.endsWith('\n') ? '' : '\n';
    let marker = `__AICC_CODE_BLOCK_${codeBlocks.length}__`;
    while (clone.textContent?.includes(marker) || markers.has(marker)) marker += '_';
    markers.add(marker);
    codeBlocks.push({ marker, markdown: `${fence}${lang}\n${code}${codeEnding}${fence}` });
    pre.replaceWith(document.createTextNode(marker));
  });
  const holder = document.createElement('div');
  holder.style.cssText = 'position:fixed;left:-99999px;top:0;opacity:0;pointer-events:none;width:800px';
  holder.appendChild(clone);
  scratchHolders.add(holder);
  document.body.appendChild(holder);
  let text = (clone.innerText || clone.textContent || '').trim();
  holder.remove();
  if (codeBlocks.length) {
    const replacements = new Map(codeBlocks.map(({ marker, markdown }) => [marker, `\n\n${markdown}\n\n`] as const));
    const pattern = new RegExp([...replacements.keys()].sort((a, b) => b.length - a.length).join('|'), 'g');
    text = text.replace(pattern, (marker) => replacements.get(marker) ?? marker);
  }
  return text.trim();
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
    // 1. Modern Gemini custom tags and containers (outermost matching node per turn)
    const selector =
      'user-query, model-response, .user-query-container, .model-response-container, query-content, response-content, message-content, [data-test-id="user-query"], [data-test-id="model-response"]';
    const primary = all(selector)
      .filter((el) => !el.parentElement?.closest(selector))
      .map((el) => {
        const tag = el.tagName.toLowerCase();
        const isUser =
          tag === 'user-query' ||
          tag === 'query-content' ||
          tag.includes('user') ||
          el.classList.contains('user-query-container') ||
          el.getAttribute('data-test-id') === 'user-query' ||
          el.classList.contains('query-content');
        return { role: (isUser ? 'user' : 'assistant') as Role, text: toText(el) };
      })
      .filter((m) => m.text);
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

// ---------------- Limit & Quota Warning Detection (Targeted Banner Elements Only) ----------------
// Never scans document.body.innerText so assistant text quoting limits never causes false positives.
export function detectLimitWarning(p: ProviderId): LimitWarning | null {
  try {
    if (p === 'claude') {
      const candidates = all(
        '[data-testid*="banner"], [class*="banner"], [class*="warning"], [class*="limit"], div[role="alert"], form ~ div',
      ).filter(
        (el) => !el.closest('[data-testid="assistant-message"], .font-claude-response, .font-claude-message'),
      );

      for (const el of candidates) {
        const text = (el.innerText || el.textContent || '').trim();
        if (!text || text.length > 400) continue;

        const remainingMatch = text.match(
          /(?:you have|you've|have)?\s*(\d+)\s+messages?\s+(?:remaining|left)(?:\s+(?:until|before)\s+([0-9:]+\s*(?:am|pm)?|[a-z0-9\s]+))?/i,
        );
        if (remainingMatch) {
          const remaining = parseInt(remainingMatch[1], 10);
          const resetAt = remainingMatch[2] ? remainingMatch[2].trim() : null;
          return {
            detected: true,
            message: `${remaining} message${remaining === 1 ? '' : 's'} remaining on Claude`,
            resetsIn: resetAt ? `Resets at ${resetAt}` : null,
            percentage: null, // Do not invent a 45-message denominator
            remaining,
            isRealQuota: true,
            confidence: 'observed',
            source: 'banner',
          };
        }

        const limitReachedMatch = text.match(
          /(?:free plan|message|usage)\s+limit reached(?:\s*[-–.]?\s*(?:resets|try again)?\s*(?:at|in)?\s*([0-9:]+\s*(?:am|pm)?|[a-z0-9\s]+))?/i,
        );
        if (limitReachedMatch) {
          return {
            detected: true,
            message: 'Claude usage limit reached',
            resetsIn: limitReachedMatch[1] ? `Resets at ${limitReachedMatch[1].trim()}` : null,
            percentage: 100,
            isRealQuota: true,
            confidence: 'observed',
            source: 'banner',
          };
        }

        const outOfMessagesMatch = text.match(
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

        if (text.match(/usage limit|message limit|limit reached/i)) {
          return {
            detected: true,
            message: text.slice(0, 100).trim(),
            percentage: null,
            isRealQuota: true,
            confidence: 'observed',
            source: 'banner',
          };
        }
      }
    }

    if (p === 'chatgpt') {
      const errorEls = all(
        '[data-testid="conversation-turn-error"], [data-testid*="error"], div[class*="text-token-text-error"], div[role="alert"]',
      ).filter((el) => !el.closest('[data-message-author-role="assistant"]'));

      for (const el of errorEls) {
        const text = (el.innerText || el.textContent || '').trim();
        if (!text || text.length > 400) continue;

        const gptMatch = text.match(
          /you(?:'ve| have) reached (?:your|the current) (?:usage )?limit(?:\s+for\s+([a-zA-Z0-9.-]+))?(?:\.|\s+)*(?:try again (?:after|at)\s+([0-9:]+\s*(?:am|pm)?|[a-z0-9\s]+))?/i,
        );
        const gptFallback = text.match(
          /responses will use (?:gpt-4o mini|another model) until your limit resets at\s+([0-9:]+\s*(?:am|pm)?|[a-z0-9\s]+)/i,
        );
        if (gptMatch || gptFallback) {
          return {
            detected: true,
            message: gptMatch?.[1] ? `Limit reached for ${gptMatch[1]}` : 'ChatGPT usage limit reached',
            resetsIn: gptFallback
              ? `Resets at ${gptFallback[1].trim()}`
              : gptMatch?.[2]
              ? `Resets after ${gptMatch[2].trim()}`
              : null,
            percentage: 100,
            isRealQuota: true,
            confidence: 'observed',
            source: 'banner',
          };
        }

        if (text.match(/limit|try again/i)) {
          return {
            detected: true,
            message: text.slice(0, 100).trim(),
            percentage: 100,
            isRealQuota: true,
            confidence: 'observed',
            source: 'banner',
          };
        }
      }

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
      if (alert && !alert.closest('model-response') && (alert.textContent || '').match(/limit|try again|quota/i)) {
        return {
          detected: true,
          message: (alert.textContent || 'Gemini rate limit reached').slice(0, 100).trim(),
          confidence: 'observed',
          source: 'banner',
        };
      }
    }

    if (p === 'deepseek') {
      const dsAlerts = all('div[role="alert"], [class*="toast"], [class*="banner"], [class*="error"]').filter(
        (el) => !el.closest('.ds-markdown, [class*="_assistant_message"]'),
      );
      for (const el of dsAlerts) {
        const text = (el.innerText || el.textContent || '').trim();
        if (text && text.length <= 300 && text.match(/server is busy|limit exceeded|rate limit|too many requests/i)) {
          return {
            detected: true,
            message: 'DeepSeek server busy / limit reached',
            confidence: 'observed',
            source: 'banner',
          };
        }
      }
    }
  } catch {
    /* ignore */
  }

  return null;
}

/**
 * Pure: map the text of ONE usage row to a canonical bucket. Specific model words win over generic ones,
 * so a "Sonnet only" row can never be mistaken for the all-models weekly row.
 * Returns null for rows we cannot identify (they are skipped instead of guessed).
 */
export function classifyClaudeUsageLabel(
  text: string,
): { bucketId: string; kind: BucketKind; label: string } | null {
  const lower = text.toLowerCase();
  if (lower.includes('sonnet')) return { bucketId: 'seven_day_sonnet', kind: 'weekly_model', label: 'Sonnet Weekly' };
  if (lower.includes('opus')) return { bucketId: 'seven_day_opus', kind: 'weekly_model', label: 'Opus Weekly' };
  if (lower.includes('fable')) return { bucketId: 'seven_day_fable', kind: 'other', label: 'Weekly Fable Limit' };
  if (lower.includes('design')) return { bucketId: 'seven_day_design', kind: 'weekly_model', label: 'Claude Design Weekly' };
  if (/session|5[\s-]?hour|five[\s-]?hour/.test(lower)) return { bucketId: 'five_hour', kind: 'session', label: '5-Hour Session' };
  if (/weekly|all models|7[\s-]?day|seven[\s-]?day/.test(lower)) {
    return { bucketId: 'seven_day', kind: 'weekly_all', label: 'Weekly Limit (All Models)' };
  }
  return null;
}

/**
 * Pure: read a percentage from row text, understanding "used" vs "remaining/left" wording.
 * "42% used" -> 42, "58% remaining" -> 42, bare "42%" -> 42.
 */
export function pctFromUsageText(text: string): number | null {
  const re = /(\d{1,3}(?:\.\d+)?)\s*%\s*(used|remaining|left)?/gi;
  let first: number | null = null;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    const n = Number(m[1]);
    if (!Number.isFinite(n) || n > 100) continue;
    const word = (m[2] || '').toLowerCase();
    if (word === 'used') return n;
    if (word === 'remaining' || word === 'left') return 100 - n;
    if (first === null) first = n;
  }
  return first;
}

/** Smallest enclosing row that contains exactly ONE progress bar (so labels from other rows are never mixed in). */
function usageRowFor(bar: Element): HTMLElement {
  let best = bar as HTMLElement;
  let cur: HTMLElement | null = bar.parentElement;
  for (let depth = 0; cur && depth < 6; depth++, cur = cur.parentElement) {
    if (cur.querySelectorAll('[role="progressbar"]').length !== 1) break;
    best = cur;
  }
  return best;
}

/**
 * Passive DOM reader for https://claude.ai/settings/usage
 * One reading per progress bar, each classified from its OWN row only.
 */
export function scrapeClaudeUsagePage(accountKey: string, fetchedAt: number = Date.now()): BucketReading[] {
  const readings: BucketReading[] = [];
  if (!location.pathname.includes('/settings/usage')) return readings;

  const seen = new Set<string>();
  for (const bar of all('[role="progressbar"]')) {
    const row = usageRowFor(bar);
    const text = (row.innerText || row.textContent || '').trim();
    const bucket = classifyClaudeUsageLabel(text);
    if (!bucket || seen.has(bucket.bucketId)) continue;

    // Prefer explicit "N% used" wording; otherwise the ARIA value scaled by its own min/max.
    let pct = /%\s*used/i.test(text) ? pctFromUsageText(text) : null;
    if (pct === null) {
      const now = Number(bar.getAttribute('aria-valuenow'));
      const min = Number(bar.getAttribute('aria-valuemin') ?? 0);
      const max = Number(bar.getAttribute('aria-valuemax') ?? 100);
      if (bar.hasAttribute('aria-valuenow') && Number.isFinite(now) && Number.isFinite(min) && Number.isFinite(max) && max > min) {
        pct = ((now - min) / (max - min)) * 100;
      } else {
        pct = pctFromUsageText(text);
      }
    }
    if (pct === null || !Number.isFinite(pct)) continue;

    seen.add(bucket.bucketId);
    readings.push({
      accountKey,
      bucketId: bucket.bucketId,
      kind: bucket.kind,
      label: bucket.label,
      pct: Math.min(100, Math.max(0, Math.round(pct))),
      rawPct: pct,
      resetsAt: null, // Never parse ambiguous localized text into epoch ms
      source: 'provider_ui',
      fetchedAt,
    });
  }

  return readings;
}

/**
 * Detect active turn features on Claude (attachments, extended thinking).
 */
export function detectClaudeTurnFeatures(): { attachments: number; effort?: string } {
  const attachments = all('[data-testid*="file-thumbnail"], [data-testid*="attachment"], div[class*="attachment"]').length;
  const thinkingBtn = document.querySelector<HTMLElement>(
    'button[aria-pressed="true"][aria-label*="Extended"], button[data-testid*="thinking"][aria-pressed="true"]',
  );
  return {
    attachments,
    effort: thinkingBtn ? 'high' : undefined,
  };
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
