/**
 * Writes placeholder sound effects to assets/sounds/*.wav, using plain synthesis (sine tones and
 * noise), so the app has sounds to play. Replace them with licensed or recorded sounds later:
 * keep the same file names and nothing else needs to change.
 *
 *   npx tsx scripts/make-sounds.ts
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const RATE = 22050;

type Segment = Float32Array;

const silence = (ms: number): Segment => new Float32Array(Math.round((ms / 1000) * RATE));

// A sine tone that glides from one pitch to another, with a quick attack and a smooth decay.
function tone(fromHz: number, toHz: number, ms: number, volume = 0.4): Segment {
  const n = Math.round((ms / 1000) * RATE);
  const out = new Float32Array(n);
  let phase = 0;
  for (let i = 0; i < n; i++) {
    const t = i / n;
    const hz = fromHz + (toHz - fromHz) * t;
    phase += (2 * Math.PI * hz) / RATE;
    const attack = Math.min(1, i / (RATE * 0.005));
    const decay = Math.pow(1 - t, 2);
    out[i] = Math.sin(phase) * volume * attack * decay;
  }
  return out;
}

// A very soft, dark "swish" for the card flip: noise smoothed twice so only the low rumble is
// left, faded in and out slowly, and scaled so its loudest point is `peak`.
function swish(ms: number, peak = 0.14): Segment {
  const n = Math.round((ms / 1000) * RATE);
  const out = new Float32Array(n);
  let low1 = 0;
  let low2 = 0;
  let seed = 12345;
  let max = 0;
  for (let i = 0; i < n; i++) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const noise = (seed / 0xffffffff) * 2 - 1;
    low1 += 0.07 * (noise - low1);
    low2 += 0.07 * (low1 - low2);
    const t = i / n;
    out[i] = low2 * Math.pow(Math.sin(Math.PI * t), 2); // slow fade in and out, no click
    max = Math.max(max, Math.abs(out[i]));
  }
  return out.map((v) => (v / max) * peak);
}

const join_ = (...parts: Segment[]): Segment => {
  const out = new Float32Array(parts.reduce((sum, p) => sum + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
};

function wav(samples: Segment): Buffer {
  const data = Buffer.alloc(samples.length * 2);
  samples.forEach((s, i) =>
    data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, s)) * 32767), i * 2),
  );
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + data.length, 4);
  header.write('WAVEfmt ', 8);
  header.writeUInt32LE(16, 16); // fmt chunk size
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(1, 22); // mono
  header.writeUInt32LE(RATE, 24);
  header.writeUInt32LE(RATE * 2, 28); // byte rate
  header.writeUInt16LE(2, 32); // block align
  header.writeUInt16LE(16, 34); // bits per sample
  header.write('data', 36);
  header.writeUInt32LE(data.length, 40);
  return Buffer.concat([header, data]);
}

const sounds: Record<string, Segment> = {
  // Two quick "chomps" for adding a word.
  eat: join_(tone(520, 240, 110), silence(40), tone(460, 200, 130)),
  flip: swish(260),
  hard: tone(230, 170, 260, 0.35),
  good: join_(tone(440, 440, 90), tone(554, 554, 170)),
  easy: join_(tone(523, 523, 80), tone(659, 659, 80), tone(784, 784, 170)),
  goal: join_(tone(523, 523, 90), tone(659, 659, 90), tone(784, 784, 90), tone(1047, 1047, 280)),
};

const dir = join(__dirname, '..', 'assets', 'sounds');
mkdirSync(dir, { recursive: true });
for (const [name, samples] of Object.entries(sounds)) {
  writeFileSync(join(dir, `${name}.wav`), wav(samples));
  console.log(`${name}.wav  ${(samples.length / RATE).toFixed(2)} s`);
}
