import { scrapeMessages } from '@/lib/scrapers';
import { countTokens } from '@/lib/tokens';
import { afterEach, expect, it, vi } from 'vitest';
import { pickUpHandoff } from '@/lib/content/messaging';
import { pendingItem } from '@/lib/storage';
import { mountFloatingPill } from '@/lib/content/ui';
import { observeConversation } from '@/lib/content/scrape';
import { detectProvider, PROVIDERS, PROVIDER_IDS } from '@/lib/providers';
import { browser } from '#imports';

// Select the promise overload instead of the callback overload returning void.
const runtime: { sendMessage(message: unknown): Promise<unknown> } = browser.runtime;

vi.mock('@/lib/scrapers', async (original) => ({
  ...await original<typeof import('@/lib/scrapers')>(),
  scrapeMessages: vi.fn(() => ({ messages: [{ role: 'user', text: 'Keep this context' }], structured: true })),
}));

afterEach(() => {
  document.body.replaceChildren();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

for (const id of PROVIDER_IDS) {
  for (const host of PROVIDERS[id].hosts) {
    it('renders the pill and queues a transfer on ' + host, async () => {
      expect(detectProvider(host)).toBe(id);
      const send = vi.spyOn(runtime, 'sendMessage').mockResolvedValue({ ok: true });
      const clipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async () => {} } });
      try {
        mountFloatingPill(id);
        const root = document.getElementById('ai-companion-pill-host')!.shadowRoot!;
        root.getElementById('pill-trigger')!.click();
        expect(root.getElementById('pill-menu')!.classList.contains('open')).toBe(true);
        const targets = root.querySelectorAll<HTMLButtonElement>('.target-btn');
        expect(targets).toHaveLength(PROVIDER_IDS.length - 1);
        targets[0].click();
        await vi.waitFor(() => expect(send).toHaveBeenCalledWith(expect.objectContaining({ type: 'TRANSFER' })));
        expect(send).toHaveBeenCalledWith(expect.objectContaining({
          type: 'QUEUE_HANDOFF',
          pending: expect.objectContaining({ provider: expect.not.stringMatching(new RegExp('^' + id + '$')) }),
        }));
      } finally {
        if (clipboard) Object.defineProperty(navigator, 'clipboard', clipboard);
        else Reflect.deleteProperty(navigator, 'clipboard');
      }
    });
  }
}

it('ignores unrelated clicks and unconfirmed attempts while preserving rapid sends', async () => {
  vi.useFakeTimers();
  const send = vi.spyOn(runtime, 'sendMessage').mockResolvedValue({ ok: true });
  const input = document.createElement('textarea');
  const form = document.createElement('form');
  const button = document.createElement('button');
  button.type = 'button';
  form.append(input, button);
  document.body.append(form);
  const listeners = vi.spyOn(window, 'addEventListener');
  vi.spyOn(MutationObserver.prototype, 'observe').mockImplementation(() => {});
  try {
    observeConversation('gemini');
    button.setAttribute('aria-label', 'Attach');
    button.click();
    input.value = 'Draft';
    button.setAttribute('aria-label', 'Model picker');
    button.click();
    await vi.advanceTimersByTimeAsync(350);
    expect(send).not.toHaveBeenCalled();

    button.id = 'send-button';
    button.click();
    await vi.advanceTimersByTimeAsync(350);
    expect(send).not.toHaveBeenCalled();

    for (const text of ['First', 'Second']) {
      input.value = text;
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      button.click();
      input.value = '';
      await vi.advanceTimersByTimeAsync(100);
    }
    await vi.advanceTimersByTimeAsync(350);
    expect(send).toHaveBeenCalledTimes(2);
    expect(send).toHaveBeenCalledWith(expect.objectContaining({ type: 'MSG_SENT', provider: 'gemini' }));
  } finally {
    for (const [type, handler, options] of listeners.mock.calls) window.removeEventListener(type, handler, options);
    vi.clearAllTimers();
  }
});

it('reports only the completed Claude reply count for the matching turn', async () => {
  vi.useFakeTimers();
  const send = vi.spyOn(runtime, 'sendMessage').mockResolvedValue({ ok: true });
  const input = document.createElement('textarea');
  document.body.append(input);
  const listeners = vi.spyOn(window, 'addEventListener');
  vi.spyOn(MutationObserver.prototype, 'observe').mockImplementation(() => {});
  try {
    observeConversation('claude');
    input.value = 'Question';
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    input.value = '';
    await vi.advanceTimersByTimeAsync(300);
    const text = 'This is the completed response.';
    vi.mocked(scrapeMessages).mockReturnValueOnce({
      messages: [{ role: 'user', text: 'Question' }, { role: 'assistant', text }], structured: true,
    });
    await vi.advanceTimersByTimeAsync(1250);
    const turn = send.mock.calls[0][0] as { turnId: string };
    expect(send).toHaveBeenCalledWith({ type: 'TURN_COMPLETE', turnId: turn.turnId, outTok: countTokens(text) });
  } finally {
    for (const [type, handler, options] of listeners.mock.calls) window.removeEventListener(type, handler, options);
    vi.clearAllTimers();
  }
});

it('retries a failed handoff claim and inserts once after recovery', async () => {
  vi.useFakeTimers();
  const input = document.createElement('textarea');
  document.body.append(input);
  const pending = { provider: 'gemini' as const, text: 'Retry me', expires: Date.now() + 5000 };
  vi.spyOn(pendingItem, 'getValue').mockResolvedValue(pending);
  const send = vi.spyOn(runtime, 'sendMessage').mockResolvedValueOnce({ ok: false }).mockResolvedValue({ ok: true });
  const pickup = pickUpHandoff('gemini');
  await vi.advanceTimersByTimeAsync(500);
  expect(input.value).toBe('');
  await vi.advanceTimersByTimeAsync(500);
  await pickup;
  expect(send).toHaveBeenCalledTimes(2);
  expect(input.value).toBe(pending.text);
});

it('stops retrying a claim when another handoff replaces it', async () => {
  vi.useFakeTimers();
  const input = document.createElement('textarea');
  document.body.append(input);
  const pending = { provider: 'gemini' as const, text: 'old', expires: Date.now() + 5000 };
  vi.spyOn(pendingItem, 'getValue').mockResolvedValueOnce(pending).mockResolvedValue({ ...pending, text: 'new' });
  const send = vi.spyOn(runtime, 'sendMessage').mockRejectedValue(new Error('worker asleep'));
  const pickup = pickUpHandoff('gemini');
  await vi.advanceTimersByTimeAsync(1200);
  await pickup;
  expect(send).toHaveBeenCalledTimes(1);
  expect(input.value).toBe('');
});
