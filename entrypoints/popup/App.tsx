import { useState } from 'react';
import Improve from './tabs/Improve';
import Usage from './tabs/Usage';
import Handoff from './tabs/Handoff';
import Settings from './tabs/Settings';
import { browser } from '#imports';

const TABS = ['Improve', 'Usage', 'Handoff', 'Settings'] as const;
type Tab = (typeof TABS)[number];

export default function App() {
  const [tab, setTab] = useState<Tab>('Improve');

  const openPricing = () => {
    browser.tabs.create({ url: 'https://ai-context-companion.vercel.app/#pricing' });
  };

  return (
    <div className="flex h-[580px] w-[380px] max-h-[580px] flex-col p-3.5 gap-2.5 overflow-hidden box-border">
      <header className="flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <img src="/icon/32.png" alt="Logo" className="size-5 rounded-md object-contain" />
          <h1 className="text-[14px] font-semibold tracking-tight">Context Companion</h1>
        </div>
        <button
          type="button"
          onClick={openPricing}
          className="flex items-center gap-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 font-semibold px-2 py-0.5 text-[10.5px] hover:bg-amber-500/25 transition cursor-pointer"
        >
          <span>⚡ Upgrade Pro</span>
        </button>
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
        {tab === 'Improve' && <Improve onOpenSettings={() => setTab('Settings')} />}
        {tab === 'Usage' && <Usage />}
        {tab === 'Handoff' && <Handoff />}
        {tab === 'Settings' && <Settings />}
      </main>
    </div>
  );
}
