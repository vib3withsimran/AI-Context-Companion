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
} from '../theme';

// 0 -> 78f (global 137 -> 215)
export const SolutionScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const enterOpacity = interpolate(frame, [0, 8], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const exitOpacity = interpolate(frame, [66, 78], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const brandIn = spring({ frame, fps, config: SPRING_SNAPPY });
  const titleIn = spring({ frame: frame - 4, fps, config: SPRING_SMOOTH });
  const pillIn = spring({ frame: frame - 14, fps, config: SPRING_SNAPPY });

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
        opacity: enterOpacity * exitOpacity,
      }}
    >
      <GridBackdrop />

      <div
        style={{
          position: 'absolute',
          width: 1100,
          height: 1100,
          borderRadius: '50%',
          background:
            'radial-gradient(circle, rgba(99,102,241,0.26) 0%, rgba(5,6,11,0) 65%)',
          right: -200,
          pointerEvents: 'none',
        }}
      />

      <div
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 16,
          padding: '12px 26px',
          borderRadius: 999,
          backgroundColor: COLORS.bgElevated,
          border: `1.5px solid ${COLORS.borderBright}`,
          marginBottom: 34,
          zIndex: 2,
          opacity: brandIn,
          transform: `translateY(${interpolate(brandIn, [0, 1], [16, 0])}px)`,
        }}
      >
        <Img
          src={staticFile('icon.png')}
          style={{ width: 38, height: 38, borderRadius: 9 }}
        />
        <span style={{ fontSize: 28, fontWeight: 800 }}>
          AI Context Companion
        </span>
      </div>

      <h2
        style={{
          fontSize: 134,
          fontWeight: 900,
          letterSpacing: '-0.05em',
          lineHeight: 0.98,
          margin: 0,
          marginBottom: 44,
          zIndex: 2,
          opacity: titleIn,
          transform: `translateY(${interpolate(titleIn, [0, 1], [28, 0])}px)`,
        }}
      >
        One click.
        <br />
        <span style={{ color: COLORS.indigoBright }}>Context preserved.</span>
      </h2>

      <div
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          borderRadius: 999,
          backgroundColor: COLORS.popupBg,
          border: `2px solid ${COLORS.borderBright}`,
          color: COLORS.white,
          padding: 10,
          boxShadow: '0 26px 70px rgba(99, 102, 241, 0.45)',
          zIndex: 2,
          opacity: pillIn,
          transform: `scale(${interpolate(pillIn, [0, 1], [0.85, 1])})`,
        }}
      >
        <div
          style={{
            padding: '18px 36px',
            borderRadius: 999,
            background: 'linear-gradient(135deg, #6366F1 0%, #4F46E5 100%)',
            fontSize: 32,
            fontWeight: 800,
          }}
        >
          ✨ Improve
        </div>
        <div
          style={{
            width: 1.5,
            height: 36,
            backgroundColor: 'rgba(255,255,255,0.2)',
            margin: '0 12px',
          }}
        />
        <div style={{ padding: '18px 34px', fontSize: 32, fontWeight: 700 }}>
          🧠 Companion ▾
        </div>
      </div>
    </AbsoluteFill>
  );
};
