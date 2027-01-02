/** Adds a scene without speech to the finished sound, with the same tune going on under it.
 * Usage: node splice.mjs <in.wav, 24 kHz mono 16 bit> <out.wav> <second it goes in> <beats of 0.3 s it lasts> */
import fs from "fs";
const [, , from, to, cut, beats] = process.argv;
const RATE = 24000, BEAT = 0.3, at = Math.round(+cut / BEAT), long = Math.round(+beats * BEAT * RATE);
const file = fs.readFileSync(from), start = file.indexOf("data") + 8;
const old = new Int16Array(file.buffer.slice(file.byteOffset + start, file.byteOffset + file.length - ((file.length - start) % 2)));
// The same plucked notes as voice.py, from the same beat.
const chords = [[261.6, 329.6, 392, 523.3], [196, 293.7, 392, 493.9], [220, 329.6, 440, 523.3], [174.6, 261.6, 349.2, 440]];
const tune = (first, last, begin, size) => {
  const out = new Float64Array(size);
  for (let i = first; i < last; i++) {
    const f = chords[Math.floor(i / 8) % 4][[0, 2, 1, 3, 2, 1, 3, 2][i % 8]] * (i % 8 ? 2 : 1), zero = Math.round(i * BEAT * RATE) - begin;
    for (let k = 0; k < 0.9 * RATE; k++) {
      const n = zero + k, t = k / RATE;
      if (n < 0 || n >= size) continue;
      const w = 2 * Math.PI * f * t;
      out[n] += (Math.sin(w) + 0.35 * Math.sin(2 * w) * Math.exp(-6 * t) + 0.12 * Math.sin(4 * w) * Math.exp(-14 * t)) * Math.exp(-3.2 * t) * Math.min(1, t / 0.006);
    }
  }
  return out;
};
const here = Math.round(at * BEAT * RATE);
// As loud as the tune is just before the cut, where nobody speaks.
const quiet = Math.round(0.6 * RATE), same = tune(at - 6, at, here - quiet, quiet);
let a = 0, b = 0;
for (let i = 0; i < quiet; i++) { a += old[here - quiet + i] ** 2; b += same[i] ** 2; }
const gain = Math.sqrt(a / b), bed = tune(at - 3, at + +beats + 1, here, long);
const out = new Int16Array(old.length + long);
out.set(old.subarray(0, here));
for (let i = 0; i < long; i++) out[here + i] = Math.round(bed[i] * gain);
out.set(old.subarray(here), here + long);
// A short blend at each join, so neither clicks.
for (let i = 0; i < 480; i++) { const p = i / 480; out[here + i] = Math.round(old[here + i] * (1 - p) + out[here + i] * p); }
const head = Buffer.from(file.subarray(0, start)); head.writeUInt32LE(start - 8 + out.length * 2, 4); head.writeUInt32LE(out.length * 2, start - 4);
fs.writeFileSync(to, Buffer.concat([head, Buffer.from(out.buffer)]));
console.log("gain", gain.toFixed(0), "seconds", (out.length / RATE).toFixed(2));
