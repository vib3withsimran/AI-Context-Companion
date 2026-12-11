import React from 'react';
import { interpolate } from 'remotion';
import { CAMPAIGN_COLORS } from '../tokens';

export const CinematicRewriteResult: React.FC<{
  modeLabel: string; // e.g. "⚡ Local Rewrite · Markdown" or "✨ Groq · llama-3.3-70b · Markdown"
  view: 'improved' | 'compare';
  paragraphs: string[];
  paragraphReveals?: number[]; // 0..1 per paragraph
  maxHeight?: number;
  children?: React.ReactNode; // slot for compare view, metrics, and action buttons
}> = ({ modeLabel, view, paragraphs, paragraphReveals, maxHeight, children }) => {
  return (
    <div
      style={{
        borderRadius: 16,
        padding: 10,
        backgroundColor: CAMPAIGN_COLORS.glassCard,
        border: `1px solid ${CAMPAIGN_COLORS.glassBorder}`,
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
        overflow: 'hidden',
        maxHeight: typeof maxHeight === 'number' ? maxHeight : undefined,
      }}
    >
      {/* Header + View Toggle */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
        <span style={{ fontSize: 10.5, fontWeight: 600, color: 'rgba(255,255,255,0.85)' }}>
          {modeLabel}
        </span>
        <div
          style={{
            display: 'flex',
            borderRadius: 8,
            backgroundColor: 'rgba(255,255,255,0.05)',
            padding: 2,
            border: '1px solid rgba(255,255,255,0.10)',
          }}
        >
          {(['improved', 'compare'] as const).map((v) => {
            const active = v === view;
            return (
              <div
                key={v}
                style={{
                  padding: '2px 7px',
                  borderRadius: 6,
                  fontSize: 9.5,
                  fontWeight: 500,
                  whiteSpace: 'nowrap',
                  backgroundColor: active ? 'rgba(255,255,255,0.16)' : 'transparent',
                  color: active ? '#ffffff' : 'rgba(255,255,255,0.50)',
                }}
              >
                {v === 'improved' ? 'Improved' : 'Before / After'}
              </div>
            );
          })}
        </div>
      </div>

      {view === 'improved' && (
        <div
          style={{
            borderRadius: 11,
            padding: '8px 10px',
            backgroundColor: 'rgba(0, 0, 0, 0.24)',
            border: '1px solid rgba(255, 255, 255, 0.10)',
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
          }}
        >
          {paragraphs.map((p, idx) => {
            const rev = paragraphReveals?.[idx] ?? 1;
            const y = interpolate(rev, [0, 1], [8, 0]);
            return (
              <div
                key={idx}
                style={{
                  overflow: 'hidden',
                  opacity: rev,
                  transform: `translateY(${y}px)`,
                }}
              >
                <p
                  style={{
                    margin: 0,
                    fontSize: 11,
                    lineHeight: 1.45,
                    color: 'rgba(255, 255, 255, 0.92)',
                  }}
                >
                  {p}
                </p>
              </div>
            );
          })}
        </div>
      )}

      {children}
    </div>
  );
};
