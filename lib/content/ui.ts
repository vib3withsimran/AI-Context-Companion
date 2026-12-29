import { browser } from '#imports';
import { conversationTitle, PROVIDER_IDS, PROVIDERS } from '@/lib/providers';
import { detectModel, findInput, getInputText, scrapeMessages, setInputText } from '@/lib/scrapers';
import { queueHandoff } from '@/lib/storage';
import { extractHandoffSections, renderCapsule } from '@/lib/handoff';
import { isProviderStreaming } from '@/lib/coding/extractor';
import { CHECKPOINT_PROMPT } from '@/lib/coding/checkpoint';
import type { Conversation, ProviderId } from '@/lib/types';

function element<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text = '') {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}

function button(id: string, className: string, label: string) {
  const node = element('button', className);
  node.type = 'button';
  node.id = id;
  node.append(element('span', '', label));
  return node;
}

export function toast(text: string, onUndo?: () => void, actionLabel = 'Undo') {
  const host = document.createElement('div');
  host.style.cssText = 'all:initial;position:fixed;z-index:2147483647;right:20px;bottom:20px';
  const root = host.attachShadow({ mode: 'closed' });
  const style = document.createElement('style');
  style.textContent = `
      .t{display:flex;align-items:center;gap:10px;font:500 13px/1.4 ui-sans-serif,system-ui,sans-serif;color:#fff;max-width:340px;padding:12px 16px;border-radius:16px;
         background:rgba(20,22,40,.9);backdrop-filter:blur(20px) saturate(160%);-webkit-backdrop-filter:blur(20px) saturate(160%);
         border:1px solid rgba(255,255,255,.18);box-shadow:0 10px 40px rgba(0,0,0,.5),inset 0 1px 0 rgba(255,255,255,.15)}
      .u{background:rgba(99,102,241,.28);border:1px solid rgba(129,140,248,.5);color:#e0e7ff;border-radius:8px;padding:4px 9px;font-size:11px;font-weight:600;cursor:pointer;white-space:nowrap}
      .u:hover{background:rgba(99,102,241,.45)}
  `;
  const box = element('div', 't');
  box.append(element('span', 'm', text));
  root.append(style, box);
  if (onUndo) {
    const btn = document.createElement('button');
    btn.className = 'u';
    btn.textContent = actionLabel;
    btn.addEventListener('click', () => {
      onUndo();
      host.remove();
    });
    box.append(btn);
  }
  document.body.appendChild(host);
  setTimeout(() => host.remove(), onUndo ? 8000 : 6000);
}

export async function triggerInlineImprove(provider: ProviderId) {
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
    const label = res.result.fallbackReason ? `${res.result.fallbackReason} Used local rules` : res.result.providerUsed;
    const shield = res.result.redactedCount > 0 ? ` · 🛡️ ${res.result.redactedCount} redacted` : '';
    toast(`✨ Improved (${label}${shield})`, () => {
      const restoreEl = findInput() || targetEl;
      setInputText(restoreEl, original);
    });
  } catch {
    toast('Extension updated — refresh this tab once.');
  }
}

export function mountFloatingPill(provider: ProviderId) {
  if (document.getElementById('ai-companion-pill-host')) return;

  const host = document.createElement('div');
  host.id = 'ai-companion-pill-host';
  host.style.cssText =
    'all:initial;position:fixed;z-index:2147483640;right:24px;bottom:80px;font-family:system-ui,-apple-system,sans-serif';
  const root = host.attachShadow({ mode: 'open' });

  const style = document.createElement('style');
  style.textContent = `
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
  `;
  const bar = element('div', 'pill-bar');
  const pillImproveQuick = button('pill-improve-quick', 'pill-btn', 'Improve');
  pillImproveQuick.title = 'Improve current prompt (Alt+I)';
  pillImproveQuick.prepend(element('span', '', '\u2728'));
  const pill = button('pill-trigger', 'pill-btn', 'Companion \u25be');
  pill.prepend(element('span', '', '\u{1f9e0}'));
  bar.append(pillImproveQuick, element('span', 'pill-sep'), pill);

  const menu = element('div', 'menu');
  menu.id = 'pill-menu';
  const header = element('div', 'menu-header');
  const closeBtn = button('close-menu', 'close-btn', '\u2715');
  closeBtn.setAttribute('aria-label', 'Close menu');
  header.append(element('span', '', 'AI Context Companion'), closeBtn);
  const improveBtn = button('improve-inline', 'btn', '\u2728 Improve Prompt');
  const shortcut = element('span', '', 'Alt+I');
  shortcut.style.cssText = 'opacity:.55;font-size:10px';
  improveBtn.append(shortcut);
  const copyBtn = button('copy-capsule', 'btn', '\u{1f4cb} Copy Context Capsule');
  const checkpointBtn = button('insert-checkpoint', 'btn', '\u{1f3c1} Insert Code Checkpoint');
  const targetContainer = element('div', 'targets');
  targetContainer.id = 'target-container';
  menu.append(header, improveBtn, copyBtn, checkpointBtn, element('div', 'menu-header', 'Transfer To'), targetContainer);
  root.append(style, bar, menu);
  document.body.appendChild(host);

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
      title: conversationTitle(document.title, provider),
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
      await queueHandoff({ provider: to, text, expires: Date.now() + 120_000 });
      await navigator.clipboard.writeText(text).catch(() => { });
      menu.classList.remove('open');
      browser.runtime.sendMessage({ type: 'TRANSFER', to }).catch(() => { });
    });
    targetContainer.appendChild(btn);
  });
}
