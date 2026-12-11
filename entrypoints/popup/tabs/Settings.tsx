import { disableStreamReader, enableStreamReader } from '@/lib/stream-permission';
import { useEffect, useState } from 'react';
import { Btn, Card, Muted, useFlash, useItem } from '../ui';
import { DEFAULT_SETTINGS, settingsItem } from '@/lib/storage';
import { PROVIDERS, PROVIDER_IDS } from '@/lib/providers';
import { SUPPORT_CONFIG } from '@/lib/support';
import { testKeyConnection } from '@/lib/llm';
import { browser } from '#imports';
import type { LLMProvider } from '@/lib/types';

const LLM_OPTIONS: { id: LLMProvider; name: string; tag: string; defaultModel: string }[] = [
  { id: 'local', name: 'Local Heuristics', tag: '₹0 / Zero Key', defaultModel: '' },
  { id: 'gemini', name: 'Google Gemini', tag: 'Free Tier', defaultModel: 'gemini-2.5-flash' },
  { id: 'groq', name: 'Groq (Llama 3.3 70B)', tag: 'Ultra-Fast', defaultModel: 'llama-3.3-70b-versatile' },
  { id: 'openai', name: 'OpenAI (GPT-4o mini)', tag: 'BYOK', defaultModel: 'gpt-4o-mini' },
  { id: 'anthropic', name: 'Anthropic (Claude 4.5)', tag: 'BYOK', defaultModel: 'claude-haiku-4-5-20251001' },
];

export default function Settings() {
  const [s, setS] = useItem(settingsItem, DEFAULT_SETTINGS);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [testing, setTesting] = useState(false);
  const [showFeedback, setShowFeedback] = useState(false);
  const [feedbackText, setFeedbackText] = useState('');
  const [feedbackMsg, setFeedbackMsg] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [flash, setFlash] = useFlash();

  const limit = (p: keyof typeof s.limits) => ({ ...DEFAULT_SETTINGS.limits[p], ...s.limits?.[p] });
  const setLimit = (p: keyof typeof s.limits, k: 'messages' | 'windowHours', v: number) =>
    setS({ ...s, limits: { ...s.limits, [p]: { ...limit(p), [k]: Math.max(1, v || 1) } } });

  const auth = () => {};
  const sync = () => {};
  void auth;
  void sync;
  void flash;
  void setFlash;

  const testKey = async () => {
    setTesting(true);
    setTestResult(null);
    const key =
      s.llmProvider === 'gemini'
        ? s.geminiKey
        : s.llmProvider === 'openai'
          ? s.openaiKey
          : s.llmProvider === 'groq'
            ? s.groqKey
            : s.llmProvider === 'anthropic'
              ? s.anthropicKey
              : '';
    const res = await testKeyConnection(s.llmProvider, key, s.model);
    setTestResult(res);
    setTesting(false);
  };

  const handleSendFeedback = () => {
    if (!feedbackText.trim()) return;
    const body = encodeURIComponent(feedbackText.trim());
    browser.tabs.create({ url: `${SUPPORT_CONFIG.GITHUB_REPO_URL}/issues/new?body=${body}` });
    setFeedbackMsg('Opened GitHub Issues in a new tab.');
    setFeedbackText('');
  };

  return (
    <div className="flex flex-col gap-3">
      {/* AI Engine & Multi-Model BYOK */}
      <Card className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[13px] font-medium">AI Summarization Engine</span>
          <span className="text-[11px] text-white/50">BYOK / Local</span>
        </div>

        <div className="relative">
          <button
            type="button"
            onClick={() => setDropdownOpen(!dropdownOpen)}
            className="w-full flex items-center justify-between rounded-xl bg-[#14162a] border border-white/15 px-3 py-2 text-[12px] font-medium text-slate-100 outline-none hover:border-indigo-400/50 hover:bg-[#1a1d36] transition shadow-sm"
          >
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-indigo-400 shadow-[0_0_8px_rgba(129,140,248,0.8)]" />
              <span>{LLM_OPTIONS.find((o) => o.id === s.llmProvider)?.name || 'Select Engine'}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] text-indigo-300/80 bg-indigo-500/15 border border-indigo-500/25 px-1.5 py-0.5 rounded-md">
                {LLM_OPTIONS.find((o) => o.id === s.llmProvider)?.tag}
              </span>
              <span className="text-[10px] text-white/50">{dropdownOpen ? '▲' : '▼'}</span>
            </div>
          </button>

          {dropdownOpen && (
            <div className="absolute top-full left-0 right-0 mt-1.5 z-50 rounded-xl border border-white/20 bg-[#16182e] shadow-2xl overflow-hidden backdrop-blur-2xl">
              {LLM_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setS({ ...s, llmProvider: opt.id, model: opt.defaultModel || s.model });
                    setTestResult(null);
                    setDropdownOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2.5 text-left text-[12px] transition border-b border-white/5 last:border-b-0 ${s.llmProvider === opt.id
                      ? 'bg-indigo-600/30 text-white font-semibold'
                      : 'text-slate-200 hover:bg-white/10 hover:text-white'
                    }`}
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${s.llmProvider === opt.id ? 'bg-indigo-400' : 'bg-transparent'
                        }`}
                    />
                    <span>{opt.name}</span>
                  </div>
                  <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-white/10 text-white/70">
                    {opt.tag}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {s.llmProvider === 'gemini' && (
          <div className="flex flex-col gap-1.5">
            <input
              className="field"
              type="password"
              placeholder="Gemini API Key (AIzaSy...)"
              aria-label="Gemini API Key"
              value={s.geminiKey}
              onChange={(e) => setS({ ...s, geminiKey: e.target.value.trim() })}
            />
            <input
              className="field"
              placeholder="Model (e.g. gemini-1.5-flash)"
              aria-label="Model"
              value={s.model}
              onChange={(e) => setS({ ...s, model: e.target.value.trim() })}
            />
            <Muted>Free API keys available at aistudio.google.com without credit card.</Muted>
          </div>
        )}

        {s.llmProvider === 'groq' && (
          <div className="flex flex-col gap-1.5">
            <input
              className="field"
              type="password"
              placeholder="Groq API Key (gsk_...)"
              aria-label="Groq API Key"
              value={s.groqKey}
              onChange={(e) => setS({ ...s, groqKey: e.target.value.trim() })}
            />
            <input
              className="field"
              placeholder="Model (e.g. llama-3.3-70b-versatile)"
              aria-label="Model"
              value={s.model}
              onChange={(e) => setS({ ...s, model: e.target.value.trim() })}
            />
            <Muted>Ultra-fast inference. Free API keys available at console.groq.com.</Muted>
          </div>
        )}

        {s.llmProvider === 'openai' && (
          <div className="flex flex-col gap-1.5">
            <input
              className="field"
              type="password"
              placeholder="OpenAI API Key (sk-...)"
              aria-label="OpenAI API Key"
              value={s.openaiKey}
              onChange={(e) => setS({ ...s, openaiKey: e.target.value.trim() })}
            />
            <input
              className="field"
              placeholder="Model (e.g. gpt-4o-mini)"
              aria-label="Model"
              value={s.model}
              onChange={(e) => setS({ ...s, model: e.target.value.trim() })}
            />
          </div>
        )}

        {s.llmProvider === 'anthropic' && (
          <div className="flex flex-col gap-1.5">
            <input
              className="field"
              type="password"
              placeholder="Anthropic API Key (sk-ant-...)"
              aria-label="Anthropic API Key"
              value={s.anthropicKey}
              onChange={(e) => setS({ ...s, anthropicKey: e.target.value.trim() })}
            />
            <input
              className="field"
              placeholder="Model (e.g. claude-3-5-haiku-latest)"
              aria-label="Model"
              value={s.model}
              onChange={(e) => setS({ ...s, model: e.target.value.trim() })}
            />
          </div>
        )}

        {s.llmProvider === 'local' && (
          <Muted>
            Local heuristics run 100% offline inside your browser. No API keys or external requests.
          </Muted>
        )}

        {s.llmProvider !== 'local' && (
          <div className="flex items-center gap-2 pt-1">
            <Btn onClick={testKey} disabled={testing} className="flex-1 !py-1 text-[11px]">
              {testing ? 'Testing…' : 'Test Key Connection'}
            </Btn>
          </div>
        )}

        {testResult && (
          <div
            className={`rounded-lg p-2 text-[11px] ${testResult.ok
                ? 'border border-emerald-500/30 bg-emerald-500/15 text-emerald-200'
                : 'border border-rose-500/30 bg-rose-500/15 text-rose-200'
              }`}
          >
            {testResult.ok ? '✓ ' : '✕ '}
            {testResult.message}
          </div>
        )}
      </Card>

      {/* Threshold, Notifications & Provider Limits */}
      <Card className="flex flex-col gap-2">
        <div className="flex justify-between text-[13px]">
          <span>Usage alert threshold</span>
          <span className="text-white/60">{Math.round(s.threshold * 100)}%</span>
        </div>
        <input
          type="range"
          min={50}
          max={100}
          step={5}
          aria-label="Usage alert threshold"
          value={Math.round(s.threshold * 100)}
          onChange={(e) => setS({ ...s, threshold: Number(e.target.value) / 100 })}
        />
        <label className="flex items-center justify-between pt-1 text-[12px] text-white/75">
          <span>Enable threshold &amp; 0% reset notifications</span>
          <input
            type="checkbox"
            checked={s.notificationsEnabled !== false}
            onChange={(e) => setS({ ...s, notificationsEnabled: e.target.checked })}
          />
        </label>
        <details className="mt-1">
          <summary className="cursor-pointer text-[12px] text-white/50 hover:text-white/80">
            Provider limits (estimates)
          </summary>
          <div className="mt-2 flex flex-col gap-1.5">
            {PROVIDER_IDS.map((p) => (
              <div key={p} className="flex items-center gap-2 text-[12px]">
                <span className="w-20 text-white/70">{PROVIDERS[p].name}</span>
                <input
                  className="field !w-16 !py-1"
                  type="number"
                  aria-label={`${PROVIDERS[p].name} message limit`}
                  value={limit(p).messages}
                  onChange={(e) => setLimit(p, 'messages', Number(e.target.value))}
                />
                <span className="text-white/40">msgs /</span>
                <input
                  className="field !w-14 !py-1"
                  type="number"
                  aria-label={`${PROVIDERS[p].name} limit window hours`}
                  value={limit(p).windowHours}
                  onChange={(e) => setLimit(p, 'windowHours', Number(e.target.value))}
                />
                <span className="text-white/40">h</span>
              </div>
            ))}
          </div>
        </details>
      </Card>

      {/* In-Chat Floating Pill Toggle */}
      <label className="flex items-center justify-between px-1 text-[12px] text-white/70">
        <span>Show in-chat floating quick-handoff pill</span>
        <input
          type="checkbox"
          checked={s.showFloatingPill !== false}
          onChange={(e) => setS({ ...s, showFloatingPill: e.target.checked })}
        />
      </label>

      <label className="flex items-center justify-between px-1 text-[12px] text-white/70" title="Automatically reads your Claude usage quota using your active claude.ai session">
        <span>Auto-sync Claude usage via active session</span>
        <input
          type="checkbox"
          checked={!!s.claudeEndpointOptIn}
          onChange={(e) => setS({ ...s, claudeEndpointOptIn: e.target.checked })}
        />
      </label>

      <label className="flex items-center justify-between px-1 text-[12px] text-white/70" title="Opt-in: reads only numeric limit values from Claude replies in memory (never stores prompts or reply text). Asks for the optional scripting permission.">
        <span>Read Claude limits from replies (asks for permission)</span>
        <input
          type="checkbox"
          checked={!!s.claudeStreamOptIn}
          onChange={async (e) => {
            if (e.target.checked) {
              // Must run inside this click: the browser permission prompt needs a user gesture
              await enableStreamReader(s);
            } else {
              await disableStreamReader(s);
            }
          }}
        />
      </label>

      {/* 100% Free & Open Source About Card */}
      <Card className="flex flex-col gap-2 border border-emerald-500/25 bg-emerald-950/15">
        <div className="flex items-center justify-between">
          <span className="text-[13px] font-semibold text-white">100% Free &amp; Open Source</span>
          <a
            href={SUPPORT_CONFIG.GITHUB_REPO_URL}
            target="_blank"
            rel="noreferrer"
            className="text-[11px] font-medium text-emerald-300 hover:text-emerald-200 underline underline-offset-2"
          >
            GitHub (MIT) ↗
          </a>
        </div>
        <p className="text-[11px] text-white/65 leading-relaxed">
          All features are free forever with no login required. Everything stays locally in your browser.
        </p>
      </Card>

      {/* Anonymous Diagnostics */}
      <label className="flex items-center justify-between px-1 text-[12px] text-white/50">
        Share anonymous usage diagnostics (never chats)
        <input
          type="checkbox"
          checked={s.analytics}
          onChange={(e) => setS({ ...s, analytics: e.target.checked })}
        />
      </label>

      {/* Discreet Feedback & Contact Section */}
      <div className="mt-1 flex flex-col items-center border-t border-white/5 pt-2">
        <button
          type="button"
          onClick={() => setShowFeedback(!showFeedback)}
          className="text-[11px] text-white/40 transition hover:text-white/70 underline underline-offset-2"
        >
          {showFeedback ? 'Hide feedback form' : 'Contact us · Give us feedback'}
        </button>

        {showFeedback && (
          <div className="mt-2 flex w-full flex-col gap-2 rounded-xl border border-white/10 bg-white/5 p-2.5">
            <span className="text-[11px] text-white/70">
              Share your thoughts, suggestions, or bug reports with our team:
            </span>
            <textarea
              className="field h-20 resize-none text-[11px]"
              placeholder="What can we improve? Encountered any issues?"
              aria-label="Feedback message"
              value={feedbackText}
              onChange={(e) => setFeedbackText(e.target.value)}
            />
            <Btn
              variant="primary"
              onClick={handleSendFeedback}
              disabled={!feedbackText.trim()}
              className="!py-1 text-[11px]"
            >
              Open GitHub Issue
            </Btn>
            {feedbackMsg && <p className="text-[10px] text-emerald-300">{feedbackMsg}</p>}
            <p className="pt-1 text-[10px] text-white/40">
              For direct queries:{' '}
              <a
                href="mailto:mssimran54321@gmail.com?subject=AI%20Context%20Companion%20Query"
                className="text-sky-300/80 hover:underline"
              >
                mssimran54321@gmail.com
              </a>
            </p>
          </div>
        )}
      </div>

      {/* Coding Handoff Overrides (Phase C/D) */}
      <Card className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <span className="text-[13px] font-medium">Coding Handoff</span>
          <span className="text-[10px] text-white/50">Approx. Budgets</span>
        </div>

        <label className="flex items-start justify-between gap-2 text-[11px] text-white/80 cursor-pointer">
          <span>
            <span className="block">Coding mode (auto-capture on all AI sites)</span>
            <span className="block text-[10px] text-white/50">
              Default: auto-snapshots on claude.ai only; other sites capture on manual click.
            </span>
          </span>
          <input
            type="checkbox"
            checked={!!s.codingMode}
            onChange={(e) => setS({ ...s, codingMode: e.target.checked })}
          />
        </label>

        <label className="flex items-center justify-between gap-2 text-[11px] text-white/80 cursor-pointer">
          <span>Experimental: Attach as .md file</span>
          <input
            type="checkbox"
            checked={!!s.attachMdExperimental}
            onChange={(e) => setS({ ...s, attachMdExperimental: e.target.checked })}
          />
        </label>

        <div className="grid grid-cols-2 gap-1.5 pt-1">
          {(['claude', 'chatgpt', 'gemini', 'deepseek'] as const).map((pid) => (
            <label key={pid} className="flex items-center justify-between gap-1 rounded-lg bg-white/5 px-2 py-1 text-[10.5px] text-white/75">
              <span className="capitalize">{pid}</span>
              <input
                type="number"
                min={1000}
                step={1000}
                placeholder="Auto"
                value={s.codingBudgets?.[pid] ?? ''}
                onChange={(e) => {
                  const raw = e.target.value ? Number(e.target.value) : undefined;
                  const next = { ...(s.codingBudgets ?? {}) };
                  if (raw && Number.isFinite(raw) && raw >= 1000) next[pid] = raw;
                  else delete next[pid];
                  setS({ ...s, codingBudgets: next });
                }}
                className="w-16 rounded bg-black/30 px-1.5 py-0.5 text-right text-[10.5px] text-white border border-white/10"
              />
            </label>
          ))}
        </div>
      </Card>

      {/* Official Legal & Privacy Links */}
      <div className="flex items-center justify-center gap-3 pt-1 pb-1 text-[11px] text-white/40">
        <a
          href="https://ai-context-companion.vercel.app/privacy"
          target="_blank"
          rel="noreferrer"
          className="hover:text-white/70 underline underline-offset-2"
        >
          Privacy Policy
        </a>
        <span>·</span>
        <a
          href="https://ai-context-companion.vercel.app/terms"
          target="_blank"
          rel="noreferrer"
          className="hover:text-white/70 underline underline-offset-2"
        >
          Terms of Service
        </a>
      </div>
    </div>
  );
}
