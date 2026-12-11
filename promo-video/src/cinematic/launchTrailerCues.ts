/**
 * Frame-based audio & SFX cue manifest for ContextCompanionLaunchTrailer (2700 frames @ 60 fps).
 * Used in the sound-design phase to synchronize licensed music beats and SFX without placeholder audio.
 */
export interface LaunchTrailerCue {
  frame: number;
  timeSeconds: number;
  event: string;
  category: 'transition' | 'ui' | 'reveal' | 'hero';
  notes: string;
}

export const LAUNCH_TRAILER_FPS = 60;
export const LAUNCH_TRAILER_TOTAL_FRAMES = 2700;

export const LAUNCH_TRAILER_CUES: LaunchTrailerCue[] = [
  { frame: 0, timeSeconds: 0.0, event: 'Scene 01 — Frustration panels emerge', category: 'reveal', notes: 'Low ambient swell; three problem panels enter' },
  { frame: 205, timeSeconds: 3.42, event: 'Problem panels part', category: 'transition', notes: 'Soft airy whoosh as panels separate' },
  { frame: 258, timeSeconds: 4.3, event: 'Logo reveal — Context Companion', category: 'hero', notes: 'Warm tonal chime on logo settle' },
  { frame: 350, timeSeconds: 5.83, event: 'Popup entrance', category: 'reveal', notes: 'Tactile glass pop' },
  { frame: 480, timeSeconds: 8.0, event: 'Scene 03 — Usage Tracker', category: 'transition', notes: 'Subtle rhythmic pulse shift' },
  { frame: 560, timeSeconds: 9.33, event: 'Cursor click — Usage tab', category: 'ui', notes: 'Crisp tactile click' },
  { frame: 564, timeSeconds: 9.4, event: 'Tab transition — Usage active', category: 'transition', notes: 'Soft glass slide' },
  { frame: 590, timeSeconds: 9.83, event: 'Usage meter reveal', category: 'reveal', notes: 'Rising harmonic shimmer on bar fill' },
  { frame: 900, timeSeconds: 15.0, event: 'Scene 04 — Prompt Improver', category: 'transition', notes: 'Tab transition to Improve' },
  { frame: 990, timeSeconds: 16.5, event: 'Cursor click — Improve button', category: 'ui', notes: 'Crisp tactile click' },
  { frame: 1035, timeSeconds: 17.25, event: 'Prompt transformation', category: 'reveal', notes: 'Clean crystalline transform accent' },
  { frame: 1140, timeSeconds: 19.0, event: 'Comparison card reveal', category: 'reveal', notes: 'Dimensional Before / After card lift' },
  { frame: 1320, timeSeconds: 22.0, event: 'Scene 05 — Chat Handoff', category: 'transition', notes: 'Tab transition to Handoff' },
  { frame: 1405, timeSeconds: 23.42, event: 'Cursor click — Capture this chat', category: 'ui', notes: 'Crisp tactile click' },
  { frame: 1485, timeSeconds: 24.75, event: 'Capsule assembly', category: 'reveal', notes: 'Modular glass assembly chime' },
  { frame: 1620, timeSeconds: 27.0, event: 'Context transfer — Claude to ChatGPT', category: 'hero', notes: 'Smooth directional whoosh + soft settle into composer' },
  { frame: 1800, timeSeconds: 30.0, event: 'Scene 06 — Code Handoff', category: 'transition', notes: 'Energetic forward transition' },
  { frame: 1865, timeSeconds: 31.08, event: 'Cursor click — Capture Code State', category: 'ui', notes: 'Crisp tactile click' },
  { frame: 1920, timeSeconds: 32.0, event: 'File assembly & version diff', category: 'reveal', notes: 'Crisp layered clicks for src/auth.ts v2' },
  { frame: 2010, timeSeconds: 33.5, event: 'ZIP opening & redaction', category: 'reveal', notes: 'Soft mechanical unpack + security chime' },
  { frame: 2140, timeSeconds: 35.67, event: 'Progress & code capsule forward', category: 'transition', notes: 'Forward momentum sweep' },
  { frame: 2280, timeSeconds: 38.0, event: 'Scene 07 — Final ecosystem reveal', category: 'hero', notes: 'Expansive chord as 3 panels orbit central logo' },
  { frame: 2520, timeSeconds: 42.0, event: 'Scene 08 — Outro & CTA', category: 'hero', notes: 'Clean resolving chord + final hold' },
];
