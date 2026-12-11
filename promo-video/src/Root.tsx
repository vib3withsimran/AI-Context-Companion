import React from 'react';
import { Composition } from 'remotion';
import { CinematicMotionTest } from './cinematic/CinematicMotionTest';
import { UsageTrackerShowcaseV2 } from './cinematic/UsageTrackerShowcaseV2';
import { PromptImproverShowcaseV2 } from './cinematic/PromptImproverShowcaseV2';
import { ContextHandoffShowcase } from './cinematic/handoff/ContextHandoffShowcase';
import { ContextCompanionLaunchTrailer } from './cinematic/ContextCompanionLaunchTrailer';

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="CinematicMotionTest"
        component={CinematicMotionTest}
        durationInFrames={360}
        fps={60}
        width={1920}
        height={1080}
        defaultProps={{}}
      />
      <Composition
        id="UsageTrackerShowcaseV2"
        component={UsageTrackerShowcaseV2}
        durationInFrames={960}
        fps={60}
        width={1920}
        height={1080}
        defaultProps={{ enableAudio: true }}
      />
      <Composition
        id="PromptImproverShowcaseV2"
        component={PromptImproverShowcaseV2}
        durationInFrames={1920}
        fps={60}
        width={1920}
        height={1080}
        defaultProps={{ enableAudio: true }}
      />
      <Composition
        id="ContextHandoffShowcase"
        component={ContextHandoffShowcase}
        durationInFrames={3600}
        fps={60}
        width={1920}
        height={1080}
        defaultProps={{ enableAudio: true }}
      />
      <Composition
        id="ContextCompanionLaunchTrailer"
        component={ContextCompanionLaunchTrailer}
        durationInFrames={2700}
        fps={60}
        width={1920}
        height={1080}
        defaultProps={{ enableAudio: true }}
      />
    </>
  );
};
