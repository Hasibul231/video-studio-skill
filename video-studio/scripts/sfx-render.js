#!/usr/bin/env node
// Offline sound-effects renderer: turns the cue list that capture.js writes (<scene>-<lang>.sfx.json, made by
// K.sfx(t, name) calls in the scene) into one mono 48 kHz WAV per scene, exactly `total` seconds long.
// mix-join.sh picks up out/sfx/<scene>-<lang>.wav automatically (and mixes it 3 dB under the voice).
//
// Usage (from the project folder, where `npm i tone` was run; setup.sh does that):
//   node scripts/sfx-render.js [out/motion/s01-en.sfx.json | out/motion] [--out=out/sfx]
//   no argument = every *.sfx.json in out/motion.   A folder = every *.sfx.json inside it.
//
// Input : {"total": 23.4, "sfx": [{"t": 1.2, "name": "pop"}, {"t": 5, "name": "riser", "dur": 1.5, "gain": -3}]}
//   optional extras per cue: gain (dB, default 0), pitch (ratio, default 1), dur (seconds; riser and swell, default 1.2 and 0.9),
//   haptic: true (adds a short 62 Hz press under the sound, for impacts and landings)
// Names : tick click pop whoosh chime thump riser slam lock ping hit whip sparkle type boom swell snap sweepdown.
//   For `riser` and `swell`, t is where the rise starts (the beat it leads to is at t + dur).
//   An unknown name prints a warning and plays a soft tick instead (never a crash).
// How   : Tone.Offline inside headless Chrome (Playwright, same CHROME_CHANNEL rule as capture.js). Math.random is
//   seeded, so the noise is the same on every run. (Chrome's float maths can still flip a few 16-bit samples by one
//   step between runs, which is inaudible, so do not compare the files by hash.) Cues are summed and limited in the
//   graph, then soft-limited so the peak stays under -3 dBFS. The sounds are plain synthesised UI sounds, not samples.
const fs = require('fs');
const path = require('path');
const paths = [process.cwd(), __dirname]; // project's own copies first, like capture.js
const need = (id, hint) => { try { return require.resolve(id, { paths }); } catch { console.error(`${id.split('/')[0]} not found in ${process.cwd()}: run  ${hint}`); process.exit(1); } };
const { chromium } = require(need('playwright', 'npm i -D playwright'));
const toneJs = path.join(path.dirname(need('tone/package.json', 'npm i tone')), 'build', 'Tone.js');
const SR = 48000, CEIL = 0.667; // 0.667 = -3.5 dBFS, a safety margin under the -3 dBFS limit

// Runs inside the page. Everything it needs is defined here (it is serialised and sent to Chrome).
function inPage({ cues, total, SR }) {
  let a = 12345; // mulberry32: deterministic noise
  Math.random = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const unknown = new Set();
  return Tone.Offline(() => {
    const bus = new Tone.Gain(1), lim = new Tone.Limiter(-5); bus.chain(lim, Tone.getDestination());
    // building blocks: an enveloped oscillator (a = attack s, d = decay s, g = level) and an enveloped filtered noise
    const env = (t, a, d, g, dest) => { const n = new Tone.Gain(0).connect(dest); n.gain.setValueAtTime(0, t); n.gain.linearRampToValueAtTime(g, t + a); n.gain.exponentialRampToValueAtTime(0.0001, t + a + d); return n; };
    const osc = (type, f0, f1, t, a, d, g, dest) => { const o = new Tone.Oscillator(f0, type); o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + a + d); o.connect(env(t, a, d, g, dest)); o.start(t).stop(t + a + d + 0.05); };
    const noise = (type, filt, f0, f1, q, t, a, d, g, dest) => { const n = new Tone.Noise(type), f = new Tone.Filter(f0, filt, -12); f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + a + d); n.chain(f, env(t, a, d, g, dest)); n.start(t).stop(t + a + d + 0.05); };
    // the vocabulary: each sound is (start time, destination node, pitch ratio, cue). Peaks are about -10 dBFS alone.
    const S = {
      tick: (t, d, p) => osc('triangle', 2400 * p, 2000 * p, t, 0.001, 0.03, 0.3, d),
      click: (t, d, p) => { noise('white', 'bandpass', 3200 * p, 3000 * p, 1.2, t, 0.0005, 0.012, 0.3, d); osc('sine', 1500 * p, 900 * p, t, 0.001, 0.02, 0.2, d); osc('sine', 60, 55, t, 0.004, 0.1, 0.3, d); },
      pop: (t, d, p) => osc('sine', 350 * p, 950 * p, t, 0.003, 0.09, 0.45, d),
      whoosh: (t, d, p) => noise('pink', 'bandpass', 500 * p, 4000 * p, 0.9, t, 0.18, 0.32, 2.0, d),
      chime: (t, d, p) => [[880, 0], [1318.5, 0.09], [1760, 0.18]].forEach(([f, o]) => { osc('sine', f * p, f * p, t + o, 0.005, 1.0, 0.18, d); osc('sine', f * p * 2.756, f * p * 2.756, t + o, 0.003, 0.35, 0.04, d); }),
      thump: (t, d, p) => { osc('sine', 120 * p, 42 * p, t, 0.004, 0.28, 0.55, d); noise('brown', 'lowpass', 400, 120, 0.7, t, 0.002, 0.08, 0.2, d); },
      riser: (t, d, p, c) => { const L = c.dur || 1.2; noise('pink', 'bandpass', 250 * p, 6000 * p, 1.5, t, L, 0.05, 1.2, d); osc('triangle', 180 * p, 720 * p, t, L, 0.05, 0.15, d); },
      slam: (t, d, p) => { osc('sine', 95 * p, 32 * p, t, 0.002, 0.45, 0.45, d); osc('triangle', 180 * p, 70 * p, t, 0.001, 0.12, 0.12, d); noise('white', 'lowpass', 3500, 600, 0.7, t, 0.001, 0.09, 0.2, d); },
      lock: (t, d, p) => { osc('sine', 196 * p, 196 * p, t, 0.02, 0.45, 0.3, d); osc('sine', 147 * p, 147 * p, t + 0.11, 0.02, 0.6, 0.3, d); osc('sine', 392 * p, 392 * p, t + 0.06, 0.02, 0.3, 0.05, d); },
      ping: (t, d, p) => { osc('sine', 1976 * p, 1976 * p, t, 0.003, 0.45, 0.26, d); osc('sine', 3952 * p, 3952 * p, t, 0.003, 0.15, 0.05, d); },
      // energetic motion sounds: hit (impact), whip (fast swipe), sparkle (rising glints), type (key tick),
      // boom (deep drop), swell (soft rise to a beat), snap (finger snap), sweepdown (descending glide, e.g. rewind)
      hit: (t, d, p) => { osc('sine', 150 * p, 45 * p, t, 0.002, 0.2, 0.55, d); noise('white', 'bandpass', 2200 * p, 900, 0.8, t, 0.001, 0.06, 0.35, d); osc('triangle', 320 * p, 120 * p, t, 0.001, 0.07, 0.15, d); },
      whip: (t, d, p) => { noise('white', 'bandpass', 700 * p, 6500 * p, 1.4, t, 0.07, 0.13, 1.6, d); osc('sine', 400 * p, 1600 * p, t, 0.06, 0.1, 0.07, d); },
      sparkle: (t, d, p) => [1568, 1976, 2349, 2637, 3136].forEach((f, i) => osc('sine', f * p, f * p, t + i * 0.045, 0.002, 0.3, 0.12, d)),
      type: (t, d, p) => { noise('white', 'bandpass', 4200 * p, 3600 * p, 2, t, 0.0004, 0.008, 0.35, d); osc('square', 1900 * p, 1400 * p, t, 0.0005, 0.012, 0.05, d); },
      boom: (t, d, p) => { osc('sine', 70 * p, 26 * p, t, 0.004, 0.9, 0.6, d); noise('brown', 'lowpass', 600, 80, 0.7, t, 0.002, 0.5, 0.3, d); },
      swell: (t, d, p, c) => { const L = c.dur || 0.9; osc('sine', 220 * p, 330 * p, t, L, 0.08, 0.2, d); osc('sine', 221.5 * p, 331.5 * p, t, L, 0.08, 0.2, d); osc('sine', 440 * p, 660 * p, t, L, 0.08, 0.06, d); },
      snap: (t, d, p) => { noise('white', 'bandpass', 2600 * p, 2000 * p, 1.6, t, 0.0005, 0.03, 0.5, d); osc('sine', 900 * p, 500 * p, t, 0.001, 0.035, 0.18, d); },
      sweepdown: (t, d, p) => { noise('pink', 'bandpass', 5000 * p, 300 * p, 1.1, t, 0.04, 0.3, 1.2, d); osc('triangle', 900 * p, 180 * p, t, 0.02, 0.3, 0.1, d); },
    };
    for (const c of cues) {
      if (!S[c.name]) unknown.add(c.name);
      const known = !!S[c.name], dest = new Tone.Gain(Math.pow(10, ((c.gain || 0) - (known ? 0 : 6)) / 20)).connect(bus);
      (known ? S[c.name] : S.tick)(c.t, dest, c.pitch || 1, c);
      // haptic: a short low-frequency press under the sound, so a landing is felt as well as heard (cue option haptic: true)
      if (c.haptic) osc('sine', 62, 38, c.t, 0.003, 0.14, 0.38, dest);
    }
  }, total, 1, SR).then((buf) => {
    const x = new Uint8Array(buf.getChannelData(0).buffer.slice(0)); let s = '';
    for (let i = 0; i < x.length; i += 0x8000) s += String.fromCharCode.apply(null, x.subarray(i, i + 0x8000));
    return { b64: btoa(s), unknown: [...unknown] };
  });
}

// soft limiter (linear below 0.5, tanh knee up to CEIL), exact length, 10 ms end fade, 16-bit WAV
function toWav(f32, n) {
  const pcm = Buffer.alloc(44 + n * 2), fade = Math.round(0.01 * SR); let peak = 0;
  for (let i = 0; i < n; i++) {
    let v = i < f32.length ? f32[i] : 0; const m = Math.abs(v);
    if (m > 0.5) v = Math.sign(v) * (0.5 + (CEIL - 0.5) * Math.tanh((m - 0.5) / (CEIL - 0.5)));
    if (n - i <= fade) v *= (n - i) / fade;
    peak = Math.max(peak, Math.abs(v)); pcm.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), 44 + i * 2);
  }
  pcm.write('RIFF', 0); pcm.writeUInt32LE(36 + n * 2, 4); pcm.write('WAVEfmt ', 8); pcm.writeUInt32LE(16, 16); pcm.writeUInt16LE(1, 20); pcm.writeUInt16LE(1, 22);
  pcm.writeUInt32LE(SR, 24); pcm.writeUInt32LE(SR * 2, 28); pcm.writeUInt16LE(2, 32); pcm.writeUInt16LE(16, 34); pcm.write('data', 36); pcm.writeUInt32LE(n * 2, 40);
  return { pcm, peak };
}

(async () => {
  const args = process.argv.slice(2), pos = args.filter((a) => !a.startsWith('--'));
  const outDir = (args.find((a) => a.startsWith('--out=')) || '').slice(6) || 'out/sfx';
  const src = pos[0] || 'out/motion';
  if (!fs.existsSync(src)) { console.error(`not found: ${src}  (usage: node scripts/sfx-render.js <file.sfx.json | folder> [--out=out/sfx])`); process.exit(2); }
  const files = fs.statSync(src).isDirectory() ? fs.readdirSync(src).filter((f) => f.endsWith('.sfx.json')).sort().map((f) => path.join(src, f)) : [src];
  if (!files.length) { console.error(`no *.sfx.json in ${src}: render the scene with capture.js first`); process.exit(2); }
  fs.mkdirSync(outDir, { recursive: true });
  const channel = process.env.CHROME_CHANNEL === undefined ? 'chrome' : process.env.CHROME_CHANNEL;
  const browser = await chromium.launch(channel ? { channel, headless: true } : { headless: true });
  let failed = 0;
  for (const f of files) {
    try {
      const j = JSON.parse(fs.readFileSync(f, 'utf8')), total = Number(j.total);
      if (!(total > 0)) throw new Error('"total" must be a number of seconds above 0');
      const cues = (j.sfx || []).filter((c) => { const ok = c && Number.isFinite(c.t) && c.t >= 0 && c.t < total; if (!ok) console.warn(`warning ${f}: skipped cue outside 0..${total} s: ${JSON.stringify(c)}`); return ok; })
        .sort((p, q) => p.t - q.t);
      const page = await browser.newPage(); // fresh page per file: no state shared between renders
      await page.setContent('<!doctype html><title>sfx</title>'); await page.addScriptTag({ path: toneJs });
      const r = await page.evaluate(inPage, { cues, total, SR });
      await page.close();
      for (const u of r.unknown) console.warn(`warning ${f}: unknown sound "${u}", using a soft tick (known: tick click pop whoosh chime thump riser slam lock ping hit whip sparkle type boom swell snap sweepdown)`);
      const raw = Buffer.from(r.b64, 'base64'), { pcm, peak } = toWav(new Float32Array(raw.buffer, raw.byteOffset, raw.length / 4), Math.round(total * SR));
      const out = path.join(outDir, path.basename(f).replace(/\.sfx\.json$|\.json$/, '') + '.wav'); fs.writeFileSync(out, pcm);
      console.log(`${out}  ${total.toFixed(2)} s  ${cues.length} cues  ${peak ? 'peak ' + (20 * Math.log10(peak)).toFixed(1) + ' dBFS' : 'silent (no cues)'}`);
    } catch (e) { failed++; console.error(`failed ${f}: ${e.message.split('\n')[0]}`); }
  }
  await browser.close(); process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e.message); process.exit(1); });
