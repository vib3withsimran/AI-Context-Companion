import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';

export interface CursorKeyframe {
  frame: number;
  x: number;
  y: number;
  click?: boolean;
}

interface CursorProps {
  keyframes: CursorKeyframe[];
  fadeOutAt?: number;
}

export const Cursor: React.FC<CursorProps> = ({ keyframes, fadeOutAt }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  if (keyframes.length === 0) return null;

  const firstFrame = keyframes[0].frame;
  const enterOpacity = interpolate(frame, [firstFrame, firstFrame + 10], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const exitOpacity =
    fadeOutAt !== undefined
      ? interpolate(frame, [fadeOutAt - 12, fadeOutAt], [1, 0], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        })
      : 1;

  let x = keyframes[0].x;
  let y = keyframes[0].y;

  for (let i = 0; i < keyframes.length - 1; i++) {
    const curr = keyframes[i];
    const next = keyframes[i + 1];
    if (frame >= curr.frame && frame <= next.frame) {
      const progress = spring({
        frame: frame - curr.frame,
        fps,
        config: { damping: 24, stiffness: 140, mass: 0.8 },
        durationInFrames: Math.max(1, next.frame - curr.frame),
      });
      x = interpolate(progress, [0, 1], [curr.x, next.x]);
      y = interpolate(progress, [0, 1], [curr.y, next.y]);
      break;
    }
    if (frame > next.frame) {
      x = next.x;
      y = next.y;
    }
  }

  let clickScale = 1;
  let rippleProgress = 0;
  let showRipple = false;

  for (const kf of keyframes) {
    if (kf.click && frame >= kf.frame && frame <= kf.frame + 18) {
      const dt = frame - kf.frame;
      clickScale =
        dt < 6
          ? interpolate(dt, [0, 5], [1, 0.82])
          : interpolate(dt, [5, 12], [0.82, 1], { extrapolateRight: 'clamp' });
      rippleProgress = interpolate(dt, [0, 18], [0, 1], {
        extrapolateRight: 'clamp',
      });
      showRipple = true;
      break;
    }
  }

  return (
    <div
      style={{
        position: 'absolute',
        left: x,
        top: y,
        zIndex: 50,
        pointerEvents: 'none',
        opacity: enterOpacity * exitOpacity,
        transform: `translate(-4px, -4px) scale(${clickScale})`,
      }}
    >
      {showRipple && (
        <div
          style={{
            position: 'absolute',
            left: -18,
            top: -18,
            width: 44,
            height: 44,
            borderRadius: '50%',
            border: '2.5px solid #6366F1',
            transform: `scale(${interpolate(rippleProgress, [0, 1], [0.4, 1.9])})`,
            opacity: interpolate(rippleProgress, [0, 1], [0.85, 0]),
          }}
        />
      )}
      <svg
        width="34"
        height="34"
        viewBox="0 0 24 24"
        fill="none"
        style={{ filter: 'drop-shadow(0 6px 12px rgba(0,0,0,0.32))' }}
      >
        <path
          d="M5.5 3.2L19.2 12.1L12.6 13.7L15.4 19.6L13.1 20.7L10.3 14.8L5.5 18.6V3.2Z"
          fill="#FFFFFF"
          stroke="#05060B"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
};
