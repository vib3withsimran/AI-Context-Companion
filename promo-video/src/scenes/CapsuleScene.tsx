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
  fullBleedCenter,
} from '../theme';

const CURSOR_PATH: CursorKeyframe[] = [
  { frame: 20, x: 1320, y: 805 },
  { frame: 145, x: 1380, y: 785, click: true }, // Compress & Copy Capsule
  { frame: 215, x: 880, y: 388, click: true }, // ChatGPT tab
  { frame: 270, x: 900, y: 540 },
];

export const CapsuleScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const enterOpacity = interpolate(frame, [0, 12], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const exitOpacity = interpolate(frame, [324, 340], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const stageIn = spring({ frame, fps, config: SPRING_SMOOTH });
  const isSecretRedacted = frame >= 78;
  const isCompressed = frame >= 148;
  const isChatGptTab = frame >= 215;

  const scanY = interpolate(frame, [45, 95], [0, 100], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const showScan = frame >= 45 && frame <= 97;

  const animatedTokens = isCompressed
    ? Math.round(
        interpolate(frame, [148, 182], [9410, 280], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        })
      )
    : 9410;

  const capsuleDropIn = spring({
    frame: frame - 224,
    fps,
    config: SPRING_SNAPPY,
  });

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
          marginBottom: 26,
          zIndex: 2,
          opacity: stageIn,
          transform: `translateY(${interpolate(stageIn, [0, 1], [18, 0])}px)`,
        }}
      >
        <span
          style={{
            display: 'inline-block',
            padding: '7px 16px',
            borderRadius: 999,
            backgroundColor: COLORS.emeraldSoft,
            color: '#047857',
            fontSize: 16,
            fontWeight: 700,
            letterSpacing: '0.05em',
            textTransform: 'uppercase',
            marginBottom: 10,
          }}
        >
          Context Capsule + Secret Guard
        </span>
        <h2
          style={{
            fontSize: 46,
            fontWeight: 800,
            letterSpacing: '-0.03em',
            margin: 0,
            color: COLORS.ink,
          }}
        >
          {isChatGptTab
            ? 'Paste 1 compact Capsule — continue anywhere'
            : 'Switching AI tools? Don’t lose your chat context'}
        </h2>
      </div>

      {/* Consistent Light Browser Window */}
      <div
        style={{
          width: 1240,
          borderRadius: 26,
          backgroundColor: COLORS.white,
          border: `1.5px solid ${COLORS.borderLight}`,
          boxShadow:
            '0 36px 90px -24px rgba(24, 24, 27, 0.18), 0 0 0 1px rgba(24,24,27,0.04)',
          overflow: 'hidden',
          zIndex: 2,
          fontFamily: FONT_SANS,
          transform: `perspective(1400px) rotateX(${interpolate(stageIn, [0, 1], [4, 1])}deg) scale(${interpolate(stageIn, [0, 1], [0.95, 1])})`,
          opacity: stageIn,
        }}
      >
        {/* Browser Tab Strip */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            padding: '16px 24px 0',
            backgroundColor: '#F4F4F5',
            borderBottom: `1px solid ${COLORS.borderLight}`,
          }}
        >
          <div style={{ display: 'flex', gap: 8, marginRight: 16, paddingBottom: 14 }}>
            <span style={{ width: 12, height: 12, borderRadius: '50%', backgroundColor: '#EF4444' }} />
            <span style={{ width: 12, height: 12, borderRadius: '50%', backgroundColor: '#F59E0B' }} />
            <span style={{ width: 12, height: 12, borderRadius: '50%', backgroundColor: '#10B981' }} />
          </div>

          <div
            style={{
              padding: '12px 24px',
              borderTopLeftRadius: 12,
              borderTopRightRadius: 12,
              backgroundColor: !isChatGptTab ? COLORS.white : 'transparent',
              color: !isChatGptTab ? COLORS.ink : COLORS.inkMuted,
              fontWeight: 700,
              fontSize: 18,
              borderTop: !isChatGptTab ? '2.5px solid #D97757' : '2.5px solid transparent',
              display: 'flex',
              alignItems: 'center',
              gap: 9,
            }}
          >
            <span style={{ width: 10, height: 10, borderRadius: '50%', backgroundColor: '#D97757' }} />
            Claude · 42-Message Thread
          </div>

          <div
            style={{
              padding: '12px 24px',
              borderTopLeftRadius: 12,
              borderTopRightRadius: 12,
              backgroundColor: isChatGptTab ? COLORS.white : 'transparent',
              color: isChatGptTab ? COLORS.ink : COLORS.inkMuted,
              fontWeight: 700,
              fontSize: 18,
              borderTop: isChatGptTab ? '2.5px solid #10A37F' : '2.5px solid transparent',
              display: 'flex',
              alignItems: 'center',
              gap: 9,
            }}
          >
            <span style={{ width: 10, height: 10, borderRadius: '50%', backgroundColor: '#10A37F' }} />
            ChatGPT · New Chat
          </div>
        </div>

        {/* Tab Body */}
        <div style={{ padding: 36, minHeight: 450, position: 'relative' }}>
          {!isChatGptTab ? (
            <>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: 22,
                }}
              >
                <div style={{ fontSize: 24, fontWeight: 700, color: COLORS.ink }}>
                  {isCompressed
                    ? 'Context Capsule Generated'
                    : 'Long Conversation (42 messages)'}
                </div>
                <div
                  style={{
                    fontFamily: FONT_MONO,
                    fontSize: 19,
                    fontWeight: 800,
                    padding: '8px 18px',
                    borderRadius: 999,
                    backgroundColor: isCompressed
                      ? COLORS.emeraldSoft
                      : COLORS.roseSoft,
                    color: isCompressed ? '#047857' : '#BE123C',
                  }}
                >
                  {animatedTokens.toLocaleString()} tokens
                  {isCompressed ? ' · -97% saved' : ''}
                </div>
              </div>

              <div
                style={{
                  position: 'relative',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 14,
                  fontSize: 21,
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
                      height: 4,
                      backgroundColor: COLORS.emerald,
                      boxShadow: `0 0 20px 4px ${COLORS.emerald}`,
                      zIndex: 10,
                    }}
                  />
                )}

                <div
                  style={{
                    padding: '16px 22px',
                    borderRadius: 14,
                    backgroundColor: isCompressed ? COLORS.indigoSoft : '#F4F4F5',
                    color: COLORS.ink,
                    fontWeight: 500,
                  }}
                >
                  {isCompressed ? (
                    <>
                      <strong style={{ color: COLORS.indigo }}>Summary: </strong>
                      Fix Next.js Edge middleware redirect loop (preserve sameSite=lax JWT, bypass /api/auth)
                    </>
                  ) : (
                    'User: My Next.js middleware keeps redirecting /dashboard back to /login...'
                  )}
                </div>

                {/* Secret Guard Row */}
                <div
                  style={{
                    padding: '16px 22px',
                    borderRadius: 14,
                    backgroundColor: isSecretRedacted
                      ? COLORS.emeraldSoft
                      : COLORS.roseSoft,
                    border: `1.5px solid ${isSecretRedacted ? COLORS.emerald : COLORS.rose}`,
                    color: COLORS.ink,
                    fontWeight: 600,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <span>
                    {isSecretRedacted
                      ? '🛡️ Secret Guard: API key automatically scrubbed'
                      : '⚠️ Detected secret in chat: sk-ant-api03-x9K2mPq8...91z'}
                  </span>
                  <span
                    style={{
                      fontFamily: FONT_MONO,
                      fontSize: 17,
                      fontWeight: 700,
                      padding: '4px 12px',
                      borderRadius: 8,
                      backgroundColor: COLORS.white,
                      border: `1px solid ${isSecretRedacted ? COLORS.emerald : COLORS.rose}44`,
                      color: isSecretRedacted ? '#047857' : '#BE123C',
                    }}
                  >
                    {isSecretRedacted ? '[REDACTED_API_KEY]' : 'EXPOSED'}
                  </span>
                </div>

                {!isCompressed && (
                  <div
                    style={{
                      padding: '16px 22px',
                      borderRadius: 14,
                      backgroundColor: '#FAFAFA',
                      border: `1px solid ${COLORS.borderLight}`,
                      color: COLORS.inkMuted,
                    }}
                  >
                    + 39 follow-up messages, stack traces, and trial-and-error logs
                  </div>
                )}
              </div>

              <div
                style={{
                  marginTop: 28,
                  display: 'flex',
                  justifyContent: 'flex-end',
                }}
              >
                <div
                  style={{
                    padding: '15px 28px',
                    borderRadius: 14,
                    background: isCompressed
                      ? COLORS.emerald
                      : 'linear-gradient(135deg, #6366F1 0%, #4F46E5 100%)',
                    color: COLORS.white,
                    fontSize: 20,
                    fontWeight: 700,
                    boxShadow: '0 12px 30px rgba(99,102,241,0.28)',
                    transform: `scale(${frame >= 145 && frame <= 151 ? 0.96 : frame >= 135 && frame < 145 ? 1.03 : 1})`,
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
                height: 370,
              }}
            >
              <div style={{ fontSize: 24, fontWeight: 700, color: COLORS.ink }}>
                ChatGPT — Full context transferred in 1 click
              </div>

              <div
                style={{
                  borderRadius: 18,
                  backgroundColor: '#FAFAFA',
                  border: `2px solid ${COLORS.emerald}`,
                  padding: 28,
                  fontSize: 21,
                  lineHeight: 1.55,
                  color: COLORS.ink,
                  transform: `translateY(${interpolate(capsuleDropIn, [0, 1], [26, 0])}px) scale(${interpolate(capsuleDropIn, [0, 1], [0.95, 1])})`,
                  opacity: capsuleDropIn,
                }}
              >
                <div
                  style={{
                    color: '#047857',
                    fontWeight: 700,
                    marginBottom: 12,
                    fontSize: 20,
                  }}
                >
                  ✓ AI Context Capsule (280 tokens · Secret Guard Verified)
                </div>
                <div>• <strong>Goal:</strong> Fix Next.js Edge middleware redirect loop</div>
                <div>• <strong>Decisions:</strong> Cookie sameSite=lax, bypass /api/auth/*</div>
                <div>• <strong>Secrets:</strong> [REDACTED_API_KEY]</div>
              </div>

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'flex-end',
                  fontSize: 19,
                  color: '#047857',
                  fontWeight: 700,
                }}
              >
                Zero re-explaining. Zero leaked keys.
              </div>
            </div>
          )}
        </div>
      </div>

      <Cursor keyframes={CURSOR_PATH} fadeOutAt={322} />
    </AbsoluteFill>
  );
};
