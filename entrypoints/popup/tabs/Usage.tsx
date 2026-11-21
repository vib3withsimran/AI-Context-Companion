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

  useEffect(() => {
    activeProvider().then((p) => {
      setCurrent(p);
      if (p) {
        askTab<{ limitWarning: LimitWarning | null }>('CHECK_LIMIT')
          .then((res) => {
            if (res?.limitWarning?.detected) {
              setLiveWarning(res.limitWarning);
            }
          })
          .catch(() => {});
      }
    });
  }, []);

  const rows = PROVIDER_IDS.map((p) => ({
    p,
    s: usageFor(events, p, { ...DEFAULT_SETTINGS.limits[p], ...settings.limits?.[p] }),
  })).filter((r) => r.s.used > 0 || r.p === current);
  const recent = Object.values(sessions).sort((a, b) => b.lastActive - a.lastActive).slice(0, 4);

  return (
    <div className="flex flex-col gap-3">
      {liveWarning && (
        <div className="rounded-xl border border-amber-400/30 bg-amber-500/15 p-2.5 text-amber-200">
          <div className="flex items-center gap-1.5 font-medium text-[13px]">
            <span>⚠️</span>
            <span>{liveWarning.message}</span>
          </div>
          {liveWarning.resetsIn && (
            <p className="mt-1 text-[11px] text-amber-300/80">{liveWarning.resetsIn}</p>
          )}
        </div>
      )}

      {!rows.length && !recent.length && !liveWarning && (
        <Card>
          <p className="text-[13px] text-white/80">No usage yet</p>
          <Muted>Open ChatGPT, Claude, or Gemini and send a message. Usage shows up here.</Muted>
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
        Limits are editable estimates. Real-time rate limit alerts appear automatically when detected on active tabs.
      </Muted>
    </div>
  );
}
