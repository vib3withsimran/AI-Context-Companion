import React from 'react';
import { interpolate } from 'remotion';
import { CAMPAIGN_COLORS, CAMPAIGN_TYPOGRAPHY } from '../tokens';
import { ZIP_FIXTURE_RESULT } from './fixtures';

export const CinematicZipUnpacking: React.FC<{
  unpackProgress: number; // 0..1
  redactProgress: number; // 0..1
}> = ({ unpackProgress, redactProgress }) => {
  const showRedacted = redactProgress >= 0.5;

  return (
    <div
      style={{
        width: 740,
        maxWidth: '96%',
        display: 'flex',
        flexDirection: 'column',
        gap: 18,
        fontFamily: CAMPAIGN_TYPOGRAPHY.sans,
      }}
    >
      {/* Translucent Archive Header */}
      <div
        style={{
          borderRadius: 20,
          padding: '18px 22px',
          background: CAMPAIGN_COLORS.glassSurface,
          border: `1px solid ${CAMPAIGN_COLORS.sessionBorder}`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 14,
        }}
      >
        <span style={{ fontFamily: 'ui-monospace, monospace', fontSize: 20, fontWeight: 700, color: '#ffffff' }}>
          📦 {ZIP_FIXTURE_RESULT.archiveName}
        </span>
        <span style={{ fontSize: 16, color: CAMPAIGN_COLORS.accentTealSoft, fontWeight: 600 }}>
          Parsed {ZIP_FIXTURE_RESULT.parsedCount} files ({ZIP_FIXTURE_RESULT.redactedCount} secrets redacted, skipped{' '}
          {ZIP_FIXTURE_RESULT.skippedCount})
        </span>
      </div>

      {/* Included vs Excluded Split */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
        <div
          style={{
            borderRadius: 18,
            padding: 18,
            backgroundColor: 'rgba(45, 212, 191, 0.08)',
            border: `1px solid ${CAMPAIGN_COLORS.sessionBorder}`,
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
            transform: `translateX(${interpolate(unpackProgress, [0, 1], [16, 0])}px)`,
            opacity: unpackProgress,
          }}
        >
          <span style={{ fontSize: 14.5, fontWeight: 700, textTransform: 'uppercase', color: CAMPAIGN_COLORS.accentTealSoft }}>
            Included
          </span>
          {ZIP_FIXTURE_RESULT.included.map((f) => (
            <div key={f.path} style={{ fontFamily: 'ui-monospace, monospace', fontSize: 16.5, color: '#ffffff' }}>
              ✓ {f.path}
            </div>
          ))}
        </div>

        <div
          style={{
            borderRadius: 18,
            padding: 18,
            backgroundColor: 'rgba(244, 63, 94, 0.07)',
            border: '1px solid rgba(251, 113, 133, 0.24)',
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
            transform: `translateX(${interpolate(unpackProgress, [0, 1], [-16, 0])}px)`,
            opacity: unpackProgress * 0.86,
          }}
        >
          <span style={{ fontSize: 14.5, fontWeight: 700, textTransform: 'uppercase', color: '#fda4af' }}>
            Excluded
          </span>
          {ZIP_FIXTURE_RESULT.excluded.map((f) => (
            <div key={f.path} style={{ fontFamily: 'ui-monospace, monospace', fontSize: 16, color: 'rgba(255,255,255,0.74)' }}>
              ✕ {f.path}
            </div>
          ))}
        </div>
      </div>

      {/* Best-effort Secret Transformation */}
      <div
        style={{
          borderRadius: 16,
          padding: '16px 20px',
          backgroundColor: 'rgba(10, 14, 24, 0.90)',
          border: `1px solid ${showRedacted ? CAMPAIGN_COLORS.sessionBorder : 'rgba(251, 113, 133, 0.35)'}`,
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: 16.5, fontWeight: 700, color: showRedacted ? CAMPAIGN_COLORS.accentTealSoft : '#fda4af' }}>
            {showRedacted ? 'Detected secrets redacted.' : 'Scanning synthetic fixture…'}
          </span>
          <span style={{ fontSize: 14, color: 'rgba(255,255,255,0.65)' }}>
            Best-effort secret detection
          </span>
        </div>
        <div
          style={{
            fontFamily: 'ui-monospace, monospace',
            fontSize: 16,
            color: showRedacted ? CAMPAIGN_COLORS.accentTealSoft : '#fda4af',
          }}
        >
          {showRedacted ? ZIP_FIXTURE_RESULT.secretAfter : ZIP_FIXTURE_RESULT.secretBefore}
        </div>
      </div>
    </div>
  );
};
