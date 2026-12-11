export const CAMPAIGN_COLORS = {
  envBase: '#05080e',
  envMid: '#09131c',
  skyBeamBlue: 'rgba(147, 197, 253, 0.16)',
  skyBeamTeal: 'rgba(94, 234, 212, 0.11)',
  skyBeamLavender: 'rgba(167, 139, 250, 0.10)',
  foliageFarA: '#0b1b22',
  foliageFarB: '#0e2229',
  foliageMidA: '#0d2428',
  foliageMidB: '#0a1c20',
  foliageMidC: '#0c2227',
  foliageBokehA: '#061216',
  foliageBokehB: '#071317',

  iridescentBorder:
    'linear-gradient(135deg, rgba(196, 181, 253, 0.42), rgba(147, 197, 253, 0.28) 45%, rgba(94, 234, 212, 0.38))',
  glassSurface:
    'linear-gradient(165deg, rgba(16, 22, 36, 0.86), rgba(10, 14, 24, 0.90))',
  glassCard: 'rgba(255, 255, 255, 0.06)',
  glassCardSubtle: 'rgba(255, 255, 255, 0.05)',
  glassBorder: 'rgba(255, 255, 255, 0.13)',
  glassBorderRadar: 'rgba(196, 181, 253, 0.24)',
  sessionSurface: 'rgba(13, 22, 34, 0.72)',
  sessionBorder: 'rgba(94, 234, 212, 0.26)',

  accentLavender: '#a78bfa',
  accentLavenderSoft: '#ddd6fe',
  accentBlue: '#93c5fd',
  accentTeal: '#5eead4',
  accentTealSoft: '#99f6e4',
  sessionBarGradient: 'linear-gradient(90deg, #93c5fd, #5eead4)',

  freePillBg: 'rgba(45, 212, 191, 0.14)',
  freePillBorder: 'rgba(94, 234, 212, 0.34)',
  tabActiveBg: 'rgba(196, 181, 253, 0.22)',
  tabActiveBorder: 'rgba(196, 181, 253, 0.36)',
  tabGlowBg: 'rgba(147, 197, 253, 0.14)',
  tabGlowShadow: '0 0 18px rgba(147, 197, 253, 0.32)',
} as const;

export const CAMPAIGN_TYPOGRAPHY = {
  sans: "'Inter', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif",
} as const;

export const CAMPAIGN_SPRINGS = {
  popupElastic: { mass: 0.9, damping: 13, stiffness: 145 },
  cameraPush: { mass: 1.0, damping: 20, stiffness: 105 },
  cameraReveal: { mass: 1.1, damping: 22, stiffness: 100 },
  cameraHero: { mass: 1.15, damping: 22, stiffness: 92 },
  cursorMove: { mass: 0.85, damping: 16, stiffness: 140 },
  clickElastic: { mass: 0.65, damping: 10, stiffness: 260 },
  cardReveal: { mass: 0.9, damping: 15, stiffness: 155 },
} as const;

export const CAMPAIGN_COMPOSITION = {
  width: 1920,
  height: 1080,
  fps: 60,
  popupWidth: 380,
  popupHeight: 580,
} as const;
