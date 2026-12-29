import { expect, it, vi } from 'vitest';
import { claudeOrgPinnedItem, sessionsItem, usageEngineItem, syncItem } from '@/lib/storage';
import { acquireSync, releaseSync, mutate } from '@/lib/mutate';

type Listener = (message: unknown, sender: { id: string }, respond: (value: unknown) => void) => boolean;
const hooks = vi.hoisted(() => ({} as { listener: Listener }));

vi.mock('#imports', async (original) => ({
  ...await original<typeof import('./mocks/wxt-imports')>(),
  defineBackground: (start: () => void) => start(),
  browser: {
    runtime: {
      id: 'test', onMessage: { addListener: (listener: Listener) => { hooks.listener = listener; } },
      onStartup: { addListener: vi.fn() }, onInstalled: { addListener: vi.fn() },
    },
    tabs: { query: async () => [] },
    action: { setTitle: vi.fn(), setBadgeText: vi.fn() },
  },
}));

it('keeps every concurrent MSG_SENT and increments the same session', async () => {
  await import('@/entrypoints/background');
  const listener = hooks.listener;
  const replies = await Promise.all(Array.from({ length: 40 }, () => new Promise((resolve) => {
    listener({ type: 'MSG_SENT', provider: 'gemini', sessionId: 'chat' }, { id: 'test' }, resolve);
  })));
  expect(replies.every((reply) => (reply as { ok: boolean }).ok)).toBe(true);
  expect((await usageEngineItem.getValue()).events).toHaveLength(40);
  expect((await sessionsItem.getValue()).chat.messages).toBe(40);
});

it('does not let forced sync steal a live lock or an expired owner release a newer lock', async () => {
  const first = await acquireSync(syncItem, 100, false);
  expect(first).toBeTruthy();
  expect(await acquireSync(syncItem, 101, true)).toBeNull();
  expect((await syncItem.getValue()).owner).toBe(first);
  const next = await acquireSync(syncItem, 130000, true);
  expect(next).toBeTruthy();
  await releaseSync(syncItem, first!);
  expect((await syncItem.getValue()).owner).toBe(next);
  await releaseSync(syncItem, next!);
  expect(await acquireSync(syncItem, 130001, false)).toBeNull();
});

it('recovers the queue after a rejected write', async () => {
  const item = { getValue: async () => 1, setValue: vi.fn().mockRejectedValueOnce(new Error('failed')) };
  await expect(mutate(item, () => 2)).rejects.toThrow('failed');
  await expect(mutate(item, () => 3)).resolves.toBe(3);
});

it('keeps discovered organizations on 403 and queues the new pin behind a running sync', async () => {
  await import('@/entrypoints/background');
  const listener = hooks.listener;
  type Summary = { ok: boolean; accountKey: string; orgs: { id: string }[]; buckets: { pct: number }[] };
  const request = (message: unknown) => new Promise<Summary>((resolve) => {
    listener(message, { id: 'test' }, (value) => resolve(value as Summary));
  });
  const orgs = [{ uuid: 'a' }, { uuid: 'b' }];
  let release!: (response: Response) => void;
  const blocked = new Promise<Response>((resolve) => { release = resolve; });
  const fetcher = vi.fn()
    .mockResolvedValueOnce(Response.json(orgs))
    .mockReturnValueOnce(blocked)
    .mockResolvedValueOnce(Response.json(orgs))
    .mockResolvedValueOnce(Response.json({ five_hour: { utilization: 42 } }));
  vi.stubGlobal('fetch', fetcher);
  try {
    const first = request({ type: 'SYNC_CLAUDE_USAGE', force: true });
    await vi.waitFor(() => expect(fetcher).toHaveBeenCalledTimes(2));
    const second = request({ type: 'SET_CLAUDE_ORG', orgId: 'b' });
    await vi.waitFor(async () => expect(await claudeOrgPinnedItem.getValue()).toBe('b'));
    expect(fetcher).toHaveBeenCalledTimes(2);
    release(new Response(null, { status: 403 }));
    const failed = await first;
    expect(failed.ok).toBe(false);
    expect(failed.orgs.map((org) => org.id)).toEqual(['a', 'b']);
    expect(failed.accountKey).toBe('b');
    expect(failed.buckets).toEqual([]);
    const result = await second;
    expect(fetcher.mock.calls[3][0]).toContain('/organizations/b/usage');
    expect(result.ok).toBe(true);
    expect(result.accountKey).toBe('b');
    expect(result.buckets[0].pct).toBe(42);
  } finally {
    release(new Response(null, { status: 403 }));
    vi.unstubAllGlobals();
  }
});
