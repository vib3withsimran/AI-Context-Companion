import React, { useEffect, useState } from 'react';
import ReactDOM from 'react-dom/client';
import { browser } from '#imports';
import { DEFAULT_SETTINGS, getSettings, settingsItem, streamPromptDismissedItem } from '@/lib/storage';
import { enableStreamReader, hasStreamPermission } from '@/lib/stream-permission';
import type { LLMProvider, Settings } from '@/lib/types';
import './welcome.css';

const AI_TARGETS = [
  { label: 'Claude', url: 'https://claude.ai' },
  { label: 'ChatGPT', url: 'https://chatgpt.com' },
  { label: 'Gemini', url: 'https://gemini.google.com' },
  { label: 'DeepSeek', url: 'https://chat.deepseek.com' },
];

const BYOK_PROVIDERS: Array<{
  id: Exclude<LLMProvider, 'local'>;
  label: string;
  keyField: 'geminiKey' | 'groqKey' | 'openaiKey' | 'anthropicKey';
  defaultModel: string;
  placeholder: string;
}> = [
  { id: 'gemini', label: 'Google Gemini (Free tier)', keyField: 'geminiKey', defaultModel: 'gemini-2.5-flash', placeholder: 'AIza...' },
  { id: 'groq', label: 'Groq (Llama 3.3 70B)', keyField: 'groqKey', defaultModel: 'llama-3.3-70b-versatile', placeholder: 'gsk_...' },
  { id: 'openai', label: 'OpenAI (GPT-4o mini)', keyField: 'openaiKey', defaultModel: 'gpt-4o-mini', placeholder: 'sk-...' },
  { id: 'anthropic', label: 'Anthropic (Claude Haiku 4.5)', keyField: 'anthropicKey', defaultModel: 'claude-haiku-4-5-20251001', placeholder: 'sk-ant-...' },
];

function WelcomeApp() {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [claudeSync, setClaudeSync] = useState(true);
  const [claudeStream, setClaudeStream] = useState(true);
  const [byokProvider, setByokProvider] = useState<Exclude<LLMProvider, 'local'>>('gemini');
  const [byokKey, setByokKey] = useState('');
  const [byokStatus, setByokStatus] = useState('');
  const [step2Done, setStep2Done] = useState(false);
  const [step3Done, setStep3Done] = useState(false);
  const [step4Done, setStep4Done] = useState(false);
  const [step5Done, setStep5Done] = useState(false);
  const [readerStatus, setReaderStatus] = useState('');

  useEffect(() => {
    getSettings().then((s) => {
      setSettings(s);
      setClaudeSync(s.claudeEndpointOptIn ?? true);
      setClaudeStream(s.claudeStreamOptIn ?? true);
      if (s.llmProvider !== 'local') {
        const match = BYOK_PROVIDERS.find((p) => p.id === s.llmProvider);
        if (match && s[match.keyField]) {
          setByokProvider(match.id);
          setByokStatus(`BYOK configured (${match.label}).`);
          setStep4Done(true);
        }
      }
      hasStreamPermission().then((granted) => {
        if (granted && s.claudeEndpointOptIn && s.claudeStreamOptIn) {
          setStep2Done(true);
        }
      });
    });

    const checkPin = () => {
      (browser.action as any)?.getUserSettings?.().then((u: any) => {
        if (u?.isOnToolbar === true) setStep3Done(true);
      }).catch(() => {});
    };
    checkPin();
    const iv = setInterval(checkPin, 1500);
    return () => clearInterval(iv);
  }, []);

  const activeStep = !step2Done ? 2 : !step3Done ? 3 : !step4Done ? 4 : !step5Done ? 5 : 6;

  const handleSaveClaudeUsage = async () => {
    const next: Settings = {
      ...settings,
      claudeEndpointOptIn: claudeSync,
      claudeStreamOptIn: claudeStream,
    };
    await settingsItem.setValue(next);
    await streamPromptDismissedItem.setValue(true);

    if (claudeStream) {
      const ok = await enableStreamReader(next);
      if (ok) {
        setSettings(next);
        setReaderStatus('Claude usage sync & reply reader enabled.');
      } else {
        setSettings({ ...next, claudeStreamOptIn: false });
        setReaderStatus('Session sync saved; reply reader permission was skipped.');
      }
    } else {
      setSettings(next);
      setReaderStatus(claudeSync ? 'Session sync enabled.' : 'Saved. You can enable Claude tracking anytime in Settings.');
    }
    setStep2Done(true);
  };

  const handleSaveByok = async () => {
    const trimmed = byokKey.trim();
    if (!trimmed) return;
    const providerMeta = BYOK_PROVIDERS.find((p) => p.id === byokProvider) ?? BYOK_PROVIDERS[0];
    const next: Settings = {
      ...settings,
      llmProvider: providerMeta.id,
      model: providerMeta.defaultModel,
      [providerMeta.keyField]: trimmed,
    };
    await settingsItem.setValue(next);
    setSettings(next);
    setByokStatus(`Saved ${providerMeta.label} key locally.`);
    setStep4Done(true);
  };

  return (
    <main className="wrap">
      <header className="head">
        <div className="logo">
          <img src="/icon/128.png" alt="AI Context Companion" />
        </div>
        <div>
          <h1>Welcome to AI Context Companion</h1>
          <p className="intro">
            Complete these quick steps to get set up. Each task turns green as soon as it&apos;s ready.
          </p>
        </div>
      </header>

      <ol className="steps">
        {/* Task 1: Extension installed -> Green immediately */}
        <li className="step" data-state="done">
          <span className="mark" aria-hidden="true">✓</span>
          <div className="body">
            <h2>Add the extension in your browser</h2>
            <p className="status">Installed and ready.</p>
          </div>
        </li>

        {/* Task 2: Claude Usage Tracker (both options defaulted on) */}
        <li className="step" data-state={step2Done ? 'done' : activeStep === 2 ? 'active' : 'todo'}>
          <span className="mark" aria-hidden="true">{step2Done ? '✓' : '2'}</span>
          <div className="body">
            <h2>
              Enable Claude Usage Tracker
              {activeStep === 2 && <span className="step-badge">Next step</span>}
            </h2>
            <p className="status">
              {readerStatus ||
                'Both options are enabled by default so your 5-hour & weekly Claude limits update automatically.'}
            </p>
            {!step2Done && (
              <>
                <div className="toggle-list">
                  <label className="toggle-row">
                    <span>Auto-sync Claude usage via active session</span>
                    <input
                      type="checkbox"
                      checked={claudeSync}
                      onChange={(e) => setClaudeSync(e.target.checked)}
                    />
                  </label>
                  <label className="toggle-row">
                    <span>Read Claude limits from replies (asks for permission)</span>
                    <input
                      type="checkbox"
                      checked={claudeStream}
                      onChange={(e) => setClaudeStream(e.target.checked)}
                    />
                  </label>
                </div>
                <div className="actions">
                  <button type="button" className="btn btn-primary" onClick={handleSaveClaudeUsage}>
                    Allow &amp; enable
                  </button>
                  <button
                    type="button"
                    className="btn"
                    onClick={async () => {
                      await streamPromptDismissedItem.setValue(true);
                      setReaderStatus('Using default settings — adjustable anytime in Settings.');
                      setStep2Done(true);
                    }}
                  >
                    Continue with defaults
                  </button>
                </div>
              </>
            )}
            <p className="note">
              Only on claude.ai. Reads only numeric usage figures and reset times; never stores or sends your messages.
            </p>
          </div>
        </li>

        {/* Task 3: Pin to toolbar */}
        <li className="step" data-state={step3Done ? 'done' : activeStep === 3 ? 'active' : 'todo'}>
          <span className="mark" aria-hidden="true">{step3Done ? '✓' : '3'}</span>
          <div className="body">
            <h2>
              Pin it to your toolbar
              {activeStep === 3 && <span className="step-badge">Next step</span>}
            </h2>
            <p className="status">
              {step3Done
                ? 'Pinned to your Chrome toolbar.'
                : 'Click the puzzle-piece icon in Chrome’s top-right toolbar and pin AI Context Companion.'}
            </p>
            {!step3Done && (
              <div className="actions">
                <button type="button" className="btn btn-primary" onClick={() => setStep3Done(true)}>
                  I pinned it ✓
                </button>
              </div>
            )}
          </div>
        </li>

        {/* Task 4: Optional BYOK AI Setup */}
        <li className="step" data-state={step4Done ? 'done' : activeStep === 4 ? 'active' : 'todo'}>
          <span className="mark" aria-hidden="true">{step4Done ? '✓' : '4'}</span>
          <div className="body">
            <h2>
              Optional: Bring Your Own API Key (BYOK)
              {activeStep === 4 && <span className="step-badge">Optional</span>}
            </h2>
            <p className="status">
              {byokStatus ||
                'Prompt Improver & Context Handoff work 100% locally for free. You can optionally add your own Gemini, Groq, OpenAI, or Anthropic key for AI-powered rewriting — or set it up later in Settings.'}
            </p>
            {!step4Done && (
              <div className="byok-box">
                <div className="byok-controls">
                  <select
                    className="field"
                    aria-label="BYOK provider"
                    value={byokProvider}
                    onChange={(e) => setByokProvider(e.target.value as Exclude<LLMProvider, 'local'>)}
                  >
                    {BYOK_PROVIDERS.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="password"
                    className="field field-key"
                    aria-label="API key"
                    value={byokKey}
                    onChange={(e) => setByokKey(e.target.value)}
                    placeholder={BYOK_PROVIDERS.find((p) => p.id === byokProvider)?.placeholder ?? 'Paste API key'}
                  />
                </div>
                <div className="actions">
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={!byokKey.trim()}
                    onClick={handleSaveByok}
                  >
                    Save API key
                  </button>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => {
                      setByokStatus('Skipped for now — running in 100% local mode. You can add a key anytime in Settings.');
                      setStep4Done(true);
                    }}
                  >
                    Do it later
                  </button>
                </div>
              </div>
            )}
            <p className="note">
              Your API key stays in local browser storage and is only sent directly to your chosen provider after best-effort secret scrubbing.
            </p>
          </div>
        </li>

        {/* Task 5: Alerts & In-chat bar */}
        <li className="step" data-state={step5Done ? 'done' : activeStep === 5 ? 'active' : 'todo'}>
          <span className="mark" aria-hidden="true">{step5Done ? '✓' : '5'}</span>
          <div className="body">
            <h2>
              Alerts &amp; in-chat bar are ready
              {activeStep === 5 && <span className="step-badge">Final step</span>}
            </h2>
            <p className="status">
              Usage threshold alerts (80% &amp; 0% reset) and the in-chat ✨ Improve | 🧠 Companion bar are turned on by default—you can adjust them anytime in Settings.
            </p>
            {!step5Done && (
              <div className="actions">
                <button type="button" className="btn btn-primary" onClick={() => setStep5Done(true)}>
                  Okay ✓
                </button>
              </div>
            )}
          </div>
        </li>
      </ol>

      {activeStep === 6 && (
        <div className="done-banner">
          <p>You are good to go! Open Claude, ChatGPT, Gemini, or DeepSeek and start working with your AI.</p>
          <div className="actions" style={{ marginTop: 0 }}>
            {AI_TARGETS.map((t) => (
              <button
                key={t.label}
                type="button"
                className={t.label === 'Claude' ? 'btn btn-primary' : 'btn'}
                onClick={() => browser.tabs.create({ url: t.url })}
              >
                Open {t.label} →
              </button>
            ))}
            <button
              type="button"
              className="btn"
              onClick={() =>
                browser.tabs.create({ url: 'https://github.com/vib3withsimran/AI-Context-Companion' })
              }
            >
              Open Source on GitHub ↗
            </button>
          </div>
        </div>
      )}
    </main>
  );
}

ReactDOM.createRoot(document.getElementById('root')!).render(<WelcomeApp />);
