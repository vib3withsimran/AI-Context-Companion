import React from 'react';
import { CAMPAIGN_COLORS, CAMPAIGN_TYPOGRAPHY } from '../tokens';

export const CinematicMethodCard: React.FC<{
  title: string;
  subtitle: string;
  detail: string;
  tone: 'lavender' | 'teal';
  icon: 'processor' | 'key';
  width?: number;
  opacity?: number;
  translateX?: number;
  translateY?: number;
  scale?: number;
  rotateY?: number;
  children?: React.ReactNode;
}> = ({
  title,
  subtitle,
  detail,
  tone,
  icon,
  width = 480,
  opacity = 1,
  translateX = 0,
  translateY = 0,
  scale = 1,
  rotateY = 0,
  children,
}) => {
  const accent = tone === 'lavender' ? CAMPAIGN_COLORS.accentLavenderSoft : CAMPAIGN_COLORS.accentTealSoft;
  const borderGrad =
    tone === 'lavender'
      ? 'linear-gradient(135deg, rgba(196, 181, 253, 0.45), rgba(147, 197, 253, 0.22))'
      : 'linear-gradient(135deg, rgba(94, 234, 212, 0.48), rgba(147, 197, 253, 0.24))';
  const badgeBg =
    tone === 'lavender' ? 'rgba(167, 139, 250, 0.16)' : 'rgba(45, 212, 191, 0.15)';

  return (
    <div
      style={{
        width,
        borderRadius: 24,
        padding: 1.5,
        background: borderGrad,
        opacity,
        transform: `translate(${translateX}px, ${translateY}px) scale(${scale}) perspective(1100px) rotateY(${rotateY}deg)`,
        boxShadow: '0 28px 72px rgba(0, 0, 0, 0.58)',
        fontFamily: CAMPAIGN_TYPOGRAPHY.sans,
      }}
    >
      <div
        style={{
          borderRadius: 22.5,
          padding: 32,
          background: CAMPAIGN_COLORS.glassSurface,
          backdropFilter: 'blur(28px) saturate(165%)',
          boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.18)',
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
        }}
      >
        <div
          style={{
            width: 52,
            height: 52,
            borderRadius: 14,
            backgroundColor: badgeBg,
            border: `1px solid ${accent}44`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {icon === 'processor' ? (
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke={accent} strokeWidth="2">
              <rect x="6" y="6" width="12" height="12" rx="2" />
              <path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4" />
            </svg>
          ) : (
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke={accent} strokeWidth="2">
              <circle cx="7.5" cy="15.5" r="4.5" />
              <path d="M21 2l-9.6 9.6M15.5 7.5l3 3L22 7l-3-3" />
            </svg>
          )}
        </div>

        <div style={{ fontSize: 36, fontWeight: 800, color: '#ffffff', letterSpacing: '-0.025em' }}>
          {title}
        </div>
        <div style={{ fontSize: 24, fontWeight: 600, color: accent, lineHeight: 1.25 }}>
          {subtitle}
        </div>
        <div style={{ fontSize: 21, color: 'rgba(226, 232, 240, 0.72)' }}>{detail}</div>

        {children}
      </div>
    </div>
  );
};
