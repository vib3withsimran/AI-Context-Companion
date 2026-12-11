import React from 'react';
import { CAMPAIGN_COLORS } from '../tokens';

export const CinematicPrivacyIndicator: React.FC<{
  count?: number;
  glow?: number;
}> = ({ count = 1, glow = 1 }) => {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 6,
        borderRadius: 8,
        padding: '4px 8px',
        backgroundColor: `rgba(45, 212, 191, ${0.08 + glow * 0.10})`,
        border: `1px solid rgba(94, 234, 212, ${0.22 + glow * 0.25})`,
        boxShadow: glow > 0.1 ? `0 0 16px rgba(94, 234, 212, ${0.18 * glow})` : 'none',
        fontSize: 10,
        fontWeight: 600,
        color: CAMPAIGN_COLORS.accentTealSoft,
      }}
    >
      <span>🛡️</span>
      <span>
        {count} secret{count > 1 ? 's' : ''} scrubbed before sending
      </span>
    </div>
  );
};
