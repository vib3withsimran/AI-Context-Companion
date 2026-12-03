import { Suspense, lazy, useEffect, useState } from 'react';
import Improve from './tabs/Improve';
import { useItem } from './ui';
import { DEFAULT_SETTINGS, settingsItem, streamPromptDismissedItem, updateBannerItem, userPlanItem, type UpdateBannerState } from '@/lib/storage';
import { enableStreamReader, hasStreamPermission } from '@/lib/stream-permission';
import { supabase } from '@/lib/supabase';
import { browser } from '#imports';

const Usage = lazy(() => import('./tabs/Usage'));
const Handoff = lazy(() => import('./tabs/Handoff'));
const Settings = lazy(() => import('./tabs/Settings'));

const TABS = ['Improve', 'Usage', 'Handoff', 'Settings'] as const;
type Tab = (typeof TABS)[number];

export default function App() {
  const [tab, setTab] = useState<Tab>('Improve');
  const [userPlan, setUserPlan] = useItem<'free' | 'pro' | 'team'>(userPlanItem, 'free');
  const [settings] = useItem(settingsItem, DEFAULT_SETTINGS);
  const [promptDismissed, setPromptDismissed] = useItem<boolean>(streamPromptDismissedItem, false);
  const [updateBanner, setUpdateBanner] = useItem<UpdateBannerState | null>(updateBannerItem, null);
  const [scriptingGranted, setScriptingGranted] = useState(true);

  const showUpdateBanner =
    !!updateBanner &&
    !updateBanner.dismissed &&
    Date.now() - updateBanner.updatedAt < 24 * 3_600_000;
  const appVersion = browser.runtime.getManifest().version;

  useEffect(() => {
    hasStreamPermission().then(setScriptingGranted);
  }, [settings.claudeStreamOptIn]);

  useEffect(() => {
    if (!supabase) return;
    const client = supabase;

    const refreshPlan = async (userId: string | undefined) => {
      const current = await userPlanItem.getValue();
      if (!userId) {
        if (current !== 'free') await setUserPlan('free');
        return;
      }
      const { data: prof, error } = await client.from('profiles').select('plan').eq('id', userId).single();
      if (error) return; // Keep cached plan on transient network/offline error
      const plan = (prof?.plan === 'pro' || prof?.plan === 'team') ? prof.plan : 'free';
      if (plan !== current) await setUserPlan(plan);
    };

    client.auth.getUser().then(({ data, error }) => {
      if (!error) refreshPlan(data.user?.id);
    });

    const { data: sub } = client.auth.onAuthStateChange((_event, session) => {
      refreshPlan(session?.user?.id);
    });

    return () => {
      sub.subscription.unsubscribe();
    };
  }, []);

  const openPricing = () => {
    browser.tabs.create({ url: 'https://ai-context-companion.vercel.app/#pricing' });
  };

  return (
    <div className="flex h-[580px] w-[380px] max-h-[580px] flex-col p-3.5 gap-2.5 overflow-hidden box-border">
      <header className="flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1.5 min-w-0">
          <img src="/icon/32.png" alt="Logo" className="size-5 rounded-md object-contain shrink-0" />
          <h1 className="text-[14px] font-semibold tracking-tight truncate">Context Companion</h1>
          <span className="text-[9.5px] font-medium text-white/45 bg-white/5 border border-white/10 rounded px-1 py-0.5 shrink-0">
            v{appVersion}
          </span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {showUpdateBanner && updateBanner && (
            <button
              type="button"
              onClick={async () => {
                await setUpdateBanner({ ...updateBanner, dismissed: true });
                browser.tabs.create({ url: 'https://ai-context-companion.vercel.app/changelog' });
              }}
              className="flex items-center gap-1 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 font-semibold px-2 py-0.5 text-[10px] hover:bg-emerald-500/30 transition cursor-pointer"
              title={`Updated to v${updateBanner.version} — View changelog`}
            >
              <span className="size-1.5 rounded-full bg-emerald-400 animate-pulse" />
              <span>What&apos;s new</span>
            </button>
          )}
          {userPlan === 'free' && (
            <button
              type="button"
              onClick={openPricing}
              className="flex items-center gap-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 font-semibold px-2 py-0.5 text-[10.5px] hover:bg-amber-500/25 transition cursor-pointer"
            >
              <span>⚡ Pro</span>
            </button>
          )}
        </div>
      </header>

      <nav className="glass flex rounded-2xl p-1 shrink-0" role="tablist">
        {TABS.map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={`flex-1 rounded-xl py-1.5 text-[12px] font-medium transition ${
              tab === t ? 'bg-white/15 text-white' : 'text-white/50 hover:text-white/80'
            }`}
          >
            {t}
          </button>
        ))}
      </nav>

      <main className="popup-main pr-1 pb-3">
        {!promptDismissed && !scriptingGranted && !settings.claudeStreamOptIn && (
          <div className="mb-2.5 rounded-2xl border border-indigo-400/25 bg-indigo-500/10 p-2.5 flex flex-col gap-2">
            <p className="text-[11px] text-white/85 leading-snug">
              Allow optional <span className="font-semibold text-white">scripting</span> permission to read Free-plan Claude usage limits from replies (numbers only, never chats)?
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={async () => {
                  const ok = await enableStreamReader(settings);
                  setScriptingGranted(ok);
                  await setPromptDismissed(true);
                }}
                className="rounded-lg bg-indigo-500/80 hover:bg-indigo-500 text-white px-2.5 py-1 text-[10.5px] font-semibold transition cursor-pointer"
              >
                Allow
              </button>
              <button
                type="button"
                onClick={() => setPromptDismissed(true)}
                className="rounded-lg bg-white/10 hover:bg-white/15 text-white/70 px-2.5 py-1 text-[10.5px] font-medium transition cursor-pointer"
              >
                Not now
              </button>
            </div>
          </div>
        )}
        {tab === 'Improve' && <Improve onOpenSettings={() => setTab('Settings')} />}
        <Suspense fallback={<div className="p-4 text-[12px] text-white/50">Loading…</div>}>
          {tab === 'Usage' && <Usage onOpenSettings={() => setTab('Settings')} />}
          {tab === 'Handoff' && <Handoff onOpenSettings={() => setTab('Settings')} />}
          {tab === 'Settings' && <Settings />}
        </Suspense>
      </main>
    </div>
  );
}
