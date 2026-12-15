#!/usr/bin/env node
// Measure how much the picture changes, and flag holds longer than the limit. Turns "a change every 2 to 3 seconds"
// from a feeling into a number. It looks at the finished video (no scene file needed), so it also works for live footage.
//   node motion-density.js <video.mp4> [--max-still=1.5] [--change-every=3] [--thresh=0.8] [--quiet]
// Defaults come from project.json / env (MAX_STILL, CHANGE_EVERY). A "still" is a run where the mean frame-to-frame
// difference stays under --thresh (0 to 255 grey levels, sampled at 5 fps). Exit 1 if any still run is longer than the limit.
// Limits of the method: a slowly drifting background counts as "moving", and a long calm hold that is meant (a number
// the viewer reads) is flagged too. It measures change, not interest: judge flagged spans by looking at them.
const { spawnSync } = require('child_process');
const args = process.argv.slice(2), flag = (n) => (args.find((a) => a.startsWith('--' + n + '=')) || '').split('=')[1];
const f = args.find((a) => !a.startsWith('--'));
if (!f) { console.error('usage: motion-density.js <video.mp4> [--max-still=1.5] [--change-every=3] [--thresh=0.8]'); process.exit(2); }
let proj = null; try { proj = require('./lib/project.js').read(); } catch {}
const maxStill = Number(flag('max-still') || process.env.MAX_STILL || (proj && proj.max_still_s) || 1.5);
const every = Number(flag('change-every') || process.env.CHANGE_EVERY || (proj && proj.change_every_s) || 3);
const thr = Number(flag('thresh') || 0.8), R = 5, W = 64, H = 36;
const r = spawnSync('ffmpeg', ['-v', 'error', '-i', f, '-vf', `fps=${R},scale=${W}:${H},format=gray`, '-f', 'rawvideo', '-'], { maxBuffer: 1 << 30 });
if (r.status !== 0) { console.error('ffmpeg failed: ' + r.stderr.toString().slice(0, 200)); process.exit(2); }
const buf = r.stdout, n = Math.floor(buf.length / (W * H));
if (n < 2) { console.error('video too short'); process.exit(2); }
const d = [];
for (let i = 1; i < n; i++) { let s = 0; const a = (i - 1) * W * H, b = i * W * H; for (let k = 0; k < W * H; k++) s += Math.abs(buf[a + k] - buf[b + k]); d.push(s / (W * H)); }
const runs = []; let st = null;
d.forEach((v, i) => { if (v < thr) { if (st === null) st = i; } else if (st !== null) { runs.push([st, i]); st = null; } });
if (st !== null) runs.push([st, d.length]);
const bad = runs.map(([a, b]) => ({ t0: a / R, t1: b / R, len: (b - a) / R })).filter((x) => x.len > maxStill);
const moving = d.filter((v) => v >= thr).length / d.length;
// longest gap between "real changes" (a frame step above 4x the threshold = a cut, pop or new element)
let last = 0, gapMax = 0, gapAt = 0; d.forEach((v, i) => { if (v >= thr * 4) { const g = (i - last) / R; if (g > gapMax) { gapMax = g; gapAt = last / R; } last = i; } });
const tail = (d.length - last) / R; if (tail > gapMax) { gapMax = tail; gapAt = last / R; }
console.log(`${f}: ${(n / R).toFixed(1)} s sampled at ${R} fps; ${(moving * 100).toFixed(0)}% of steps show movement; longest gap between strong changes ${gapMax.toFixed(1)} s (at ${gapAt.toFixed(1)} s)`);
let fail = 0;
for (const x of bad) { console.log(`  STILL  ${x.t0.toFixed(1)}-${x.t1.toFixed(1)} s  nothing moves for ${x.len.toFixed(1)} s (limit ${maxStill} s)`); fail++; }
if (gapMax > every * 2) { console.log(`  SLOW   no strong change for ${gapMax.toFixed(1)} s from ${gapAt.toFixed(1)} s (target a change every ${every} s)`); fail++; }
if (!fail) console.log('  density OK');
else console.log('  Look at each span. A meant hold (a figure the viewer reads) is fine: shorten it, add a slow drift, or move the next beat earlier.');
process.exit(fail ? 1 : 0);
