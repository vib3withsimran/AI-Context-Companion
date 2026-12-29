export const SESSION_LABEL = '5-Hour Session';
export const WEEKLY_SHORT_LABEL = 'Weekly Limit';
export const WEEKLY_LABEL = `${WEEKLY_SHORT_LABEL} (All Models)`;
export const MAX_RESET_BOUND_MS = 8 * 24 * 3_600_000;

export function validReset(ts: number | null, now: number) {
  return ts === null || (typeof ts === 'number' && ts > now - 60_000 && ts <= now + MAX_RESET_BOUND_MS);
}

export function formatLocalReset(resetsAt: number | null, compact = false): string | null {
  if (!resetsAt) return null;
  try {
    const d = new Date(resetsAt);
    const diffMs = resetsAt - Date.now();
    const timeStr = new Intl.DateTimeFormat(undefined, { weekday: compact && diffMs > 43_200_000 ? 'short' : undefined, hour: '2-digit', minute: '2-digit' }).format(d);
    if (diffMs <= 0) return compact ? 'Resetting…' : `Resets at ${timeStr}`;
    const mins = Math.round(diffMs / 60000);
    const hrs = Math.floor(mins / 60);
    const rem = mins % 60;
    const dur = hrs > 0 ? `${hrs}h ${rem}m` : `${rem}m`;
    return compact ? `in ${dur} (${timeStr})` : `Resets at ${timeStr} (in ${dur})`;
  } catch {
    return null;
  }
}
