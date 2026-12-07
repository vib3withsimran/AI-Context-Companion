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
  GridBackdrop,
  SPRING_SMOOTH,
  SPRING_SNAPPY,
  fullBleedCenter,
} from '../theme';

const ORIGINAL_PROMPT =
  'fix my nextjs middleware auth loop pls, keeps redirecting';

const PRESET_OUTPUTS: Record<
  'Clear' | 'Code' | 'Concise',
  { label: string; badge: string; text: string }
> = {
  Clear: {
    label: 'Clear — Structured explanation & steps',
    badge: 'Readable & thorough',
    text: 'Explain why my Next.js middleware is causing an infinite auth redirect loop. Break down the root cause in cookie/route matching and list step-by-step fixes.',
  },
  Code: {
    label: 'Code — Technical spec & diff constraints',
    badge: 'Developer-ready',
    text: 'Debug Next.js Edge middleware.ts auth redirect loop. Requirements: preserve sameSite=lax session cookie, bypass /api/auth/* routes, and return a minimal TypeScript diff.',
  },
  Concise: {
    label: 'Concise — High-signal 1-line prompt',
    badge: '62% fewer tokens',
    text: 'Fix Next.js Edge middleware.ts auth redirect loop (sameSite=lax, exclude /api/auth). Return minimal diff only.',
  },
};

const PRESETS: Array<'Clear' | 'Code' | 'Concise' | 'Structured'> = [
  'Clear',
  'Code',
  'Concise',
  'Structured',
];

// Local frames: 0 -> 370 (global 110 -> 480)
// Calculated center coordinates on 1920x1080 canvas:
// Card width 1240 -> left edge 340, padding 32 -> content left 372
// Preset chips row center y ≈ 466
// 65: click Clear (global 175)
// 160: click Code (global 270)
// 255: click Concise (global 365)
const CURSOR_PATH: CursorKeyframe[] = [
  { frame: 15, x: 1320, y: 790 },
  { frame: 65, x: 420, y: 504, click: true }, // Clear
  { frame: 160, x: 520, y: 504, click: true }, // Code
  { frame: 255, x: 632, y: 504, click: true }, // Concise
  { frame: 315, x: 465, y: 785 },
];

export const ImproverScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const enterOpacity = interpolate(frame, [0, 12], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const exitOpacity = interpolate(frame, [354, 370], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const stageIn = spring({ frame, fps, config: SPRING_SMOOTH });

  const activePreset: 'Clear' | 'Code' | 'Concise' =
    frame >= 255 ? 'Concise' : frame >= 160 ? 'Code' : 'Clear';

  const presetStartFrame =
    activePreset === 'Concise' ? 255 : activePreset === 'Code' ? 160 : 65;

  const isImproved = frame >= 65;
  const output = PRESET_OUTPUTS[activePreset];

  const typeProgress = isImproved
    ? interpolate(frame, [presetStartFrame + 2, presetStartFrame + 38], [0, 1], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
      })
    : 0;

  const displayedOutput = isImproved
    ? output.text.slice(0, Math.floor(typeProgress * output.text.length))
    : 'Click ✨ Improve (or Alt + I) and pick a preset to rewrite your draft...';

  const undoToastIn = spring({
    frame: frame - 305,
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
          marginBottom: 24,
          textAlign: 'center',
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
            backgroundColor: COLORS.indigoSoft,
            color: COLORS.indigo,
            fontSize: 16,
            fontWeight: 700,
            letterSpacing: '0.05em',
            textTransform: 'uppercase',
            marginBottom: 10,
          }}
        >
          Prompt Improver v2
        </span>
        <h2
          style={{
            fontSize: 46,
            fontWeight: 800,
            letterSpacing: '-0.03em',
            margin: 0,
          }}
        >
          Same messy draft. Different outputs per preset.
        </h2>
      </div>

      {/* Browser Card */}
      <div
        style={{
          width: 1240,
          borderRadius: 26,
          backgroundColor: COLORS.white,
          border: `1.5px solid ${COLORS.borderLight}`,
          boxShadow:
            '0 36px 90px -24px rgba(24, 24, 27, 0.18), 0 0 0 1px rgba(24,24,27,0.04)',
          padding: 32,
          zIndex: 2,
          transform: `perspective(1400px) rotateX(${interpolate(stageIn, [0, 1], [4, 1])}deg) scale(${interpolate(stageIn, [0, 1], [0.95, 1])})`,
          opacity: stageIn,
        }}
      >
        {/* Pinned Original Draft (Always Visible for Before/After Contrast) */}
        <div
          style={{
            borderRadius: 16,
            backgroundColor: '#F4F4F5',
            border: '1px solid rgba(24,24,27,0.08)',
            padding: '16px 22px',
            marginBottom: 20,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 20,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <span
              style={{
                fontSize: 14,
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.04em',
                color: '#71717A',
                backgroundColor: COLORS.white,
                padding: '5px 12px',
                borderRadius: 999,
                border: '1px solid rgba(24,24,27,0.08)',
              }}
            >
              Original Draft
            </span>
            <span
              style={{
                fontSize: 22,
                color: '#3F3F46',
                fontWeight: 500,
              }}
            >
              &ldquo;{ORIGINAL_PROMPT}&rdquo;
            </span>
          </div>

          <span
            style={{
              fontFamily: FONT_MONO,
              fontSize: 15,
              fontWeight: 700,
              color: COLORS.inkMuted,
            }}
          >
            Alt + I
          </span>
        </div>

        {/* Preset Chips Row */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 16,
          }}
        >
          <div style={{ display: 'flex', gap: 10 }}>
            {PRESETS.map((preset) => {
              const active = isImproved && preset === activePreset;
              const clickFrame =
                preset === 'Clear'
                  ? 65
                  : preset === 'Code'
                    ? 160
                    : preset === 'Concise'
                      ? 255
                      : -999;
              const isPressing = frame >= clickFrame && frame <= clickFrame + 6;
              const isHovering =
                frame >= clickFrame - 10 && frame < clickFrame;
              return (
                <div
                  key={preset}
                  style={{
                    padding: '9px 22px',
                    borderRadius: 999,
                    fontSize: 18,
                    fontWeight: 700,
                    backgroundColor: active
                      ? COLORS.indigo
                      : isHovering
                        ? '#E4E4E7'
                        : '#F4F4F5',
                    color: active ? COLORS.white : COLORS.inkMuted,
                    border: `1px solid ${active ? COLORS.indigo : 'rgba(24,24,27,0.08)'}`,
                    boxShadow: active
                      ? '0 8px 20px rgba(99,102,241,0.28)'
                      : 'none',
                    transform: `scale(${isPressing ? 0.95 : isHovering ? 1.03 : 1})`,
                  }}
                >
                  {preset}
                </div>
              );
            })}
          </div>

          {isImproved && (
            <div
              style={{
                fontSize: 17,
                fontWeight: 700,
                color: COLORS.emerald,
                backgroundColor: COLORS.emeraldSoft,
                padding: '7px 16px',
                borderRadius: 999,
              }}
            >
              {output.badge}
            </div>
          )}
        </div>

        {/* Improved Output Box */}
        <div
          style={{
            minHeight: 190,
            borderRadius: 18,
            backgroundColor: '#FAFAFA',
            border: `2px solid ${isImproved ? COLORS.indigo : 'rgba(24,24,27,0.1)'}`,
            padding: 26,
          }}
        >
          {isImproved && (
            <div
              style={{
                fontSize: 15,
                fontWeight: 700,
                color: COLORS.indigo,
                textTransform: 'uppercase',
                letterSpacing: '0.04em',
                marginBottom: 10,
              }}
            >
              {output.label}
            </div>
          )}
          <div
            style={{
              fontSize: 26,
              lineHeight: 1.48,
              color: isImproved ? COLORS.ink : '#71717A',
              fontWeight: isImproved ? 500 : 400,
            }}
          >
            {displayedOutput}
          </div>
        </div>

        {/* Bottom Action Bar */}
        <div
          style={{
            marginTop: 22,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              borderRadius: 999,
              backgroundColor: COLORS.popupBg,
              color: COLORS.white,
              padding: 5,
              boxShadow: '0 14px 32px rgba(99, 102, 241, 0.3)',
            }}
          >
            <div
              style={{
                padding: '10px 22px',
                borderRadius: 999,
                background: 'linear-gradient(135deg, #6366F1 0%, #4F46E5 100%)',
                fontSize: 19,
                fontWeight: 700,
              }}
            >
              ✨ Improve
            </div>
            <div
              style={{
                width: 1,
                height: 22,
                backgroundColor: 'rgba(255,255,255,0.18)',
                margin: '0 6px',
              }}
            />
            <div style={{ padding: '10px 20px', fontSize: 19, fontWeight: 600 }}>
              🧠 Companion ▾
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              padding: '11px 20px',
              borderRadius: 14,
              backgroundColor: COLORS.ink,
              color: COLORS.white,
              fontSize: 18,
              fontWeight: 500,
              opacity: undoToastIn,
              transform: `translateY(${interpolate(undoToastIn, [0, 1], [14, 0])}px)`,
            }}
          >
            <span style={{ color: COLORS.emerald, fontWeight: 800 }}>✓</span>
            Replaced in-place
            <span
              style={{
                padding: '4px 12px',
                borderRadius: 8,
                backgroundColor: 'rgba(255,255,255,0.16)',
                fontWeight: 700,
                color: '#A5B4FC',
              }}
            >
              1-Click Undo
            </span>
          </div>
        </div>
      </div>

      <Cursor keyframes={CURSOR_PATH} fadeOutAt={352} />
    </AbsoluteFill>
  );
};
