#!/usr/bin/env node
// Pace and pause check for cue sheets (narration/cues/<lang>/sNN.json, written by align-words.py or narrate.js).
//
//   node scripts/pace-check.js <file.json | folder> [more...] [--style=calm|promo] [--strict]
//
// Per scene it reports: speaking rate (words per second while speaking), the gaps between sentences, the lead-in
// before the first word, the tail after the last word, and how many words were interpolated (not heard).
// Each line ends with OK, WARN or FAIL. A FAIL means the voice will sound rushed, cut or dropped, so fix the script
// or the timing before the picture is built. Exit code 1 when any FAIL is found (with --strict, WARN fails too).
// The thresholds come from references/pacing-and-flow.md; they are rules of thumb, not measured by listening.
const fs = require('fs');
const path = require('path');

const args = process.argv.slice(2);
const proj = (() => { try { return require('./lib/project.js').read(); } catch { return null; } })();
// style: --style=, else PACE_STYLE, else the project's pace from intake, else calm
const style = (args.find((a) => a.startsWith('--style=')) || '').slice('--style='.length) || process.env.PACE_STYLE || (proj && proj.pace) || 'calm';
const strict = args.includes('--strict');
const RULES = {
  calm:  { wps: [1.7, 2.3], wpsFail: 2.6, gap: [0.5, 1.0], gapFail: 2.5, lead: 0.5, tail: 0.8 },
  promo: { wps: [2.0, 2.7], wpsFail: 2.8, gap: [0.35, 1.0], gapFail: 2.5, lead: 0.4, tail: 0.5 },
}[style];
if (!RULES) { console.error(`unknown --style=${style} (use calm or promo)`); process.exit(2); }

const inputs = args.filter((a) => !a.startsWith('--'));
if (!inputs.length) { console.error('usage: node scripts/pace-check.js <file-or-folder>... [--style=calm|promo] [--strict]'); process.exit(2); }

const files = [];
for (const p of inputs) {
  if (!fs.existsSync(p)) { console.error(`not found: ${p}`); process.exit(2); }
  if (fs.statSync(p).isDirectory()) {
    for (const f of fs.readdirSync(p).sort()) if (f.endsWith('.json')) files.push(path.join(p, f));
  } else files.push(p);
}
if (!files.length) { console.error('no .json cue sheets found'); process.exit(2); }

let fails = 0, warns = 0;
const fmt = (x, d = 2) => (x === null || x === undefined || Number.isNaN(x) ? '-' : x.toFixed(d));
console.log(`style: ${style}   rules: words/s ${RULES.wps[0]}-${RULES.wps[1]} (fail >${RULES.wpsFail}), gaps ${RULES.gap[0]}-${RULES.gap[1]} s (fail >${RULES.gapFail}), lead >= ${RULES.lead} s, tail >= ${RULES.tail} s`);
console.log('scene                 words  speak_s  wps   gaps min/max  lead  tail  interp  verdict');

for (const f of files) {
  const cue = JSON.parse(fs.readFileSync(f, 'utf8'));
  const sent = (cue.sent || []).filter((s) => Number.isFinite(s.t0) && Number.isFinite(s.t1));
  const issues = [];
  const name = path.basename(f);
  if (!sent.length) { console.log(`${name.padEnd(21)} no sentences`); fails++; continue; }

  const words = sent.reduce((n, s) => n + s.text.split(/\s+/).filter(Boolean).length, 0);
  const speak = sent[sent.length - 1].t1 - sent[0].t0;
  const wps = speak > 0 ? words / speak : NaN;
  const gaps = sent.slice(1).map((s, i) => s.t0 - sent[i].t1);
  const gMin = gaps.length ? Math.min(...gaps) : NaN, gMax = gaps.length ? Math.max(...gaps) : NaN;
  const lead = sent[0].t0;
  const tail = (Number.isFinite(cue.total) ? cue.total : sent[sent.length - 1].t1) - sent[sent.length - 1].t1;
  const interp = (cue.words || []).filter((w) => w.est).length;

  // speaking rate
  if (wps > RULES.wpsFail) issues.push(['FAIL', `rushed: ${fmt(wps)} words/s (max ${RULES.wpsFail}); shorten the script, do not speed the voice`]);
  else if (wps < RULES.wps[0] || wps > RULES.wps[1]) issues.push(['WARN', `pace ${fmt(wps)} words/s is outside ${RULES.wps[0]}-${RULES.wps[1]}`]);

  // sentence gaps: too long reads as a dropped line, too short as a run-on
  sent.slice(1).forEach((s, i) => {
    const g = gaps[i];
    if (g > RULES.gapFail) issues.push(['FAIL', `sudden silence of ${fmt(g)} s before "${s.text.slice(0, 40)}"`]);
    else if (g < RULES.gap[0]) issues.push(['WARN', `tight gap ${fmt(g)} s before "${s.text.slice(0, 40)}" (sentences run together)`]);
    else if (g > RULES.gap[1]) issues.push(['WARN', `long gap ${fmt(g)} s before "${s.text.slice(0, 40)}" (keep only if it is a deliberate beat)`]);
  });
  // gaps should be steady inside a scene: one outlier reads as a glitch
  if (gaps.length >= 3) {
    const med = [...gaps].sort((a, b) => a - b)[Math.floor(gaps.length / 2)];
    gaps.forEach((g, i) => { if (Math.abs(g - med) > 0.8 && g <= RULES.gapFail && g >= RULES.gap[0]) issues.push(['WARN', `gap ${fmt(g)} s differs from the scene's usual ${fmt(med)} s`]); });
  }

  // start and end
  if (lead < 0.3) issues.push(['FAIL', `voice starts at ${fmt(lead)} s: it cuts in at the scene start (add lead-in)`]);
  else if (lead < RULES.lead) issues.push(['WARN', `lead-in ${fmt(lead)} s is short for ${style}`]);
  if (tail < 0.4) issues.push(['FAIL', `ends ${fmt(tail)} s after the last word: a cut mid-phrase (add tail)`]);
  else if (tail < RULES.tail) issues.push(['WARN', `tail ${fmt(tail)} s is short for ${style}`]);

  // words the recogniser could not place
  if (interp > 0) issues.push(['WARN', `${interp} word(s) interpolated (not heard): listen to that sentence before using it`]);

  const verdict = issues.some((i) => i[0] === 'FAIL') ? 'FAIL' : issues.length ? 'WARN' : 'OK';
  if (verdict === 'FAIL') fails++; else if (verdict === 'WARN') warns++;
  console.log(`${name.padEnd(21)} ${String(words).padStart(5)}  ${fmt(speak).padStart(7)}  ${fmt(wps).padStart(4)}  ${fmt(gMin).padStart(5)}/${fmt(gMax).padEnd(5)}  ${fmt(lead).padStart(4)}  ${fmt(tail).padStart(4)}  ${String(interp).padStart(6)}  ${verdict}`);
  for (const [level, msg] of issues) console.log(`    ${level}  ${msg}`);
}

console.log(`\n${files.length} scene(s): ${fails} FAIL, ${warns} WARN`);
process.exit(fails || (strict && warns) ? 1 : 0);
