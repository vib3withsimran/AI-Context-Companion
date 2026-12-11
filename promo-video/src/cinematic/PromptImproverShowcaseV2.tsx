import React from 'react';
import { AbsoluteFill, Easing, interpolate, Sequence, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { CinematicAudioLayer } from './CinematicAudioLayer';
import { PROMPT_IMPROVER_V2_CUES } from './audioCues';
import { CampaignOutro } from './CampaignOutro';
import { CinematicCursor } from './CinematicCursor';
import { CinematicGlassPopup } from './CinematicGlassPopup';
import { CinematicStage } from './CinematicStage';
import { CAMPAIGN_COLORS, CAMPAIGN_SPRINGS } from './tokens';
import { CinematicHeadline } from './campaign/CinematicHeadline';
import { CinematicMethodTransition } from './campaign/CinematicMethodTransition';
import { CinematicMetricHero } from './campaign/CinematicMetricHero';
import { CinematicSplitLayout } from './campaign/CinematicSplitLayout';
import { CinematicSupportingText } from './campaign/CinematicSupportingText';
import { CinematicTokenComparison } from './campaign/CinematicTokenComparison';
import { CinematicClarityMetrics } from './prompt-improver/CinematicClarityMetrics';
import { CinematicComparisonCards } from './prompt-improver/CinematicComparisonCards';
import { CinematicImproveButton } from './prompt-improver/CinematicImproveButton';
import { CinematicPresetSelector, type PromptPreset } from './prompt-improver/CinematicPresetSelector';
import { CinematicPromptInput } from './prompt-improver/CinematicPromptInput';
import { CinematicRewriteResult } from './prompt-improver/CinematicRewriteResult';

const RAW_PROMPT = 'fix my auth middleware it crashes when jwt expires and add unit tests';

const CLEAR_PARAGRAPHS = [
  'Update the Express authentication middleware in `src/middleware.ts` so expired JWTs return a clean `401 Unauthorized` JSON response instead of throwing an unhandled exception.',
  'Keep existing valid-token behavior unchanged, and add Vitest unit tests covering valid, expired, and malformed tokens.',
];

const CONCISE_TEXT =
  'Catch expired JWT errors in `src/middleware.ts`, return `401`, and add Vitest cases for valid/expired/malformed tokens.';

/**
 * V2 Commercial (32 seconds, 1920 frames @ 60fps, 1920x1080).
 * Reuses the master botanical environment, glass popup, cursor, and spring system.
 */
const PromptImproverShowcaseV2Content: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // ---- Scene 01 (0-240f): Opening Hook ----
  if (frame < 240) {
    const camX = interpolate(frame, [0, 240], [-14, 12]);
    const camY = interpolate(frame, [0, 240], [10, -8]);
    const cardIn = spring({
      frame: Math.max(0, frame - 55),
      fps,
      config: CAMPAIGN_SPRINGS.popupElastic,
    });
    const exit = interpolate(frame, [216, 240], [1, 0], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });

    return (
      <CinematicStage cameraX={camX} cameraY={camY} cameraScale={1}>
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 36,
            padding: 80,
            opacity: exit,
          }}
        >
          <CinematicHeadline
            align="center"
            fontSize={88}
            lines={[
              { text: 'Great answers start with', accent: 'none' },
              { text: 'better prompts.', accent: 'teal' },
            ]}
          />

          <div
            style={{
              width: 820,
              maxWidth: '90%',
              borderRadius: 22,
              padding: 1.5,
              background: CAMPAIGN_COLORS.iridescentBorder,
              opacity: cardIn,
              transform: `translateY(${interpolate(cardIn, [0, 1], [32, 0])}px) scale(${interpolate(cardIn, [0, 1], [0.94, 1])})`,
              boxShadow: '0 28px 72px rgba(0,0,0,0.58)',
            }}
          >
            <div
              style={{
                borderRadius: 20.5,
                padding: '22px 28px',
                background: CAMPAIGN_COLORS.glassSurface,
                backdropFilter: 'blur(28px) saturate(165%)',
                fontSize: 28,
                fontWeight: 500,
                color: 'rgba(241, 245, 249, 0.92)',
                lineHeight: 1.38,
              }}
            >
              &ldquo;{RAW_PROMPT}&rdquo;
            </div>
          </div>
        </div>
      </CinematicStage>
    );
  }

  // ---- Scenes 02-04 (240-960f): Two Methods -> Local -> BYOK ----
  if (frame < 960) {
    const localFrame = frame - 240;
    const camX = interpolate(localFrame, [0, 240, 480, 720], [0, -18, 22, 0]);
    const camY = interpolate(localFrame, [0, 720], [8, -10]);
    const exit = interpolate(frame, [936, 960], [1, 0], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });

    const isScene02 = frame < 480;
    const isScene03 = frame >= 480 && frame < 720;

    return (
      <CinematicStage cameraX={camX} cameraY={camY} cameraScale={1}>
        <div
          style={{
            width: '100%',
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 28,
            padding: '56px 80px',
            boxSizing: 'border-box',
            opacity: exit,
          }}
        >
          {isScene02 && (
            <Sequence from={240} durationInFrames={240} layout="none">
              <CinematicHeadline
                align="center"
                fontSize={68}
                lines={[{ text: 'Two ways to improve your prompts.' }]}
              />
            </Sequence>
          )}

          {isScene03 && (
            <Sequence from={480} durationInFrames={240} layout="none">
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
                <CinematicHeadline
                  align="center"
                  fontSize={64}
                  lines={[
                    { text: 'Better prompts.', accent: 'none' },
                    { text: 'Right on your device.', accent: 'lavender' },
                  ]}
                />
                <CinematicSupportingText
                  align="center"
                  fontSize={28}
                  text="Rule-based rewriting. No API key required."
                />
              </div>
            </Sequence>
          )}

          {!isScene03 && !isScene02 && (
            <Sequence from={720} durationInFrames={240} layout="none">
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
                <CinematicHeadline
                  align="center"
                  fontSize={64}
                  lines={[
                    { text: 'Your API key.', accent: 'none' },
                    { text: 'Your AI model.', accent: 'teal' },
                  ]}
                />
                <CinematicSupportingText
                  align="center"
                  fontSize={28}
                  text="Connect a supported provider for AI-powered rewriting."
                />
              </div>
            </Sequence>
          )}

          <CinematicMethodTransition localFrame={localFrame} />
        </div>
      </CinematicStage>
    );
  }

  // ---- Scene 08 (1740-1920f): Brand Outro ----
  if (frame >= 1740) {
    return (
      <Sequence from={1740} durationInFrames={180}>
        <CampaignOutro tagline="Better prompts. Less effort." textScale={2} />
      </Sequence>
    );
  }

  // ---- Scenes 05-07 (960-1740f): Split Layout Product Commercial ----
  const splitIn = spring({
    frame: Math.max(0, frame - 960),
    fps,
    config: CAMPAIGN_SPRINGS.popupElastic,
  });

  const isScene05 = frame < 1260;
  const isScene06 = frame >= 1260 && frame < 1500;
  const isScene07 = frame >= 1500;

  const isConcise = (frame >= 1300 && frame < 1500) || frame >= 1500;
  const selectedPreset: PromptPreset = isConcise ? 'Concise' : 'Clear';
  const isCompare = frame >= 1545;
  const showResult = frame >= 1060;

  // Cursor inside 380x580 popup coordinates
  let cursorX = 280;
  let cursorY = 230;
  let cursorOpacity = 0;
  let clickFrame = -100;

  if (frame >= 968 && frame < 1140) {
    // Scene 05: Select Clear (f=1005) -> Click Improve (f=1055)
    cursorOpacity =
      interpolate(frame, [968, 982], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }) *
      interpolate(frame, [1115, 1140], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
    const toClear = spring({ frame: Math.max(0, frame - 974), fps, config: CAMPAIGN_SPRINGS.cursorMove });
    const toImprove = spring({ frame: Math.max(0, frame - 1022), fps, config: CAMPAIGN_SPRINGS.cursorMove });
    cursorX = interpolate(toClear, [0, 1], [240, 42]) + interpolate(toImprove, [0, 1], [0, 230]);
    cursorY = interpolate(toClear, [0, 1], [220, 179]) + interpolate(toImprove, [0, 1], [0, 33]);
    clickFrame = frame < 1030 ? 1005 : 1055;
  } else if (frame >= 1266 && frame < 1430) {
    // Scene 06: Select Concise (f=1300) -> Click Improve (f=1345)
    cursorOpacity =
      interpolate(frame, [1266, 1280], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }) *
      interpolate(frame, [1400, 1430], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
    const toConcise = spring({ frame: Math.max(0, frame - 1272), fps, config: CAMPAIGN_SPRINGS.cursorMove });
    const toImprove = spring({ frame: Math.max(0, frame - 1316), fps, config: CAMPAIGN_SPRINGS.cursorMove });
    cursorX = interpolate(toConcise, [0, 1], [90, 204]) + interpolate(toImprove, [0, 1], [0, 68]);
    cursorY = interpolate(toConcise, [0, 1], [150, 179]) + interpolate(toImprove, [0, 1], [0, 33]);
    clickFrame = frame < 1320 ? 1300 : 1345;
  } else if (frame >= 1506 && frame < 1736) {
    // Scene 07: Click Before/After (f=1545) -> Highlight Insert in chat (f=1675)
    cursorOpacity = interpolate(frame, [1506, 1520], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
    const toCompare = spring({ frame: Math.max(0, frame - 1512), fps, config: CAMPAIGN_SPRINGS.cursorMove });
    const toInsert = spring({ frame: Math.max(0, frame - 1655), fps, config: CAMPAIGN_SPRINGS.cursorMove });
    cursorX = interpolate(toCompare, [0, 1], [210, 316]) + interpolate(toInsert, [0, 1], [0, -44]);
    cursorY = interpolate(toCompare, [0, 1], [290, 258]) + interpolate(toInsert, [0, 1], [0, 202]);
    clickFrame = 1545;
  }

  const clickElastic = spring({
    frame: Math.max(0, frame - clickFrame),
    fps,
    config: CAMPAIGN_SPRINGS.clickElastic,
  });
  const isClicking = frame >= clickFrame && frame < clickFrame + 10;
  const isImproveClick = clickFrame === 1055 || clickFrame === 1345;

  const resultUnfold = spring({
    frame: Math.max(0, frame - 1060),
    fps,
    config: CAMPAIGN_SPRINGS.cardReveal,
  });

  const clearParagraphsReveal = spring({
    frame: Math.max(0, frame - 1072),
    fps,
    config: CAMPAIGN_SPRINGS.cardReveal,
  });
  const conciseParagraphReveal = spring({
    frame: Math.max(0, frame - 1352),
    fps,
    config: CAMPAIGN_SPRINGS.cardReveal,
  });

  const popupAfterTokens = isConcise
    ? Math.round(
        interpolate(frame, [1348, 1410], [74, 30], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
          easing: Easing.out(Easing.cubic),
        }),
      )
    : Math.round(
        interpolate(frame, [1065, 1140], [18, 74], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
          easing: Easing.out(Easing.cubic),
        }),
      );

  const popupClarityScore = Math.round(
    interpolate(frame, [1065, 1140], [42, 95], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
      easing: Easing.out(Easing.cubic),
    }),
  );

  const resultMaxHeight = isConcise
    ? Math.round(
        interpolate(
          spring({ frame: Math.max(0, frame - 1348), fps, config: CAMPAIGN_SPRINGS.cameraReveal }),
          [0, 1],
          [340, 290],
        ),
      )
    : Math.round(interpolate(resultUnfold, [0, 1], [0, 340]));

  const sepUp = spring({
    frame: Math.max(0, frame - 1565),
    fps,
    config: CAMPAIGN_SPRINGS.cardReveal,
  });
  const sepDown = spring({
    frame: Math.max(0, frame - 1635),
    fps,
    config: CAMPAIGN_SPRINGS.cameraReveal,
  });
  const compareSeparation = Math.max(0, sepUp - sepDown);
  const insertHighlight = interpolate(frame, [1660, 1700], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const camX = interpolate(frame, [960, 1260, 1500, 1740], [12, -8, 10, 0]);
  const camY = interpolate(frame, [960, 1740], [6, -6]);
  const specularPos = interpolate(frame, [960, 1060, 1345, 1550, 1735], [-40, 125, -30, 125, -20]);

  return (
    <CinematicStage cameraX={camX} cameraY={camY} cameraScale={1}>
      <CinematicSplitLayout
        paddingX={156}
        gap={44}
        left={
          <>
            {isScene05 && (
              <Sequence from={960} durationInFrames={300} layout="none">
                <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
                  <CinematicHeadline
                    fontSize={68}
                    lines={[{ text: 'From vague to precise.', accent: 'none' }]}
                  />
                  <CinematicMetricHero
                    fromScore={42}
                    toScore={95}
                    fromTokens={18}
                    toTokens={74}
                    startFrame={85}
                  />
                </div>
              </Sequence>
            )}

            {isScene06 && (
              <Sequence from={1260} durationInFrames={240} layout="none">
                <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
                  <CinematicHeadline
                    fontSize={68}
                    lines={[
                      { text: 'Same intent.', accent: 'none' },
                      { text: 'Fewer words.', accent: 'teal' },
                    ]}
                  />
                  <CinematicTokenComparison fromTokens={74} toTokens={30} startFrame={75} />
                </div>
              </Sequence>
            )}

            {isScene07 && (
              <Sequence from={1500} durationInFrames={240} layout="none">
                <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                  <CinematicHeadline
                    fontSize={68}
                    lines={[{ text: 'See exactly what changed.' }]}
                  />
                  <CinematicSupportingText
                    fontSize={34}
                    startFrame={115}
                    color={CAMPAIGN_COLORS.accentTealSoft}
                    text="Compare. Copy. Insert."
                  />
                </div>
              </Sequence>
            )}
          </>
        }
        right={
          <CinematicGlassPopup
            activeTab="Improve"
            opacity={splitIn}
            scale={1.6}
            tiltX={2}
            tiltY={-4}
            specularPos={specularPos}
            overlay={
              <CinematicCursor
                x={cursorX}
                y={cursorY}
                opacity={cursorOpacity}
                isClicking={isClicking}
                showRipple={frame >= clickFrame && frame < clickFrame + 32}
                rippleProgress={clickElastic}
              />
            }
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div
                style={{
                  borderRadius: 16,
                  padding: 10,
                  backgroundColor: CAMPAIGN_COLORS.glassCard,
                  border: `1px solid ${CAMPAIGN_COLORS.glassBorder}`,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                }}
              >
                <CinematicPromptInput
                  fullText={RAW_PROMPT}
                  typedChars={RAW_PROMPT.length}
                  showCaret={false}
                  caretBlinkFrame={frame}
                />
                <CinematicPresetSelector
                  selected={selectedPreset}
                  pressingPreset={
                    clickFrame === 1005 && isClicking
                      ? 'Clear'
                      : clickFrame === 1300 && isClicking
                      ? 'Concise'
                      : undefined
                  }
                  pressScale={0.93}
                />
                <CinematicImproveButton
                  squashX={isImproveClick && isClicking ? 1.07 : 1}
                  squashY={isImproveClick && isClicking ? 0.90 : 1}
                  glow={isImproveClick && frame >= clickFrame && frame < clickFrame + 18}
                />
              </div>

              {showResult && (
                <CinematicRewriteResult
                  modeLabel="✨ Groq · llama-3.3-70b · Markdown"
                  view={isCompare ? 'compare' : 'improved'}
                  paragraphs={isConcise ? [CONCISE_TEXT] : CLEAR_PARAGRAPHS}
                  paragraphReveals={
                    isConcise
                      ? [conciseParagraphReveal]
                      : [clearParagraphsReveal, clearParagraphsReveal]
                  }
                  maxHeight={resultMaxHeight}
                >
                  {isCompare ? (
                    <CinematicComparisonCards
                      beforeText={RAW_PROMPT}
                      afterText={CONCISE_TEXT}
                      separation={compareSeparation}
                      insertHighlight={insertHighlight}
                    />
                  ) : (
                    <CinematicClarityMetrics
                      beforeScore={42}
                      afterScore={popupClarityScore}
                      beforeTokens={18}
                      afterTokens={popupAfterTokens}
                      bullets={
                        isConcise
                          ? ['Applied concise rewrite structure']
                          : ['Applied clear rewrite structure', 'Synthesized via Groq · llama-3.3-70b']
                      }
                      redactedCount={0}
                      reveal={resultUnfold}
                    />
                  )}
                </CinematicRewriteResult>
              )}
            </div>
          </CinematicGlassPopup>
        }
      />
    </CinematicStage>
  );
};

export const PromptImproverShowcaseV2: React.FC<{ enableAudio?: boolean }> = ({ enableAudio = false }) => {
  return (
    <AbsoluteFill>
      <PromptImproverShowcaseV2Content />
      <CinematicAudioLayer enabled={enableAudio} totalFrames={1920} cues={PROMPT_IMPROVER_V2_CUES} />
    </AbsoluteFill>
  );
};
