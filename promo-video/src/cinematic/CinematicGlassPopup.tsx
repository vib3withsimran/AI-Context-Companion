import React from 'react';
import { Img, staticFile } from 'remotion';
import { CAMPAIGN_COLORS, CAMPAIGN_COMPOSITION } from './tokens';

export const CAMPAIGN_TABS = ['Improve', 'Usage', 'Handoff', 'Settings'] as const;
export type CampaignTab = (typeof CAMPAIGN_TABS)[number];

/**
 * Shared frosted iridescent glass 380x580 Context Companion popup shell
 * with specular sweep, perspective tilt, tactile tab squash/illumination, and footer.
 */
export const CinematicGlassPopup: React.FC<{
  activeTab: CampaignTab;
  glowTab?: CampaignTab;
  squashTab?: CampaignTab;
  tabSquashX?: number;
  tabSquashY?: number;
  opacity?: number;
  translateY?: number;
  scale?: number;
  tiltX?: number;
  tiltY?: number;
  specularPos?: number;
  overlay?: React.ReactNode;
  children: React.ReactNode;
}> = ({
  activeTab,
  glowTab,
  squashTab,
  tabSquashX = 1,
  tabSquashY = 1,
  opacity = 1,
  translateY = 0,
  scale = 1,
  tiltX = 0,
  tiltY = 0,
  specularPos = 50,
  overlay,
  children,
}) => {
  return (
    <div
      style={{
        width: CAMPAIGN_COMPOSITION.popupWidth,
        height: CAMPAIGN_COMPOSITION.popupHeight,
        borderRadius: 24,
        padding: 1.5,
        background: CAMPAIGN_COLORS.iridescentBorder,
        opacity,
        transform: `translateY(${translateY}px) scale(${scale}) perspective(1100px) rotateX(${tiltX}deg) rotateY(${tiltY}deg)`,
        boxShadow: '0 36px 90px rgba(0, 0, 0, 0.65), 0 0 60px rgba(94, 234, 212, 0.12)',
        position: 'relative',
      }}
    >
      <div
        style={{
          width: '100%',
          height: '100%',
          borderRadius: 22.5,
          padding: 14,
          boxSizing: 'border-box',
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
          position: 'relative',
          overflow: 'hidden',
          background: CAMPAIGN_COLORS.glassSurface,
          backdropFilter: 'blur(28px) saturate(165%)',
          boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.20)',
        }}
      >
        {/* Animated Specular Reflection Sweep */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background: `linear-gradient(118deg, transparent ${specularPos - 22}%, rgba(255,255,255,0.15) ${specularPos}%, transparent ${specularPos + 22}%)`,
            pointerEvents: 'none',
            zIndex: 1,
          }}
        />

        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', zIndex: 2 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Img
              src={staticFile('apple-icon.png')}
              style={{ width: 20, height: 20, borderRadius: 6, objectFit: 'contain' }}
            />
            <span style={{ fontSize: 14, fontWeight: 600, color: '#ffffff', letterSpacing: '-0.015em' }}>
              Context Companion
            </span>
            <span
              style={{
                fontSize: 9.5,
                fontWeight: 500,
                color: 'rgba(255,255,255,0.48)',
                backgroundColor: 'rgba(255,255,255,0.06)',
                border: '1px solid rgba(255,255,255,0.12)',
                borderRadius: 4,
                padding: '1px 4px',
              }}
            >
              v1.3.0
            </span>
          </div>
          <span
            style={{
              borderRadius: 999,
              backgroundColor: CAMPAIGN_COLORS.freePillBg,
              border: `1px solid ${CAMPAIGN_COLORS.freePillBorder}`,
              color: CAMPAIGN_COLORS.accentTealSoft,
              fontWeight: 600,
              padding: '2px 8px',
              fontSize: 10,
            }}
          >
            100% Free
          </span>
        </div>

        {/* 4-Tab Glass Pill Bar */}
        <div
          style={{
            display: 'flex',
            borderRadius: 16,
            padding: 4,
            backgroundColor: CAMPAIGN_COLORS.glassCard,
            border: `1px solid ${CAMPAIGN_COLORS.glassBorder}`,
            position: 'relative',
            zIndex: 2,
          }}
        >
          {CAMPAIGN_TABS.map((t) => {
            const active = t === activeTab;
            const btnGlow = t === glowTab;
            const isSquashed = t === squashTab;

            return (
              <div
                key={t}
                style={{
                  flex: 1,
                  textAlign: 'center',
                  borderRadius: 12,
                  padding: '6px 0',
                  fontSize: 12,
                  fontWeight: 500,
                  color: active ? '#ffffff' : 'rgba(255, 255, 255, 0.52)',
                  backgroundColor: active
                    ? CAMPAIGN_COLORS.tabActiveBg
                    : btnGlow
                    ? CAMPAIGN_COLORS.tabGlowBg
                    : 'transparent',
                  border: active
                    ? `1px solid ${CAMPAIGN_COLORS.tabActiveBorder}`
                    : '1px solid transparent',
                  boxShadow: btnGlow ? CAMPAIGN_COLORS.tabGlowShadow : 'none',
                  transform: isSquashed ? `scale(${tabSquashX}, ${tabSquashY})` : undefined,
                }}
              >
                {t}
              </div>
            );
          })}
        </div>

        {/* Content Slot */}
        <div style={{ flex: 1, position: 'relative', zIndex: 2 }}>{children}</div>

        {/* Footer */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            paddingTop: 4,
            borderTop: '1px solid rgba(255,255,255,0.08)',
            fontSize: 10,
            color: 'rgba(255,255,255,0.55)',
            zIndex: 2,
          }}
        >
          <span>♥ Support</span>
          <span>GitHub ↗</span>
        </div>

        {overlay}
      </div>
    </div>
  );
};
