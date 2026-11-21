// DOM adapters for each AI site. These sites change markup often - selectors are best-effort
// and isolated here so they are easy to update.
import type { Message, ProviderId } from './types';

const all = (s: string) => Array.from(document.querySelectorAll<HTMLElement>(s));

function toText(el: HTMLElement): string {
  const clone = el.cloneNode(true) as HTMLElement;
  clone.querySelectorAll('pre').forEach((pre) => {
    const code = pre.querySelector('code')?.textContent ?? pre.textContent ?? '';
    pre.replaceWith(document.createTextNode('\n```\n' + code.trim() + '\n```\n'));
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
  all(sel).map((el) => ({ role: role(el), text: toText(el) })).filter((m) => m.text);

const SCRAPE: Record<ProviderId, () => Message[]> = {
  chatgpt: () => collect('[data-message-author-role]', (el) => (el.dataset.messageAuthorRole === 'user' ? 'user' : 'assistant')),
  claude: () =>
    collect('[data-testid="user-message"], .font-claude-response, [data-testid="assistant-message"]', (el) =>
      el.matches('[data-testid="user-message"]') ? 'user' : 'assistant'),
  gemini: () => collect('user-query, model-response', (el) => (el.tagName.toLowerCase() === 'user-query' ? 'user' : 'assistant')),
  perplexity: () =>
    collect('[class*="group/query"], [id^="markdown-content"]', (el) => (el.id.startsWith('markdown-content') ? 'assistant' : 'user')),
  grok: () => collect('div.message-bubble', (el) => (el.closest('.items-end') ? 'user' : 'assistant')),
  deepseek: () => [],
  copilot: () => collect('[data-content="user-message"], [data-content="ai-message"]', (el) => (el.dataset.content === 'user-message' ? 'user' : 'assistant')),
};

export function scrapeMessages(p: ProviderId): { messages: Message[]; structured: boolean } {
  let messages: Message[] = [];
  try { messages = SCRAPE[p](); } catch { /* ignore */ }
  if (messages.length) return { messages, structured: true };
  // fallback: whole page text as one block so the user still gets something
  const main = document.querySelector<HTMLElement>('main') ?? document.body;
  const text = (main.innerText || '').trim().slice(-30000);
  return { messages: text ? [{ role: 'user', text }] : [], structured: false };
}

export function userMessageCount(p: ProviderId): number {
  try { return SCRAPE[p]().filter((m) => m.role === 'user').length; } catch { return 0; }
}

const MODEL_SEL: Partial<Record<ProviderId, string>> = {
  chatgpt: '[data-testid="model-switcher-dropdown-button"]',
  claude: '[data-testid="model-selector-dropdown"]',
  gemini: 'bard-mode-switcher button, .current-mode-title',
};
export function detectModel(p: ProviderId): string | null {
  const sel = MODEL_SEL[p];
  const t = sel ? document.querySelector<HTMLElement>(sel)?.innerText?.trim() : null;
  return t ? t.replace(/\s+/g, ' ').slice(0, 40) : null;
}

export function findInput(): HTMLElement | null {
  return document.querySelector<HTMLElement>(
    '#prompt-textarea, div.ProseMirror[contenteditable="true"], rich-textarea div[contenteditable="true"], .ql-editor, textarea, div[contenteditable="true"], [role="textbox"]',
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
    return;
  }
  const sel = window.getSelection();
  const range = document.createRange();
  range.selectNodeContents(el);
  sel?.removeAllRanges();
  sel?.addRange(range);
  if (!document.execCommand('insertText', false, text)) {
    el.textContent = text;
    el.dispatchEvent(new InputEvent('input', { bubbles: true, data: text }));
  }
}
