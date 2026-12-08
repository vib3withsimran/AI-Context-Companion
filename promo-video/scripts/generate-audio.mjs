import fs from 'node:fs';
import path from 'node:path';

const SAMPLE_RATE = 44100;
const DURATION_SEC = 30;
const NUM_SAMPLES = SAMPLE_RATE * DURATION_SEC;
const FPS = 30;
const BPM = 124;
const BEAT_SEC = 60 / BPM;
const SIXTEENTH_SEC = BEAT_SEC / 4;

const buffer = new Float32Array(NUM_SAMPLES);

const BASS_NOTES = [65.41, 65.41, 77.78, 87.31, 65.41, 65.41, 98.0, 87.31];
const ARP_NOTES = [261.63, 311.13, 392.0, 523.25, 392.0, 311.13, 466.16, 392.0];

for (let i = 0; i < NUM_SAMPLES; i++) {
  const t = i / SAMPLE_RATE;
  const masterEnv =
    Math.min(1, t / 0.2) * Math.min(1, (DURATION_SEC - t) / 0.9);

  const beatPos = t % BEAT_SEC;
  const sixteenthIdx = Math.floor(t / SIXTEENTH_SEC);
  const sixteenthPos = t % SIXTEENTH_SEC;

  const kickEnv = Math.exp(-beatPos * 22);
  const kickFreq = 48 + 115 * Math.exp(-beatPos * 38);
  const kick = 0.36 * kickEnv * Math.sin(2 * Math.PI * kickFreq * beatPos);

  const halfBeatPos = (t + BEAT_SEC / 2) % BEAT_SEC;
  const hatEnv = halfBeatPos < 0.06 ? Math.exp(-halfBeatPos * 75) : 0;
  const hat = 0.095 * hatEnv * (Math.random() * 2 - 1);

  const bassFreq = BASS_NOTES[Math.floor(sixteenthIdx / 2) % BASS_NOTES.length];
  const bassEnv = Math.exp(-sixteenthPos * 14);
  const bassWave =
    Math.sin(2 * Math.PI * bassFreq * t) +
    0.45 * Math.sin(2 * Math.PI * bassFreq * 2 * t);
  const bass = 0.145 * bassEnv * bassWave;

  const arpFreq = ARP_NOTES[sixteenthIdx % ARP_NOTES.length];
  const arpEnv = Math.exp(-sixteenthPos * 18);
  const arp = 0.08 * arpEnv * Math.sin(2 * Math.PI * arpFreq * t);

  buffer[i] += (kick + hat + bass + arp) * masterEnv;
}

function addClick(frame, pitch = 1050, amp = 0.28) {
  const start = Math.floor((frame / FPS) * SAMPLE_RATE);
  const len = Math.floor(0.045 * SAMPLE_RATE);
  for (let i = 0; i < len && start + i < NUM_SAMPLES; i++) {
    const t = i / SAMPLE_RATE;
    const env = Math.exp(-t * 110);
    const freq = pitch * (1 - t * 8);
    buffer[start + i] += amp * env * Math.sin(2 * Math.PI * freq * t);
  }
}

function addWhoosh(frame, amp = 0.22) {
  const start = Math.floor((frame / FPS) * SAMPLE_RATE);
  const len = Math.floor(0.2 * SAMPLE_RATE);
  let last = 0;
  for (let i = 0; i < len && start + i < NUM_SAMPLES; i++) {
    const env = Math.sin((Math.PI * i) / len);
    const noise = Math.random() * 2 - 1;
    last = last * 0.82 + noise * 0.18;
    buffer[start + i] += amp * env * last;
  }
}

function addSuccessChime(frame) {
  addClick(frame, 783.99, 0.18);
  addClick(frame + 3, 1174.66, 0.2);
}

// Synced cue points for 30s (900 frames)
addWhoosh(62); // Hook -> Agitation
addWhoosh(137); // Agitation -> Solution
addSuccessChime(150);
addWhoosh(207); // Solution -> Capsule
addClick(287, 980, 0.28); // Compress & Copy
addClick(337, 880, 0.26); // ChatGPT tab
addSuccessChime(355);
addWhoosh(397); // Capsule -> Improver
addClick(442, 1020, 0.26); // BYOK toggle
addClick(492, 960, 0.26); // Code preset
addClick(537, 1060, 0.26); // Concise preset
addSuccessChime(558);
addWhoosh(577); // Improver -> Radar
addClick(609, 940, 0.28); // Extension icon
addSuccessChime(680);
addWhoosh(717); // Radar -> Payoff & Closing
addSuccessChime(792);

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
console.log('Generated 30s 124 BPM audio:', targetPath, `${out.length} bytes`);
