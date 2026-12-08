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

// 0 -> 83f (global 62 -> 145)
export const AgitationScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const enterOpacity = interpolate(frame, [0, 8], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const exitOpacity = interpolate(frame, [71, 83], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const headline = spring({ frame, fps, config: SPRING_SMOOTH });
  const card1 = spring({ frame: frame - 6, fps, config: SPRING_SNAPPY });
  const card2 = spring({ frame: frame - 14, fps, config: SPRING_SNAPPY });

  return (
    <AbsoluteFill
      style={{
        backgroundColor: COLORS.bgObsidian,
        color: COLORS.white,
        fontFamily: FONT_SANS,
        padding: '72px 96px',
        display: 'flex',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 60,
        opacity: enterOpacity * exitOpacity,
      }}
    >
      <GridBackdrop />

      <div
        style={{
          flex: 1.15,
          zIndex: 2,
          opacity: headline,
          transform: `translateX(${interpolate(headline, [0, 1], [-40, 0])}px)`,
        }}
      >
        <div
          style={{
            fontSize: 28,
            fontWeight: 900,
            textTransform: 'uppercase',
            letterSpacing: '0.08em',
            color: COLORS.roseBright,
            marginBottom: 20,
          }}
        >
          Every single time
        </div>
        <h2
          style={{
            fontSize: 108,
            fontWeight: 900,
            letterSpacing: '-0.045em',
            lineHeight: 1.0,
            margin: 0,
          }}
        >
          Re-explaining
          <br />
          everything…
          <br />
          <span style={{ color: COLORS.textMuted }}>again?</span>
        </h2>
      </div>

      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          gap: 26,
          zIndex: 2,
        }}
      >
        <div
          style={{
            padding: '38px 44px',
            borderRadius: 28,
            backgroundColor: COLORS.bgSurface,
            border: `2.5px solid ${COLORS.roseBright}`,
            boxShadow: '0 26px 70px rgba(244, 63, 94, 0.22)',
            opacity: card1,
            transform: `translateX(${interpolate(card1, [0, 1], [50, 0])}px)`,
          }}
        >
          <div
            style={{
              fontFamily: FONT_MONO,
              fontSize: 24,
              fontWeight: 800,
              color: COLORS.roseBright,
              marginBottom: 10,
            }}
          >
            CLAUDE LOCKOUT
          </div>
          <div
            style={{
              fontSize: 56,
              fontWeight: 900,
              letterSpacing: '-0.03em',
            }}
          >
            Try again in 3h 42m
          </div>
        </div>

        <div
          style={{
            padding: '38px 44px',
            borderRadius: 28,
            backgroundColor: COLORS.bgElevated,
            border: `2px solid ${COLORS.borderBright}`,
            boxShadow: '0 26px 70px rgba(0, 0, 0, 0.5)',
            opacity: card2,
            transform: `translateX(${interpolate(card2, [0, 1], [50, 0])}px)`,
          }}
        >
          <div
            style={{
              fontFamily: FONT_MONO,
              fontSize: 24,
              fontWeight: 800,
              color: COLORS.indigoBright,
              marginBottom: 10,
            }}
          >
            TRAPPED CONTEXT
          </div>
          <div
            style={{
              fontSize: 52,
              fontWeight: 900,
              letterSpacing: '-0.03em',
            }}
          >
            42 msgs · 9,410 tokens
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
