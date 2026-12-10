import React, { useEffect, useState } from 'react';
import ReactDOM from 'react-dom/client';
import { browser } from '#imports';
import { DEFAULT_SETTINGS, getSettings, streamPromptDismissedItem } from '@/lib/storage';
import { enableStreamReader, hasStreamPermission } from '@/lib/stream-permission';
import type { Settings } from '@/lib/types';
import './welcome.css';

const AI_TARGETS = [
  { label: 'Claude', url: 'https://claude.ai' },
  { label: 'ChatGPT', url: 'https://chatgpt.com' },
  { label: 'Gemini', url: 'https://gemini.google.com' },
  { label: 'DeepSeek', url: 'https://chat.deepseek.com' },
];

function WelcomeApp() {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [step2Done, setStep2Done] = useState(false);
  const [step3Done, setStep3Done] = useState(false);
  const [step4Done, setStep4Done] = useState(false);
  const [readerStatus, setReaderStatus] = useState('');

  useEffect(() => {
    getSettings().then(setSettings);
    hasStreamPermission().then((granted) => {
      getSettings().then((s) => {
        if (granted && s.claudeStreamOptIn) setStep2Done(true);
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

  const activeStep = !step2Done ? 2 : !step3Done ? 3 : !step4Done ? 4 : 5;

  const handleEnableReader = async () => {
    const ok = await enableStreamReader(settings);
    await streamPromptDismissedItem.setValue(true);
    if (ok) {
      setSettings((prev) => ({ ...prev, claudeStreamOptIn: true }));
      setReaderStatus('Reply reader enabled.');
    } else {
      setReaderStatus('Skipped for now — you can enable it anytime in Settings.');
    }
    setStep2Done(true);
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

        {/* Task 2: Enable Claude Reply Reader */}
        <li className="step" data-state={step2Done ? 'done' : activeStep === 2 ? 'active' : 'todo'}>
          <span className="mark" aria-hidden="true">{step2Done ? '✓' : '2'}</span>
          <div className="body">
            <h2>
              Enable Claude Free-plan reply reader
              {activeStep === 2 && <span className="step-badge">Next step</span>}
            </h2>
            <p className="status">
              {readerStatus ||
                'Grants optional scripting permission so limits update automatically when Claude replies.'}
            </p>
            {!step2Done && (
              <div className="actions">
                <button type="button" className="btn btn-primary" onClick={handleEnableReader}>
                  Allow &amp; enable
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={async () => {
                    await streamPromptDismissedItem.setValue(true);
                    setReaderStatus('Skipped for now.');
                    setStep2Done(true);
                  }}
                >
                  Skip for now
                </button>
              </div>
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

        {/* Task 4: Alerts & In-chat bar */}
        <li className="step" data-state={step4Done ? 'done' : activeStep === 4 ? 'active' : 'todo'}>
          <span className="mark" aria-hidden="true">{step4Done ? '✓' : '4'}</span>
          <div className="body">
            <h2>
              Alerts &amp; in-chat bar are ready
              {activeStep === 4 && <span className="step-badge">Final step</span>}
            </h2>
            <p className="status">
              Usage threshold alerts (80% &amp; 0% reset) and the in-chat ✨ Improve | 🧠 Companion bar are turned on by default—you can adjust them anytime in Settings.
            </p>
            {!step4Done && (
              <div className="actions">
                <button type="button" className="btn btn-primary" onClick={() => setStep4Done(true)}>
                  Okay ✓
                </button>
              </div>
            )}
          </div>
        </li>
      </ol>

      {activeStep === 5 && (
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
