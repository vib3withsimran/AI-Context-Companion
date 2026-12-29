import { expect, it, vi } from 'vitest';
import { badge, quotaView, quotaWarning, shouldAlert, usageFor } from '@/lib/usage';
import { computeBucketView, ingestReadings, parseUsage } from '@/lib/usage-engine';
import { DEFAULT_MODELS, normalizeSettings } from '@/lib/settings';
import { formatLocalReset, MAX_RESET_BOUND_MS, validReset } from '@/lib/limits';
import { fetchChatGPTQuota, fetchClaudeUsage, parseChatGPTLimitResponse } from '@/lib/quota';
import { boundedChunks } from '@/lib/stream-reader';
import { completeWithSettings } from '@/lib/llm';
import { conversationTitle, PROVIDER_IDS } from '@/lib/providers';

for (const provider of PROVIDER_IDS) {
  it(provider + ' badge and warning snapshots', () => {
    const now = Date.now();
    const rows = [0, 20, 60, 80, 100].map((pct) => {
      const events = Array.from({ length: pct }, () => ({ provider, t: now, model: null, session: 'a' }));
      const state = { accounts: {}, activeAccountKey: 'default', schemaVersion: 3, events };
      const view = provider === 'claude'
        ? computeBucketView(ingestReadings(state, parseUsage({
            five_hour: { utilization: pct, resets_at: new Date(now + 3600000).toISOString() },
          }, 'org', now).buckets, now).accounts.org.buckets.five_hour, now)
        : usageFor(state, provider, { messages: 100, windowHours: 1 });
      const { text, color } = badge(view, 0.8);
      return [text, color, shouldAlert(view, 0.8, now)];
    });
    expect(rows).toEqual([
      ['0%', '#10b981', false], ['20%', '#6366f1', false], ['60%', '#f59e0b', false],
      ['80%', '#f43f5e', true], ['100%', '#f43f5e', true],
    ]);
  });
}

it('migrates a custom model only to the selected provider', () => {
  const saved = normalizeSettings({ llmProvider: 'groq', model: 'custom' });
  expect(saved.models).toEqual({ ...DEFAULT_MODELS, groq: 'custom' });
  expect(normalizeSettings(saved)).toEqual(saved);
  expect(normalizeSettings({ llmProvider: 'local', model: 'legacy' }).models).toEqual(DEFAULT_MODELS);
});

it('checks reset bounds and formats durations', () => {
  const now = Date.now();
  expect(validReset(now - 60000, now)).toBe(false);
  expect(validReset(now + MAX_RESET_BOUND_MS, now)).toBe(true);
  expect(validReset(now + MAX_RESET_BOUND_MS + 1, now)).toBe(false);
  expect(formatLocalReset(now + 3600000)).toContain('1h 0m');
});

it('recognizes quota variants and rejects invalid capacity', () => {
  for (const data of [
    { message_limit: { cap: 10, remaining: 2 } },
    { limits_progress: { default: { cap: 10, remaining: 2 } } },
    { remaining_message_count: 2, message_cap: 10 },
    { rate_limits: [{ message_window: { capacity: 10, used: 8 } }] },
  ]) expect(parseChatGPTLimitResponse(data)?.percentage).toBe(80);
  expect(parseChatGPTLimitResponse({ message_limit: { cap: 0, remaining: 1 } })).toBeNull();
});

it('requests ChatGPT account quota with credentials and stops on the first valid response', async () => {
  const fetcher = vi.fn().mockResolvedValue(Response.json({ message_limit: { cap: 20, remaining: 5 } }));
  vi.stubGlobal('fetch', fetcher);
  try {
    await expect(fetchChatGPTQuota()).resolves.toMatchObject({ percentage: 75, remaining: 5, source: 'api' });
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher).toHaveBeenCalledWith('https://chatgpt.com/backend-api/accounts/check/v4-2023-04-27',
      expect.objectContaining({ method: 'GET', credentials: 'include', headers: { Accept: 'application/json' } }));
  } finally {
    vi.unstubAllGlobals();
  }
});

it('tries the configured origin in order after HTTP errors and unrecognized payloads', async () => {
  const fetcher = vi.fn()
    .mockResolvedValueOnce(Response.json({ message_limit: { cap: 10, remaining: 9 } }, { status: 403 }))
    .mockResolvedValueOnce(Response.json({ unsupported: true }))
    .mockResolvedValueOnce(Response.json({ remaining_message_count: 0, message_cap: 10 }));
  vi.stubGlobal('fetch', fetcher);
  try {
    await expect(fetchChatGPTQuota('https://chat.openai.com')).resolves.toMatchObject({ percentage: 100, remaining: 0 });
    expect(fetcher.mock.calls.map(([url]) => url)).toEqual([
      'https://chat.openai.com/backend-api/accounts/check/v4-2023-04-27',
      'https://chat.openai.com/backend-api/sentinel/chat-requirements',
      'https://chat.openai.com/backend-api/wham/usage',
    ]);
  } finally {
    vi.unstubAllGlobals();
  }
});

it('returns null after a network failure, malformed JSON and an invalid quota', async () => {
  const fetcher = vi.fn()
    .mockRejectedValueOnce(new TypeError('offline'))
    .mockResolvedValueOnce(new Response('not JSON'))
    .mockResolvedValueOnce(Response.json({ message_limit: { cap: 0, remaining: 1 } }));
  vi.stubGlobal('fetch', fetcher);
  try {
    await expect(fetchChatGPTQuota()).resolves.toBeNull();
    expect(fetcher).toHaveBeenCalledTimes(3);
  } finally {
    vi.unstubAllGlobals();
  }
});

it('caps bytes when the final chunk crosses the boundary', async () => {
  const bytes: number[] = [];
  for await (const chunk of boundedChunks(new Response(new Uint8Array([1, 2, 3])), 2)) bytes.push(...chunk);
  expect(bytes).toEqual([1, 2]);
});

it('uses the preferred Claude organization and redacts the schema', async () => {
  const fetcher = vi.fn().mockResolvedValueOnce(Response.json([{ uuid: 'a' }, { uuid: 'b' }]))
    .mockResolvedValueOnce(Response.json({ five_hour: { utilization: 42 }, extra: 'private value' }));
  vi.stubGlobal('fetch', fetcher);
  try {
    const result = await fetchClaudeUsage(['b']);
    if (!result.ok) throw new Error('unexpected fetch failure');
    expect(result.orgId).toBe('b');
    expect(result.readings[0].pct).toBe(42);
    expect(JSON.stringify(result.schemaReport)).not.toContain('private value');
  } finally {
    vi.unstubAllGlobals();
  }
});

it('uses configured limits unless the provider reports numeric usage', () => {
  const state = { accounts: {}, activeAccountKey: 'default', schemaVersion: 3 };
  const local = usageFor(state, 'chatgpt', { messages: 12, windowHours: 1 });
  const warning = { detected: true, message: 'Limit', confidence: 'observed' as const };
  expect(quotaView(local, warning).source).toBe('local');
  expect(quotaView(local, { ...warning, percentage: 85 })).toMatchObject({ pct: 85, source: 'banner' });
});

for (const provider of ['openai', 'groq'] as const) {
  it('routes ' + provider + ' completions with the saved model', async () => {
    const settings = normalizeSettings({ llmProvider: provider, model: 'custom', openaiKey: 'a', groqKey: 'b' });
    const fetcher = vi.fn().mockResolvedValue(Response.json({ choices: [{ message: { content: ' ok ' } }] }));
    vi.stubGlobal('fetch', fetcher);
    try {
      const result = await completeWithSettings(settings, 'system', 'user', 80);
      expect(result.text).toBe('ok');
      const [url, options] = fetcher.mock.calls[0];
      expect(new URL(url).hostname).toBe('api.' + provider + '.com');
      expect(JSON.parse(options.body)).toMatchObject({ model: 'custom', max_tokens: 80 });
    } finally {
      vi.unstubAllGlobals();
    }
  });
}

it('distinguishes unknown quota from zero and respects custom thresholds', () => {
  expect(badge(undefined, 0.8)).toEqual({ text: '?', color: '#6b7280' });
  const unknown = parseChatGPTLimitResponse({ message_limit: { remaining: 5 } });
  expect(unknown?.percentage).toBeNull();
  expect(quotaWarning(unknown, 0.5)).toBe(false);
  const warning = { detected: true, message: 'Usage', percentage: 70 };
  expect(quotaWarning(warning, 0.65)).toBe(true);
  expect(quotaWarning(warning, 0.9)).toBe(false);
});

it('strips only the active site suffix from hyphenated titles', () => {
  expect(conversationTitle('A-B - design review - Claude', 'claude')).toBe('A-B - design review');
  expect(conversationTitle('A-B | Gemini', 'claude')).toBe('A-B | Gemini');
});
