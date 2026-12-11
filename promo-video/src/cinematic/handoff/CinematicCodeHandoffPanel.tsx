import React from 'react';
import { CAMPAIGN_COLORS } from '../tokens';

export interface CodeChecklistRow {
  path: string;
  status: string;
  tokens: number;
}

export const CinematicCodeHandoffPanel: React.FC<{
  busy?: boolean;
  captured?: boolean;
  zipStatus?: string;
  progressLabel?: string;
  progressGoal?: string;
  density?: 'lean' | 'full';
  tokenEst?: number;
  budgetTokens?: number;
  redactedCount?: number;
  files?: CodeChecklistRow[];
  highlightOpenTarget?: boolean;
}> = ({
  busy = false,
  captured = true,
  zipStatus,
  progressLabel = 'Progress (checkpoint-reply · high)',
  progressGoal = 'Return 401 JSON on expired JWTs and wire /api/session',
  density = 'lean',
  tokenEst = 5680,
  budgetTokens = 8000,
  redactedCount = 1,
  files = [],
  highlightOpenTarget = false,
}) => {
  const ratio = Math.min(1, tokenEst / Math.max(1, budgetTokens));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
      {/* Mode Switcher */}
      <div
        style={{
          display: 'flex',
          borderRadius: 11,
          padding: 2,
          backgroundColor: 'rgba(255,255,255,0.05)',
          border: '1px solid rgba(255,255,255,0.10)',
          fontSize: 11,
        }}
      >
        <div style={{ flex: 1, textAlign: 'center', padding: '4px 0', color: 'rgba(255,255,255,0.6)' }}>
          Chat Handoff
        </div>
        <div
          style={{
            flex: 1,
            textAlign: 'center',
            padding: '4px 0',
            borderRadius: 8,
            backgroundColor: '#6366f1',
            color: '#ffffff',
            fontWeight: 600,
          }}
        >
          Code Handoff
        </div>
      </div>

      {/* Top Controls */}
      <div style={{ display: 'flex', gap: 5 }}>
        <div
          style={{
            flex: 1,
            borderRadius: 10,
            padding: '6px 8px',
            backgroundColor: 'rgba(255,255,255,0.92)',
            color: '#0f172a',
            fontSize: 11,
            fontWeight: 600,
            textAlign: 'center',
          }}
        >
          {busy ? 'Scanning code…' : 'Capture Code State'}
        </div>
        <div
          style={{
            borderRadius: 10,
            padding: '6px 8px',
            backgroundColor: 'rgba(255,255,255,0.08)',
            border: '1px solid rgba(255,255,255,0.12)',
            color: 'rgba(255,255,255,0.85)',
            fontSize: 10.5,
          }}
        >
          🏁 Checkpoint
        </div>
        <div
          style={{
            borderRadius: 10,
            padding: '6px 8px',
            backgroundColor: 'rgba(255,255,255,0.08)',
            border: '1px solid rgba(255,255,255,0.12)',
            color: 'rgba(255,255,255,0.85)',
            fontSize: 10.5,
          }}
        >
          Clear
        </div>
      </div>

      {/* Zip Dropzone */}
      <div
        style={{
          borderRadius: 10,
          border: '1px dashed rgba(255,255,255,0.22)',
          backgroundColor: 'rgba(255,255,255,0.05)',
          padding: '6px 9px',
          fontSize: 10,
          color: 'rgba(255,255,255,0.75)',
        }}
      >
        📦 Drop project .zip (or click to attach locally)
      </div>

      {zipStatus && (
        <div style={{ fontSize: 10, color: CAMPAIGN_COLORS.accentTealSoft, fontWeight: 600 }}>
          {zipStatus}
        </div>
      )}

      {captured && (
        <>
          {/* Progress Card */}
          <div
            style={{
              borderRadius: 12,
              padding: 8,
              backgroundColor: 'rgba(255,255,255,0.05)',
              border: '1px solid rgba(255,255,255,0.10)',
              display: 'flex',
              flexDirection: 'column',
              gap: 3,
            }}
          >
            <span style={{ fontSize: 10, fontWeight: 600, color: '#ffffff' }}>{progressLabel}</span>
            <span style={{ fontSize: 9.5, color: 'rgba(255,255,255,0.7)' }}>{progressGoal}</span>
          </div>

          {/* Target + Lean/Full + Meter + Checklist */}
          <div
            style={{
              borderRadius: 12,
              padding: 8,
              backgroundColor: 'rgba(255,255,255,0.05)',
              border: '1px solid rgba(255,255,255,0.10)',
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span
                style={{
                  borderRadius: 7,
                  backgroundColor: '#14162a',
                  border: '1px solid rgba(255,255,255,0.15)',
                  padding: '2.5px 7px',
                  fontSize: 10,
                  color: '#ffffff',
                }}
              >
                Target: ChatGPT
              </span>
              <div
                style={{
                  display: 'flex',
                  borderRadius: 7,
                  border: '1px solid rgba(255,255,255,0.15)',
                  overflow: 'hidden',
                  fontSize: 10,
                }}
              >
                {(['lean', 'full'] as const).map((m) => (
                  <span
                    key={m}
                    style={{
                      padding: '2px 8px',
                      textTransform: 'capitalize',
                      backgroundColor: density === m ? '#6366f1' : 'transparent',
                      color: density === m ? '#ffffff' : 'rgba(255,255,255,0.55)',
                    }}
                  >
                    {m}
                  </span>
                ))}
              </div>
            </div>

            {/* Token meter + Redacted badge */}
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 9.5 }}>
              <span style={{ color: 'rgba(255,255,255,0.75)' }}>
                ~{tokenEst.toLocaleString()} / {budgetTokens.toLocaleString()} tok (approx)
              </span>
              {redactedCount > 0 && (
                <span style={{ color: CAMPAIGN_COLORS.accentTealSoft, fontWeight: 600 }}>
                  🛡️ {redactedCount} redacted (best-effort)
                </span>
              )}
            </div>
            <div
              style={{
                height: 5,
                width: '100%',
                borderRadius: 999,
                backgroundColor: 'rgba(255,255,255,0.10)',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  height: '100%',
                  width: `${Math.round(ratio * 100)}%`,
                  borderRadius: 999,
                  background: CAMPAIGN_COLORS.sessionBarGradient,
                }}
              />
            </div>

            {/* File Checklist */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              {files.slice(0, 3).map((f) => (
                <div
                  key={f.path}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    borderRadius: 7,
                    backgroundColor: 'rgba(255,255,255,0.05)',
                    padding: '4px 7px',
                    fontSize: 9.5,
                  }}
                >
                  <span style={{ fontFamily: 'ui-monospace, monospace', color: '#ffffff' }}>
                    ☑ {f.path}
                  </span>
                  <span style={{ color: 'rgba(255,255,255,0.55)' }}>
                    {f.status} · ~{f.tokens}t
                  </span>
                </div>
              ))}
            </div>

            {/* Actions */}
            <div style={{ display: 'flex', gap: 5, marginTop: 2 }}>
              <div
                style={{
                  flex: 1,
                  borderRadius: 9,
                  padding: '5px 8px',
                  backgroundColor: 'rgba(255,255,255,0.92)',
                  color: '#0f172a',
                  fontSize: 10.5,
                  fontWeight: 600,
                  textAlign: 'center',
                }}
              >
                Copy Capsule
              </div>
              <div
                style={{
                  flex: 1,
                  borderRadius: 9,
                  padding: '5px 8px',
                  backgroundColor: highlightOpenTarget
                    ? 'rgba(94, 234, 212, 0.22)'
                    : 'rgba(255,255,255,0.08)',
                  border: highlightOpenTarget
                    ? `1px solid ${CAMPAIGN_COLORS.accentTeal}`
                    : '1px solid rgba(255,255,255,0.12)',
                  color: '#ffffff',
                  fontSize: 10.5,
                  fontWeight: 600,
                  textAlign: 'center',
                }}
              >
                Open in ChatGPT
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
