import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { backgroundMessageListeners, browser } from './mocks/wxt-imports';
import { extractCodeArtifacts } from '@/lib/coding/extractor';
import type { CodingSnapshot } from '@/lib/coding/types';

const persistence = vi.hoisted(() => ({ snapshot: null as CodingSnapshot | null }));
vi.mock('@/lib/coding/storage', () => ({
  codingCheckpointOfferedItem: {},
  clearCodingSnapshot: vi.fn(),
  getCodingSnapshot: vi.fn(async () => persistence.snapshot),
  pruneExpiredCodingSnapshots: vi.fn(),
  saveCodingSnapshot: vi.fn(async (snapshot: CodingSnapshot) => {
    persistence.snapshot = snapshot;
  }),
}));
vi.mock('@/lib/site', () => ({ SITE_URLS: { uninstall: 'https://example.test/uninstall' } }));

describe('background coding snapshot save', () => {
  beforeAll(async () => {
    await import('@/entrypoints/background');
  });

  beforeEach(() => {
    persistence.snapshot = null;
    Object.defineProperty(navigator, 'locks', {
      configurable: true,
      value: { request: (_name: string, run: () => unknown) => run() },
    });
  });

  function save(artifacts: ReturnType<typeof extractCodeArtifacts>['artifacts']) {
    const listener = backgroundMessageListeners[0];
    let response: unknown;
    listener(
      { type: 'SAVE_CODING_SNAPSHOT', snapshot: { chatId: 'chat', provider: 'chatgpt', artifacts, updatedAt: 1 } },
      { id: browser.runtime.id },
      (value: unknown) => {
        response = value;
      },
    );
    return vi.waitFor(() => expect(response).toMatchObject({ ok: true }));
  }

  function capture(revisions: number[]) {
    const html = revisions
      .map(
        (n) =>
          `<div data-message-author-role="assistant"><p>src/a.ts</p><pre><code>export const x = ${n};</code></pre></div>`,
      )
      .join('');
    return extractCodeArtifacts('chatgpt', new DOMParser().parseFromString(html, 'text/html'), 1000).artifacts;
  }

  it('normalizes initial saves, repeated captures, revisions, and reverts', async () => {
    await save(capture([1, 2]));
    expect(persistence.snapshot?.artifacts).toHaveLength(1);
    expect(persistence.snapshot?.artifacts[0]).toMatchObject({
      content: 'export const x = 2;',
      version: 1,
      status: 'created',
    });
    for (let i = 0; i < 3; i++) await save(capture([1, 2]));
    expect(persistence.snapshot?.artifacts[0]).toMatchObject({ version: 1, status: 'unchanged' });
    await save(capture([1, 2, 3]));
    expect(persistence.snapshot?.artifacts[0]).toMatchObject({
      content: 'export const x = 3;',
      version: 2,
      status: 'modified',
    });
    await save(capture([1, 2, 3, 1]));
    expect(persistence.snapshot?.artifacts[0]).toMatchObject({
      content: 'export const x = 1;',
      version: 3,
      status: 'modified',
    });
  });
});
