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
} from '../theme';

const PILLARS = [
  '📦 97% Context Capsule',
  '⚡ Local Heuristics + 🔑 BYOK',
  '🛡️ Secret Guard',
  '📊 Claude Usage Radar',
];

// Local frames: 0 -> 183 (global 717 -> 900)
export const ClosingScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const enterOpacity = interpolate(frame, [0, 8], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const payoffIn = spring({ frame, fps, config: SPRING_SMOOTH });
  const payoffOut = interpolate(frame, [52, 65], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const closeFrame = frame - 64;
  const logoIn = spring({ frame: closeFrame, fps, config: SPRING_SNAPPY });
  const titleIn = spring({
    frame: closeFrame - 6,
    fps,
    config: SPRING_SMOOTH,
  });
  const ctaIn = spring({ frame: closeFrame - 16, fps, config: SPRING_SNAPPY });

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
        opacity: enterOpacity,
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
            'radial-gradient(circle, rgba(99,102,241,0.24) 0%, rgba(5,6,11,0) 65%)',
          right: -180,
          pointerEvents: 'none',
        }}
      />

      {frame < 67 && (
        <div
          style={{
            opacity: payoffIn * payoffOut,
            transform: `translateY(${interpolate(payoffIn, [0, 1], [28, 0])}px)`,
            zIndex: 3,
          }}
        >
          <h2
            style={{
              fontSize: 128,
              fontWeight: 900,
              letterSpacing: '-0.05em',
              lineHeight: 0.98,
              margin: 0,
            }}
          >
            Your context.
            <br />
            Your keys.
            <br />
            <span style={{ color: COLORS.indigoBright }}>Zero lock-in.</span>
          </h2>
        </div>
      )}

      {frame >= 64 && (
        <div
          style={{
            width: '100%',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'flex-start',
            zIndex: 2,
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 24,
              marginBottom: 28,
              opacity: logoIn,
              transform: `scale(${interpolate(logoIn, [0, 1], [0.85, 1])})`,
            }}
          >
            <Img
              src={staticFile('icon.png')}
              style={{
                width: 96,
                height: 96,
                borderRadius: 24,
                boxShadow: '0 22px 60px rgba(99, 102, 241, 0.45)',
                border: `2px solid ${COLORS.borderBright}`,
              }}
            />
            <h2
              style={{
                fontSize: 92,
                fontWeight: 900,
                letterSpacing: '-0.045em',
                margin: 0,
                opacity: titleIn,
              }}
            >
              AI Context Companion
            </h2>
          </div>

          <p
            style={{
              fontSize: 34,
              fontWeight: 600,
              color: COLORS.textSoft,
              margin: 0,
              marginBottom: 34,
              opacity: titleIn,
            }}
          >
            100% Client-Side · BYOK Optional · Zero Tracking
          </p>

          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: 16,
              marginBottom: 46,
            }}
          >
            {PILLARS.map((item, i) => {
              const pIn = spring({
                frame: closeFrame - (10 + i * 3),
                fps,
                config: SPRING_SNAPPY,
              });
              return (
                <div
                  key={item}
                  style={{
                    padding: '14px 26px',
                    borderRadius: 999,
                    backgroundColor: COLORS.bgElevated,
                    border: `1.5px solid ${COLORS.borderBright}`,
                    fontSize: 24,
                    fontWeight: 700,
                    opacity: pIn,
                    transform: `translateY(${interpolate(pIn, [0, 1], [14, 0])}px)`,
                  }}
                >
                  {item}
                </div>
              );
            })}
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 28,
              opacity: ctaIn,
              transform: `scale(${interpolate(ctaIn, [0, 1], [0.92, 1])})`,
            }}
          >
            <div
              style={{
                padding: '24px 52px',
                borderRadius: 20,
                backgroundColor: COLORS.white,
                color: COLORS.bgObsidian,
                fontSize: 32,
                fontWeight: 900,
                letterSpacing: '-0.02em',
                boxShadow: '0 22px 60px rgba(255, 255, 255, 0.24)',
              }}
            >
              Free on Chrome Web Store
            </div>
            <div
              style={{
                fontFamily: FONT_MONO,
                fontSize: 26,
                fontWeight: 700,
                color: COLORS.indigoBright,
              }}
            >
              ai-context-companion.vercel.app
            </div>
          </div>
        </div>
      )}
    </AbsoluteFill>
  );
};
