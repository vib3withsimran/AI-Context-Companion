import React from 'react';
import { interpolate } from 'remotion';
import { CAMPAIGN_COLORS } from './tokens';

export interface AssistantUsageRow {
  name: string;
  turns: string;
  ratio: number;
}

export const ImprovePreviewCard: React.FC<{
  promptText: string;
  opacity: number;
}> = ({ promptText, opacity }) => {
  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
        opacity,
      }}
    >
      <div
        style={{
          borderRadius: 16,
          padding: 12,
          backgroundColor: CAMPAIGN_COLORS.glassCard,
          border: `1px solid ${CAMPAIGN_COLORS.glassBorder}`,
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
        }}
      >
        <div
          style={{
            borderRadius: 12,
            backgroundColor: 'rgba(12, 16, 28, 0.85)',
            border: '1px solid rgba(255,255,255,0.1)',
            padding: 10,
            fontSize: 12,
            color: 'rgba(255,255,255,0.75)',
            lineHeight: 1.45,
          }}
        >
          {promptText}
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          {['Clear', 'Code', 'Structured', 'Concise'].map((p, idx) => (
            <span
              key={p}
              style={{
                fontSize: 10.5,
                padding: '4px 9px',
                borderRadius: 8,
                backgroundColor:
                  idx === 0 ? 'rgba(167, 139, 250, 0.25)' : CAMPAIGN_COLORS.glassCard,
                border: '1px solid rgba(255,255,255,0.12)',
                color: idx === 0 ? CAMPAIGN_COLORS.accentLavenderSoft : 'rgba(255,255,255,0.6)',
              }}
            >
              {p}
            </span>
          ))}
        </div>
        <div
          style={{
            borderRadius: 12,
            backgroundColor: 'rgba(255,255,255,0.9)',
            color: '#0f172a',
            padding: '8px 12px',
            fontSize: 12.5,
            fontWeight: 600,
            textAlign: 'center',
          }}
        >
          Improve Prompt
        </div>
      </div>
    </div>
  );
};

export const ClaudeUsageRadarCard: React.FC<{
  reveal: number;
  heroFocus: number;
  sessionRatio: number;
  weeklyRatio: number;
  resetsInLabel?: string;
  weeklyResetLabel?: string;
}> = ({
  reveal,
  heroFocus,
  sessionRatio,
  weeklyRatio,
  resetsInLabel = 'Resets in 1h 18m',
  weeklyResetLabel = 'in 4d 6h',
}) => {
  return (
    <div
      style={{
        borderRadius: 16,
        padding: 12,
        backgroundColor: CAMPAIGN_COLORS.glassCard,
        border: `1px solid ${CAMPAIGN_COLORS.glassBorderRadar}`,
        display: 'flex',
        flexDirection: 'column',
        gap: 9,
        opacity: reveal,
        transform: `translateY(${interpolate(reveal, [0, 1], [18, 0])}px) scale(${interpolate(reveal, [0, 1], [0.95, 1])})`,
        boxShadow:
          heroFocus > 0.2 ? `0 12px 32px rgba(94, 234, 212, ${0.14 * heroFocus})` : 'none',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ fontSize: 12.5, fontWeight: 600, color: '#ffffff' }}>
            Claude Usage Radar
          </span>
        </div>
        <span style={{ fontSize: 10, color: 'rgba(255,255,255,0.5)' }}>Synced just now</span>
      </div>

      {/* 5-Hour Session Row */}
      <div
        style={{
          borderRadius: 12,
          border: `1px solid ${CAMPAIGN_COLORS.sessionBorder}`,
          backgroundColor: CAMPAIGN_COLORS.sessionSurface,
          padding: 10,
          display: 'flex',
          flexDirection: 'column',
          gap: 6,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: 11.5, fontWeight: 600, color: '#ffffff' }}>5-Hour Session</span>
          <span
            style={{
              borderRadius: 999,
              backgroundColor: 'rgba(94, 234, 212, 0.16)',
              color: CAMPAIGN_COLORS.accentTealSoft,
              padding: '1px 7px',
              fontSize: 9.5,
              fontWeight: 600,
            }}
          >
            Exact API
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
          <span
            style={{
              fontSize: 23,
              fontWeight: 700,
              color: '#ffffff',
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {Math.round(sessionRatio * 100)}%
          </span>
          <span style={{ fontSize: 10.5, color: CAMPAIGN_COLORS.accentBlue, fontWeight: 500 }}>
            {resetsInLabel}
          </span>
        </div>

        <div
          style={{
            height: 6,
            width: '100%',
            borderRadius: 999,
            backgroundColor: 'rgba(255,255,255,0.10)',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              height: '100%',
              width: `${Math.round(sessionRatio * 100)}%`,
              borderRadius: 999,
              background: CAMPAIGN_COLORS.sessionBarGradient,
            }}
          />
        </div>
      </div>

      {/* 7-Day Weekly Row */}
      <div
        style={{
          borderRadius: 12,
          border: '1px solid rgba(255,255,255,0.10)',
          backgroundColor: 'rgba(255,255,255,0.04)',
          padding: 9,
          display: 'flex',
          flexDirection: 'column',
          gap: 5,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <span style={{ fontSize: 11, fontWeight: 500, color: 'rgba(255,255,255,0.85)' }}>
            7-Day Weekly
          </span>
          <span style={{ fontSize: 10.5, color: 'rgba(255,255,255,0.55)' }}>
            {Math.round(weeklyRatio * 100)}% · {weeklyResetLabel}
          </span>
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
              width: `${Math.round(weeklyRatio * 100)}%`,
              borderRadius: 999,
              backgroundColor: CAMPAIGN_COLORS.accentLavender,
            }}
          />
        </div>
      </div>
    </div>
  );
};

export const AllAssistantsCard: React.FC<{
  reveal: number;
  rows: AssistantUsageRow[];
}> = ({ reveal, rows }) => {
  return (
    <div
      style={{
        borderRadius: 16,
        padding: 12,
        backgroundColor: CAMPAIGN_COLORS.glassCardSubtle,
        border: '1px solid rgba(255, 255, 255, 0.12)',
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
        opacity: reveal,
        transform: `translateY(${interpolate(reveal, [0, 1], [16, 0])}px)`,
      }}
    >
      <span
        style={{
          fontSize: 10.5,
          fontWeight: 600,
          letterSpacing: '0.05em',
          textTransform: 'uppercase',
          color: 'rgba(255,255,255,0.52)',
        }}
      >
        All Assistants (Local Activity)
      </span>
      {rows.map((a) => (
        <div key={a.name} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11 }}>
            <span style={{ color: 'rgba(255,255,255,0.85)', fontWeight: 500 }}>{a.name}</span>
            <span style={{ color: 'rgba(255,255,255,0.5)', fontVariantNumeric: 'tabular-nums' }}>
              {a.turns}
            </span>
          </div>
          <div
            style={{
              height: 4.5,
              width: '100%',
              borderRadius: 999,
              backgroundColor: 'rgba(255,255,255,0.10)',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                height: '100%',
                width: `${Math.round(a.ratio * reveal * 100)}%`,
                borderRadius: 999,
                backgroundColor: CAMPAIGN_COLORS.accentBlue,
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
};
