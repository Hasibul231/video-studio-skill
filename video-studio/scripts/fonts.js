#!/usr/bin/env node
// Fonts for the video and its captions: suggest, install from several sources, and verify nothing falls back.
// Run from the project folder.
//
//   node <skill>/scripts/fonts.js list [--role=headline|body|caption|mono] [--script=latin|bengali|arabic|devanagari|cyrillic] [--mood=bold]
//   node <skill>/scripts/fonts.js suggest                      pairing for this project's type and languages, with the reason
//   node <skill>/scripts/fonts.js choose --headline="Poppins" --body="Inter" --caption="Inter" [--source=google|fontsource|auto]
//   node <skill>/scripts/fonts.js install "Family" [--weights=400,600,700] [--subsets=latin,bengali] [--source=google|fontsource|file|system]
//                                                 [--file=path/to/font.woff2 --licence="where it is licensed from"]
//   node <skill>/scripts/fonts.js verify <scene.html> [lang]   renders the scene in Chrome and reports text that fell back to a default font
//
// Sources (why several: no single one covers every family, licence or network situation):
//   google      Google Fonts CSS API. Open-source families (all of the shortlist are SIL OFL 1.1), free for commercial use (check the family's licence page). Downloads
//               the .woff2 files once into the project; renders never touch the network.
//   fontsource  npm packages (@fontsource/<id>) that bundle the same open-source families with their own per-script files. Works
//               when the Google API is blocked, and pins a version.
//   file        a font file the user supplies (a paid or brand font). Needs --licence="..." so the licence is on record; the skill
//               never fetches commercial fonts.
//   system      a font already installed on this machine (declares the name only; not portable to another machine, so avoid for a
//               deliverable). auto = google, then fontsource.
//
// What it writes: motion/fonts/<family>/*.woff2, motion/lib/fonts.css (@font-face blocks and the CSS variables --f-head --f-body
// --f-cap), and in project.json a `fonts` entry; every choice is recorded in DECISIONS.md. Scenes use var(--f-head), var(--f-body)
// and the caption bar uses var(--f-cap). Why local files: frames are rendered in parallel Chrome workers; a font fetched from the
// network can arrive after the first frame, so early frames would show a fallback. Local files plus `document.fonts.ready` are exact.
const fs = require('fs');
const path = require('path');
const https = require('https');
const { spawnSync } = require('child_process');
const D = require('./lib/docs.js');
const DB = JSON.parse(fs.readFileSync(path.join(__dirname, 'lib', 'fonts.json'), 'utf8'));
const args = process.argv.slice(2), cmd = args[0] || 'list';
const flag = (n, d) => { const a = args.find((x) => x.startsWith('--' + n + '=')); return a ? a.slice(n.length + 3) : d; };
const pos = args.slice(1).filter((a) => !a.startsWith('--'));
const die = (m) => { console.error(m); process.exit(2); };
const readProj = () => { try { return JSON.parse(fs.readFileSync('project.json', 'utf8')); } catch { return null; } };
const slug = (f) => f.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36';

function get(url, binary) {
  return new Promise((res, rej) => {
    const req = https.get(url, { headers: { 'User-Agent': UA } }, (r) => {
      if (r.statusCode >= 300 && r.statusCode < 400 && r.headers.location) return get(r.headers.location, binary).then(res, rej);
      if (r.statusCode !== 200) return rej(new Error(`HTTP ${r.statusCode} for ${url}`));
      const c = []; r.on('data', (d) => c.push(d)); r.on('end', () => res(binary ? Buffer.concat(c) : Buffer.concat(c).toString('utf8')));
    });
    req.on('error', rej); req.setTimeout(20000, () => req.destroy(new Error('timeout ' + url)));
  });
}

function subsetsFor(p) {
  const set = new Set(['latin']);
  for (const l of String((p && p.languages) || 'en').split(',').map((x) => x.trim().toLowerCase())) for (const s of DB.languages[l] || ['latin']) set.add(s);
  return [...set];
}
const covers = (fam, subs) => { const f = DB.families[fam]; return !f || subs.filter((s) => s !== 'latin-ext').every((s) => f.scripts.includes(s)); };

if (cmd === 'list') {
  const role = flag('role'), script = flag('script'), mood = flag('mood');
  for (const [name, f] of Object.entries(DB.families)) {
    if (role && !f.roles.includes(role)) continue; if (script && !f.scripts.includes(script)) continue; if (mood && !f.mood.includes(mood)) continue;
    console.log(`${name.padEnd(24)} ${f.roles.join('/').padEnd(24)} ${f.scripts.join(',').padEnd(30)} ${f.note}`);
  }
  process.exit(0);
}

if (cmd === 'suggest') {
  const p = readProj() || {}, type = DB.pairings[p.type] ? p.type : 'other', subs = subsetsFor(p);
  let pair = Object.assign({}, DB.pairings[type]);
  const nonLatin = subs.find((s) => DB.script_pairings[s]);
  console.log(`Project: type ${type}, languages ${(p.languages || 'en')}, scripts ${subs.join(', ')}`);
  console.log(`Suggested for the ${type} tone: headline ${pair.headline}, body ${pair.body}, caption ${pair.caption}. ${pair.why}`);
  if (nonLatin) {
    const sp = DB.script_pairings[nonLatin];
    console.log(`For ${nonLatin} text use ${sp.headline} (headline), ${sp.body} (body), ${sp.caption} (caption). ${sp.why}`);
    console.log('Videos with two languages: each language is rendered separately, so each can have its own pairing; the Latin face can stay for English parts.');
  }
  const need = subs.filter((x) => x !== 'latin'), seenF = new Set();
  for (const k of ['headline', 'body', 'caption']) { const f = pair[k]; if (seenF.has(f)) continue; seenF.add(f); const miss = need.filter((x) => !(DB.families[f] || { scripts: [] }).scripts.includes(x) && x !== 'latin-ext'); if (miss.length) console.log(`note: ${f} has no ${miss.join('/')} letters: in a ${miss.join('/')} version use the script pairing above.`); }
  console.log('Alternatives: node fonts.js list --role=headline --mood=<bold|friendly|editorial|techy>. Listen with the eyes: render a still of the real headline and caption in the candidates before choosing. Then: fonts.js choose --headline=.. --body=.. --caption=..');
  process.exit(0);
}

async function installGoogle(family, weights, subsets, dir) {
  const fam = family.replace(/ /g, '+'), w = weights.join(';');
  const css = await get(`https://fonts.googleapis.com/css2?family=${fam}:wght@${w}&display=swap`);
  const blocks = [...css.matchAll(/\/\*\s*([\w-]+)\s*\*\/\s*(@font-face\s*\{[^}]*\})/g)].map((m) => ({ subset: m[1], text: m[2] }));
  if (!blocks.length) throw new Error('no @font-face in the response (family name wrong or the family has no weight ' + w + ')');
  const out = []; let n = 0;
  for (const b of blocks) {
    if (!subsets.includes(b.subset)) continue;
    const url = /url\((https:[^)]+)\)/.exec(b.text); if (!url) continue;
    const weight = /font-weight:\s*(\d+)/.exec(b.text)[1], style = /font-style:\s*(\w+)/.exec(b.text)[1], range = /unicode-range:\s*([^;]+);/.exec(b.text);
    const file = `${slug(family)}-${b.subset}-${weight}${style === 'italic' ? '-italic' : ''}.woff2`;
    fs.writeFileSync(path.join(dir, file), await get(url[1], true)); n++;
    out.push(`@font-face{font-family:'${family}';font-style:${style};font-weight:${weight};font-display:block;src:url('../fonts/${slug(family)}/${file}') format('woff2');${range ? 'unicode-range:' + range[1] + ';' : ''}}`);
  }
  if (!n) throw new Error(`the family has none of the subsets ${subsets.join(', ')}`);
  return out;
}

function installFontsource(family, weights, subsets, dir) {
  const id = (DB.families[family] && DB.families[family].fontsource) || slug(family);
  if (!fs.existsSync(path.join('node_modules', '@fontsource', id))) {
    const r = spawnSync('npm', ['install', '--save-dev', '--no-audit', '--no-fund', `@fontsource/${id}`], { encoding: 'utf8' });
    if (r.status !== 0) throw new Error(`npm install @fontsource/${id} failed: ${(r.stderr || '').split('\n')[0]}`);
  }
  const base = path.join('node_modules', '@fontsource', id), out = []; let n = 0;
  for (const sub of subsets) for (const w of weights) {
    const cssf = path.join(base, `${sub}-${w}.css`); if (!fs.existsSync(cssf)) continue;
    const css = fs.readFileSync(cssf, 'utf8');
    for (const m of css.matchAll(/@font-face\s*\{[^}]*\}/g)) {
      const u = /url\(\.\/files\/([^)]+\.woff2)\)/.exec(m[0]); if (!u) continue;
      fs.copyFileSync(path.join(base, 'files', u[1]), path.join(dir, u[1])); n++;
      const range = /unicode-range:\s*([^;]+);/.exec(m[0]), style = /font-style:\s*(\w+)/.exec(m[0]);
      out.push(`@font-face{font-family:'${family}';font-style:${style ? style[1] : 'normal'};font-weight:${w};font-display:block;src:url('../fonts/${slug(family)}/${u[1]}') format('woff2');${range ? 'unicode-range:' + range[1] + ';' : ''}}`);
    }
  }
  if (!n) throw new Error(`@fontsource/${id} has no files for subsets ${subsets.join(', ')} and weights ${weights.join(', ')}`);
  return out;
}

function readCss() { try { return fs.readFileSync('motion/lib/fonts.css', 'utf8'); } catch { return ''; } }
function writeCss(family, faceLines, vars) {
  let css = readCss();
  const mark = (f) => [`/* font:${f}:begin */`, `/* font:${f}:end */`];
  if (faceLines) { const [b, e] = mark(family); const i = css.indexOf(b); if (i >= 0) css = css.slice(0, i) + css.slice(css.indexOf(e) + e.length).replace(/^\n/, ''); css = css.replace(/\n*$/, '\n') + `${b}\n${faceLines.join('\n')}\n${e}\n`; }
  if (vars) { css = css.replace(/\/\* vars:begin \*\/[\s\S]*?\/\* vars:end \*\/\n?/, ''); css += `/* vars:begin */\n:root{--f-head:${vars.head};--f-body:${vars.body};--f-cap:${vars.cap};}\n/* vars:end */\n`; }
  fs.mkdirSync('motion/lib', { recursive: true }); fs.writeFileSync('motion/lib/fonts.css', css);
}
const stack = (f, mono) => `'${f}',${mono ? 'ui-monospace,monospace' : 'system-ui,sans-serif'}`;

async function install(family, o) {
  const p = readProj(), subsets = (o.subsets || subsetsFor(p).join(',')).split(','), weights = (o.weights || '400,600,700').split(',').map(Number);
  const dir = path.join('motion', 'fonts', slug(family));
  const cleanup = () => { try { fs.rmdirSync(dir); } catch { /* not empty or absent */ } };
  let source = o.source || 'auto', lines, used = source;
  if (source === 'system') { console.log(`system font "${family}": declared by name only. It exists on this machine but not on another one: not portable for a deliverable.`); return { lines: null, used: 'system' }; }
  if (source === 'file') {
    fs.mkdirSync(dir, { recursive: true });
    if (!o.file || !fs.existsSync(o.file)) { cleanup(); die('--source=file needs --file=<an existing .woff2/.woff/.ttf/.otf>'); }
    if (!o.licence) { cleanup(); die('--source=file needs --licence="..." (where the font is licensed from and that this use is allowed). Commercial fonts are the user\'s to license; the skill never fetches them.'); }
    const ext = path.extname(o.file).slice(1).toLowerCase(), name = `${slug(family)}-custom${ext ? '.' + ext : ''}`;
    fs.copyFileSync(o.file, path.join(dir, name)); const fmt = { woff2: 'woff2', woff: 'woff', ttf: 'truetype', otf: 'opentype' }[ext] || 'truetype';
    lines = weights.map((w) => `@font-face{font-family:'${family}';font-weight:${o.weightOne || w};font-display:block;src:url('../fonts/${slug(family)}/${name}') format('${fmt}');}`).slice(0, 1);
    return { lines, used: 'file', licence: o.licence };
  }
  fs.mkdirSync(dir, { recursive: true });
  const tryOrder = source === 'auto' ? ['google', 'fontsource'] : [source];
  let lastErr;
  for (const s of tryOrder) {
    try { lines = s === 'google' ? await installGoogle(family, weights, subsets, dir) : installFontsource(family, weights, subsets, dir); used = s; break; }
    catch (e) { lastErr = e; console.error(`${s}: ${e.message}`); }
  }
  if (!lines) { cleanup(); die(`could not install "${family}" from ${tryOrder.join(' or ')}: ${lastErr && lastErr.message}. Check the family name (exact Google Fonts spelling), the network, or use --source=file with a licensed file.`); }
  return { lines, used };
}

if (cmd === 'install') {
  const family = pos[0]; if (!family) die('usage: fonts.js install "Family" [--weights=400,700] [--subsets=latin] [--source=google|fontsource|file|system]');
  install(family, { weights: flag('weights'), subsets: flag('subsets'), source: flag('source'), file: flag('file'), licence: flag('licence') }).then((r) => {
    if (r.lines) writeCss(family, r.lines, null);
    const p = readProj(); if (p) { p.fonts = p.fonts || {}; p.fonts.installed = Object.assign(p.fonts.installed || {}, { [family]: { source: r.used, licence: r.licence || (r.used === 'google' || r.used === 'fontsource' ? 'open source (check the family\'s licence page)' : 'n/a') } }); fs.writeFileSync('project.json', JSON.stringify(p, null, 2) + '\n'); }
    console.log(`installed "${family}" from ${r.used}${r.lines ? `: ${r.lines.length} face(s) in motion/lib/fonts.css, files in motion/fonts/${slug(family)}/` : ''}`);
    if (r.used === 'google' || r.used === 'fontsource') console.log('licence: open-source family (the shortlist is SIL OFL 1.1): free for commercial use; read the family\'s licence page for a client project. Keep the licence file if you redistribute the font.');
  }).catch((e) => die(e.message));
}

if (cmd === 'choose') {
  const head = flag('headline'), body = flag('body'), cap = flag('caption') || body;
  if (!head || !body) die('usage: fonts.js choose --headline="Poppins" --body="Inter" [--caption="Inter"] [--source=auto]');
  (async () => {
    const p = readProj(), subs = subsetsFor(p), done = new Set();
    for (const f of [head, body, cap]) {
      if (done.has(f)) continue; done.add(f);
      if (!covers(f, subs.filter((s) => s !== 'latin'))) console.error(`warning: ${f} may not cover ${subs.join(', ')}. Letters in the missing script will show in a fallback font.`);
      const r = await install(f, { source: flag('source'), weights: f === head ? '600,700,800' : '400,600,700' });
      if (r.lines) writeCss(f, r.lines, null);
      if (p) { p.fonts = p.fonts || {}; p.fonts.installed = Object.assign(p.fonts.installed || {}, { [f]: { source: r.used, licence: r.licence || 'open source (check the family\'s licence page)' } }); }
      console.log(`  ${f}: ${r.used}`);
    }
    writeCss(null, null, { head: stack(head), body: stack(body), cap: stack(cap) });
    if (p) { p.fonts = Object.assign(p.fonts || {}, { headline: head, body, caption: cap }); fs.writeFileSync('project.json', JSON.stringify(p, null, 2) + '\n'); D.addDecision(`Fonts: headline ${head}, body ${body}, caption ${cap}`, flag('why') || 'chosen with the user from the suggested pairing', 'user'); }
    console.log(`chosen: headline ${head}, body ${body}, caption ${cap}. Scenes use var(--f-head), var(--f-body); captions use var(--f-cap). Load motion/lib/fonts.css in every scene.`);
    console.log('next: render a still of the real headline and caption, look at it, then run fonts.js verify on each scene.');
  })().catch((e) => die(e.message));
}

if (cmd === 'verify') {
  const scene = pos[0], lang = pos[1] || 'en'; if (!scene) die('usage: fonts.js verify <scene.html> [lang]   (CUES=cues.json for the real timing)');
  let chromium; try { ({ chromium } = require(require.resolve('playwright', { paths: [process.cwd(), __dirname] }))); } catch { die('playwright not found: run setup.sh first'); }
  (async () => {
    const PJ = require('./lib/project.js'), SZ = PJ.size(PJ.read());
    let cues = { sent: [{ text: 'x', t0: 0.4, t1: 1.6 }], total: 6 }; if (process.env.CUES) cues = JSON.parse(fs.readFileSync(process.env.CUES, 'utf8'));
    const channel = process.env.CHROME_CHANNEL === undefined ? 'chrome' : process.env.CHROME_CHANNEL;
    const b = await chromium.launch(channel ? { channel, headless: true } : { headless: true });
    const page = await b.newPage({ viewport: { width: SZ.w, height: SZ.h } });
    await page.goto('file://' + path.resolve(scene) + `?lang=${lang}&w=${SZ.w}&h=${SZ.h}`); await page.evaluate(() => document.fonts.ready);
    await page.evaluate((c) => window.__init(c), cues); await page.evaluate(() => document.fonts.ready);
    const res = { seen: {}, fallback: {} };
    for (const t of [0, cues.total * 0.25, cues.total * 0.5, cues.total * 0.75, cues.total - 0.1]) {
      await page.evaluate((x) => window.__seek(x), t); await page.evaluate(() => document.fonts.ready);
      const r = await page.evaluate(() => {
        const loaded = new Set([...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replace(/["']/g, '')));
        const GENERIC = /^(system-ui|sans-serif|serif|monospace|ui-monospace|cursive|fantasy|-apple-system|blinkmacsystemfont)$/i;
        const seen = {}, fb = {};
        const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        for (let n; (n = w.nextNode());) {
          const txt = n.textContent.trim(); if (!txt) continue; const e = n.parentElement, cs = getComputedStyle(e); if (cs.visibility === 'hidden' || +cs.opacity === 0 || cs.display === 'none') continue;
          const fam = cs.fontFamily.split(',')[0].replace(/["']/g, '').trim(); seen[fam] = (seen[fam] || 0) + 1;
          if (!GENERIC.test(fam) && !loaded.has(fam)) fb[fam] = (fb[fam] || 0) + 1; else if (GENERIC.test(fam)) fb['(default) ' + fam] = (fb['(default) ' + fam] || 0) + 1;
        }
        return { seen, fb, loaded: [...loaded] };
      });
      for (const [k, v] of Object.entries(r.seen)) res.seen[k] = Math.max(res.seen[k] || 0, v);
      for (const [k, v] of Object.entries(r.fb)) res.fallback[k] = Math.max(res.fallback[k] || 0, v);
    }
    await b.close();
    console.log(`fonts used in ${scene}: ${Object.entries(res.seen).map(([k, v]) => `${k} (${v})`).join(', ') || '(no visible text)'}`);
    const bad = Object.entries(res.fallback);
    if (bad.length) { bad.forEach(([k, v]) => console.log(`  WARN  ${v} text node(s) use ${k.startsWith('(default)') ? 'the browser default (' + k.slice(10) + ')' : '"' + k + '" which is not loaded (falls back to a default font)'}`)); console.log('  Install the family with fonts.js, load motion/lib/fonts.css in the scene, and use var(--f-head) or var(--f-body).'); process.exit(1); }
    console.log('  fonts OK: every visible text uses a loaded font'); process.exit(0);
  })().catch((e) => die(e.message));
}
if (!['list', 'suggest', 'install', 'choose', 'verify'].includes(cmd)) die('usage: fonts.js list|suggest|choose|install|verify (see the header of this file)');
