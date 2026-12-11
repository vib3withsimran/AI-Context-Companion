import React from 'react';
import { interpolate } from 'remotion';

/**
 * Shared tactile pointer with click ripple and press compression.
 */
export const CinematicCursor: React.FC<{
  x: number;
  y: number;
  opacity: number;
  isClicking: boolean;
  showRipple: boolean;
  rippleProgress: number; // 0..1 spring value
}> = ({ x, y, opacity, isClicking, showRipple, rippleProgress }) => {
  if (opacity <= 0) return null;

  return (
    <div
      style={{
        position: 'absolute',
        left: x,
        top: y,
        opacity,
        transform: `scale(${isClicking ? 0.85 : 1})`,
        pointerEvents: 'none',
        zIndex: 40,
      }}
    >
      {showRipple && rippleProgress < 0.98 && (
        <div
          style={{
            position: 'absolute',
            left: -14,
            top: -14,
            width: 32,
            height: 32,
            borderRadius: 999,
            border: '2px solid rgba(94, 234, 212, 0.85)',
            opacity: 1 - rippleProgress,
            transform: `scale(${interpolate(rippleProgress, [0, 1], [0.4, 2.0])})`,
          }}
        />
      )}
      <svg width="24" height="26" viewBox="0 0 24 26" fill="none">
        <path
          d="M3 2L20 12.5L12.5 14.5L9.5 22L3 2Z"
          fill="#FFFFFF"
          stroke="#0A0B16"
          strokeWidth="2"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
};
