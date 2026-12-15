#!/usr/bin/env node
// Cut a live recording (Playwright .webm) into the scene clip the rest of the pipeline expects:
//   out/motion/<scene>-<lang>.mp4   frame size from the brief (default 1920x1080), 30 fps, H.264, no audio, length = ceil(cues.total * fps) frames,
//   starting at the scene's start mark; plus out/motion/<scene>-<lang>.cues.json (same as capture.js writes).
// mix-join.sh then takes it like a rendered scene (SCENES="s01 s02 ..."; a live scene is just a scene name).
//
// Usage (from the project folder):
//   node <skill-path>/scripts/live/cut-scene.js <scene> <lang> [--video=out/video/live] [--start-mark=<scene>_start]
//        [--cues=narration/cues/<lang>/<scene>.json | --len=seconds] [--out=out/motion] [--fps=30] [--crf=14]
//        [--offset=seconds] [--verify=<markName>]
//   --video       a .webm file, or a folder (default out/video/live) holding exactly one non-rejected .webm and marks.json
//   --offset      skip the flash calibration and use this offset (video time = mark time - offset)
//   --verify      after cutting, find a magenta flash in the cut clip and compare it with that mark: prints the timing
//                 error in ms. Use it in the test recording (flash the page at a known mark) to see your own accuracy.
//
// How the start is found. marks.json holds times on the recorder's clock; the video has its own clock that starts
// later (about 0.5 to 0.7 s on the test machine). recorder (record.js) flashes the screen magenta at the start and
// stores marks.sync_on. This tool finds the first magenta frame in the video and sets offset = sync_on - that
// frame's time, so scene start in video time = mark - offset. If no flash is found it stops (use --offset to override).
// Accuracy is limited by the recording's frame rate (about 25 fps = 40 ms steps): expect within one output frame.
// If the recording ends before start + length, the last frame is repeated and a warning says so.
// Needs ffmpeg and ffprobe.
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const args = process.argv.slice(2);
const flag = (k, d) => { const a = args.find((x) => x.startsWith('--' + k + '=')); return a ? a.split('=').slice(1).join('=') : d; };
const pos = args.filter((a) => !a.startsWith('--'));
if (pos.length < 2) { console.error('usage: node cut-scene.js <scene> <lang> [--video=out/video/live] [--start-mark=NAME] [--cues=FILE | --len=SECONDS] [--out=out/motion] [--fps=30] [--crf=14] [--offset=S] [--verify=MARK]'); process.exit(2); }
const [scene, lang] = pos;
const fail = (m) => { console.error('cut-scene: ' + m); process.exit(1); };

// Per-frame colour of the whole picture (scaled to 1x1), with each frame's presentation time. Raw frames and showinfo lines are matched one to one.
function frameColours(video, seconds, from = 0) {
  const a = ['-v', 'info', '-nostats', '-hide_banner'];
  if (from) a.push('-ss', String(from));
  a.push('-i', video);
  if (seconds) a.push('-t', String(seconds));
  a.push('-fps_mode', 'passthrough', '-vf', 'scale=1:1:flags=area,format=rgb24,showinfo', '-f', 'rawvideo', '-');
  const r = spawnSync('ffmpeg', a, { maxBuffer: 1 << 28 });
  if (r.status !== 0) fail('ffmpeg failed reading ' + video);
  let times = [...r.stderr.toString().matchAll(/Parsed_showinfo.*? pts_time:\s*([-\d.]+)/g)].map((m) => Number(m[1]) + from);
  const px = r.stdout, n = Math.floor(px.length / 3);
  if (times.length > n) times = times.slice(0, n); // the filter runs one frame ahead of the -t cut-off
  if (n !== times.length) fail(`frame bookkeeping mismatch (${n} pictures, ${times.length} timestamps)`);
  return times.map((t, i) => ({ t, r: px[3 * i], g: px[3 * i + 1], b: px[3 * i + 2] }));
}
const isFlash = (c) => c.r > 180 && c.g < 100 && c.b > 180;
function findFlash(video, seconds, from) {
  const f = frameColours(video, seconds, from), i = f.findIndex(isFlash);
  if (i < 0) return null;
  let j = i; while (j + 1 < f.length && isFlash(f[j + 1])) j++;
  return { on: f[i].t, off: j + 1 < f.length ? f[j + 1].t : null };
}

// --- find the recording and its marks
let video = flag('video', 'out/video/live'), dir = path.dirname(video);
if (fs.existsSync(video) && fs.statSync(video).isDirectory()) {
  dir = video; const c = fs.readdirSync(dir).filter((f) => f.endsWith('.webm'));
  const ok = c.filter((f) => !/REJECTED/.test(f));
  if (!ok.length) fail(c.length ? `only rejected recordings in ${dir}: ${c.join(', ')} (the mask was not applied). Record again.` : `no .webm in ${dir}`);
  if (ok.length > 1) fail(`several recordings in ${dir}: ${ok.join(', ')}; pass --video=<file>`);
  video = path.join(dir, ok[0]);
} else if (!fs.existsSync(video)) fail('video not found: ' + video);
const marksFile = flag('marks', path.join(dir, 'marks.json'));
if (!fs.existsSync(marksFile)) fail('marks file not found: ' + marksFile);
const marks = JSON.parse(fs.readFileSync(marksFile, 'utf8'));
const startMark = flag('start-mark', scene + '_start');
if (!(startMark in marks)) fail(`no mark "${startMark}" in ${marksFile} (marks: ${Object.keys(marks).join(', ')})`);

// --- length
const cuesFile = flag('cues', `narration/cues/${lang}/${scene}.json`);
let len = Number(flag('len', 0)), cues = null;
if (!len) { if (!fs.existsSync(cuesFile)) fail(`no cue sheet ${cuesFile} and no --len`); cues = JSON.parse(fs.readFileSync(cuesFile, 'utf8')); len = cues.total; }
if (!(len > 0)) fail('scene length must be positive');
const fps = Number(flag('fps', 30)), crf = flag('crf', '14'), outDir = flag('out', 'out/motion');

// --- offset between the recorder's clock and the video's clock
let offset = flag('offset');
if (offset === undefined) {
  if (!('sync_on' in marks)) fail('marks has no sync_on: the recording has no calibration flash. Pass --offset=<seconds> (measure it yourself) or record with sync enabled.');
  const fl = findFlash(video, 12);
  if (!fl) fail('no magenta calibration flash found in the first 12 s of ' + video);
  const offOn = marks.sync_on - fl.on, offEnd = fl.off !== null && 'sync_off' in marks ? marks.sync_off - fl.off : null;
  offset = offEnd !== null ? (offOn + offEnd) / 2 : offOn;   // average of the two edges of the flash
  console.log(`calibration: flash seen at video ${fl.on.toFixed(3)} s (mark ${marks.sync_on}) -> ${offOn.toFixed(3)} s` + (offEnd !== null ? `, flash gone at video ${fl.off.toFixed(3)} s (mark ${marks.sync_off}) -> ${offEnd.toFixed(3)} s` : '') + `; offset ${offset.toFixed(3)} s`);
  if (offEnd !== null && Math.abs(offEnd - offOn) > 0.1) console.warn('WARNING: the two flash edges disagree by more than 0.1 s: the recording clock is not steady; check the cut with --verify');
} else offset = Number(offset);
const start = marks[startMark] - offset;
if (start < 0) fail(`start ${start.toFixed(3)} s is before the video begins (offset ${offset}): wrong offset or mark`);

// --- cut
const dim = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height:format=duration', '-of', 'default=nw=1', video]).stdout.toString();
const W = Number((dim.match(/width=(\d+)/) || [])[1]), H = Number((dim.match(/height=(\d+)/) || [])[1]), vdur = Number((dim.match(/duration=([\d.]+)/) || [])[1]);
const PJ = require('../lib/project.js'), SZ = PJ.size(PJ.read());   // frame size of this video: SIZE or project.json, default 1920x1080
const sameAspect = Math.abs(W / H - SZ.w / SZ.h) < 0.01;
if (W !== SZ.w || H !== SZ.h) console.warn(sameAspect ? `NOTE: recording is ${W}x${H}, scaling to ${SZ.w}x${SZ.h}${SZ.w > W ? ' (an upscale: a phone-view recording is softer than the frame, so keep its text large and zoom in on the part that matters)' : ''}` : `NOTE: recording is ${W}x${H}, a different shape from the ${SZ.w}x${SZ.h} frame: it is fitted inside it with a dark margin (a desktop recording in a vertical video, or the reverse). Record in the video's own view to fill the frame.`);
if (vdur && start + len > vdur + 0.05) console.warn(`WARNING: recording is ${vdur.toFixed(2)} s long but the scene needs ${(start + len).toFixed(2)} s: the last frame will be repeated`);
const frames = Math.ceil(len * fps - 1e-9);
fs.mkdirSync(outDir, { recursive: true });
const out = path.join(outDir, `${scene}-${lang}.mp4`);
const vf = [`fps=${fps}`, W !== SZ.w || H !== SZ.h ? (sameAspect ? `scale=${SZ.w}:${SZ.h}:flags=lanczos` : `scale=${SZ.w}:${SZ.h}:flags=lanczos:force_original_aspect_ratio=decrease,pad=${SZ.w}:${SZ.h}:(ow-iw)/2:(oh-ih)/2:color=0x0b1620`) : null, 'tpad=stop_mode=clone:stop_duration=10', 'format=yuv420p'].filter(Boolean).join(',');
const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', video, '-ss', start.toFixed(3), '-vf', vf, '-frames:v', String(frames), '-c:v', 'libx264', '-crf', crf, '-preset', 'medium', '-an', '-movflags', '+faststart', out], { stdio: ['ignore', 'inherit', 'inherit'] });
if (r.status !== 0) fail('ffmpeg failed');
if (cues) fs.writeFileSync(path.join(outDir, `${scene}-${lang}.cues.json`), JSON.stringify(cues, null, 1));
console.log(`cut ${scene}-${lang}: start ${start.toFixed(3)} s (mark ${marks[startMark]} - offset ${offset.toFixed(3)}), ${frames} frames = ${(frames / fps).toFixed(3)} s -> ${out}`);

// --- optional accuracy check against a known flash
const vm = flag('verify');
if (vm) {
  if (!(vm in marks)) fail(`no mark "${vm}" to verify against`);
  const fl = findFlash(out, len + 1);
  if (!fl) fail(`no flash found in the cut clip (did the page flash at mark ${vm}?)`);
  const expected = marks[vm] - marks[startMark], err = (fl.on - expected) * 1000;
  console.log(`verify: flash at ${fl.on.toFixed(3)} s in the clip, expected ${expected.toFixed(3)} s (mark ${vm} - ${startMark}): ${err >= 0 ? '+' : ''}${err.toFixed(0)} ms (${err > 0 ? 'picture later' : 'picture earlier'} than the mark; one frame = ${(1000 / fps).toFixed(0)} ms)`);
}
