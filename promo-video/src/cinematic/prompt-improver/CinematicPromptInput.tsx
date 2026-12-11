import React from 'react';
import { interpolate } from 'remotion';
import { CAMPAIGN_COLORS } from '../tokens';

export const CinematicPromptInput: React.FC<{
  fullText: string;
  typedChars: number;
  showCaret: boolean;
  caretBlinkFrame: number;
  focusGlow?: number;
}> = ({ fullText, typedChars, showCaret, caretBlinkFrame, focusGlow = 0 }) => {
  const visible = fullText.slice(0, Math.max(0, Math.min(fullText.length, typedChars)));
  const caretOn = showCaret && Math.floor(caretBlinkFrame / 18) % 2 === 0;

  return (
    <div
      style={{
        borderRadius: 12,
        backgroundColor: 'rgba(12, 16, 28, 0.88)',
        border: `1px solid rgba(196, 181, 253, ${0.14 + focusGlow * 0.28})`,
        boxShadow:
          focusGlow > 0.05
            ? `0 0 20px rgba(147, 197, 253, ${0.14 * focusGlow})`
            : 'none',
        padding: '9px 11px',
        minHeight: 54,
        fontSize: 11.5,
        color: 'rgba(255,255,255,0.88)',
        lineHeight: 1.45,
        position: 'relative',
      }}
    >
      <span>{visible}</span>
      {caretOn && (
        <span
          style={{
            display: 'inline-block',
            width: 1.5,
            height: 13,
            backgroundColor: CAMPAIGN_COLORS.accentBlue,
            marginLeft: 1,
            verticalAlign: 'text-bottom',
          }}
        />
      )}
      {visible.length === 0 && !showCaret && (
        <span style={{ color: 'rgba(255,255,255,0.32)' }}>
          Paste a prompt, or pull the one you&apos;re typing
        </span>
      )}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          borderRadius: 12,
          opacity: interpolate(focusGlow, [0, 1], [0, 1]),
          pointerEvents: 'none',
        }}
      />
    </div>
  );
};
