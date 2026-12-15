// On-screen guidance drawn INSIDE the page so it is captured in the video:
//  - spotlight(): glowing outline + soft dim around the element being explained
//  - clickRing(): expanding ring at the click point
//  - caption(): bottom caption bar (set per cue; language-specific)
const OVERLAY_JS = () => {
  if (window.__ov) return;
  const css = document.createElement('style');
  css.textContent = `
  @keyframes ov-pulse{0%{box-shadow:0 0 0 9999px rgba(10,20,30,.38),0 0 0 0 rgba(255,106,0,.55)}100%{box-shadow:0 0 0 9999px rgba(10,20,30,.38),0 0 0 22px rgba(255,106,0,0)}}
  @keyframes ov-ring{0%{transform:translate(-50%,-50%) scale(.3);opacity:.95}100%{transform:translate(-50%,-50%) scale(2.6);opacity:0}}
  #ov-spot{position:fixed;z-index:2147483640;pointer-events:none;border:3px solid #ff6a00;border-radius:12px;
    box-shadow:0 0 0 9999px rgba(10,20,30,.38);transition:all .35s ease;opacity:0}
  #ov-spot.on{opacity:1;animation:ov-pulse 1.4s infinite}
  .ov-ring{position:fixed;z-index:2147483645;pointer-events:none;width:60px;height:60px;border-radius:50%;
    border:4px solid #ff6a00;animation:ov-ring .7s ease-out forwards}
  #ov-cap{position:fixed;z-index:2147483646;left:50%;bottom:44px;transform:translateX(-50%);max-width:1500px;
    padding:14px 30px;border-radius:14px;background:rgba(8,16,24,.84);color:#fff;font:600 34px/1.35 "Inter","Noto Sans Bengali","Bangla Sangam MN",system-ui,sans-serif;
    text-align:center;opacity:0;transition:opacity .25s;pointer-events:none}
  #ov-cap.on{opacity:1}`;
  document.head.appendChild(css);
  const spot = Object.assign(document.createElement('div'), { id: 'ov-spot' });
  const cap = Object.assign(document.createElement('div'), { id: 'ov-cap' });
  document.body.append(spot, cap);
  window.__ov = { spot, cap };
};

async function ensure(page) { await page.evaluate(OVERLAY_JS); }

async function spotlight(page, locator, { pad = 8 } = {}) {
  await ensure(page);
  await locator.scrollIntoViewIfNeeded().catch(() => {});
  const b = await locator.boundingBox();
  if (!b) return;
  await page.evaluate(({ b, pad }) => {
    const s = window.__ov.spot;
    Object.assign(s.style, { left: b.x - pad + 'px', top: b.y - pad + 'px', width: b.width + pad * 2 + 'px', height: b.height + pad * 2 + 'px' });
    s.classList.add('on');
  }, { b, pad });
}
async function clearSpotlight(page) { await ensure(page); await page.evaluate(() => window.__ov.spot.classList.remove('on')); }

async function clickRing(page, x, y) {
  await ensure(page);
  await page.evaluate(({ x, y }) => {
    const r = document.createElement('div'); r.className = 'ov-ring'; r.style.left = x + 'px'; r.style.top = y + 'px';
    document.body.appendChild(r); setTimeout(() => r.remove(), 800);
  }, { x, y });
}

async function caption(page, text) {
  await ensure(page);
  await page.evaluate((t) => { const c = window.__ov.cap; if (t) { c.textContent = t; c.classList.add('on'); } else c.classList.remove('on'); }, text || '');
}

/** Spotlight an element, glide the cursor to it, ring + click it. */
async function highlightClick(page, locator, { before = 900, after = 600 } = {}) {
  await spotlight(page, locator);
  const b = await locator.boundingBox();
  if (b) await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 30 });
  await page.waitForTimeout(before);
  if (b) await clickRing(page, b.x + b.width / 2, b.y + b.height / 2);
  await locator.click();
  await page.waitForTimeout(after);
  await clearSpotlight(page);
}

module.exports = { spotlight, clearSpotlight, clickRing, caption, highlightClick };
