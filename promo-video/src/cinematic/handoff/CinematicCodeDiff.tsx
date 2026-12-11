import React from 'react';
import { CAMPAIGN_COLORS, CAMPAIGN_TYPOGRAPHY } from '../tokens';
import { VERSIONED_FILES_FIXTURE } from './fixtures';

export const CinematicCodeDiff: React.FC<{
  opacity?: number;
  scale?: number;
}> = ({ opacity = 1, scale = 1 }) => {
  const file = VERSIONED_FILES_FIXTURE[0];

  return (
    <div
      style={{
        width: 680,
        maxWidth: '96%',
        borderRadius: 22,
        padding: 1.5,
        background: CAMPAIGN_COLORS.iridescentBorder,
        opacity,
        transform: `scale(${scale})`,
        boxShadow: '0 24px 60px rgba(0,0,0,0.55)',
        fontFamily: CAMPAIGN_TYPOGRAPHY.sans,
      }}
    >
      <div
        style={{
          borderRadius: 20.5,
          padding: 24,
          background: CAMPAIGN_COLORS.glassSurface,
          backdropFilter: 'blur(24px) saturate(160%)',
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontFamily: 'ui-monospace, monospace', fontSize: 19, fontWeight: 700, color: '#ffffff' }}>
            {file.path} (v{file.version})
          </span>
          <span
            style={{
              borderRadius: 999,
              padding: '4px 12px',
              backgroundColor: 'rgba(94, 234, 212, 0.16)',
              color: CAMPAIGN_COLORS.accentTealSoft,
              fontSize: 15,
              fontWeight: 700,
            }}
          >
            {file.status} · {file.changeSummary}
          </span>
        </div>

        <div
          style={{
            borderRadius: 14,
            padding: 16,
            backgroundColor: 'rgba(10, 14, 24, 0.88)',
            fontFamily: 'ui-monospace, monospace',
            fontSize: 16.5,
            lineHeight: 1.55,
            display: 'flex',
            flexDirection: 'column',
            gap: 4,
          }}
        >
          {file.diffLines.map((l, i) => (
            <div
              key={i}
              style={{
                padding: '1px 6px',
                borderRadius: 4,
                backgroundColor:
                  l.type === 'del'
                    ? 'rgba(244, 63, 94, 0.16)'
                    : l.type === 'add'
                    ? 'rgba(45, 212, 191, 0.16)'
                    : 'transparent',
                color:
                  l.type === 'del'
                    ? '#fda4af'
                    : l.type === 'add'
                    ? CAMPAIGN_COLORS.accentTealSoft
                    : 'rgba(226, 232, 240, 0.8)',
              }}
            >
              {l.text}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
