import { useState } from 'react';
import Improve from './tabs/Improve';
import Usage from './tabs/Usage';
import Handoff from './tabs/Handoff';
import Settings from './tabs/Settings';

const TABS = ['Improve', 'Usage', 'Handoff', 'Settings'] as const;
type Tab = (typeof TABS)[number];

export default function App() {
  const [tab, setTab] = useState<Tab>('Improve');

  return (
    <div className="flex h-full w-full max-h-[580px] flex-col p-3.5 gap-2.5 overflow-hidden">
      <header className="flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-gradient-to-br from-indigo-300 to-pink-300" />
          <h1 className="text-[14px] font-semibold tracking-tight">Context Companion</h1>
        </div>
        <span className="text-[11px] text-white/40">Never lose your workflow</span>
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

      <main className="flex-1 min-h-0 overflow-y-auto pr-1 pb-2">
        {tab === 'Improve' && <Improve />}
        {tab === 'Usage' && <Usage />}
        {tab === 'Handoff' && <Handoff />}
        {tab === 'Settings' && <Settings />}
      </main>
    </div>
  );
}
