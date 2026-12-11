import React from 'react';
import { Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { BotanicalEnvironment, ForegroundBotanicalBokeh } from './BotanicalEnvironment';
import { CAMPAIGN_COLORS, CAMPAIGN_SPRINGS, CAMPAIGN_TYPOGRAPHY } from './tokens';

/**
 * Shared campaign hero outro reusable across all future feature videos.
 */
export const CampaignOutro: React.FC<{
  tagline: string;
  textScale?: number;
}> = ({ tagline, textScale = 1 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const enter = spring({
    frame: Math.max(0, frame - 6),
    fps,
    config: CAMPAIGN_SPRINGS.popupElastic,
  });
  const brandIn = spring({
    frame: Math.max(0, frame - 24),
    fps,
    config: CAMPAIGN_SPRINGS.cardReveal,
  });

  const camX = interpolate(frame, [0, 180], [-10, 8]);
  const camY = interpolate(frame, [0, 180], [6, -6]);

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        fontFamily: CAMPAIGN_TYPOGRAPHY.sans,
        overflow: 'hidden',
      }}
    >
      <BotanicalEnvironment cameraX={camX} cameraY={camY} />

      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 28 * textScale,
          textAlign: 'center',
          padding: 64,
        }}
      >
        <div
          style={{
            fontSize: 64 * textScale,
            fontWeight: 800,
            lineHeight: 1.05,
            letterSpacing: '-0.03em',
            color: '#ffffff',
            opacity: enter,
            transform: `translateY(${interpolate(enter, [0, 1], [24, 0])}px) scale(${interpolate(enter, [0, 1], [0.95, 1])})`,
          }}
        >
          {tagline}
        </div>

        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 14 * textScale,
            padding: `${14 * textScale}px ${22 * textScale}px`,
            borderRadius: 20 * Math.min(textScale, 1.6),
            background: CAMPAIGN_COLORS.glassSurface,
            border: `1px solid ${CAMPAIGN_COLORS.glassBorder}`,
            boxShadow: '0 24px 60px rgba(0,0,0,0.55), inset 0 1px 0 rgba(255,255,255,0.18)',
            opacity: brandIn,
            transform: `translateY(${interpolate(brandIn, [0, 1], [16, 0])}px)`,
          }}
        >
          <Img
            src={staticFile('apple-icon.png')}
            style={{ width: 40 * textScale, height: 40 * textScale, borderRadius: 10 * Math.min(textScale, 1.6), objectFit: 'contain' }}
          />
          <div style={{ textAlign: 'left', display: 'flex', flexDirection: 'column', gap: 2 * textScale }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 * textScale }}>
              <span style={{ fontSize: 22 * textScale, fontWeight: 700, color: '#ffffff' }}>
                Context Companion
              </span>
              <span
                style={{
                  borderRadius: 999,
                  backgroundColor: CAMPAIGN_COLORS.freePillBg,
                  border: `1px solid ${CAMPAIGN_COLORS.freePillBorder}`,
                  color: CAMPAIGN_COLORS.accentTealSoft,
                  fontSize: 11.5 * textScale,
                  fontWeight: 700,
                  padding: `${2 * textScale}px ${9 * textScale}px`,
                }}
              >
                v1.3.0
              </span>
            </div>
            <span style={{ fontSize: 13.5 * textScale, color: CAMPAIGN_COLORS.accentBlue, fontWeight: 500 }}>
              100% Free &amp; Open Source
            </span>
          </div>
        </div>
      </div>

      <ForegroundBotanicalBokeh cameraX={camX} cameraY={camY} />
    </div>
  );
};
