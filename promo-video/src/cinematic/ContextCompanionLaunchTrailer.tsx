import React from 'react';
import { AbsoluteFill, Easing, Img, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { BotanicalEnvironment, ForegroundBotanicalBokeh } from './BotanicalEnvironment';
import { AllAssistantsCard, ClaudeUsageRadarCard } from './CinematicCards';
import { CinematicCursor } from './CinematicCursor';
import { CinematicGlassPopup } from './CinematicGlassPopup';
import { CinematicHeadline } from './campaign/CinematicHeadline';
import { CinematicSplitLayout } from './campaign/CinematicSplitLayout';
import { CinematicSupportingText } from './campaign/CinematicSupportingText';
import { CAMPAIGN_COLORS, CAMPAIGN_SPRINGS, CAMPAIGN_TYPOGRAPHY } from './tokens';
import { CinematicAudioLayer } from './CinematicAudioLayer';
import { LAUNCH_TRAILER_AUDIO_CUES } from './audioCues';
import { CinematicClarityMetrics } from './prompt-improver/CinematicClarityMetrics';
import { CinematicComparisonCards } from './prompt-improver/CinematicComparisonCards';
import { CinematicImproveButton } from './prompt-improver/CinematicImproveButton';
import { CinematicPromptInput } from './prompt-improver/CinematicPromptInput';
import { CinematicRewriteResult } from './prompt-improver/CinematicRewriteResult';
import { CinematicChatHandoffPanel } from './handoff/CinematicChatHandoffPanel';
import { CinematicCodeDiff } from './handoff/CinematicCodeDiff';
import { CinematicCodeHandoffPanel } from './handoff/CinematicCodeHandoffPanel';
import { CinematicContextCapsule, CinematicModuleCard } from './handoff/CinematicContextCapsule';
import { CinematicProgressState } from './handoff/CinematicProgressState';
import { CinematicTransferTarget } from './handoff/CinematicTransferTarget';
import { CinematicZipUnpacking } from './handoff/CinematicZipUnpacking';
import {
  CHAT_CAPSULE_EXCERPT_ALL,
  CHAT_CAPSULE_MODULES,
  FINAL_CODE_CAPSULE_EXCERPT,
  VERSIONED_FILES_FIXTURE,
} from './handoff/fixtures';

const RAW_PROMPT = 'fix my auth middleware it crashes when jwt expires and add unit tests';
const CLEAR_PARAGRAPHS = [
  'Update the Express authentication middleware in `src/middleware.ts` so expired JWTs return a clean `401 Unauthorized` JSON response instead of throwing an unhandled exception.',
  'Keep existing valid-token behavior unchanged, and add Vitest unit tests covering valid, expired, and malformed tokens.',
];

const ASSISTANTS_DEMO = [
  { name: 'ChatGPT', turns: '36/80 turns (3h)', ratio: 0.45 },
  { name: 'Gemini', turns: '22/100 turns (24h)', ratio: 0.22 },
  { name: 'DeepSeek', turns: '30/100 turns (24h)', ratio: 0.3 },
];

const SUPPORTED_ASSISTANTS = [
  'ChatGPT',
  'Claude',
  'Gemini',
  'Perplexity',
  'Grok',
  'DeepSeek',
  'Copilot',
] as const;

// Continuous scene timeline (2700 frames @ 60 fps = 45 seconds)
const S1_START = 0;
const S1_DUR = 240; // 0-4s: Frustration
const S2_START = 240;
const S2_DUR = 240; // 4-8s: Meet Context Companion
const S3_START = 480;
const S3_DUR = 420; // 8-15s: Usage Tracker
const S4_START = 900;
const S4_DUR = 420; // 15-22s: Prompt Improver
const S5_START = 1320;
const S5_DUR = 480; // 22-30s: Chat Handoff
const S6_START = 1800;
const S6_DUR = 480; // 30-38s: Code Handoff
const S7_START = 2280;
const S7_DUR = 240; // 38-42s: Complete Ecosystem
const S8_START = 2520;
const S8_DUR = 180; // 42-45s: Final Launch CTA

// Scene 01 (0-240f): Everyday frustration -> panels separate outward at the end
const Scene01Frustration: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const partOut = spring({ frame: Math.max(0, frame - 202), fps, config: CAMPAIGN_SPRINGS.cameraPush });
  const headerFade = interpolate(frame, [205, 236], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  const problems = [
    {
      tag: 'Vague Prompt',
      title: 'Ambiguous request',
      body: '“fix my auth middleware it crashes when jwt expires and add unit tests”',
      footer: 'Leads to guesswork & generic replies',
      accent: CAMPAIGN_COLORS.accentLavenderSoft,
      border: 'rgba(196, 181, 253, 0.34)',
      delay: 24,
      exitX: -480,
      exitY: -120,
      rot: -3,
    },
    {
      tag: 'Usage Cap',
      title: 'Mid-task interruption',
      body: 'Claude · Express JWT Auth: illustrative session limit reached mid-debug.',
      footer: 'Progress pauses before the fix is done',
      accent: '#fde68a',
      border: 'rgba(251, 191, 36, 0.38)',
      delay: 42,
      exitX: 0,
      exitY: -360,
      rot: 0,
    },
    {
      tag: 'New Chat',
      title: 'Rebuilding context',
      body: 'ChatGPT · New chat: empty composer with no decisions, files, or next steps.',
      footer: 'Re-explaining everything from scratch',
      accent: '#fda4af',
      border: 'rgba(251, 113, 133, 0.34)',
      delay: 60,
      exitX: 480,
      exitY: -120,
      rot: 3,
    },
  ];

  return (
    <AbsoluteFill
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 54,
        padding: '0 84px',
        boxSizing: 'border-box',
      }}
    >
      <div style={{ opacity: headerFade }}>
        <CinematicHeadline
          lines={[
            { text: "Working with AI shouldn't" },
            { text: 'feel like this.', accent: 'lavender' },
          ]}
          fontSize={80}
          align="center"
          startFrame={4}
          staggerFrames={10}
          maxWidth={1120}
        />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 28, width: '100%', maxWidth: 1580 }}>
        {problems.map((p) => {
          const enter = spring({ frame: Math.max(0, frame - p.delay), fps, config: CAMPAIGN_SPRINGS.popupElastic });
          const tx = interpolate(partOut, [0, 1], [0, p.exitX]);
          const ty = interpolate(enter, [0, 1], [60, 0]) + interpolate(partOut, [0, 1], [0, p.exitY]);
          const op = interpolate(enter, [0, 0.3], [0, 1], { extrapolateRight: 'clamp' }) * (1 - partOut);

          return (
            <div
              key={p.tag}
              style={{
                borderRadius: 24,
                padding: 1.5,
                background: `linear-gradient(135deg, ${p.border}, rgba(255,255,255,0.08))`,
                opacity: op,
                transform: `translate(${tx}px, ${ty}px) scale(${interpolate(enter, [0, 1], [0.9, 1])}) perspective(900px) rotateY(${p.rot}deg)`,
                boxShadow: '0 28px 72px rgba(0,0,0,0.55)',
              }}
            >
              <div
                style={{
                  borderRadius: 22.5,
                  padding: 30,
                  height: 335,
                  background: CAMPAIGN_COLORS.glassSurface,
                  backdropFilter: 'blur(20px)',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <span style={{ fontSize: 16, fontWeight: 800, letterSpacing: '0.07em', textTransform: 'uppercase', color: p.accent }}>
                    {p.tag}
                  </span>
                  <div style={{ fontSize: 31, fontWeight: 800, color: '#f8fafc', letterSpacing: '-0.02em' }}>
                    {p.title}
                  </div>
                  <div style={{ fontSize: 23.5, lineHeight: 1.42, color: 'rgba(226, 232, 240, 0.88)' }}>
                    {p.body}
                  </div>
                </div>
                <div style={{ fontSize: 17.5, fontWeight: 600, color: 'rgba(203, 213, 225, 0.78)' }}>
                  {p.footer}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

// Scene 02 (240-480f): Logo reveal -> Extension popup emerges
const Scene02MeetProduct: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const logoIn = spring({ frame: Math.max(0, frame - 12), fps, config: CAMPAIGN_SPRINGS.popupElastic });
  const logoShiftLeft = spring({ frame: Math.max(0, frame - 102), fps, config: CAMPAIGN_SPRINGS.cameraReveal });
  const popupIn = spring({ frame: Math.max(0, frame - 110), fps, config: CAMPAIGN_SPRINGS.popupElastic });
  const exitRight = interpolate(frame, [224, 240], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  const logoX = interpolate(logoShiftLeft, [0, 1], [0, -275]);

  return (
    <AbsoluteFill style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 84px', boxSizing: 'border-box' }}>
      {/* Centered -> Left Logo + Title */}
      <div
        style={{
          position: 'absolute',
          display: 'flex',
          flexDirection: 'column',
          alignItems: logoShiftLeft > 0.3 ? 'flex-start' : 'center',
          textAlign: logoShiftLeft > 0.3 ? 'left' : 'center',
          gap: 24,
          transform: `translateX(${logoX}px) scale(${interpolate(logoIn, [0, 1], [0.82, 1])})`,
          opacity: logoIn * exitRight,
        }}
      >
        <div
          style={{
            width: 112,
            height: 112,
            borderRadius: 28,
            padding: 2,
            background: CAMPAIGN_COLORS.iridescentBorder,
            boxShadow: '0 24px 64px rgba(0,0,0,0.6), 0 0 48px rgba(94, 234, 212, 0.18)',
          }}
        >
          <div
            style={{
              width: '100%',
              height: '100%',
              borderRadius: 26,
              background: CAMPAIGN_COLORS.glassSurface,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Img src={staticFile('apple-icon.png')} style={{ width: 72, height: 72, borderRadius: 16, objectFit: 'contain' }} />
          </div>
        </div>

        <CinematicHeadline
          lines={[
            { text: 'Meet' },
            { text: 'Context Companion.', accent: 'teal' },
          ]}
          fontSize={86}
          align={logoShiftLeft > 0.3 ? 'left' : 'center'}
          startFrame={18}
          staggerFrames={8}
          maxWidth={780}
        />

        <CinematicSupportingText
          text="A smarter way to work with AI."
          fontSize={36}
          align={logoShiftLeft > 0.3 ? 'left' : 'center'}
          startFrame={36}
          maxWidth={680}
        />
      </div>

      {/* Dimensional Glass Popup emerging on right */}
      <div
        style={{
          position: 'absolute',
          right: 150,
          opacity: popupIn * exitRight,
          transform: `translateY(${interpolate(popupIn, [0, 1], [90, 0])}px)`,
        }}
      >
        <CinematicGlassPopup
          activeTab="Improve"
          scale={interpolate(popupIn, [0, 1], [0.92, 1.52])}
          tiltX={interpolate(popupIn, [0, 1], [10, 2])}
          tiltY={interpolate(popupIn, [0, 1], [-10, -3])}
          specularPos={interpolate(frame, [110, 240], [18, 72])}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <CinematicPromptInput
              fullText={RAW_PROMPT}
              typedChars={RAW_PROMPT.length}
              showCaret={false}
              caretBlinkFrame={frame}
            />
            <CinematicImproveButton />
          </div>
        </CinematicGlassPopup>
      </div>
    </AbsoluteFill>
  );
};

// Scene 03 (480-900f): Usage Tracker — Know your limits before you hit them
const Scene03UsageTracker: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const clickFrame = 80;
  const cursorMove = spring({ frame: Math.max(0, frame - 32), fps, config: CAMPAIGN_SPRINGS.cursorMove });
  const cx = interpolate(cursorMove, [0, 1], [270, 140]);
  const cy = interpolate(cursorMove, [0, 1], [210, 73]);
  const isClicking = frame >= clickFrame && frame < clickFrame + 10;
  const clickElastic = spring({ frame: Math.max(0, frame - clickFrame), fps, config: CAMPAIGN_SPRINGS.clickElastic });
  const cursorOpacity = interpolate(frame, [20, 34, 118, 138], [0, 1, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  const usageActive = frame >= clickFrame + 4;
  const usageReveal = spring({ frame: Math.max(0, frame - 90), fps, config: CAMPAIGN_SPRINGS.cardReveal });
  const camPush = spring({ frame: Math.max(0, frame - 115), fps, config: CAMPAIGN_SPRINGS.cameraPush });
  const camPullBack = spring({ frame: Math.max(0, frame - 275), fps, config: CAMPAIGN_SPRINGS.cameraReveal });

  const sessionFill = interpolate(frame, [96, 175], [0, 0.78], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.cubic),
  });
  const weeklyFill = interpolate(frame, [108, 190], [0, 0.42], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.cubic),
  });

  const popupScale = 1.5 + camPush * 0.1 - camPullBack * 0.1;
  const exit = interpolate(frame, [404, 420], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  return (
    <AbsoluteFill style={{ opacity: exit }}>
      <CinematicSplitLayout
        paddingX={120}
        gap={40}
        left={
          <>
            <CinematicHeadline
              lines={[
                { text: 'Know your limits.' },
                { text: 'Before you hit them.', accent: 'teal' },
              ]}
              fontSize={86}
              startFrame={6}
              staggerFrames={14}
              maxWidth={820}
            />
            <CinematicSupportingText
              text="Estimated local usage, reset countdowns, and all-assistant activity in one glance."
              fontSize={34}
              startFrame={34}
              maxWidth={740}
            />
          </>
        }
        right={
          <div style={{ marginRight: 0 }}>
            <CinematicGlassPopup
              activeTab={usageActive ? 'Usage' : 'Improve'}
              glowTab={frame >= clickFrame - 10 && frame < clickFrame + 24 ? 'Usage' : undefined}
              squashTab={isClicking ? 'Usage' : undefined}
              tabSquashX={isClicking ? 1.07 : 1}
              tabSquashY={isClicking ? 0.89 : 1}
              scale={popupScale}
              tiltX={2 - camPush * 1 + camPullBack * 1.5}
              tiltY={-3 + camPush * 2 - camPullBack * 2}
              specularPos={interpolate(frame, [0, 420], [20, 88])}
              overlay={
                <CinematicCursor
                  x={cx}
                  y={cy}
                  opacity={cursorOpacity}
                  isClicking={isClicking}
                  showRipple={frame >= clickFrame && frame < clickFrame + 36}
                  rippleProgress={clickElastic}
                />
              }
            >
              {usageActive && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <ClaudeUsageRadarCard
                    reveal={usageReveal}
                    heroFocus={camPush * (1 - camPullBack)}
                    sessionRatio={sessionFill}
                    weeklyRatio={weeklyFill}
                  />
                  <AllAssistantsCard
                    reveal={spring({ frame: Math.max(0, frame - 115), fps, config: CAMPAIGN_SPRINGS.cardReveal })}
                    rows={ASSISTANTS_DEMO}
                  />
                </div>
              )}
            </CinematicGlassPopup>
          </div>
        }
      />
    </AbsoluteFill>
  );
};

// Scene 04 (900-1320f): Prompt Improver — Less guessing. Better prompts.
const Scene04PromptImprover: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const clickFrame = 88;
  const cursorMove = spring({ frame: Math.max(0, frame - 32), fps, config: CAMPAIGN_SPRINGS.cursorMove });
  const cx = interpolate(cursorMove, [0, 1], [110, 276]);
  const cy = interpolate(cursorMove, [0, 1], [340, 206]);
  const isClicking = frame >= clickFrame && frame < clickFrame + 10;
  const clickElastic = spring({ frame: Math.max(0, frame - clickFrame), fps, config: CAMPAIGN_SPRINGS.clickElastic });
  const cursorOpacity = interpolate(frame, [20, 34, 128, 148], [0, 1, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  const transformed = frame >= 120;
  const resultIn = spring({ frame: Math.max(0, frame - 122), fps, config: CAMPAIGN_SPRINGS.cardReveal });
  const compareIn = spring({ frame: Math.max(0, frame - 220), fps, config: CAMPAIGN_SPRINGS.popupElastic });
  const exit = interpolate(frame, [404, 420], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  return (
    <AbsoluteFill style={{ opacity: exit }}>
      <CinematicSplitLayout
        paddingX={115}
        gap={40}
        left={
          <>
            <CinematicHeadline
              lines={[
                { text: 'Less guessing.' },
                { text: 'Better prompts.', accent: 'lavender' },
              ]}
              fontSize={86}
              startFrame={6}
              staggerFrames={10}
              maxWidth={800}
            />
            <CinematicSupportingText
              text="Turn rough requests into clear, structured prompts with Before / After review."
              fontSize={34}
              startFrame={26}
              maxWidth={740}
            />
            {transformed && (
              <div
                style={{
                  width: 640,
                  borderRadius: 20,
                  padding: 18,
                  background: CAMPAIGN_COLORS.glassSurface,
                  border: `1px solid ${CAMPAIGN_COLORS.glassBorder}`,
                  opacity: resultIn,
                  transform: `translateY(${interpolate(resultIn, [0, 1], [20, 0])}px) scale(1.16)`,
                  transformOrigin: 'left center',
                }}
              >
                <CinematicComparisonCards
                  beforeText={RAW_PROMPT}
                  afterText={CLEAR_PARAGRAPHS[0]}
                  separation={compareIn}
                  insertHighlight={spring({ frame: Math.max(0, frame - 310), fps, config: CAMPAIGN_SPRINGS.cardReveal })}
                />
              </div>
            )}
          </>
        }
        right={
          <div style={{ marginRight: 0 }}>
            <CinematicGlassPopup
              activeTab="Improve"
              scale={1.5}
              tiltX={2}
              tiltY={-2.5}
              specularPos={interpolate(frame, [0, 420], [18, 86])}
              overlay={
                <CinematicCursor
                  x={cx}
                  y={cy}
                  opacity={cursorOpacity}
                  isClicking={isClicking}
                  showRipple={frame >= clickFrame && frame < clickFrame + 36}
                  rippleProgress={clickElastic}
                />
              }
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <CinematicPromptInput
                  fullText={RAW_PROMPT}
                  typedChars={RAW_PROMPT.length}
                  showCaret={false}
                  caretBlinkFrame={frame}
                />
                <CinematicImproveButton
                  squashX={isClicking ? 1.05 : 1}
                  squashY={isClicking ? 0.91 : 1}
                  glow={frame >= clickFrame - 6 && frame < clickFrame + 24}
                />
                {transformed && (
                  <div style={{ opacity: resultIn }}>
                    <CinematicRewriteResult
                      modeLabel="⚡ Local Rewrite · Markdown"
                      view="improved"
                      paragraphs={CLEAR_PARAGRAPHS}
                    >
                      <CinematicClarityMetrics
                        beforeScore={42}
                        afterScore={91}
                        beforeTokens={18}
                        afterTokens={74}
                        bullets={['Applied clear rewrite structure', 'Added explicit HTTP 401 & Vitest scope']}
                        reveal={resultIn}
                      />
                    </CinematicRewriteResult>
                  </div>
                )}
              </div>
            </CinematicGlassPopup>
          </div>
        }
      />
    </AbsoluteFill>
  );
};

// Scene 05 (1320-1800f): Chat Handoff — New chat. Same progress.
const Scene05ChatHandoff: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const clickFrame = 85;
  const cursorMove = spring({ frame: Math.max(0, frame - 24), fps, config: CAMPAIGN_SPRINGS.cursorMove });
  const cx = interpolate(cursorMove, [0, 1], [300, 190]);
  const cy = interpolate(cursorMove, [0, 1], [340, 146]);
  const isClicking = frame >= clickFrame && frame < clickFrame + 10;
  const clickElastic = spring({ frame: Math.max(0, frame - clickFrame), fps, config: CAMPAIGN_SPRINGS.clickElastic });
  const cursorOpacity = interpolate(frame, [16, 32, 130, 155], [0, 1, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  const busy = frame >= 95 && frame < 145;
  const captured = frame >= 145;
  const modulesIn = spring({ frame: Math.max(0, frame - 155), fps, config: CAMPAIGN_SPRINGS.cardReveal });
  const travel = spring({ frame: Math.max(0, frame - 265), fps, config: CAMPAIGN_SPRINGS.popupElastic });
  const insertProgress = spring({ frame: Math.max(0, frame - 320), fps, config: CAMPAIGN_SPRINGS.cardReveal });
  const toastProgress = spring({ frame: Math.max(0, frame - 365), fps, config: CAMPAIGN_SPRINGS.popupElastic });

  const capsuleTravelOpacity = interpolate(travel, [0, 0.2, 0.82, 1], [0, 1, 1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const exit = interpolate(frame, [464, 480], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  return (
    <AbsoluteFill
      style={{
        padding: '54px 84px',
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        opacity: exit,
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <CinematicHeadline
          lines={[
            { text: 'New chat.' },
            { text: 'Same progress.', accent: 'lavender' },
          ]}
          fontSize={82}
          startFrame={4}
          staggerFrames={10}
          maxWidth={920}
        />
        <CinematicSupportingText
          text="Carry forward what matters — inserted, never auto-sent."
          fontSize={34}
          startFrame={24}
          maxWidth={720}
        />
      </div>

      <div style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 48 }}>
        <div style={{ marginLeft: 24 }}>
          <CinematicGlassPopup
            activeTab="Handoff"
            scale={1.08}
            specularPos={interpolate(frame, [0, 480], [20, 88])}
            overlay={
              <CinematicCursor
                x={cx}
                y={cy}
                opacity={cursorOpacity}
                isClicking={isClicking}
                showRipple={frame >= clickFrame && frame < clickFrame + 36}
                rippleProgress={clickElastic}
              />
            }
          >
            <CinematicChatHandoffPanel
              busy={busy}
              captured={captured}
              excerptText={CHAT_CAPSULE_EXCERPT_ALL}
              highlightProvider={frame >= 265 ? 'ChatGPT' : undefined}
            />
          </CinematicGlassPopup>
        </div>

        {/* Highlighted key modules (Goal, Decisions, Next Steps) before transfer */}
        {frame >= 150 && frame < 290 && (
          <div
            style={{
              position: 'absolute',
              left: 520,
              display: 'flex',
              flexDirection: 'column',
              gap: 16,
              opacity: modulesIn * interpolate(frame, [250, 285], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }),
            }}
          >
            {[CHAT_CAPSULE_MODULES[0], CHAT_CAPSULE_MODULES[2], CHAT_CAPSULE_MODULES[4]].map((mod) => (
              <div key={mod.key} style={{ position: 'relative', width: 356, height: 112 }}>
                <CinematicModuleCard label={mod.label} excerpt={mod.excerpt} active x={0} y={0} />
              </div>
            ))}
          </div>
        )}

        {capsuleTravelOpacity > 0.01 && (
          <div
            style={{
              position: 'absolute',
              left: interpolate(travel, [0, 1], [340, 860]),
              top: interpolate(travel, [0, 0.5, 1], [280, 140, 220]),
              opacity: capsuleTravelOpacity,
              transform: `scale(${interpolate(travel, [0, 0.5, 1], [0.55, 0.84, 0.55])})`,
              zIndex: 35,
              pointerEvents: 'none',
            }}
          >
            <CinematicContextCapsule title="Chat Capsule" subtitle="Goal · Decisions · Next Steps" tone="lavender" />
          </div>
        )}

        <div style={{ opacity: spring({ frame: Math.max(0, frame - 210), fps, config: CAMPAIGN_SPRINGS.cardReveal }) }}>
          <CinematicTransferTarget
            providerName="ChatGPT"
            insertedText={CHAT_CAPSULE_EXCERPT_ALL}
            insertProgress={insertProgress}
            toastProgress={toastProgress}
            width={820}
          />
        </div>
      </div>
    </AbsoluteFill>
  );
};

// Scene 06 (1800-2280f): Code Handoff — Your code. Your progress. Ready to move.
const Scene06CodeHandoff: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const clickFrame = 65;
  const cursorMove = spring({ frame: Math.max(0, frame - 18), fps, config: CAMPAIGN_SPRINGS.cursorMove });
  const cx = interpolate(cursorMove, [0, 1], [280, 126]);
  const cy = interpolate(cursorMove, [0, 1], [340, 160]);
  const isClicking = frame >= clickFrame && frame < clickFrame + 10;
  const clickElastic = spring({ frame: Math.max(0, frame - clickFrame), fps, config: CAMPAIGN_SPRINGS.clickElastic });
  const cursorOpacity = interpolate(frame, [12, 26, 105, 125], [0, 1, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  const busy = frame >= 75 && frame < 115;
  const captured = frame >= 115;
  const stageZip = frame >= 205 && frame < 345;
  const stageProgress = frame >= 345;

  const diffIn = spring({ frame: Math.max(0, frame - 118), fps, config: CAMPAIGN_SPRINGS.cardReveal });
  const unpackProgress = spring({ frame: Math.max(0, frame - 210), fps, config: CAMPAIGN_SPRINGS.cardReveal });
  const redactProgress = spring({ frame: Math.max(0, frame - 275), fps, config: CAMPAIGN_SPRINGS.popupElastic });
  const progressIn = spring({ frame: Math.max(0, frame - 350), fps, config: CAMPAIGN_SPRINGS.popupElastic });
  const exit = interpolate(frame, [464, 480], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  return (
    <AbsoluteFill style={{ opacity: exit }}>
      <CinematicSplitLayout
        paddingX={110}
        gap={40}
        left={
          <div style={{ display: 'flex', flexDirection: 'column', gap: 28, width: 840 }}>
            <CinematicHeadline
              lines={[
                { text: 'Your code. Your progress.' },
                { text: 'Ready to move.', accent: 'teal' },
              ]}
              fontSize={82}
              startFrame={4}
              staggerFrames={10}
              maxWidth={840}
            />

            {!stageZip && !stageProgress && captured && (
              <div style={{ opacity: diffIn, transform: `translateY(${interpolate(diffIn, [0, 1], [20, 0])}px)` }}>
                <CinematicCodeDiff />
              </div>
            )}

            {stageZip && (
              <CinematicZipUnpacking unpackProgress={unpackProgress} redactProgress={redactProgress} />
            )}

            {stageProgress && (
              <div style={{ opacity: progressIn, transform: `translateY(${interpolate(progressIn, [0, 1], [20, 0])}px)` }}>
                <CinematicProgressState />
              </div>
            )}
          </div>
        }
        right={
          <div style={{ marginRight: 0 }}>
            <CinematicGlassPopup
              activeTab="Handoff"
              scale={1.5}
              specularPos={interpolate(frame, [0, 480], [20, 88])}
              overlay={
                <CinematicCursor
                  x={cx}
                  y={cy}
                  opacity={cursorOpacity}
                  isClicking={isClicking}
                  showRipple={frame >= clickFrame && frame < clickFrame + 36}
                  rippleProgress={clickElastic}
                />
              }
            >
              <CinematicCodeHandoffPanel
                busy={busy}
                captured={captured}
                zipStatus={frame >= 240 ? 'Parsed 4 files (1 secrets redacted, skipped 3)' : undefined}
                progressLabel={stageProgress ? 'checkpoint-reply · high' : captured ? 'heuristic · low' : 'No progress'}
                progressGoal="Return 401 JSON on expired JWTs and wire /api/session"
                density="lean"
                tokenEst={captured ? 5680 : 0}
                budgetTokens={8000}
                redactedCount={frame >= 275 ? 1 : 0}
                files={captured ? VERSIONED_FILES_FIXTURE : []}
                highlightOpenTarget={frame >= 400}
              />
            </CinematicGlassPopup>
          </div>
        }
      />
    </AbsoluteFill>
  );
};

// Scene 07 (2280-2520f): Complete Ecosystem Hero — One extension. A smarter AI workflow.
const Scene07Ecosystem: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const hubIn = spring({ frame: Math.max(0, frame - 10), fps, config: CAMPAIGN_SPRINGS.popupElastic });
  const converge = spring({ frame: Math.max(0, frame - 208), fps, config: CAMPAIGN_SPRINGS.cameraPush });
  const badgesIn = spring({ frame: Math.max(0, frame - 68), fps, config: CAMPAIGN_SPRINGS.cardReveal });

  const pillars = [
    {
      label: 'Usage Tracker',
      verb: 'Track',
      detail: 'Estimated local limits & reset countdowns across your sessions.',
      accent: CAMPAIGN_COLORS.accentBlue,
      border: 'rgba(147, 197, 253, 0.36)',
      x: -560,
      y: 34,
      rot: 5,
      delay: 22,
    },
    {
      label: 'Prompt Improver',
      verb: 'Improve',
      detail: 'Clear, structured rewrites with Before / After review.',
      accent: CAMPAIGN_COLORS.accentLavenderSoft,
      border: 'rgba(196, 181, 253, 0.36)',
      x: 0,
      y: -185,
      rot: 0,
      delay: 34,
    },
    {
      label: 'Context Handoff',
      verb: 'Continue',
      detail: 'Portable chat & code capsules — inserted, never auto-sent.',
      accent: CAMPAIGN_COLORS.accentTealSoft,
      border: 'rgba(94, 234, 212, 0.38)',
      x: 560,
      y: 34,
      rot: -5,
      delay: 46,
    },
  ];

  return (
    <AbsoluteFill
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '50px 72px',
        boxSizing: 'border-box',
      }}
    >
      <div style={{ opacity: 1 - converge }}>
        <CinematicHeadline
          lines={[
            { text: 'One extension.' },
            { text: 'A smarter AI workflow.', accent: 'teal' },
          ]}
          fontSize={72}
          align="center"
          startFrame={4}
          staggerFrames={8}
          maxWidth={1100}
        />
      </div>

      {/* Spatial 3-pillar hub around central Context Companion logo */}
      <div style={{ position: 'relative', width: 1680, height: 520, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div
          style={{
            width: 124,
            height: 124,
            borderRadius: 30,
            padding: 2,
            background: CAMPAIGN_COLORS.iridescentBorder,
            boxShadow: '0 28px 72px rgba(0,0,0,0.6), 0 0 60px rgba(94, 234, 212, 0.2)',
            transform: `translateY(54px) scale(${interpolate(hubIn, [0, 1], [0.8, 1])})`,
            opacity: hubIn * (1 - converge),
            zIndex: 10,
          }}
        >
          <div
            style={{
              width: '100%',
              height: '100%',
              borderRadius: 28,
              background: CAMPAIGN_COLORS.glassSurface,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Img src={staticFile('apple-icon.png')} style={{ width: 80, height: 80, borderRadius: 18, objectFit: 'contain' }} />
          </div>
        </div>

        {pillars.map((p) => {
          const enter = spring({ frame: Math.max(0, frame - p.delay), fps, config: CAMPAIGN_SPRINGS.popupElastic });
          const tx = interpolate(enter, [0, 1], [0, p.x]) * (1 - converge);
          const ty = interpolate(enter, [0, 1], [40, p.y]) * (1 - converge);

          return (
            <div
              key={p.label}
              style={{
                position: 'absolute',
                width: 510,
                borderRadius: 26,
                padding: 1.5,
                background: `linear-gradient(135deg, ${p.border}, rgba(255,255,255,0.08))`,
                transform: `translate(${tx}px, ${ty}px) scale(${interpolate(enter, [0, 1], [0.85, 1])}) perspective(1000px) rotateY(${p.rot}deg)`,
                opacity: enter * (1 - converge),
                boxShadow: '0 28px 68px rgba(0,0,0,0.55)',
              }}
            >
              <div
                style={{
                  borderRadius: 24.5,
                  padding: 30,
                  background: CAMPAIGN_COLORS.glassSurface,
                  backdropFilter: 'blur(20px)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 18, fontWeight: 800, letterSpacing: '0.07em', textTransform: 'uppercase', color: p.accent }}>
                    {p.label}
                  </span>
                  <span style={{ fontSize: 18, fontWeight: 700, color: '#ffffff', opacity: 0.75 }}>{p.verb}</span>
                </div>
                <div style={{ fontSize: 36, fontWeight: 800, color: '#f8fafc' }}>{p.verb}.</div>
                <div style={{ fontSize: 21.5, lineHeight: 1.4, color: 'rgba(226, 232, 240, 0.88)' }}>{p.detail}</div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Supported assistants general treatment */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 10,
          opacity: badgesIn * (1 - converge),
          transform: `translateY(${interpolate(badgesIn, [0, 1], [16, 0])}px)`,
        }}
      >
        <div style={{ fontSize: 15, fontWeight: 600, color: 'rgba(203, 213, 225, 0.72)' }}>
          Works across leading AI web chats
        </div>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', justifyContent: 'center' }}>
          {SUPPORTED_ASSISTANTS.map((name) => (
            <span
              key={name}
              style={{
                borderRadius: 999,
                padding: '7px 16px',
                background: CAMPAIGN_COLORS.glassSurface,
                border: `1px solid ${CAMPAIGN_COLORS.glassBorder}`,
                color: '#f8fafc',
                fontSize: 16,
                fontWeight: 600,
              }}
            >
              {name}
            </span>
          ))}
        </div>
      </div>
    </AbsoluteFill>
  );
};

// Scene 08 (2520-2700f): Final Launch CTA — Go beyond the limits.
const Scene08LaunchCTA: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const enter = spring({ frame: Math.max(0, frame - 6), fps, config: CAMPAIGN_SPRINGS.popupElastic });
  const brandIn = spring({ frame: Math.max(0, frame - 24), fps, config: CAMPAIGN_SPRINGS.cardReveal });
  const ctaIn = spring({ frame: Math.max(0, frame - 42), fps, config: CAMPAIGN_SPRINGS.cardReveal });

  return (
    <AbsoluteFill
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 36,
        textAlign: 'center',
        padding: 48,
      }}
    >
      <div
        style={{
          fontSize: 136,
          fontWeight: 800,
          lineHeight: 1.04,
          letterSpacing: '-0.035em',
          color: '#ffffff',
          opacity: enter,
          transform: `translateY(${interpolate(enter, [0, 1], [24, 0])}px) scale(${interpolate(enter, [0, 1], [0.95, 1])})`,
        }}
      >
        Go beyond the limits.
      </div>

      <div
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 24,
          padding: '24px 38px',
          borderRadius: 30,
          background: CAMPAIGN_COLORS.glassSurface,
          border: `1px solid ${CAMPAIGN_COLORS.glassBorder}`,
          boxShadow: '0 24px 60px rgba(0,0,0,0.55), inset 0 1px 0 rgba(255,255,255,0.18)',
          opacity: brandIn,
          transform: `translateY(${interpolate(brandIn, [0, 1], [16, 0])}px)`,
        }}
      >
        <Img src={staticFile('apple-icon.png')} style={{ width: 78, height: 78, borderRadius: 18, objectFit: 'contain' }} />
        <div style={{ textAlign: 'left', display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <span style={{ fontSize: 50, fontWeight: 700, color: '#ffffff' }}>Context Companion</span>
            <span
              style={{
                borderRadius: 999,
                backgroundColor: CAMPAIGN_COLORS.freePillBg,
                border: `1px solid ${CAMPAIGN_COLORS.freePillBorder}`,
                color: CAMPAIGN_COLORS.accentTealSoft,
                fontSize: 24,
                fontWeight: 700,
                padding: '5px 16px',
              }}
            >
              v1.3.0
            </span>
          </div>
          <span style={{ fontSize: 32, color: CAMPAIGN_COLORS.accentBlue, fontWeight: 600 }}>
            Free &amp; Open Source
          </span>
        </div>
      </div>

      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 20,
          opacity: ctaIn,
          transform: `translateY(${interpolate(ctaIn, [0, 1], [14, 0])}px)`,
        }}
      >
        <div
          style={{
            borderRadius: 999,
            padding: '22px 52px',
            backgroundColor: '#ffffff',
            color: '#05080e',
            fontSize: 42,
            fontWeight: 800,
            letterSpacing: '-0.015em',
            boxShadow: '0 16px 40px rgba(94, 234, 212, 0.25)',
          }}
        >
          Install Context Companion
        </div>
        <div style={{ fontSize: 30, fontWeight: 500, color: 'rgba(203, 213, 225, 0.84)' }}>
          ai-context-companion.vercel.app · github.com/vib3withsimran/AI-Context-Companion
        </div>
      </div>
    </AbsoluteFill>
  );
};

export const ContextCompanionLaunchTrailer: React.FC<{ enableAudio?: boolean }> = ({
  enableAudio = true,
}) => {
  const frame = useCurrentFrame();

  // Single continuous camera drift across the 45-second timeline (no resets)
  const cameraX = Math.sin(frame / 190) * 18;
  const cameraY = Math.cos(frame / 230) * 12;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: CAMPAIGN_COLORS.envBase,
        fontFamily: CAMPAIGN_TYPOGRAPHY.sans,
        overflow: 'hidden',
      }}
    >
      <BotanicalEnvironment cameraX={cameraX} cameraY={cameraY} />

      <Sequence from={S1_START} durationInFrames={S1_DUR}>
        <Scene01Frustration />
      </Sequence>
      <Sequence from={S2_START} durationInFrames={S2_DUR}>
        <Scene02MeetProduct />
      </Sequence>
      <Sequence from={S3_START} durationInFrames={S3_DUR}>
        <Scene03UsageTracker />
      </Sequence>
      <Sequence from={S4_START} durationInFrames={S4_DUR}>
        <Scene04PromptImprover />
      </Sequence>
      <Sequence from={S5_START} durationInFrames={S5_DUR}>
        <Scene05ChatHandoff />
      </Sequence>
      <Sequence from={S6_START} durationInFrames={S6_DUR}>
        <Scene06CodeHandoff />
      </Sequence>
      <Sequence from={S7_START} durationInFrames={S7_DUR}>
        <Scene07Ecosystem />
      </Sequence>
      <Sequence from={S8_START} durationInFrames={S8_DUR}>
        <Scene08LaunchCTA />
      </Sequence>

      <ForegroundBotanicalBokeh cameraX={cameraX} cameraY={cameraY} />
      <CinematicAudioLayer enabled={enableAudio} totalFrames={2700} cues={LAUNCH_TRAILER_AUDIO_CUES} />
    </AbsoluteFill>
  );
};
