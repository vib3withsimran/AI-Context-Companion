import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { CAMPAIGN_COLORS, CAMPAIGN_SPRINGS, CAMPAIGN_TYPOGRAPHY } from '../tokens';

export interface HeadlineLine {
  text: string;
  accent?: 'none' | 'lavender' | 'teal' | 'blue';
}

export const CinematicHeadline: React.FC<{
  lines: HeadlineLine[];
  fontSize?: number;
  align?: 'left' | 'center';
  startFrame?: number;
  staggerFrames?: number;
  maxWidth?: number;
}> = ({
  lines,
  fontSize = 80,
  align = 'left',
  startFrame = 0,
  staggerFrames = 8,
  maxWidth = 860,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: align === 'center' ? 'center' : 'flex-start',
        textAlign: align,
        gap: 6,
        maxWidth,
        fontFamily: CAMPAIGN_TYPOGRAPHY.sans,
      }}
    >
      {lines.map((line, idx) => {
        const s = spring({
          frame: Math.max(0, frame - startFrame - idx * staggerFrames),
          fps,
          config: CAMPAIGN_SPRINGS.popupElastic,
        });
        const y = interpolate(s, [0, 1], [34, 0]);
        const color =
          line.accent === 'lavender'
            ? CAMPAIGN_COLORS.accentLavenderSoft
            : line.accent === 'teal'
            ? CAMPAIGN_COLORS.accentTealSoft
            : line.accent === 'blue'
            ? CAMPAIGN_COLORS.accentBlue
            : '#f8fafc';

        return (
          <div key={idx} style={{ overflow: 'hidden', paddingBottom: 4 }}>
            <div
              style={{
                fontSize,
                fontWeight: 800,
                lineHeight: 1.04,
                letterSpacing: '-0.032em',
                color,
                opacity: interpolate(s, [0, 0.35], [0, 1], { extrapolateRight: 'clamp' }),
                transform: `translateY(${y}px)`,
              }}
            >
              {line.text}
            </div>
          </div>
        );
      })}
    </div>
  );
};
