import React from 'react';
import { AbsoluteFill } from 'remotion';
import { BotanicalEnvironment, ForegroundBotanicalBokeh } from './BotanicalEnvironment';
import { CAMPAIGN_TYPOGRAPHY } from './tokens';

/**
 * Shared 3-layer botanical stage + camera transform + shallow-DOF foreground bokeh.
 */
export const CinematicStage: React.FC<{
  cameraX: number;
  cameraY: number;
  cameraScale: number;
  driftForeground?: boolean;
  children: React.ReactNode;
}> = ({ cameraX, cameraY, cameraScale, driftForeground = true, children }) => {
  return (
    <AbsoluteFill style={{ fontFamily: CAMPAIGN_TYPOGRAPHY.sans, overflow: 'hidden' }}>
      <BotanicalEnvironment cameraX={cameraX} cameraY={cameraY} />

      <AbsoluteFill
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          transform: driftForeground
            ? `translate(${cameraX}px, ${cameraY}px) scale(${cameraScale})`
            : undefined,
          transformOrigin: 'center center',
        }}
      >
        {children}
      </AbsoluteFill>

      <ForegroundBotanicalBokeh cameraX={cameraX} cameraY={cameraY} />
    </AbsoluteFill>
  );
};
