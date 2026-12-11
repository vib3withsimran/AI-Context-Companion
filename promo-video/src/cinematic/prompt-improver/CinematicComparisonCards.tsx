import React from 'react';
import { interpolate } from 'remotion';
import { CAMPAIGN_COLORS } from '../tokens';

export const CinematicComparisonCards: React.FC<{
  beforeText: string;
  afterText: string;
  separation: number; // 0 (assembled) -> 1 (separated planes) -> 0 (reassembled)
  insertHighlight?: number; // 0..1
}> = ({ beforeText, afterText, separation, insertHighlight = 0 }) => {
  const beforeScale = interpolate(separation, [0, 1], [1, 0.94]);
  const beforeY = interpolate(separation, [0, 1], [0, -6]);
  const beforeOpacity = interpolate(separation, [0, 1], [1, 0.78]);

  const afterScale = interpolate(separation, [0, 1], [1, 1.04]);
  const afterY = interpolate(separation, [0, 1], [0, 6]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
      {/* Before Card (rose-tinted) */}
      <div
        style={{
          borderRadius: 11,
          padding: '7px 9px',
          backgroundColor: 'rgba(244, 63, 94, 0.10)',
          border: '1px solid rgba(251, 113, 133, 0.24)',
          opacity: beforeOpacity,
          transform: `translateY(${beforeY}px) scale(${beforeScale})`,
        }}
      >
        <div
          style={{
            fontSize: 9,
            fontWeight: 700,
            textTransform: 'uppercase',
            letterSpacing: '0.05em',
            color: '#fda4af',
            marginBottom: 3,
          }}
        >
          Before
        </div>
        <p style={{ margin: 0, fontSize: 10.5, lineHeight: 1.35, color: 'rgba(255,255,255,0.72)' }}>
          {beforeText}
        </p>
      </div>

      {/* After Card (teal-tinted) */}
      <div
        style={{
          borderRadius: 11,
          padding: '7px 9px',
          backgroundColor: 'rgba(45, 212, 191, 0.11)',
          border: `1px solid rgba(94, 234, 212, ${0.24 + separation * 0.25})`,
          boxShadow:
            separation > 0.05
              ? `0 12px 26px rgba(0, 0, 0, ${0.38 * separation}), 0 0 22px rgba(94, 234, 212, ${0.14 * separation})`
              : 'none',
          transform: `translateY(${afterY}px) scale(${afterScale})`,
        }}
      >
        <div
          style={{
            fontSize: 9,
            fontWeight: 700,
            textTransform: 'uppercase',
            letterSpacing: '0.05em',
            color: CAMPAIGN_COLORS.accentTealSoft,
            marginBottom: 3,
          }}
        >
          After
        </div>
        <p style={{ margin: 0, fontSize: 10.5, lineHeight: 1.35, color: 'rgba(255,255,255,0.94)' }}>
          {afterText}
        </p>
      </div>

      {/* Action Buttons: Copy + Insert in chat */}
      <div style={{ display: 'flex', gap: 7, marginTop: 2 }}>
        <div
          style={{
            flex: 1,
            borderRadius: 10,
            padding: '6px 8px',
            fontSize: 11,
            fontWeight: 500,
            textAlign: 'center',
            backgroundColor: 'rgba(255,255,255,0.08)',
            border: '1px solid rgba(255,255,255,0.12)',
            color: 'rgba(255,255,255,0.85)',
          }}
        >
          Copy
        </div>
        <div
          style={{
            flex: 1,
            borderRadius: 10,
            padding: '6px 8px',
            fontSize: 11,
            fontWeight: 600,
            textAlign: 'center',
            backgroundColor:
              insertHighlight > 0.2
                ? `rgba(94, 234, 212, ${0.18 + insertHighlight * 0.12})`
                : 'rgba(255,255,255,0.08)',
            border:
              insertHighlight > 0.2
                ? `1px solid rgba(94, 234, 212, ${0.35 + insertHighlight * 0.35})`
                : '1px solid rgba(255,255,255,0.12)',
            color: insertHighlight > 0.2 ? '#ffffff' : 'rgba(255,255,255,0.85)',
            boxShadow:
              insertHighlight > 0.2
                ? `0 0 18px rgba(94, 234, 212, ${0.28 * insertHighlight})`
                : 'none',
          }}
        >
          Insert in chat
        </div>
      </div>
    </div>
  );
};
