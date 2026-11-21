import { describe, it, expect } from 'vitest';
import { estimateUsage, calibrateOnHit, type LimitWindow, type CalibrationState } from '@/lib/estimator';

describe('Anchored Usage Estimator', () => {
  it('returns fresh exact reading directly if observed recently', () => {
    const recentExact: LimitWindow = {
      id: '5h',
      provider: 'claude',
      usedPct: 35,
      source: 'api',
      confidence: 'exact',
      observedAt: Date.now() - 30_000, // 30s ago
    };

    const result = estimateUsage('claude', 2, recentExact);
    expect(result.confidence).toBe('exact');
    expect(result.usedPct).toBe(35);
  });

  it('projects calibrated estimates when exact readings are stale or absent', () => {
    const calib: CalibrationState = { pctPerUnit: 2.5, n: 1, limitUnits: 40 };
    const result = estimateUsage('chatgpt', 10, null, calib);

    expect(result.confidence).toBe('estimated');
    expect(result.usedPct).toBe(25); // 10 * 2.5%
    expect(result.lo).toBeLessThan(25);
    expect(result.hi).toBeGreaterThan(25);
  });

  it('calibrates learning rate when a limit hit is recorded', () => {
    const initialCalib: CalibrationState = { pctPerUnit: 1.5, n: 1, limitUnits: 66 };
    // User hit the limit after 50 turns
    const updated = calibrateOnHit(initialCalib, 50);

    expect(updated.limitUnits).toBe(50);
    expect(updated.n).toBe(2);
    expect(updated.pctPerUnit).toBeCloseTo(1.75, 1);
  });
});
