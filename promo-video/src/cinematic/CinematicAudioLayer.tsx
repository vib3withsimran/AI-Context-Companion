import React from 'react';
import { Audio, Sequence, interpolate, staticFile, useVideoConfig } from 'remotion';

export type CinematicSfxId =
  | 'click-tactile'
  | 'whoosh-soft'
  | 'pop-glass'
  | 'chime-transform'
  | 'chime-hero';

export interface CinematicAudioCue {
  frame: number;
  sfx: CinematicSfxId;
  volume?: number;
}

const DEFAULT_SFX_VOLUME: Record<CinematicSfxId, number> = {
  'click-tactile': 0.55,
  'whoosh-soft': 0.42,
  'pop-glass': 0.45,
  'chime-transform': 0.48,
  'chime-hero': 0.52,
};

const SFX_FILE_MAP: Record<CinematicSfxId, string> = {
  'click-tactile': 'audio/click-tactile.mp3',
  'whoosh-soft': 'audio/whoosh-soft.mp3',
  'pop-glass': 'audio/pop-glass.mp3',
  'chime-transform': 'audio/chime-transform.mp3',
  'chime-hero': 'audio/chime-hero.wav',
};

/**
 * Shared deterministic audio layer for all campaign compositions.
 * Maps each SFX ID directly to its actual file in `public/audio/`.
 */
export const CinematicAudioLayer: React.FC<{
  enabled?: boolean;
  totalFrames: number;
  cues: CinematicAudioCue[];
  bgmSrc?: string;
  bgmVolume?: number;
}> = ({
  enabled = false,
  totalFrames,
  cues,
  bgmSrc = 'audio/bgm-ambient.mp3',
  bgmVolume = 0.26,
}) => {
  const { fps } = useVideoConfig();

  if (!enabled) {
    return null;
  }

  const fadeOutStart = Math.max(0, totalFrames - Math.round(fps * 1.25));

  return (
    <>
      <Audio
        src={staticFile(bgmSrc)}
        volume={(f) => {
          const fadeIn = interpolate(f, [0, 30], [0, 1], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          });
          const fadeOut = interpolate(f, [fadeOutStart, totalFrames], [1, 0], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          });
          const nearChime = cues.some(
            (c) =>
              (c.sfx === 'chime-hero' || c.sfx === 'chime-transform') &&
              f >= c.frame - 6 &&
              f <= c.frame + 36
          );
          const duck = nearChime ? 0.62 : 1;
          return bgmVolume * fadeIn * fadeOut * duck;
        }}
      />

      {cues.map((cue, idx) => (
        <Sequence key={`${cue.frame}-${cue.sfx}-${idx}`} from={cue.frame}>
          <Audio
            src={staticFile(SFX_FILE_MAP[cue.sfx])}
            volume={cue.volume ?? DEFAULT_SFX_VOLUME[cue.sfx]}
          />
        </Sequence>
      ))}
    </>
  );
};
