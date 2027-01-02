import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const { insert, from, createClient } = vi.hoisted(() => {
  const insert = vi.fn();
  const from = vi.fn(() => ({ insert }));
  return { insert, from, createClient: vi.fn(() => ({ from })) };
});

vi.mock('@supabase/supabase-js', () => ({ createClient }));
vi.mock('@/lib/rate-limit', () => ({
  getClientIp: () => '127.0.0.1',
  checkRateLimit: () => ({ allowed: true }),
}));

// Resolve through Vitest after registering both mocks. Keep the landing
// app outside the extension compiler's static module graph.
const route = '../landing/app/api/uninstall-feedback/route';
const { POST } = await import(/* @vite-ignore */ route);

function submit(body: Record<string, unknown>) {
  return POST(new Request('https://example.test/api/uninstall-feedback', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }));
}

describe('uninstall feedback', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn(() => { throw new Error('Unexpected network call'); }));
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://example.test');
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'test-only');
    insert.mockResolvedValue({ error: null });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it('rejects malformed JSON without creating a database client', async () => {
    const response = await POST(new Request('https://example.test/api/uninstall-feedback', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{',
    }));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ ok: false, error: 'Invalid request.' });
    expect(createClient).not.toHaveBeenCalled();
    expect(insert).not.toHaveBeenCalled();
  });

  it('returns a generic server error when insertion rejects', async () => {
    insert.mockRejectedValueOnce(new Error('synthetic storage failure'));
    const response = await submit({ reason: 'Slow' });
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ ok: false, error: 'Could not save feedback.' });
    expect(insert).toHaveBeenCalledExactlyOnceWith({ reason: 'Slow', details: null, version: null });
  });

  it('returns the same generic server error when insertion returns an error', async () => {
    insert.mockResolvedValueOnce({ error: { message: 'synthetic storage failure' } });
    const response = await submit({ reason: 'Slow' });
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ ok: false, error: 'Could not save feedback.' });
    expect(insert).toHaveBeenCalledTimes(1);
  });

  it('returns a generic server error when database setup throws', async () => {
    createClient.mockImplementationOnce(() => { throw new Error('synthetic setup failure'); });
    const response = await submit({ reason: 'Slow' });
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ ok: false, error: 'Could not save feedback.' });
    expect(insert).not.toHaveBeenCalled();
  });

  it.each([{}, { reason: 42 }, { reason: '   ' }])('rejects %j before insertion', async (body) => {
    const response = await submit(body);
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ ok: false, error: 'Please select a reason.' });
    expect(createClient).not.toHaveBeenCalled();
    expect(insert).not.toHaveBeenCalled();
  });

  it.each([
    [{ reason: ' Slow ' }, { reason: 'Slow', details: null, version: null }],
    [{ reason: ' Slow ', details: '  ', version: ' 1.2 ' },
      { reason: 'Slow', details: null, version: '1.2' }],
  ])('normalizes %j before saving', async (body, expected) => {
    const response = await submit(body);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
    expect(from).toHaveBeenCalledWith('uninstall_feedback');
    expect(insert).toHaveBeenCalledExactlyOnceWith(expected);
  });

  it.each([0, 1])('trims before applying field limits (%i extra characters)', async (extra) => {
    const row = { reason: 'r'.repeat(200), details: 'd'.repeat(5000), version: 'v'.repeat(40) };
    const padded = (value: string) => ' ' + value + 'x'.repeat(extra) + ' ';
    const response = await submit({
      reason: padded(row.reason), details: padded(row.details), version: padded(row.version),
    });
    expect(response.status).toBe(200);
    expect(insert).toHaveBeenCalledExactlyOnceWith(row);
  });
});
