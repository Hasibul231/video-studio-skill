#!/usr/bin/env node
// Voice-first for the HTML track: cut a voiceover the user already has into the per-scene files the rest of the pipeline expects,
// so capture.js, pace-check.js, mix-join.sh, qc.sh and cues-to-srt.js work exactly as if narrate.js had made the voice.
//
// Usage (from the project folder):
//   node <skill>/scripts/import-voice.js <voice.mp3|wav> --starts=0,5.17,15.27,... [--lang=en] [--script=narration/scenes.json]
//        [--scenes=s01,s02,...] [--floor=-35] [--min-pause=0.15] [--dry-run]
//
//   --starts     scene start times in seconds on the recording, first one usually 0. The last scene ends at the end of the file.
//                Take them from the mid-pauses that analyze-voice.py prints ("candidate scene starts").
//   --script     narration/scenes.json (the same file narrate.js reads: an array, scene sNN = index NN-1, keyed by language).
//                Its text becomes the caption sentences. Without it the cue sheets have one empty sentence per scene and
//                captions have no text: give the script, or run align-words.py on the slices.
//   --scenes     scene names, default s01, s02, ... (one per start)
//
// Writes  narration/final/<lang>/sNN.wav   mono 48 kHz 16-bit, the slice of the recording for that scene, no gain change
//         narration/cues/<lang>/sNN.json   {"sent":[{"text","t0","t1","est":true}],"total":seconds,"source":"import-voice"}
// total = the length of the slice, so the picture is built to the voice and "picture length equals voice length" holds.
// mix-join.sh normalises loudness itself; nothing is boosted here.
//
// How sentence times are found (honest limits): the speech span of each slice comes from ffmpeg silencedetect (first and last
// sound above --floor dB). Sentences from --script are spread over that span in proportion to their character count, with a
// short pause (0.25 s) allowed between sentences. That is an ESTIMATE, usually within about half a second mid-scene and exact
// at the span's ends. Every sentence carries "est": true. For word-level timing run align-words.py on the slices.
// Nothing is sent to any service; ffmpeg and ffprobe only.
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const args = process.argv.slice(2);
const flag = (n, d) => { const a = args.find((x) => x.startsWith('--' + n + '=')); return a ? a.slice(n.length + 3) : d; };
const has = (n) => args.includes('--' + n);
const die = (m) => { console.error(m); process.exit(2); };
const input = args.find((a) => !a.startsWith('--'));
if (!input) die('usage: import-voice.js <voice file> --starts=0,5.17,... [--lang=en] [--script=narration/scenes.json] [--scenes=s01,s02,...] [--dry-run]');
if (!fs.existsSync(input)) die('no such file: ' + input);
const lang = flag('lang', 'en');
const startsArg = flag('starts');
if (!startsArg) die('--starts is required (scene start seconds on the recording). Run analyze-voice.py first and pick them from its candidates.');
const starts = startsArg.split(',').map((s) => Number(s.trim()));
if (starts.some((s) => !Number.isFinite(s) || s < 0)) die('--starts must be non-negative numbers, comma separated');
for (let i = 1; i < starts.length; i++) if (starts[i] <= starts[i - 1]) die(`--starts must increase: ${starts[i - 1]} then ${starts[i]}`);
const names = flag('scenes') ? flag('scenes').split(',') : starts.map((_, i) => 's' + String(i + 1).padStart(2, '0'));
if (names.length !== starts.length) die(`${names.length} scene names for ${starts.length} starts`);
const floorDb = flag('floor', '-35'), minPause = flag('min-pause', '0.15');
const SR = 48000;

const run = (cmd, a) => spawnSync(cmd, a, { encoding: 'utf8', maxBuffer: 1 << 28 });
const probe = run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', input]);
const fileDur = parseFloat(probe.stdout);
if (!(fileDur > 0)) die('ffprobe could not read the duration of ' + input + ' (is ffmpeg installed, and is this an audio file?)');
if (starts[starts.length - 1] >= fileDur) die(`last start ${starts[starts.length - 1]} s is at or past the end of the file (${fileDur.toFixed(2)} s)`);

// same sentence rule as narrate.js, so caption sentences match what a generated voice would give
function splitSentences(text) {
  const out = [], re = /[\s\S]*?[.?!।॥]+["'”’)\]]*(?=\s|$)|[\s\S]+$/g;
  let m;
  while ((m = re.exec(text)) && m[0] !== '') { const t = m[0].trim(); if (t && /[\p{L}\p{N}]/u.test(t)) out.push(t); }
  return out;
}
let script = null;
if (flag('script')) {
  try { script = JSON.parse(fs.readFileSync(flag('script'), 'utf8')); } catch (e) { die('cannot read --script: ' + e.message); }
  if (!Array.isArray(script)) die('--script must be an array (one object per scene, keyed by language)');
}
const sceneText = (name) => {
  if (!script) return '';
  const i = Number(name.replace(/\D/g, '')) - 1, e = script[i];
  return e && typeof e[lang] === 'string' ? e[lang].trim() : '';
};

// speech span inside a slice: first sound and last sound above the floor
function speechSpan(file, dur) {
  const r = run('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-af', `silencedetect=noise=${floorDb}dB:d=${minPause}`, '-f', 'null', '-']);
  const st = [...r.stderr.matchAll(/silence_start: (-?[\d.]+)/g)].map((m) => Math.max(0, parseFloat(m[1])));
  const en = [...r.stderr.matchAll(/silence_end: (-?[\d.]+)/g)].map((m) => parseFloat(m[1]));
  let a = 0, b = dur;
  if (st.length && st[0] <= 0.02 && en.length) a = en[0];                        // silence at the very start ends at en[0]
  if (st.length && (st.length > en.length || Math.abs(en[en.length - 1] - dur) < 0.05)) b = st[st.length - 1]; // silence runs to the end
  if (!(b > a)) { a = 0; b = dur; }
  return [a, b];
}

const wd = `narration/final/${lang}`, cd = `narration/cues/${lang}`;
if (!has('dry-run')) { fs.mkdirSync(wd, { recursive: true }); fs.mkdirSync(cd, { recursive: true }); }
const r2 = (x) => Math.round(x * 100) / 100;
console.log(`${input}: ${fileDur.toFixed(2)} s, ${starts.length} scene(s), language ${lang}${has('dry-run') ? '  (dry run: nothing written)' : ''}`);
const tmpdir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'import-voice-'));
let warned = false;
try {
  starts.forEach((s, i) => {
    const e = i + 1 < starts.length ? starts[i + 1] : fileDur, dur = e - s, name = names[i];
    const out = has('dry-run') ? path.join(tmpdir, name + '.wav') : `${wd}/${name}.wav`;
    const c = run('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(s), '-t', dur.toFixed(4), '-i', input, '-ac', '1', '-ar', String(SR), '-c:a', 'pcm_s16le', out]);
    if (c.status !== 0) die(`ffmpeg failed for ${name}: ${c.stderr}`);
    const [a, b] = speechSpan(out, dur);
    const text = sceneText(name), sents = splitSentences(text);
    let sent;
    if (!sents.length) { sent = [{ text: '', t0: r2(a), t1: r2(b), est: true }]; if (!warned) { console.warn('note: no script text for some scenes, so their captions will be empty (give --script, or run align-words.py).'); warned = true; } }
    else {
      const gap = 0.25, span = Math.max(0.1, b - a - gap * (sents.length - 1)), total = sents.reduce((n, x) => n + x.length, 0);
      let t = a; sent = [];
      for (const x of sents) { const d = span * (x.length / total); sent.push({ text: x, t0: r2(t), t1: r2(t + d), est: true }); t += d + gap; }
    }
    const cues = { sent, total: r2(dur), source: 'import-voice' };
    if (!has('dry-run')) fs.writeFileSync(`${cd}/${name}.json`, JSON.stringify(cues, null, 1));
    console.log(`  ${name}: ${s.toFixed(2)}-${e.toFixed(2)} s (${dur.toFixed(2)} s), speech ${a.toFixed(2)}-${b.toFixed(2)}, ${sent.length} sentence(s)` + (has('dry-run') ? '' : ` -> ${out}, ${cd}/${name}.json`));
  });
} finally { fs.rmSync(tmpdir, { recursive: true, force: true }); }
console.log('Sentence times are estimates (character-weighted inside the detected speech). Next: build the picture to these cue sheets (CUES=narration/cues/' + lang + '/sNN.json), then pace-check.js, mix-join.sh and qc.sh as usual.');
