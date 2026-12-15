#!/usr/bin/env node
// Overlap audit for motion scenes (review gate 2). Loads the scene in headless Chrome, calls window.__init(cues),
// steps window.__seek(t) at ~10 fps across the whole scene (no screenshots, a few seconds per scene) and measures
// every painted element: effective opacity (opacity and visibility multiplied down the tree) and bounding box.
//
// Usage (from the project folder, same CUES / NARRATION / CHROME_CHANNEL env as capture.js):
//   CUES=narration/cues/en/s01.json node <skill-path>/scripts/audit.js motion/s01.html en [--fps=10] [--quiet] [--strict]
//
// WHAT IS JUDGED (the rules that keep a busy, well-built scene quiet)
//   * Only things that carry content: text, an image/canvas/video, an <svg> (an icon is ONE thing, its paths are
//     not looked at) or a card that holds such things. A bare coloured shape with nothing in it (a ring, a frame,
//     a blob, a particle) is not judged. Opt a bare shape in with data-content (a bar in a bar chart, say).
//   * A "component" is judged as a whole. Its parts (a phone's screen and notch, a locker's door and LED, the paths
//     of an icon, the text and icon inside one chip) never count against each other. A component is the nearest
//     ancestor-or-self whose own opacity/visibility is animated (the thing that appears and disappears by itself);
//     failing that, the outermost painted ancestor (ignoring full-screen backdrops).
//   * Decorative things are never judged: an element that is, or sits inside, class "blob", aria-hidden="true", or
//     anything with a data-decor attribute. Mark background art that way.
//   * Pairs where one is an ancestor of the other, pairs where a plain surface (background/border, no text) fully
//     contains the smaller one (text on a card, lockers in their frame), and (for STACKED) two plain surfaces of
//     which one is under 40% of the other's area (a stamp or badge on a card), are skipped. Text on a card is
//     measured on the text itself, not on the card box, so a badge in a card's corner is not a hit.
//   * Full-screen backgrounds and the caption bar (#cap, [data-caption], .caption) are ignored.
//
// REPORTS (times in seconds, things named by id, or class + position + text). Exit 1 if any problem, 2 on bad usage.
//   OVERLAP    a thing fading OUT shares screen area (>10% of the smaller one) with one fading IN
//   STACKED    two visible things overlap by >60% of the smaller one and neither contains the other
//   SAFEZONE   scene content inside y 944-1024 for at least 0.4 s while the caption bar is showing (a quick pass
//              through the zone while sliding in or out is not reported)
//   EXCLUSIVE  registered mode: window.__exclusive = [['#beatA', '#beatB'], ...] must never be visible together
//   NOTE STUCK informational, not a problem and not in the exit code (unless --strict): a thing is still visible at
//              the very last frame, was revealed during the scene, and something else left after it appeared. A
//              heading that stays all scene is normal; the note exists to catch a banner whose exit was never
//              scheduled. Silence it with window.__endCard = true (held end card) or window.__persistent = ['#logo'].
// Intentional crossfades: list them in window.__allow = [['#a', '#b']] and they are ignored.
let chromium; // project's copy first
try { ({ chromium } = require(require.resolve('playwright', { paths: [process.cwd(), __dirname] }))); } catch { console.error(`playwright not found in ${process.cwd()}: run  npm i -D playwright  (or bash <skill-path>/scripts/setup.sh)`); process.exit(1); }
const fs = require('fs');
const path = require('path');

function loadCues(scenePath, lang) { // same rules as capture.js
  if (process.env.CUES) return JSON.parse(fs.readFileSync(process.env.CUES, 'utf8'));
  const file = process.env.NARRATION || 'narration/scenes.json', data = JSON.parse(fs.readFileSync(file, 'utf8'));
  const name = path.basename(scenePath, '.html');
  const entry = Array.isArray(data) ? data[parseInt(name.replace(/\D/g, ''), 10) - 1] : data[name];
  if (!entry || !entry[lang]) throw new Error(`no narration text for ${name}/${lang} in ${file} (or set CUES=...)`);
  const wps = Number(process.env['WPS_' + lang.toUpperCase()] || (lang === 'bn' ? 2.3 : 2.5));
  const lead = Number(process.env.LEAD || 0.8), tail = Number(process.env.TAIL || 1.2);
  let cur = lead; const sent = [];
  for (const s of entry[lang].split(/(?<=[.।?!])\s+/).filter(Boolean)) { const d = s.split(/\s+/).length / wps + 0.5; sent.push({ text: s, t0: cur, t1: cur + d - 0.1 }); cur += d; }
  return { sent, total: cur + tail };
}

// ---- runs inside the page -------------------------------------------------------------------------------------
// Returns static facts per element, and per sample the visible "atoms": [elementIndex, visibility, x0, y0, x1, y1, kind]
// kind 0 = text or media (content), 1 = plain surface (background/border, no text). An element with both text and a
// surface gives two atoms.
function probe({ cues, fps, W, H }) {
  const els = [], idx = new Map();
  const SKIP = /^(SCRIPT|STYLE|LINK|META|TITLE|HEAD|NOSCRIPT)$/;
  const walk = (e, anc) => {
    if (SKIP.test(e.tagName)) return;
    const i = els.length; idx.set(e, i); els.push({ e, anc, own: [1, 1], text: false, media: false, surf: false, big: false, seen: false });
    if (e.tagName.toLowerCase() === 'svg') return;               // an svg is one thing: its paths are never walked
    [...e.children].forEach((c) => walk(c, [...anc, i]));
  };
  [...document.body.children].forEach((c) => walk(c, []));
  const sel = (q) => els.reduce((o, x, i) => (x.e.matches(q) || x.e.closest(q) ? o.concat(i) : o), []);
  els.forEach((x) => {
    x.cap = !!x.e.closest('#cap,[data-caption],.caption');
    x.decor = !!x.e.closest('.blob,[aria-hidden="true"],[data-decor]');
    x.dataContent = x.e.hasAttribute('data-content');
  });
  const groups = (window.__exclusive || []).map(([a, b]) => ({ a: sel(a), b: sel(b), names: [a, b] }));
  const keep = (window.__persistent || []).flatMap(sel), samples = [], steps = Math.ceil(cues.total * fps);
  for (let k = 0; k <= steps; k++) {
    const t = Math.min(k / fps, cues.total); window.__seek(t);
    const row = [], vis = new Array(els.length).fill(0), vs = new Array(els.length).fill('visible');
    els.forEach((x, i) => {
      const e = x.e, cs = getComputedStyle(e), pv = x.anc.length ? vs[x.anc[x.anc.length - 1]] : 'visible';
      const hidden = cs.visibility === 'hidden' || cs.visibility === 'collapse'; vs[i] = cs.visibility;
      const par = x.anc.length ? vis[x.anc[x.anc.length - 1]] : 1, own = cs.display === 'none' ? 0 : Number(cs.opacity) * (hidden && pv !== 'hidden' ? 0 : 1);
      vis[i] = par * own * (hidden ? 0 : 1);
      if (cs.display !== 'none') { x.own[0] = Math.min(x.own[0], own); x.own[1] = Math.max(x.own[1], own); } // own factor, to find independently animated things
      const text = [...e.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim());
      const isSvg = e.tagName.toLowerCase() === 'svg', media = isSvg || /^(IMG|CANVAS|VIDEO|PICTURE)$/i.test(e.tagName);
      const surf = (cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && cs.backgroundColor !== 'transparent') || cs.backgroundImage !== 'none' || (parseFloat(cs.borderTopWidth) > 0 && cs.borderTopStyle !== 'none');
      x.text = x.text || text.length > 0; x.media = x.media || media; x.surf = x.surf || surf;
      if (vis[i] < 0.02) return;
      const clip = (r) => [Math.max(0, r.left), Math.max(0, r.top), Math.min(W, r.right), Math.min(H, r.bottom)];
      const add = (b, kind) => { if (b[2] - b[0] < 1 || b[3] - b[1] < 1) return; if ((b[2] - b[0]) * (b[3] - b[1]) >= 0.9 * W * H) x.big = true; row.push([i, +vis[i].toFixed(3), ...b, kind]); x.seen = true; };
      if (media) add(clip(e.getBoundingClientRect()), 0);
      if (surf && !media) add(clip(e.getBoundingClientRect()), 1);
      if (text.length && !media) { const rg = document.createRange(); rg.setStartBefore(text[0]); rg.setEndAfter(text[text.length - 1]); add(clip(rg.getBoundingClientRect()), 0); }
    });
    samples.push({ t, row });
  }
  const label = (e) => { if (e.id) return '#' + e.id; const c = [...e.classList].filter((n) => n !== 'o').slice(0, 2).join('.'), r = e.getBoundingClientRect();
    const tx = ((e.innerText || e.textContent || '').trim().replace(/\s+/g, ' ')).slice(0, 22);
    return e.tagName.toLowerCase() + (c ? '.' + c : '') + (tx ? ` "${tx}"` : '') + ` @${Math.round(r.left)},${Math.round(r.top)}`; };
  return { els: els.map((x, i) => ({ sel: label(x.e), anc: x.anc, cap: x.cap, decor: x.decor, dataContent: x.dataContent, own: x.own, text: x.text, media: x.media, surf: x.surf, big: x.big, seen: x.seen, keep: keep.includes(i) })),
    samples, groups, endCard: window.__endCard === true, allow: (window.__allow || []).map(([a, b]) => [sel(a), sel(b)]) };
}

(async () => {
  const args = process.argv.slice(2), pos = args.filter((a) => !a.startsWith('--')), quiet = args.includes('--quiet'), strict = args.includes('--strict');
  const fps = Number((args.find((a) => a.startsWith('--fps=')) || '').slice(6)) || 10;
  if (pos.length < 2) { console.error('usage: node <skill-path>/scripts/audit.js <scene.html> <lang> [--fps=10] [--quiet] [--strict]'); process.exit(2); }
  const [scenePath, lang] = pos, cues = loadCues(scenePath, lang);
  const channel = process.env.CHROME_CHANNEL === undefined ? 'chrome' : process.env.CHROME_CHANNEL;
  const browser = await chromium.launch(channel ? { channel, headless: true } : { headless: true });
  const PJ = require('./lib/project.js'), SZ = PJ.size(PJ.read());
  const CAPB = SZ.h > SZ.w ? 260 : 56, CAPLO = SZ.h - CAPB - (SZ.h > SZ.w ? 160 : 80), CAPHI = SZ.h - CAPB;   // caption bar zone (matches kit-min.js)
  const page = await browser.newPage({ viewport: { width: SZ.w, height: SZ.h }, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => console.error('PAGE ERROR:', e.message));
  await page.goto('file://' + path.resolve(scenePath) + `?lang=${lang}&w=${SZ.w}&h=${SZ.h}`);
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate((c) => window.__init(c), cues);
  const D = await page.evaluate(probe, { cues, fps, W: SZ.w, H: SZ.h }); await browser.close();

  const { els, samples } = D, f2 = (x) => x.toFixed(1), problems = [], notes = [];
  const minRun = Math.max(2, Math.round(0.15 * fps)), safeRun = Math.max(2, Math.ceil(0.4 * fps));

  // ---- components: nearest independently-animated ancestor-or-self, else outermost painted non-backdrop ancestor
  const independent = (i) => els[i].own[1] - els[i].own[0] > 0.02;
  const painted = (i) => els[i].text || els[i].media || els[i].surf;
  const unit = els.map((x, i) => {
    const chain = [...x.anc, i];
    for (let j = chain.length - 1; j >= 0; j--) if (independent(chain[j])) return chain[j];
    for (const j of chain) if (painted(j) && !els[j].big) return j;
    return i;
  });
  const hasContent = new Set();
  els.forEach((x, i) => { if (x.text || x.media || x.dataContent) hasContent.add(unit[i]); });
  const judged = (i) => hasContent.has(unit[i]) && !els[i].decor && !els[i].cap && !els[i].big;
  const isAnc = (a, b) => els[b].anc.includes(a) || els[a].anc.includes(b);
  const area = (r) => (r[4] - r[2]) * (r[5] - r[3]);
  const inter = (p, q) => Math.max(0, Math.min(p[4], q[4]) - Math.max(p[2], q[2])) * Math.max(0, Math.min(p[5], q[5]) - Math.max(p[3], q[3]));
  const allowed = (a, b) => D.allow.some(([p, q]) => (p.includes(a) && q.includes(b)) || (p.includes(b) && q.includes(a)));
  // one thing contains the other: a plain surface (kind 1) at least 10% larger that holds >=90% of the other
  const contains = (c, o) => c[6] === 1 && area(c) >= 1.1 * area(o) && inter(c, o) >= 0.9 * area(o);

  // ---- per-sample checks. Hits are keyed by strings so Map can group them; runs() merges consecutive samples.
  const add = (map, key, k, fr) => { key = String(key); if (!map.has(key)) map.set(key, []); map.get(key).push([k, fr]); };
  const runs = (hits, need) => { const res = [];
    for (const [skey, list] of hits) { const key = /^[\d,]+$/.test(skey) ? skey.split(',').map(Number) : skey; let cur = null;
      for (const [k, fr] of list) { if (cur && k - cur.k1 <= 1) { cur.k1 = k; cur.fr = Math.max(cur.fr, fr); } else { if (cur && cur.k1 - cur.k0 + 1 >= need) res.push({ key, ...cur }); cur = { k0: k, k1: k, fr }; } }
      if (cur && cur.k1 - cur.k0 + 1 >= need) res.push({ key, ...cur }); }
    return res; };
  const fade = new Map(), still = new Map(), safe = new Map(), excl = new Map();
  samples.forEach((s, k) => {
    const prev = new Map(k ? samples[k - 1].row.map((r) => [r[0] + ':' + r[6], r[1]]) : []), rows = s.row.filter((r) => judged(r[0]));
    const capShowing = s.row.some((r) => els[r[0]].cap && r[1] > 0.5);
    for (const p of rows) for (const q of rows) {
      if (p[0] >= q[0] || unit[p[0]] === unit[q[0]] || isAnc(p[0], q[0]) || allowed(p[0], q[0]) || contains(p, q) || contains(q, p)) continue;
      const ov = inter(p, q), fr = ov / Math.min(area(p), area(q));
      const dp = p[1] - (prev.get(p[0] + ':' + p[6]) || 0), dq = q[1] - (prev.get(q[0] + ':' + q[6]) || 0);
      if (ov > 1500 && fr > 0.1 && p[1] > 0.05 && q[1] > 0.05 && ((dp < -0.01 && dq > 0.01) || (dq < -0.01 && dp > 0.01))) add(fade, dp < 0 ? [unit[p[0]], unit[q[0]]] : [unit[q[0]], unit[p[0]]], k, fr);
      const badge = p[6] === 1 && q[6] === 1 && Math.min(area(p), area(q)) < 0.4 * Math.max(area(p), area(q)); // a small plain badge/stamp on a bigger card
      if (fr > 0.6 && p[1] >= 0.5 && q[1] >= 0.5 && !badge) add(still, [unit[p[0]], unit[q[0]]].sort((a, b) => a - b), k, fr);
    }
    if (capShowing) for (const r of rows) if (r[1] >= 0.3 && r[5] > CAPLO && r[3] < CAPHI) add(safe, unit[r[0]], k, 1);
    for (const g of D.groups) { const a = s.row.find((r) => g.a.includes(r[0]) && r[1] > 0.02), b = s.row.find((r) => g.b.includes(r[0]) && r[1] > 0.02); if (a && b) add(excl, g.names.join('|'), k, 1); }
  });
  const T = (w) => `${f2(samples[w.k0].t)}-${f2(samples[w.k1].t)} s`, nm = (u) => els[u].sel;
  for (const w of runs(fade, minRun)) problems.push(`OVERLAP   ${T(w)}  ${nm(w.key[1])} arriving over ${nm(w.key[0])} still leaving (${Math.round(w.fr * 100)}% of the smaller)`);
  for (const w of runs(still, minRun)) problems.push(`STACKED   ${T(w)}  ${nm(w.key[0])} and ${nm(w.key[1])} overlap ${Math.round(w.fr * 100)}%`);
  for (const w of runs(safe, safeRun)) problems.push(`SAFEZONE  ${T(w)}  ${nm(w.key)} sits in the caption zone (y ${CAPLO}-${CAPHI}) while a caption shows`);
  for (const w of runs(excl, minRun)) problems.push(`EXCLUSIVE ${T(w)}  ${w.key.replace('|', ' and ')} are visible together`);

  // ---- stuck: a component visible at the last frame, revealed during the scene, never faded afterwards, while another left after
  if (!D.endCard) {
    const units = [...hasContent].filter((u) => !els[u].keep && els.some((x, i) => unit[i] === u && judged(i) && x.seen));
    const series = new Map(units.map((u) => [u, samples.map((s) => s.row.reduce((m, r) => (unit[r[0]] === u && judged(r[0]) ? Math.max(m, r[1]) : m), 0))]));
    const last = samples.length - 1, first = (v) => v.findIndex((x) => x >= 0.5), lastOn = (v) => v.length - 1 - [...v].reverse().findIndex((x) => x >= 0.5);
    const stuck = [];
    for (const [u, v] of series) {
      const f = first(v); if (f < 1 || v[last] < 0.5 || v[0] >= 0.5 || v.slice(f).some((x) => x < v[last] - 0.3)) continue;
      const other = [...series].find(([o, w]) => o !== u && !isAnc(o, u) && first(w) >= 0 && w[last] < 0.02 && lastOn(w) > f);
      if (other) stuck.push({ u, f, o: other[0], ko: lastOn(other[1]) });
    }
    if (stuck.length) {
      const list = stuck.slice(0, 4).map((x) => `${nm(x.u)} from ${f2(samples[x.f].t)} s`).join('; ') + (stuck.length > 4 ? `; and ${stuck.length - 4} more` : '');
      const msg = `STUCK     ${stuck.length} thing(s) stay on screen to the end while ${nm(stuck[0].o)} left at ${f2(samples[stuck[0].ko].t)} s: ${list}. Fine for a heading or a held end card; if one was meant to leave, schedule its exit (or set window.__endCard = true / window.__persistent = ['#logo'] to silence this)`;
      (strict ? problems : notes).push(strict ? msg : 'NOTE ' + msg);
    }
  }
  const nJudged = new Set(samples.flatMap((s) => s.row.filter((r) => judged(r[0])).map((r) => unit[r[0]]))).size;
  if (!quiet) console.log(`audit ${scenePath} (${lang}): ${f2(cues.total)} s, ${samples.length} samples at ${fps} fps, ${nJudged} content components judged`);
  if (notes.length) console.log(notes.join('\n'));
  if (problems.length) { console.log(problems.join('\n')); console.log(`${problems.length} problem(s)${notes.length ? `, ${notes.length} note(s)` : ''}`); process.exit(1); }
  console.log(notes.length ? `all clear (${notes.length} note(s))` : 'all clear');
})().catch((e) => { console.error(e.message); process.exit(1); });
