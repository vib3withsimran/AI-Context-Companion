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
  FONT_SANS,
  GridBackdrop,
  SPRING_SMOOTH,
  SPRING_SNAPPY,
  fullBleedCenter,
} from '../theme';

const PLATFORMS = [
  { name: 'Claude', accent: '#D97757', bg: 'rgba(217, 119, 87, 0.14)' },
  { name: 'ChatGPT', accent: '#10A37F', bg: 'rgba(16, 163, 127, 0.14)' },
  { name: 'Gemini', accent: '#4F46E5', bg: 'rgba(79, 70, 229, 0.14)' },
];

export const HookScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const brandIn = spring({ frame, fps, config: SPRING_SNAPPY });
  const titleIn = spring({ frame: frame - 10, fps, config: SPRING_SMOOTH });
  const subIn = spring({ frame: frame - 26, fps, config: SPRING_SMOOTH });

  const exitZoom = interpolate(frame, [104, 120], [1, 1.1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const exitOpacity = interpolate(frame, [105, 120], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <AbsoluteFill
      style={{
        ...fullBleedCenter,
        backgroundColor: COLORS.bgLight,
        color: COLORS.ink,
        opacity: exitOpacity,
        transform: `scale(${exitZoom})`,
      }}
    >
      <GridBackdrop />

      <div
        style={{
          position: 'absolute',
          width: 960,
          height: 960,
          borderRadius: '50%',
          background:
            'radial-gradient(circle, rgba(99,102,241,0.16) 0%, rgba(250,250,248,0) 68%)',
          top: -220,
          pointerEvents: 'none',
        }}
      />

      {/* Brand badge */}
      <div
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 14,
          padding: '10px 22px',
          borderRadius: 999,
          backgroundColor: COLORS.white,
          border: `1.5px solid ${COLORS.borderLight}`,
          boxShadow: '0 10px 30px rgba(24,24,27,0.08)',
          marginBottom: 32,
          zIndex: 2,
          opacity: brandIn,
          transform: `translateY(${interpolate(brandIn, [0, 1], [18, 0])}px)`,
        }}
      >
        <Img
          src={staticFile('icon.png')}
          style={{ width: 32, height: 32, borderRadius: 8 }}
        />
        <span style={{ fontSize: 22, fontWeight: 700, letterSpacing: '-0.02em' }}>
          AI Context Companion
        </span>
      </div>

      {/* Headline */}
      <h1
        style={{
          fontFamily: FONT_SANS,
          fontSize: 78,
          fontWeight: 800,
          letterSpacing: '-0.04em',
          lineHeight: 1.08,
          textAlign: 'center',
          maxWidth: 1240,
          margin: 0,
          zIndex: 2,
          opacity: titleIn,
          transform: `translateY(${interpolate(titleIn, [0, 1], [28, 0])}px)`,
        }}
      >
        One browser companion for
        <br />
        <span style={{ color: COLORS.indigo }}>Claude, ChatGPT &amp; Gemini</span>
      </h1>

      {/* 1-line product explanation */}
      <p
        style={{
          marginTop: 28,
          fontSize: 30,
          fontWeight: 500,
          letterSpacing: '-0.015em',
          color: COLORS.inkMuted,
          zIndex: 2,
          opacity: subIn,
          transform: `translateY(${interpolate(subIn, [0, 1], [16, 0])}px)`,
        }}
      >
        Upgrade messy prompts · Compress &amp; transfer chats · Track Claude limits
      </p>

      {/* Platform pills */}
      <div style={{ display: 'flex', gap: 14, marginTop: 34, zIndex: 2 }}>
        {PLATFORMS.map((p, idx) => {
          const pillIn = spring({
            frame: frame - (32 + idx * 5),
            fps,
            config: SPRING_SNAPPY,
          });
          return (
            <div
              key={p.name}
              style={{
                padding: '10px 22px',
                borderRadius: 999,
                backgroundColor: p.bg,
                border: `1.5px solid ${p.accent}44`,
                color: COLORS.ink,
                fontSize: 20,
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                gap: 9,
                transform: `translateY(${interpolate(pillIn, [0, 1], [18, 0])}px)`,
                opacity: pillIn,
              }}
            >
              <span
                style={{
                  width: 9,
                  height: 9,
                  borderRadius: '50%',
                  backgroundColor: p.accent,
                }}
              />
              {p.name}
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
