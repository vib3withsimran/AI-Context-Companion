import { useEffect, useState } from 'react';
import { Btn, Card, Muted, useFlash, useItem } from '../ui';
import { DEFAULT_SETTINGS, handoffsItem, settingsItem } from '@/lib/storage';
import { PROVIDERS, PROVIDER_IDS } from '@/lib/providers';
import { supabase, syncHandoffs } from '@/lib/supabase';
import type { Handoff } from '@/lib/types';

export default function Settings() {
  const [s, setS] = useItem(settingsItem, DEFAULT_SETTINGS);
  const [handoffs, setHandoffs] = useItem<Handoff[]>(handoffsItem, []);
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [user, setUser] = useState<string | null>(null);
  const [flash, setFlash] = useFlash();

  useEffect(() => { supabase?.auth.getUser().then(({ data }) => setUser(data.user?.email ?? null)); }, []);

  const limit = (p: keyof typeof s.limits) => ({ ...DEFAULT_SETTINGS.limits[p], ...s.limits?.[p] });
  const setLimit = (p: keyof typeof s.limits, k: 'messages' | 'windowHours', v: number) =>
    setS({ ...s, limits: { ...s.limits, [p]: { ...limit(p), [k]: Math.max(1, v || 1) } } });

  const auth = async (mode: 'in' | 'up') => {
    if (!supabase) return;
    const fn = mode === 'in' ? supabase.auth.signInWithPassword : supabase.auth.signUp;
    const { data, error } = await fn.call(supabase.auth, { email, password: pw });
    if (error) return setFlash(error.message);
    setUser(data.user?.email ?? null);
    setFlash(mode === 'up' ? 'Check your email to confirm' : 'Signed in');
  };

  const sync = async () => {
    try { setHandoffs(await syncHandoffs(handoffs)); setFlash('Synced'); } catch (e: any) { setFlash(e.message); }
  };

  return (
    <div className="flex flex-col gap-3">
      <Card className="flex flex-col gap-2">
        <div className="flex justify-between text-[13px]"><span>Warn me at</span><span className="text-white/60">{Math.round(s.threshold * 100)}%</span></div>
        <input type="range" min={50} max={100} step={5} value={Math.round(s.threshold * 100)} onChange={(e) => setS({ ...s, threshold: Number(e.target.value) / 100 })} />
        <details className="mt-1">
          <summary className="cursor-pointer text-[12px] text-white/50 hover:text-white/80">Provider limits (estimates)</summary>
          <div className="mt-2 flex flex-col gap-1.5">
            {PROVIDER_IDS.map((p) => (
              <div key={p} className="flex items-center gap-2 text-[12px]">
                <span className="w-20 text-white/70">{PROVIDERS[p].name}</span>
                <input className="field !w-16 !py-1" type="number" value={limit(p).messages} onChange={(e) => setLimit(p, 'messages', Number(e.target.value))} />
                <span className="text-white/40">msgs /</span>
                <input className="field !w-14 !py-1" type="number" value={limit(p).windowHours} onChange={(e) => setLimit(p, 'windowHours', Number(e.target.value))} />
                <span className="text-white/40">h</span>
              </div>
            ))}
          </div>
        </details>
      </Card>

      <Card className="flex flex-col gap-2">
        <span className="text-[13px]">Anthropic API key <span className="text-white/40">(optional)</span></span>
        <input className="field" type="password" placeholder="sk-ant-…" value={s.anthropicKey} onChange={(e) => setS({ ...s, anthropicKey: e.target.value.trim() })} />
        <input className="field" placeholder="Model" value={s.model} onChange={(e) => setS({ ...s, model: e.target.value.trim() })} />
        <Muted>Used only to improve prompts and write handoffs. Stored on this device, sent only to Anthropic.</Muted>
      </Card>

      <Card className="flex flex-col gap-2">
        <span className="text-[13px]">Account</span>
        {!supabase ? (
          <Muted>Sync is off. Add Supabase keys to .env to enable sign-in.</Muted>
        ) : user ? (
          <>
            <Muted>{user}</Muted>
            <div className="flex gap-2">
              <Btn className="flex-1" onClick={sync}>Sync handoffs</Btn>
              <Btn className="flex-1" onClick={async () => { await supabase!.auth.signOut(); setUser(null); }}>Sign out</Btn>
            </div>
          </>
        ) : (
          <>
            <input className="field" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
            <input className="field" type="password" placeholder="Password" value={pw} onChange={(e) => setPw(e.target.value)} />
            <div className="flex gap-2">
              <Btn variant="primary" className="flex-1" onClick={() => auth('in')}>Sign in</Btn>
              <Btn className="flex-1" onClick={() => auth('up')}>Create account</Btn>
            </div>
          </>
        )}
        {flash && <Muted>{flash}</Muted>}
      </Card>

      <label className="flex items-center justify-between px-1 text-[12px] text-white/60">
        Share anonymous usage stats (never your chats)
        <input type="checkbox" checked={s.analytics} onChange={(e) => setS({ ...s, analytics: e.target.checked })} />
      </label>
    </div>
  );
}
