import React from 'react';
import {
  AbsoluteFill,
  Audio,
  Sequence,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { HookScene } from './scenes/HookScene';
import { AgitationScene } from './scenes/AgitationScene';
import { SolutionScene } from './scenes/SolutionScene';
import { CapsuleScene } from './scenes/CapsuleScene';
import { ImproverScene } from './scenes/ImproverScene';
import { RadarScene } from './scenes/RadarScene';
import { ClosingScene } from './scenes/ClosingScene';
import { COLORS } from './theme';

export const PromoVideo: React.FC = () => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const progress = Math.min(100, Math.max(0, (frame / durationInFrames) * 100));

  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.bgObsidian }}>
      <Audio src={staticFile('audio.wav')} volume={0.85} />

      {/* 1. Hook: 0.0s - 2.33s (0 - 70f) */}
      <Sequence from={0} durationInFrames={70}>
        <HookScene />
      </Sequence>

      {/* 2. Agitation: 2.07s - 4.83s (62 - 145f) */}
      <Sequence from={62} durationInFrames={83}>
        <AgitationScene />
      </Sequence>

      {/* 3. Solution Reveal: 4.57s - 7.17s (137 - 215f) */}
      <Sequence from={137} durationInFrames={78}>
        <SolutionScene />
      </Sequence>

      {/* 4. 1-Click Context Capsule + Secret Guard: 6.9s - 13.5s (207 - 405f) */}
      <Sequence from={207} durationInFrames={198}>
        <CapsuleScene />
      </Sequence>

      {/* 5. Smart Prompt Improver (Local Heuristics + BYOK): 13.23s - 19.5s (397 - 585f) */}
      <Sequence from={397} durationInFrames={188}>
        <ImproverScene />
      </Sequence>

      {/* 6. Claude Usage Radar: 19.23s - 24.17s (577 - 725f) */}
      <Sequence from={577} durationInFrames={148}>
        <RadarScene />
      </Sequence>

      {/* 7. Emotional Payoff + Clean Close: 23.9s - 30.0s (717 - 900f) */}
      <Sequence from={717} durationInFrames={183}>
        <ClosingScene />
      </Sequence>

      {/* Bottom progress hairline */}
      <div
        style={{
          position: 'absolute',
          bottom: 0,
          left: 0,
          height: 6,
          width: `${progress}%`,
          background: 'linear-gradient(90deg, #818CF8 0%, #34D399 100%)',
          zIndex: 60,
        }}
      />
    </AbsoluteFill>
  );
};
