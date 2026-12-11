import React from 'react';
import { AbsoluteFill, Sequence, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { CinematicStage } from '../CinematicStage';
import { CinematicGlassPopup } from '../CinematicGlassPopup';
import { CinematicCursor } from '../CinematicCursor';
import { CampaignOutro } from '../CampaignOutro';
import { CinematicHeadline } from '../campaign/CinematicHeadline';
import { CinematicSupportingText } from '../campaign/CinematicSupportingText';
import { CinematicSplitLayout } from '../campaign/CinematicSplitLayout';
import { CAMPAIGN_COLORS, CAMPAIGN_SPRINGS, CAMPAIGN_TYPOGRAPHY } from '../tokens';
import { CinematicAudioLayer } from '../CinematicAudioLayer';
import { CONTEXT_HANDOFF_CUES } from '../audioCues';
import {
  BUDGET_COMPARISON_FIXTURE,
  CHAT_CAPSULE_EXCERPT_ALL,
  CHAT_CAPSULE_MODULES,
  FINAL_CODE_CAPSULE_EXCERPT,
  VERSIONED_FILES_FIXTURE,
} from './fixtures';
import { CinematicConversationPanel } from './CinematicConversationPanel';
import { CinematicContextCapsule, CinematicModuleCard } from './CinematicContextCapsule';
import { CinematicChatHandoffPanel } from './CinematicChatHandoffPanel';
import { CinematicTransferTarget } from './CinematicTransferTarget';
import { CinematicCodeHandoffPanel } from './CinematicCodeHandoffPanel';
import { CinematicCodeDiff } from './CinematicCodeDiff';
import { CinematicProgressState } from './CinematicProgressState';
import { CinematicZipUnpacking } from './CinematicZipUnpacking';
import { CinematicBudgetComparison } from './CinematicBudgetComparison';

const SCENE_01_START = 0;
const SCENE_01_DUR = 300;
const SCENE_02_START = 300;
const SCENE_02_DUR = 240;
const SCENE_03_START = 540;
const SCENE_03_DUR = 240;
const CHAT_SEQ_START = 780;
const CHAT_SEQ_DUR = 1080; // Scenes 04, 05, 06 (360 each)
const CODE_SEQ_START = 1860;
const CODE_SEQ_DUR = 1560; // Scenes 07 (360), 08 (300), 09 (360), 10 (360), 11 (180)
const SCENE_12_START = 3420;
const SCENE_12_DUR = 180;

const SceneFade: React.FC<{ duration: number; children: React.ReactNode }> = ({ duration, children }) => {
  const frame = useCurrentFrame();
  const enter = interpolate(frame, [0, 14], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const exit = interpolate(frame, [duration - 14, duration], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  return <AbsoluteFill style={{ opacity: Math.min(enter, exit) }}>{children}</AbsoluteFill>;
};

const Scene01Interruption: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const camX = interpolate(frame, [0, SCENE_01_DUR], [14, -10]);
  const camY = interpolate(frame, [0, SCENE_01_DUR], [6, -6]);
  const camScale = interpolate(frame, [0, SCENE_01_DUR], [0.99, 1.03]);

  const panelIn = spring({ frame: Math.max(0, frame - 24), fps, config: CAMPAIGN_SPRINGS.cardReveal });
  const pauseSpring = spring({ frame: Math.max(0, frame - 115), fps, config: CAMPAIGN_SPRINGS.cardReveal });

  return (
    <SceneFade duration={SCENE_01_DUR}>
      <CinematicStage cameraX={camX} cameraY={camY} cameraScale={1} driftForeground={false}>
        <CinematicSplitLayout
          paddingX={56}
          gap={40}
          left={
            <>
              <CinematicHeadline
                lines={[
                  { text: 'Your AI has limits.' },
                  { text: "Your progress shouldn't.", accent: 'lavender' },
                ]}
                fontSize={100}
                startFrame={6}
                staggerFrames={14}
                maxWidth={840}
              />
              <CinematicSupportingText
                text="When a session hits its cap mid-project, starting over wastes your decisions, code, and momentum."
                fontSize={40}
                startFrame={36}
                maxWidth={820}
              />
            </>
          }
          right={
            <div
              style={{
                opacity: panelIn,
                transform: `translateY(${interpolate(panelIn, [0, 1], [32, 0])}px) scale(${interpolate(
                  panelIn,
                  [0, 1],
                  [1.02, 1.14]
                )})`,
                transformOrigin: 'right center',
              }}
            >
              <CinematicConversationPanel
                paused={frame >= 115}
                pauseProgress={pauseSpring}
                width={820}
              />
            </div>
          }
        />
      </CinematicStage>
    </SceneFade>
  );
};

const Scene02MeetHandoff: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const camX = interpolate(frame, [0, SCENE_02_DUR], [-10, 12]);
  const camY = interpolate(frame, [0, SCENE_02_DUR], [-4, 6]);
  const camScale = interpolate(frame, [0, SCENE_02_DUR], [1.0, 1.04]);

  const converge = spring({ frame: Math.max(0, frame - 26), fps, config: CAMPAIGN_SPRINGS.popupElastic });
  const capsuleIn = spring({ frame: Math.max(0, frame - 42), fps, config: CAMPAIGN_SPRINGS.popupElastic });

  const fragments = [
    { label: 'Problem & Goal', sx: -340, sy: -150, accent: CAMPAIGN_COLORS.accentLavenderSoft },
    { label: 'Decisions Made', sx: 340, sy: -140, accent: CAMPAIGN_COLORS.accentBlue },
    { label: 'Code Artifacts', sx: -360, sy: 140, accent: CAMPAIGN_COLORS.accentTealSoft },
    { label: 'Next Steps', sx: 350, sy: 150, accent: CAMPAIGN_COLORS.accentLavenderSoft },
  ];

  return (
    <SceneFade duration={SCENE_02_DUR}>
      <CinematicStage cameraX={camX} cameraY={camY} cameraScale={1} driftForeground={false}>
        <CinematicSplitLayout
          paddingX={84}
          gap={48}
          left={
            <>
              <CinematicHeadline
                lines={[
                  { text: 'Turn any session into a' },
                  { text: 'portable context capsule.', accent: 'teal' },
                ]}
                fontSize={92}
                startFrame={4}
                staggerFrames={10}
                maxWidth={860}
              />
              <CinematicSupportingText
                text="Structured, editable, and redacted locally before you move to another assistant."
                fontSize={38}
                startFrame={26}
                maxWidth={780}
              />
            </>
          }
          right={
            <div
              style={{
                width: 720,
                height: 540,
                position: 'relative',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {fragments.map((frag, idx) => {
                const tx = interpolate(converge, [0, 1], [frag.sx, 0]);
                const ty = interpolate(converge, [0, 1], [frag.sy, 0]);
                const fragOpacity = interpolate(converge, [0, 0.55, 0.92], [0.95, 0.9, 0], {
                  extrapolateRight: 'clamp',
                });
                return (
                  <div
                    key={idx}
                    style={{
                      position: 'absolute',
                      padding: '12px 20px',
                      borderRadius: 14,
                      background: CAMPAIGN_COLORS.glassSurface,
                      border: `1px solid ${CAMPAIGN_COLORS.glassBorder}`,
                      color: frag.accent,
                      fontSize: 20,
                      fontWeight: 700,
                      opacity: fragOpacity,
                      transform: `translate(${tx}px, ${ty}px) scale(${interpolate(converge, [0, 1], [1.05, 0.65])})`,
                      boxShadow: '0 16px 36px rgba(0,0,0,0.45)',
                    }}
                  >
                    {frag.label}
                  </div>
                );
              })}

              <CinematicContextCapsule
                title="Context Capsule"
                subtitle="Express JWT Auth · Portable & Structured"
                tone="lavender"
                scale={interpolate(capsuleIn, [0, 1], [1.0, 1.48])}
                opacity={capsuleIn}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10, width: '100%' }}>
                  {['Goal: Clean 401 JSON on expired JWT', 'Decision: Catch TokenExpiredError', 'Next: Wire /api/session'].map(
                    (line, i) => (
                      <div
                        key={i}
                        style={{
                          padding: '10px 14px',
                          borderRadius: 12,
                          background: 'rgba(255,255,255,0.04)',
                          border: '1px solid rgba(255,255,255,0.08)',
                          color: 'rgba(226,232,240,0.9)',
                          fontSize: 16,
                          fontFamily: "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace",
                        }}
                      >
                        {line}
                      </div>
                    )
                  )}
                </div>
              </CinematicContextCapsule>
            </div>
          }
        />
      </CinematicStage>
    </SceneFade>
  );
};

const Scene03TwoModes: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const camX = interpolate(frame, [0, SCENE_03_DUR], [8, -8]);
  const camScale = interpolate(frame, [0, SCENE_03_DUR], [0.99, 1.03]);

  const split = spring({ frame: Math.max(0, frame - 24), fps, config: CAMPAIGN_SPRINGS.popupElastic });
  const cardOffset = interpolate(split, [0, 1], [0, 315]);

  return (
    <SceneFade duration={SCENE_03_DUR}>
      <CinematicStage cameraX={camX} cameraY={0} cameraScale={1} driftForeground={false}>
        <div
          style={{
            width: '100%',
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 54,
            padding: '0 96px',
            boxSizing: 'border-box',
          }}
        >
          <CinematicHeadline
            lines={[
              { text: 'Two ways to carry' },
              { text: 'context forward.', accent: 'teal' },
            ]}
            fontSize={76}
            align="center"
            startFrame={4}
            staggerFrames={8}
            maxWidth={1100}
          />

          <div
            style={{
              position: 'relative',
              width: 1260,
              height: 340,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {/* Chat Handoff Card */}
            <div
              style={{
                position: 'absolute',
                width: 560,
                padding: 34,
                borderRadius: 26,
                background: CAMPAIGN_COLORS.glassSurface,
                border: '1px solid rgba(196, 181, 253, 0.36)',
                boxShadow: '0 28px 70px rgba(0,0,0,0.55), inset 0 1px 0 rgba(255,255,255,0.16)',
                transform: `translateX(${-cardOffset}px) perspective(1000px) rotateY(4deg) scale(${interpolate(
                  split,
                  [0, 1],
                  [0.88, 1]
                )})`,
                opacity: split,
              }}
            >
              <div style={{ fontSize: 15, fontWeight: 800, letterSpacing: '0.08em', color: CAMPAIGN_COLORS.accentLavenderSoft }}>
                CONVERSATION MODE
              </div>
              <div style={{ marginTop: 10, fontSize: 40, fontWeight: 800, color: '#f8fafc', letterSpacing: '-0.02em' }}>
                Chat Handoff
              </div>
              <div style={{ marginTop: 12, fontSize: 22, lineHeight: 1.45, color: 'rgba(226,232,240,0.84)' }}>
                Modular summary of goals, failed attempts, decisions, code snippets, and next steps.
              </div>
            </div>

            {/* Code Handoff Card */}
            <div
              style={{
                position: 'absolute',
                width: 560,
                padding: 34,
                borderRadius: 26,
                background: CAMPAIGN_COLORS.glassSurface,
                border: '1px solid rgba(94, 234, 212, 0.38)',
                boxShadow: '0 28px 70px rgba(0,0,0,0.55), inset 0 1px 0 rgba(255,255,255,0.16)',
                transform: `translateX(${cardOffset}px) perspective(1000px) rotateY(-4deg) scale(${interpolate(
                  split,
                  [0, 1],
                  [0.88, 1]
                )})`,
                opacity: split,
              }}
            >
              <div style={{ fontSize: 15, fontWeight: 800, letterSpacing: '0.08em', color: CAMPAIGN_COLORS.accentTealSoft }}>
                PROJECT MODE
              </div>
              <div style={{ marginTop: 10, fontSize: 40, fontWeight: 800, color: '#f8fafc', letterSpacing: '-0.02em' }}>
                Code Handoff
              </div>
              <div style={{ marginTop: 12, fontSize: 22, lineHeight: 1.45, color: 'rgba(226,232,240,0.84)' }}>
                File versions, progress checkpoints, local project ZIP parsing, and provider-aware budgets.
              </div>
            </div>
          </div>
        </div>
      </CinematicStage>
    </SceneFade>
  );
};

export const ChatHandoffSequence: React.FC = () => {
  return (
    <>
      <Sequence from={0} durationInFrames={360}>
        <ChatScene04Capture />
      </Sequence>
      <Sequence from={360} durationInFrames={360}>
        <ChatScene05Modular />
      </Sequence>
      <Sequence from={720} durationInFrames={360}>
        <ChatScene06Transfer />
      </Sequence>
    </>
  );
};

const ChatScene04Capture: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const camX = interpolate(frame, [0, 360], [-10, 12]);
  const camScale = interpolate(frame, [0, 360], [1.0, 1.04]);
  const popIn = spring({ frame: Math.max(0, frame - 10), fps, config: CAMPAIGN_SPRINGS.popupElastic });

  const cursorMove = spring({ frame: Math.max(0, frame - 35), fps, config: CAMPAIGN_SPRINGS.cursorMove });
  const cx = interpolate(cursorMove, [0, 1], [310, 190]);
  const cy = interpolate(cursorMove, [0, 1], [380, 146]);
  const isClicking = frame >= 86 && frame <= 98;
  const ripple = spring({ frame: Math.max(0, frame - 90), fps, config: CAMPAIGN_SPRINGS.clickElastic });
  const cursorOpacity = interpolate(frame, [25, 42, 190, 215], [0, 1, 1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const busy = frame >= 98 && frame < 168;
  const captured = frame >= 168;

  return (
    <SceneFade duration={360}>
      <CinematicStage cameraX={camX} cameraY={0} cameraScale={1} driftForeground={false}>
        <CinematicSplitLayout
          paddingX={96}
          gap={48}
          left={
            <>
              <CinematicHeadline
                lines={[
                  { text: 'Capture the thread' },
                  { text: 'in one click.', accent: 'lavender' },
                ]}
                fontSize={96}
                startFrame={6}
                staggerFrames={10}
                maxWidth={860}
              />
              <CinematicSupportingText
                text="Extracts goals, failed attempts, decisions, code snippets, and next steps locally as Markdown or XML."
                fontSize={40}
                startFrame={26}
                maxWidth={820}
              />
            </>
          }
          right={
            <div
              style={{
                position: 'relative',
                transform: `scale(${interpolate(popIn, [0, 1], [1.1, 1.62])})`,
                transformOrigin: 'right center',
                opacity: popIn,
              }}
            >
              <CinematicGlassPopup
                activeTab="Handoff"
                specularPos={interpolate(frame, [0, 360], [18, 86])}
              >
                <CinematicChatHandoffPanel
                  busy={busy}
                  captured={captured}
                  excerptText={CHAT_CAPSULE_EXCERPT_ALL}
                />
              </CinematicGlassPopup>
              <CinematicCursor
                x={cx}
                y={cy}
                opacity={cursorOpacity}
                isClicking={isClicking}
                showRipple={frame >= 90 && frame <= 130}
                rippleProgress={ripple}
              />
            </div>
          }
        />
      </CinematicStage>
    </SceneFade>
  );
};

const ChatScene05Modular: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const camX = interpolate(frame, [0, 360], [12, -10]);
  const camScale = interpolate(frame, [0, 360], [1.01, 1.04]);

  const cursorMove = spring({ frame: Math.max(0, frame - 70), fps, config: CAMPAIGN_SPRINGS.cursorMove });
  const cx = interpolate(cursorMove, [0, 1], [180, 114]);
  const cy = interpolate(cursorMove, [0, 1], [340, 227]);
  const isClicking = frame >= 128 && frame <= 140;
  const ripple = spring({ frame: Math.max(0, frame - 132), fps, config: CAMPAIGN_SPRINGS.clickElastic });
  const transcriptSelected = frame < 136;
  const detach = spring({ frame: Math.max(0, frame - 138), fps, config: CAMPAIGN_SPRINGS.cardReveal });

  const cursorOpacity = interpolate(frame, [55, 72, 230, 260], [0, 1, 1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <SceneFade duration={360}>
      <CinematicStage cameraX={camX} cameraY={0} cameraScale={1} driftForeground={false}>
        <CinematicSplitLayout
          paddingX={56}
          gap={44}
          left={
            <div style={{ position: 'relative', transform: 'scale(1.58)', transformOrigin: 'left center' }}>
              <CinematicGlassPopup activeTab="Handoff" specularPos={interpolate(frame, [0, 360], [25, 82])}>
                <CinematicChatHandoffPanel
                  captured
                  transcriptSelected={transcriptSelected}
                  tokensLabel={transcriptSelected ? '~620 tokens' : '~410 tokens'}
                  excerptText={CHAT_CAPSULE_EXCERPT_ALL}
                />
              </CinematicGlassPopup>
              <CinematicCursor
                x={cx}
                y={cy}
                opacity={cursorOpacity}
                isClicking={isClicking}
                showRipple={frame >= 132 && frame <= 170}
                rippleProgress={ripple}
              />
            </div>
          }
          right={
            <div style={{ display: 'flex', flexDirection: 'column', gap: 32, width: 1080 }}>
              <CinematicHeadline
                lines={[
                  { text: 'Keep only what the' },
                  { text: 'next AI needs.', accent: 'lavender' },
                ]}
                fontSize={88}
                startFrame={4}
                staggerFrames={8}
                maxWidth={1060}
              />
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                  gap: 24,
                }}
              >
                {CHAT_CAPSULE_MODULES.map((mod, idx) => {
                  const cardIn = spring({
                    frame: Math.max(0, frame - 18 - idx * 6),
                    fps,
                    config: CAMPAIGN_SPRINGS.cardReveal,
                  });
                  const isTranscript = mod.key === 'includeTranscript';
                  return (
                    <div
                      key={mod.key}
                      style={{
                        position: 'relative',
                        width: 516,
                        height: 162,
                        opacity: cardIn,
                        transform: `translateY(${interpolate(cardIn, [0, 1], [18, 0])}px)`,
                      }}
                    >
                      <CinematicModuleCard
                        label={mod.label}
                        excerpt={mod.excerpt}
                        active={isTranscript ? transcriptSelected : true}
                        detachProgress={isTranscript ? detach : 0}
                        x={0}
                        y={0}
                        large
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          }
        />
      </CinematicStage>
    </SceneFade>
  );
};

const ChatScene06Transfer: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const camX = interpolate(frame, [0, 360], [-8, 10]);

  const cursorMove = spring({ frame: Math.max(0, frame - 24), fps, config: CAMPAIGN_SPRINGS.cursorMove });
  const cx = interpolate(cursorMove, [0, 1], [210, 46]);
  const cy = interpolate(cursorMove, [0, 1], [330, 430]);
  const isClicking = frame >= 68 && frame <= 80;
  const ripple = spring({ frame: Math.max(0, frame - 72), fps, config: CAMPAIGN_SPRINGS.clickElastic });
  const cursorOpacity = interpolate(frame, [16, 30, 100, 120], [0, 1, 1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const travel = spring({ frame: Math.max(0, frame - 95), fps, config: { mass: 1, damping: 18, stiffness: 90 } });
  const focusTarget = spring({ frame: Math.max(0, frame - 205), fps, config: CAMPAIGN_SPRINGS.cameraReveal });
  const insertProgress = spring({ frame: Math.max(0, frame - 165), fps, config: CAMPAIGN_SPRINGS.cardReveal });
  const toastProgress = spring({ frame: Math.max(0, frame - 220), fps, config: CAMPAIGN_SPRINGS.popupElastic });

  const capsuleTravelOpacity = interpolate(travel, [0, 0.12, 0.88, 1], [0, 1, 1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const stepLabel =
    frame < 95
      ? '1. Click → ChatGPT'
      : frame < 205
      ? '2. Capsule pasted locally'
      : '3. Review first — you press Enter.';

  const popupScale = interpolate(focusTarget, [0, 1], [1.4, 1.14]);
  const popupOpacity = interpolate(focusTarget, [0, 1], [1, 0.56]);
  const targetScale = interpolate(focusTarget, [0, 1], [1.04, 1.2]);

  return (
    <SceneFade duration={360}>
      <CinematicStage cameraX={camX} cameraY={0} cameraScale={1} driftForeground={false}>
        <div
          style={{
            width: '100%',
            height: '100%',
            padding: '64px 56px 14px',
            boxSizing: 'border-box',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 28 }}>
            <CinematicHeadline
              lines={[
                { text: 'Inserted into ChatGPT.' },
                { text: 'Never auto-sent.', accent: 'lavender' },
              ]}
              fontSize={86}
              startFrame={4}
              staggerFrames={8}
              maxWidth={1160}
            />
            <div
              style={{
                borderRadius: 999,
                padding: '14px 28px',
                backgroundColor: frame >= 205 ? 'rgba(94, 234, 212, 0.16)' : 'rgba(167, 139, 250, 0.18)',
                border: `1.5px solid ${
                  frame >= 205 ? 'rgba(94, 234, 212, 0.5)' : 'rgba(196, 181, 253, 0.48)'
                }`,
                color: frame >= 205 ? CAMPAIGN_COLORS.accentTealSoft : CAMPAIGN_COLORS.accentLavenderSoft,
                fontSize: 28,
                fontWeight: 800,
                whiteSpace: 'nowrap',
                boxShadow: '0 16px 40px rgba(0,0,0,0.45)',
              }}
            >
              {stepLabel}
            </div>
          </div>

          <div
            style={{
              position: 'relative',
              display: 'flex',
              alignItems: 'flex-end',
              justifyContent: 'space-between',
              gap: 24,
            }}
          >
            <div
              style={{
                position: 'relative',
                transform: `scale(${popupScale})`,
                transformOrigin: 'left bottom',
                opacity: popupOpacity,
              }}
            >
              <CinematicGlassPopup
                activeTab="Handoff"
                specularPos={interpolate(frame, [0, 360], [20, 88])}
                overlay={
                  <CinematicCursor
                    x={cx}
                    y={cy}
                    opacity={cursorOpacity}
                    isClicking={isClicking}
                    showRipple={frame >= 72 && frame <= 110}
                    rippleProgress={ripple}
                  />
                }
              >
                <CinematicChatHandoffPanel
                  captured
                  transcriptSelected={false}
                  tokensLabel="~410 tokens"
                  excerptText={CHAT_CAPSULE_EXCERPT_ALL}
                  highlightProvider={frame >= 72 ? 'ChatGPT' : undefined}
                />
              </CinematicGlassPopup>
            </div>

            {capsuleTravelOpacity > 0.01 && (
              <div
                style={{
                  position: 'absolute',
                  left: interpolate(travel, [0, 1], [360, 820]),
                  top: interpolate(travel, [0, 0.5, 1], [260, 80, 180]),
                  opacity: capsuleTravelOpacity,
                  transform: `scale(${interpolate(travel, [0, 0.5, 1], [0.75, 1.15, 0.72])})`,
                  zIndex: 35,
                  pointerEvents: 'none',
                }}
              >
                <CinematicContextCapsule title="Chat Capsule" subtitle="~410 tokens · Unsent" tone="lavender" />
              </div>
            )}

            <div style={{ transform: `scale(${targetScale})`, transformOrigin: 'right bottom' }}>
              <CinematicTransferTarget
                providerName="ChatGPT"
                insertedText={CHAT_CAPSULE_EXCERPT_ALL}
                insertProgress={insertProgress}
                toastProgress={toastProgress}
                width={820}
              />
            </div>
          </div>
        </div>
      </CinematicStage>
    </SceneFade>
  );
};

export const CodeHandoffSequence: React.FC = () => {
  return (
    <>
      <Sequence from={0} durationInFrames={360}>
        <CodeScene07Capture />
      </Sequence>
      <Sequence from={360} durationInFrames={300}>
        <CodeScene08Checkpoint />
      </Sequence>
      <Sequence from={660} durationInFrames={360}>
        <CodeScene09Zip />
      </Sequence>
      <Sequence from={1020} durationInFrames={360}>
        <CodeScene10Budget />
      </Sequence>
      <Sequence from={1380} durationInFrames={180}>
        <CodeScene11FinalTransfer />
      </Sequence>
    </>
  );
};

const CodeScene07Capture: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const camX = interpolate(frame, [0, 360], [-10, 12]);
  const camScale = interpolate(frame, [0, 360], [1.0, 1.04]);

  const cursorMove = spring({ frame: Math.max(0, frame - 24), fps, config: CAMPAIGN_SPRINGS.cursorMove });
  const cx = interpolate(cursorMove, [0, 1], [300, 126]);
  const cy = interpolate(cursorMove, [0, 1], [390, 160]);
  const isClicking = frame >= 74 && frame <= 86;
  const ripple = spring({ frame: Math.max(0, frame - 78), fps, config: CAMPAIGN_SPRINGS.clickElastic });
  const cursorOpacity = interpolate(frame, [16, 32, 160, 185], [0, 1, 1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const busy = frame >= 86 && frame < 150;
  const captured = frame >= 150;
  const diffIn = spring({ frame: Math.max(0, frame - 165), fps, config: CAMPAIGN_SPRINGS.cardReveal });

  return (
    <SceneFade duration={360}>
      <CinematicStage cameraX={camX} cameraY={0} cameraScale={1} driftForeground={false}>
        <CinematicSplitLayout
          paddingX={88}
          gap={44}
          left={
            <>
              <CinematicHeadline
                lines={[
                  { text: 'Capture code files' },
                  { text: 'and version diffs.', accent: 'teal' },
                ]}
                fontSize={92}
                startFrame={4}
                staggerFrames={8}
                maxWidth={840}
              />
              <CinematicSupportingText
                text="Tracks created and modified files across turns so the next AI sees the latest code."
                fontSize={36}
                startFrame={20}
                maxWidth={780}
              />
              <div
                style={{
                  opacity: diffIn,
                  transform: `translateY(${interpolate(diffIn, [0, 1], [24, 0])}px) scale(1.12)`,
                  transformOrigin: 'left center',
                }}
              >
                <CinematicCodeDiff opacity={1} scale={1} />
              </div>
            </>
          }
          right={
            <div style={{ position: 'relative', transform: 'scale(1.62)', transformOrigin: 'right center' }}>
              <CinematicGlassPopup activeTab="Handoff" specularPos={interpolate(frame, [0, 360], [20, 88])}>
                <CinematicCodeHandoffPanel
                  busy={busy}
                  captured={captured}
                  files={captured ? VERSIONED_FILES_FIXTURE : []}
                  progressLabel={captured ? 'heuristic · low' : 'No progress'}
                  tokenEst={captured ? 508 : 0}
                  budgetTokens={8000}
                />
              </CinematicGlassPopup>
              <CinematicCursor
                x={cx}
                y={cy}
                opacity={cursorOpacity}
                isClicking={isClicking}
                showRipple={frame >= 78 && frame <= 118}
                rippleProgress={ripple}
              />
            </div>
          }
        />
      </CinematicStage>
    </SceneFade>
  );
};

const CodeScene08Checkpoint: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const camX = interpolate(frame, [0, 300], [10, -10]);
  const camScale = interpolate(frame, [0, 300], [1.0, 1.03]);

  const checkpointInserted = frame >= 45;
  const checkpointReplyVisible = frame >= 120;
  const progressIn = spring({ frame: Math.max(0, frame - 145), fps, config: CAMPAIGN_SPRINGS.popupElastic });

  return (
    <SceneFade duration={300}>
      <CinematicStage cameraX={camX} cameraY={0} cameraScale={1} driftForeground={false}>
        <CinematicSplitLayout
          paddingX={72}
          gap={48}
          left={
            <CinematicConversationPanel
              checkpointInserted={checkpointInserted}
              checkpointReplyVisible={checkpointReplyVisible}
              width={740}
            />
          }
          right={
            <div style={{ display: 'flex', flexDirection: 'column', gap: 24, width: 720 }}>
              <CinematicHeadline
                lines={[
                  { text: 'Structured progress' },
                  { text: 'via Checkpoint.', accent: 'teal' },
                ]}
                fontSize={64}
                startFrame={4}
                staggerFrames={8}
                maxWidth={700}
              />
              <CinematicSupportingText
                text="Ask the current AI for a compact status block — parsed into done, in progress, and remaining tasks."
                fontSize={26}
                startFrame={20}
                maxWidth={680}
              />
              <div
                style={{
                  opacity: progressIn,
                  transform: `translateY(${interpolate(progressIn, [0, 1], [28, 0])}px)`,
                }}
              >
                <CinematicProgressState />
              </div>
            </div>
          }
        />
      </CinematicStage>
    </SceneFade>
  );
};

const CodeScene09Zip: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const camX = interpolate(frame, [0, 360], [-10, 10]);
  const camScale = interpolate(frame, [0, 360], [1.0, 1.04]);

  const unpackProgress = spring({ frame: Math.max(0, frame - 26), fps, config: CAMPAIGN_SPRINGS.cardReveal });
  const redactProgress = spring({ frame: Math.max(0, frame - 165), fps, config: CAMPAIGN_SPRINGS.popupElastic });

  return (
    <SceneFade duration={360}>
      <CinematicStage cameraX={camX} cameraY={0} cameraScale={1} driftForeground={false}>
        <CinematicSplitLayout
          paddingX={84}
          gap={44}
          left={
            <>
              <CinematicHeadline
                lines={[
                  { text: 'Drop a project ZIP.' },
                  { text: 'Secrets stay private.', accent: 'teal' },
                ]}
                fontSize={92}
                startFrame={6}
                staggerFrames={10}
                maxWidth={840}
              />
              <CinematicSupportingText
                text="Parsed locally in your browser. Ignores .env, node_modules, and binaries, and scrubs detected keys."
                fontSize={38}
                startFrame={26}
                maxWidth={780}
              />
            </>
          }
          right={
            <div style={{ transform: 'scale(1.22)', transformOrigin: 'right center' }}>
              <CinematicZipUnpacking
                unpackProgress={unpackProgress}
                redactProgress={redactProgress}
              />
            </div>
          }
        />
      </CinematicStage>
    </SceneFade>
  );
};

const CodeScene10Budget: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const camX = interpolate(frame, [0, 360], [8, -8]);
  const camScale = interpolate(frame, [0, 360], [0.99, 1.03]);

  const switchProgress = spring({ frame: Math.max(0, frame - 135), fps, config: CAMPAIGN_SPRINGS.popupElastic });
  const activeMode = frame >= 135 ? 'lean' : 'full';
  const displayedTokens = Math.round(
    interpolate(
      switchProgress,
      [0, 1],
      [BUDGET_COMPARISON_FIXTURE.fullTokens, BUDGET_COMPARISON_FIXTURE.leanTokens]
    )
  );

  return (
    <SceneFade duration={360}>
      <CinematicStage cameraX={camX} cameraY={0} cameraScale={1} driftForeground={false}>
        <div
          style={{
            width: '100%',
            height: '100%',
            padding: '72px 84px',
            boxSizing: 'border-box',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 88,
          }}
        >
          <div
            style={{
              width: '100%',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-end',
            }}
          >
            <CinematicHeadline
              lines={[
                { text: 'Fit any model’s' },
                { text: 'context budget.', accent: 'teal' },
              ]}
              fontSize={94}
              startFrame={4}
              staggerFrames={8}
              maxWidth={960}
            />

            <div
              style={{
                padding: '22px 34px',
                borderRadius: 22,
                background: CAMPAIGN_COLORS.glassSurface,
                border: `1px solid ${
                  activeMode === 'lean' ? 'rgba(94, 234, 212, 0.45)' : CAMPAIGN_COLORS.glassBorder
                }`,
                textAlign: 'right',
              }}
            >
              <div style={{ fontSize: 20, fontWeight: 700, color: 'rgba(203, 213, 225, 0.78)', letterSpacing: '0.06em' }}>
                ESTIMATED CAPSULE SIZE
              </div>
              <div
                style={{
                  fontSize: 66,
                  fontWeight: 800,
                  color: activeMode === 'lean' ? CAMPAIGN_COLORS.accentTealSoft : '#f8fafc',
                  fontFamily: "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace",
                }}
              >
                ~{displayedTokens.toLocaleString()} tok
              </div>
            </div>
          </div>

          <div style={{ transform: 'scale(1.68)', transformOrigin: 'center center' }}>
            <CinematicBudgetComparison activeMode={activeMode} />
          </div>
        </div>
      </CinematicStage>
    </SceneFade>
  );
};

const CodeScene11FinalTransfer: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const camX = interpolate(frame, [0, 180], [-8, 8]);
  const camScale = interpolate(frame, [0, 180], [1.0, 1.03]);

  const insertProgress = spring({ frame: Math.max(0, frame - 24), fps, config: CAMPAIGN_SPRINGS.cardReveal });
  const toastProgress = spring({ frame: Math.max(0, frame - 68), fps, config: CAMPAIGN_SPRINGS.popupElastic });

  return (
    <SceneFade duration={180}>
      <CinematicStage cameraX={camX} cameraY={0} cameraScale={1} driftForeground={false}>
        <CinematicSplitLayout
          paddingX={72}
          gap={40}
          left={
            <div style={{ display: 'flex', flexDirection: 'column', gap: 28, width: 640 }}>
              <CinematicHeadline
                lines={[
                  { text: 'Code, progress,' },
                  { text: 'and tree —' },
                  { text: 'ready to continue.', accent: 'teal' },
                ]}
                fontSize={74}
                startFrame={4}
                staggerFrames={6}
                maxWidth={640}
              />
              <CinematicSupportingText
                text="Everything wrapped safely inside <handoff_data> so the next AI picks up right where you left off."
                fontSize={30}
                startFrame={16}
                maxWidth={620}
              />
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
                {['Progress State', 'File Tree', 'Redacted Diff'].map((tag) => (
                  <span
                    key={tag}
                    style={{
                      borderRadius: 999,
                      padding: '10px 20px',
                      backgroundColor: 'rgba(94, 234, 212, 0.14)',
                      border: '1px solid rgba(94, 234, 212, 0.38)',
                      color: CAMPAIGN_COLORS.accentTealSoft,
                      fontSize: 20,
                      fontWeight: 700,
                    }}
                  >
                    ✓ {tag}
                  </span>
                ))}
              </div>
            </div>
          }
          right={
            <div style={{ position: 'relative', display: 'flex', alignItems: 'flex-end', gap: 22, paddingBottom: 16 }}>
              <div
                style={{
                  position: 'relative',
                  transform: 'scale(0.96)',
                  transformOrigin: 'left bottom',
                  zIndex: 20,
                  filter: 'drop-shadow(0 24px 48px rgba(0,0,0,0.65))',
                }}
              >
                <CinematicGlassPopup activeTab="Handoff" specularPos={interpolate(frame, [0, 180], [30, 82])}>
                  <CinematicCodeHandoffPanel
                    captured
                    zipStatus="Parsed 4 files (1 secrets redacted, skipped 3)"
                    progressLabel="checkpoint-reply · high"
                    progressGoal="Return 401 JSON on expired JWTs and wire /api/session"
                    density="lean"
                    tokenEst={5680}
                    budgetTokens={8000}
                    redactedCount={1}
                    files={VERSIONED_FILES_FIXTURE}
                    highlightOpenTarget
                  />
                </CinematicGlassPopup>
              </div>

              <div style={{ transform: 'scale(1.08)', transformOrigin: 'right bottom' }}>
                <CinematicTransferTarget
                  providerName="ChatGPT"
                  insertedText={FINAL_CODE_CAPSULE_EXCERPT}
                  insertProgress={insertProgress}
                  toastProgress={toastProgress}
                  width={760}
                />
              </div>
            </div>
          }
        />
      </CinematicStage>
    </SceneFade>
  );
};

export const ContextHandoffShowcase: React.FC<{ enableAudio?: boolean }> = ({ enableAudio = true }) => {
  return (
    <AbsoluteFill style={{ backgroundColor: CAMPAIGN_COLORS.envBase }}>
      <Sequence from={SCENE_01_START} durationInFrames={SCENE_01_DUR}>
        <Scene01Interruption />
      </Sequence>
      <Sequence from={SCENE_02_START} durationInFrames={SCENE_02_DUR}>
        <Scene02MeetHandoff />
      </Sequence>
      <Sequence from={SCENE_03_START} durationInFrames={SCENE_03_DUR}>
        <Scene03TwoModes />
      </Sequence>
      <Sequence from={CHAT_SEQ_START} durationInFrames={CHAT_SEQ_DUR}>
        <ChatHandoffSequence />
      </Sequence>
      <Sequence from={CODE_SEQ_START} durationInFrames={CODE_SEQ_DUR}>
        <CodeHandoffSequence />
      </Sequence>
      <Sequence from={SCENE_12_START} durationInFrames={SCENE_12_DUR}>
        <CampaignOutro tagline="Switch your AI. Not your progress." textScale={2} />
      </Sequence>
      <CinematicAudioLayer enabled={enableAudio} totalFrames={3600} cues={CONTEXT_HANDOFF_CUES} />
    </AbsoluteFill>
  );
};
