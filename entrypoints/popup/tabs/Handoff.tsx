import { useState } from 'react';
import { Btn, Card, Muted, useFlash, useItem } from '../ui';
import { askTab } from '@/lib/tab';
import { getSettings, handoffsItem, pendingItem } from '@/lib/storage';
import { buildHandoff } from '@/lib/handoff';
import { PROVIDERS, PROVIDER_IDS } from '@/lib/providers';
import { browser } from '#imports';
import { track } from '@/lib/analytics';
import type { Conversation, Handoff as H, ProviderId } from '@/lib/types';

export default function Handoff() {
  const [text, setText] = useState('');
  const [conv, setConv] = useState<Conversation | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [flash, setFlash] = useFlash();
  const [history, setHistory] = useItem<H[]>(handoffsItem, []);

  const capture = async () => {
    setBusy(true);
    setErr('');
    try {
      const c = await askTab<Conversation>('GET_CONVERSATION');
      if (!c || !c.messages.length)
        throw new Error('No conversation found. Open a chat on Claude, ChatGPT, or Gemini (reload tab once after installing).');
      setConv(c);
      const r = await buildHandoff(c, await getSettings());
      setText(r.text);
      track('handoff_generated', { mode: r.mode, provider: c.provider });
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    const title = text.split('\n')[0].replace(/^#\s*(Context handoff:)?\s*/i, '') || 'Handoff';
    await setHistory(
      [
        {
          id: crypto.randomUUID(),
          title,
          provider: conv?.provider ?? null,
          content: text,
          createdAt: Date.now(),
        },
        ...history,
      ].slice(0, 50),
    );
    setFlash('Saved');
  };

  const transfer = async (to: ProviderId) => {
    await pendingItem.setValue({ provider: to, text, expires: Date.now() + 120_000 });
    await navigator.clipboard.writeText(text).catch(() => {});
    await browser.tabs.create({ url: PROVIDERS[to].newUrl });
    track('handoff_transferred', { to });
  };

  return (
    <div className="flex flex-col gap-3">
      <Btn variant="primary" onClick={capture} disabled={busy}>
        {busy ? 'Reading chat…' : 'Capture this chat'}
      </Btn>
      {err && <Muted className="text-rose-300">{err}</Muted>}

      {conv?.limitWarning?.detected && (
        <div className="rounded-xl border border-amber-400/30 bg-amber-500/15 p-2.5 text-amber-200">
          <div className="flex items-center gap-1.5 font-medium text-[12px]">
            <span>⚠️</span>
            <span>{conv.limitWarning.message}</span>
          </div>
          {conv.limitWarning.resetsIn && (
            <p className="mt-0.5 text-[11px] text-amber-300/80">{conv.limitWarning.resetsIn}</p>
          )}
        </div>
      )}

      {text && (
        <Card className="flex flex-col gap-2">
          <textarea
            className="field h-44 resize-none font-mono text-[12px] leading-relaxed"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <div className="flex gap-2">
            <Btn
              className="flex-1"
              onClick={async () => {
                await navigator.clipboard.writeText(text);
                setFlash('Copied');
              }}
            >
              Copy
            </Btn>
            <Btn className="flex-1" onClick={save}>
              Save
            </Btn>
          </div>
          <Muted>{flash || 'Continue in another tool. Context is copied and auto-inserted.'}</Muted>
          <div className="flex flex-wrap gap-1.5">
            {PROVIDER_IDS.filter((p) => p !== conv?.provider).map((p) => (
              <button
                key={p}
                onClick={() => transfer(p)}
                className="rounded-full border border-white/12 bg-white/8 px-2.5 py-1 text-[12px] text-white/80 transition hover:bg-white/18"
              >
                {PROVIDERS[p].name}
              </button>
            ))}
          </div>
        </Card>
      )}

      {history.length > 0 && (
        <Card className="flex flex-col gap-1.5">
          <span className="text-[12px] text-white/50">Saved handoffs</span>
          {history.slice(0, 6).map((h) => (
            <div key={h.id} className="flex items-center justify-between gap-2">
              <button
                className="min-w-0 text-left"
                onClick={() => {
                  setText(h.content);
                  setConv(null);
                }}
              >
                <p className="truncate text-[13px] hover:text-white">{h.title}</p>
                <Muted>{new Date(h.createdAt).toLocaleDateString()}</Muted>
              </button>
              <button
                aria-label="Delete"
                className="text-white/30 hover:text-rose-300"
                onClick={() => setHistory(history.filter((x) => x.id !== h.id))}
              >
                ✕
              </button>
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}
