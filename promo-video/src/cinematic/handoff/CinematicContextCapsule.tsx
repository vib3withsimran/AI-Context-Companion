import React from 'react';
import { interpolate } from 'remotion';
import { CAMPAIGN_COLORS, CAMPAIGN_TYPOGRAPHY } from '../tokens';

/**
 * Signature translucent glass Context Capsule (external marketing metaphor).
 */
export const CinematicContextCapsule: React.FC<{
  title?: string;
  subtitle?: string;
  tone?: 'lavender' | 'teal' | 'dual';
  scale?: number;
  opacity?: number;
  children?: React.ReactNode;
}> = ({
  title = 'Context Capsule',
  subtitle = 'Structured · Sanitized · Portable',
  tone = 'dual',
  scale = 1,
  opacity = 1,
  children,
}) => {
  const border =
    tone === 'lavender'
      ? 'linear-gradient(135deg, rgba(196, 181, 253, 0.55), rgba(147, 197, 253, 0.25))'
      : tone === 'teal'
      ? 'linear-gradient(135deg, rgba(94, 234, 212, 0.55), rgba(147, 197, 253, 0.28))'
      : CAMPAIGN_COLORS.iridescentBorder;

  return (
    <div
      style={{
        width: 440,
        borderRadius: 28,
        padding: 2,
        background: border,
        opacity,
        transform: `scale(${scale})`,
        boxShadow: '0 28px 80px rgba(0,0,0,0.6), 0 0 50px rgba(147, 197, 253, 0.14)',
        fontFamily: CAMPAIGN_TYPOGRAPHY.sans,
      }}
    >
      <div
        style={{
          borderRadius: 26,
          padding: '28px 30px',
          background: CAMPAIGN_COLORS.glassSurface,
          backdropFilter: 'blur(28px) saturate(165%)',
          boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.22)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          gap: 12,
        }}
      >
        <div
          style={{
            width: 60,
            height: 60,
            borderRadius: 18,
            background: 'rgba(196, 181, 253, 0.16)',
            border: '1px solid rgba(196, 181, 253, 0.35)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#99f6e4" strokeWidth="2">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
            <path d="M14 2v6h6M8 13h8M8 17h5" />
          </svg>
        </div>
        <div style={{ fontSize: 30, fontWeight: 800, color: '#ffffff' }}>{title}</div>
        <div style={{ fontSize: 17, color: CAMPAIGN_COLORS.accentBlue, fontWeight: 600 }}>
          {subtitle}
        </div>
        {children}
      </div>
    </div>
  );
};

export const CinematicModuleCard: React.FC<{
  label: string;
  excerpt: string;
  active: boolean;
  detachProgress?: number; // 0 (attached) -> 1 (detached)
  x?: number;
  y?: number;
  large?: boolean;
}> = ({ label, excerpt, active, detachProgress = 0, x = 0, y = 0, large = false }) => {
  const dx = interpolate(detachProgress, [0, 1], [0, 90]);
  const dy = interpolate(detachProgress, [0, 1], [0, 45]);
  const op = active ? 1 : interpolate(detachProgress, [0, 1], [0.85, 0.25]);

  return (
    <div
      style={{
        position: 'absolute',
        left: '50%',
        top: '50%',
        width: large ? 500 : 340,
        borderRadius: large ? 20 : 16,
        padding: large ? '20px 24px' : '15px 18px',
        background: CAMPAIGN_COLORS.glassSurface,
        border: active
          ? `1px solid ${CAMPAIGN_COLORS.tabActiveBorder}`
          : '1px solid rgba(255,255,255,0.10)',
        boxShadow: '0 14px 36px rgba(0,0,0,0.45)',
        opacity: op,
        transform: `translate(calc(-50% + ${x + dx}px), calc(-50% + ${y + dy}px)) scale(${active ? 1 : 0.9})`,
        fontFamily: CAMPAIGN_TYPOGRAPHY.sans,
      }}
    >
      <div
        style={{
          fontSize: large ? 25 : 17,
          fontWeight: 700,
          color: active ? CAMPAIGN_COLORS.accentLavenderSoft : 'rgba(255,255,255,0.5)',
          marginBottom: large ? 8 : 5,
        }}
      >
        {active ? '✓ ' : '+ '}
        {label}
      </div>
      <div style={{ fontSize: large ? 20 : 14.5, color: 'rgba(226, 232, 240, 0.88)', lineHeight: 1.38 }}>
        {excerpt}
      </div>
    </div>
  );
};
