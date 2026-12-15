#!/usr/bin/env node
// Frame scanner: proves a masked region is never sharp in a video (the raw recording, a cut clip, or the final mp4).
// This is the "secrets scan on frames" gate for live footage.
//
// Usage:
//   node <skill-path>/scripts/live/scan-frames.js <video> --ref=<unmasked.png> (--boxes=<unmasked.png.boxes.json> | --box=x,y,w,h ...)
//        [--max-corr=0.5] [--from=SECONDS] [--to=SECONDS]
//   --ref     full 1920x1080 screenshot of the page WITH THE FIELD VISIBLE AND UNMASKED, made in a throwaway browser:
//             mask.reference({url, selectors, out, prepare}) writes it and <out>.boxes.json. It is the picture of what a
//             leak looks like.
//   --boxes / --box   region(s) of the field, in 1920x1080 pixels (x,y,width,height).
// Exit 0 = PASS: in no frame does the region look like the sharp reference. Exit 1 = FAIL (leak, or the video lost
// frames). Exit 2 = bad usage or an unusable reference (a reference with no fine detail cannot prove anything).
//
// How it decides. For every frame of the video the region is cropped, converted to grey, and its edge pattern (horizontal and
// vertical pixel differences) is compared with the reference's by cosine similarity: 1 = same edges, about 0 = unrelated
// (other page content, a blur, a blank field). A frame with similarity >= --max-corr (0.5) is "sharp". Compare with the
// plain "how much detail" energy, which is also printed: it cannot tell a leak from other page content in the same place
// (when the field's view is not on screen), the similarity can. Frames in a crossfade or with the field half faded still
// count: a half-visible key is a leaked key.
//
// Traps this tool handles (each cost the first test run time):
//   * raw ffmpeg output silently DROPS frames unless -fps_mode passthrough is set (1178 of 1209 frames came out).
//     The tool sets it AND compares the number of frames it scanned with ffprobe's count, failing on any difference.
//   * crop on yuv420 rounds odd x, y, width and height to even, so a 572x39 crop silently became 572x38 and the
//     arithmetic broke. Boxes are widened to even numbers here, for the reference and for the video alike.
//   * the first "settings" frame near a crossfade is a blend of two pages: scan every frame, not "the first one".
// Limits: it checks fixed boxes at fixed positions. If the page scrolls or the layout moves the field, give a box
// for each position or scan the raw recording only where the layout is fixed; scrolling pages are untested. It
// detects sharp text of the reference, not a different leak (a toast that repeats the key).
const { spawn, spawnSync } = require('child_process');
const fs = require('fs');

const args = process.argv.slice(2);
const flagAll = (k) => args.filter((a) => a.startsWith('--' + k + '=')).map((a) => a.split('=').slice(1).join('='));
const flag = (k, d) => flagAll(k)[0] ?? d;
const pos = args.filter((a) => !a.startsWith('--'));
const usage = () => { console.error('usage: node scan-frames.js <video> --ref=<unmasked.png> (--boxes=<file.json> | --box=x,y,w,h ...) [--max-corr=0.5] [--from=S] [--to=S]'); process.exit(2); };
if (pos.length !== 1 || !flag('ref') || !(flag('boxes') || flagAll('box').length)) usage();
const video = pos[0], ref = flag('ref'), maxCorr = Number(flag('max-corr', 0.5)), from = Number(flag('from', 0)), to = Number(flag('to', 0));
for (const f of [video, ref]) if (!fs.existsSync(f)) { console.error('not found: ' + f); process.exit(2); }

let boxes = {};
if (flag('boxes')) boxes = JSON.parse(fs.readFileSync(flag('boxes'), 'utf8'));
flagAll('box').forEach((s, i) => { const [x, y, width, height] = s.split(',').map(Number); if ([x, y, width, height].some((n) => !(n >= 0))) usage(); boxes['box' + (i + 1)] = { x, y, width, height }; });
const even = (b) => { const x = Math.floor(b.x / 2) * 2, y = Math.floor(b.y / 2) * 2, w = Math.ceil((b.x + b.width - x) / 2) * 2, h = Math.ceil((b.y + b.height - y) / 2) * 2; return { x, y, w, h }; };

const probe = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-count_frames', '-show_entries', 'stream=width,height,nb_read_frames', '-of', 'default=nw=1', video]).stdout.toString();
const vw = Number((probe.match(/width=(\d+)/) || [])[1]), vh = Number((probe.match(/height=(\d+)/) || [])[1]), nFrames = Number((probe.match(/nb_read_frames=(\d+)/) || [])[1]);
const rp = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=width,height', '-of', 'default=nw=1', ref]).stdout.toString();
const rw = Number((rp.match(/width=(\d+)/) || [])[1]), rh = Number((rp.match(/height=(\d+)/) || [])[1]);
if (vw !== rw || vh !== rh) { console.error(`video is ${vw}x${vh} but the reference screenshot is ${rw}x${rh}: they must be the same size (same viewport as the recording), and the boxes are in those pixels`); process.exit(2); }

const gradients = (g, w, h) => { const gx = new Float32Array(w * h), gy = new Float32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (x + 1 < w) gx[i] = g[i + 1] - g[i]; if (y + 1 < h) gy[i] = g[i + w] - g[i]; } return [gx, gy]; };
const norm = ([gx, gy]) => { let s = 0; for (let i = 0; i < gx.length; i++) s += gx[i] * gx[i] + gy[i] * gy[i]; return Math.sqrt(s); };
const energy = ([gx, gy]) => { let s = 0; for (let i = 0; i < gx.length; i++) s += Math.abs(gx[i]) + Math.abs(gy[i]); return s / gx.length; };
const cropArgs = (b) => `crop=${b.w}:${b.h}:${b.x}:${b.y},format=gray`;

function refCrop(b) { // one grey frame of the reference
  const r = spawnSync('ffmpeg', ['-v', 'error', '-i', ref, '-vf', cropArgs(b), '-frames:v', '1', '-f', 'rawvideo', '-'], { maxBuffer: 1 << 26 });
  if (r.stdout.length !== b.w * b.h) { console.error(`reference crop has ${r.stdout.length} bytes, expected ${b.w * b.h}`); process.exit(2); }
  return Float32Array.from(r.stdout);
}

function scan(name, box) {
  const b = even(box), R = refCrop(b), RG = gradients(R, b.w, b.h), rn = norm(RG), re = energy(RG);
  if (re < 1.5 || rn === 0) { console.error(`${name}: the reference crop has almost no fine detail (energy ${re.toFixed(2)}): it cannot prove anything. Use a screenshot where the field shows its value unmasked.`); process.exit(2); }
  return new Promise((resolve) => {
    const a = ['-v', 'info', '-nostats', '-hide_banner'];
    if (from) a.push('-ss', String(from));
    a.push('-i', video);
    if (to) a.push('-t', String(to - from));
    a.push('-fps_mode', 'passthrough', '-vf', `${cropArgs(b)},showinfo`, '-f', 'rawvideo', '-');
    const ff = spawn('ffmpeg', a), size = b.w * b.h, res = { name, box: b, frames: 0, maxCorr: -1, maxAt: 0, maxEnergy: 0, sharp: [], refEnergy: re };
    let buf = Buffer.alloc(0), err = '';
    ff.stderr.on('data', (d) => { err += d; });
    ff.stdout.on('data', (d) => {
      buf = Buffer.concat([buf, d]);
      while (buf.length >= size) {
        const g = Float32Array.from(buf.subarray(0, size)); buf = buf.subarray(size);
        const FG = gradients(g, b.w, b.h), fn = norm(FG); let dot = 0;
        for (let i = 0; i < FG[0].length; i++) dot += FG[0][i] * RG[0][i] + FG[1][i] * RG[1][i];
        const c = fn > 0 ? dot / (fn * rn) : 0, e = energy(FG), idx = res.frames++;
        res.maxEnergy = Math.max(res.maxEnergy, e);
        if (c > res.maxCorr) { res.maxCorr = c; res.maxAt = idx; }
        if (c >= maxCorr) res.sharp.push(idx);
      }
    });
    ff.on('close', () => { res.times = [...err.matchAll(/Parsed_showinfo.*? pts_time:\s*([-\d.]+)/g)].map((m) => Number(m[1]) + from); resolve(res); });
  });
}

(async () => {
  console.log(`scan ${video}: ${nFrames} frames by ffprobe, reference ${ref}, sharp = edge similarity >= ${maxCorr}`);
  let bad = false;
  for (const [name, box] of Object.entries(boxes)) {
    const r = await scan(name, box), t = (i) => (r.times[i] !== undefined ? r.times[i].toFixed(2) + ' s' : 'frame ' + i);
    const complete = !from && !to ? r.frames === nFrames : true;
    console.log(`  ${name} (${r.box.w}x${r.box.h} at ${r.box.x},${r.box.y}): scanned ${r.frames} frames${complete ? '' : ` (ffprobe says ${nFrames}: FRAMES WERE DROPPED)`}; ` +
      `max similarity to the unmasked reference ${r.maxCorr.toFixed(3)} (at ${t(r.maxAt)}); max detail energy of ANYTHING in the box ${r.maxEnergy.toFixed(1)} (the unmasked field alone: ${r.refEnergy.toFixed(1)}); sharp frames: ${r.sharp.length}`);
    if (r.sharp.length) console.log(`    SHARP at ${r.sharp.slice(0, 8).map(t).join(', ')}${r.sharp.length > 8 ? ', ...' : ''}`);
    if (!complete || r.sharp.length) bad = true;
  }
  console.log(bad ? 'FAIL: the field is readable in this video (or frames were lost)' : 'PASS: the field is never sharp in any frame');
  process.exit(bad ? 1 : 0);
})();
