import { useEffect, useState } from 'react';
import { Bar, Card, Muted, useItem } from '../ui';
import { DEFAULT_SETTINGS, eventsItem, sessionsItem, settingsItem } from '@/lib/storage';
import { PROVIDERS, PROVIDER_IDS } from '@/lib/providers';
import { formatReset, usageFor } from '@/lib/usage';
import { activeProvider, askTab } from '@/lib/tab';
import { estimateUsage, type LimitWindow } from '@/lib/estimator';
import type { LimitWarning, ProviderId } from '@/lib/types';

export default function Usage() {
  const [settings] = useItem(settingsItem, DEFAULT_SETTINGS);
  const [events] = useItem(eventsItem, []);
  const [sessions] = useItem(sessionsItem, {});
  const [current, setCurrent] = useState<ProviderId | null>(null);
  const [quotaWindow, setQuotaWindow] = useState<LimitWindow | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setLoading(true);
    activeProvider().then(async (p) => {
      setCurrent(p);
      if (!p) { setLoading(false); return; }

      // 1. Ask content script (same-origin / DOM banner)
      const tabRes = await askTab<{ limitWarning: LimitWarning | null; userMessages?: number }>('CHECK_LIMIT');
      let live = tabRes?.limitWarning;

      // 2. Background fallback
      if (!live?.detected) {
        try {
          const bgRes: any = await browser.runtime.sendMessage({ type: 'GET_REAL_QUOTA', provider: p });
          if (bgRes?.quota?.detected) live = bgRes.quota;
        } catch { /* ignore */ }
      }

      // 3. Anchored Estimator Fusion
      const trackedInWindow = usageFor(events, p, { ...DEFAULT_SETTINGS.limits[p], ...settings.limits?.[p] }).used;

      if (live?.detected && (live.confidence === 'exact' || live.confidence === 'observed')) {
        setQuotaWindow({
          id: 'live',
          provider: p,
          usedPct: live.percentage ?? 0,
          resetsInText: live.resetsIn ?? undefined,
          source: live.source ?? (live.confidence === 'exact' ? 'api' : 'banner'),
          confidence: live.confidence,
          observedAt: Date.now(),
          remaining: live.remaining,
        });
      } else {
        // Fall back to calibrated anchored estimate with confidence intervals
        const projected = estimateUsage(p, trackedInWindow);
        setQuotaWindow(projected);
      }

      setLoading(false);
    });
  }, [events]);

  const rows = PROVIDER_IDS.map((p) => {
    const raw = usageFor(events, p, { ...DEFAULT_SETTINGS.limits[p], ...settings.limits?.[p] });
    return { p, s: raw };
  }).filter((r) => r.s.used > 0 || r.p === current);
  const recent = Object.values(sessions).sort((a, b) => b.lastActive - a.lastActive).slice(0, 4);

  return (
    <div className="flex flex-col gap-3">
      {/* Loading state */}
      {loading && current && (
        <div className="rounded-xl border border-indigo-400/20 bg-indigo-500/10 p-3 text-[12px] text-indigo-200 animate-pulse">
          🔍 Calibrating session window for {PROVIDERS[current].name}…
        </div>
      )}

      {/* Anchored Usage & Quota Ring / Card */}
      {!loading && quotaWindow && current && (
        <div
          className={`rounded-xl border p-3.5 transition-all ${
            quotaWindow.usedPct >= 80
              ? 'border-rose-400/30 bg-rose-500/15 text-rose-100'
              : quotaWindow.confidence === 'exact'
              ? 'border-emerald-400/30 bg-emerald-500/15 text-emerald-100'
              : quotaWindow.confidence === 'observed'
              ? 'border-amber-400/30 bg-amber-500/15 text-amber-100'
              : 'border-indigo-400/30 bg-indigo-500/10 text-indigo-100'
          }`}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-base">
                {quotaWindow.usedPct >= 80 ? '🚨' : quotaWindow.confidence === 'exact' ? '🎯' : quotaWindow.confidence === 'observed' ? '⚠️' : '📊'}
              </span>
              <div>
                <p className="font-semibold text-[13px] leading-tight text-white">
                  {PROVIDERS[current].name} Session Limit
                </p>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span
                    className={`inline-block px-1.5 py-0.2 rounded text-[10px] font-medium tracking-wide uppercase ${
                      quotaWindow.confidence === 'exact'
                        ? 'bg-emerald-500/30 text-emerald-300 border border-emerald-400/40'
                        : quotaWindow.confidence === 'observed'
                        ? 'bg-amber-500/30 text-amber-300 border border-amber-400/40'
                        : 'bg-white/10 text-white/70 border border-white/15'
                    }`}
                  >
                    {quotaWindow.confidence === 'exact' ? 'Exact API' : quotaWindow.confidence === 'observed' ? 'Observed Banner' : '~Calibrated Estimate'}
                  </span>
                  {quotaWindow.confidence === 'estimated' && quotaWindow.lo != null && quotaWindow.hi != null && (
                    <span className="text-[10px] opacity-60">
                      ({quotaWindow.lo}% – {quotaWindow.hi}%)
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="text-right">
              <span className="text-xl font-black text-white">
                {quotaWindow.confidence === 'estimated' ? '~' : ''}{quotaWindow.usedPct}%
              </span>
            </div>
          </div>

          {/* Progress Bar */}
          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-black/40 border border-white/5">
            <div
              className={`h-full transition-all duration-500 ${
                quotaWindow.usedPct >= 80
                  ? 'bg-gradient-to-r from-rose-500 to-amber-500'
                  : quotaWindow.confidence === 'exact'
                  ? 'bg-gradient-to-r from-emerald-500 to-teal-400'
                  : 'bg-gradient-to-r from-indigo-500 to-sky-400'
              }`}
              style={{ width: `${Math.min(100, quotaWindow.usedPct)}%` }}
            />
          </div>

          {/* Reset time in local timezone */}
          <div className="mt-2 flex items-center justify-between text-[11px] opacity-80 font-medium">
            <span>
              {quotaWindow.resetsInText || (quotaWindow.resetsAt ? `Resets at ${new Date(quotaWindow.resetsAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : `${settings.limits?.[current]?.windowHours ?? DEFAULT_SETTINGS.limits[current].windowHours}h rolling window`)}
            </span>
            {quotaWindow.remaining != null && (
              <span className="text-amber-300 font-semibold">{quotaWindow.remaining} msgs left</span>
            )}
          </div>
        </div>
      )}

      {/* Per-provider local event counters */}
      {rows.map(({ p, s }) => (
        <Card key={p} className="flex flex-col gap-2">
          <div className="flex items-baseline justify-between">
            <span className="text-[13px] font-medium">{PROVIDERS[p].name}</span>
            <span className="text-[12px] text-white/60">
              {s.used} turns tracked
            </span>
          </div>
          <Bar ratio={s.ratio} danger={s.ratio >= settings.threshold} />
          <Muted>
            {formatReset(s.resetsAt) || 'No turns recorded in this window'} ·{' '}
            {settings.limits?.[p]?.windowHours ?? DEFAULT_SETTINGS.limits[p].windowHours}h window
          </Muted>
        </Card>
      ))}

      {recent.length > 0 && (
        <Card className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="text-[12px] text-white/50 font-medium">Recent sessions</span>
            <button
              type="button"
              onClick={async () => {
                await sessionsItem.setValue({});
              }}
              className="text-[11px] font-medium text-rose-400 hover:text-rose-300 transition underline underline-offset-2"
            >
              Clear
            </button>
          </div>
          {recent.map((s) => (
            <div key={s.id} className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-[13px]">{s.title}</p>
                <Muted>
                  {PROVIDERS[s.provider].name}
                  {s.model ? ` · ${s.model}` : ''}
                </Muted>
              </div>
              <span className="shrink-0 text-[12px] text-white/60">{s.messages} msg</span>
            </div>
          ))}
        </Card>
      )}

      <Muted className="px-1 text-[10px]">
        {quotaWindow?.confidence === 'exact'
          ? 'Live telemetry from provider API.'
          : 'Anchored estimation engine: automatically calibrates against provider rate-limit signals.'}
      </Muted>
    </div>
  );
}
