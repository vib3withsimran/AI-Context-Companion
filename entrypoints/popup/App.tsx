import { Suspense, lazy, useEffect, useRef, useState, type KeyboardEvent } from 'react';
import Improve from './tabs/Improve';
import { useItem } from './ui';
import { DEFAULT_SETTINGS, settingsItem, streamPromptDismissedItem, updateBannerItem, type UpdateBannerState } from '@/lib/storage';
import { enableStreamReader, hasStreamPermission } from '@/lib/stream-permission';
import { getActiveSupportUrl, SUPPORT_CONFIG } from '@/lib/support';
import { browser } from '#imports';

const Usage = lazy(() => import('./tabs/Usage'));
const Handoff = lazy(() => import('./tabs/Handoff'));
const Settings = lazy(() => import('./tabs/Settings'));

const TABS = ['Improve', 'Usage', 'Handoff', 'Settings'] as const;
type Tab = (typeof TABS)[number];

const TAB_PANEL_IDS: Record<Tab, string> = {
  Improve: 'tabpanel-improve',
  Usage: 'tabpanel-usage',
  Handoff: 'tabpanel-handoff',
  Settings: 'tabpanel-settings',
};

export default function App() {
  const [tab, setTab] = useState<Tab>('Improve');
  const [settings] = useItem(settingsItem, DEFAULT_SETTINGS);
  const [promptDismissed, setPromptDismissed] = useItem<boolean>(streamPromptDismissedItem, false);
  const [updateBanner, setUpdateBanner] = useItem<UpdateBannerState | null>(updateBannerItem, null);
  const [scriptingGranted, setScriptingGranted] = useState(true);
  const tabRefs = useRef<Partial<Record<Tab, HTMLButtonElement | null>>>({});

  const showUpdateBanner =
    !!updateBanner &&
    !updateBanner.dismissed &&
    Date.now() - updateBanner.updatedAt < 24 * 3_600_000;
  const appVersion = browser.runtime.getManifest().version;

  useEffect(() => {
    hasStreamPermission().then(setScriptingGranted);
  }, [settings.claudeStreamOptIn]);

  // WAI-ARIA tabs pattern: arrow keys move the selection (and focus), Home
  // and End jump to the first and last tab, and only the active tab is in
  // the page tab order.
  const onTablistKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    const index = TABS.indexOf(tab);
    let next: Tab | null = null;
    if (e.key === 'ArrowRight') next = TABS[(index + 1) % TABS.length];
    else if (e.key === 'ArrowLeft') next = TABS[(index - 1 + TABS.length) % TABS.length];
    else if (e.key === 'Home') next = TABS[0];
    else if (e.key === 'End') next = TABS[TABS.length - 1];
    if (next && next !== tab) {
      e.preventDefault();
      setTab(next);
      tabRefs.current[next]?.focus();
    }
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
          <span
            className="flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 font-semibold px-2 py-0.5 text-[10px]"
            title="100% Free & Open Source — No login required"
          >
            100% Free
          </span>
        </div>
      </header>

      <nav className="glass flex rounded-2xl p-1 shrink-0" role="tablist" aria-label="Popup sections" onKeyDown={onTablistKeyDown}>
        {TABS.map((t) => (
          <button
            key={t}
            ref={(el) => {
              tabRefs.current[t] = el;
            }}
            role="tab"
            id={`tab-${t.toLowerCase()}`}
            aria-selected={tab === t}
            aria-controls={TAB_PANEL_IDS[t]}
            tabIndex={tab === t ? 0 : -1}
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
        {tab === 'Improve' && (
          <div role="tabpanel" id={TAB_PANEL_IDS.Improve} aria-labelledby="tab-improve">
            <Improve onOpenSettings={() => setTab('Settings')} />
          </div>
        )}
        <Suspense fallback={<div className="p-4 text-[12px] text-white/50">Loading…</div>}>
          {tab === 'Usage' && (
            <div role="tabpanel" id={TAB_PANEL_IDS.Usage} aria-labelledby="tab-usage">
              <Usage onOpenSettings={() => setTab('Settings')} />
            </div>
          )}
          {tab === 'Handoff' && (
            <div role="tabpanel" id={TAB_PANEL_IDS.Handoff} aria-labelledby="tab-handoff">
              <Handoff onOpenSettings={() => setTab('Settings')} />
            </div>
          )}
          {tab === 'Settings' && (
            <div role="tabpanel" id={TAB_PANEL_IDS.Settings} aria-labelledby="tab-settings">
              <Settings />
            </div>
          )}
        </Suspense>
      </main>

      <footer className="flex items-center justify-between border-t border-white/10 pt-2 text-[10.5px] text-white/45 shrink-0">
        <span>100% Free · No login</span>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => browser.tabs.create({ url: getActiveSupportUrl() })}
            className="hover:text-emerald-300 transition cursor-pointer"
          >
            ♥ Support
          </button>
          <button
            type="button"
            onClick={() => browser.tabs.create({ url: SUPPORT_CONFIG.GITHUB_REPO_URL })}
            className="hover:text-white transition cursor-pointer"
          >
            GitHub ↗
          </button>
        </div>
      </footer>
    </div>
  );
}
