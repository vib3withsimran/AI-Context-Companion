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

const ORIGINAL_PROMPT =
  'fix my nextjs middleware auth loop pls, keeps redirecting';

const PRESET_OUTPUTS: Record<
  'Clear' | 'Code' | 'Concise',
  { label: string; text: string }
> = {
  Clear: {
    label: '⚡ Local Heuristics · Clear',
    text: 'Explain why my Next.js middleware causes an infinite auth redirect loop and outline step-by-step cookie & route-exclusion fixes.',
  },
  Code: {
    label: '🔑 BYOK · Code Spec',
    text: 'Debug Next.js Edge middleware.ts redirect loop. Preserve sameSite=lax cookie, bypass /api/auth/*, return minimal TypeScript diff.',
  },
  Concise: {
    label: '🔑 BYOK · Concise (-62% tokens)',
    text: 'Fix Next.js Edge middleware.ts auth redirect loop (sameSite=lax, exclude /api/auth). Return minimal diff only.',
  },
};

const PRESETS: Array<'Clear' | 'Code' | 'Concise'> = ['Clear', 'Code', 'Concise'];

// Local frames: 0 -> 188 (global 397 -> 585, ~6.3s)
// 45: Click BYOK card (global 442)
// 95: Click Code preset (global 492)
// 140: Click Concise preset (global 537)
const CURSOR_PATH: CursorKeyframe[] = [
  { frame: 10, x: 960, y: 760 },
  { frame: 45, x: 380, y: 745, click: true },
  { frame: 95, x: 935, y: 432, click: true },
  { frame: 140, x: 1070, y: 432, click: true },
  { frame: 170, x: 940, y: 775 },
];

export const ImproverScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const enterOpacity = interpolate(frame, [0, 8], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const exitOpacity = interpolate(frame, [176, 188], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const stageIn = spring({ frame, fps, config: SPRING_SMOOTH });
  const isByok = frame >= 45;
  const activePreset: 'Clear' | 'Code' | 'Concise' =
    frame >= 140 ? 'Concise' : frame >= 95 ? 'Code' : 'Clear';

  const startFrame =
    activePreset === 'Concise' ? 140 : activePreset === 'Code' ? 95 : 10;
  const output = PRESET_OUTPUTS[activePreset];
  const typeProgress = interpolate(frame, [startFrame, startFrame + 24], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const displayedOutput = output.text.slice(
    0,
    Math.floor(typeProgress * output.text.length)
  );

  const undoToastIn = spring({
    frame: frame - 155,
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

      {/* Left Column */}
      <div
        style={{
          width: 590,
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
            backgroundColor: COLORS.indigoGlow,
            border: `1.5px solid ${COLORS.indigoBright}55`,
            color: COLORS.indigoBright,
            fontSize: 20,
            fontWeight: 800,
            letterSpacing: '0.04em',
            textTransform: 'uppercase',
            marginBottom: 20,
          }}
        >
          Prompt Improver v2
        </div>

        <h2
          style={{
            fontSize: 74,
            fontWeight: 900,
            letterSpacing: '-0.045em',
            lineHeight: 1.02,
            margin: 0,
            marginBottom: 30,
          }}
        >
          Zero bloat.
          <br />
          Your choice of engine.
        </h2>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div
            style={{
              padding: '22px 26px',
              borderRadius: 20,
              backgroundColor: !isByok ? COLORS.bgElevated : COLORS.bgSurface,
              border: `2.5px solid ${!isByok ? COLORS.indigoBright : COLORS.borderDark}`,
              boxShadow: !isByok ? '0 16px 44px rgba(99,102,241,0.22)' : 'none',
            }}
          >
            <div style={{ fontSize: 28, fontWeight: 900, marginBottom: 4 }}>
              ⚡ Local Heuristics
            </div>
            <div style={{ fontSize: 20, color: COLORS.textSoft, fontWeight: 600 }}>
              Free · 0ms · 100% Offline
            </div>
          </div>

          <div
            style={{
              padding: '22px 26px',
              borderRadius: 20,
              backgroundColor: isByok ? COLORS.indigo : COLORS.bgSurface,
              border: `2.5px solid ${isByok ? COLORS.indigoBright : COLORS.borderDark}`,
              boxShadow: isByok ? '0 20px 50px rgba(99,102,241,0.35)' : 'none',
              transform: `scale(${frame >= 45 && frame <= 51 ? 0.97 : 1})`,
            }}
          >
            <div style={{ fontSize: 28, fontWeight: 900, marginBottom: 4 }}>
              🔑 BYOK (Your Key)
            </div>
            <div
              style={{
                fontSize: 20,
                color: isByok ? '#E0E7FF' : COLORS.textMuted,
                fontWeight: 600,
              }}
            >
              OpenAI · Anthropic · Gemini direct
            </div>
          </div>
        </div>
      </div>

      {/* Right Column: Dark Composer */}
      <div
        style={{
          flex: 1,
          borderRadius: 28,
          backgroundColor: COLORS.bgSurface,
          border: `2px solid ${COLORS.borderBright}`,
          boxShadow: '0 40px 100px -20px rgba(0, 0, 0, 0.8)',
          padding: 36,
          zIndex: 2,
          opacity: stageIn,
          transform: `translateX(${interpolate(stageIn, [0, 1], [40, 0])}px)`,
        }}
      >
        <div
          style={{
            borderRadius: 16,
            backgroundColor: COLORS.bgElevated,
            border: `1px solid ${COLORS.borderDark}`,
            padding: '16px 22px',
            marginBottom: 22,
          }}
        >
          <div
            style={{
              fontFamily: FONT_MONO,
              fontSize: 16,
              fontWeight: 800,
              color: COLORS.textMuted,
              marginBottom: 6,
            }}
          >
            ORIGINAL DRAFT · ALT + I
          </div>
          <div style={{ fontSize: 24, fontWeight: 600, color: COLORS.textSoft }}>
            &ldquo;{ORIGINAL_PROMPT}&rdquo;
          </div>
        </div>

        <div style={{ display: 'flex', gap: 14, marginBottom: 22 }}>
          {PRESETS.map((preset) => {
            const active = preset === activePreset;
            const clickFrame = preset === 'Code' ? 95 : preset === 'Concise' ? 140 : -999;
            const isPressing = frame >= clickFrame && frame <= clickFrame + 6;
            return (
              <div
                key={preset}
                style={{
                  padding: '12px 28px',
                  borderRadius: 999,
                  fontSize: 22,
                  fontWeight: 800,
                  backgroundColor: active ? COLORS.indigo : COLORS.bgElevated,
                  color: active ? COLORS.white : COLORS.textMuted,
                  border: `1.5px solid ${active ? COLORS.indigoBright : COLORS.borderDark}`,
                  transform: `scale(${isPressing ? 0.95 : 1})`,
                }}
              >
                {preset}
              </div>
            );
          })}
        </div>

        <div
          style={{
            minHeight: 220,
            borderRadius: 20,
            backgroundColor: COLORS.bgObsidian,
            border: `2.5px solid ${COLORS.indigoBright}`,
            padding: 28,
          }}
        >
          <div
            style={{
              fontSize: 19,
              fontWeight: 800,
              color: COLORS.indigoBright,
              textTransform: 'uppercase',
              letterSpacing: '0.04em',
              marginBottom: 12,
            }}
          >
            {output.label}
          </div>
          <div style={{ fontSize: 28, lineHeight: 1.45, fontWeight: 600 }}>
            {displayedOutput}
          </div>
        </div>

        <div
          style={{
            marginTop: 24,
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
              border: `1.5px solid ${COLORS.borderBright}`,
              color: COLORS.white,
              padding: 6,
            }}
          >
            <div
              style={{
                padding: '12px 26px',
                borderRadius: 999,
                background: 'linear-gradient(135deg, #6366F1 0%, #4F46E5 100%)',
                fontSize: 22,
                fontWeight: 800,
              }}
            >
              ✨ Improve
            </div>
            <div style={{ padding: '12px 24px', fontSize: 22, fontWeight: 700 }}>
              🧠 Companion ▾
            </div>
          </div>

          <div
            style={{
              padding: '12px 24px',
              borderRadius: 14,
              backgroundColor: COLORS.emeraldGlow,
              border: `1.5px solid ${COLORS.emeraldBright}`,
              color: COLORS.emeraldBright,
              fontSize: 22,
              fontWeight: 800,
              opacity: undoToastIn,
              transform: `translateY(${interpolate(undoToastIn, [0, 1], [12, 0])}px)`,
            }}
          >
            ✓ 1-Click Undo
          </div>
        </div>
      </div>

      <Cursor keyframes={CURSOR_PATH} fadeOutAt={174} />
    </AbsoluteFill>
  );
};
