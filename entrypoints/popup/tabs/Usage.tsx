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
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setLoading(true);
    activeProvider().then(async (p) => {
      setCurrent(p);
      if (!p) { setLoading(false); return; }

      // Step 1: Ask content script first — it runs in page context so same-origin
      // fetches to /api/organizations/.../usage work with the user's existing cookies.
      // This is how other extensions (claude-meter, quota-tracker) do it accurately.
      const tabRes = await askTab<{ limitWarning: LimitWarning | null; userMessages?: number }>('CHECK_LIMIT');
      if (tabRes?.limitWarning?.detected) {
        setLiveWarning(tabRes.limitWarning);
        setLoading(false);
        return;
      }

      // Step 2: Background worker fallback (has cookies permission — tries cookie-based org fetch)
      try {
        const bgRes: any = await browser.runtime.sendMessage({ type: 'GET_REAL_QUOTA', provider: p });
        if (bgRes?.quota?.detected) {
          setLiveWarning(bgRes.quota);
          setLoading(false);
          return;
        }
      } catch { /* ignore */ }

      setLoading(false);
    });
  }, []);

  const rows = PROVIDER_IDS.map((p) => {
    const raw = usageFor(events, p, { ...DEFAULT_SETTINGS.limits[p], ...settings.limits?.[p] });
    return { p, s: raw };
  }).filter((r) => r.s.used > 0 || r.p === current);
  const recent = Object.values(sessions).sort((a, b) => b.lastActive - a.lastActive).slice(0, 4);
  const isLimitProvider = current === 'claude' || current === 'chatgpt';

  return (
    <div className="flex flex-col gap-3">
      {/* Loading pulse — only for Claude/ChatGPT which have live quota */}
      {loading && isLimitProvider && (
        <div className="rounded-xl border border-indigo-400/20 bg-indigo-500/10 p-3 text-[12px] text-indigo-200 animate-pulse">
          🔍 Checking live session quota from your browser session…
        </div>
      )}

      {/* Live quota card — driven entirely by real API data, no hardcoded message limits */}
      {!loading && liveWarning && (
        <div
          className={`rounded-xl border p-3 ${
            liveWarning.percentage != null && liveWarning.percentage >= 80
              ? 'border-rose-400/30 bg-rose-500/15 text-rose-200'
              : liveWarning.isRealQuota
              ? 'border-sky-400/30 bg-sky-500/15 text-sky-200'
              : 'border-amber-400/30 bg-amber-500/15 text-amber-200'
          }`}
        >
          <div className="flex items-center justify-between font-medium text-[13px]">
            <div className="flex items-center gap-1.5">
              <span>
                {liveWarning.percentage != null && liveWarning.percentage >= 80 ? '🚨' : liveWarning.isRealQuota ? '🎯' : '⚠️'}
              </span>
              <span>{liveWarning.message}</span>
            </div>
            {liveWarning.percentage != null && (
              <span className="text-[12px] font-bold text-white/90">{liveWarning.percentage}%</span>
            )}
          </div>
          {liveWarning.percentage != null && (
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className={`h-full transition-all ${liveWarning.percentage >= 80 ? 'bg-rose-400' : 'bg-sky-400'}`}
                style={{ width: `${Math.min(100, liveWarning.percentage)}%` }}
              />
            </div>
          )}
          {liveWarning.resetsIn && (
            <p className="mt-1.5 text-[11px] opacity-80">{liveWarning.resetsIn}</p>
          )}
          {liveWarning.isRealQuota && (
            <p className="mt-1 text-[10px] text-white/40">📡 Direct from your session — no extension login needed</p>
          )}
        </div>
      )}

      {/* Couldn't detect quota — guide user */}
      {!loading && !liveWarning && isLimitProvider && current && (
        <Card>
          <p className="text-[13px] text-white/80">Session quota not detected yet</p>
          <Muted>
            Make sure you have {PROVIDERS[current].name} open in an active tab, then reopen this popup.
            The extension reads your rolling session quota directly — no login required.
          </Muted>
        </Card>
      )}

      {!rows.length && !recent.length && !liveWarning && !loading && !isLimitProvider && (
        <Card>
          <p className="text-[13px] text-white/80">No usage recorded yet</p>
          <Muted>Open a supported AI tab and send a message. Session data loads automatically.</Muted>
        </Card>
      )}

      {/* Per-provider message tracking rows (tracked msgs since install, not quota) */}
      {rows.map(({ p, s }) => (
        <Card key={p} className="flex flex-col gap-2">
          <div className="flex items-baseline justify-between">
            <span className="text-[13px] font-medium">{PROVIDERS[p].name}</span>
            <span className="text-[12px] text-white/60">
              {s.used} tracked
              {p !== 'claude' && p !== 'chatgpt' ? ` / ${s.limit} est.` : ''}
            </span>
          </div>
          <Bar ratio={s.ratio} danger={s.ratio >= settings.threshold} />
          <Muted>
            {formatReset(s.resetsAt) || 'No messages in this window'} ·{' '}
            {settings.limits?.[p]?.windowHours ?? DEFAULT_SETTINGS.limits[p].windowHours}h window
            {(p === 'claude' || p === 'chatgpt') && ' · live quota shown above'}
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

      <Muted className="px-1 text-[10px]">
        Live quota reads directly from your {current ? PROVIDERS[current]?.name ?? 'AI' : 'AI'} session. Token-based, not message count.
      </Muted>
    </div>
  );
}
