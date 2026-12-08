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
import { Cursor, type CursorKeyframe } from '../components/Cursor';
import {
  COLORS,
  FONT_MONO,
  FONT_SANS,
  GridBackdrop,
  SPRING_SMOOTH,
  SPRING_SNAPPY,
} from '../theme';

// Local frames: 0 -> 148 (global 577 -> 725, ~4.9s)
const CURSOR_PATH: CursorKeyframe[] = [
  { frame: 8, x: 1620, y: 420 },
  { frame: 32, x: 1782, y: 342, click: true },
  { frame: 75, x: 1500, y: 520 },
];

export const RadarScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const enterOpacity = interpolate(frame, [0, 8], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const exitOpacity = interpolate(frame, [136, 148], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const leftIn = spring({ frame, fps, config: SPRING_SMOOTH });
  const toolbarIn = spring({ frame: frame - 4, fps, config: SPRING_SMOOTH });
  const popupOpen = spring({ frame: frame - 34, fps, config: SPRING_SNAPPY });

  let usagePct = 20;
  if (frame >= 10 && frame < 85) {
    usagePct = Math.round(
      interpolate(frame, [10, 65], [20, 80], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
      })
    );
  } else if (frame >= 85 && frame < 110) {
    usagePct = Math.round(
      interpolate(frame, [85, 105], [80, 0], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
      })
    );
  } else if (frame >= 110) {
    usagePct = 0;
  }

  const badgeColor =
    usagePct >= 75
      ? COLORS.roseBright
      : usagePct >= 50
        ? COLORS.amber
        : COLORS.emeraldBright;

  const statusLabel =
    usagePct === 0 && frame >= 95
      ? 'Window reset · 0%'
      : usagePct >= 75
        ? 'High usage · Pace replies'
        : 'Healthy · As of last reply';

  return (
    <AbsoluteFill
      style={{
        backgroundColor: COLORS.bgObsidian,
        color: COLORS.white,
        fontFamily: FONT_SANS,
        padding: '64px 88px',
        display: 'flex',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 64,
        opacity: enterOpacity * exitOpacity,
      }}
    >
      <GridBackdrop />

      <div
        style={{
          flex: 1,
          zIndex: 2,
          opacity: leftIn,
          transform: `translateX(${interpolate(leftIn, [0, 1], [-36, 0])}px)`,
        }}
      >
        <div
          style={{
            display: 'inline-block',
            padding: '10px 20px',
            borderRadius: 999,
            backgroundColor: COLORS.indigoGlow,
            border: `1.5px solid ${COLORS.indigoBright}55`,
            color: COLORS.indigoBright,
            fontSize: 20,
            fontWeight: 800,
            letterSpacing: '0.04em',
            textTransform: 'uppercase',
            marginBottom: 22,
          }}
        >
          Claude Usage Radar
        </div>

        <h2
          style={{
            fontSize: 86,
            fontWeight: 900,
            letterSpacing: '-0.045em',
            lineHeight: 1.0,
            margin: 0,
            marginBottom: 34,
          }}
        >
          Never get
          <br />
          blindsided.
        </h2>

        <div
          style={{
            display: 'inline-flex',
            alignItems: 'baseline',
            gap: 20,
            padding: '24px 36px',
            borderRadius: 24,
            backgroundColor: COLORS.bgSurface,
            border: `2.5px solid ${badgeColor}`,
            boxShadow: '0 20px 60px rgba(0,0,0,0.5)',
          }}
        >
          <span
            style={{
              fontFamily: FONT_MONO,
              fontSize: 80,
              fontWeight: 900,
              color: badgeColor,
            }}
          >
            {usagePct}%
          </span>
          <span style={{ fontSize: 28, fontWeight: 700, color: COLORS.textSoft }}>
            {statusLabel}
          </span>
        </div>
      </div>

      <div
        style={{
          width: 680,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-end',
          gap: 18,
          zIndex: 2,
        }}
      >
        <div
          style={{
            width: '100%',
            borderRadius: 20,
            backgroundColor: COLORS.bgElevated,
            border: `2px solid ${COLORS.borderBright}`,
            padding: '16px 24px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            opacity: toolbarIn,
          }}
        >
          <div
            style={{
              flex: 1,
              marginRight: 22,
              padding: '11px 20px',
              borderRadius: 999,
              backgroundColor: COLORS.bgObsidian,
              fontFamily: FONT_MONO,
              fontSize: 20,
              color: COLORS.textSoft,
            }}
          >
            claude.ai/new
          </div>

          <div
            style={{
              position: 'relative',
              display: 'flex',
              alignItems: 'center',
              transform: `scale(${frame >= 32 && frame <= 38 ? 0.92 : 1})`,
            }}
          >
            <Img
              src={staticFile('icon.png')}
              style={{
                width: 46,
                height: 46,
                borderRadius: 11,
                border: `1.5px solid ${COLORS.borderBright}`,
              }}
            />
            <span
              style={{
                position: 'absolute',
                right: -14,
                bottom: -8,
                fontFamily: FONT_MONO,
                fontSize: 16,
                fontWeight: 900,
                padding: '3px 8px',
                borderRadius: 8,
                backgroundColor: badgeColor,
                color: COLORS.bgObsidian,
              }}
            >
              {usagePct}%
            </span>
          </div>
        </div>

        <div
          style={{
            width: 540,
            borderRadius: 28,
            backgroundColor: COLORS.popupBg,
            color: COLORS.white,
            border: `2px solid ${COLORS.borderBright}`,
            boxShadow: '0 40px 100px -20px rgba(0, 0, 0, 0.85)',
            padding: 34,
            transformOrigin: 'top right',
            opacity: popupOpen,
            transform: `scale(${interpolate(popupOpen, [0, 1], [0.88, 1])})`,
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: 24,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <Img
                src={staticFile('icon.png')}
                style={{ width: 40, height: 40, borderRadius: 10 }}
              />
              <div>
                <div style={{ fontSize: 22, fontWeight: 800 }}>
                  AI Context Companion
                </div>
                <div style={{ fontSize: 16, color: COLORS.textMuted }}>
                  Claude Usage Radar
                </div>
              </div>
            </div>

            <div
              style={{
                fontFamily: FONT_MONO,
                fontSize: 20,
                fontWeight: 900,
                padding: '7px 15px',
                borderRadius: 12,
                backgroundColor: badgeColor,
                color: COLORS.bgObsidian,
              }}
            >
              {usagePct}%
            </div>
          </div>

          <div
            style={{
              backgroundColor: COLORS.popupCard,
              borderRadius: 18,
              padding: 24,
              border: `1px solid ${COLORS.borderDark}`,
              marginBottom: 18,
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: 20,
                fontWeight: 700,
                marginBottom: 14,
              }}
            >
              <span>5-Hour Session Limit</span>
              <span style={{ fontFamily: FONT_MONO }}>{usagePct}%</span>
            </div>
            <div
              style={{
                height: 14,
                borderRadius: 999,
                backgroundColor: 'rgba(255,255,255,0.12)',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  width: `${usagePct}%`,
                  height: '100%',
                  borderRadius: 999,
                  backgroundColor: badgeColor,
                }}
              />
            </div>
          </div>

          <div
            style={{
              backgroundColor: COLORS.popupCard,
              borderRadius: 18,
              padding: 24,
              border: `1px solid ${COLORS.borderDark}`,
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: 20,
                fontWeight: 700,
                marginBottom: 14,
              }}
            >
              <span>Weekly Quota</span>
              <span style={{ fontFamily: FONT_MONO }}>34%</span>
            </div>
            <div
              style={{
                height: 12,
                borderRadius: 999,
                backgroundColor: 'rgba(255,255,255,0.12)',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  width: '34%',
                  height: '100%',
                  borderRadius: 999,
                  backgroundColor: COLORS.indigoBright,
                }}
              />
            </div>
          </div>
        </div>
      </div>

      <Cursor keyframes={CURSOR_PATH} fadeOutAt={134} />
    </AbsoluteFill>
  );
};
