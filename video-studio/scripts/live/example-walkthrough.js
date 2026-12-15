// EXAMPLE to copy and edit: record one live scene of the local demo page, driven by its cue sheet, masked and read-only.
// This is the script the live tools were tested with (the page was a made-up "Pantry Planner" with a fake API-key field).
//
//   node <skill-path>/scripts/live/example-walkthrough.js path/to/index.html          (from the project folder)
//   node <skill-path>/scripts/live/cut-scene.js s01 en                                  -> out/motion/s01-en.mp4
//   LANG_CODE=en SCENES=s01 bash <skill-path>/scripts/mix-join.sh                       (voice: narration/final/en/s01.wav)
//   node <skill-path>/scripts/live/scan-frames.js out/final/final-en.mp4 --ref=... --boxes=...   (see mask.reference)
//
// Needs narration/cues/en/s01.json (node <skill-path>/scripts/narrate.js en --scenes=s01). Edit SELECTORS and the steps to
// your product. Sentence i of the cue sheet is when the voice says it; `at(cues, i, 'phrase')` is the phrase's estimated time.
// Env: NAME (default live) names out/video/<NAME>; NOCAP=1 records without captions (for the mute test); SAVE=1 adds a
// deliberate click on #save at 13.2 s to show that the guard blocks and logs it (leave it off for a real recording).
const path = require('path');
const { startScene } = require('./record.js');
const ov = require('./overlay.js');
const { loadCues, at, scene } = require('./drive.js');
const SECRETS = ['#apikey'];            // blurred from the first frame; edit for your page (password-like and key-like fields)
const CLICKABLE = ['nav a'];            // the only things a click may reach; everything else is blocked and logged
(async () => {
  const page0 = process.argv[2]; if (!page0) { console.error('usage: node example-walkthrough.js <page.html>'); process.exit(2); }
  const cues = loadCues('s01', 'en');
  const rec = await startScene(process.env.NAME || 'live', { mask: SECRETS, allow: CLICKABLE });
  const { page } = rec;
  await page.goto('file://' + path.resolve(page0)); await page.evaluate(() => document.fonts.ready);
  await rec.verifyMask();                // throws (and the recording is rejected) if the mask is not on
  await page.mouse.move(1100, 700);
  const nav = (id) => page.locator(id), lows = page.locator('#items .pill.low');
  const click = async (id) => { const b = await nav(id).boundingBox(); await ov.clickRing(page, b.x + b.width / 2, b.y + b.height / 2); await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); };
  const spot = (loc, pad = 8) => ov.spotlight(page, loc, { pad });
  await scene(rec, 's01', cues, [
    { at: 0.2, do: async () => { await spot(nav('#nav-pantry')); await rec.glide(nav('#nav-pantry'), { pause: 0 }); } },
    { at: at(cues, 0, 'Pantry'), do: () => click('#nav-pantry') },
    { at: at(cues, 1), do: async () => { await spot(lows.nth(0), 10); await rec.glide(lows.nth(0), { pause: 0, steps: 30 }); } },
    { at: at(cues, 1, 'oat milk'), do: async () => { await spot(lows.nth(1), 10); await rec.glide(lows.nth(1), { pause: 0, steps: 20 }); } },
    { at: at(cues, 2) - 0.6, do: async () => { await spot(nav('#nav-list')); await rec.glide(nav('#nav-list'), { pause: 0 }); } },
    { at: at(cues, 2), do: () => click('#nav-list') },
    { at: at(cues, 3) - 0.6, do: async () => { await spot(nav('#nav-settings')); await rec.glide(nav('#nav-settings'), { pause: 0 }); } },
    { at: at(cues, 3), do: () => click('#nav-settings') },
    ...(process.env.SAVE ? [{ at: 13.2, do: () => page.click('#save', { timeout: 3000 }).catch(() => {}) }] : []),
  ]);
  const out = await rec.finish();        // writes marks.json, guard.json, mask.json; throws if the field was ever unmasked
  console.log('blocked clicks:', out.guard.blockedClicks, '| mask visible samples:', out.mask.visibleSamples);
})().catch((e) => { console.error('ERROR:', e.message); process.exit(1); });
