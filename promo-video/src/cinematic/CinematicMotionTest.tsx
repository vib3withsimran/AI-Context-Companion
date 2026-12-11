import React from 'react';
import { Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { AllAssistantsCard, ClaudeUsageRadarCard, ImprovePreviewCard } from './CinematicCards';
import { CinematicCursor } from './CinematicCursor';
import { CinematicGlassPopup } from './CinematicGlassPopup';
import { CinematicStage } from './CinematicStage';
import { CAMPAIGN_SPRINGS } from './tokens';
import { CinematicAudioLayer } from './CinematicAudioLayer';
import { CINEMATIC_MOTION_TEST_CUES } from './audioCues';

const ASSISTANTS_DEMO = [
  { name: 'ChatGPT', turns: '36/80 turns (3h)', ratio: 0.45 },
  { name: 'Gemini', turns: '22/100 turns (24h)', ratio: 0.22 },
  { name: 'DeepSeek', turns: '30/100 turns (24h)', ratio: 0.30 },
];

/**
 * Master Reference Composition (6 seconds, 360 frames @ 60fps, 1920x1080).
 * Imports shared campaign system components while preserving exact original output.
 */
export const CinematicMotionTest: React.FC<{ enableAudio?: boolean }> = ({ enableAudio = false }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // ---- 1. Camera Choreography ----
  const camPushToTab = spring({
    frame: Math.max(0, frame - 88),
    fps,
    config: CAMPAIGN_SPRINGS.cameraPush,
  });
  const camRevealBoard = spring({
    frame: Math.max(0, frame - 182),
    fps,
    config: CAMPAIGN_SPRINGS.cameraReveal,
  });
  const camHeroFocus = spring({
    frame: Math.max(0, frame - 266),
    fps,
    config: CAMPAIGN_SPRINGS.cameraHero,
  });

  const camScale = 1.0 + camPushToTab * 0.34 - camRevealBoard * 0.22 + camHeroFocus * 0.36;
  const camX = camPushToTab * 38 - camRevealBoard * 38 + camHeroFocus * 12;
  const camY = camPushToTab * 175 - camRevealBoard * 145 + camHeroFocus * 78;

  // ---- 2. Dimensional Popup Entrance ----
  const popupEnter = spring({
    frame: Math.max(0, frame - 8),
    fps,
    config: CAMPAIGN_SPRINGS.popupElastic,
  });
  const popupY = interpolate(popupEnter, [0, 1], [150, 0]);
  const popupScale = interpolate(popupEnter, [0, 1], [0.84, 1.28]);
  const tiltX =
    interpolate(popupEnter, [0, 1], [14, 2.5]) - camPushToTab * 2 + camHeroFocus * 2.5;
  const tiltY =
    interpolate(popupEnter, [0, 1], [-11, -3]) + camRevealBoard * 5 - camHeroFocus * 4;

  // ---- 3. Cursor Approach, Anticipation & Click on Usage Tab ----
  const clickFrame = 136;
  const cursorAppear = interpolate(frame, [88, 100], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const cursorFade = interpolate(frame, [164, 182], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const anticipation = interpolate(frame, [92, 102, 112], [0, 16, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.quad),
  });
  const cursorMove = spring({
    frame: Math.max(0, frame - 102),
    fps,
    config: CAMPAIGN_SPRINGS.cursorMove,
  });
  const cursorX = interpolate(cursorMove, [0, 1], [290 + anticipation, 140]);
  const cursorY = interpolate(cursorMove, [0, 1], [240 + anticipation * 0.6, 73]);

  const clickElastic = spring({
    frame: Math.max(0, frame - clickFrame),
    fps,
    config: CAMPAIGN_SPRINGS.clickElastic,
  });
  const isClicking = frame >= clickFrame && frame < clickFrame + 10;
  const tabSquashX =
    frame < clickFrame
      ? 1
      : isClicking
      ? interpolate(frame, [clickFrame, clickFrame + 5, clickFrame + 10], [1, 1.07, 1])
      : 1 + (1 - clickElastic) * 0.04;
  const tabSquashY =
    frame < clickFrame
      ? 1
      : isClicking
      ? interpolate(frame, [clickFrame, clickFrame + 5, clickFrame + 10], [1, 0.89, 1])
      : 1 - (1 - clickElastic) * 0.04;

  const isUsageActive = frame >= clickFrame + 4;
  const usageGlow = frame >= clickFrame - 10 && frame < clickFrame + 24;

  // ---- 4. Tab Content Morph + Staggered Usage Reveal ----
  const usageReveal = spring({
    frame: Math.max(0, frame - (clickFrame + 6)),
    fps,
    config: CAMPAIGN_SPRINGS.cardReveal,
  });
  const card2In = spring({
    frame: Math.max(0, frame - (clickFrame + 18)),
    fps,
    config: CAMPAIGN_SPRINGS.cardReveal,
  });
  const barSessionFill = interpolate(frame, [clickFrame + 14, clickFrame + 68], [0, 0.74], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.cubic),
  });
  const barWeeklyFill = interpolate(frame, [clickFrame + 22, clickFrame + 76], [0, 0.38], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.cubic),
  });

  // ---- 5. Specular Sweep ----
  const specularPos = interpolate(frame, [20, 140, 240, 355], [-45, 130, -30, 125], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <CinematicStage cameraX={camX} cameraY={camY} cameraScale={camScale}>
      <CinematicGlassPopup
        activeTab={isUsageActive ? 'Usage' : 'Improve'}
        glowTab={usageGlow ? 'Usage' : undefined}
        squashTab="Usage"
        tabSquashX={tabSquashX}
        tabSquashY={tabSquashY}
        opacity={interpolate(popupEnter, [0, 0.4], [0, 1], { extrapolateRight: 'clamp' })}
        translateY={popupY}
        scale={popupScale}
        tiltX={tiltX}
        tiltY={tiltY}
        specularPos={specularPos}
        overlay={
          <CinematicCursor
            x={cursorX}
            y={cursorY}
            opacity={cursorAppear * cursorFade}
            isClicking={isClicking}
            showRipple={frame >= clickFrame}
            rippleProgress={clickElastic}
          />
        }
      >
        {!isUsageActive && (
          <ImprovePreviewCard
            promptText="fix my auth middleware it crashes when jwt expires and add unit tests"
            opacity={interpolate(frame, [clickFrame - 2, clickFrame + 4], [1, 0], {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
            })}
          />
        )}

        {isUsageActive && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            <ClaudeUsageRadarCard
              reveal={usageReveal}
              heroFocus={camHeroFocus}
              sessionRatio={barSessionFill}
              weeklyRatio={barWeeklyFill}
            />
            <AllAssistantsCard reveal={card2In} rows={ASSISTANTS_DEMO} />
          </div>
        )}
      </CinematicGlassPopup>
      <CinematicAudioLayer enabled={enableAudio} totalFrames={360} cues={CINEMATIC_MOTION_TEST_CUES} />
    </CinematicStage>
  );
};
