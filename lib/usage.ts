import type { Limit, ProviderId, UsageEvent } from './types';

export interface UsageStat { used: number; limit: number; ratio: number; resetsAt: number | null }

export function usageFor(events: UsageEvent[], provider: ProviderId, limit: Limit): UsageStat {
  const since = Date.now() - limit.windowHours * 3_600_000;
  const inWindow = events.filter((e) => e.provider === provider && e.t >= since);
  const oldest = inWindow.length ? Math.min(...inWindow.map((e) => e.t)) : null;
  return {
    used: inWindow.length,
    limit: limit.messages,
    ratio: limit.messages ? inWindow.length / limit.messages : 0,
    resetsAt: oldest ? oldest + limit.windowHours * 3_600_000 : null,
  };
}

export function formatReset(ts: number | null): string {
  if (!ts) return '';
  const mins = Math.max(0, Math.round((ts - Date.now()) / 60000));
  if (mins < 60) return `resets in ${mins}m`;
  return `resets in ${Math.floor(mins / 60)}h ${mins % 60}m`;
}
