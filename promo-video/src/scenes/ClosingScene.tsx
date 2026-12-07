import React from 'react';
import {
  AbsoluteFill,
  Img,
  interpolate,
  spring,
  staticFile,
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
  fullBleedCenter,
} from '../theme';

const PILLARS = [
  '✨ Prompt Improver v2',
  '📦 97% Context Capsule',
  '🛡️ Secret Guard',
  '📊 Claude Usage Radar',
];

export const ClosingScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const enterOpacity = interpolate(frame, [0, 14], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const logoIn = spring({ frame, fps, config: SPRING_SNAPPY });
  const titleIn = spring({ frame: frame - 10, fps, config: SPRING_SMOOTH });
  const ctaIn = spring({ frame: frame - 28, fps, config: SPRING_SNAPPY });

  return (
    <AbsoluteFill
      style={{
        ...fullBleedCenter,
        backgroundColor: COLORS.bgLight,
        color: COLORS.ink,
        opacity: enterOpacity,
      }}
    >
      <GridBackdrop />

      {/* Soft Indigo Ambient Glow */}
      <div
        style={{
          position: 'absolute',
          width: 1000,
          height: 1000,
          borderRadius: '50%',
          background:
            'radial-gradient(circle, rgba(99,102,241,0.16) 0%, rgba(250,250,248,0) 68%)',
          pointerEvents: 'none',
        }}
      />

      {/* App Icon */}
      <div
        style={{
          marginBottom: 28,
          zIndex: 2,
          opacity: logoIn,
          transform: `scale(${interpolate(logoIn, [0, 1], [0.8, 1])})`,
        }}
      >
        <Img
          src={staticFile('icon.png')}
          style={{
            width: 96,
            height: 96,
            borderRadius: 24,
            boxShadow: '0 22px 50px rgba(99, 102, 241, 0.25)',
            border: `2px solid ${COLORS.borderLight}`,
          }}
        />
      </div>

      {/* Title */}
      <h2
        style={{
          fontFamily: FONT_SANS,
          fontSize: 68,
          fontWeight: 800,
          letterSpacing: '-0.04em',
          margin: 0,
          marginBottom: 16,
          zIndex: 2,
          color: COLORS.ink,
          opacity: titleIn,
          transform: `translateY(${interpolate(titleIn, [0, 1], [22, 0])}px)`,
        }}
      >
        AI Context Companion
      </h2>

      {/* Trust subline */}
      <p
        style={{
          fontSize: 26,
          color: COLORS.inkMuted,
          margin: 0,
          marginBottom: 34,
          zIndex: 2,
          opacity: titleIn,
        }}
      >
        100% Local · Zero Tracking · Built for Claude, ChatGPT &amp; Gemini
      </p>

      {/* Feature summary pills */}
      <div
        style={{
          display: 'flex',
          gap: 14,
          marginBottom: 42,
          zIndex: 2,
        }}
      >
        {PILLARS.map((item, i) => {
          const pIn = spring({
            frame: frame - (16 + i * 4),
            fps,
            config: SPRING_SNAPPY,
          });
          return (
            <div
              key={item}
              style={{
                padding: '11px 22px',
                borderRadius: 999,
                backgroundColor: COLORS.white,
                border: `1.5px solid ${COLORS.borderLight}`,
                boxShadow: '0 6px 20px rgba(24,24,27,0.05)',
                fontSize: 19,
                fontWeight: 600,
                color: COLORS.ink,
                opacity: pIn,
                transform: `translateY(${interpolate(pIn, [0, 1], [14, 0])}px)`,
              }}
            >
              {item}
            </div>
          );
        })}
      </div>

      {/* CTA Button + URL */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 16,
          zIndex: 2,
          opacity: ctaIn,
          transform: `scale(${interpolate(ctaIn, [0, 1], [0.92, 1])})`,
        }}
      >
        <div
          style={{
            padding: '20px 44px',
            borderRadius: 18,
            backgroundColor: COLORS.ink,
            color: COLORS.white,
            fontSize: 26,
            fontWeight: 800,
            letterSpacing: '-0.02em',
            boxShadow: '0 20px 50px rgba(24, 24, 27, 0.22)',
          }}
        >
          Add to Chrome — Free
        </div>
        <div
          style={{
            fontFamily: FONT_MONO,
            fontSize: 18,
            fontWeight: 600,
            color: COLORS.indigo,
          }}
        >
          ai-context-companion.vercel.app
        </div>
      </div>
    </AbsoluteFill>
  );
};
