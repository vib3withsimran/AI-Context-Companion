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
  GridBackdrop,
  SPRING_SMOOTH,
  SPRING_SNAPPY,
  fullBleedCenter,
} from '../theme';

const CURSOR_PATH: CursorKeyframe[] = [
  { frame: 10, x: 1380, y: 420 },
  { frame: 45, x: 1278, y: 406, click: true }, // Chrome toolbar extension icon
  { frame: 105, x: 1120, y: 520 },
];

export const RadarScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const enterOpacity = interpolate(frame, [0, 12], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const exitOpacity = interpolate(frame, [204, 220], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const headerIn = spring({ frame, fps, config: SPRING_SMOOTH });
  const toolbarIn = spring({ frame: frame - 8, fps, config: SPRING_SMOOTH });
  const popupOpen = spring({ frame: frame - 48, fps, config: SPRING_SNAPPY });

  let usagePct = 20;
  if (frame >= 15 && frame < 120) {
    usagePct = Math.round(
      interpolate(frame, [15, 90], [20, 80], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
      })
    );
  } else if (frame >= 120 && frame < 155) {
    usagePct = Math.round(
      interpolate(frame, [120, 148], [80, 0], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
      })
    );
  } else if (frame >= 155) {
    usagePct = 0;
  }

  const badgeColor =
    usagePct >= 75
      ? COLORS.rose
      : usagePct >= 50
        ? COLORS.amber
        : COLORS.emerald;

  const statusLabel =
    usagePct === 0 && frame >= 135
      ? 'Window reset · 0%'
      : usagePct >= 75
        ? 'High usage · Pace replies'
        : 'Healthy · As of last reply';

  return (
    <AbsoluteFill
      style={{
        ...fullBleedCenter,
        backgroundColor: COLORS.bgLight,
        color: COLORS.ink,
        opacity: enterOpacity * exitOpacity,
      }}
    >
      <GridBackdrop />

      {/* Header */}
      <div
        style={{
          textAlign: 'center',
          marginBottom: 28,
          zIndex: 2,
          opacity: headerIn,
          transform: `translateY(${interpolate(headerIn, [0, 1], [18, 0])}px)`,
        }}
      >
        <span
          style={{
            display: 'inline-block',
            padding: '7px 16px',
            borderRadius: 999,
            backgroundColor: COLORS.indigoSoft,
            color: COLORS.indigo,
            fontSize: 16,
            fontWeight: 700,
            letterSpacing: '0.05em',
            textTransform: 'uppercase',
            marginBottom: 10,
          }}
        >
          Claude Usage Radar
        </span>
        <h2
          style={{
            fontSize: 48,
            fontWeight: 800,
            letterSpacing: '-0.03em',
            margin: 0,
            color: COLORS.ink,
          }}
        >
          Live 5-hour &amp; weekly limits right in your toolbar
        </h2>
      </div>

      {/* Light Chrome Toolbar + Dark-Glass Extension Popup */}
      <div
        style={{
          width: 720,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-end',
          gap: 16,
          zIndex: 2,
        }}
      >
        {/* Light Chrome Address + Extension Toolbar */}
        <div
          style={{
            width: '100%',
            borderRadius: 18,
            backgroundColor: COLORS.white,
            border: `1.5px solid ${COLORS.borderLight}`,
            boxShadow: '0 16px 40px -12px rgba(24,24,27,0.12)',
            padding: '14px 22px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            opacity: toolbarIn,
            transform: `translateY(${interpolate(toolbarIn, [0, 1], [-16, 0])}px)`,
          }}
        >
          <div
            style={{
              flex: 1,
              marginRight: 20,
              padding: '9px 18px',
              borderRadius: 999,
              backgroundColor: '#F4F4F5',
              fontFamily: FONT_MONO,
              fontSize: 16,
              color: COLORS.inkMuted,
            }}
          >
            claude.ai/new
          </div>

          <div
            style={{
              position: 'relative',
              display: 'flex',
              alignItems: 'center',
              transform: `scale(${frame >= 45 && frame <= 51 ? 0.92 : frame >= 36 && frame < 45 ? 1.06 : 1})`,
            }}
          >
            <Img
              src={staticFile('icon.png')}
              style={{
                width: 38,
                height: 38,
                borderRadius: 9,
                border: `1px solid ${COLORS.borderLight}`,
              }}
            />
            <span
              style={{
                position: 'absolute',
                right: -12,
                bottom: -7,
                fontFamily: FONT_MONO,
                fontSize: 13,
                fontWeight: 800,
                padding: '3px 7px',
                borderRadius: 7,
                backgroundColor: badgeColor,
                color: COLORS.white,
                boxShadow: '0 3px 10px rgba(0,0,0,0.28)',
              }}
            >
              {usagePct}%
            </span>
          </div>
        </div>

        {/* Real Dark-Glass Extension Popup floating on Light Canvas */}
        <div
          style={{
            width: 480,
            borderRadius: 24,
            backgroundColor: COLORS.popupBg,
            color: COLORS.white,
            border: `1.5px solid rgba(255,255,255,0.16)`,
            boxShadow:
              '0 34px 90px -20px rgba(14, 16, 31, 0.45), 0 0 0 1px rgba(14,16,31,0.08)',
            padding: 30,
            transformOrigin: 'top right',
            opacity: popupOpen,
            transform: `perspective(1200px) rotateX(${interpolate(popupOpen, [0, 1], [-8, 0])}deg) scale(${interpolate(popupOpen, [0, 1], [0.88, 1])})`,
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: 22,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <Img
                src={staticFile('icon.png')}
                style={{ width: 34, height: 34, borderRadius: 8 }}
              />
              <div>
                <div style={{ fontSize: 19, fontWeight: 700 }}>
                  AI Context Companion
                </div>
                <div style={{ fontSize: 14, color: '#A1A1AA' }}>
                  Claude Usage Radar
                </div>
              </div>
            </div>

            <div
              style={{
                fontFamily: FONT_MONO,
                fontSize: 17,
                fontWeight: 800,
                padding: '6px 13px',
                borderRadius: 10,
                backgroundColor: badgeColor,
              }}
            >
              {usagePct}%
            </div>
          </div>

          <div
            style={{
              backgroundColor: COLORS.popupCard,
              borderRadius: 16,
              padding: 20,
              border: `1px solid ${COLORS.popupBorder}`,
              marginBottom: 16,
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: 17,
                color: COLORS.white,
                fontWeight: 600,
                marginBottom: 12,
              }}
            >
              <span>5-Hour Session Limit</span>
              <span style={{ fontFamily: FONT_MONO, fontWeight: 800 }}>
                {usagePct}%
              </span>
            </div>
            <div
              style={{
                height: 12,
                borderRadius: 999,
                backgroundColor: 'rgba(255,255,255,0.1)',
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
            <div style={{ marginTop: 10, fontSize: 15, color: '#D4D4D8' }}>
              {statusLabel}
            </div>
          </div>

          <div
            style={{
              backgroundColor: COLORS.popupCard,
              borderRadius: 16,
              padding: 20,
              border: `1px solid ${COLORS.popupBorder}`,
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: 17,
                color: COLORS.white,
                fontWeight: 600,
                marginBottom: 12,
              }}
            >
              <span>Weekly Quota</span>
              <span style={{ fontFamily: FONT_MONO, fontWeight: 800 }}>34%</span>
            </div>
            <div
              style={{
                height: 10,
                borderRadius: 999,
                backgroundColor: 'rgba(255,255,255,0.1)',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  width: '34%',
                  height: '100%',
                  borderRadius: 999,
                  backgroundColor: COLORS.indigo,
                }}
              />
            </div>
            <div style={{ marginTop: 10, fontSize: 15, color: '#D4D4D8' }}>
              100% local · Zero external API calls
            </div>
          </div>
        </div>
      </div>

      <Cursor keyframes={CURSOR_PATH} fadeOutAt={202} />
    </AbsoluteFill>
  );
};
