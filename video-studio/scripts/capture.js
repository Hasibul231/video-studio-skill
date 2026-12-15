#!/usr/bin/env node
// Deterministic frame-by-frame renderer for HTML motion scenes.
// Every frame is a pure function of time (the page exposes window.__seek(t)), so frames can be rendered by
// several Chrome workers in parallel and still match exactly. Nothing depends on wall-clock time.
//
// Usage:
//   node scripts/capture.js <scene.html> <lang> [--fps=30] [--out=out/motion] [--nocap] [--stills=1,4,9]
//
//   --stills=...  write PNGs at those seconds only (fast; use for review and the mute test)
//   --nocap       add &cap=0 to the URL so the scene hides captions (the "mute test"). Motion scenes ONLY: a recorded
//                 live scene has its captions drawn into the video already (record it again with NOCAP=1, see live/drive.js).
//
// Env:
//   WORKERS=2      parallel Chrome processes. Software rendering already uses several cores per worker,
//                  so more than 2 workers often stops helping. Measure on your own machine
//                  (one test: 1 worker 39 s, 2 workers 28 s, 4 workers 32 s for a 25 s scene).
//   CUES=path.json real audio timings {"sent":[{"text","t0","t1"}],"total":seconds}. Without it, timing is
//                  estimated from NARRATION (see below). Estimated timing is only for drafts.
//   NARRATION=narration/scenes.json   array (scene number = index+1, from digits in the file name) or an
//                  object keyed by scene name; each entry is {"en": "...", "es": "..."}.
//   WPS_<LANG>=2.5 words per second used for the estimate (default 2.5; 2.3 for bn, set it for your language).
//   LEAD=0.8       seconds of silence before the first sentence in the ESTIMATED cue sheet (a cue sheet from CUES= is used as is).
//   TAIL=1.2       seconds after the last sentence in the estimate. Keep them equal to what narrate.js used (it reads the same
//                  LEAD and TAIL), or the estimate and the real voice disagree. A fast promo can use LEAD=0.5 TAIL=0.8.
//   CHROME_CHANNEL=chrome  Playwright channel. Real Chrome renders the same as the user's browser;
//                  set to "" to use Playwright's bundled Chromium.
//
// Scene page contract (see assets/starter/scene.html):
//   window.__init(cues)  build the paused timeline from the cue sheet
//   window.__seek(t)     put the page in the exact state for time t (seconds)
//   window.__sfx         optional array of {t, name, ...} sound-cue entries, written next to the video
let chromium; // project's copy first
try { ({ chromium } = require(require.resolve('playwright', { paths: [process.cwd(), __dirname] }))); } catch { console.error(`playwright not found in ${process.cwd()}: run  npm i -D playwright  (or bash <skill-path>/scripts/setup.sh)`); process.exit(1); }
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

function loadCues(scenePath, lang) {
  if (process.env.CUES) return JSON.parse(fs.readFileSync(process.env.CUES, 'utf8'));
  const file = process.env.NARRATION || 'narration/scenes.json';
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  const name = path.basename(scenePath, '.html');
  const entry = Array.isArray(data) ? data[parseInt(name.replace(/\D/g, ''), 10) - 1] : data[name];
  if (!entry || !entry[lang]) throw new Error(`no narration text for ${name}/${lang} in ${file} (or set CUES=...)`);
  const wps = Number(process.env['WPS_' + lang.toUpperCase()] || (lang === 'bn' ? 2.3 : 2.5));
  const PJX = (() => { try { return require('./lib/project.js').read() || {}; } catch { return {}; } })();
  const lead = Number(process.env.LEAD ?? PJX.lead ?? 0.8), tail = Number(process.env.TAIL ?? PJX.tail ?? 1.2);   // env, else the brief, else defaults
  let cur = lead; const sent = [];
  for (const s of entry[lang].split(/(?<=[.।?!])\s+/).filter(Boolean)) {
    const d = s.split(/\s+/).length / wps + 0.5;
    sent.push({ text: s, t0: cur, t1: cur + d - 0.1 }); cur += d;
  }
  return { sent, total: cur + tail };
}

(async () => {
  const args = process.argv.slice(2);
  const flag = (k) => (args.find((a) => a.startsWith('--' + k + '=')) || '').split('=')[1];
  const pos = args.filter((a) => !a.startsWith('--'));
  if (pos.length < 2) { console.error('usage: node scripts/capture.js <scene.html> <lang> [--fps=30] [--out=dir] [--nocap] [--stills=1,2]'); process.exit(2); }
  const scenePath = pos[0], lang = pos[1];
  const fps = Number(flag('fps') || 30), outDir = flag('out') || 'out/motion', stills = flag('stills');
  const nocap = args.includes('--nocap');
  const WORKERS = Math.max(1, Number(process.env.WORKERS || 2));
  const name = path.basename(scenePath, '.html');
  const cues = loadCues(scenePath, lang);
  if (nocap) console.log('--nocap: hides the caption bar of this MOTION scene only (adds &cap=0 to the page URL). A recorded live scene is not affected: record it again with NOCAP=1.');

  fs.mkdirSync(outDir, { recursive: true }); fs.mkdirSync('out/frames', { recursive: true });
  // frame size: SIZE env (WxH, e.g. 1080x1920) or project.json from intake; default 1920x1080
  const PJ = require('./lib/project.js'), SZ = PJ.size(PJ.read());
  const url = 'file://' + path.resolve(scenePath) + `?lang=${lang}&w=${SZ.w}&h=${SZ.h}` + (nocap ? '&cap=0' : '');
  const channel = process.env.CHROME_CHANNEL === undefined ? 'chrome' : process.env.CHROME_CHANNEL;
  const open = async () => {
    const browser = await chromium.launch(channel ? { channel, headless: true } : { headless: true });
    const page = await browser.newPage({ viewport: { width: SZ.w, height: SZ.h }, deviceScaleFactor: 1 });
    page.on('pageerror', (e) => console.error('PAGE ERROR:', e.message));
    page.on('console', (m) => { if (m.type() === 'error') console.error('console:', m.text()); });
    await page.goto(url);
    await page.evaluate(() => document.fonts.ready);
    await page.evaluate((c) => window.__init(c), cues);
    // images must be decoded before the first frame, or early frames show half-loaded art
    await page.evaluate(() => Promise.all([...document.images].map((i) => i.decode().catch(() => {}))));
    return { browser, page };
  };

  const main = await open();
  const sfx = await main.page.evaluate(() => window.__sfx || []);
  fs.writeFileSync(`${outDir}/${name}-${lang}.sfx.json`, JSON.stringify({ total: cues.total, sfx }, null, 1));
  fs.writeFileSync(`${outDir}/${name}-${lang}.cues.json`, JSON.stringify(cues, null, 1));

  if (stills) {
    for (const t of stills.split(',').map(Number)) {
      await main.page.evaluate((x) => window.__seek(x), t);
      await main.page.screenshot({ path: `out/frames/${name}-${lang}-${t}${nocap ? '-mute' : ''}.png` });
    }
    console.log(`stills done (scene length ${cues.total.toFixed(1)} s, ${sfx.length} sound cues)`);
    await main.browser.close(); return;
  }

  const n = Math.ceil(cues.total * fps), started = Date.now();
  const tmp = `out/tmp/${name}-${lang}`;
  fs.rmSync(tmp, { recursive: true, force: true }); fs.mkdirSync(tmp, { recursive: true });
  const work = async (k, ctx) => {
    for (let i = k; i < n; i += WORKERS) {
      await ctx.page.evaluate((t) => window.__seek(t), i / fps);
      await ctx.page.screenshot({ path: `${tmp}/${String(i).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 94 });
    }
    await ctx.browser.close();
  };
  const ctxs = [main]; for (let k = 1; k < WORKERS; k++) ctxs.push(await open());
  await Promise.all(ctxs.map((c, k) => work(k, c)));

  const out = `${outDir}/${name}-${lang}${nocap ? '-mute' : ''}.mp4`;
  await new Promise((res, rej) => {
    const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(fps), '-i', `${tmp}/%05d.jpg`,
      '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '17', '-preset', 'medium', '-movflags', '+faststart', out],
      { stdio: ['ignore', 'inherit', 'inherit'] });
    ff.on('close', (c) => (c === 0 ? res() : rej(new Error('ffmpeg exited ' + c))));
  });
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(`rendered ${n} frames (${cues.total.toFixed(1)} s) with ${WORKERS} workers in ${((Date.now() - started) / 1000).toFixed(0)} s -> ${out}`);
})().catch((e) => { console.error(e.message); process.exit(1); });
