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
import { ImproverScene } from './scenes/ImproverScene';
import { CapsuleScene } from './scenes/CapsuleScene';
import { RadarScene } from './scenes/RadarScene';
import { ClosingScene } from './scenes/ClosingScene';
import { COLORS } from './theme';

export const PromoVideo: React.FC = () => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const progress = Math.min(100, Math.max(0, (frame / durationInFrames) * 100));

  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.bgLight }}>
      <Audio src={staticFile('audio.wav')} volume={0.75} />

      {/* Scene 1: 0s - 4s (0 - 120f) */}
      <Sequence from={0} durationInFrames={120}>
        <HookScene />
      </Sequence>

      {/* Scene 2: 3.67s - 16.0s (110 - 480f) */}
      <Sequence from={110} durationInFrames={370}>
        <ImproverScene />
      </Sequence>

      {/* Scene 3: 15.67s - 27.0s (470 - 810f) */}
      <Sequence from={470} durationInFrames={340}>
        <CapsuleScene />
      </Sequence>

      {/* Scene 4: 26.67s - 34.0s (800 - 1020f) */}
      <Sequence from={800} durationInFrames={220}>
        <RadarScene />
      </Sequence>

      {/* Scene 5: 33.67s - 40.0s (1010 - 1200f) */}
      <Sequence from={1010} durationInFrames={190}>
        <ClosingScene />
      </Sequence>

      {/* Bottom progress hairline */}
      <div
        style={{
          position: 'absolute',
          bottom: 0,
          left: 0,
          height: 5,
          width: `${progress}%`,
          background: 'linear-gradient(90deg, #6366F1 0%, #10B981 100%)',
          zIndex: 60,
        }}
      />
    </AbsoluteFill>
  );
};
