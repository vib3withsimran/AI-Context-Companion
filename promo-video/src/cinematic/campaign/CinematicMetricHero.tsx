import React from 'react';
import { Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { CAMPAIGN_COLORS, CAMPAIGN_SPRINGS, CAMPAIGN_TYPOGRAPHY } from '../tokens';

export const CinematicMetricHero: React.FC<{
  fromScore: number;
  toScore: number;
  fromTokens: number;
  toTokens: number;
  startFrame?: number;
}> = ({ fromScore, toScore, fromTokens, toTokens, startFrame = 90 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const cardIn = spring({
    frame: Math.max(0, frame - startFrame),
    fps,
    config: CAMPAIGN_SPRINGS.cardReveal,
  });

  const scoreVal = Math.round(
    interpolate(frame, [startFrame + 10, startFrame + 85], [fromScore, toScore], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
      easing: Easing.out(Easing.cubic),
    }),
  );

  const tokVal = Math.round(
    interpolate(frame, [startFrame + 45, startFrame + 115], [fromTokens, toTokens], {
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
        gap: 18,
        opacity: cardIn,
        transform: `translateY(${interpolate(cardIn, [0, 1], [18, 0])}px)`,
        fontFamily: CAMPAIGN_TYPOGRAPHY.sans,
      }}
    >
      <div
        style={{
          borderRadius: 20,
          padding: '20px 26px',
          background: CAMPAIGN_COLORS.glassSurface,
          border: `1px solid ${CAMPAIGN_COLORS.sessionBorder}`,
          display: 'flex',
          flexDirection: 'column',
          gap: 6,
        }}
      >
        <span style={{ fontSize: 22, fontWeight: 600, color: CAMPAIGN_COLORS.accentBlue }}>
          Prompt clarity score (this example)
        </span>
        <div
          style={{
            fontSize: 108,
            fontWeight: 800,
            lineHeight: 1.0,
            letterSpacing: '-0.04em',
            fontVariantNumeric: 'tabular-nums',
            color: '#ffffff',
          }}
        >
          {fromScore} →{' '}
          <span style={{ color: CAMPAIGN_COLORS.accentTealSoft }}>{scoreVal}</span>
        </div>
      </div>

      <div
        style={{
          borderRadius: 16,
          padding: '14px 22px',
          backgroundColor: CAMPAIGN_COLORS.glassCard,
          border: `1px solid ${CAMPAIGN_COLORS.glassBorder}`,
          display: 'flex',
          alignItems: 'baseline',
          justifyContent: 'space-between',
          gap: 18,
        }}
      >
        <span
          style={{
            fontSize: 40,
            fontWeight: 800,
            color: '#ffffff',
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          {fromTokens} → {tokVal} tokens
        </span>
        <span style={{ fontSize: 22, color: 'rgba(226,232,240,0.8)', fontWeight: 500 }}>
          More context. Clearer instructions.
        </span>
      </div>
    </div>
  );
};
