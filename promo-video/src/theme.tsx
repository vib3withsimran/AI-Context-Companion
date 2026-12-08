import type React from 'react';

export const COLORS = {
  bgObsidian: '#05060B',
  bgSurface: '#0B0D17',
  bgElevated: '#131627',
  popupBg: '#0e101f',
  popupCard: '#16192b',
  borderDark: 'rgba(255, 255, 255, 0.14)',
  borderBright: 'rgba(255, 255, 255, 0.24)',
  white: '#FFFFFF',
  textMuted: '#A1A1AA',
  textSoft: '#D4D4D8',
  indigo: '#6366F1',
  indigoBright: '#818CF8',
  indigoGlow: 'rgba(99, 102, 241, 0.24)',
  emerald: '#10B981',
  emeraldBright: '#34D399',
  emeraldGlow: 'rgba(16, 185, 129, 0.22)',
  amber: '#F59E0B',
  rose: '#F43F5E',
  roseBright: '#FB7185',
  roseGlow: 'rgba(244, 63, 94, 0.22)',
};

export const FONT_SANS =
  'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
export const FONT_MONO =
  '"JetBrains Mono", "Fira Code", ui-monospace, SFMono-Regular, Menlo, monospace';

export const SPRING_SNAPPY = {
  damping: 17,
  mass: 0.65,
  stiffness: 200,
};

export const SPRING_SMOOTH = {
  damping: 20,
  mass: 0.8,
  stiffness: 140,
};

export const GridBackdrop: React.FC = () => {
  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        backgroundImage:
          'linear-gradient(to right, rgba(255,255,255,0.04) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.04) 1px, transparent 1px)',
        backgroundSize: '64px 64px',
        maskImage:
          'radial-gradient(ellipse 85% 80% at 50% 50%, #000 50%, transparent 100%)',
        WebkitMaskImage:
          'radial-gradient(ellipse 85% 80% at 50% 50%, #000 50%, transparent 100%)',
        pointerEvents: 'none',
      }}
    />
  );
};
