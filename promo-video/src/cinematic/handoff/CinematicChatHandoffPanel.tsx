import React from 'react';
import { CAMPAIGN_COLORS } from '../tokens';
import { CHAT_CAPSULE_MODULES, DESTINATION_PROVIDERS } from './fixtures';

export const CinematicChatHandoffPanel: React.FC<{
  busy?: boolean;
  captured?: boolean;
  transcriptSelected?: boolean;
  tokensLabel?: string;
  excerptText: string;
  highlightProvider?: string;
}> = ({
  busy = false,
  captured = true,
  transcriptSelected = true,
  tokensLabel = '~240 tokens',
  excerptText,
  highlightProvider,
}) => {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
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
          Chat Handoff
        </div>
        <div
          style={{
            flex: 1,
            textAlign: 'center',
            padding: '4px 0',
            color: 'rgba(255,255,255,0.6)',
          }}
        >
          Code Handoff
        </div>
      </div>

      {/* Primary Capture Button */}
      <div
        style={{
          borderRadius: 11,
          padding: '7px 10px',
          backgroundColor: 'rgba(255,255,255,0.92)',
          color: '#0f172a',
          fontSize: 12,
          fontWeight: 600,
          textAlign: 'center',
        }}
      >
        {busy ? 'Reading chat…' : 'Capture this chat'}
      </div>

      {captured && (
        <>
          {/* Capsule Modules */}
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
              <span style={{ fontSize: 9.5, fontWeight: 600, color: 'rgba(255,255,255,0.55)', textTransform: 'uppercase' }}>
                Capsule Modules (Local Heuristics)
              </span>
              <span
                style={{
                  borderRadius: 999,
                  border: '1px solid rgba(56, 189, 248, 0.3)',
                  backgroundColor: 'rgba(14, 165, 233, 0.15)',
                  color: '#bae6fd',
                  padding: '1px 7px',
                  fontSize: 9.5,
                }}
              >
                ⚡ {tokensLabel}
              </span>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
              {CHAT_CAPSULE_MODULES.map((m) => {
                const active = m.key === 'includeTranscript' ? transcriptSelected : true;
                return (
                  <span
                    key={m.key}
                    style={{
                      borderRadius: 6,
                      padding: '2px 7px',
                      fontSize: 10,
                      fontWeight: 500,
                      backgroundColor: active ? 'rgba(14, 165, 233, 0.25)' : 'rgba(255,255,255,0.05)',
                      border: active
                        ? '1px solid rgba(56, 189, 248, 0.4)'
                        : '1px solid rgba(255,255,255,0.10)',
                      color: active ? '#bae6fd' : 'rgba(255,255,255,0.45)',
                    }}
                  >
                    {active ? '✓ ' : '+ '}
                    {m.label}
                  </span>
                );
              })}
            </div>
          </div>

          {/* Capsule Preview + Actions */}
          <div
            style={{
              borderRadius: 12,
              padding: 8,
              backgroundColor: 'rgba(12, 16, 28, 0.85)',
              border: '1px solid rgba(255,255,255,0.10)',
              fontFamily: 'ui-monospace, monospace',
              fontSize: 9.5,
              lineHeight: 1.4,
              color: 'rgba(255,255,255,0.88)',
              whiteSpace: 'pre-wrap',
              maxHeight: 126,
              overflow: 'hidden',
            }}
          >
            {excerptText}
          </div>

          <div style={{ display: 'flex', gap: 5 }}>
            {['Copy', 'Export .md', 'Save'].map((btn) => (
              <div
                key={btn}
                style={{
                  flex: 1,
                  borderRadius: 9,
                  padding: '5px 0',
                  textAlign: 'center',
                  fontSize: 10.5,
                  fontWeight: 500,
                  backgroundColor: 'rgba(255,255,255,0.08)',
                  border: '1px solid rgba(255,255,255,0.12)',
                  color: 'rgba(255,255,255,0.85)',
                }}
              >
                {btn}
              </div>
            ))}
          </div>

          {/* Transfer Pills */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
            {DESTINATION_PROVIDERS.map((p) => {
              const hl = p === highlightProvider;
              return (
                <span
                  key={p}
                  style={{
                    borderRadius: 999,
                    padding: '2.5px 8px',
                    fontSize: 10,
                    fontWeight: 600,
                    backgroundColor: hl ? 'rgba(94, 234, 212, 0.22)' : 'rgba(14, 165, 233, 0.10)',
                    border: hl
                      ? `1px solid ${CAMPAIGN_COLORS.accentTeal}`
                      : '1px solid rgba(56, 189, 248, 0.22)',
                    color: hl ? '#ffffff' : '#bae6fd',
                  }}
                >
                  → {p}
                </span>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
};
