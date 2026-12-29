import { describe, it, expect } from 'vitest';
import {
  canonicalLimitId,
  computeBucketView,
  describeFrameShape,
  extractStreamUsageFromFrame,
  ingestReadings,
  parseResetFlexible,
  parseUsage,
  recordTurnEvent,
  finishTurn,
  resolveAccountKey,
} from '@/lib/usage-engine';
import { classifyClaudeUsageLabel, pctFromUsageText } from '@/lib/scrapers';
import type { BucketReading, TurnEvent, UsageEngineStorage } from '@/lib/usage-types';

const HOUR = 3_600_000;
const empty = (active = 'org-1'): UsageEngineStorage => ({ schemaVersion: 3, accounts: {}, activeAccountKey: active });

const reading = (over: Partial<BucketReading> = {}): BucketReading => ({
  accountKey: 'org-1',
  bucketId: 'five_hour',
  kind: 'session',
  pct: 40,
  rawPct: 40,
  resetsAt: 10 * HOUR,
  source: 'provider_api',
  fetchedAt: 1_000,
  ...over,
});

const turn = (id: string, t: number, accountKey = 'org-1'): TurnEvent => ({
  id, accountKey, t, ctxTok: 1000, outTok: 0, tools: [], attachments: 0, aborted: false, settled: true,
});

describe('Usage accuracy fixes', () => {
  it('maps limits[] items to canonical bucket ids so different limits never collide', () => {
    const parsed = parseUsage(
      {
        limits: [
          { kind: 'session', percent: 31, resets_at: '2026-12-01T05:00:00Z' },
          { kind: 'weekly_all', percent: 12, resets_at: '2026-12-05T00:00:00Z' },
          { kind: 'weekly_scoped', scope: 'sonnet', percent: 7, resets_at: '2026-12-05T00:00:00Z' },
          { kind: 'weekly_scoped', scope: 'opus', percent: 55, resets_at: '2026-12-05T00:00:00Z' },
        ],
      },
      'org-1',
      1000,
    );
    const byId = Object.fromEntries(parsed.buckets.map((b) => [b.bucketId, b.pct]));
    expect(byId['five_hour']).toBe(31);
    expect(byId['seven_day']).toBe(12);
    expect(byId['seven_day_sonnet']).toBe(7);
    expect(byId['seven_day_opus']).toBe(55);
    expect(parsed.buckets.length).toBe(4);
  });

  it('keeps two weekly limits even when one has no scope field (label only)', () => {
    const parsed = parseUsage(
      {
        limits: [
          { kind: 'weekly_all', percent: 20 },
          { kind: 'weekly', label: 'Weekly (Sonnet only)', percent: 9 },
        ],
      },
      'org-1',
      1000,
    );
    expect(parsed.buckets.length).toBe(2);
    expect(parsed.buckets[0].pct).toBe(20);
    expect(parsed.buckets[1].pct).toBe(9);
  });

  it('does not duplicate a limit reported by both limits[] and the legacy flat keys', () => {
    const parsed = parseUsage(
      {
        limits: [{ kind: 'session', percent: 44, resets_at: '2026-12-01T05:00:00Z' }],
        five_hour: { utilization: 99, resets_at: '2026-12-01T05:00:00Z' },
        seven_day: { utilization: 10, resets_at: '2026-12-05T00:00:00Z' },
      },
      'org-1',
      1000,
    );
    const sessions = parsed.buckets.filter((b) => b.kind === 'session');
    expect(sessions.length).toBe(1);
    expect(sessions[0].pct).toBe(44); // limits[] wins
    expect(parsed.buckets.length).toBe(2); // plus the legacy weekly it did not report
  });

  it('aliases legacy `session` key to the canonical five_hour bucket', () => {
    const parsed = parseUsage({ session: { utilization: 15, resets_at: '2026-12-01T05:00:00Z' } }, 'org-1', 1000);
    expect(parsed.buckets[0].bucketId).toBe('five_hour');
    expect(canonicalLimitId({ kind: 'weekly_all' }, 0)).toBe('seven_day');
  });

  it('shows the provider number unchanged while turns are pending', () => {
    let state = ingestReadings(empty(), [reading({ pct: 42 })], 1_000);
    state = recordTurnEvent(state, turn('a', 2_000));
    state = recordTurnEvent(state, turn('b', 3_000));
    const view = computeBucketView(state.accounts['org-1'].buckets['five_hour'], 4_000);
    expect(view.pct).toBe(42);
    expect(view.pendingTurnsCount).toBe(2);
    expect(view.confidence).toBe('exact_fresh');
  });

  it('never applies session-window estimates to weekly or per-model buckets', () => {
    let state = ingestReadings(
      empty(),
      [
        reading({ pct: 30 }),
        reading({ bucketId: 'seven_day', kind: 'weekly_all', pct: 12, resetsAt: 100 * HOUR }),
        reading({ bucketId: 'seven_day_opus', kind: 'weekly_model', pct: 55, resetsAt: 100 * HOUR }),
      ],
      1_000,
    );
    state = recordTurnEvent(state, turn('a', 2_000));
    const buckets = state.accounts['org-1'].buckets;
    expect(buckets['seven_day'].pending.length).toBe(0);
    expect(buckets['seven_day_opus'].pending.length).toBe(0);
    expect(computeBucketView(buckets['seven_day'], 3_000).pct).toBe(12);
    expect(computeBucketView(buckets['seven_day_opus'], 3_000).pct).toBe(55);
  });

  it('keeps usage unknown until a provider reading arrives', () => {
    const state = recordTurnEvent(empty(), turn('a', 5_000));
    const view = computeBucketView(state.accounts['org-1'].buckets['five_hour'], 6_000);
    expect(view.pct).toBeNull();
    expect(view.pendingTurnsCount).toBe(1);
    expect(view.confidence).toBe('unavailable');
  });

  it('a send after the window expired clears the obsolete percentage and waits for a reading', () => {
    let state = ingestReadings(empty(), [reading({ pct: 90, resetsAt: 5_000 })], 1_000);
    state = recordTurnEvent(state, turn('late', 9_000));
    const bucket = state.accounts['org-1'].buckets['five_hour'];
    expect(bucket.anchor).toBeUndefined();
    const view = computeBucketView(bucket, 9_500);
    expect(view.pct).toBeNull();
    expect(view.pendingTurnsCount).toBe(1);
  });

  it('turns and stream/UI readings with key "default" attach to the account that has provider data', () => {
    let state = ingestReadings(empty('default'), [reading({ pct: 25 })], 1_000);
    expect(state.activeAccountKey).toBe('org-1');

    state = recordTurnEvent(state, turn('x', 2_000, 'default'));
    expect(state.accounts['default']).toBeUndefined();
    expect(state.activeAccountKey).toBe('org-1');
    expect(state.accounts['org-1'].buckets['five_hour'].pending.length).toBe(1);

    state = ingestReadings(state, [reading({ accountKey: 'default', pct: 31, fetchedAt: 3_000, source: 'stream' })], 3_000);
    expect(state.accounts['default']).toBeUndefined();
    expect(state.accounts['org-1'].buckets['five_hour'].anchor?.pct).toBe(31);
    expect(resolveAccountKey(state, 'default')).toBe('org-1');
    expect(resolveAccountKey(state, 'org-2')).toBe('org-2');
  });

  it('recording a turn never switches the displayed account', () => {
    let state = ingestReadings(empty(), [reading({ pct: 25 })], 1_000);
    state = recordTurnEvent(state, turn('y', 2_000, 'org-2'));
    expect(state.activeAccountKey).toBe('org-1');
  });

  it('detects a new window from a later reset time even when the percentage is not lower', () => {
    let state = ingestReadings(empty(), [reading({ pct: 5, resetsAt: 5 * HOUR, fetchedAt: 1_000 })], 1_000);
    state = recordTurnEvent(state, turn('old', 2_000));
    state = ingestReadings(
      state,
      [reading({ pct: 6, resetsAt: 11 * HOUR, fetchedAt: 6 * HOUR })],
      6 * HOUR,
    );
    const b = state.accounts['org-1'].buckets['five_hour'];
    expect(b.anchor?.pct).toBe(6);
    expect(b.anchor?.resetsAt).toBe(11 * HOUR);
    expect(b.pending.length).toBe(0);
    expect(b.calib.n).toBe(0);
  });

  it('calibrates only from close readings, never across long gaps that include other devices', () => {
    const base = (gapMs: number) => {
      let s = ingestReadings(empty(), [reading({ pct: 10, fetchedAt: 1_000 })], 1_000);
      s = recordTurnEvent(s, turn('t', 2_000));
      s = ingestReadings(s, [reading({ pct: 14, fetchedAt: 1_000 + gapMs })], 1_000 + gapMs);
      return s.accounts['org-1'].buckets['five_hour'].calib.n;
    };
    expect(base(5 * 60_000)).toBe(1);
    expect(base(40 * 60_000)).toBe(0);
  });
});

describe('Usage page row parsing', () => {
  it('classifies each row from its own text and lets model words win', () => {
    expect(classifyClaudeUsageLabel('Current session 12% used')!.bucketId).toBe('five_hour');
    expect(classifyClaudeUsageLabel('Weekly limits All models 30% used')!.bucketId).toBe('seven_day');
    expect(classifyClaudeUsageLabel('Weekly limits Sonnet only 4% used')!.bucketId).toBe('seven_day_sonnet');
    expect(classifyClaudeUsageLabel('Opus 70% used')!.bucketId).toBe('seven_day_opus');
    expect(classifyClaudeUsageLabel('Extra usage')).toBeNull();
  });
  it('reads used vs remaining wording correctly', () => {
    expect(pctFromUsageText('42% used')).toBe(42);
    expect(pctFromUsageText('58% remaining')).toBe(42);
    expect(pctFromUsageText('58% left')).toBe(42);
    expect(pctFromUsageText('37%')).toBe(37);
    expect(pctFromUsageText('Resets in 2 hr 10 min')).toBeNull();
    expect(pctFromUsageText('120% of plan')).toBeNull();
  });
});

describe('Reply-stream limit frames', () => {
  const NOW = 1_800_000_000_000; // fixed clock
  const secs = (ms: number) => Math.floor(ms / 1000);

  it('reads per-window utilization from message_limit.windows (fractions, epoch seconds) and ignores other windows', () => {
    const frame = {
      type: 'message_limit',
      message_limit: {
        type: 'within_limit',
        windows: {
          '5h': { status: 'within_limit', utilization: 0.37, resets_at: secs(NOW + 2 * HOUR) },
          '7d': { status: 'within_limit', utilization: 0.12, resets_at: secs(NOW + 100 * HOUR) },
          overage: { status: 'x', utilization: 0.5, resets_at: secs(NOW + HOUR) },
        },
      },
    };
    const r = extractStreamUsageFromFrame(frame, 'org-1', NOW);
    const by = Object.fromEntries(r.map((x) => [x.bucketId, x]));
    expect(r.length).toBe(2);
    expect(by['five_hour'].pct).toBe(37);
    expect(by['five_hour'].resetsAt).toBe((secs(NOW + 2 * HOUR)) * 1000);
    expect(by['seven_day'].pct).toBe(12);
    expect(by['five_hour'].source).toBe('stream');
  });

  it('accepts epoch milliseconds and ISO strings for reset times too', () => {
    const ms = extractStreamUsageFromFrame(
      { type: 'message_limit', message_limit: { windows: { '5h': { utilization: 0.5, resets_at: NOW + HOUR } } } },
      'o',
      NOW,
    );
    expect(ms[0].resetsAt).toBe(NOW + HOUR);
    const iso = extractStreamUsageFromFrame(
      { type: 'message_limit', message_limit: { windows: { '7d': { utilization: 0.5, resets_at: new Date(NOW + HOUR).toISOString() } } } },
      'o',
      NOW,
    );
    expect(iso[0].resetsAt).toBe(NOW + HOUR);
  });

  it('never guesses the scale: utilization above 1 is rejected, not read as a percent', () => {
    const r = extractStreamUsageFromFrame(
      { type: 'message_limit', message_limit: { windows: { '5h': { utilization: 42, resets_at: secs(NOW + HOUR) } } } },
      'o',
      NOW,
    );
    expect(r.length).toBe(0);
  });

  it('parseResetFlexible picks the only interpretation that falls inside the valid window', () => {
    expect(parseResetFlexible(secs(NOW + HOUR), NOW)).toBe(secs(NOW + HOUR) * 1000);
    expect(parseResetFlexible(NOW + HOUR, NOW)).toBe(NOW + HOUR);
    expect(parseResetFlexible(secs(NOW - 10 * HOUR), NOW)).toBeNull();
    expect(parseResetFlexible(null, NOW)).toBeNull();
    expect(parseResetFlexible(new Date(NOW + HOUR).toISOString(), NOW)).toBe(NOW + HOUR);
    expect(parseResetFlexible(new Date(NOW + 192 * HOUR).toISOString(), NOW)).toBe(NOW + 192 * HOUR);
    expect(parseResetFlexible(new Date(NOW - 10 * HOUR).toISOString(), NOW)).toBeNull();
    expect(parseResetFlexible(new Date(NOW + 216 * HOUR).toISOString(), NOW)).toBeNull();
  });

  it('keeps valid percentages and applies the same reset bounds to epoch ms and ISO strings', () => {
    const cases: Array<[number, boolean]> = [
      [-10, false],
      [1, true],
      [192, true],
      [216, false],
    ];
    for (const [hours, expectKept] of cases) {
      const ms = NOW + hours * HOUR;
      const expectedReset = expectKept ? ms : null;
      for (const resets_at of [ms, new Date(ms).toISOString()]) {
        const frame = {
          type: 'message_limit',
          message_limit: { windows: { '5h': { utilization: 0.5, resets_at } } },
        };
        const [r] = extractStreamUsageFromFrame(frame, 'demo', NOW);
        expect(r?.pct).toBe(50);
        expect(r?.resetsAt).toBe(expectedReset);
      }
    }
  });

  it('frame diagnostics expose structure and limit numbers but never message text', () => {
    const shape: any = describeFrameShape({
      type: 'message_limit',
      message_limit: {
        type: 'within_limit',
        text: 'my secret prompt text',
        windows: { '5h': { status: 'within_limit', utilization: 0.37, resets_at: 1800003600 } },
      },
    });
    const flat = JSON.stringify(shape);
    expect(flat).not.toContain('secret');
    expect(shape.type).toBe('message_limit');
    expect(shape.message_limit.windows['5h'].utilization).toBe(0.37);
    expect(shape.message_limit.windows['5h'].resets_at).toBe('number(10 digits)');
    expect(shape.message_limit.text).toBe('string');
  });
});

it('preserves a valid anchor and pending turns across null readings', () => {
  const state = recordTurnEvent(ingestReadings(empty(), [reading()], 1000), turn('a', 2000));
  const next = ingestReadings(state, [reading({ pct: null, rawPct: null, fetchedAt: 50000 })], 50000);
  expect(next.accounts['org-1'].buckets.five_hour).toEqual(state.accounts['org-1'].buckets.five_hour);
});

it('matches reply token counts by ID before and after provider reconciliation', () => {
  const state = recordTurnEvent(empty(), { ...turn('a', 2000), settled: false });
  const done = finishTurn(state, 'a', 37);
  expect(done.accounts['org-1'].buckets.five_hour.pending[0]).toMatchObject({ settled: true, outTok: 37 });
  expect(finishTurn(done, 'a', 500)).toBe(done);
  const synced = ingestReadings(state, [reading({ source: 'stream', fetchedAt: 5000 })], 5000);
  expect(finishTurn(synced, 'a', 37).accounts['org-1'].reconciledTurns[0].outTok).toBe(37);
});

it('ignores unfamiliar explicit windows and recognizes the weekly alias', () => {
  const parse = (window: string) => extractStreamUsageFromFrame({
    type: 'message_limit', message_limit: { window, utilization: 0.4 },
  }, 'org-1');
  expect(parse('overage')).toEqual([]);
  expect(parse('session_bonus')).toEqual([]);
  expect(parse('7d')[0].bucketId).toBe('seven_day');
});
