import { useEffect, useState } from 'react';
import { Bar, Card, Muted, useItem } from '../ui';
import { DEFAULT_SETTINGS, eventsItem, sessionsItem, settingsItem } from '@/lib/storage';
import { PROVIDERS, PROVIDER_IDS } from '@/lib/providers';
import { formatReset, usageFor } from '@/lib/usage';
import { activeProvider, askTab } from '@/lib/tab';
import type { LimitWarning, ProviderId } from '@/lib/types';

export default function Usage() {
  const [settings] = useItem(settingsItem, DEFAULT_SETTINGS);
  const [events] = useItem(eventsItem, []);
  const [sessions] = useItem(sessionsItem, {});
  const [current, setCurrent] = useState<ProviderId | null>(null);
  const [liveWarning, setLiveWarning] = useState<LimitWarning | null>(null);
  const [activeTabUsage, setActiveTabUsage] = useState<number>(0);

  useEffect(() => {
    activeProvider().then((p) => {
      setCurrent(p);
      if (p) {
        // 1. Try background real session quota via cookies/API
        browser.runtime
          .sendMessage({ type: 'GET_REAL_QUOTA', provider: p })
          .then((res: any) => {
            if (res?.quota?.detected) {
              setLiveWarning(res.quota);
              return;
            }
            // 2. Fallback to DOM detection in the tab
            return askTab<{ limitWarning: LimitWarning | null; userMessages?: number }>('CHECK_LIMIT');
          })
          .then((res: any) => {
            if (res?.limitWarning?.detected) {
              setLiveWarning(res.limitWarning);
            }
            if (res?.userMessages) {
              setActiveTabUsage(res.userMessages);
            }
          })
          .catch(() => {
            askTab<{ limitWarning: LimitWarning | null; userMessages?: number }>('CHECK_LIMIT')
              .then((res) => {
                if (res?.limitWarning?.detected) {
                  setLiveWarning(res.limitWarning);
                }
                if (res?.userMessages) {
                  setActiveTabUsage(res.userMessages);
                }
              })
              .catch(() => {});
          });
      }
    });
  }, []);

  const rows = PROVIDER_IDS.map((p) => {
    const raw = usageFor(events, p, { ...DEFAULT_SETTINGS.limits[p], ...settings.limits?.[p] });
    if (p === current) {
      if (liveWarning?.percentage !== null && liveWarning?.percentage !== undefined) {
        const ratio = Math.min(1, liveWarning.percentage / 100);
        const used = Math.round(ratio * raw.limit);
        return {
          p,
          s: {
            ...raw,
            used,
            ratio,
          },
        };
      }
      if (activeTabUsage > raw.used) {
        const used = activeTabUsage;
        const ratio = Math.min(1, used / raw.limit);
        return {
          p,
          s: {
            ...raw,
            used,
            ratio,
          },
        };
      }
    }
    return { p, s: raw };
  }).filter((r) => r.s.used > 0 || r.p === current);
  const recent = Object.values(sessions).sort((a, b) => b.lastActive - a.lastActive).slice(0, 4);

  return (
    <div className="flex flex-col gap-3">
      {liveWarning && (
        <div
          className={`rounded-xl border p-3 ${
            liveWarning.isRealQuota
              ? 'border-sky-400/30 bg-sky-500/15 text-sky-200'
              : 'border-amber-400/30 bg-amber-500/15 text-amber-200'
          }`}
        >
          <div className="flex items-center justify-between font-medium text-[13px]">
            <div className="flex items-center gap-1.5">
              <span>{liveWarning.isRealQuota ? '🎯' : '⚠️'}</span>
              <span>{liveWarning.message}</span>
            </div>
            {liveWarning.percentage !== null && liveWarning.percentage !== undefined && (
              <span className="text-[12px] font-bold text-white/90">{liveWarning.percentage}%</span>
            )}
          </div>
          {liveWarning.percentage !== null && liveWarning.percentage !== undefined && (
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className={`h-full transition-all ${
                  liveWarning.percentage >= 80 ? 'bg-rose-400' : 'bg-sky-400'
                }`}
                style={{ width: `${Math.min(100, liveWarning.percentage)}%` }}
              />
            </div>
          )}
          {liveWarning.resetsIn && (
            <p className="mt-1.5 text-[11px] opacity-80">{liveWarning.resetsIn}</p>
          )}
        </div>
      )}

      {!rows.length && !recent.length && !liveWarning && (
        <Card>
          <p className="text-[13px] text-white/80">No usage yet</p>
          <Muted>Open Claude, ChatGPT, or Gemini. Real session usage shows up here automatically.</Muted>
        </Card>
      )}

      {rows.map(({ p, s }) => (
        <Card key={p} className="flex flex-col gap-2">
          <div className="flex items-baseline justify-between">
            <span className="text-[13px] font-medium">{PROVIDERS[p].name}</span>
            <span className="text-[12px] text-white/60">
              {s.used} / {s.limit}
            </span>
          </div>
          <Bar ratio={s.ratio} danger={s.ratio >= settings.threshold} />
          <Muted>
            {formatReset(s.resetsAt) || 'No messages in this window'} ·{' '}
            {settings.limits?.[p]?.windowHours ?? DEFAULT_SETTINGS.limits[p].windowHours}h window
          </Muted>
        </Card>
      ))}

      {recent.length > 0 && (
        <Card className="flex flex-col gap-2">
          <span className="text-[12px] text-white/50">Recent sessions</span>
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
      <Muted className="px-1">
        Connected live with your browser session. Quotas and reset times update automatically.
      </Muted>
    </div>
  );
}
