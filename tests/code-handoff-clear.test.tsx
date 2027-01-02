import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { strToU8, zipSync } from 'fflate';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { browser } from '#imports';
import CodeHandoff from '@/entrypoints/popup/tabs/CodeHandoff';
import * as capsule from '@/lib/coding/capsule';
import { extractCodeArtifacts } from '@/lib/coding/extractor';
import { pendingItem, settingsItem } from '@/lib/storage';
import * as tab from '@/lib/tab';
import { makeTestSettings } from './fixtures/settings';

function deferred<T>() {
  let resolve!: (value: T | PromiseLike<T>) => void;
  let reject!: (reason?: unknown) => void;

  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });

  return { promise, resolve, reject };
}

function project(key: string) {
  const data = zipSync({ [`src/${key}.ts`]: strToU8(`export const marker_${key} = 1;`) });
  return new File([new Uint8Array(data)], `project-${key}.zip`, { type: 'application/zip' });
}

const chatId = 'chatgpt:/c/example';
const chat = {
  ok: true,
  chatId,
  provider: 'chatgpt',
  messages: [{ role: 'user', text: 'Build the example widget' }],
  ...extractCodeArtifacts(
    'chatgpt',
    new DOMParser().parseFromString(
      '<div data-message-author-role="assistant"><p>widget.ts</p><pre>export const widget = 42;</pre></div>',
      'text/html',
    ),
  ),
};
// WXT also exposes a callback overload. The popup uses promise-based messages.
const runtime: { sendMessage(message: unknown): Promise<unknown> } = browser.runtime;
const clearMessage = { type: 'CLEAR_CODING_SNAPSHOT', chatId };

describe('Code Handoff clearing', () => {
  let root: Root;
  let container: HTMLDivElement;
  const writeText = vi.fn<(text: string) => Promise<void>>();

  beforeEach(async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    vi.spyOn(settingsItem, 'getValue').mockResolvedValue(makeTestSettings({ attachMdExperimental: true }));
    vi.spyOn(tab, 'askTab').mockResolvedValue(chat);
    vi.spyOn(runtime, 'sendMessage').mockResolvedValue({ ok: true });
    writeText.mockReset().mockResolvedValue(undefined);
    vi.spyOn(navigator.clipboard, 'writeText').mockImplementation(writeText);
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => root.render(<CodeHandoff />));
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.clearAllTimers();
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  function button(label: string) {
    const btn = Array.from(container.querySelectorAll('button')).find((el) => el.textContent === label);
    if (!btn) throw new Error(`Missing button: ${label}`);
    return btn;
  }

  const click = (label: string) => act(async () => button(label).click());
  const picker = () => container.querySelector<HTMLInputElement>('input[type=file]')!;
  const selection = () => container.querySelector<HTMLInputElement>('input[type=checkbox]')!;

  function pick(file: File) {
    const transfer = new DataTransfer();
    transfer.items.add(file);
    const input = picker();
    input.files = transfer.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }

  async function copy() {
    writeText.mockClear();
    await click('Copy Capsule');
    expect(writeText).toHaveBeenCalledOnce();
    return writeText.mock.lastCall![0];
  }

  function expectEmpty() {
    expect(container.textContent).toContain('Start a code handoff');
    expect(container.textContent).not.toMatch(
      /Progress \(|Parsed |Selectors healthy|Copy diagnostics|Copy Capsule|Could not clear/,
    );
    expect(container.querySelector('input:not([type=file])')).toBeNull();
    expect(picker().value).toBe('');
    expect(container.textContent).toContain('Snapshot cleared');
  }

  it('isolates a new ZIP goal, paths and content while retaining target, density and attachment settings', async () => {
    await act(async () => pick(project('a')));
    const first = await copy();
    expect(first).toContain('Goal: Continue project from project-a.zip');
    expect(first).toContain('src/a.ts');
    expect(first).toContain('marker_a');
    const target = container.querySelector('select')!;
    await act(async () => {
      target.value = 'claude';
      target.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await click('lean');
    await click('Clear');
    expect.soft(container.textContent).toContain('Start a code handoff');
    await act(async () => pick(project('b')));
    const second = await copy();
    expect.soft(second).not.toMatch(/project-a\.zip|src\/a\.ts|marker_a/);
    expect(second).toContain('Goal: Continue project from project-b.zip');
    expect(second).toContain('<file path="src/b.ts"');
    expect(second).toContain('marker_b');
    expect(container.textContent).toContain(`${(8000).toLocaleString()} tok`);
    expect(container.textContent).toContain('Attach .md');
    expect(runtime.sendMessage).not.toHaveBeenCalled();
  });

  it('clears an empty popup and allows the identical ZIP and file ID after clearing during rename', async () => {
    await click('Clear');
    expectEmpty();
    const file = project('a');
    await act(async () => pick(file));
    act(() => {
      container
        .querySelector('[title="Double-click to rename"]')!
        .dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    });
    expect(container.querySelector('input:not([type])')).not.toBeNull();
    await click('Clear');
    expectEmpty();
    await act(async () => pick(file));
    expect(container.querySelector('input:not([type])')).toBeNull();
    expect(await copy()).toContain('marker_a');
    expect(runtime.sendMessage).not.toHaveBeenCalled();
  });

  it('merges additional ZIPs without clearing, then transfers the resulting capsule', async () => {
    const save = vi.spyOn(pendingItem, 'setValue').mockResolvedValue(undefined);
    const open = vi.spyOn(browser.tabs, 'create');
    await act(async () => pick(project('a')));
    await act(async () => pick(project('b')));
    const text = await copy();
    expect(text).toContain('project-a.zip');
    expect(text).toContain('marker_a');
    expect(text).toContain('marker_b');
    await click('Open in ChatGPT');
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ provider: 'chatgpt', text }));
    expect(open).toHaveBeenCalledWith({ url: 'https://chatgpt.com/' });
  });

  it.each([
    ['negative', { ok: false }],
    ['missing', undefined],
    ['malformed', { ok: 'true' }],
    ['rejected', new Error('private details')],
  ] as const)('retains the captured project and retries a %s deletion response', async (_, result) => {
    await click('Capture Code State');
    await act(async () => pick(project('a')));
    await act(async () => selection().click());
    const before = await copy();
    expect(before).toContain('Build the example widget');
    expect(before).toContain('marker_a');
    expect(before).not.toContain('widget.ts');
    const send = vi.mocked(runtime.sendMessage);
    if (result instanceof Error) send.mockRejectedValueOnce(result);
    else send.mockResolvedValueOnce(result);
    await click('Clear');
    expect(send).toHaveBeenLastCalledWith(clearMessage);
    expect.soft(container.textContent).not.toMatch(/Snapshot cleared|Code capsule copied|private details/);
    expect(container.textContent).toContain('Could not clear');
    expect(container.textContent).toContain('Selectors healthy');
    expect(container.textContent).toContain('widget.ts');
    expect(selection().checked).toBe(false);
    expect(await copy()).toBe(before);
    send.mockClear();
    await click('Clear');
    expect(send).toHaveBeenCalledExactlyOnceWith(clearMessage);
    expectEmpty();
  });

  it('blocks duplicate clears, capture, picker and drop while deleting, then starts a local project', async () => {
    const render = vi.spyOn(capsule, 'renderCodingCapsule');
    await click('Capture Code State');
    const pending = deferred<{ ok: boolean }>();
    const send = vi.mocked(runtime.sendMessage);
    send.mockClear().mockReturnValueOnce(pending.promise);
    const file = project('blocked');
    const read = vi.spyOn(file, 'arrayBuffer');
    const drop = () => {
      const dataTransfer = new DataTransfer();
      dataTransfer.items.add(file);
      picker()
        .closest('label')!
        .dispatchEvent(Object.assign(new Event('drop', { bubbles: true }), { dataTransfer }));
    };
    await act(async () => {
      button('Clear').click();
      button('Clear').click();
      pick(file);
      drop();
    });
    expect(send).toHaveBeenCalledExactlyOnceWith(clearMessage);
    expect(read).not.toHaveBeenCalled();
    expect(container.textContent).toContain('widget.ts');
    expect(container.textContent).not.toContain('Snapshot cleared');
    expect(picker().matches(':disabled, fieldset[disabled] input')).toBe(true);
    await click('Capture Code State');
    expect(tab.askTab).toHaveBeenCalledTimes(1);
    await act(async () => {
      pending.resolve({ ok: true });
      await pending.promise;
      await Promise.resolve();
      // The deletion has settled but React hasn't committed the reset yet.
      drop();
    });
    expect(read).not.toHaveBeenCalled();
    expectEmpty();
    await act(async () => pick(project('b')));
    expect(render.mock.lastCall?.[0]).toMatchObject({ provider: 'claude', chatId: 'claude:zip' });
    expect(await copy()).not.toMatch(/widget|blocked/);
    await click('Clear');
    expect(send).toHaveBeenCalledTimes(1);
    await click('Capture Code State');
    expect(send).toHaveBeenLastCalledWith({ type: 'GET_CODING_SNAPSHOT', chatId });
    expect(await copy()).toContain('widget.ts');
  });

  it('keeps Clear unavailable during capture and recovers from a failed ZIP read', async () => {
    const pending = deferred<typeof chat>();
    vi.mocked(tab.askTab).mockReturnValueOnce(pending.promise);
    await click('Capture Code State');
    await click('Clear');
    expect(container.textContent).not.toContain('Snapshot cleared');
    await act(async () => pending.resolve(chat));
    const file = project('a');
    const read = deferred<ArrayBuffer>();
    vi.spyOn(file, 'arrayBuffer').mockReturnValueOnce(read.promise);
    await act(async () => pick(file));
    await click('Clear');
    expect(runtime.sendMessage).toHaveBeenCalledTimes(1);
    await act(async () => read.reject(new Error('ZIP read failed')));
    expect(container.textContent).toContain('ZIP read failed');
    await act(async () => pick(file));
    expect(await copy()).toContain('marker_a');
    await click('Clear');
    expectEmpty();
  });

  it('captures the latest repeated path once in the popup', async () => {
    const revisions = extractCodeArtifacts(
      'chatgpt',
      new DOMParser().parseFromString(
        '<div data-message-author-role="assistant"><p>src/a.ts</p><pre>export const x = 1;</pre></div><div data-message-author-role="assistant"><p>src/a.ts</p><pre>export const x = 2;</pre></div>',
        'text/html',
      ),
    ).artifacts;
    const snapshot = {
      ...chat,
      artifacts: [
        {
          ...revisions[1],
          id: 'saved-a',
          version: 1,
          changeSummary: '+1/-1 lines',
          changedLineRanges: [{ start: 0, end: 0 }],
        },
      ],
    };
    vi.mocked(tab.askTab).mockResolvedValue({ ...chat, artifacts: revisions });
    vi.mocked(runtime.sendMessage).mockResolvedValue({ snapshot });
    const render = vi.spyOn(capsule, 'renderCodingCapsule');

    await click('Capture Code State');
    const copied = await copy();

    expect(render.mock.lastCall?.[0].artifacts).toMatchObject([
      { id: 'saved-a', content: 'export const x = 2;', version: 1, status: 'unchanged' },
    ]);
    expect(render.mock.lastCall?.[0].artifacts[0].changeSummary).toBeUndefined();
    expect(render.mock.lastCall?.[0].artifacts[0].changedLineRanges).toBeUndefined();
    expect(copied).not.toContain('+1/-1 lines');
  });

  it('keeps new success feedback visible when an earlier copy timer expires', async () => {
    await act(async () => pick(project('a')));
    await copy();
    act(() => {
      vi.advanceTimersByTime(2000);
    });
    await click('Clear');
    act(() => {
      vi.advanceTimersByTime(500);
    });
    expectEmpty();
    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(container.textContent).not.toContain('Snapshot cleared');
  });

  it('waits for saved budgets, retries failed reads and clears without a pending rebuild', async () => {
    const settings = vi.mocked(settingsItem.getValue);
    settings.mockRejectedValueOnce(new Error('Settings unavailable'));
    await act(async () => pick(project('a')));
    expect(container.textContent).toContain('Could not load handoff settings');

    const pending = deferred<ReturnType<typeof makeTestSettings>>();
    settings.mockReturnValueOnce(pending.promise);
    await act(async () => pick(project('b')));
    expect(container.textContent).not.toMatch(/Copy Capsule|Open in ChatGPT/);
    await act(async () => pending.resolve(makeTestSettings({ codingBudgets: { chatgpt: 1500 } })));
    expect(container.textContent).toContain(`${(1500).toLocaleString()} tok`);
    expect(await copy()).not.toContain('marker_a');

    settings.mockClear();
    await click('full');
    await click('Clear');
    expectEmpty();
    expect(settings).not.toHaveBeenCalled();
  });
});
