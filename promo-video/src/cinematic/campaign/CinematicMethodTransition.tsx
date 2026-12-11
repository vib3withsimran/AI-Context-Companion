import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { CAMPAIGN_COLORS, CAMPAIGN_SPRINGS } from '../tokens';
import { CinematicMethodCard } from './CinematicMethodCard';

const SUPPORTED_PROVIDERS = ['Groq', 'Gemini', 'OpenAI', 'Anthropic'] as const;

/**
 * Coordinates Scenes 02-04 (frames 240-960 global, passed as localFrame 0-720):
 * - 0..240: Two cards emerge from center & separate
 * - 240..480: Local Heuristics expands forward; BYOK moves backward
 * - 480..720: Lateral focus shift to BYOK + verified providers (Groq highlighted)
 */
export const CinematicMethodTransition: React.FC<{
  localFrame: number;
}> = ({ localFrame }) => {
  const { fps } = useVideoConfig();

  const separate = spring({
    frame: Math.max(0, localFrame - 12),
    fps,
    config: CAMPAIGN_SPRINGS.popupElastic,
  });
  const localFocus = spring({
    frame: Math.max(0, localFrame - 240),
    fps,
    config: CAMPAIGN_SPRINGS.cameraReveal,
  });
  const byokFocus = spring({
    frame: Math.max(0, localFrame - 480),
    fps,
    config: CAMPAIGN_SPRINGS.cameraReveal,
  });

  // Card 1: Local Heuristics
  const localX =
    interpolate(separate, [0, 1], [0, -270]) +
    interpolate(localFocus, [0, 1], [0, 180]) -
    interpolate(byokFocus, [0, 1], [0, 520]);
  const localScale =
    interpolate(separate, [0, 1], [0.88, 1]) +
    interpolate(localFocus, [0, 1], [0, 0.14]) -
    interpolate(byokFocus, [0, 1], [0, 0.30]);
  const localOpacity = 1 - interpolate(byokFocus, [0, 0.7], [0, 0.72], { extrapolateRight: 'clamp' });

  // Card 2: BYOK
  const byokX =
    interpolate(separate, [0, 1], [0, 270]) +
    interpolate(localFocus, [0, 1], [0, 220]) -
    interpolate(byokFocus, [0, 1], [0, 490]);
  const byokScale =
    interpolate(separate, [0, 1], [0.88, 1]) -
    interpolate(localFocus, [0, 1], [0, 0.20]) +
    interpolate(byokFocus, [0, 1], [0, 0.34]);
  const byokOpacity =
    1 -
    interpolate(localFocus, [0, 1], [0, 0.55]) +
    interpolate(byokFocus, [0, 0.6], [0, 0.55], { extrapolateRight: 'clamp' });

  const showRuleViz = localFocus > 0.25 && byokFocus < 0.5;
  const showProviders = byokFocus > 0.25;

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: 460,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <div style={{ position: 'absolute' }}>
        <CinematicMethodCard
          title="Local heuristics"
          subtitle="On-device, rule-based rewriting."
          detail="No API key needed."
          tone="lavender"
          icon="processor"
          width={470}
          opacity={localOpacity}
          translateX={localX}
          scale={localScale}
          rotateY={interpolate(localFocus, [0, 1], [4, 0])}
        >
          {showRuleViz && (
            <div
              style={{
                marginTop: 8,
                padding: '10px 12px',
                borderRadius: 12,
                backgroundColor: 'rgba(12, 16, 28, 0.8)',
                border: '1px solid rgba(196, 181, 253, 0.25)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                fontSize: 14,
                color: CAMPAIGN_COLORS.accentLavenderSoft,
                opacity: interpolate(localFocus, [0.25, 0.85], [0, 1], { extrapolateRight: 'clamp' }),
              }}
            >
              <span>⚡ Local Rewrite · Markdown</span>
              <span style={{ fontSize: 12, opacity: 0.75 }}>Rule-based</span>
            </div>
          )}
        </CinematicMethodCard>
      </div>

      <div style={{ position: 'absolute' }}>
        <CinematicMethodCard
          title="BYOK"
          subtitle="Bring Your Own Key."
          detail="AI-powered rewriting."
          tone="teal"
          icon="key"
          width={470}
          opacity={byokOpacity}
          translateX={byokX}
          scale={byokScale}
          rotateY={interpolate(byokFocus, [0, 1], [-4, 0])}
        >
          {showProviders && (
            <div
              style={{
                marginTop: 8,
                display: 'flex',
                flexWrap: 'wrap',
                gap: 8,
                opacity: interpolate(byokFocus, [0.25, 0.85], [0, 1], { extrapolateRight: 'clamp' }),
              }}
            >
              {SUPPORTED_PROVIDERS.map((p) => {
                const isGroq = p === 'Groq';
                return (
                  <span
                    key={p}
                    style={{
                      padding: '6px 12px',
                      borderRadius: 999,
                      fontSize: 13.5,
                      fontWeight: 700,
                      backgroundColor: isGroq
                        ? 'rgba(45, 212, 191, 0.22)'
                        : 'rgba(255, 255, 255, 0.06)',
                      border: isGroq
                        ? `1px solid ${CAMPAIGN_COLORS.accentTeal}`
                        : '1px solid rgba(255, 255, 255, 0.14)',
                      color: isGroq ? CAMPAIGN_COLORS.accentTealSoft : 'rgba(255,255,255,0.75)',
                    }}
                  >
                    {p}
                  </span>
                );
              })}
            </div>
          )}
        </CinematicMethodCard>
      </div>
    </div>
  );
};
