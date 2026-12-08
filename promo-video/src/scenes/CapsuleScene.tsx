import React from 'react';
import {
  AbsoluteFill,
  interpolate,
  spring,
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

// Local frames: 0 -> 198 (global 207 -> 405, ~6.6s)
// 80: Click Compress & Copy Capsule (global 287)
// 130: Click ChatGPT · New Chat tab (global 337)
const CURSOR_PATH: CursorKeyframe[] = [
  { frame: 12, x: 1580, y: 840 },
  { frame: 80, x: 1640, y: 722, click: true },
  { frame: 130, x: 1270, y: 274, click: true },
  { frame: 165, x: 1320, y: 540 },
];

export const CapsuleScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const enterOpacity = interpolate(frame, [0, 8], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const exitOpacity = interpolate(frame, [186, 198], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const stageIn = spring({ frame, fps, config: SPRING_SMOOTH });
  const isSecretRedacted = frame >= 42;
  const isCompressed = frame >= 83;
  const isChatGptTab = frame >= 130;

  // Purposeful micro-zoom on right browser during redaction + copy
  const microZoom = interpolate(frame, [40, 85, 130], [1, 1.045, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const scanY = interpolate(frame, [20, 52], [0, 100], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const showScan = frame >= 20 && frame <= 54;

  const animatedTokens = isCompressed
    ? Math.round(
        interpolate(frame, [83, 108], [9410, 280], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        })
      )
    : 9410;

  const capsuleDropIn = spring({
    frame: frame - 136,
    fps,
    config: SPRING_SNAPPY,
  });

  return (
    <AbsoluteFill
      style={{
        backgroundColor: COLORS.bgObsidian,
        color: COLORS.white,
        fontFamily: FONT_SANS,
        padding: '64px 72px',
        display: 'flex',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 54,
        opacity: enterOpacity * exitOpacity,
      }}
    >
      <GridBackdrop />

      {/* Left Focal Column */}
      <div
        style={{
          width: 610,
          zIndex: 2,
          opacity: stageIn,
          transform: `translateX(${interpolate(stageIn, [0, 1], [-36, 0])}px)`,
        }}
      >
        <div
          style={{
            display: 'inline-block',
            padding: '10px 20px',
            borderRadius: 999,
            backgroundColor: COLORS.emeraldGlow,
            border: `1.5px solid ${COLORS.emeraldBright}55`,
            color: COLORS.emeraldBright,
            fontSize: 20,
            fontWeight: 800,
            letterSpacing: '0.04em',
            textTransform: 'uppercase',
            marginBottom: 22,
          }}
        >
          1-Click Context Handoff
        </div>

        <h2
          style={{
            fontSize: 76,
            fontWeight: 900,
            letterSpacing: '-0.045em',
            lineHeight: 1.02,
            margin: 0,
            marginBottom: 28,
          }}
        >
          {isChatGptTab
            ? 'Continue in any AI. Zero re-explaining.'
            : '97% smaller. Secrets scrubbed.'}
        </h2>

        <div
          style={{
            padding: '28px 34px',
            borderRadius: 24,
            backgroundColor: COLORS.bgSurface,
            border: `2.5px solid ${isCompressed ? COLORS.emeraldBright : COLORS.borderDark}`,
            boxShadow: isCompressed
              ? '0 24px 60px rgba(16, 185, 129, 0.2)'
              : '0 20px 50px rgba(0,0,0,0.45)',
          }}
        >
          <div
            style={{
              fontFamily: FONT_MONO,
              fontSize: 20,
              fontWeight: 800,
              color: COLORS.textMuted,
              marginBottom: 6,
            }}
          >
            CONTEXT SIZE
          </div>
          <div
            style={{
              fontFamily: FONT_MONO,
              fontSize: 66,
              fontWeight: 900,
              color: isCompressed ? COLORS.emeraldBright : COLORS.white,
              letterSpacing: '-0.03em',
            }}
          >
            {animatedTokens.toLocaleString()} tok
          </div>
          <div
            style={{
              marginTop: 8,
              fontSize: 24,
              fontWeight: 800,
              color: isCompressed ? COLORS.emeraldBright : COLORS.indigoBright,
            }}
          >
            {isCompressed
              ? '✓ -97% compressed · Ready'
              : '⚡ Local Heuristics · 0ms'}
          </div>
        </div>
      </div>

      {/* Right Column: Dark Browser Window with Micro-Zoom */}
      <div
        style={{
          flex: 1,
          borderRadius: 28,
          backgroundColor: COLORS.bgSurface,
          border: `2px solid ${COLORS.borderBright}`,
          boxShadow: '0 40px 100px -20px rgba(0, 0, 0, 0.8)',
          overflow: 'hidden',
          zIndex: 2,
          opacity: stageIn,
          transform: `translateX(${interpolate(stageIn, [0, 1], [40, 0])}px) scale(${microZoom})`,
        }}
      >
        {/* Tab Strip */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            padding: '18px 24px 0',
            backgroundColor: COLORS.bgObsidian,
            borderBottom: `1.5px solid ${COLORS.borderDark}`,
          }}
        >
          <div style={{ display: 'flex', gap: 8, marginRight: 14, paddingBottom: 14 }}>
            <span style={{ width: 13, height: 13, borderRadius: '50%', backgroundColor: '#EF4444' }} />
            <span style={{ width: 13, height: 13, borderRadius: '50%', backgroundColor: '#F59E0B' }} />
            <span style={{ width: 13, height: 13, borderRadius: '50%', backgroundColor: '#10B981' }} />
          </div>

          <div
            style={{
              padding: '14px 26px',
              borderTopLeftRadius: 14,
              borderTopRightRadius: 14,
              backgroundColor: !isChatGptTab ? COLORS.bgSurface : 'transparent',
              color: !isChatGptTab ? COLORS.white : COLORS.textMuted,
              fontWeight: 800,
              fontSize: 22,
              borderTop: !isChatGptTab ? '3px solid #D97757' : '3px solid transparent',
            }}
          >
            Claude Thread
          </div>

          <div
            style={{
              padding: '14px 26px',
              borderTopLeftRadius: 14,
              borderTopRightRadius: 14,
              backgroundColor: isChatGptTab ? COLORS.bgSurface : 'transparent',
              color: isChatGptTab ? COLORS.white : COLORS.textMuted,
              fontWeight: 800,
              fontSize: 22,
              borderTop: isChatGptTab ? '3px solid #10A37F' : '3px solid transparent',
            }}
          >
            ChatGPT · New Chat
          </div>
        </div>

        <div style={{ padding: 36, minHeight: 500, position: 'relative' }}>
          {!isChatGptTab ? (
            <>
              <div
                style={{
                  position: 'relative',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 18,
                  fontSize: 25,
                  lineHeight: 1.45,
                }}
              >
                {showScan && (
                  <div
                    style={{
                      position: 'absolute',
                      left: 0,
                      right: 0,
                      top: `${scanY}%`,
                      height: 5,
                      backgroundColor: COLORS.emeraldBright,
                      boxShadow: `0 0 26px 6px ${COLORS.emeraldBright}`,
                      zIndex: 10,
                    }}
                  />
                )}

                <div
                  style={{
                    padding: '20px 24px',
                    borderRadius: 16,
                    backgroundColor: isCompressed ? COLORS.indigoGlow : COLORS.bgElevated,
                    border: `1px solid ${COLORS.borderDark}`,
                    fontWeight: 600,
                  }}
                >
                  {isCompressed
                    ? 'Goal: Fix Next.js Edge middleware redirect loop (sameSite=lax, bypass /api/auth)'
                    : 'User: My Next.js middleware keeps redirecting /dashboard back to /login...'}
                </div>

                <div
                  style={{
                    padding: '20px 24px',
                    borderRadius: 16,
                    backgroundColor: isSecretRedacted
                      ? COLORS.emeraldGlow
                      : COLORS.roseGlow,
                    border: `2px solid ${isSecretRedacted ? COLORS.emeraldBright : COLORS.roseBright}`,
                    fontWeight: 700,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 14,
                  }}
                >
                  <span>
                    {isSecretRedacted
                      ? '🛡️ Secret Guard: Scrubbed'
                      : '⚠️ sk-ant-api03-x9K2...91z'}
                  </span>
                  <span
                    style={{
                      fontFamily: FONT_MONO,
                      fontSize: 20,
                      fontWeight: 800,
                      padding: '6px 14px',
                      borderRadius: 10,
                      backgroundColor: COLORS.bgObsidian,
                      color: isSecretRedacted ? COLORS.emeraldBright : COLORS.roseBright,
                    }}
                  >
                    {isSecretRedacted ? '[REDACTED_API_KEY]' : 'EXPOSED'}
                  </span>
                </div>

                {!isCompressed && (
                  <div
                    style={{
                      padding: '20px 24px',
                      borderRadius: 16,
                      backgroundColor: COLORS.bgElevated,
                      border: `1px solid ${COLORS.borderDark}`,
                      color: COLORS.textMuted,
                    }}
                  >
                    + 39 verbose logs &amp; follow-ups
                  </div>
                )}
              </div>

              <div
                style={{
                  marginTop: 42,
                  display: 'flex',
                  justifyContent: 'flex-end',
                }}
              >
                <div
                  style={{
                    padding: '18px 34px',
                    borderRadius: 16,
                    background: isCompressed
                      ? COLORS.emerald
                      : 'linear-gradient(135deg, #6366F1 0%, #4F46E5 100%)',
                    color: COLORS.white,
                    fontSize: 24,
                    fontWeight: 800,
                    boxShadow: '0 14px 36px rgba(99,102,241,0.4)',
                    transform: `scale(${frame >= 80 && frame <= 86 ? 0.96 : 1})`,
                  }}
                >
                  {isCompressed
                    ? '✓ Copied (280 tokens)'
                    : 'Compress & Copy Capsule'}
                </div>
              </div>
            </>
          ) : (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                height: 410,
              }}
            >
              <div style={{ fontSize: 30, fontWeight: 800 }}>
                ChatGPT — Full Context Pasted
              </div>

              <div
                style={{
                  borderRadius: 20,
                  backgroundColor: COLORS.bgElevated,
                  border: `2.5px solid ${COLORS.emeraldBright}`,
                  padding: 30,
                  fontSize: 25,
                  lineHeight: 1.55,
                  transform: `translateY(${interpolate(capsuleDropIn, [0, 1], [24, 0])}px)`,
                  opacity: capsuleDropIn,
                }}
              >
                <div
                  style={{
                    color: COLORS.emeraldBright,
                    fontWeight: 800,
                    marginBottom: 14,
                  }}
                >
                  ✓ AI Context Capsule (280 tokens)
                </div>
                <div>• <strong>Goal:</strong> Fix Edge middleware redirect loop</div>
                <div>• <strong>Decisions:</strong> sameSite=lax, bypass /api/auth</div>
                <div>• <strong>Secrets:</strong> [REDACTED_API_KEY]</div>
              </div>

              <div
                style={{
                  fontSize: 24,
                  color: COLORS.emeraldBright,
                  fontWeight: 800,
                }}
              >
                1 click. Zero leaked keys.
              </div>
            </div>
          )}
        </div>
      </div>

      <Cursor keyframes={CURSOR_PATH} fadeOutAt={184} />
    </AbsoluteFill>
  );
};
