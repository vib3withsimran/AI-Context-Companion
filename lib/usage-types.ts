import type { UsageEvent } from './types';

export type Source = 'provider_api' | 'provider_ui' | 'stream' | 'banner' | 'local';

export type Confidence =
  | 'exact_fresh'      // Provider API/UI snapshot < 5 minutes old
  | 'exact_stale'      // Provider API/UI snapshot >= 5 minutes old
  | 'as_of_last_reply' // Stream snapshot (updates only when user chats)
  | 'observed'         // Extracted from targeted official notification banner
  | 'estimated'        // Interpolated via local turns
  | 'unavailable';     // Provider error, schema drift, or unauthenticated

export type Phase =
  | 'not_started'    // Window has not begun
  | 'running'        // Active consumption within valid window
  | 'expired_idle'   // Window duration ended, awaiting next message
  | 'limited'        // 100% capacity reached / blocked
  | 'not_applicable' // Plan does not have this limit
  | 'unknown';       // Unrecognized or uncalibrated state

export type BucketKind = 'session' | 'weekly_all' | 'weekly_model' | 'other';

export interface BucketReading {
  accountKey: string;         // Opaque organization UUID (or 'default')
  bucketId: string;           // Unique bucket identifier (e.g. 'five_hour', 'seven_day', 'seven_day_sonnet')
  kind: BucketKind;
  label?: string;             // Display label discovered from provider
  pct: number | null;         // Clamped (0 - 100) for UI display; null if not started/applicable
  rawPct: number | null;      // Unclamped provider value
  resetsAt: number | null;    // UTC epoch milliseconds
  source: Source;
  fetchedAt: number;          // Timestamp when reading was obtained
}

export interface TurnEvent {
  id: string;                 // Stable: `${conversationId}:${turnOrdinal}`
  accountKey: string;
  t: number;                  // Timestamp of send (epoch ms)
  model?: string;             // Model identifier
  effort?: string;            // Thinking / effort parameter
  ctxTok: number;             // Conversation context size before this turn
  outTok: number;             // Response tokens
  tools: string[];            // Tools invoked during turn
  attachments: number;        // Count of file attachments
  aborted: boolean;           // True if user stopped generation mid-turn
  settled: boolean;           // True when streaming finishes
}

export interface BucketCalibration {
  perUnit: number;            // Learned % per predicted cost unit
  variance: number;           // Residual variance
  n: number;                  // Sample count
}

export interface BucketState {
  bucketId: string;
  kind: BucketKind;
  label: string;
  phase: Phase;
  windowId: string;           // Unique ID for current window instance
  anchor?: {
    pct: number;
    rawPct: number | null;
    at: number;
    resetsAt: number | null;
    source: Source;
  };
  pending: TurnEvent[];       // Unreconciled turns occurred after anchor
  calib: BucketCalibration;
  pendingDropCheck?: BucketReading; // Staged reading when anomaly detected
  lastAnomaly?: string;
}

export interface AccountUsageState {
  accountKey: string;
  buckets: Record<string, BucketState>;
  readingsHistory: BucketReading[]; // Ring buffer for calibration/audit (max 500)
  reconciledTurns: TurnEvent[];     // Ring buffer (max 500)
  lastSyncAt: number;
  lastError?: string;
  adapterDisabledReason?: string;
}

export interface UsageEngineStorage {
  events?: UsageEvent[];
  schemaVersion: number;
  accounts: Record<string, AccountUsageState>;
  activeAccountKey: string;
  backoffUntil?: number;
  backoffAttempts?: number;
}

export interface ComputedBucketView {
  bucketId: string;
  kind: BucketKind;
  label: string;
  phase: Phase;
  pct: number | null;
  remaining?: number;
  resetsInText?: string;
  lo?: number;
  hi?: number;
  resetsAt: number | null;
  source: Source;
  confidence: Confidence;     // Dynamically computed on read
  fetchedAt: number | null;
  pendingTurnsCount: number;
  /**
   * Estimated EXTRA usage since the last provider reading. Only present for the session bucket,
   * only once the cost model has been calibrated against real provider readings.
   * The main `pct` is always the provider's number, never an estimate mixed into it.
   */
  sinceUpdate?: { est: number; lo: number; hi: number };
  lastAnomaly?: string;
  limitedWithCredits?: boolean;
}
