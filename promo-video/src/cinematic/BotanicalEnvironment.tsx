import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';

/**
 * 3-layer dark botanical environment with deterministic parallax,
 * subtle atmospheric mist, soft directional lighting, and shallow DOF framing.
 */
export const BotanicalEnvironment: React.FC<{
  cameraX: number;
  cameraY: number;
}> = ({ cameraX, cameraY }) => {
  const frame = useCurrentFrame();

  // Gentle deterministic botanical sway (60fps)
  const swayA = Math.sin(frame / 52) * 2.2;
  const swayB = Math.cos(frame / 64) * 1.8;
  const mistShift = interpolate(frame, [0, 360], [-28, 32]);

  return (
    <AbsoluteFill
      style={{
        backgroundColor: '#05080e',
        backgroundImage: `
          radial-gradient(65% 55% at 18% 12%, rgba(147, 197, 253, 0.16), transparent 68%),
          radial-gradient(50% 45% at 78% 22%, rgba(94, 234, 212, 0.11), transparent 70%),
          radial-gradient(60% 50% at 50% 92%, rgba(167, 139, 250, 0.10), transparent 72%),
          linear-gradient(160deg, #060a12 0%, #09131c 52%, #05080e 100%)
        `,
        overflow: 'hidden',
      }}
    >
      {/* Far Background Foliage Layer (0.25x parallax, soft distant blur) */}
      <div
        style={{
          position: 'absolute',
          inset: -120,
          transform: `translate(${cameraX * 0.22}px, ${cameraY * 0.22}px) rotate(${swayB * 0.4}deg)`,
          filter: 'blur(4px)',
          opacity: 0.65,
        }}
      >
        <svg width="2160" height="1320" viewBox="0 0 2160 1320" fill="none">
          {/* Top-left fern silhouette */}
          <path
            d="M-40 340 C160 220, 380 180, 580 40 C470 190, 310 310, 120 420 Z"
            fill="#0b1b22"
          />
          <path
            d="M-20 480 C210 340, 440 280, 690 150 C520 320, 340 430, 110 560 Z"
            fill="#0e2229"
          />
          {/* Right distant botanical palm */}
          <path
            d="M2180 260 C1920 190, 1710 210, 1490 80 C1660 240, 1880 310, 2160 400 Z"
            fill="#0b1d22"
          />
          <path
            d="M2200 460 C1930 390, 1690 420, 1460 310 C1680 470, 1910 520, 2190 610 Z"
            fill="#0d2328"
          />
        </svg>
      </div>

      {/* Atmospheric Mist Band (drifts smoothly across midground) */}
      <div
        style={{
          position: 'absolute',
          left: -200 + mistShift,
          right: -200,
          top: '36%',
          height: 360,
          background:
            'radial-gradient(60% 50% at 50% 50%, rgba(186, 230, 253, 0.08), rgba(94, 234, 212, 0.04) 50%, transparent 78%)',
          filter: 'blur(32px)',
          transform: `translate(${cameraX * 0.4}px, ${cameraY * 0.4}px)`,
          pointerEvents: 'none',
        }}
      />

      {/* Midground Botanical Leaves (0.55x parallax, crisp rim-lit silhouettes) */}
      <div
        style={{
          position: 'absolute',
          inset: -100,
          transform: `translate(${cameraX * 0.55}px, ${cameraY * 0.55}px)`,
        }}
      >
        <svg
          width="2120"
          height="1280"
          viewBox="0 0 2120 1280"
          fill="none"
          style={{ transform: `rotate(${swayA * 0.45}deg)`, transformOrigin: '20% 80%' }}
        >
          {/* Left midground monstera-style leaf */}
          <path
            d="M-60 980 C90 760, 290 620, 520 560 C460 720, 370 880, 210 1050 C100 1080, 10 1040, -60 980 Z"
            fill="#0d2428"
            stroke="rgba(147, 197, 253, 0.16)"
            strokeWidth="2"
          />
          <path
            d="M40 1120 C210 890, 420 770, 650 740 C550 880, 420 1020, 240 1180 Z"
            fill="#0a1c20"
            stroke="rgba(94, 234, 212, 0.12)"
            strokeWidth="1.5"
          />
          {/* Right midground frond */}
          <path
            d="M2140 940 C1950 740, 1740 640, 1520 620 C1620 770, 1760 920, 1960 1060 Z"
            fill="#0c2227"
            stroke="rgba(196, 181, 253, 0.14)"
            strokeWidth="1.5"
          />
        </svg>
      </div>

      {/* Soft Directional Key Light Beam (top-left) */}
      <div
        style={{
          position: 'absolute',
          left: -180,
          top: -220,
          width: 1100,
          height: 900,
          background:
            'radial-gradient(ellipse at 30% 30%, rgba(196, 181, 253, 0.12), rgba(147, 197, 253, 0.06) 45%, transparent 72%)',
          transform: `rotate(-18deg) translate(${cameraX * 0.3}px, ${cameraY * 0.3}px)`,
          pointerEvents: 'none',
        }}
      />
    </AbsoluteFill>
  );
};

/**
 * Shallow depth-of-field foreground botanical silhouettes (1.35x parallax).
 */
export const ForegroundBotanicalBokeh: React.FC<{
  cameraX: number;
  cameraY: number;
}> = ({ cameraX, cameraY }) => {
  const frame = useCurrentFrame();
  const sway = Math.sin(frame / 44) * 8;

  return (
    <AbsoluteFill style={{ pointerEvents: 'none', overflow: 'hidden' }}>
      <div
        style={{
          position: 'absolute',
          inset: -140,
          transform: `translate(${cameraX * 1.35 + sway}px, ${cameraY * 1.35}px)`,
          filter: 'blur(10px)',
          opacity: 0.72,
        }}
      >
        <svg width="2200" height="1360" viewBox="0 0 2200 1360" fill="none">
          {/* Bottom-left soft out-of-focus foreground leaf */}
          <path
            d="M-80 1380 C60 1120, 210 990, 420 940 C340 1110, 220 1260, 80 1400 Z"
            fill="#061216"
          />
          {/* Top-right soft out-of-focus foreground leaf */}
          <path
            d="M2260 -40 C2060 90, 1920 220, 1810 380 C1970 280, 2120 160, 2280 40 Z"
            fill="#071317"
          />
        </svg>
      </div>
    </AbsoluteFill>
  );
};
