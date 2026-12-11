import React from 'react';
import { Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { CAMPAIGN_COLORS, CAMPAIGN_SPRINGS, CAMPAIGN_TYPOGRAPHY } from '../tokens';

export const CinematicTokenComparison: React.FC<{
  fromTokens?: number;
  toTokens?: number;
  startFrame?: number;
}> = ({ fromTokens = 74, toTokens = 30, startFrame = 55 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const cardIn = spring({
    frame: Math.max(0, frame - startFrame),
    fps,
    config: CAMPAIGN_SPRINGS.cardReveal,
  });

  const currentTok = Math.round(
    interpolate(frame, [startFrame + 15, startFrame + 85], [fromTokens, toTokens], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
      easing: Easing.out(Easing.cubic),
    }),
  );

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 16,
        opacity: cardIn,
        transform: `translateY(${interpolate(cardIn, [0, 1], [18, 0])}px)`,
        fontFamily: CAMPAIGN_TYPOGRAPHY.sans,
      }}
    >
      <div
        style={{
          borderRadius: 20,
          padding: '22px 26px',
          background: CAMPAIGN_COLORS.glassSurface,
          border: `1px solid ${CAMPAIGN_COLORS.sessionBorder}`,
          display: 'flex',
          flexDirection: 'column',
          gap: 6,
        }}
      >
        <span style={{ fontSize: 22, fontWeight: 600, color: CAMPAIGN_COLORS.accentBlue }}>
          Clear → Concise
        </span>
        <div
          style={{
            fontSize: 112,
            fontWeight: 800,
            lineHeight: 1.0,
            letterSpacing: '-0.04em',
            fontVariantNumeric: 'tabular-nums',
            color: '#ffffff',
          }}
        >
          {fromTokens} →{' '}
          <span style={{ color: CAMPAIGN_COLORS.accentTealSoft }}>{currentTok}</span>
        </div>
        <div style={{ fontSize: 26, fontWeight: 700, color: CAMPAIGN_COLORS.accentTealSoft }}>
          59% fewer tokens than Clear (this example)
        </div>
      </div>

      <div
        style={{
          fontSize: 24,
          fontWeight: 600,
          color: 'rgba(226, 232, 240, 0.85)',
        }}
      >
        Clarity score maintained: <span style={{ color: CAMPAIGN_COLORS.accentTealSoft }}>95</span>
      </div>
    </div>
  );
};
