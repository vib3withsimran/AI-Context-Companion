import React from 'react';
import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import {
  COLORS,
  FONT_MONO,
  FONT_SANS,
  GridBackdrop,
  SPRING_SMOOTH,
  SPRING_SNAPPY,
} from '../theme';

// 0 -> 70f (0.0s - 2.33s)
export const HookScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const warnIn = spring({ frame, fps, config: SPRING_SNAPPY });
  const line1In = spring({ frame: frame - 4, fps, config: SPRING_SMOOTH });
  const line2In = spring({ frame: frame - 10, fps, config: SPRING_SMOOTH });

  const exitOpacity = interpolate(frame, [58, 70], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const exitScale = interpolate(frame, [58, 70], [1, 1.07], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <AbsoluteFill
      style={{
        backgroundColor: COLORS.bgObsidian,
        color: COLORS.white,
        fontFamily: FONT_SANS,
        padding: '72px 96px',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        alignItems: 'flex-start',
        opacity: exitOpacity,
        transform: `scale(${exitScale})`,
        overflow: 'hidden',
      }}
    >
      <GridBackdrop />

      {/* Crimson ambient rim light */}
      <div
        style={{
          position: 'absolute',
          width: 900,
          height: 900,
          borderRadius: '50%',
          background:
            'radial-gradient(circle, rgba(244,63,94,0.22) 0%, rgba(5,6,11,0) 68%)',
          right: -180,
          bottom: -220,
          pointerEvents: 'none',
        }}
      />

      <div
        style={{
          position: 'absolute',
          right: -40,
          bottom: -70,
          fontSize: 440,
          fontWeight: 900,
          letterSpacing: '-0.06em',
          color: 'rgba(244, 63, 94, 0.12)',
          lineHeight: 0.9,
          pointerEvents: 'none',
        }}
      >
        100%
      </div>

      <div
        style={{
          padding: '16px 34px',
          borderRadius: 999,
          backgroundColor: COLORS.roseGlow,
          border: `2px solid ${COLORS.roseBright}`,
          color: COLORS.roseBright,
          fontFamily: FONT_MONO,
          fontSize: 38,
          fontWeight: 900,
          marginBottom: 40,
          zIndex: 2,
          opacity: warnIn,
          transform: `scale(${interpolate(warnIn, [0, 1], [0.85, 1])})`,
        }}
      >
        ⚠️ 5-HOUR LIMIT · 100% USED
      </div>

      <h1
        style={{
          fontSize: 144,
          fontWeight: 900,
          letterSpacing: '-0.05em',
          lineHeight: 0.96,
          margin: 0,
          zIndex: 2,
        }}
      >
        <div
          style={{
            opacity: line1In,
            transform: `translateY(${interpolate(line1In, [0, 1], [36, 0])}px)`,
          }}
        >
          Hit Claude’s limit
        </div>
        <div
          style={{
            color: COLORS.roseBright,
            opacity: line2In,
            transform: `translateY(${interpolate(line2In, [0, 1], [36, 0])}px)`,
          }}
        >
          mid-debug?
        </div>
      </h1>
    </AbsoluteFill>
  );
};
