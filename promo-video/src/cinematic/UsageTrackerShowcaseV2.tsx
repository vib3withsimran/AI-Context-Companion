import React from 'react';
import { AbsoluteFill, Easing, Sequence, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { BotanicalEnvironment, ForegroundBotanicalBokeh } from './BotanicalEnvironment';
import { CampaignOutro } from './CampaignOutro';
import { CinematicAudioLayer } from './CinematicAudioLayer';
import { AllAssistantsCard, ClaudeUsageRadarCard } from './CinematicCards';
import { CinematicCursor } from './CinematicCursor';
import { CinematicGlassPopup } from './CinematicGlassPopup';
import { USAGE_TRACKER_V2_CUES } from './audioCues';
import { CinematicHeadline } from './campaign/CinematicHeadline';
import { CinematicSplitLayout } from './campaign/CinematicSplitLayout';
import { CinematicSupportingText } from './campaign/CinematicSupportingText';
import { CAMPAIGN_COLORS, CAMPAIGN_SPRINGS, CAMPAIGN_TYPOGRAPHY } from './tokens';

const ASSISTANTS_DEMO = [
  { name: 'ChatGPT', turns: '36/80 turns (3h)', ratio: 0.45 },
  { name: 'Gemini', turns: '22/100 turns (24h)', ratio: 0.22 },
  { name: 'DeepSeek', turns: '30/100 turns (24h)', ratio: 0.3 },
];

// Scene 01 (0-180f): Hook — Hitting limits mid-reply breaks your flow.
const Scene01Hook: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const cardIn = spring({ frame: Math.max(0, frame - 18), fps, config: CAMPAIGN_SPRINGS.popupElastic });
  const exit = interpolate(frame, [164, 180], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  return (
    <AbsoluteFill
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 38,
        padding: '0 96px',
        boxSizing: 'border-box',
        opacity: exit,
      }}
    >
      <CinematicHeadline
        lines={[
          { text: 'Hitting limits mid-reply' },
          { text: 'breaks your flow.', accent: 'lavender' },
        ]}
        fontSize={84}
        align="center"
        startFrame={4}
        staggerFrames={10}
        maxWidth={1120}
      />
      <CinematicSupportingText
        text="Never get caught off-guard by a sudden session cap."
        fontSize={32}
        align="center"
        startFrame={26}
        maxWidth={820}
      />

      <div
        style={{
          width: 780,
          maxWidth: '92%',
          borderRadius: 22,
          padding: 1.5,
          background: 'linear-gradient(135deg, rgba(251, 191, 36, 0.45), rgba(147, 197, 253, 0.22))',
          boxShadow: '0 28px 72px rgba(0,0,0,0.55)',
          opacity: cardIn,
          transform: `translateY(${interpolate(cardIn, [0, 1], [36, 0])}px) scale(${interpolate(cardIn, [0, 1], [0.92, 1])})`,
        }}
      >
        <div
          style={{
            borderRadius: 20.5,
            padding: '24px 28px',
            background: CAMPAIGN_COLORS.glassSurface,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 20,
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span style={{ fontSize: 15, fontWeight: 800, letterSpacing: '0.06em', color: '#fde68a', textTransform: 'uppercase' }}>
              Claude · Session Limit
            </span>
            <span style={{ fontSize: 24, fontWeight: 700, color: '#f8fafc' }}>
              5-hour limit reached — progress paused mid-task
            </span>
          </div>
          <span style={{ fontSize: 16, fontWeight: 600, color: 'rgba(253, 230, 138, 0.85)', whiteSpace: 'nowrap' }}>
            Illustrative limit
          </span>
        </div>
      </div>
    </AbsoluteFill>
  );
};

// Scene 02 (180-420f): Usage Radar — Know your limits. Before you hit them.
const Scene02UsageRadar: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const clickFrame = 75; // Global 255
  const cursorMove = spring({ frame: Math.max(0, frame - 26), fps, config: CAMPAIGN_SPRINGS.cursorMove });
  const cx = interpolate(cursorMove, [0, 1], [270, 140]);
  const cy = interpolate(cursorMove, [0, 1], [210, 73]);
  const isClicking = frame >= clickFrame && frame < clickFrame + 10;
  const clickElastic = spring({ frame: Math.max(0, frame - clickFrame), fps, config: CAMPAIGN_SPRINGS.clickElastic });
  const cursorOpacity = interpolate(frame, [16, 30, 110, 130], [0, 1, 1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const usageActive = frame >= clickFrame + 4;
  const usageReveal = spring({ frame: Math.max(0, frame - 84), fps, config: CAMPAIGN_SPRINGS.cardReveal });
  const sessionFill = interpolate(frame, [90, 165], [0, 0.78], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.cubic),
  });
  const weeklyFill = interpolate(frame, [100, 175], [0, 0.42], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.cubic),
  });
  const exit = interpolate(frame, [224, 240], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  return (
    <AbsoluteFill style={{ opacity: exit }}>
      <CinematicSplitLayout
        paddingX={120}
        gap={44}
        left={
          <>
            <CinematicHeadline
              lines={[
                { text: 'Know your limits.' },
                { text: 'Before you hit them.', accent: 'teal' },
              ]}
              fontSize={86}
              startFrame={4}
              staggerFrames={10}
              maxWidth={820}
            />
            <CinematicSupportingText
              text="Estimated local session & weekly usage with live reset countdowns."
              fontSize={34}
              startFrame={24}
              maxWidth={740}
            />
          </>
        }
        right={
          <CinematicGlassPopup
            activeTab={usageActive ? 'Usage' : 'Improve'}
            glowTab={frame >= clickFrame - 10 && frame < clickFrame + 24 ? 'Usage' : undefined}
            squashTab={isClicking ? 'Usage' : undefined}
            tabSquashX={isClicking ? 1.07 : 1}
            tabSquashY={isClicking ? 0.89 : 1}
            scale={1.5}
            tiltX={2}
            tiltY={-3}
            specularPos={interpolate(frame, [0, 240], [18, 86])}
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
                  heroFocus={0.4}
                  sessionRatio={sessionFill}
                  weeklyRatio={weeklyFill}
                />
                <AllAssistantsCard
                  reveal={spring({ frame: Math.max(0, frame - 110), fps, config: CAMPAIGN_SPRINGS.cardReveal })}
                  rows={ASSISTANTS_DEMO}
                />
              </div>
            )}
          </CinematicGlassPopup>
        }
      />
    </AbsoluteFill>
  );
};

// Scene 03 (420-660f): Multi-Assistant — Track across every AI you use.
const Scene03AllAssistants: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const cardIn = spring({ frame: Math.max(0, frame - 18), fps, config: CAMPAIGN_SPRINGS.popupElastic });
  const exit = interpolate(frame, [224, 240], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  return (
    <AbsoluteFill style={{ opacity: exit }}>
      <CinematicSplitLayout
        paddingX={120}
        gap={52}
        left={
          <CinematicGlassPopup
            activeTab="Usage"
            scale={1.36}
            tiltX={2}
            tiltY={3}
            specularPos={interpolate(frame, [0, 240], [22, 82])}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <ClaudeUsageRadarCard reveal={1} heroFocus={0.2} sessionRatio={0.78} weeklyRatio={0.42} />
              <AllAssistantsCard reveal={1} rows={ASSISTANTS_DEMO} />
            </div>
          </CinematicGlassPopup>
        }
        right={
          <div style={{ display: 'flex', flexDirection: 'column', gap: 26, width: 780 }}>
            <CinematicHeadline
              lines={[
                { text: 'Track across every' },
                { text: 'AI you use.', accent: 'blue' },
              ]}
              fontSize={82}
              startFrame={4}
              staggerFrames={10}
              maxWidth={780}
            />
            <CinematicSupportingText
              text="ChatGPT, Gemini, and DeepSeek activity estimated locally in your browser."
              fontSize={32}
              startFrame={22}
              maxWidth={740}
            />
            <div
              style={{
                width: 620,
                borderRadius: 22,
                padding: 16,
                background: CAMPAIGN_COLORS.glassSurface,
                border: `1px solid ${CAMPAIGN_COLORS.glassBorder}`,
                boxShadow: '0 28px 68px rgba(0,0,0,0.55)',
                opacity: cardIn,
                transform: `translateY(${interpolate(cardIn, [0, 1], [24, 0])}px) scale(1.22)`,
                transformOrigin: 'left top',
              }}
            >
              <AllAssistantsCard reveal={cardIn} rows={ASSISTANTS_DEMO} />
            </div>
          </div>
        }
      />
    </AbsoluteFill>
  );
};

// Scene 04 (660-840f): Stay Ahead — Plan ahead. Switch before you stall.
const Scene04PlanAhead: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const cardIn = spring({ frame: Math.max(0, frame - 14), fps, config: CAMPAIGN_SPRINGS.popupElastic });
  const badgeIn = spring({ frame: Math.max(0, frame - 42), fps, config: CAMPAIGN_SPRINGS.cardReveal });
  const exit = interpolate(frame, [164, 180], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  return (
    <AbsoluteFill style={{ opacity: exit }}>
      <CinematicSplitLayout
        paddingX={120}
        gap={48}
        left={
          <>
            <CinematicHeadline
              lines={[
                { text: 'Plan ahead.' },
                { text: 'Switch before you stall.', accent: 'teal' },
              ]}
              fontSize={82}
              startFrame={4}
              staggerFrames={10}
              maxWidth={800}
            />
            <CinematicSupportingText
              text="Spot rising session usage early and hand off context cleanly before a cap hits."
              fontSize={32}
              startFrame={22}
              maxWidth={740}
            />
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 12,
                padding: '12px 22px',
                borderRadius: 999,
                backgroundColor: 'rgba(94, 234, 212, 0.14)',
                border: '1px solid rgba(94, 234, 212, 0.42)',
                color: CAMPAIGN_COLORS.accentTealSoft,
                fontSize: 22,
                fontWeight: 700,
                opacity: badgeIn,
                transform: `translateY(${interpolate(badgeIn, [0, 1], [14, 0])}px)`,
              }}
            >
              Ready for Handoff →
            </div>
          </>
        }
        right={
          <div
            style={{
              width: 560,
              borderRadius: 24,
              padding: 18,
              background: CAMPAIGN_COLORS.glassSurface,
              border: `1px solid ${CAMPAIGN_COLORS.glassBorder}`,
              boxShadow: '0 32px 80px rgba(0,0,0,0.6)',
              opacity: cardIn,
              transform: `scale(${interpolate(cardIn, [0, 1], [0.95, 1.32])})`,
              transformOrigin: 'right center',
            }}
          >
            <ClaudeUsageRadarCard reveal={cardIn} heroFocus={0.85} sessionRatio={0.78} weeklyRatio={0.42} />
          </div>
        }
      />
    </AbsoluteFill>
  );
};

export const UsageTrackerShowcaseV2: React.FC<{ enableAudio?: boolean }> = ({ enableAudio = true }) => {
  const frame = useCurrentFrame();
  const cameraX = Math.sin(frame / 140) * 14;
  const cameraY = Math.cos(frame / 180) * 10;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: CAMPAIGN_COLORS.envBase,
        fontFamily: CAMPAIGN_TYPOGRAPHY.sans,
        overflow: 'hidden',
      }}
    >
      <BotanicalEnvironment cameraX={cameraX} cameraY={cameraY} />

      <Sequence from={0} durationInFrames={180}>
        <Scene01Hook />
      </Sequence>
      <Sequence from={180} durationInFrames={240}>
        <Scene02UsageRadar />
      </Sequence>
      <Sequence from={420} durationInFrames={240}>
        <Scene03AllAssistants />
      </Sequence>
      <Sequence from={660} durationInFrames={180}>
        <Scene04PlanAhead />
      </Sequence>
      <Sequence from={840} durationInFrames={120}>
        <CampaignOutro tagline="Know your limits. Keep your flow." textScale={1.55} />
      </Sequence>

      <ForegroundBotanicalBokeh cameraX={cameraX} cameraY={cameraY} />
      <CinematicAudioLayer enabled={enableAudio} totalFrames={960} cues={USAGE_TRACKER_V2_CUES} />
    </AbsoluteFill>
  );
};
