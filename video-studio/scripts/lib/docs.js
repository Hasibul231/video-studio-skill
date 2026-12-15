// Shared helpers for the project's living documents. Used by intake.js and track.js.
//
// Why files: a long session, a compaction or a new session forgets chat. These files are the memory, and they cut two
// failure modes: the agent inventing facts (so every fact has a home in FACTS.md with its source) and the agent drifting to
// a different plan (so every decision is in DECISIONS.md, append-only, and the next step is in TODO.md).
//
//   BRIEF.md      what the video is, for whom, where it plays, the derived settings (rewritten by intake.js)
//   DECISIONS.md  every decision the user made, dated, with the reason. Append-only: to reverse one, add a new line.
//   TODO.md       the task list by phase, with ids and states ([ ] open, [~] in progress, [x] done, [!] blocked)
//   STORY.md      the hook, the spine, the beats and the closing line, agreed with the user before scenes are built
//   FACTS.md      every claim, number and name the video states, with its source and whether the owner confirmed it
//   RESUME.md     what is done, what was in flight, the first command to run on resume
//   script.md     (written in Step 2) the scenes, narration and picture notes; narration/scenes.json is its machine form
const fs = require('fs');
const today = () => new Date().toISOString().slice(0, 10);
const exists = (f) => fs.existsSync(f);
const write = (f, t) => fs.writeFileSync(f, t);

const DECISIONS_HEAD = `# Decisions

Every decision the user made about this video, oldest first. Rules for the agent:
- Add a row when the user decides something (a choice, a yes, a no, a change). Use \`node <skill>/scripts/track.js decide --text="..." --why="..."\`.
- Never edit or delete an old row. To reverse a decision, add a new row that says which number it supersedes.
- Before proposing anything, read this file. If a proposal contradicts a row, say so and ask instead of proceeding.

| # | Date | Decision | Why | Source |
|---|---|---|---|---|
`;

const STORY_TEMPLATE = `# Story

Agree this with the user before building any scene. The story is the video's spine; scenes serve it.

- **Hook (first 3 s, or the pain for a pitch):**
- **Who is the viewer, and what do they feel at the start?**
- **Stakes (what is lost if nothing changes):**
- **Turn (the product or idea changes the picture):**
- **Proof (what we show, only from FACTS.md):**
- **Close (the one thing to do or remember):**

## Beats
| # | Beat (one idea) | Picture (noun, verb, motion) | Narration line | Fact used |
|---|---|---|---|---|
`;

const FACTS_TEMPLATE = `# Facts and claims

Every claim, number, name or capability the video states or shows must have a row here. The agent states only what is here.
Unconfirmed rows are not used in the video. Never invent figures, testimonials, logos or endorsements.

| # | Claim or number | Source (page, person, file) | Confirmed by owner? | Used in scene |
|---|---|---|---|---|
`;

const RESUME_TEMPLATE = `# Resume

(Updated by the agent at each phase end and before any break.)

- **Done so far:**
- **In flight:**
- **First command to run on resume:** \`node <skill>/scripts/track.js status\`
- **Open questions for the user:**
`;

const PHASES = [
  ['Context', ['Ask the context questions and run intake.js init (topic, platform, type, view, audience, length, voices, music, never-show list)']],
  ['Research', ['Read the product or topic; put each claim in FACTS.md with its source']],
  ['Story', ['Draft STORY.md and get the user\'s yes on hook, beats and close']],
  ['Script', ['Write script.md and narration/scenes.json; user confirms the script is final (approve.js script)']],
  ['Setup', ['Run setup.sh and preflight.sh; confirm the voice connection with the user']],
  ['Picture', ['Build every scene (lint, mute stills, overlap audit); user confirms the picture (approve.js picture)']],
  ['Voice', ['Choose voices by free preview; generate one scene at a time; align words; pace-check']],
  ['Final', ['Render with real cues, sound effects, mix and join; qc.sh and motion-density.js', 'Caption file, thumbnail, unverified list and hand-over']],
];

function todoTemplate(type) {
  let n = 0, out = `# To do\n\nThe agent keeps this current: mark a task \`[~]\` when starting it and \`[x]\` when done (\`track.js todo start|done N\`). States: \`[ ]\` open, \`[~]\` in progress, \`[x]\` done, \`[!]\` blocked. Only one task is in progress at a time.\n`;
  for (const [ph, tasks] of PHASES) { out += `\n## ${ph}\n`; for (const t of tasks) out += `- [ ] T${String(++n).padStart(2, '0')} ${t}\n`; }
  return out;
}

function ensureFiles(p) {
  const made = [];
  const mk = (f, t) => { if (!exists(f)) { write(f, t); made.push(f); } };
  mk('DECISIONS.md', DECISIONS_HEAD); mk('TODO.md', todoTemplate(p && p.type)); mk('STORY.md', STORY_TEMPLATE); mk('FACTS.md', FACTS_TEMPLATE); mk('RESUME.md', RESUME_TEMPLATE);
  return made;
}

function nextDecisionNumber() {
  try { const m = [...fs.readFileSync('DECISIONS.md', 'utf8').matchAll(/^\|\s*(\d+)\s*\|/gm)]; return m.length ? Math.max(...m.map((x) => +x[1])) + 1 : 1; } catch { return 1; }
}
function addDecision(text, why, source) {
  if (!exists('DECISIONS.md')) write('DECISIONS.md', DECISIONS_HEAD);
  const cell = (s) => String(s || '').replace(/\|/g, '/').replace(/\s*\n\s*/g, ' ').trim();
  const n = nextDecisionNumber();
  fs.appendFileSync('DECISIONS.md', `| ${n} | ${today()} | ${cell(text)} | ${cell(why) || '-'} | ${cell(source) || 'user'} |\n`);
  return n;
}
function lastDecisions(k) {
  try { return fs.readFileSync('DECISIONS.md', 'utf8').split('\n').filter((l) => /^\|\s*\d+\s*\|/.test(l)).slice(-k); } catch { return []; }
}

// TODO parsing: "- [ ] T03 text"
const TODO_RE = /^- \[( |~|x|!)\] (T\d+) (.*)$/;
function readTodo() {
  try { return fs.readFileSync('TODO.md', 'utf8').split('\n').map((l, i) => { const m = TODO_RE.exec(l); return m ? { line: i, state: m[1], id: m[2], text: m[3] } : null; }).filter(Boolean); } catch { return []; }
}
function setTodoState(id, state, suffix) {
  const lines = fs.readFileSync('TODO.md', 'utf8').split('\n'); let hit = false;
  lines.forEach((l, i) => { const m = TODO_RE.exec(l); if (m && m[2].toLowerCase() === id.toLowerCase()) { lines[i] = `- [${state}] ${m[2]} ${m[3]}${suffix ? ' ' + suffix : ''}`; hit = true; } });
  if (hit) write('TODO.md', lines.join('\n'));
  return hit;
}
function addTodo(text, phase) {
  if (!exists('TODO.md')) write('TODO.md', todoTemplate());
  const lines = fs.readFileSync('TODO.md', 'utf8').split('\n'), all = readTodo(), n = all.length ? Math.max(...all.map((t) => +t.id.slice(1))) + 1 : 1;
  const row = `- [ ] T${String(n).padStart(2, '0')} ${text}`;
  let at = -1; if (phase) { const h = lines.findIndex((l) => l.trim().toLowerCase() === '## ' + phase.toLowerCase()); if (h >= 0) { at = h + 1; while (at < lines.length && !/^## /.test(lines[at])) at++; while (at > h + 1 && lines[at - 1].trim() === '') at--; } }
  if (at < 0) lines.push(row, ''); else lines.splice(at, 0, row);
  write('TODO.md', lines.join('\n')); return `T${String(n).padStart(2, '0')}`;
}

module.exports = { today, exists, ensureFiles, addDecision, lastDecisions, readTodo, setTodoState, addTodo, todoTemplate };
