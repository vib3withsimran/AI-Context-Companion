import { useState } from 'react';
import { Btn, Card, Muted, useFlash } from '../ui';
import { askTab } from '@/lib/tab';
import { getSettings } from '@/lib/storage';
import { improvePrompt } from '@/lib/improve';
import { track } from '@/lib/analytics';

export default function Improve() {
  const [text, setText] = useState('');
  const [out, setOut] = useState('');
  const [mode, setMode] = useState<'ai' | 'local' | ''>('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [flash, setFlash] = useFlash();

  const pull = async () => {
    const r = await askTab<{ text: string }>('GET_INPUT');
    if (!r) return setErr('Open a supported AI tab (reload it once after installing).');
    setErr(''); setText(r.text);
  };

  const run = async () => {
    setBusy(true); setErr('');
    try {
      const r = await improvePrompt(text, await getSettings());
      setOut(r.text); setMode(r.mode);
      track('prompt_improved', { mode: r.mode });
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  };

  const insert = async () => {
    const r = await askTab<{ ok: boolean }>('SET_INPUT', { text: out });
    setFlash(r?.ok ? 'Inserted into chat' : 'No chat box found');
  };

  return (
    <div className="flex flex-col gap-3">
      <Card className="flex flex-col gap-2">
        <textarea className="field h-28 resize-none" placeholder="Paste a prompt, or pull the one you're typing" value={text} onChange={(e) => setText(e.target.value)} />
        <div className="flex gap-2">
          <Btn onClick={pull} className="flex-1">Pull from page</Btn>
          <Btn variant="primary" onClick={run} disabled={!text.trim() || busy} className="flex-1">{busy ? 'Improving…' : 'Improve'}</Btn>
        </div>
      </Card>

      {err && <Muted className="text-rose-300">{err}</Muted>}

      {out && (
        <Card className="flex flex-col gap-2">
          <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-white/90">{out}</p>
          <div className="flex items-center gap-2">
            <Btn onClick={async () => { await navigator.clipboard.writeText(out); setFlash('Copied'); }} className="flex-1">Copy</Btn>
            <Btn onClick={insert} className="flex-1">Insert in chat</Btn>
          </div>
          <Muted>{flash || (mode === 'ai' ? 'Improved with your API key' : 'Cleaned locally. Add an API key in Settings for deeper rewrites.')}</Muted>
        </Card>
      )}
    </div>
  );
}
