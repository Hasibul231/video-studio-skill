#!/usr/bin/env node
// Write a caption file (.srt) for the finished video from the cue sheets, so YouTube, Facebook and LinkedIn can use
// real captions as well as the burned-in ones (a platform can translate and index a caption file, burned-in pixels cannot).
//   node cues-to-srt.js <out.srt> <cues1.json> <cues2.json> ...   scenes in order
//   options: --xf=0.4 (the crossfade used when joining, default from XF or project.json)  --max=42 (characters per line)
// Time of each scene = the sum of the earlier scenes' totals minus one crossfade per join, the same rule mix-join.sh uses.
// Uses word timings when the cue sheet has them (a long sentence is split at a natural point), else whole sentences.
const fs = require('fs');
const args = process.argv.slice(2), flag = (n) => (args.find((a) => a.startsWith('--' + n + '=')) || '').split('=')[1];
const files = args.filter((a) => !a.startsWith('--'));
const out = files.shift();
if (!out || !files.length) { console.error('usage: cues-to-srt.js <out.srt> <cues.json>... [--xf=0.4] [--max=42]'); process.exit(2); }
let proj = null; try { proj = require('./lib/project.js').read(); } catch {}
const xf = Number(flag('xf') || process.env.XF || (proj && proj.xf) || 0.4), max = Number(flag('max') || 42);
const ts = (t) => { const ms = Math.round(t * 1000), h = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60, s = Math.floor(ms / 1000) % 60; return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(ms % 1000).padStart(3, '0')}`; };
const lines = (text) => { const w = text.split(/\s+/), L = []; let cur = ''; for (const x of w) { if ((cur + ' ' + x).trim().length > max && cur) { L.push(cur); cur = x; } else cur = (cur + ' ' + x).trim(); } if (cur) L.push(cur); return L; };
let off = 0, n = 0, srt = '';
files.forEach((f, i) => {
  const c = JSON.parse(fs.readFileSync(f, 'utf8'));
  for (const s of c.sent) {
    const ws = (c.words || []).filter((w) => w.t0 >= s.t0 - 0.02 && w.t1 <= s.t1 + 0.02);
    const chunks = [];
    if (ws.length && s.text.length > max * 2) {            // long sentence: split at the word nearest the middle, as two cues
      const mid = Math.floor(ws.length / 2); chunks.push(ws.slice(0, mid), ws.slice(mid));
    } else chunks.push(null);
    chunks.forEach((ch) => {
      const t0 = ch ? ch[0].t0 : s.t0, t1 = ch ? ch[ch.length - 1].t1 : s.t1, txt = ch ? ch.map((w) => w.w).join(' ') : s.text;
      srt += `${++n}\n${ts(off + t0)} --> ${ts(off + t1)}\n${lines(txt).slice(0, 2).join('\n')}\n\n`;
    });
  }
  off += c.total - xf;
});
fs.writeFileSync(out, srt); console.log(`wrote ${out}: ${n} captions from ${files.length} scene(s), crossfade ${xf} s`);
