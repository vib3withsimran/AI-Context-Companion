import { useEffect, useState } from 'react';
import { Btn, Card, Muted, useFlash } from '../ui';
import { activeProvider, askTab } from '@/lib/tab';
import { getSettings } from '@/lib/storage';
import { improvePrompt, type ImproveResult } from '@/lib/improve';
import { browser } from '#imports';
import type { ImprovePreset, ProviderId } from '@/lib/types';

  const PRESETS: { id: ImprovePreset; label: string }[] = [
    { id: 'clear', label: 'Clear' },
    { id: 'code', label: 'Code' },
    { id: 'structured', label: 'Structured' },
    { id: 'concise', label: 'Concise' },
  ];

  export default function Improve({ onOpenSettings }: { onOpenSettings?: () => void }) {
    const [text, setText] = useState('');
    const [originalInput, setOriginalInput] = useState('');
    const [preset, setPreset] = useState<ImprovePreset>('clear');
    const [targetProvider, setTargetProvider] = useState<ProviderId | undefined>(undefined);
    const [result, setResult] = useState<ImproveResult | null>(null);
    const [view, setView] = useState<'improved' | 'compare'>('improved');
    const [busy, setBusy] = useState(false);
    const [err, setErr] = useState('');
    const [flash, setFlash] = useFlash();

    useEffect(() => {
      activeProvider().then((p) => {
        if (p) setTargetProvider(p);
      });
      getSettings().then((s) => {
        if (s.improvePreset) setPreset(s.improvePreset);
      });
    }, []);

    const pull = async () => {
      const r = await askTab<{ text: string }>('GET_INPUT');
      if (!r) return setErr('Open a supported AI tab (reload it once after installing).');
      setErr('');
      setText(r.text);
    };

    const run = async () => {
      setBusy(true);
      setErr('');
      try {
      const settings = await getSettings();
      const r = await improvePrompt(text, settings, { preset, targetProvider });
      setOriginalInput(text);
      setResult(r);
      setView('improved');
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  const insert = async () => {
    if (!result) return;
    const r = await askTab<{ ok: boolean }>('SET_INPUT', { text: result.text });
    setFlash(r?.ok ? 'Inserted into chat' : 'No chat box found');
  };

  const tokenDelta = result ? result.afterTokens - result.beforeTokens : 0;
  const formatLabel =
    result?.targetFormat === 'claude_xml'
      ? 'Claude XML'
      : result?.targetFormat === 'markdown'
        ? 'Markdown'
        : 'Clean Prose';

  return (
    <div className="flex flex-col gap-3">
        <Card className="flex flex-col gap-2.5">
          <textarea
            className="field h-24 resize-none"
            placeholder="Paste a prompt, or pull the one you're typing"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />

          <div className="flex items-center gap-1.5 flex-wrap">
            {PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPreset(p.id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition border ${preset === p.id
                    ? 'bg-indigo-500/25 text-indigo-200 border-indigo-400/40'
                    : 'bg-white/5 text-white/60 border-white/10 hover:text-white/85'
                  }`}
              >
                {p.label}
              </button>
            ))}
            {targetProvider && (
              <span className="ml-auto text-[10px] text-white/45 capitalize">
                For {targetProvider}
              </span>
            )}
          </div>

          <div className="flex gap-2">
            <Btn onClick={pull} className="flex-1">Pull from page</Btn>
            <Btn variant="primary" onClick={run} disabled={!text.trim() || busy} className="flex-1">
              {busy ? 'Improving…' : 'Improve'}
            </Btn>
          </div>
        </Card>

        {result?.fallbackReason && (
          <p role="status" className="text-xs text-amber-300">{result.fallbackReason} Used local rules.</p>
        )}
        {err && <Muted className="text-rose-300">{err}</Muted>}

            {result && (
              <Card className="flex flex-col gap-2.5">
                {/* Header + View Toggle */}
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-white/80">
                    {result.mode === 'ai' ? `✨ ${result.providerUsed}` : '⚡ Local Rewrite'} · {formatLabel}
                  </span>
                  <div className="flex rounded-lg bg-white/5 p-0.5 border border-white/10">
                    <button
                      type="button"
                      onClick={() => setView('improved')}
                      className={`px-2 py-0.5 rounded-md text-[10px] font-medium transition ${view === 'improved' ? 'bg-white/15 text-white' : 'text-white/50'
                        }`}
                    >
                      Improved
                    </button>
                    <button
                      type="button"
                      onClick={() => setView('compare')}
                      className={`px-2 py-0.5 rounded-md text-[10px] font-medium transition ${view === 'compare' ? 'bg-white/15 text-white' : 'text-white/50'
                        }`}
                    >
                      Before / After
                    </button>
                  </div>
                </div>

                {view === 'improved' ? (
                  <p className="whitespace-pre-wrap text-[12.5px] leading-relaxed text-white/90 bg-black/20 rounded-xl p-2.5 border border-white/10">
                    {result.text}
                  </p>
                ) : (
                  <div className="flex flex-col gap-2 text-[11.5px]">
                    <div className="rounded-xl p-2 bg-rose-500/10 border border-rose-400/20">
                      <div className="text-[10px] font-semibold uppercase tracking-wide text-rose-300 mb-1">Before</div>
                      <p className="whitespace-pre-wrap text-white/70 leading-snug">{originalInput}</p>
                    </div>
                    <div className="rounded-xl p-2 bg-emerald-500/10 border border-emerald-400/20">
                      <div className="text-[10px] font-semibold uppercase tracking-wide text-emerald-300 mb-1">After</div>
                      <p className="whitespace-pre-wrap text-white/90 leading-snug">{result.text}</p>
                    </div>
                  </div>
                )}

                {/* 2-3 Line Clear Explanation */}
                <div className="rounded-xl bg-white/5 border border-white/10 p-2.5 space-y-1">
                  <div className="flex items-center justify-between text-[10.5px] text-white/75 font-medium">
                    <span>Clarity: {result.beforeScore} → {result.afterScore}</span>
                    <span>
                      {result.beforeTokens} → {result.afterTokens} tok
                      {tokenDelta !== 0 ? ` (${tokenDelta > 0 ? `+${tokenDelta}` : tokenDelta})` : ''}
                    </span>
                  </div>
                  {result.redactedCount > 0 && (
                    <div className="text-[10.5px] text-emerald-300 font-medium">
                      🛡️ {result.redactedCount} secret{result.redactedCount > 1 ? 's' : ''} scrubbed before sending
                    </div>
                  )}
                  <ul className="text-[10.5px] text-white/60 leading-snug space-y-0.5 list-disc list-inside">
                    {result.changes.map((c, i) => (
                      <li key={i}>{c}</li>
                    ))}
                  </ul>
                </div>

                <div className="flex items-center gap-2">
                  <Btn
                    onClick={async () => {
                      await navigator.clipboard.writeText(result.text);
                      setFlash('Copied');
                    }}
                    className="flex-1"
                  >
                    Copy
                  </Btn>
                  <Btn onClick={insert} className="flex-1">Insert in chat</Btn>
                </div>

                {flash && <Muted>{flash}</Muted>}

                {/* Local Mode BYOK / Pro Nudge */}
                {result.mode === 'local' && (
                  <div className="rounded-xl bg-indigo-500/10 border border-indigo-400/25 p-2.5 flex flex-col gap-1.5">
                    <p className="text-[10.5px] text-indigo-100/85 leading-snug">
                      Cleaned locally. Not happy with this rewrite? Add your own free BYOK key (Groq / Gemini / OpenAI / Anthropic ) in Settings or upgrade to Pro.
                    </p>
                    <div className="flex items-center gap-2">
                      {onOpenSettings && (
                        <button
                          type="button"
                          onClick={onOpenSettings}
                          className="text-[10.5px] font-semibold text-indigo-300 hover:text-indigo-200 underline cursor-pointer"
                        >
                          Open Settings (BYOK)
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => browser.tabs.create({ url: 'https://ai-context-companion.vercel.app/#pricing' })}
                        className="text-[10.5px] font-semibold text-amber-300 hover:text-amber-200 underline cursor-pointer"
                      >
                        ⚡ Upgrade Pro
                      </button>
                    </div>
                  </div>
                )}
              </Card>
            )}
          </div>
        );
}
