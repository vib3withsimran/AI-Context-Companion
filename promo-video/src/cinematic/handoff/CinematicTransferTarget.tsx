import React from 'react';
import { interpolate } from 'remotion';
import { CAMPAIGN_COLORS, CAMPAIGN_TYPOGRAPHY } from '../tokens';

/**
 * Destination assistant composer showing inserted handoff context (unsent)
 * and the real Context Companion confirmation toast.
 */
export const CinematicTransferTarget: React.FC<{
  providerName?: string;
  insertedText: string;
  insertProgress: number; // 0..1
  toastProgress: number; // 0..1
  width?: number;
}> = ({
  providerName = 'ChatGPT',
  insertedText,
  insertProgress,
  toastProgress,
  width = 780,
}) => {
  return (
    <div
      style={{
        width,
        maxWidth: '94%',
        borderRadius: 22,
        padding: 1.5,
        background: CAMPAIGN_COLORS.iridescentBorder,
        boxShadow: '0 28px 72px rgba(0,0,0,0.58)',
        fontFamily: CAMPAIGN_TYPOGRAPHY.sans,
      }}
    >
      <div
        style={{
          borderRadius: 20.5,
          padding: 28,
          background: CAMPAIGN_COLORS.glassSurface,
          backdropFilter: 'blur(28px) saturate(165%)',
          display: 'flex',
          flexDirection: 'column',
          gap: 18,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ fontSize: 20, fontWeight: 700, color: '#ffffff' }}>
            {providerName} · New chat
          </span>
          <span style={{ fontSize: 15.5, color: CAMPAIGN_COLORS.accentTealSoft, fontWeight: 600 }}>
            Inserted · Unsent
          </span>
        </div>

        <div
          style={{
            borderRadius: 16,
            padding: 18,
            backgroundColor: 'rgba(10, 14, 24, 0.88)',
            border: `1px solid ${CAMPAIGN_COLORS.sessionBorder}`,
            fontFamily: 'ui-monospace, monospace',
            fontSize: 16.5,
            lineHeight: 1.48,
            color: 'rgba(241, 245, 249, 0.94)',
            whiteSpace: 'pre-wrap',
            opacity: insertProgress,
            transform: `translateY(${interpolate(insertProgress, [0, 1], [12, 0])}px)`,
          }}
        >
          {insertedText}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 14 }}>
          <div
            style={{
              borderRadius: 12,
              padding: '10px 14px',
              backgroundColor: 'rgba(20, 24, 44, 0.92)',
              border: `1px solid ${CAMPAIGN_COLORS.sessionBorder}`,
              color: CAMPAIGN_COLORS.accentTealSoft,
              fontSize: 15.5,
              fontWeight: 600,
              opacity: toastProgress,
            }}
          >
            Context inserted into {providerName}. Review it, then press send.
          </div>

          <div
            style={{
              borderRadius: 12,
              padding: '10px 20px',
              backgroundColor: 'rgba(255,255,255,0.14)',
              border: '1px solid rgba(255,255,255,0.22)',
              color: '#ffffff',
              fontSize: 16,
              fontWeight: 700,
              whiteSpace: 'nowrap',
            }}
          >
            Send ↵
          </div>
        </div>
      </div>
    </div>
  );
};
