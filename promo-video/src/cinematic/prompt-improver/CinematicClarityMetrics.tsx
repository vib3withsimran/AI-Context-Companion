import React from 'react';
import { CAMPAIGN_COLORS } from '../tokens';
import { CinematicPrivacyIndicator } from './CinematicPrivacyIndicator';

export const CinematicClarityMetrics: React.FC<{
  beforeScore: number;
  afterScore: number;
  beforeTokens: number;
  afterTokens: number;
  bullets: string[];
  redactedCount?: number;
  privacyGlow?: number;
  reveal?: number;
}> = ({
  beforeScore,
  afterScore,
  beforeTokens,
  afterTokens,
  bullets,
  redactedCount = 0,
  privacyGlow = 0,
  reveal = 1,
}) => {
  const delta = afterTokens - beforeTokens;

  return (
    <div
      style={{
        borderRadius: 11,
        backgroundColor: 'rgba(255, 255, 255, 0.05)',
        border: '1px solid rgba(255, 255, 255, 0.10)',
        padding: '8px 10px',
        display: 'flex',
        flexDirection: 'column',
        gap: 5,
        opacity: reveal,
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          fontSize: 10,
          fontWeight: 600,
          color: 'rgba(255, 255, 255, 0.80)',
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        <span>
          Clarity: {beforeScore} →{' '}
          <span style={{ color: CAMPAIGN_COLORS.accentTealSoft }}>{afterScore}</span>
        </span>
        <span>
          {beforeTokens} → {afterTokens} tok ({delta >= 0 ? `+${delta}` : delta})
        </span>
      </div>

      {redactedCount > 0 && (
        <CinematicPrivacyIndicator count={redactedCount} glow={privacyGlow} />
      )}

      <ul
        style={{
          margin: 0,
          paddingLeft: 14,
          fontSize: 9.5,
          lineHeight: 1.38,
          color: 'rgba(255, 255, 255, 0.62)',
        }}
      >
        {bullets.map((b, idx) => (
          <li key={idx}>{b}</li>
        ))}
      </ul>
    </div>
  );
};
