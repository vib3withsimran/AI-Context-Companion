import type React from 'react';

export const COLORS = {
  bgLight: '#FAFAF8',
  bgDark: '#0B0D17',
  popupBg: '#0e101f',
  popupCard: '#16192b',
  popupBorder: 'rgba(255, 255, 255, 0.1)',
  ink: '#18181B',
  inkMuted: '#52525B',
  white: '#FFFFFF',
  indigo: '#6366F1',
  indigoSoft: 'rgba(99, 102, 241, 0.14)',
  emerald: '#10B981',
  emeraldSoft: 'rgba(16, 185, 129, 0.14)',
  amber: '#F59E0B',
  amberSoft: 'rgba(245, 158, 11, 0.14)',
  rose: '#F43F5E',
  roseSoft: 'rgba(244, 63, 94, 0.14)',
  borderLight: 'rgba(24, 24, 27, 0.1)',
};

export const FONT_SANS =
  'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
export const FONT_MONO =
  '"JetBrains Mono", "Fira Code", ui-monospace, SFMono-Regular, Menlo, monospace';

export const SPRING_SNAPPY = {
  damping: 18,
  mass: 0.7,
  stiffness: 160,
};

export const SPRING_SMOOTH = {
  damping: 22,
  mass: 0.9,
  stiffness: 110,
};

export const fullBleedCenter: React.CSSProperties = {
  width: '100%',
  height: '100%',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  fontFamily: FONT_SANS,
  position: 'relative',
  overflow: 'hidden',
};

export const GridBackdrop: React.FC<{ dark?: boolean }> = ({ dark = false }) => {
  const lineColor = dark ? 'rgba(255,255,255,0.04)' : 'rgba(24,24,27,0.045)';
  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        backgroundImage: `linear-gradient(to right, ${lineColor} 1px, transparent 1px), linear-gradient(to bottom, ${lineColor} 1px, transparent 1px)`,
        backgroundSize: '64px 64px',
        maskImage:
          'radial-gradient(ellipse 78% 72% at 50% 50%, #000 55%, transparent 100%)',
        WebkitMaskImage:
          'radial-gradient(ellipse 78% 72% at 50% 50%, #000 55%, transparent 100%)',
        pointerEvents: 'none',
      }}
    />
  );
};
