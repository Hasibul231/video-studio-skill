// Hide secret fields in a live recording from the very FIRST frame, and prove it.
//
//   const mask = require('./mask');
//   await mask.install(context, ['#apikey', 'input[type=password]']);       // BEFORE the first page.goto
//   ...record...
//   await mask.verify(page, selectors);                                      // throws if the mask is not applied
//   const watch = mask.watch(page, selectors); ... const rep = await watch.stop();   // samples while recording
//
// install(target, selectors, {blur=12})  target = a Playwright BrowserContext (best) or Page. Adds an init script that
//   puts a <style> under <html> (blur + transparent text + hidden caret) on EVERY page load, in every frame, before
//   anything is painted. Names and labels next to the field stay readable; only the selected elements are blurred.
//   TRAP this exists to avoid: an init script runs before <html> exists. The obvious
//   `(document.head || document.documentElement).appendChild(style)` then throws, Playwright swallows the error, and
//   you record the key in clear. So the style is added by a MutationObserver the moment the document element appears,
//   and re-added if the app ever removes it. It is also why the recorded page must never rely on DOMContentLoaded.
// verify(page, selectors, {allowMissing=false})  reads the COMPUTED style of every match in every frame. It throws a
//   MaskError (loud, with a per-selector report) when the style element is missing, when a selector matches nothing
//   (unless allowMissing: the field may sit on a view that is not rendered yet), or when any match is not blurred and
//   transparent. Call it after the page has loaded, again after navigating to the view that holds the field, and at
//   the end of the recording.
// watch(page, selectors, {intervalMs=250})  samples while you record: whenever a matched element is on screen it
//   checks it is masked, notes its box and the time windows it was visible. stop() returns
//   {ok, samples, visibleSamples, failures[], boxes{sel:{x,y,width,height}}, windows{sel:[[t0,t1]]}} with times in
//   seconds since watch() started. ok is false if the field was ever visible and unmasked.
// reference({url, selectors, out, prepare, launch})  launches its OWN throwaway browser WITHOUT the mask and without
//   recording, runs prepare(page) (e.g. click to the view that shows the field), saves a full-viewport screenshot
//   `out` (PNG) and `<out>.boxes.json`. scan-frames.js uses it as "what the field looks like when it leaks". Never do
//   this in the recorded page: an unmasked moment would be in the video.
//
// Limits: a field inside a closed shadow root or a cross-origin iframe is not reached by the selectors; a value that
// the app copies somewhere else (a toast, a title) is not masked; blur is a visual mask, not data protection.
const fs = require('fs');
const STYLE_ID = 'rec-mask';

class MaskError extends Error {}

function css(selectors, blur) {
  const list = selectors.join(',');
  return `${list}{filter:blur(${blur}px)!important;color:transparent!important;text-shadow:0 0 ${blur}px #000!important;` +
    'caret-color:transparent!important;user-select:none!important;-webkit-user-select:none!important}';
}

async function install(target, selectors, { blur = 12 } = {}) {
  if (!Array.isArray(selectors) || !selectors.length) throw new MaskError('mask.install needs a non-empty list of selectors');
  await target.addInitScript(({ css, id }) => {
    const put = () => {
      if (!document.documentElement) return false;
      if (!document.getElementById(id)) { const st = document.createElement('style'); st.id = id; st.textContent = css; document.documentElement.appendChild(st); }
      return true;
    };
    if (!put()) new MutationObserver((m, o) => { if (put()) { o.disconnect(); watchRemoval(); } }).observe(document, { childList: true });
    else watchRemoval();
    function watchRemoval() { new MutationObserver(() => put()).observe(document.documentElement, { childList: true }); }
  }, { css: css(selectors, blur), id: STYLE_ID });
}

// Runs inside each frame. Returns [{sel, count, bad: [description...]}] plus whether the style element exists.
function inspect({ selectors, id }) {
  const out = selectors.map((sel) => {
    let els = []; try { els = [...document.querySelectorAll(sel)]; } catch (e) { return { sel, count: 0, bad: ['invalid selector: ' + e.message] }; }
    const bad = [];
    for (const e of els) {
      const cs = getComputedStyle(e), clear = cs.color === 'rgba(0, 0, 0, 0)' || cs.color === 'transparent';
      if (!/blur\(/.test(cs.filter) || !clear) bad.push(`${e.tagName.toLowerCase()}${e.id ? '#' + e.id : ''} filter="${cs.filter}" color="${cs.color}"`);
    }
    return { sel, count: els.length, bad };
  });
  return { style: !!document.getElementById(id), results: out };
}

async function verify(page, selectors, { allowMissing = false } = {}) {
  const frames = page.frames ? page.frames() : [page];
  const per = {}; let styleMissing = false;
  for (const f of frames) {
    let r; try { r = await f.evaluate(inspect, { selectors, id: STYLE_ID }); } catch { continue; }   // detached frame
    if (!r.style) styleMissing = true;
    for (const x of r.results) { per[x.sel] = per[x.sel] || { sel: x.sel, count: 0, bad: [] }; per[x.sel].count += x.count; per[x.sel].bad.push(...x.bad); }
  }
  const problems = [];
  if (styleMissing) problems.push(`the <style id="${STYLE_ID}"> element is missing in a frame: the init script did not run (or ran too early and failed silently)`);
  for (const x of Object.values(per)) {
    if (x.bad.length) problems.push(`${x.sel}: ${x.bad.length} element(s) NOT masked: ${x.bad.join('; ')}`);
    if (!x.count && !allowMissing) problems.push(`${x.sel}: matches nothing on this page (wrong selector, or the field is not rendered yet; pass {allowMissing:true} if that is expected)`);
  }
  const report = { ok: !problems.length, selectors: Object.values(per) };
  if (problems.length) throw new MaskError('MASK NOT APPLIED. Do not use this recording.\n  - ' + problems.join('\n  - '));
  return report;
}

// Runs inside the page: which of the selectors are on screen right now, where, and are they masked.
function sample({ selectors }) {
  const out = [];
  for (const sel of selectors) {
    let els = []; try { els = [...document.querySelectorAll(sel)]; } catch { continue; }
    for (const e of els) {
      const cs = getComputedStyle(e), r = e.getBoundingClientRect();
      let shown = cs.display !== 'none' && cs.visibility !== 'hidden' && Number(cs.opacity) > 0.02 && r.width > 1 && r.height > 1 &&
        r.right > 0 && r.bottom > 0 && r.left < innerWidth && r.top < innerHeight;
      for (let p = e.parentElement; shown && p; p = p.parentElement) { const ps = getComputedStyle(p); if (ps.display === 'none' || ps.visibility === 'hidden' || Number(ps.opacity) < 0.02) shown = false; }
      const clear = cs.color === 'rgba(0, 0, 0, 0)' || cs.color === 'transparent';
      out.push({ sel, shown, masked: /blur\(/.test(cs.filter) && clear, box: { x: r.x, y: r.y, width: r.width, height: r.height } });
    }
  }
  return out;
}

function watch(page, selectors, { intervalMs = 250 } = {}) {
  const t0 = Date.now(), rep = { ok: true, samples: 0, visibleSamples: 0, failures: [], boxes: {}, windows: {} };
  let busy = false, stopped = false;
  const tick = async () => {
    if (busy || stopped) return; busy = true;
    try {
      const t = +((Date.now() - t0) / 1000).toFixed(2), got = await page.evaluate(sample, { selectors }); rep.samples++;
      let any = false;
      for (const g of got) {
        if (!g.shown) continue; any = true;
        rep.boxes[g.sel] = g.box;
        const w = (rep.windows[g.sel] = rep.windows[g.sel] || []), last = w[w.length - 1];
        if (last && t - last[1] <= intervalMs * 2.5 / 1000) last[1] = t; else w.push([t, t]);
        if (!g.masked) { rep.ok = false; rep.failures.push({ t, sel: g.sel }); console.error(`MASK FAILURE at ${t}s: ${g.sel} is on screen and NOT masked`); }
      }
      if (any) rep.visibleSamples++;
    } catch { /* page navigating */ }
    busy = false;
  };
  const timer = setInterval(tick, intervalMs);
  return { stop: async () => { stopped = true; clearInterval(timer); while (busy) await new Promise((r) => setTimeout(r, 20)); return rep; } };
}

async function reference({ url, selectors, out, prepare, launch, viewport }) {
  const PJ = require('../lib/project.js'), RV = PJ.recordViewport(PJ.read());
  viewport = viewport || { width: RV.width, height: RV.height };   // same viewport as the recording
  const { chromium } = require(require.resolve('playwright', { paths: [process.cwd(), __dirname] }));
  const channel = process.env.CHROME_CHANNEL === undefined ? 'chrome' : process.env.CHROME_CHANNEL;
  const browser = await chromium.launch(launch || (channel ? { channel, headless: true, args: ['--hide-scrollbars'] } : { headless: true, args: ['--hide-scrollbars'] }));
  try {
    const page = await (await browser.newContext({ viewport, ...(viewport.width < 800 && RV.mobile ? { isMobile: true, hasTouch: true } : {}) })).newPage();   // no mask, no recording
    await page.goto(url); await page.evaluate(() => document.fonts.ready);
    if (prepare) await prepare(page);
    await page.waitForTimeout(300);
    const got = await page.evaluate(sample, { selectors }), boxes = {};
    for (const g of got) if (g.shown) boxes[g.sel] = { x: Math.round(g.box.x), y: Math.round(g.box.y), width: Math.round(g.box.width), height: Math.round(g.box.height) };
    if (!Object.keys(boxes).length) throw new MaskError('reference: none of the selectors is on screen after prepare(page): navigate to the view that shows the field');
    await page.screenshot({ path: out });
    fs.writeFileSync(out + '.boxes.json', JSON.stringify(boxes, null, 1));
    return boxes;
  } finally { await browser.close(); }
}

module.exports = { install, verify, watch, reference, MaskError, STYLE_ID };
