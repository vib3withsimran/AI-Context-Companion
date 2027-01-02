import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { browser } from '#imports';
import content from '@/entrypoints/content';
import { userMessageCount, scrapeMessages } from '@/lib/scrapers';
import { settingsItem, DEFAULT_SETTINGS } from '@/lib/storage';

// Runs the real content script main() against fixture pages. The scan count is how many times
// userMessageCount() ran, which is one per conversation-observer check.
vi.mock('#imports', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../tests/mocks/wxt-imports')>()),
  defineContentScript: (def: unknown) => def,
}));
vi.mock('@/lib/scrapers', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/scrapers')>();
  return { ...actual, userMessageCount: vi.fn(actual.userMessageCount) };
});

const GEMINI_PAGE = '<user-query>What is quantum computing?</user-query><model-response>Qubits.</model-response>';
const COPILOT_PAGE = '<div data-content="user-message">Hi</div><div data-content="ai-message">Hello</div>';
const CHATGPT_PAGE =
  '<div data-message-author-role="user">Hi</div><div data-message-author-role="assistant">Hello</div>';

const scans = () => vi.mocked(userMessageCount).mock.calls.length;
const sentTurns = () =>
  vi.mocked(browser.runtime.sendMessage).mock.calls.filter(([msg]) => (msg as { type?: string }).type === 'MSG_SENT')
    .length;

// Real MutationObserver instances created by the script, so each test can disconnect them.
const created: MutationObserver[] = [];
const RealMutationObserver = globalThis.MutationObserver;

async function start(url: string, html: string) {
  (window as any).happyDOM.setURL(url);
  document.body.innerHTML = html;
  await settingsItem.setValue({ ...DEFAULT_SETTINGS, showFloatingPill: false });
  (content.main as () => void)();
  await vi.advanceTimersByTimeAsync(1500); // the script's baseline check runs at 1500 ms
}

describe('conversation observer does not rescan on its own mutations', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.mocked(userMessageCount).mockClear();
    Object.assign(browser.runtime, {
      id: 'test-extension',
      sendMessage: vi.fn(async () => undefined),
      onMessage: { addListener: vi.fn() },
    });
    globalThis.MutationObserver = class extends RealMutationObserver {
      constructor(cb: MutationCallback) {
        super(cb);
        created.push(this);
      }
    } as typeof MutationObserver;
  });

  afterEach(() => {
    created.splice(0).forEach((o) => o.disconnect());
    globalThis.MutationObserver = RealMutationObserver;
    vi.clearAllTimers();
    vi.useRealTimers();
  });

  it('gemini: an idle page settles after the baseline scan', async () => {
    await start('https://gemini.google.com/app', GEMINI_PAGE);
    expect(scans()).toBe(1);

    await vi.advanceTimersByTimeAsync(3000);
    expect(scans()).toBe(1);
  });

  it('copilot: an idle page settles after the baseline scan', async () => {
    await start('https://copilot.microsoft.com/', COPILOT_PAGE);
    expect(scans()).toBe(1);

    await vi.advanceTimersByTimeAsync(3000);
    expect(scans()).toBe(1);
  });

  it('chatgpt (control): an idle page settles after the baseline scan', async () => {
    await start('https://chatgpt.com/', CHATGPT_PAGE);
    expect(scans()).toBe(1);

    await vi.advanceTimersByTimeAsync(3000);
    expect(scans()).toBe(1);
  });

  it('gemini: a real new turn is detected once, then the page settles again', async () => {
    await start('https://gemini.google.com/app', GEMINI_PAGE);

    document.body.insertAdjacentHTML('beforeend', '<user-query>And entanglement?</user-query>');
    await vi.advanceTimersByTimeAsync(1000);
    expect(scans()).toBe(2);
    expect(sentTurns()).toBe(1);

    await vi.advanceTimersByTimeAsync(3000);
    expect(scans()).toBe(2);
    expect(sentTurns()).toBe(1);
  });

  it('gemini: a real turn in the same batch as the scan scratch changes is still detected', async () => {
    await start('https://gemini.google.com/app', GEMINI_PAGE);

    // Same synchronous batch: a real turn plus the scratch nodes that scrapeMessages() adds and removes.
    document.body.insertAdjacentHTML('beforeend', '<user-query>And entanglement?</user-query>');
    scrapeMessages('gemini');
    await vi.advanceTimersByTimeAsync(1000);
    expect(scans()).toBe(2);
    expect(sentTurns()).toBe(1);

    await vi.advanceTimersByTimeAsync(3000);
    expect(scans()).toBe(2);
  });
});
