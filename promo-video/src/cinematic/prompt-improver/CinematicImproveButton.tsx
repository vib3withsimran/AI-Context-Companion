import React from 'react';
import { CAMPAIGN_COLORS } from '../tokens';

export const CinematicImproveButton: React.FC<{
  squashX?: number;
  squashY?: number;
  glow?: boolean;
}> = ({ squashX = 1, squashY = 1, glow = false }) => {
  return (
    <div style={{ display: 'flex', gap: 7 }}>
      <div
        style={{
          flex: 1,
          borderRadius: 11,
          padding: '7px 10px',
          fontSize: 11.5,
          fontWeight: 500,
          textAlign: 'center',
          backgroundColor: 'rgba(255,255,255,0.08)',
          border: '1px solid rgba(255,255,255,0.12)',
          color: 'rgba(255,255,255,0.85)',
        }}
      >
        Pull from page
      </div>
      <div
        style={{
          flex: 1,
          borderRadius: 11,
          padding: '7px 10px',
          fontSize: 11.5,
          fontWeight: 600,
          textAlign: 'center',
          backgroundColor: 'rgba(255,255,255,0.92)',
          color: '#0f172a',
          transform: `scale(${squashX}, ${squashY})`,
          boxShadow: glow
            ? `0 0 22px rgba(94, 234, 212, 0.35), 0 0 0 2px ${CAMPAIGN_COLORS.accentTealSoft}`
            : 'none',
        }}
      >
        Improve
      </div>
    </div>
  );
};
