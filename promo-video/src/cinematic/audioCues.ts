import type { CinematicAudioCue } from './CinematicAudioLayer';
import { LAUNCH_TRAILER_CUES } from './launchTrailerCues';

export const CINEMATIC_MOTION_TEST_CUES: CinematicAudioCue[] = [
  { frame: 8, sfx: 'pop-glass' },
  { frame: 88, sfx: 'whoosh-soft' },
  { frame: 136, sfx: 'click-tactile' },
  { frame: 150, sfx: 'chime-transform' },
  { frame: 266, sfx: 'chime-hero' },
];

export const USAGE_TRACKER_V2_CUES: CinematicAudioCue[] = [
  { frame: 18, sfx: 'pop-glass' },
  { frame: 180, sfx: 'whoosh-soft' },
  { frame: 255, sfx: 'click-tactile' },
  { frame: 270, sfx: 'chime-transform' },
  { frame: 425, sfx: 'whoosh-soft' },
  { frame: 438, sfx: 'pop-glass' },
  { frame: 665, sfx: 'whoosh-soft' },
  { frame: 840, sfx: 'chime-hero' },
];

export const PROMPT_IMPROVER_V2_CUES: CinematicAudioCue[] = [
  { frame: 55, sfx: 'pop-glass' },
  { frame: 240, sfx: 'whoosh-soft' },
  { frame: 480, sfx: 'whoosh-soft' },
  { frame: 720, sfx: 'whoosh-soft' },
  { frame: 1005, sfx: 'click-tactile' },
  { frame: 1055, sfx: 'click-tactile' },
  { frame: 1090, sfx: 'chime-transform' },
  { frame: 1300, sfx: 'click-tactile' },
  { frame: 1345, sfx: 'click-tactile' },
  { frame: 1380, sfx: 'chime-transform' },
  { frame: 1545, sfx: 'click-tactile' },
  { frame: 1552, sfx: 'pop-glass' },
  { frame: 1740, sfx: 'chime-hero' },
];

export const CONTEXT_HANDOFF_CUES: CinematicAudioCue[] = [
  { frame: 115, sfx: 'pop-glass' },
  { frame: 342, sfx: 'chime-transform' },
  { frame: 564, sfx: 'whoosh-soft' },
  { frame: 870, sfx: 'click-tactile' },
  { frame: 1272, sfx: 'click-tactile' },
  { frame: 1278, sfx: 'pop-glass' },
  { frame: 1572, sfx: 'click-tactile' },
  { frame: 1588, sfx: 'whoosh-soft' },
  { frame: 1690, sfx: 'pop-glass' },
  { frame: 1938, sfx: 'click-tactile' },
  { frame: 2025, sfx: 'chime-transform' },
  { frame: 2305, sfx: 'pop-glass' },
  { frame: 2425, sfx: 'chime-transform' },
  { frame: 2685, sfx: 'chime-transform' },
  { frame: 3015, sfx: 'whoosh-soft' },
  { frame: 3420, sfx: 'chime-hero' },
];

export const LAUNCH_TRAILER_AUDIO_CUES: CinematicAudioCue[] = LAUNCH_TRAILER_CUES.map((c) => {
  if (c.category === 'ui') return { frame: c.frame, sfx: 'click-tactile' };
  if (c.category === 'transition') return { frame: c.frame, sfx: 'whoosh-soft' };
  if (c.category === 'hero') return { frame: c.frame, sfx: 'chime-hero' };
  if (c.event.includes('Usage') || c.event.includes('Prompt') || c.event.includes('Capsule') || c.event.includes('ZIP')) {
    return { frame: c.frame, sfx: 'chime-transform' };
  }
  return { frame: c.frame, sfx: 'pop-glass' };
});
