import { useEffect, useState } from 'react';
import { Bar, Btn, Card, Muted, useItem } from '../ui';
import { DEFAULT_SETTINGS, eventsItem, sessionsItem, settingsItem } from '@/lib/storage';
import { PROVIDERS, PROVIDER_IDS } from '@/lib/providers';
import { formatReset, usageFor } from '@/lib/usage';
import { estimateUsage, type LimitWindow } from '@/lib/estimator';
import { activeProvider, activeTab, askTab } from '@/lib/tab';
import { parseUsage, redactSchema } from '@/lib/usage-engine';
import { browser } from '#imports';
import type { LimitWarning, ProviderId } from '@/lib/types';
import type { ComputedBucketView } from '@/lib/usage-types';

function formatAge(ts: number | null): string {
  if (!ts) return 'never synced';
  const mins = Math.max(0, Math.round((Date.now() - ts) / 60_000));
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  return `${hrs}h ${mins % 60}m ago`;
}

function formatLocalTime(epochMs: number | null): string {
  if (!epochMs) return '';
  try {
    const d = new Date(epochMs);
    const diffMs = epochMs - Date.now();
    const timeStr = new Intl.DateTimeFormat(undefined, {
      weekday: diffMs > 12 * 3_600_000 ? 'short' : undefined,
      hour: '2-digit',
      minute: '2-digit',
    }).format(d);
    if (diffMs <= 0) return `at ${timeStr}`;
    const mins = Math.round(diffMs / 60_000);
    const hrs = Math.floor(mins / 60);
    const rem = mins % 60;
    const dur = hrs > 0 ? `${hrs}h ${rem}m` : `${rem}m`;
    return `in ${dur} (${timeStr})`;
  } catch {
    return '';
  }
}

export default function Usage() {
  const [settings] = useItem(settingsItem, DEFAULT_SETTINGS);
  const [events] = useItem(eventsItem, []);
  const [sessions] = useItem(sessionsItem, {});
  const [current, setCurrent] = useState<ProviderId | null>(null);
  const [activeQuota, setActiveQuota] = useState<LimitWindow | null>(null);
  const [claudeBuckets, setClaudeBuckets] = useState<ComputedBucketView[]>([]);
  const [claudeSyncAt, setClaudeSyncAt] = useState<number>(0);
  const [claudeError, setClaudeError] = useState<string | undefined>(undefined);
  const [bannerWarning, setBannerWarning] = useState<LimitWarning | null>(null);
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [schemaMsg, setSchemaMsg] = useState('');

  const loadClaude = async (autoSyncIfEnabled = false) => {
    try {
      const res: any = await browser.runtime.sendMessage({ type: 'GET_CLAUDE_BUCKETS' });
      if (res) {
        setClaudeBuckets(res.buckets || []);
        setClaudeSyncAt(res.lastSyncAt || 0);
        setClaudeError(res.lastError);

        if (autoSyncIfEnabled && settings.claudeEndpointOptIn && Date.now() - (res.lastSyncAt || 0) > 60_000) {
          setSyncing(true);
          const syncRes: any = await browser.runtime.sendMessage({ type: 'SYNC_CLAUDE_USAGE', force: false });
          if (syncRes) {
            setClaudeBuckets(syncRes.buckets || []);
            setClaudeSyncAt(syncRes.lastSyncAt || 0);
            setClaudeError(syncRes.error || syncRes.lastError);
          }
          setSyncing(false);
        }
      }
    } catch {
      setSyncing(false);
    }
  };

  useEffect(() => {
    setLoading(true);
    activeProvider().then(async (p) => {
      setCurrent(p);

      if (p) {
        const tabRes = await askTab<{ limitWarning: LimitWarning | null }>('CHECK_LIMIT');
        let live = tabRes?.limitWarning ?? null;

        if (!live?.detected && p === 'chatgpt') {
          try {
            const bgRes: any = await browser.runtime.sendMessage({ type: 'GET_REAL_QUOTA', provider: 'chatgpt' });
            if (bgRes?.quota?.detected) live = bgRes.quota;
          } catch { /* ignore */ }
        }

        if (live?.detected) {
          setBannerWarning(live);
        }

        if (p !== 'claude') {
          const lim = { ...DEFAULT_SETTINGS.limits[p], ...settings.limits?.[p] };
          const stat = usageFor(events, p, lim);
          if (live?.detected && (live.confidence === 'exact' || live.confidence === 'observed') && live.percentage != null) {
            setActiveQuota({
              id: 'live',
              provider: p,
              usedPct: live.percentage,
              resetsInText: live.resetsIn ?? undefined,
              remaining: live.remaining,
              source: live.source ?? (live.confidence === 'exact' ? 'api' : 'banner'),
              confidence: live.confidence,
              observedAt: Date.now(),
            });
          } else {
            const est = estimateUsage(p, stat.used);
            if (!est.resetsInText && stat.resetsAt) {
              est.resetsInText = formatReset(stat.resetsAt);
            }
            setActiveQuota(est);
          }
        }
      }

      await loadClaude(p === 'claude');
      setLoading(false);
    });
  }, [events, settings.claudeEndpointOptIn]);

  const handleManualSync = async () => {
    setSyncing(true);
    try {
      const res: any = await browser.runtime.sendMessage({ type: 'SYNC_CLAUDE_USAGE', force: true });
      if (res) {
        setClaudeBuckets(res.buckets || []);
        setClaudeSyncAt(res.lastSyncAt || 0);
        setClaudeError(res.error || res.lastError);
      }
    } finally {
      setSyncing(false);
    }
  };

  const handleCopySchema = async () => {
    setSchemaMsg('Fetching…');
    try {
      // 1. Try direct active-tab same-origin query first
      const tab = await activeTab();
      const tabRes = await askTab<any>('SYNC_CLAUDE_SAME_ORIGIN');
      if (tabRes?.schemaReport) {
        await navigator.clipboard.writeText(JSON.stringify(tabRes.schemaReport, null, 2));
        setSchemaMsg('Copied!');
        return;
      }

      // 2. Try background coordinator
      const res: any = await browser.runtime.sendMessage({ type: 'GET_REDACTED_SCHEMA' }).catch((e: any) => ({ error: e?.message }));
      if (res?.schemaReport) {
        await navigator.clipboard.writeText(JSON.stringify(res.schemaReport, null, 2));
        setSchemaMsg('Copied!');
        return;
      }

      // 3. Direct fetch from popup itself (uses host_permissions *://claude.ai/*)
      let popupReport: any = null;
      try {
        const orgRes = await fetch('https://claude.ai/api/organizations', {
          credentials: 'include',
          headers: { Accept: 'application/json' },
        });
        if (!orgRes.ok) {
          popupReport = { popupOrgStatus: orgRes.status, popupOrgError: (await orgRes.text().catch(() => '')).slice(0, 120) };
        } else {
          const orgs = await orgRes.json();
          const orgId = orgs?.[0]?.uuid || orgs?.[0]?.id;
          if (!orgId) {
            popupReport = { popupOrgError: 'No orgId in /api/organizations', orgCount: Array.isArray(orgs) ? orgs.length : typeof orgs };
          } else {
            const uRes = await fetch(`https://claude.ai/api/organizations/${orgId}/usage`, {
              credentials: 'include',
              headers: { Accept: 'application/json' },
            });
            if (!uRes.ok) {
              popupReport = { popupUsageStatus: uRes.status, popupUsageError: (await uRes.text().catch(() => '')).slice(0, 120) };
            } else {
              const data = await uRes.json();
              const parsed = parseUsage(data, orgId, Date.now());
              popupReport = {
                source: 'popup_direct',
                shape: parsed.shape,
                unknownKeys: parsed.unknownKeys,
                schema: redactSchema(data),
              };
            }
          }
        }
      } catch (e: any) {
        popupReport = { popupFetchError: e?.message || String(e) };
      }

      const payload = popupReport?.schema
        ? popupReport
        : {
            activeTabUrl: tab?.url ? new URL(tab.url).hostname : 'none',
            tabError: tabRes?.error || 'No response from active tab',
            bgError: res?.error || (res === undefined ? 'Background returned undefined' : 'No schema'),
            popupDiag: popupReport,
          };

      await navigator.clipboard.writeText(JSON.stringify(payload, null, 2));
      setSchemaMsg('Copied!');
    } catch {
      setSchemaMsg('Copy failed');
    } finally {
      setTimeout(() => setSchemaMsg(''), 2500);
    }
  };

  const recentSessions = Object.values(sessions)
    .sort((a, b) => b.lastActive - a.lastActive)
    .slice(0, 5);

  const renderConfidenceBadge = (b: ComputedBucketView) => {
    switch (b.confidence) {
      case 'as_of_last_reply':
        return (
          <span className="rounded px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide bg-sky-500/20 text-sky-200 border border-sky-400/30">
            ⚡ As of last reply ({formatAge(b.fetchedAt)})
          </span>
        );
      case 'exact_fresh':
      case 'exact_fresh':
        return (
          <span className="rounded px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
            🎯 Exact ({formatAge(b.fetchedAt)})
          </span>
        );
      case 'exact_stale':
        return (
          <span className="rounded px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide bg-amber-500/20 text-amber-300 border border-amber-400/30">
            ⌛ Stale ({formatAge(b.fetchedAt)})
          </span>
        );
      case 'observed':
        return (
          <span className="rounded px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide bg-amber-500/20 text-amber-200 border border-amber-400/30">
            ⚠️ Banner
          </span>
        );
      case 'estimated':
        return (
          <span className="rounded px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide bg-indigo-500/20 text-indigo-200 border border-indigo-400/30">
            ⚡ ~Estimated
          </span>
        );
      default:
        return (
          <span className="rounded px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide bg-white/10 text-white/60 border border-white/15">
            Unavailable
          </span>
        );
    }
  };

  const renderBucketRow = (b: ComputedBucketView) => {
    let phaseCopy = '';
    if (b.phase === 'not_started') phaseCopy = 'Window not started. Begins on your next message.';
    else if (b.phase === 'expired_idle') phaseCopy = 'Window expired. Resets on your next message.';
    else if (b.phase === 'not_applicable') phaseCopy = 'No limit applies to this tier.';
    else if (b.confidence === 'unavailable' || b.phase === 'unknown') phaseCopy = 'Usage data unavailable.';

    return (
      <div
        key={b.bucketId}
        className={`rounded-xl border p-3 transition-all ${
          b.pct !== null && b.pct >= 85
            ? 'border-rose-400/30 bg-rose-500/10'
            : 'border-white/10 bg-white/5'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-[12.5px] font-semibold text-white">{b.label}</span>
          {renderConfidenceBadge(b)}
        </div>

        {phaseCopy ? (
          <p className="mt-1.5 text-[11px] text-white/60 italic">{phaseCopy}</p>
        ) : (
          <>
            <div className="mt-2 flex items-baseline justify-between">
              <div className="flex items-baseline gap-1.5">
                <span className="text-[20px] font-bold tracking-tight text-white tabular-nums">
                  {b.pct ?? 0}%
                </span>
                {b.confidence === 'estimated' && b.lo !== undefined && b.hi !== undefined && (
                  <span className="text-[10.5px] text-white/55 tabular-nums">
                    ({b.lo}% – {b.hi}%)
                  </span>
                )}
              </div>
              {b.resetsAt && (
                <span className="text-[10.5px] text-white/65">
                  Resets {formatLocalTime(b.resetsAt)}
                </span>
              )}
            </div>
            <div className="mt-1.5">
              <Bar ratio={(b.pct ?? 0) / 100} danger={(b.pct ?? 0) >= settings.threshold * 100} />
            </div>
          </>
        )}

        {b.lastAnomaly && (
          <p className="mt-1.5 text-[10px] text-amber-300/80">Note: {b.lastAnomaly}</p>
        )}
      </div>
    );
  };

  const renderClaudeRadar = () => {
    const hasNumericBucket = claudeBuckets.some(
      (b) =>
        b.pct !== null &&
        b.confidence !== 'unavailable' &&
        !(b.confidence === 'estimated' && b.source === 'local'),
    );
    const claudeTurns24h = events.filter((e) => e.provider === 'claude' && e.t > Date.now() - 24 * 3_600_000).length;

    return (
      <Card className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[12.5px] font-semibold text-white">Claude Usage Radar</p>
            <p className="text-[10px] text-white/50">
              {claudeSyncAt > 0 ? `Synced ${formatAge(claudeSyncAt)}` : 'Awaiting first reply or sync'}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <Btn
              onClick={handleCopySchema}
              className="px-2 py-1 text-[10px] text-white/60"
              title="Dev tool: copy redacted key names & types only"
            >
              {schemaMsg || 'Copy schema'}
            </Btn>
            <Btn
              onClick={handleManualSync}
              disabled={syncing}
              className="px-2.5 py-1 text-[10.5px]"
            >
              {syncing ? 'Syncing…' : '↻ Sync'}
            </Btn>
          </div>
        </div>

        {hasNumericBucket ? (
          <div className="flex flex-col gap-2">
            {claudeBuckets.map(renderBucketRow)}
          </div>
        ) : (
          <div className="rounded-xl border border-white/10 bg-white/5 p-3 flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[12px] font-medium text-white">
                {claudeTurns24h} {claudeTurns24h === 1 ? 'turn' : 'turns'} seen (24h)
              </span>
              <span className="rounded px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide bg-white/10 text-white/60 border border-white/15">
                ? No quota data yet
              </span>
            </div>
            <p className="text-[10.5px] text-white/55 leading-snug">
              {settings.claudeStreamOptIn
                ? 'Send a message on Claude and wait for the reply to see live limits.'
                : 'On a Free Claude plan? Enable "Read Claude Free-tier limits from reply stream" in Settings to track limits on reply.'}
            </p>
          </div>
        )}

        {claudeError && !hasNumericBucket && (
          <p className="text-[10px] text-white/45">
            {claudeError}
          </p>
        )}

        <p className="text-[10px] text-white/45 leading-snug pt-0.5">
          Includes activity seen in this browser.
        </p>
      </Card>
    );
  };

  const renderActiveNonClaudeCard = () => {
    if (!current || current === 'claude' || !activeQuota) return null;
    const lim = { ...DEFAULT_SETTINGS.limits[current], ...settings.limits?.[current] };
    const stat = usageFor(events, current, lim);

    return (
      <Card
        className={`flex flex-col gap-2 border ${
          activeQuota.usedPct >= 80
            ? 'border-rose-400/30 bg-rose-500/10'
            : activeQuota.confidence === 'exact'
            ? 'border-emerald-400/30 bg-emerald-500/10'
            : activeQuota.confidence === 'observed'
            ? 'border-amber-400/30 bg-amber-500/10'
            : 'border-indigo-400/30 bg-indigo-500/10'
        }`}
      >
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[13px] font-semibold text-white">
              {PROVIDERS[current].name} Usage &amp; Activity
            </p>
            <p className="text-[10px] text-white/55 mt-0.5">
              {stat.used}/{stat.limit} local turns in {lim.windowHours}h window
            </p>
          </div>
          <span
            className={`px-1.5 py-0.5 rounded text-[10px] font-medium uppercase tracking-wide ${
              activeQuota.confidence === 'exact'
                ? 'bg-emerald-500/25 text-emerald-300 border border-emerald-400/30'
                : activeQuota.confidence === 'observed'
                ? 'bg-amber-500/25 text-amber-300 border border-amber-400/30'
                : 'bg-white/10 text-white/75 border border-white/15'
            }`}
          >
            {activeQuota.confidence === 'exact'
              ? '🎯 Exact API'
              : activeQuota.confidence === 'observed'
              ? '⚠️ Banner'
              : '⚡ ~Estimate'}
          </span>
        </div>

        <div className="flex items-baseline justify-between mt-1">
          <div className="flex items-baseline gap-1.5">
            <span className="text-[22px] font-bold tracking-tight text-white tabular-nums">
              {activeQuota.usedPct}%
            </span>
            {activeQuota.confidence === 'estimated' && activeQuota.lo != null && activeQuota.hi != null && (
              <span className="text-[11px] text-white/55 tabular-nums">
                ({activeQuota.lo}% – {activeQuota.hi}%)
              </span>
            )}
          </div>
          {activeQuota.resetsInText && (
            <span className="text-[10.5px] text-white/70">{activeQuota.resetsInText}</span>
          )}
        </div>

        <Bar ratio={activeQuota.usedPct / 100} danger={activeQuota.usedPct >= settings.threshold * 100} />

        {activeQuota.remaining !== undefined && (
          <p className="text-[10.5px] text-emerald-200/85">
            {activeQuota.remaining} messages remaining reported by provider.
          </p>
        )}

        <p className="text-[10px] text-white/45 leading-snug">
          {activeQuota.confidence === 'estimated'
            ? 'Estimated from local turn activity in this browser against your Settings window.'
            : 'Live reading from active browser session.'}
        </p>
      </Card>
    );
  };

  return (
    <div className="flex flex-col gap-3">
      {loading && (
        <div className="rounded-xl border border-indigo-400/20 bg-indigo-500/10 p-3 text-[12px] text-indigo-200 animate-pulse">
          Checking session usage…
        </div>
      )}

      {bannerWarning && (
        <div className="rounded-xl border border-amber-400/30 bg-amber-500/15 p-2.5 text-[11.5px] text-amber-200">
          <div className="font-semibold">⚠️ {bannerWarning.message}</div>
          {bannerWarning.resetsIn && (
            <div className="text-[10.5px] text-amber-300/80 mt-0.5">{bannerWarning.resetsIn}</div>
          )}
        </div>
      )}

      {/* Active-Site-First Rendering */}
      {current === 'claude' ? renderClaudeRadar() : renderActiveNonClaudeCard()}

      {/* All Other Assistants Summary */}
      <Card className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-medium tracking-wide uppercase text-white/55">
            All Assistants (Local Activity)
          </span>
        </div>
        <div className="flex flex-col gap-2">
          {PROVIDER_IDS.filter((p) => p !== current).map((p) => {
            const lim = { ...DEFAULT_SETTINGS.limits[p], ...settings.limits?.[p] };
            const stat = usageFor(events, p, lim);
            return (
              <div key={p} className="flex flex-col gap-1">
                <div className="flex items-center justify-between text-[11.5px]">
                  <span className="text-white/80 font-medium">{PROVIDERS[p].name}</span>
                  <span className="text-white/50 tabular-nums">
                    {stat.used}/{stat.limit} turns ({lim.windowHours}h)
                  </span>
                </div>
                <Bar ratio={stat.ratio} danger={stat.ratio >= settings.threshold} />
              </div>
            );
          })}
        </div>
        <Muted className="text-[10px] text-white/40">
          Local turn counts tracked in this browser. Limits can be adjusted in Settings.
        </Muted>
      </Card>

      {/* Show Claude Radar below if user is on another site AND already has Claude buckets synced */}
      {current !== 'claude' && claudeBuckets.length > 0 && renderClaudeRadar()}

      {recentSessions.length > 0 && (
        <Card className="flex flex-col gap-2">
          <span className="text-[11px] font-medium tracking-wide uppercase text-white/45">
            Recent sessions
          </span>
          {recentSessions.map((s) => (
            <div key={s.id} className="flex items-center justify-between text-[12px]">
              <span className="truncate max-w-[210px] text-white/80">
                <span className="text-white/45">{PROVIDERS[s.provider].name} · </span>
                {s.title}
              </span>
              <span className="text-white/45 tabular-nums">{s.messages} msgs</span>
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}
