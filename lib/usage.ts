import type { ComputedBucketView, UsageEngineStorage } from './usage-types';
import type { Limit, LimitWarning, ProviderId, UsageEvent } from './types';

type CountView = ComputedBucketView & {
  pct: number;
  used: number;
  limit: number;
  ratio: number;
};

export function usageFor({ events = [] }: UsageEngineStorage, provider: ProviderId, limit: Limit): CountView {
  const since = Date.now() - limit.windowHours * 3_600_000;
  const inWindow = events.filter((e) => e.provider === provider && e.t >= since);
  const oldest = inWindow.length ? Math.min(...inWindow.map((e) => e.t)) : null;
  const ratio = limit.messages ? inWindow.length / limit.messages : 0;
  const pct = Math.min(100, Math.round(ratio * 100));
  return {
    bucketId: provider, label: provider, kind: 'session',
    phase: pct === 100 ? 'limited' : pct ? 'running' : 'not_started',
    source: 'local', confidence: 'estimated', pct,
    fetchedAt: null, pendingTurnsCount: 0,
    used: inWindow.length,
    limit: limit.messages,
    ratio,
    resetsAt: oldest ? oldest + limit.windowHours * 3_600_000 : null,
  };
}

// A banner may be text-only. Only replace a count estimate with a numeric reading.
export function quotaView(local: CountView, warning: LimitWarning | null): ComputedBucketView {
  if (!warning?.detected || warning.percentage == null || !Number.isFinite(warning.percentage) ||
      (warning.confidence !== 'exact_fresh' && warning.confidence !== 'observed')) {
    return { ...local, resetsInText: formatReset(local.resetsAt) };
  }
  const pct = Math.max(0, Math.min(100, warning.percentage));
  return {
    bucketId: local.bucketId, label: local.label, kind: 'session',
    phase: pct === 100 ? 'limited' : pct ? 'running' : 'not_started',
    pct, resetsAt: null, resetsInText: warning.resetsIn ?? undefined,
    remaining: warning.remaining, confidence: warning.confidence,
    source: warning.confidence === 'exact_fresh' ? 'provider_api' : 'banner',
    fetchedAt: warning.fetchedAt ?? null, pendingTurnsCount: 0,
  };
}

export function formatReset(ts: number | null): string {
  if (!ts) return '';
  const mins = Math.max(0, Math.round((ts - Date.now()) / 60000));
  if (mins < 60) return `resets in ${mins}m`;
  return `resets in ${Math.floor(mins / 60)}h ${mins % 60}m`;
}

export function appendEvent(state: UsageEngineStorage, event: UsageEvent): UsageEngineStorage {
  const cutoff = event.t - 7 * 24 * 3_600_000;
  const events = (state.events ?? []).filter((e) => e.t > cutoff);
  events.push(event);
  return { ...state, events: events.slice(-5000) };
}

export function badge(view: ComputedBucketView | undefined, threshold: number) {
  if (view?.pct == null || view.confidence === 'unavailable') return { text: '?', color: '#6b7280' };
  const pct = view.pct;
  const idle = view.phase === 'expired_idle' || view.phase === 'not_started' || pct === 0;
  const color = idle ? '#10b981' : view.confidence === 'exact_stale' ? '#6b7280'
    : pct / 100 >= threshold ? '#f43f5e' : pct >= 60 ? '#f59e0b' : '#6366f1';
  return { text: `${pct}%`, color };
}

export function shouldAlert(view: ComputedBucketView, threshold: number, now: number) {
  if (view.source === 'local' && 'ratio' in view && typeof view.ratio === 'number') return view.ratio >= threshold;
  return view.pct !== null && view.pct / 100 >= threshold &&
    (view.confidence === 'exact_fresh' ||
      (view.confidence === 'as_of_last_reply' && view.fetchedAt !== null && now - view.fetchedAt <= 300_000));
}

export function quotaWarning(warning: LimitWarning | null | undefined, threshold: number) {
  return !!warning?.detected && (warning.remaining === 0 ||
    (warning.percentage != null && warning.percentage / 100 >= threshold));
}
