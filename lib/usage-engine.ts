import type {
  AccountUsageState,
  BucketCalibration,
  BucketKind,
  BucketReading,
  BucketState,
  ComputedBucketView,
  Confidence,
  Phase,
  TurnEvent,
  UsageEngineStorage,
} from './usage-types';

const FIVE_HOURS_MS = 5 * 3_600_000;
const SEVEN_DAYS_MS = 7 * 24 * 3_600_000;
const MAX_RESET_BOUND_MS = 8 * 24 * 3_600_000; // Realistic upper bound for any reset timestamp
const FRESH_TTL_MS = 5 * 60_000;
const LAG_MARGIN_MS = 30_000; // 30s server aggregation lag margin
const MAX_HISTORY = 500;
const CALIB_ALPHA = 0.3;

// Rough arbitrary priors for initial cost estimation before calibration kicks in.
// Calibration overrides perUnit dynamically from paired provider snapshots.
const PRIOR_PER_UNIT = 0.25;
const PRIOR_VARIANCE = 4.0;

export function createDefaultCalib(): BucketCalibration {
  return { perUnit: PRIOR_PER_UNIT, variance: PRIOR_VARIANCE, n: 0 };
}

export function clampPct(val: number): number {
  return Math.min(100, Math.max(0, val));
}

/**
 * Compute arbitrary cost units for a single conversation turn.
 * Factors: context size, output size, model family, effort, tools, attachments.
 * Aborted turns still count toward capacity.
 */
export function computeTurnCost(turn: TurnEvent): number {
  const wCtx = 0.0001;
  const wOut = 0.0004;
  const wThink = turn.effort && turn.effort !== 'low' ? 0.0003 : 0;

  let modelFactor = 1.0;
  const m = (turn.model || '').toLowerCase();
  if (m.includes('haiku')) modelFactor = 0.4;
  else if (m.includes('opus')) modelFactor = 2.0;

  const tokenScore = turn.ctxTok * wCtx + turn.outTok * wOut + (turn.outTok * 0.5) * wThink;
  const toolOverhead = turn.tools.length * 0.5;
  const attachOverhead = turn.attachments * 1.2;

  return Math.max(0.2, modelFactor * tokenScore + toolOverhead + attachOverhead + 0.5);
}

/**
 * Parse ISO timestamp ONLY if it carries explicit Z or timezone offset, or epoch ms.
 * Rejects ambiguous unzoned local strings.
 */
export function parseProviderTimestamp(val: string | number | null | undefined): number | null {
  if (val == null) return null;
  if (typeof val === 'number') {
    return Number.isFinite(val) && val > 0 ? val : null;
  }
  if (typeof val === 'string') {
    const trimmed = val.trim();
    // Require Z or +/-HH:MM offset
    if (!/(Z|[+-]\d{2}:?\d{2})$/i.test(trimmed)) return null;
    const ms = Date.parse(trimmed);
    return Number.isFinite(ms) ? ms : null;
  }
  return null;
}

export type UsageShape = 'limits_array' | 'legacy_flat' | 'mixed' | 'empty' | 'invalid';

export interface ParsedUsageResult {
  shape: UsageShape;
  buckets: BucketReading[];
  unknownKeys: string[];
}

/**
 * Redact a JSON payload down to ONLY key names, types, and null flags.
 * Zero values, identifiers, emails, or tokens are ever retained.
 */
export function redactSchema(val: unknown, depth = 0): unknown {
  if (val === null) return 'null';
  if (val === undefined) return 'undefined';
  if (Array.isArray(val)) {
    if (val.length === 0) return 'array(0)';
    return depth >= 3 ? `array(${val.length})` : [redactSchema(val[0], depth + 1)];
  }
  if (typeof val === 'object') {
    if (depth >= 3) return 'object';
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      out[k] = redactSchema(v, depth + 1);
    }
    return out;
  }
  return typeof val;
}

function mapKeyToKindAndLabel(key: string): { kind: BucketKind; label: string } {
  const labelMap: Record<string, { kind: BucketKind; label: string }> = {
    five_hour: { kind: 'session', label: '5-Hour Session' },
    session: { kind: 'session', label: '5-Hour Session' },
    seven_day: { kind: 'weekly_all', label: 'Weekly Limit (All Models)' },
    seven_day_sonnet: { kind: 'weekly_model', label: 'Sonnet Weekly' },
    seven_day_opus: { kind: 'weekly_model', label: 'Opus Weekly' },
    fable: { kind: 'other', label: 'Weekly Fable Limit' },
    seven_day_fable: { kind: 'other', label: 'Weekly Fable Limit' },
  };
  if (labelMap[key]) return labelMap[key];

  const lower = key.toLowerCase();
  if (lower.includes('five_hour') || lower.includes('session')) {
    return { kind: 'session', label: '5-Hour Session' };
  }
  if (lower.includes('seven_day_') || lower.includes('weekly_')) {
    const suffix = key.replace(/^seven_day_|^weekly_/i, '').replace(/_/g, ' ');
    return {
      kind: 'weekly_model',
      label: `${suffix.charAt(0).toUpperCase() + suffix.slice(1)} Weekly`,
    };
  }
  if (lower.includes('seven_day') || lower.includes('weekly')) {
    return { kind: 'weekly_all', label: 'Weekly Limit' };
  }
  return { kind: 'other', label: key.replace(/_/g, ' ') };
}

/**
 * Tolerant parser accepting both newer `limits[]` array shapes and legacy flat object keys.
 * Preserves unknown top-level key names (not values) for diagnostics.
 */
export function parseUsage(
  rawData: unknown,
  accountKey: string,
  fetchedAt: number = Date.now(),
): ParsedUsageResult {
  if (!rawData || typeof rawData !== 'object' || Array.isArray(rawData)) {
    return { shape: 'invalid', buckets: [], unknownKeys: [] };
  }

  const data = rawData as Record<string, any>;
  const buckets: BucketReading[] = [];
  const unknownKeys: string[] = [];
  let hasLimitsArray = false;
  let hasLegacyFlat = false;

  const KNOWN_NULLABLE_KEYS = new Set([
    'five_hour', 'session', 'seven_day', 'seven_day_oauth_apps', 'seven_day_opus',
    'seven_day_sonnet', 'seven_day_cowork', 'seven_day_omelette', 'fable', 'seven_day_fable',
    'extra_usage', 'spend', 'member_dashboard_available', 'usage_credits_settings_path',
    'seven_day_breakdown', 'weekly_scoped_shares', 'message_limit', 'usage_scopes', 'pace', 'indicator',
  ]);

  if (Array.isArray(data.limits) && data.limits.length > 0) {
    hasLimitsArray = true;
    for (let i = 0; i < data.limits.length; i++) {
      const it = data.limits[i];
      if (!it || typeof it !== 'object') continue;
      const rawUtil =
        typeof it.percent === 'number'
          ? it.percent
          : typeof it.utilization === 'number'
          ? it.utilization
          : null;
      const idSource = String(it.id || it.kind || it.scope || `limit_${i}`);
      const mapped = mapKeyToKindAndLabel(idSource);
      const label = typeof it.label === 'string' ? it.label : typeof it.scope === 'string' ? it.scope : mapped.label;

      buckets.push({
        accountKey,
        bucketId: idSource,
        kind: mapped.kind,
        label,
        pct: rawUtil !== null ? clampPct(Math.round(rawUtil)) : null,
        rawPct: rawUtil,
        resetsAt: parseProviderTimestamp(it.resets_at ?? it.resetsAt),
        source: 'provider_api',
        fetchedAt,
      });
    }
  }

  for (const [key, val] of Object.entries(data)) {
    if (key === 'limits') continue;
    if (val && typeof val === 'object' && !Array.isArray(val) && ('utilization' in val || 'resets_at' in val || 'percent' in val)) {
      hasLegacyFlat = true;
      const rawUtil =
        typeof val.utilization === 'number'
          ? val.utilization
          : typeof val.percent === 'number'
          ? val.percent
          : null;
      const mapped = mapKeyToKindAndLabel(key);
      if (!buckets.some((b) => b.bucketId === key)) {
        buckets.push({
          accountKey,
          bucketId: key,
          kind: mapped.kind,
          label: mapped.label,
          pct: rawUtil !== null ? clampPct(Math.round(rawUtil)) : null,
          rawPct: rawUtil,
          resetsAt: parseProviderTimestamp(val.resets_at),
          source: 'provider_api',
          fetchedAt,
        });
      }
    } else if (!KNOWN_NULLABLE_KEYS.has(key)) {
      unknownKeys.push(key);
    }
  }

  const shape: UsageShape =
    hasLimitsArray && hasLegacyFlat
      ? 'mixed'
      : hasLimitsArray
      ? 'limits_array'
      : hasLegacyFlat
      ? 'legacy_flat'
      : 'empty';

  return { shape, buckets, unknownKeys };
}

/**
 * Dynamically discover Claude quota buckets by response shape.
 * Never hardcodes plan names or bucket limits.
 */
export function discoverClaudeBuckets(
  rawData: unknown,
  accountKey: string,
  fetchedAt: number = Date.now(),
): BucketReading[] {
  return parseUsage(rawData, accountKey, fetchedAt).buckets;
}

const ALLOWED_STREAM_EVENT_TYPES = new Set([
  'message_limit',
]);

/**
 * Extract ONLY whitelisted numeric utilization & reset fields from allow-listed Claude SSE frames.
 * Scale is determined strictly by source/field (never guessed by magnitude):
 * - SSE `message_limit.utilization` is 0..1 fraction -> * 100
 * - `percent` and API `parseUsage` fields are 0..100 -> clamped as-is
 * Validates pct in [0, 100] and resetsAt within [now - 60s, now + 8d].
 */
export function extractStreamUsageFromFrame(
  frame: unknown,
  accountKey: string,
  now: number = Date.now(),
): BucketReading[] {
  if (!frame || typeof frame !== 'object' || Array.isArray(frame)) return [];
  const obj = frame as Record<string, any>;

  // Pure allow-list: if `type` is present, it must be an explicitly allowed limit event type
  if (typeof obj.type === 'string' && !ALLOWED_STREAM_EVENT_TYPES.has(obj.type)) {
    return [];
  }

  const hasAllowedTopKey =
    obj.type === 'message_limit' ||
    'message_limit' in obj ||
    'five_hour' in obj ||
    'seven_day' in obj ||
    Array.isArray(obj.limits);
  if (!hasAllowedTopKey) return [];

  const isValidReset = (ts: number | null) =>
    ts === null || (ts > now - 60_000 && ts <= now + MAX_RESET_BOUND_MS);

  const readings: BucketReading[] = [];

  // 1. Direct usage/limits shape inside dedicated limit frames (0..100 scale via parseUsage)
  if ('five_hour' in obj || 'seven_day' in obj || Array.isArray(obj.limits)) {
    const parsed = parseUsage(obj, accountKey, now);
    for (const b of parsed.buckets) {
      if (b.pct !== null && Number.isFinite(b.pct) && isValidReset(b.resetsAt)) {
        readings.push({ ...b, source: 'stream' });
      }
    }
  }

  // 2. Claude SSE `message_limit` event shape
  const ml = obj.type === 'message_limit' ? (obj.message_limit ?? obj) : obj.message_limit;
  if (ml && typeof ml === 'object' && !Array.isArray(ml)) {
    let rawUtil: number | null = null;
    let pct: number | null = null;
    if (typeof ml.utilization === 'number' && Number.isFinite(ml.utilization)) {
      rawUtil = ml.utilization;
      pct = clampPct(Math.round(ml.utilization * 100));
    } else if (typeof ml.percent === 'number' && Number.isFinite(ml.percent)) {
      rawUtil = ml.percent;
      pct = clampPct(Math.round(ml.percent));
    }
    const resetsAt = parseProviderTimestamp(ml.resetsAt ?? ml.resets_at ?? ml.reset_at);

    if (pct === null) {
      if (ml.type === 'reached_limit' || ml.remaining === 0) {
        pct = 100;
      } else if (typeof ml.remaining === 'number' && typeof ml.cap === 'number' && ml.cap > 0) {
        pct = clampPct(Math.round(((ml.cap - ml.remaining) / ml.cap) * 100));
      } else if (typeof ml.remaining === 'number' && typeof ml.limit === 'number' && ml.limit > 0) {
        pct = clampPct(Math.round(((ml.limit - ml.remaining) / ml.limit) * 100));
      }
    }

    if (pct !== null && isValidReset(resetsAt)) {
      const bucketId = typeof ml.window === 'string' && ml.window.includes('week') ? 'seven_day' : 'five_hour';
      const kind: BucketKind = bucketId === 'seven_day' ? 'weekly_all' : 'session';
      const label = kind === 'weekly_all' ? 'Weekly Limit' : '5-Hour Session';
      if (!readings.some((r) => r.bucketId === bucketId)) {
        readings.push({
          accountKey,
          bucketId,
          kind,
          label,
          pct,
          rawPct: rawUtil ?? pct,
          resetsAt,
          source: 'stream',
          fetchedAt: now,
        });
      }
    }
  }

  return readings;
}

export function getOrCreateAccount(
  state: UsageEngineStorage,
  accountKey: string,
): AccountUsageState {
  const existing = state.accounts[accountKey];
  if (existing) return existing;
  return {
    accountKey,
    buckets: {},
    readingsHistory: [],
    reconciledTurns: [],
    lastSyncAt: 0,
  };
}

function makeWindowId(bucketId: string, resetsAt: number | null, ts: number): string {
  return `${bucketId}:${resetsAt ?? Math.floor(ts / FIVE_HOURS_MS)}`;
}

/**
 * Ingest new authoritative or observed BucketReadings into the engine state.
 * Performs drop classification, reconciliation with lag margin, and EWA calibration.
 */
export function ingestReadings(
  state: UsageEngineStorage,
  readings: BucketReading[],
  now: number = Date.now(),
): UsageEngineStorage {
  if (!readings.length) return state;

  const accountKey = readings[0].accountKey;
  const prevAcc = getOrCreateAccount(state, accountKey);
  const nextBuckets: Record<string, BucketState> = { ...prevAcc.buckets };
  let nextReconciled = [...prevAcc.reconciledTurns];
  const nextHistory = [...prevAcc.readingsHistory, ...readings].slice(-MAX_HISTORY);

  for (const reading of readings) {
    if (reading.accountKey !== accountKey) continue;

    const prev = nextBuckets[reading.bucketId];
    const baseLabel = reading.label || prev?.label || reading.bucketId;

    // Case 1: Null utilization -> distinct phase (not_started or not_applicable), never 0%
    if (reading.pct === null) {
      nextBuckets[reading.bucketId] = {
        bucketId: reading.bucketId,
        kind: reading.kind,
        label: baseLabel,
        phase: prev?.phase === 'not_applicable' ? 'not_applicable' : 'not_started',
        windowId: makeWindowId(reading.bucketId, reading.resetsAt, reading.fetchedAt),
        anchor: undefined,
        pending: prev?.pending.filter((t) => t.t > reading.fetchedAt - LAG_MARGIN_MS) ?? [],
        calib: prev?.calib ?? createDefaultCalib(),
      };
      continue;
    }

    // Ignore stale/out-of-order snapshot if older than current anchor
    if (prev?.anchor && reading.fetchedAt < prev.anchor.at) {
      continue;
    }

    const newPhase: Phase = reading.pct >= 100 ? 'limited' : 'running';
    const newWindowId = makeWindowId(reading.bucketId, reading.resetsAt, reading.fetchedAt);

    // Check for drops when an anchor already exists
    if (prev?.anchor && reading.pct < prev.anchor.pct) {
      const normalReset =
        (prev.anchor.resetsAt !== null && reading.fetchedAt >= prev.anchor.resetsAt) ||
        (prev.anchor.resetsAt !== null && reading.resetsAt !== null && Math.abs(reading.resetsAt - prev.anchor.resetsAt) > 60_000);

      if (normalReset) {
        // Normal window reset: archive old turns, start clean window
        nextBuckets[reading.bucketId] = {
          bucketId: reading.bucketId,
          kind: reading.kind,
          label: baseLabel,
          phase: newPhase,
          windowId: newWindowId,
          anchor: {
            pct: reading.pct,
            rawPct: reading.rawPct,
            at: reading.fetchedAt,
            resetsAt: reading.resetsAt,
            source: reading.source,
          },
          pending: prev.pending.filter((t) => t.t > reading.fetchedAt - LAG_MARGIN_MS),
          calib: prev.calib,
        };
        continue;
      }

      // Drop before resetsAt -> classify manual reset vs stale/anomaly
      // Stream decreases inside the same window (without a reset time change) are rejected unless API confirms
      if (reading.source === 'stream') {
        continue;
      }
      const isSecondCheck = prev.pendingDropCheck && Math.abs(prev.pendingDropCheck.pct! - reading.pct) <= 5;
      if (!isSecondCheck && reading.source !== 'provider_ui') {
        // Stage drop check; do not discard anchor on one anomalous reading
        nextBuckets[reading.bucketId] = {
          ...prev,
          pendingDropCheck: reading,
        };
        continue;
      }

      // Accepted drop (either manual reset, UI confirmation, or confirmed re-read)
      const isManualReset = reading.pct <= 5;
      nextBuckets[reading.bucketId] = {
        bucketId: reading.bucketId,
        kind: reading.kind,
        label: baseLabel,
        phase: newPhase,
        windowId: newWindowId,
        anchor: {
          pct: reading.pct,
          rawPct: reading.rawPct,
          at: reading.fetchedAt,
          resetsAt: reading.resetsAt,
          source: reading.source,
        },
        pending: prev.pending.filter((t) => t.t > reading.fetchedAt - LAG_MARGIN_MS),
        calib: isManualReset
          ? prev.calib
          : { ...prev.calib, variance: Math.min(25, prev.calib.variance * 1.5) },
        lastAnomaly: isManualReset ? 'Manual limit reset detected' : 'Unexplained utilization drop accepted',
      };
      continue;
    }

    // Standard forward progression or first anchor in window
    const pendingBefore = prev?.pending ?? [];
    // Stream readings reflect the reply that just finished, so turns sent up to fetchedAt are already accounted for
    const cutoff = reading.source === 'stream' ? reading.fetchedAt : reading.fetchedAt - LAG_MARGIN_MS;
    const consumed = pendingBefore.filter((t) => t.t <= cutoff);
    const stillPending = pendingBefore.filter((t) => t.t > cutoff);

    // Calibrate EWA if we have a previous anchor in the SAME window and delta > 0
    let nextCalib = prev?.calib ?? createDefaultCalib();
    if (prev?.anchor && prev.windowId === newWindowId && reading.pct > prev.anchor.pct && consumed.length > 0) {
      const deltaPct = reading.pct - prev.anchor.pct;
      const sumUnits = consumed.reduce((acc, t) => acc + computeTurnCost(t), 0);
      if (sumUnits > 0.1) {
        const observedPerUnit = deltaPct / sumUnits;
        const predictedDelta = sumUnits * nextCalib.perUnit;
        const err = deltaPct - predictedDelta;

        nextCalib = {
          perUnit: nextCalib.n === 0
            ? observedPerUnit
            : (1 - CALIB_ALPHA) * nextCalib.perUnit + CALIB_ALPHA * observedPerUnit,
          variance: nextCalib.n === 0
            ? Math.max(1, err * err)
            : (1 - CALIB_ALPHA) * nextCalib.variance + CALIB_ALPHA * (err * err),
          n: nextCalib.n + 1,
        };
      }
    }

    if (consumed.length > 0) {
      const existingIds = new Set(nextReconciled.map((t) => t.id));
      const uniqueConsumed = consumed.filter((t) => !existingIds.has(t.id));
      nextReconciled = [...nextReconciled, ...uniqueConsumed].slice(-MAX_HISTORY);
    }

    nextBuckets[reading.bucketId] = {
      bucketId: reading.bucketId,
      kind: reading.kind,
      label: baseLabel,
      phase: newPhase,
      windowId: newWindowId,
      anchor: {
        pct: reading.pct,
        rawPct: reading.rawPct,
        at: reading.fetchedAt,
        resetsAt: reading.resetsAt ?? prev?.anchor?.resetsAt ?? null,
        source: reading.source,
      },
      pending: stillPending,
      calib: nextCalib,
    };
  }

  return {
    ...state,
    activeAccountKey: accountKey,
    accounts: {
      ...state.accounts,
      [accountKey]: {
        ...prevAcc,
        buckets: nextBuckets,
        readingsHistory: nextHistory,
        reconciledTurns: nextReconciled,
        lastSyncAt: now,
        lastError: undefined,
      },
    },
  };
}

/**
 * Record a local TurnEvent with strict deduplication by turn.id.
 * Starts a provisional 5-hour block if session bucket is not_started or expired_idle.
 */
export function recordTurnEvent(
  state: UsageEngineStorage,
  turn: TurnEvent,
): UsageEngineStorage {
  const accountKey = turn.accountKey || state.activeAccountKey || 'default';
  const prevAcc = getOrCreateAccount(state, accountKey);

  // Deduplicate against reconciled history
  if (prevAcc.reconciledTurns.some((t) => t.id === turn.id)) {
    return state;
  }

  const nextBuckets: Record<string, BucketState> = { ...prevAcc.buckets };

  // Ensure a session bucket exists
  if (!Object.values(nextBuckets).some((b) => b.kind === 'session')) {
    nextBuckets['five_hour'] = {
      bucketId: 'five_hour',
      kind: 'session',
      label: '5-Hour Session',
      phase: 'running',
      windowId: makeWindowId('five_hour', turn.t + FIVE_HOURS_MS, turn.t),
      pending: [],
      calib: createDefaultCalib(),
    };
  }

  for (const [id, bucket] of Object.entries(nextBuckets)) {
    // Deduplicate in pending list
    if (bucket.pending.some((t) => t.id === turn.id)) {
      continue;
    }

    let updatedBucket = { ...bucket };

    // If session bucket was not_started or expired_idle, a new send starts a provisional window
    if (bucket.kind === 'session') {
      const isExpired = bucket.anchor?.resetsAt !== null &&
        bucket.anchor?.resetsAt !== undefined &&
        turn.t >= bucket.anchor.resetsAt;

      if (bucket.phase === 'not_started' || bucket.phase === 'expired_idle' || isExpired) {
        const provisionalReset = turn.t + FIVE_HOURS_MS;
        updatedBucket = {
          ...updatedBucket,
          phase: 'running',
          windowId: makeWindowId(id, provisionalReset, turn.t),
          anchor: {
            pct: 0,
            rawPct: 0,
            at: turn.t,
            resetsAt: provisionalReset,
            source: 'local',
          },
          pending: [],
        };
      }
    }

    updatedBucket.pending = [...updatedBucket.pending, turn];
    nextBuckets[id] = updatedBucket;
  }

  return {
    ...state,
    activeAccountKey: accountKey,
    accounts: {
      ...state.accounts,
      [accountKey]: {
        ...prevAcc,
        buckets: nextBuckets,
      },
    },
  };
}

/**
 * Dynamically compute UI-ready bucket view (phase, freshness confidence, uncertainty band).
 * Does not mutate stored state.
 */
export function computeBucketView(
  bucket: BucketState,
  now: number = Date.now(),
): ComputedBucketView {
  // Check if window is expired
  if (bucket.anchor?.resetsAt && now >= bucket.anchor.resetsAt) {
    // If no turns occurred after resetsAt, window is expired_idle
    const turnsAfterReset = bucket.pending.filter((t) => t.t >= bucket.anchor!.resetsAt!);
    if (turnsAfterReset.length === 0) {
      return {
        bucketId: bucket.bucketId,
        kind: bucket.kind,
        label: bucket.label,
        phase: 'expired_idle',
        pct: null, // Never show old expired percentage as current limit
        resetsAt: bucket.anchor.resetsAt,
        source: bucket.anchor.source,
        confidence: now - bucket.anchor.at < FRESH_TTL_MS ? 'exact_fresh' : 'exact_stale',
        fetchedAt: bucket.anchor.at,
        pendingTurnsCount: 0,
        lastAnomaly: bucket.lastAnomaly,
      };
    }
  }

  // Handle not_started or not_applicable without pending turns
  if ((bucket.phase === 'not_started' || bucket.phase === 'not_applicable') && bucket.pending.length === 0) {
    return {
      bucketId: bucket.bucketId,
      kind: bucket.kind,
      label: bucket.label,
      phase: bucket.phase,
      pct: null,
      resetsAt: bucket.anchor?.resetsAt ?? null,
      source: bucket.anchor?.source ?? 'local',
      confidence: bucket.anchor ? (now - bucket.anchor.at < FRESH_TTL_MS ? 'exact_fresh' : 'exact_stale') : 'unavailable',
      fetchedAt: bucket.anchor?.at ?? null,
      pendingTurnsCount: 0,
    };
  }

  const basePct = bucket.anchor?.pct ?? 0;
  const pendingCount = bucket.pending.length;

  // Exact / stream snapshot with zero pending turns
  if (bucket.anchor && bucket.anchor.source !== 'local' && pendingCount === 0) {
    const ageMs = now - bucket.anchor.at;
    const confidence: Confidence =
      bucket.anchor.source === 'banner'
        ? 'observed'
        : bucket.anchor.source === 'stream'
        ? 'as_of_last_reply'
        : ageMs < FRESH_TTL_MS
        ? 'exact_fresh'
        : 'exact_stale';

    return {
      bucketId: bucket.bucketId,
      kind: bucket.kind,
      label: bucket.label,
      phase: bucket.anchor.pct >= 100 ? 'limited' : 'running',
      pct: bucket.anchor.pct,
      resetsAt: bucket.anchor.resetsAt,
      source: bucket.anchor.source,
      confidence,
      fetchedAt: bucket.anchor.at,
      pendingTurnsCount: 0,
      lastAnomaly: bucket.lastAnomaly,
    };
  }

  // Interpolated estimate (pending turns > 0 or local provisional window)
  const predictedUnits = bucket.pending.reduce((sum, t) => sum + computeTurnCost(t), 0);
  const predictedDelta = predictedUnits * bucket.calib.perUnit;
  const est = clampPct(basePct + predictedDelta);

  const ageMs = bucket.anchor ? Math.max(0, now - bucket.anchor.at) : 30 * 60_000;
  // Uncertainty widens with BOTH pending turns and time elapsed since last snapshot
  const stdDev = Math.sqrt(Math.max(1, bucket.calib.variance));
  const halfWidth = Math.max(3, stdDev + pendingCount * 1.5 + (ageMs / 600_000) * 1.2);

  const lo = Math.max(0, Math.round(est - halfWidth));
  const hi = Math.min(100, Math.round(est + halfWidth));

  return {
    bucketId: bucket.bucketId,
    kind: bucket.kind,
    label: bucket.label,
    phase: est >= 100 ? 'limited' : 'running',
    pct: Math.round(est),
    lo,
    hi,
    resetsAt: bucket.anchor?.resetsAt ?? null,
    source: pendingCount > 0 || !bucket.anchor ? 'local' : bucket.anchor.source,
    confidence: 'estimated',
    fetchedAt: bucket.anchor?.at ?? null,
    pendingTurnsCount: pendingCount,
    lastAnomaly: bucket.lastAnomaly,
  };
}
