#!/usr/bin/env node
// Turn a Track 1 motion scene (motion/sNN.html) into a HyperFrames project, without rewriting the scene.
// Sound effects in out/sfx/ are attached when present; add voice or music with --audio=file (repeatable).
//   node hf-export.js motion/s01.html [lang] [--cues=narration/cues/en/s01.json | --seconds=8] [--size=1080x1920] [--out=out/hf/s01]
// Then: cd out/hf/s01 && npx hyperframes@0.10.63 lint && npx hyperframes@0.10.63 render
const fs = require('fs'), path = require('path');
const args = process.argv.slice(2), pos = args.filter((a) => !a.startsWith('--'));
const flag = (n) => { const a = args.find((x) => x.startsWith(`--${n}=`)); return a && a.slice(n.length + 3); };
const die = (m) => { console.error('hf-export: ' + m); process.exit(2); };
const scene = pos[0], lang = pos[1] || 'en';
if (!scene) die('usage: node hf-export.js <scene.html> [lang] [--cues=file.json | --seconds=N] [--size=WxH] [--out=dir]');
if (!fs.existsSync(scene)) die('scene not found: ' + scene);
const name = path.basename(scene).replace(/\.html$/, '');
if (!/^[\w-]+$/.test(name)) die('scene file name may use only letters, digits, - and _');

let size = flag('size') || process.env.SIZE;
if (!size && fs.existsSync('project.json')) size = JSON.parse(fs.readFileSync('project.json', 'utf8')).size;
const m = /^(\d+)x(\d+)$/.exec(size || '1920x1080'); if (!m) die('size must look like 1080x1920');
const [w, h] = [+m[1], +m[2]];

let cues;
const cueFile = flag('cues') || process.env.CUES;
if (cueFile) { cues = JSON.parse(fs.readFileSync(cueFile, 'utf8')); if (!Array.isArray(cues.sent) || !(cues.total > 0)) die('cue sheet needs "sent" and "total"'); }
else if (flag('seconds') > 0) cues = { sent: [], total: +flag('seconds') };
else die('give --cues=<cue sheet> or --seconds=N');
if (!cues.sent.length) console.log('note: no sentences in the cues; a scene that reads cues.sent needs a real cue sheet');

let html = fs.readFileSync(scene, 'utf8');
if (!/<div id="stage"/.test(html)) die('the scene has no <div id="stage">');
if (!/<\/body>/i.test(html)) die('the scene has no </body>');
const out = path.resolve(flag('out') || path.join('out', 'hf', name)), src = path.resolve(path.dirname(scene));
if (out === src || out.startsWith(src + path.sep)) die('--out must be outside the scene folder');
fs.mkdirSync(out, { recursive: true });
for (const e of fs.readdirSync(src, { withFileTypes: true })) if (!e.name.endsWith('.html')) fs.cpSync(path.join(src, e.name), path.join(out, e.name), { recursive: true });

const json = (v) => JSON.stringify(v).replace(/</g, '\\u003c');
html = html.replace('<div id="stage"', `<div id="stage" data-composition-id="${name}" data-start="0" data-duration="${cues.total}" data-width="${w}" data-height="${h}"`);
// Sound: HyperFrames plays <audio> clips, not window.__sfx. Take the rendered effects track if it exists, plus any --audio=file (voice, music).
const tracks = args.filter((a) => a.startsWith('--audio=')).map((a) => a.slice(8));
const fx = path.join('out', 'sfx', `${name}-${lang}.wav`);
if (fs.existsSync(fx)) tracks.unshift(fx);
const audio = tracks.map((f, i) => {
  if (!fs.existsSync(f)) die('audio not found: ' + f);
  const to = `hf-audio/${i}${path.extname(f)}`;
  fs.mkdirSync(path.join(out, 'hf-audio'), { recursive: true }); fs.copyFileSync(f, path.join(out, to));
  return `<audio id="hf-audio-${i}" src="${to}" data-start="0" data-duration="${cues.total}" data-track-index="${i + 1}" data-volume="1"></audio>`;
}).join('');
html = html.replace(/<div id="stage"[^>]*>/, (tag) => tag + audio);
// The kit reads size and language from the page address; HyperFrames gives none, so set them right after the kit loads.
const setup = `<script>K.q = new URLSearchParams(${json({ w: String(w), h: String(h), lang })});
document.documentElement.style.setProperty('--W', '${w}px'); document.documentElement.style.setProperty('--H', '${h}px');
Object.assign(document.getElementById('stage').style, { width: '${w}px', height: '${h}px' });</script>`;
const kit = /<script src="[^"]*kit-min\.js"><\/script>/;
if (!kit.test(html)) die('the scene does not load kit-min.js');
html = html.replace(kit, (s) => s + setup);
// The scene keeps its own __seek. HyperFrames gets a clock of the right length, and tells the page each frame's time with "hf-seek".
const clock = `
window.__timelines = window.__timelines || {};
window.__timelines[${json(name)}] = gsap.timeline({ paused: true }).to({}, { duration: ${cues.total} });
window.addEventListener('hf-seek', (e) => { if (window.__seek) window.__seek(e.detail.time); });
`;
let placed = false;
html = html.replace(/(<script>)([\s\S]*?)(<\/script>)/g, (all, o, body, c) => (!placed && /gsap\.timeline/.test(body) && /__init/.test(body) ? (placed = true, o + body + clock + c) : all));
if (!placed) html = html.replace(/<\/body>/i, () => `<script>${clock}</script>\n</body>`);
html = html.replace(/<\/body>/i, () => `<script>window.__init(${json(cues)});</script>\n</body>`);
if (/(src|href)=["']\.\.\//.test(html)) console.log('warning: the scene links to files above its folder (../); copy them into the project by hand');
fs.writeFileSync(path.join(out, 'index.html'), html);
console.log(`HyperFrames project: ${out} (${w}x${h}, ${cues.total} s)`);
