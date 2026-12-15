#!/usr/bin/env node
// Approval gate for paid voice generation. Run from the project folder (the one with narration/ and motion/).
//
//   node <skill>/scripts/approve.js status
//   node <skill>/scripts/approve.js script  --quote="<the user's own words>"
//   node <skill>/scripts/approve.js picture --quote="<the user's own words>"
//
// Voice generation (narrate.js with the elevenlabs engine, and any ElevenLabs plugin call) needs BOTH approvals:
//   script   the text in narration/scenes.json is final. Approved in chat, by a yes to "is this script final?".
//   picture  every scene is built and checked (lint, mute stills, overlap audit) and the user has confirmed it.
// Each approval stores a SHA-256 hash of the files it covers, so any later edit to the script or to a scene
// file makes the approval stale and blocks paid calls until the user confirms again. The quote is the user's own
// words, kept as evidence. Only the agent runs this, and only after the user has replied in chat to the question.
// `status` exits 0 only when both approvals match the current files.
//
// Stores narration/approvals.json. Nothing here calls any API or spends credits.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const FILE = path.join('narration', 'approvals.json');
const sha = (buf) => crypto.createHash('sha256').update(buf).digest('hex');

function readScenes() {
  const p = path.join('narration', 'scenes.json');
  if (!fs.existsSync(p)) throw new Error('narration/scenes.json not found: run this from the project folder');
  return { raw: fs.readFileSync(p), list: JSON.parse(fs.readFileSync(p, 'utf8')) };
}
const pad = (i) => `s${String(i + 1).padStart(2, '0')}`;
// A scene is built when it has its source: a motion page, a live-recording script, or a recorded clip.
// (A live-recorded scene has no HTML page, so requiring one would block approval for walkthroughs with voice.)
function sceneSource(i) {
  const n = pad(i);
  for (const f of [`motion/${n}.html`, `motion/${n}.js`, `live/${n}.js`, `live/${n}.mjs`]) if (fs.existsSync(f)) return f;
  const dir = path.join('out', 'motion');
  if (fs.existsSync(dir)) { const m = fs.readdirSync(dir).filter((x) => x.startsWith(n + '-') && x.endsWith('.mp4') && !x.endsWith('-mute.mp4')).sort(); if (m.length) return path.join(dir, m[0]); }
  return null;
}

function scriptHash() { return sha(readScenes().raw); }

function pictureHash() {
  const { raw, list } = readScenes();
  const h = crypto.createHash('sha256');
  h.update(raw);
  list.forEach((_, i) => {
    const f = sceneSource(i);
    if (!f) throw new Error(`scene ${pad(i)} is not built: expected motion/${pad(i)}.html, live/${pad(i)}.js or a clip out/motion/${pad(i)}-<lang>.mp4`);
    h.update(f + '\n'); h.update(fs.readFileSync(f));
  });
  return h.digest('hex');
}

function load() {
  if (!fs.existsSync(FILE)) return {};
  return JSON.parse(fs.readFileSync(FILE, 'utf8'));
}

// Returns { ok, lines }. ok is true only when both approvals exist and their hashes match today's files.
function check() {
  const a = load();
  const lines = [];
  let ok = true;
  const one = (key, label, current) => {
    const e = a[key];
    if (!e) { ok = false; lines.push(`${label}: NOT APPROVED. Ask the user to confirm, then run: approve.js ${key} --quote="..."`); return; }
    let now;
    try { now = current(); } catch (err) { ok = false; lines.push(`${label}: ${err.message}`); return; }
    if (now !== e.hash) { ok = false; lines.push(`${label}: approved on ${e.approved_at}, but the files changed since. Ask the user to confirm again.`); return; }
    lines.push(`${label}: approved on ${e.approved_at} ("${e.quote}")`);
  };
  one('script', 'script', scriptHash);
  one('picture', 'picture', pictureHash);
  return { ok, lines };
}

module.exports = { check };

if (require.main === module) {
  const [cmd, ...rest] = process.argv.slice(2);
  const quote = ((rest.find((x) => x.startsWith('--quote=')) || '').slice('--quote='.length)).trim();
  if (!cmd || cmd === 'status') {
    const r = check();
    console.log('Voice generation approvals:');
    r.lines.forEach((l) => console.log('  ' + l));
    console.log(r.ok ? 'READY: paid voice generation may run.' : 'BLOCKED: do not call any paid voice service yet.');
    process.exit(r.ok ? 0 : 1);
  }
  if (cmd === 'script' || cmd === 'picture') {
    if (quote.length < 3) { console.error('refused: give the user\'s own words as --quote="..." (a confirmation in chat)'); process.exit(2); }
    if (cmd === 'picture' && !load().script) { console.error('refused: approve the script first (the picture depends on it)'); process.exit(2); }
    let hash;
    try { hash = cmd === 'script' ? scriptHash() : pictureHash(); } catch (err) { console.error('refused: ' + err.message); process.exit(2); }
    const a = load();
    a[cmd] = { hash, approved_at: new Date().toISOString(), quote };
    if (cmd === 'script') delete a.picture; // a new script invalidates the picture approval
    fs.mkdirSync(path.dirname(FILE), { recursive: true });
    fs.writeFileSync(FILE, JSON.stringify(a, null, 2) + '\n');
    console.log(`recorded ${cmd} approval (${hash.slice(0, 12)}...) in ${FILE}`);
    process.exit(0);
  }
  console.error('usage: approve.js status | script --quote="..." | picture --quote="..."');
  process.exit(2);
}
