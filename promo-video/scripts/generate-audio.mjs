import fs from 'node:fs';
import path from 'node:path';

const SAMPLE_RATE = 44100;
const DURATION_SEC = 40;
const NUM_SAMPLES = SAMPLE_RATE * DURATION_SEC;
const FPS = 30;

const buffer = new Float32Array(NUM_SAMPLES);

// Subtle warm ambient pad (40s)
for (let i = 0; i < NUM_SAMPLES; i++) {
  const t = i / SAMPLE_RATE;
  const env =
    Math.min(1, t / 0.8) * Math.min(1, (DURATION_SEC - t) / 1.5);
  const pulse = 0.74 + 0.26 * Math.sin(2 * Math.PI * 1.15 * t);
  const pad =
    0.042 * Math.sin(2 * Math.PI * 130.81 * t) +
    0.028 * Math.sin(2 * Math.PI * 196.0 * t) +
    0.02 * Math.sin(2 * Math.PI * 233.08 * t) +
    0.014 * Math.sin(2 * Math.PI * 293.66 * t);
  buffer[i] += pad * env * pulse;
}

function addClick(frame, pitch = 880, amp = 0.22) {
  const start = Math.floor((frame / FPS) * SAMPLE_RATE);
  const len = Math.floor(0.055 * SAMPLE_RATE);
  for (let i = 0; i < len && start + i < NUM_SAMPLES; i++) {
    const t = i / SAMPLE_RATE;
    const env = Math.exp(-t * 95);
    const freq = pitch * (1 - t * 6);
    buffer[start + i] += amp * env * Math.sin(2 * Math.PI * freq * t);
  }
}

function addWhoosh(frame, amp = 0.14) {
  const start = Math.floor((frame / FPS) * SAMPLE_RATE);
  const len = Math.floor(0.28 * SAMPLE_RATE);
  let last = 0;
  for (let i = 0; i < len && start + i < NUM_SAMPLES; i++) {
    const env = Math.sin((Math.PI * i) / len);
    const noise = Math.random() * 2 - 1;
    last = last * 0.88 + noise * 0.12;
    buffer[start + i] += amp * env * last;
  }
}

function addSuccessChime(frame) {
  addClick(frame, 659.25, 0.14);
  addClick(frame + 3, 987.77, 0.16);
}

// Synced cue points for 40s (1200 frames)
addWhoosh(110); // Hook -> Improver
addClick(175, 900, 0.22); // Click Clear preset
addClick(270, 940, 0.22); // Click Code preset
addClick(365, 980, 0.22); // Click Concise preset
addSuccessChime(415); // Undo toast
addWhoosh(470); // Improver -> Capsule
addClick(615, 920, 0.24); // Click Compress & Copy Capsule
addClick(685, 820, 0.22); // Click ChatGPT tab
addSuccessChime(715); // Capsule dropped in ChatGPT
addWhoosh(800); // Capsule -> Radar
addClick(845, 880, 0.24); // Click extension icon in Chrome toolbar
addSuccessChime(945); // Reset 0%
addWhoosh(1010); // Radar -> Closing Slide
addSuccessChime(1045); // Closing CTA chime

const wavSize = 44 + NUM_SAMPLES * 2;
const out = Buffer.alloc(wavSize);

out.write('RIFF', 0);
out.writeUInt32LE(wavSize - 8, 4);
out.write('WAVE', 8);
out.write('fmt ', 12);
out.writeUInt32LE(16, 16);
out.writeUInt16LE(1, 20);
out.writeUInt16LE(1, 22);
out.writeUInt32LE(SAMPLE_RATE, 24);
out.writeUInt32LE(SAMPLE_RATE * 2, 28);
out.writeUInt16LE(2, 32);
out.writeUInt16LE(16, 34);
out.write('data', 36);
out.writeUInt32LE(NUM_SAMPLES * 2, 40);

for (let i = 0; i < NUM_SAMPLES; i++) {
  const clamped = Math.max(-0.98, Math.min(0.98, buffer[i]));
  out.writeInt16LE(Math.round(clamped * 32767), 44 + i * 2);
}

const targetPath = path.resolve(process.cwd(), 'public', 'audio.wav');
fs.writeFileSync(targetPath, out);
console.log('Generated 40s audio track:', targetPath, `${out.length} bytes`);
