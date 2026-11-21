import { useEffect, useState } from 'react';
import { Bar, Card, Muted, useItem } from '../ui';
import { DEFAULT_SETTINGS, eventsItem, sessionsItem, settingsItem } from '@/lib/storage';
import { PROVIDERS, PROVIDER_IDS } from '@/lib/providers';
import { formatReset, usageFor } from '@/lib/usage';
import { activeProvider } from '@/lib/tab';
import type { ProviderId } from '@/lib/types';

export default function Usage() {
  const [settings] = useItem(settingsItem, DEFAULT_SETTINGS);
  const [events] = useItem(eventsItem, []);
  const [sessions] = useItem(sessionsItem, {});
  const [current, setCurrent] = useState<ProviderId | null>(null);
  useEffect(() => { activeProvider().then(setCurrent); }, []);

  const rows = PROVIDER_IDS.map((p) => ({ p, s: usageFor(events, p, { ...DEFAULT_SETTINGS.limits[p], ...settings.limits?.[p] }) }))
    .filter((r) => r.s.used > 0 || r.p === current);
  const recent = Object.values(sessions).sort((a, b) => b.lastActive - a.lastActive).slice(0, 4);

  if (!rows.length && !recent.length)
    return <Card><p className="text-[13px] text-white/80">No usage yet</p><Muted>Open ChatGPT, Claude, Gemini or another supported tool and send a message. Usage shows up here.</Muted></Card>;

  return (
    <div className="flex flex-col gap-3">
      {rows.map(({ p, s }) => (
        <Card key={p} className="flex flex-col gap-2">
          <div className="flex items-baseline justify-between">
            <span className="text-[13px] font-medium">{PROVIDERS[p].name}</span>
            <span className="text-[12px] text-white/60">{s.used} / {s.limit}</span>
          </div>
          <Bar ratio={s.ratio} danger={s.ratio >= settings.threshold} />
          <Muted>{formatReset(s.resetsAt) || 'No messages in this window'} · {settings.limits?.[p]?.windowHours ?? DEFAULT_SETTINGS.limits[p].windowHours}h window</Muted>
        </Card>
      ))}

      {recent.length > 0 && (
        <Card className="flex flex-col gap-2">
          <span className="text-[12px] text-white/50">Recent sessions</span>
          {recent.map((s) => (
            <div key={s.id} className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-[13px]">{s.title}</p>
                <Muted>{PROVIDERS[s.provider].name}{s.model ? ` · ${s.model}` : ''}</Muted>
              </div>
              <span className="shrink-0 text-[12px] text-white/60">{s.messages} msg</span>
            </div>
          ))}
        </Card>
      )}
      <Muted className="px-1">Limits are editable estimates. Warnings appear on the page at {Math.round(settings.threshold * 100)}%.</Muted>
    </div>
  );
}
