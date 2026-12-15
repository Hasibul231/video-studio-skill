// Shared recorder for live product footage: real Chrome, 1920x1080, visible cursor dot, smooth mouse moves, a
// calibrated start mark, optional secret mask and read-only click guard. Use it straight from the skill folder:
//   const { startScene } = require('<skill-path>/scripts/live/record.js');
//
//   const rec = await startScene('live', {
//     mask: ['#apikey'],            // secret fields: blurred from the first paint (mask.js), verified, fails loudly
//     allow: ['nav a'],             // read-only: only clicks inside these selectors reach the page (guard.js)
//     auth: 'auth/shop.json',       // optional saved login (see references/live-recording.md); never type a password
//   });
//   await rec.page.goto(url); await rec.verifyMask();       // the page is loaded: prove the mask is on
//   ...drive the page (see drive.js)...
//   await rec.finish();   // saves out/video/<name>/{*.webm, marks.json, boxes.json, guard.json, mask.json}
//
// Options: viewport {width,height} (default from the brief: 1920x1080 desktop view, 540x960 mobile view), mobile (phone layout; default on for mobile view), auth, mask[], maskBlur (12), allow[] (omit = no guard), sync (true:
// a magenta calibration flash on a blank page before anything else). Env: CHROME_CHANNEL (default 'chrome'; an EMPTY
// string uses Playwright's bundled Chromium, install it with: npx playwright install chromium), HEADED=1 shows the window.
//
// THE START MARK. marks are seconds since the recording clock t0 (Date.now() right after the page was created). The
// video has its own clock: Playwright starts it at the FIRST FRAME it receives, which is a few hundredths of a second
// to a few tenths after t0 depending on the machine and on when the page first paints (measured here: 0.04 to 0.06 s
// with the paint-first preamble below; a first test run, where the first frame came later, measured 0.11 to 0.14 s of
// error, and an earlier one 0.64 s). So the offset must be measured, not assumed. The recorder therefore paints a dark
// page, then flashes the screen magenta for 0.5 s at the very start and stores marks.sync_on / sync_off (the moments Node
// did it). cut-scene.js finds both edges of that flash in the video, averages the offsets, and starts each cut at
// mark - offset. Tested 5 times: a second flash placed at a known mark 2 s into the scene showed up in the cut clip
// within -3 to -5 ms of where the mark says (one output frame is 33 ms). Do not turn sync off unless you supply the
// offset yourself (cut-scene.js --offset=SECONDS).
const fs = require('fs');
const path = require('path');
let chromium;
try { ({ chromium } = require(require.resolve('playwright', { paths: [process.cwd(), __dirname] }))); } catch { throw new Error(`playwright not found in ${process.cwd()}: run  npm i -D playwright  (or bash <skill-path>/scripts/setup.sh)`); }
const maskLib = require('./mask');
const guardLib = require('./guard');

const PJ = require('../lib/project.js');
// Default viewport follows the brief: desktop view 1920x1080, mobile view 540x960 with a phone layout (touch, mobile user agent
// hints). Pass viewport to override. The recording is always the size of the viewport; cut-scene.js fits it into the video frame.
async function startScene(name, { auth, viewport, mobile, mask, maskBlur = 12, allow, sync = true } = {}) {
  const RV = PJ.recordViewport(PJ.read());
  if (!viewport) viewport = { width: RV.width, height: RV.height };
  if (mobile === undefined) mobile = viewport.width < 800 && RV.mobile;
  if (auth && !fs.existsSync(auth)) throw new Error(`Missing saved login ${auth}. Sign in yourself once: npx playwright codegen --save-storage=${auth} <url> (never type passwords for the user)`);
  // Real Google Chrome by default (not the desktop app's built-in pane): full 1920x1080 desktop layout.
  const channel = process.env.CHROME_CHANNEL === undefined ? 'chrome' : process.env.CHROME_CHANNEL;
  const launchOpts = { headless: !process.env.HEADED, args: ['--hide-scrollbars'] };
  if (channel) launchOpts.channel = channel;
  let browser;
  try { browser = await chromium.launch(launchOpts); }
  catch (e) { throw new Error(`could not start ${channel ? 'Chrome (channel "' + channel + '")' : 'Chromium'}: ${e.message.split('\n')[0]}\n  Fallback: npx playwright install chromium   then run with CHROME_CHANNEL= (empty)`); }
  const dir = `out/video/${name}`; fs.mkdirSync(dir, { recursive: true });
  const context = await browser.newContext({ viewport, storageState: auth, recordVideo: { dir, size: viewport }, ...(mobile ? { isMobile: true, hasTouch: true } : {}) });
  // Install everything that must exist before the first paint, BEFORE any navigation.
  if (mask && mask.length) await maskLib.install(context, mask, { blur: maskBlur });
  const guard = allow ? await guardLib.install(context, allow) : null;
  await context.addInitScript(() => { // cursor dot; added as soon as <html> exists, never relies on DOMContentLoaded
    const add = () => {
      if (!document.documentElement) return false;
      const dot = document.createElement('div');
      dot.style.cssText = 'position:fixed;left:-100px;top:-100px;z-index:2147483647;width:22px;height:22px;border-radius:50%;background:rgba(255,80,0,.55);border:2px solid #fff;pointer-events:none;transform:translate(-50%,-50%)';
      document.documentElement.appendChild(dot);
      window.addEventListener('mousemove', (e) => { dot.style.left = e.clientX + 'px'; dot.style.top = e.clientY + 'px'; }, true);
      return true;
    };
    if (!add()) new MutationObserver((m, o) => { if (add()) o.disconnect(); }).observe(document, { childList: true });
  });
  const page = await context.newPage();
  const t0 = Date.now(); // recording clock: marks are seconds since this moment (see THE START MARK above)
  const marks = {}, boxes = {};
  const mark = (n) => { marks[n] = +((Date.now() - t0) / 1000).toFixed(3); console.log('mark', n, marks[n]); return marks[n]; };
  const box = async (n, loc) => { try { const b = await loc.first().boundingBox({ timeout: 4000 }); if (b) boxes[n] = { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) }; else console.log('no box for', n); } catch (e) { console.log('no box for', n); } };
  if (sync) { // calibration flash on the blank page: the cutter finds it in the video
    // Playwright's video clock starts at its FIRST FRAME, which is only sent once something paints. Paint a dark page and
    // wait, so the flash is a real change after the clock has started, not the first frame itself.
    await page.evaluate(() => { document.documentElement.style.background = '#202020'; }); await page.waitForTimeout(400);
    await page.evaluate(() => { const d = document.createElement('div'); d.id = '__sync'; d.style.cssText = 'position:fixed;inset:0;background:#ff00ff;z-index:2147483647'; document.documentElement.appendChild(d); });
    mark('sync_on'); await page.waitForTimeout(500);
    await page.evaluate(() => { document.getElementById('__sync').remove(); document.documentElement.style.background = ''; }); mark('sync_off'); await page.waitForTimeout(300);
  }
  const watcher = mask && mask.length ? maskLib.watch(page, mask) : null;
  const glide = async (locator, { pause = 700, steps = 25 } = {}) => {
    const b = await locator.boundingBox();
    if (b) await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps });
    await page.waitForTimeout(pause);
  };
  const verifyMask = (opts) => maskLib.verify(page, mask || [], opts);
  const finish = async () => {
    let maskRep = null, maskErr = null;
    if (watcher) {
      maskRep = await watcher.stop();
      try { await maskLib.verify(page, mask, { allowMissing: true }); } catch (e) { maskErr = e; }
      if (!maskRep.ok && !maskErr) maskErr = new maskLib.MaskError(`MASK NOT APPLIED. A masked field was on screen unmasked at: ${maskRep.failures.map((f) => f.t + 's ' + f.sel).slice(0, 5).join(', ')}`);
      if (!maskRep.visibleSamples) console.warn(`WARNING: none of ${mask.join(', ')} was on screen while recording: the mask was never exercised (wrong selector, or the field never appeared).`);
    }
    const video = page.video();
    await context.close(); await browser.close(); // flushes the video file
    fs.writeFileSync(`${dir}/marks.json`, JSON.stringify(marks, null, 1));
    fs.writeFileSync(`${dir}/boxes.json`, JSON.stringify(boxes, null, 1));
    if (guard) guard.write(`${dir}/guard.json`);
    if (maskRep) fs.writeFileSync(`${dir}/mask.json`, JSON.stringify({ selectors: mask, ...maskRep }, null, 1));
    let file = video ? await video.path().catch(() => null) : null;
    if (maskErr && file && fs.existsSync(file)) { const bad = file.replace(/\.webm$/, '.REJECTED-mask-not-applied.webm'); fs.renameSync(file, bad); console.error(`recording renamed to ${bad}`); file = bad; }
    if (maskErr) throw maskErr;
    console.log(`Video saved in ${dir}/` + (guard ? ` (clicks blocked by the read-only guard: ${guard.summary().blockedClicks})` : ''));
    return { dir, video: file, marks, guard: guard && guard.summary(), mask: maskRep };
  };
  return { page, context, glide, finish, mark, marks, box, verifyMask, guard, t0: () => t0 };
}
module.exports = { startScene };
