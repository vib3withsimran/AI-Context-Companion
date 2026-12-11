import React from 'react';
import { CAMPAIGN_COLORS, CAMPAIGN_TYPOGRAPHY } from '../tokens';

export const CinematicProgressState: React.FC<{
  opacity?: number;
  scale?: number;
}> = ({ opacity = 1, scale = 1 }) => {
  const rows = [
    {
      label: 'Completed',
      value: 'JWT expiry handling and relevant test file creation.',
      color: CAMPAIGN_COLORS.accentTealSoft,
      bg: 'rgba(45, 212, 191, 0.12)',
    },
    {
      label: 'In progress',
      value: 'Session route integration.',
      color: CAMPAIGN_COLORS.accentBlue,
      bg: 'rgba(147, 197, 253, 0.12)',
    },
    {
      label: 'Remaining',
      value: 'Mount authMiddleware on /api/session and run npm test.',
      color: CAMPAIGN_COLORS.accentLavenderSoft,
      bg: 'rgba(167, 139, 250, 0.14)',
    },
  ];

  return (
    <div
      style={{
        width: 680,
        maxWidth: '96%',
        borderRadius: 24,
        padding: 1.5,
        background: CAMPAIGN_COLORS.iridescentBorder,
        opacity,
        transform: `scale(${scale})`,
        boxShadow: '0 26px 68px rgba(0,0,0,0.58)',
        fontFamily: CAMPAIGN_TYPOGRAPHY.sans,
      }}
    >
      <div
        style={{
          borderRadius: 22.5,
          padding: 28,
          background: CAMPAIGN_COLORS.glassSurface,
          backdropFilter: 'blur(26px) saturate(165%)',
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: 23, fontWeight: 700, color: '#ffffff' }}>Progress State</span>
          <span
            style={{
              borderRadius: 999,
              padding: '4px 12px',
              backgroundColor: 'rgba(94, 234, 212, 0.15)',
              color: CAMPAIGN_COLORS.accentTealSoft,
              fontSize: 14.5,
              fontWeight: 700,
            }}
          >
            checkpoint-reply · high
          </span>
        </div>

        {rows.map((r) => (
          <div
            key={r.label}
            style={{
              borderRadius: 14,
              padding: '14px 18px',
              backgroundColor: r.bg,
              border: '1px solid rgba(255,255,255,0.10)',
              display: 'flex',
              flexDirection: 'column',
              gap: 4,
            }}
          >
            <span style={{ fontSize: 14, fontWeight: 700, textTransform: 'uppercase', color: r.color }}>
              {r.label}
            </span>
            <span style={{ fontSize: 19, color: '#f8fafc', fontWeight: 500 }}>{r.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
};
