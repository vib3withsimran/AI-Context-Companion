import React from 'react';
import { CAMPAIGN_COLORS } from '../tokens';

export type PromptPreset = 'Clear' | 'Code' | 'Structured' | 'Concise';
const PRESETS: PromptPreset[] = ['Clear', 'Code', 'Structured', 'Concise'];

export const CinematicPresetSelector: React.FC<{
  selected: PromptPreset;
  pressScale?: number;
  pressingPreset?: PromptPreset;
  providerLabel?: string;
}> = ({ selected, pressScale = 1, pressingPreset, providerLabel = 'For claude' }) => {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
      {PRESETS.map((p) => {
        const active = p === selected;
        const isPressed = p === pressingPreset;
        return (
          <div
            key={p}
            style={{
              padding: '3.5px 8px',
              borderRadius: 8,
              fontSize: 10.5,
              fontWeight: 500,
              backgroundColor: active
                ? 'rgba(167, 139, 250, 0.25)'
                : 'rgba(255, 255, 255, 0.05)',
              border: active
                ? `1px solid ${CAMPAIGN_COLORS.tabActiveBorder}`
                : '1px solid rgba(255, 255, 255, 0.10)',
              color: active ? CAMPAIGN_COLORS.accentLavenderSoft : 'rgba(255, 255, 255, 0.62)',
              boxShadow: active ? '0 0 14px rgba(167, 139, 250, 0.22)' : 'none',
              transform: isPressed ? `scale(${pressScale})` : active ? 'scale(1.03)' : 'scale(1)',
            }}
          >
            {p}
          </div>
        );
      })}
      <span
        style={{
          marginLeft: 'auto',
          fontSize: 9.5,
          color: 'rgba(255, 255, 255, 0.45)',
        }}
      >
        {providerLabel}
      </span>
    </div>
  );
};
