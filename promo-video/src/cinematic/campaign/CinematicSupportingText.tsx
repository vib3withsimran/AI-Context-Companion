import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { CAMPAIGN_SPRINGS, CAMPAIGN_TYPOGRAPHY } from '../tokens';

export const CinematicSupportingText: React.FC<{
  text: string;
  fontSize?: number;
  align?: 'left' | 'center';
  startFrame?: number;
  maxWidth?: number;
  color?: string;
}> = ({
  text,
  fontSize = 30,
  align = 'left',
  startFrame = 12,
  maxWidth = 720,
  color = 'rgba(226, 232, 240, 0.82)',
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const s = spring({
    frame: Math.max(0, frame - startFrame),
    fps,
    config: CAMPAIGN_SPRINGS.cardReveal,
  });

  return (
    <div
      style={{
        fontFamily: CAMPAIGN_TYPOGRAPHY.sans,
        fontSize,
        fontWeight: 500,
        lineHeight: 1.38,
        letterSpacing: '-0.015em',
        color,
        textAlign: align,
        maxWidth,
        opacity: s,
        transform: `translateY(${interpolate(s, [0, 1], [16, 0])}px)`,
      }}
    >
      {text}
    </div>
  );
};
