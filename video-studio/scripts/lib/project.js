// Shared reader for project.json (the decisions made at intake). Used by capture.js, audit.js, qc.sh, pace-check.js, motion-density.js.
//   node scripts/lib/project.js env        prints `export NAME=${NAME:-value}` lines, so values already set in the shell win
//   node scripts/lib/project.js get size   prints one value
//   require('./lib/project.js').read()     returns the object, or null when there is no project.json in the current folder
// Why a file and not only env vars: a new session, or a compacted one, forgets what was said in chat; the file does not.
const fs = require('fs');
const FILE = 'project.json';
function read() { try { return JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch { return null; } }
function size(p) { const m = /^(\d+)x(\d+)$/.exec((process.env.SIZE || (p && p.size) || '1920x1080')); return m ? { w: +m[1], h: +m[2] } : { w: 1920, h: 1080 }; }
// The size the product is recorded at. A phone view is recorded at 540x960 (css px) because Playwright does NOT scale a recording
// up: a video larger than the viewport is the page in the corner of a grey canvas. The cut then fits it into the frame (see cut-scene.js).
function recordViewport(p) { const view = process.env.VIEW || (p && p.view) || 'desktop'; return view === 'mobile' ? { width: 540, height: 960, mobile: true } : { width: 1920, height: 1080, mobile: false }; }
module.exports = { read, size, recordViewport };
if (require.main === module) {
  const [cmd, key] = process.argv.slice(2), p = read();
  if (cmd === 'get') { if (p && p[key] !== undefined) console.log(p[key]); process.exit(p ? 0 : 1); }
  if (cmd === 'env') {
    if (!p) process.exit(1);
    const e = { SIZE: p.size, VIEW: p.view, FPS: p.fps, LEAD: p.lead, TAIL: p.tail, XF: p.xf, LUFS: p.lufs, SFX_DB: p.sfx_db, PACE_STYLE: p.pace, CHANGE_EVERY: p.change_every_s, MAX_STILL: p.max_still_s };
    for (const [k, v] of Object.entries(e)) if (v !== undefined) console.log(`export ${k}=\${${k}:-${v}}`);
  }
}
