// Original synthesised music + SFX (no third-party material -> no licence issues).
// usage (from the project folder): node tools/gen-audio.mjs   -> public/audio/music.{wav,mp3}, public/audio/sfx/*.{wav,mp3}
//   The length and the lift points come from src/config/timeline.ts (VOICE_SECONDS and SCENE_DEFS), so a new voice only needs the
//   timeline updated. Override with env: VOICE_SECONDS, REVEAL_AT (music lifts for the brand reveal), FINALE_AT, FINAL_CHORD_AT, FADE_AT.
//   mp3 copies are made with ffmpeg when it is on PATH (the Remotion AudioTrack plays the .mp3 files).
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';

const SR = 44100;
const OUT = path.resolve('public/audio');
fs.mkdirSync(path.join(OUT, 'sfx'), {recursive: true});

const hash = (n) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const writeWav = (file, L, R = L) => {
  const n = L.length;
  const buf = Buffer.alloc(44 + n * 4);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + n * 4, 4);
  buf.write('WAVEfmt ', 8);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * 4, 28);
  buf.writeUInt16LE(4, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i++) {
    buf.writeInt16LE(Math.max(-1, Math.min(1, L[i])) * 32767, 44 + i * 4);
    buf.writeInt16LE(Math.max(-1, Math.min(1, R[i])) * 32767, 46 + i * 4);
  }
  fs.writeFileSync(file, buf);
};
const mono = (sec) => new Float32Array(Math.ceil(sec * SR));
const normalize = (a, peak = 0.8) => {
  let m = 0;
  for (const v of a) m = Math.max(m, Math.abs(v));
  if (m > 0) for (let i = 0; i < a.length; i++) a[i] *= peak / m;
  return a;
};
const addTone = (buf, t0, dur, freq, amp, {type = 'sine', attack = 0.005, decay = 0.2, sweepTo = null, harm = 0} = {}) => {
  const s0 = Math.floor(t0 * SR);
  const n = Math.floor(dur * SR);
  let ph = 0;
  for (let i = 0; i < n && s0 + i < buf.length; i++) {
    const t = i / SR;
    const f = sweepTo ? freq + (sweepTo - freq) * (t / dur) : freq;
    ph += (2 * Math.PI * f) / SR;
    let v = Math.sin(ph);
    if (type === 'tri') v = (2 / Math.PI) * Math.asin(Math.sin(ph));
    if (type === 'saw') v = (((ph / (2 * Math.PI)) % 1) * 2 - 1) * 0.6;
    if (harm) v += harm * Math.sin(ph * 2.76) * Math.exp(-t * 14);
    const env = Math.min(1, t / attack) * Math.exp(-t / decay) * Math.min(1, (dur - t) / 0.02);
    buf[s0 + i] += v * amp * env;
  }
};
const addNoise = (buf, t0, dur, amp, {hp = 0.0, lp = 1.0, decay = 0.05, seed = 1} = {}) => {
  const s0 = Math.floor(t0 * SR);
  const n = Math.floor(dur * SR);
  let lo = 0;
  let prev = 0;
  for (let i = 0; i < n && s0 + i < buf.length; i++) {
    const w = hash(seed * 1000 + i) * 2 - 1;
    lo += (w - lo) * lp;
    const hpv = lo - prev;
    prev += (lo - prev) * (1 - hp);
    buf[s0 + i] += (hp > 0 ? hpv : lo) * amp * Math.exp(-(i / SR) / decay);
  }
};

/* --------------------------------- SFX --------------------------------- */
const sfx = {};
{
  const b = mono(1.8);
  let t = 0.02;
  let k = 0;
  while (t < 1.65) {
    addNoise(b, t, 0.03, 0.7, {hp: 0.85, lp: 0.9, decay: 0.008, seed: ++k});
    addTone(b, t, 0.03, 1900 + hash(k) * 600, 0.18, {decay: 0.008});
    t += 0.07 + hash(k * 3) * 0.1;
  }
  sfx.type = b;
}
{
  const b = mono(0.9);
  addTone(b, 0, 0.5, 1175, 0.5, {decay: 0.12, harm: 0.25});
  addTone(b, 0.13, 0.6, 1568, 0.5, {decay: 0.18, harm: 0.25});
  sfx.notify = b;
}
{
  const b = mono(0.25);
  addNoise(b, 0, 0.02, 0.8, {hp: 0.8, lp: 0.9, decay: 0.006, seed: 7});
  addTone(b, 0, 0.05, 1400, 0.3, {decay: 0.012});
  sfx.click = b;
}
{
  const b = mono(1.3);
  const n = b.length;
  let lo = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const p = t / 1.3;
    const env = Math.sin(Math.PI * p) ** 2;
    const f = 0.02 + 0.5 * p * p;
    lo += ((hash(i) * 2 - 1) - lo) * f;
    b[i] = lo * env * 1.4;
  }
  sfx.whoosh = b;
}
{
  const b = mono(0.7);
  for (let k = 0; k < 9; k++) addNoise(b, k * 0.045 + hash(k) * 0.02, 0.05, 0.25, {hp: 0.7, lp: 0.6, decay: 0.02, seed: 11 + k});
  sfx.paper = b;
}
{
  const b = mono(1.4);
  [784, 988, 1175].forEach((f, i) => addTone(b, i * 0.14, 0.9, f, 0.4, {decay: 0.3, harm: 0.2}));
  sfx.calendar = b;
}
{
  const b = mono(1.8);
  [523, 659, 784, 1047].forEach((f, i) => addTone(b, i * 0.09, 1.3, f, 0.33, {decay: 0.4, harm: 0.2}));
  addNoise(b, 0.3, 0.5, 0.03, {hp: 0.95, lp: 1, decay: 0.2, seed: 5});
  sfx.success = b;
}
{
  const b = mono(0.9);
  addTone(b, 0, 0.3, 140, 0.9, {decay: 0.08, sweepTo: 70});
  addNoise(b, 0.0, 0.03, 0.6, {hp: 0.6, lp: 0.5, decay: 0.01, seed: 21});
  addTone(b, 0.22, 0.2, 2400, 0.25, {decay: 0.015, harm: 0.5});
  addNoise(b, 0.22, 0.02, 0.5, {hp: 0.9, lp: 0.9, decay: 0.006, seed: 22});
  sfx.lock = b;
}
{
  const b = mono(3.2);
  addTone(b, 0, 2.5, 300, 0.12, {type: 'tri', attack: 1.2, decay: 1.2, sweepTo: 1500});
  [1047, 1319, 1568].forEach((f, i) => addTone(b, 1.0 + i * 0.06, 2.0, f, 0.28, {decay: 0.7, harm: 0.25}));
  addTone(b, 1.0, 1.6, 131, 0.35, {decay: 0.6});
  sfx.logo = b;
}
{
  const b = mono(2.0);
  addTone(b, 0, 1.6, 90, 0.8, {decay: 0.5, sweepTo: 35});
  addNoise(b, 0, 1.2, 0.07, {lp: 0.08, decay: 0.5, seed: 31});
  sfx.pulse = b;
}
{
  const b = mono(0.8);
  addTone(b, 0, 0.7, 1319, 0.45, {decay: 0.2, harm: 0.3});
  sfx.ping = b;
}
for (const [name, buf] of Object.entries(sfx)) writeWav(path.join(OUT, 'sfx', `${name}.wav`), normalize(buf, 0.75));

/* -------------------------------- MUSIC -------------------------------- */
const readTimeline = () => {
  try {
    const tl = fs.readFileSync(path.resolve('src/config/timeline.ts'), 'utf8');
    const m = /VOICE_SECONDS\s*=\s*([\d.]+)/.exec(tl);
    const starts = [...tl.matchAll(/start:\s*([\d.]+)\s*\}/g)].map((x) => Number(x[1]));
    return {dur: m ? Number(m[1]) : undefined, starts};
  } catch {
    return {dur: undefined, starts: []};
  }
};
const TL = readTimeline();
const DUR = Number(process.env.VOICE_SECONDS) || TL.dur || 207.386;
if (!process.env.VOICE_SECONDS && !TL.dur) console.warn('warning: no src/config/timeline.ts found, using the example length 207.386 s. Set VOICE_SECONDS.');
const nS = TL.starts.length;
// lift points: the brand reveal (scene 8 in the example), the start of the closing scenes, the last scene, and the fade-out
const REVEAL_AT = Number(process.env.REVEAL_AT) || (nS > 8 ? TL.starts[7] : 61.3);
const FINALE_AT = Number(process.env.FINALE_AT) || (nS > 2 ? TL.starts[nS - 2] : DUR - 12);
const FINAL_CHORD_AT = Number(process.env.FINAL_CHORD_AT) || (nS > 1 ? TL.starts[nS - 1] : DUR - 6);
const FADE_AT = Number(process.env.FADE_AT) || Math.max(FINAL_CHORD_AT, DUR - 3.4);
const N = Math.ceil((DUR + 1) * SR);
const L = new Float32Array(N);
const R = new Float32Array(N);
const arpBuf = new Float32Array(N);
const bpm = 72;
const beat = 60 / bpm;
const bar = beat * 4;
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
// progression: Am F C G (midi roots + triads)
const CH = [
  {root: 45, notes: [57, 60, 64]},
  {root: 41, notes: [53, 57, 60]},
  {root: 48, notes: [60, 64, 67]},
  {root: 43, notes: [55, 59, 62]},
];
// energy per section (seconds): pad, arp, drums, bass
const section = (t) => {
  // soft ambient bed: no drums, no noise; a little more warmth at the brand reveal and the finale
  if (t < 6) return {pad: 0.8, arp: 0.0, drum: 0, bass: 0.2};
  if (t < REVEAL_AT) return {pad: 1.0, arp: 0.12, drum: 0, bass: 0.25};
  if (t < REVEAL_AT + 16.7) return {pad: 1.15, arp: 0.35, drum: 0, bass: 0.4};
  if (t < FINALE_AT) return {pad: 1.0, arp: 0.22, drum: 0, bass: 0.3};
  return {pad: 1.1, arp: 0.18, drum: 0.0, bass: 0.25};
};
const addTo = (buf, t0, dur, fn) => {
  const s0 = Math.floor(t0 * SR);
  const n = Math.floor(dur * SR);
  for (let i = 0; i < n && s0 + i < buf.length; i++) buf[s0 + i] += fn(i / SR);
};
const barCount = Math.ceil(DUR / bar);
for (let b = 0; b < barCount; b++) {
  const t0 = b * bar;
  const sec = section(t0);
  const final = t0 >= FINAL_CHORD_AT;
  const chord = final ? {root: 48, notes: [60, 64, 67, 72]} : CH[b % 4];
  const padAmp = 0.03 * sec.pad;
  chord.notes.forEach((m, k) => {
    const f = mtof(m);
    const pan = (k - 1) * 0.25;
    addTo(L, t0, bar + 1.0, (t) => {
      const env = Math.min(1, t / 0.7) * Math.min(1, (bar + 1.0 - t) / 0.9);
      const v = (Math.sin(2 * Math.PI * f * t) + 0.5 * Math.sin(2 * Math.PI * f * 1.004 * t) + 0.25 * Math.sin(2 * Math.PI * f * 2 * t)) * padAmp * env;
      return v * (1 - pan * 0.5);
    });
    addTo(R, t0, bar + 1.0, (t) => {
      const env = Math.min(1, t / 0.7) * Math.min(1, (bar + 1.0 - t) / 0.9);
      const v = (Math.sin(2 * Math.PI * f * t) + 0.5 * Math.sin(2 * Math.PI * f * 0.996 * t) + 0.25 * Math.sin(2 * Math.PI * f * 2 * t)) * padAmp * env;
      return v * (1 + pan * 0.5);
    });
  });
  // bass: root on 1 and the "and" of 3
  [0, 2.5].forEach((bt) => {
    const f = mtof(chord.root - 12);
    addTo(L, t0 + bt * beat, beat * 1.6, (t) => Math.sin(2 * Math.PI * f * t) * 0.1 * sec.bass * Math.exp(-t * 2.2) * Math.min(1, t / 0.01));
    addTo(R, t0 + bt * beat, beat * 1.6, (t) => Math.sin(2 * Math.PI * f * t) * 0.1 * sec.bass * Math.exp(-t * 2.2) * Math.min(1, t / 0.01));
  });
  // arp (8th notes)
  const pattern = [0, 1, 2, 1, 2, 3, 2, 1];
  for (let e = 0; e < 8; e++) {
    const th = t0 + e * beat * 0.5;
    if (sec.arp <= 0 || e % 2 === 1) continue;
    const idx = pattern[e] % chord.notes.length;
    const f = mtof(chord.notes[idx] + 12);
    addTo(arpBuf, th, 1.0, (t) => Math.sin(2 * Math.PI * f * t) * 0.06 * sec.arp * Math.exp(-t * 4.5) * Math.min(1, t / 0.03));
  }
  // drums
  if (sec.drum > 0) {
    for (let k = 0; k < 4; k++) {
      const tk = t0 + k * beat;
      addTo(L, tk, 0.3, (t) => Math.sin(2 * Math.PI * (50 + 90 * Math.exp(-t * 30)) * t) * 0.3 * sec.drum * Math.exp(-t * 11));
      addTo(R, tk, 0.3, (t) => Math.sin(2 * Math.PI * (50 + 90 * Math.exp(-t * 30)) * t) * 0.3 * sec.drum * Math.exp(-t * 11));
      const th = tk + beat * 0.5;
      addTo(L, th, 0.06, (t) => (hash(Math.floor((th + t) * SR)) * 2 - 1) * 0.05 * sec.drum * Math.exp(-t * 80));
      addTo(R, th, 0.06, (t) => (hash(Math.floor((th + t) * SR) + 9) * 2 - 1) * 0.05 * sec.drum * Math.exp(-t * 80));
      if (k === 1 || k === 3) {
        addTo(L, tk, 0.18, (t) => (hash(Math.floor((tk + t) * SR) + 3) * 2 - 1) * 0.09 * sec.drum * Math.exp(-t * 28));
        addTo(R, tk, 0.18, (t) => (hash(Math.floor((tk + t) * SR) + 5) * 2 - 1) * 0.09 * sec.drum * Math.exp(-t * 28));
      }
    }
  }
}
// ping-pong delay on the arp
const dl = Math.floor(beat * 0.75 * SR);
for (let i = 0; i < N; i++) {
  const d1 = i >= dl ? arpBuf[i - dl] : 0;
  const d2 = i >= dl * 2 ? arpBuf[i - dl * 2] : 0;
  L[i] += arpBuf[i] * 0.7 + d2 * 0.28;
  R[i] += arpBuf[i] * 0.7 + d1 * 0.32;
}
// brand-reveal riser into 59s, and final resolution swell/fade
for (let i = 0; i < N; i++) {
  const t = i / SR;
  let g = 1;
  if (t < 1.5) g *= t / 1.5; // fade in
  if (t > FADE_AT) g *= Math.max(0, 1 - (t - FADE_AT) / (DUR - FADE_AT + 0.8)) ** 1.5;
  L[i] *= g;
  R[i] *= g;
}
for (const ch of [L, R]) { let y = 0, z = 0; for (let i = 0; i < N; i++) { y += (ch[i] - y) * 0.16; z += (y - z) * 0.16; ch[i] = z; } }
normalize(L, 0.85);
normalize(R, 0.85);
writeWav(path.join(OUT, 'music.wav'), L.subarray(0, Math.ceil(DUR * SR)), R.subarray(0, Math.ceil(DUR * SR)));
console.log(`audio generated: ${DUR.toFixed(2)} s, reveal at ${REVEAL_AT} s, finale at ${FINALE_AT} s, final chord at ${FINAL_CHORD_AT} s`);
// the Remotion AudioTrack plays mp3: convert when ffmpeg is available
if (spawnSync('ffmpeg', ['-version']).status === 0) {
  const files = [path.join(OUT, 'music.wav'), ...fs.readdirSync(path.join(OUT, 'sfx')).filter((f) => f.endsWith('.wav')).map((f) => path.join(OUT, 'sfx', f))];
  for (const f of files) spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', f, '-c:a', 'libmp3lame', '-b:a', '192k', f.replace(/\.wav$/, '.mp3')]);
  console.log(`converted ${files.length} files to mp3`);
} else console.warn('ffmpeg not found: convert the .wav files to .mp3 yourself (libmp3lame) before rendering');
