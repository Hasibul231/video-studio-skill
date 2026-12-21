#!/usr/bin/env node
// Keep a long video project on one track: the task list, the decisions, and a one-screen status.
// Run from the project folder.
//
//   node <skill>/scripts/track.js status                       where we are: brief, next task, recent decisions, approvals
//   node <skill>/scripts/track.js todo                         list tasks
//   node <skill>/scripts/track.js todo add "text" [--phase=Picture]
//   node <skill>/scripts/track.js todo start T05               mark in progress (only one at a time)
//   node <skill>/scripts/track.js todo done T05
//   node <skill>/scripts/track.js todo block T05 --why="waiting for the logo"
//   node <skill>/scripts/track.js decide --text="Use two voices" --why="user asked for variety" [--source=user]
//   node <skill>/scripts/track.js ready                        is the context complete enough to start building? exit 0 or 1
//   node <skill>/scripts/track.js resume --done="..." --inflight="..." --questions="..."   rewrite RESUME.md
//
// The agent must run `status` at the start of every session and after any context compaction, run `todo start` before a
// task and `todo done` after it, and run `decide` whenever the user decides something. The point is that a new session
// continues the same plan instead of inventing one.
const fs = require('fs');
const D = require('./lib/docs.js');
const args = process.argv.slice(2), cmd = args[0] || 'status';
const flag = (n) => { const a = args.find((x) => x.startsWith('--' + n + '=')); return a ? a.slice(n.length + 3) : undefined; };
const pos = args.slice(1).filter((a) => !a.startsWith('--'));
const die = (m) => { console.error(m); process.exit(2); };
const readJson = () => { try { return JSON.parse(fs.readFileSync('project.json', 'utf8')); } catch { return null; } };
const SYM = { ' ': '[ ]', '~': '[~]', x: '[x]', '!': '[!]' };

// Wrong-folder guard. Commands that write (todo add/start/done/block, decide, resume) create or edit DECISIONS.md, TODO.md and
// RESUME.md in the current folder. Run from a sub-folder (for example the Remotion code folder) they used to leave a stray
// second set of files there. Now: if this folder has no project.json but a parent folder does, stop and say where to run it.
const WRITES = (cmd === 'todo' && ['add', 'start', 'done', 'block'].includes(args[1])) || cmd === 'decide' || cmd === 'resume';
if (WRITES && !fs.existsSync('project.json')) {
  const path = require('path');
  let dir = process.cwd(), found = null;
  for (let i = 0; i < 6 && !found; i++) { const up = path.dirname(dir); if (up === dir) break; dir = up; if (fs.existsSync(path.join(dir, 'project.json'))) found = dir; }
  die(found
    ? `No project.json in ${process.cwd()}, but there is one in ${found}. Run track.js from there (cd "${found}"), so the decisions and tasks stay in one place.`
    : 'No project.json here or in the parent folders. Run intake.js init first, or cd to the project folder.');
}

function printTodo(only) {
  const t = D.readTodo(); if (!t.length) return console.log('(no TODO.md yet: run intake.js init)');
  for (const x of t) if (!only || only(x)) console.log(`${SYM[x.state]} ${x.id} ${x.text}`);
}

if (cmd === 'todo') {
  const sub = pos[0];
  if (!sub) { printTodo(); process.exit(0); }
  if (sub === 'add') { if (!pos[1]) die('usage: todo add "text" [--phase=Picture]'); console.log('added ' + D.addTodo(pos.slice(1).join(' '), flag('phase'))); process.exit(0); }
  const id = pos[1]; if (!id) die(`usage: todo ${sub} T05`);
  if (sub === 'start') {
    const cur = D.readTodo().filter((t) => t.state === '~' && t.id.toLowerCase() !== id.toLowerCase());
    if (cur.length) die(`${cur[0].id} is already in progress ("${cur[0].text}"). Finish it (todo done ${cur[0].id}) or block it first. One task at a time keeps the work on one track.`);
    process.exit(D.setTodoState(id, '~') ? 0 : (die('no such task ' + id), 2));
  }
  if (sub === 'done') process.exit(D.setTodoState(id, 'x') ? 0 : (die('no such task ' + id), 2));
  if (sub === 'block') { const w = flag('why'); if (!w) die('say why: todo block T05 --why="..."'); process.exit(D.setTodoState(id, '!', `(blocked: ${w})`) ? 0 : (die('no such task ' + id), 2)); }
  die('todo subcommands: add start done block');
}

if (cmd === 'decide') {
  const text = flag('text'); if (!text) die('usage: decide --text="..." --why="..." [--source=user]');
  console.log('recorded decision #' + D.addDecision(text, flag('why'), flag('source'))); process.exit(0);
}

if (cmd === 'resume') {
  const f = (k, d) => flag(k) || d;
  fs.writeFileSync('RESUME.md', `# Resume\n\n(Updated ${D.today()}.)\n\n- **Done so far:** ${f('done', '(see TODO.md)')}\n- **In flight:** ${f('inflight', '(none)')}\n- **First command to run on resume:** \`node <skill>/scripts/track.js status\`\n- **Open questions for the user:** ${f('questions', '(none)')}\n`);
  console.log('RESUME.md updated'); process.exit(0);
}

if (cmd === 'ready') {
  const p = readJson(), miss = [];
  if (!p) miss.push('no project.json: ask the context questions and run intake.js init');
  else {
    for (const k of ['topic', 'platform', 'type', 'view', 'audience']) if (!p[k] || !String(p[k]).trim()) miss.push(`missing ${k}`);
    if (p.voiceover !== 'silent' && !p.connection) miss.push('voice connection not chosen (api key, plugin or stand-in)');
    if (!p.never) miss.push('"must never appear" not answered (say "nothing" if so)');
    if (!p.claims) miss.push('claims the owner can prove not answered (say "none yet" if so)');
  }
  for (const f of ['BRIEF.md', 'DECISIONS.md', 'TODO.md', 'STORY.md', 'FACTS.md']) if (!D.exists(f)) miss.push('missing ' + f);
  if (D.exists('DECISIONS.md') && !D.lastDecisions(1).length) miss.push('DECISIONS.md has no entries yet (record the intake choices the user made)');
  if (miss.length) { console.log('NOT READY to build:'); miss.forEach((m) => console.log('  - ' + m)); console.log('Ask the user for what is missing; do not guess it.'); process.exit(1); }
  { const f = (p && p.fonts) || {}; if (!f.headline) console.log('NOTE: fonts are not chosen yet. Before building scenes run fonts.js suggest, confirm the pairing with the user and run fonts.js choose (a draft may use system fonts if the user says so; record that with track.js decide).'); }
  console.log('READY: the context is complete. Next: draft STORY.md with the user.'); process.exit(0);
}

if (cmd === 'status') {
  const p = readJson();
  if (!p) { console.log('No project.json here. This is not set up yet: ask the user what the video is about, the platform, the type and mobile or desktop view, then run intake.js init.'); process.exit(1); }
  if (!p.view || !D.exists('DECISIONS.md')) console.log(`UPGRADE  this project was made before the view question and the tracking files. Ask the user: mobile view (vertical) or desktop view (landscape)? Then run: node "${__dirname}/intake.js" set --view=<their answer> --why="upgrade" (this also creates DECISIONS.md, TODO.md, STORY.md, FACTS.md and RESUME.md).`);
  console.log(`PROJECT  ${p.topic}`);
  console.log(`         ${p.platform_label} | ${p.type_label} | ${p.view || '(view not asked yet)'} view | ${p.size} | ${p.length_s} s | ${p.languages} | voices: ${p.voices}`);
  const t = D.readTodo(), cnt = (s) => t.filter((x) => x.state === s).length;
  console.log(`TASKS    ${cnt('x')} done, ${cnt('~')} in progress, ${cnt(' ')} open, ${cnt('!')} blocked`);
  const cur = t.find((x) => x.state === '~'), nxt = t.find((x) => x.state === ' '), blk = t.filter((x) => x.state === '!');
  if (cur) console.log(`NOW      ${cur.id} ${cur.text}`);
  if (blk.length) blk.forEach((b) => console.log(`BLOCKED  ${b.id} ${b.text}`));
  { const f = p.fonts || {}; console.log('FONTS    ' + (f.headline ? `headline ${f.headline}, body ${f.body}, caption ${f.caption}` : 'not chosen yet: node "' + __dirname + '/fonts.js" suggest, confirm with the user, then fonts.js choose')); }
  console.log(`NEXT     ${nxt ? nxt.id + ' ' + nxt.text : '(no open tasks)'}`);
  const dec = D.lastDecisions(3); console.log('DECIDED  ' + (dec.length ? '(last ' + dec.length + ' of the decision file)' : '(none recorded)')); dec.forEach((d) => console.log('         ' + d));
  console.log('FILES    ' + ['BRIEF.md', 'DECISIONS.md', 'TODO.md', 'STORY.md', 'FACTS.md', 'RESUME.md', 'script.md', 'narration/scenes.json'].map((f) => (D.exists(f) ? 'ok ' : 'MISSING ') + f).join(' | '));
  if (D.exists('narration/scenes.json')) { try { const r = require('child_process').spawnSync('node', [__dirname + '/approve.js', 'status'], { encoding: 'utf8' }); console.log('VOICE    ' + (r.stdout || '').split('\n')[0]); } catch {} }
  console.log('RULES    read BRIEF.md and DECISIONS.md before proposing anything; facts only from FACTS.md; ask when unsure; update TODO.md as you go.');
  process.exit(0);
}
die('usage: track.js status | todo [add|start|done|block] | decide | ready | resume');
