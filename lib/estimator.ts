// Anchored usage estimator with calibration loop and confidence labeling.
// As specified: exact data where it exists (Claude API / stream),
// anchored banner readings when limits hit, and calibrated token/message projection in between.

import type { ProviderId } from './types';

export type Confidence = 'exact' | 'observed' | 'estimated';

export interface LimitWindow {
  id: string; // '5h' | '7d' | 'session' | 'model'
  provider: ProviderId;
  usedPct: number; // 0 - 100
  lo?: number; // lower confidence bound
  hi?: number; // upper confidence bound
  remaining?: number; // for count-based alerts (e.g. 5 messages left)
  resetsAt?: number; // epoch ms
  resetsInText?: string;
  source: 'api' | 'stream' | 'dom' | 'banner' | 'estimate';
  confidence: Confidence;
  observedAt: number;
}

export interface CalibrationState {
  pctPerUnit: number; // learned % per turn
  n: number; // sample count
  limitUnits: number; // learned total capacity in units
}

const DEFAULT_CALIB: Record<ProviderId, CalibrationState> = {
  chatgpt: { pctPerUnit: 1.25, n: 1, limitUnits: 80 },
  claude: { pctPerUnit: 2.22, n: 1, limitUnits: 45 },
  gemini: { pctPerUnit: 1.5, n: 1, limitUnits: 65 },
  perplexity: { pctPerUnit: 2.0, n: 1, limitUnits: 50 },
  grok: { pctPerUnit: 1.5, n: 1, limitUnits: 60 },
  deepseek: { pctPerUnit: 2.0, n: 1, limitUnits: 50 },
  copilot: { pctPerUnit: 3.3, n: 1, limitUnits: 30 },
};

export function estimateUsage(
  provider: ProviderId,
  trackedTurnsInWindow: number,
  lastExactOrObserved?: LimitWindow | null,
  calib: CalibrationState = DEFAULT_CALIB[provider]
): LimitWindow {
  const now = Date.now();

  // 1. If we have a fresh exact or observed reading (< 2 min old), use it
  if (lastExactOrObserved && now - lastExactOrObserved.observedAt < 120_000) {
    if (lastExactOrObserved.confidence === 'exact' || lastExactOrObserved.confidence === 'observed') {
      return lastExactOrObserved;
    }
  }

  // 2. Anchored Projection
  const basePct = lastExactOrObserved?.usedPct ?? 0;
  const unitsSince = lastExactOrObserved
    ? Math.max(0, trackedTurnsInWindow)
    : trackedTurnsInWindow;

  const est = Math.min(100, Math.max(0, basePct + unitsSince * calib.pctPerUnit));
  const ageMin = lastExactOrObserved ? (now - lastExactOrObserved.observedAt) / 60000 : 30;
  const band = Math.max(4, est * 0.15 + ageMin * 0.05);

  const lo = Math.max(0, Math.round(est - band));
  const hi = Math.min(100, Math.round(est + band));

  return {
    id: 'session',
    provider,
    usedPct: Math.round(est),
    lo,
    hi,
    source: 'estimate',
    confidence: 'estimated',
    observedAt: now,
    resetsAt: lastExactOrObserved?.resetsAt,
    resetsInText: lastExactOrObserved?.resetsInText,
  };
}

export function calibrateOnHit(
  currentCalib: CalibrationState,
  trackedTurnsInWindow: number
): CalibrationState {
  if (trackedTurnsInWindow <= 5) return currentCalib;
  const limitUnits = trackedTurnsInWindow;
  const pctPerUnit = 100 / limitUnits;
  return {
    limitUnits,
    pctPerUnit: currentCalib.n < 3
      ? (currentCalib.pctPerUnit * currentCalib.n + pctPerUnit) / (currentCalib.n + 1)
      : currentCalib.pctPerUnit * 0.7 + pctPerUnit * 0.3,
    n: currentCalib.n + 1,
  };
}
