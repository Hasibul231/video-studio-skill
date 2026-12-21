#!/usr/bin/env node
// Intake: records what the video is, who it is for and where it will play, then tunes the project for those choices.
// Run from the project folder, AFTER asking the user (the agent asks first; see Step 0 in SKILL.md).
//
//   node <skill>/scripts/intake.js init --topic="..." --platform=youtube --type=promo [more options]
//   node <skill>/scripts/intake.js show        prints BRIEF.md
//   node <skill>/scripts/intake.js status      exit 0 when a brief exists, else 1 (the agent must run intake first)
//   node <skill>/scripts/intake.js set --key=value ... [--why="reason"]   change a stored value and log it
//   node <skill>/scripts/intake.js log --text="..."                       add a line to the decision log
//
// init options (required: topic, platform, type, view):
//   --topic       what the video is about, one sentence
//   --audience    who watches and what they decide afterwards
//   --goal        the one thing the viewer should do or remember
//   --platform    youtube | youtube_shorts | instagram_reels | tiktok | facebook_feed | facebook_reels | linkedin | x | website | meeting
//   --type        promo | story | explainer | pitch | walkthrough | other
//   --view        mobile | desktop   (REQUIRED: ask the user. mobile = vertical 9:16 picture and, for a recording, a phone-sized
//                 viewport; desktop = landscape 16:9 and a desktop viewport. Facebook 4:5 and LinkedIn 1:1 keep their own shape.)
//   --length      target length in seconds (default: the middle of the platform's range)
//   --languages   comma list, default en
//   --voiceover   voice | silent   (default voice; silent means captions carry the video)
//   --voices      1 | 2 | 3        (default from the type; two is preferred, three only for a real third role)
//   --connection  plugin | key | stand-in | none   (how a paid voice is reached; decided with the user)
//   --track       html | remotion | generated | mixed   (how the picture is made; default html, the original track. See references/tracks.md)
//   --voice-source generate | supplied   (supplied = the user already has a recording: use import-voice.js, no paid voice; default generate)
//   --music       none | supplied  (supplied = the user provides a licensed track)
//   --never       what must never appear (prices, customer data, real brand names, secrets...)
//   --illustrated what is simulated and must be labelled
//   --brand       logo, colours, fonts, or "placeholder"
//   --claims      claims the owner can prove, or "none yet"
//
// Writes, in the project folder (so a cleared or compacted session cannot lose the decisions):
//   project.json   machine-readable settings (read by capture.js, audit.js, qc.sh, pace-check.js, motion-density.js)
//   BRIEF.md       the context, the derived settings and the rules they imply
//   DECISIONS.md   append-only decision file (every choice the user makes, with the reason); TODO.md the task list;
//                  STORY.md, FACTS.md, RESUME.md: created once, never overwritten (see scripts/lib/docs.js)
//   env.sh         `. ./env.sh` exports SIZE FPS LEAD TAIL XF LUFS SFX_DB PACE_STYLE CHANGE_EVERY MAX_STILL
//   CLAUDE.md      a managed block (between video-studio markers) that tells every new session to read BRIEF.md first
const fs = require('fs');
const path = require('path');

const D = require('./lib/docs.js');
const profiles = JSON.parse(fs.readFileSync(path.join(__dirname, 'lib', 'profiles.json'), 'utf8'));
const [cmd = 'show', ...rest] = process.argv.slice(2);
const opt = {};
for (const a of rest) { const m = /^--([\w-]+)=([\s\S]*)$/.exec(a); if (m) opt[m[1]] = m[2]; }
const today = () => new Date().toISOString().slice(0, 10);
const die = (msg) => { console.error(msg); process.exit(2); };

const BEGIN = '<!-- video-studio:begin (managed by intake.js; do not delete) -->';
const END = '<!-- video-studio:end -->';

function readProject() { try { return JSON.parse(fs.readFileSync('project.json', 'utf8')); } catch { return null; } }

// view decides the shape of the picture: desktop is landscape, mobile is vertical. A platform with its own fixed shape
// (Facebook 4:5, LinkedIn 1:1) keeps it. A short-form platform is vertical whatever the view (it is how it plays).
function sizeFor(plat, view) {
  if (plat.size === '1080x1350' || plat.size === '1080x1080') return plat.size;
  if (plat.short_form) return plat.size;
  return view === 'mobile' ? '1080x1920' : '1920x1080';
}

function derive(p) {
  if (!['mobile', 'desktop'].includes(p.view)) die('missing or invalid --view. Ask the user: mobile view (vertical, made to be watched on a phone) or desktop view (landscape, watched on a screen)?');
  if (p.voices !== undefined && p.voices !== '' && !(Number.isInteger(Number(p.voices)) && Number(p.voices) >= 0 && Number(p.voices) <= 3)) die(`--voices must be 0 to 3 (two is preferred, three only for a real third role), got "${p.voices}"`);
  const plat = profiles.platforms[p.platform], typ = profiles.types[p.type];
  if (!plat) die(`unknown platform "${p.platform}". Choose one of: ${Object.keys(profiles.platforms).join(', ')}`);
  if (!typ) die(`unknown type "${p.type}". Choose one of: ${Object.keys(profiles.types).join(', ')}`);
  if (p.track === undefined || p.track === '') p.track = 'html';
  if (!['html', 'remotion', 'generated', 'mixed'].includes(p.track)) die(`--track must be html, remotion, generated or mixed (see references/tracks.md), got "${p.track}"`);
  if (p.voice_source === undefined || p.voice_source === '') p.voice_source = 'generate';
  if (!['generate', 'supplied'].includes(p.voice_source)) die(`--voice-source must be generate or supplied, got "${p.voice_source}"`);
  const eff = Object.assign({}, typ, plat.short_form ? profiles.short_form_overrides : {});
  const [lo, hi] = plat.length_s;
  const length = Number(p.length_s) || Math.round((lo + hi) / 2);
  const wps = eff.pace === 'promo' ? 2.4 : 2.0;
  Object.assign(p, {
    platform_label: plat.label, type_label: typ.label, size: p.size_override || sizeFor(plat, p.view), fps: p.fps || 30,
    length_s: length, length_range_s: plat.length_s, short_form: plat.short_form, ui_safe_bottom_px: plat.ui_safe_bottom_px,
    pace: eff.pace, energy: eff.energy, lead: eff.lead, tail: eff.tail, xf: eff.xf, sfx_db: eff.sfx_db, lufs: -16,
    hook_s: eff.hook_s, change_every_s: eff.change_every_s, max_still_s: eff.max_still_s, spine: typ.spine,
    voices: Number(p.voices) || typ.voices, word_budget: Math.round(length * wps * 0.8),
  });
  if (p.voiceover === 'silent') p.voices = 0;
  return p;
}

function rules(p) {
  const r = [];
  r.push(`View: ${p.view}. ${p.view === 'mobile' ? 'Made for a phone: big type, few words, close framing; a recording of a product uses a phone-sized viewport (about 390x844) inside the vertical frame.' : 'Made for a screen: a recording uses a 1920x1080 desktop viewport.'}`);
  r.push(`Frame ${p.size} at ${p.fps} fps for ${p.platform_label}. Every scene is laid out for this size (use K.w and K.h in scenes); live recordings stay 1920x1080 and sit inside a motion frame when the size differs.`);
  if (p.track !== 'html') r.push(`Track "${p.track}": read references/tracks.md first. Whatever the track, hand the spine a silent scene clip out/motion/sNN-<lang>.mp4 and a cue sheet (generated clips: scripts/ingest-clip.sh). lint-scene.sh and audit.js apply to HTML scenes only.`);
  if (p.voice_source === 'supplied') r.push('The user supplies the voiceover: it is the master timeline. Find the pauses with analyze-voice.py, cut scenes with import-voice.js (references/voice-first.md). Do not generate or pay for a voice; replacing it is a new question for the user.');
  r.push(`Target length ${p.length_s} s (this platform's usual range is ${p.length_range_s[0]} to ${p.length_range_s[1]} s). About ${p.word_budget} spoken words, an estimate.`);
  r.push(`Pace style "${p.pace}": lead-in ${p.lead} s, tail ${p.tail} s, crossfade ${p.xf} s. Run pace-check.js with this style.`);
  r.push(`Energy "${p.energy}": a visible change at least every ${p.change_every_s} s and nothing perfectly still for more than ${p.max_still_s} s (motion-density.js checks it).`);
  r.push(`Hook within the first ${p.hook_s} s: a readable picture at t=0, captions on from frame one.`);
  r.push(`Story spine: ${p.spine} (references/youtube-story-and-motion.md and references/video-types.md).`);
  if (p.short_form) r.push(`Short-form: keep text and logos out of the bottom ${p.ui_safe_bottom_px} px and the right edge, where the app draws its own controls. Cut the first beat even faster than a landscape video.`);
  if (p.voiceover === 'silent') r.push('Silent video: captions and on-screen text carry every beat, so no sound-dependent idea and no voice approval is needed.');
  else r.push(`Voice: ${p.voices} voice(s)${p.voices >= 2 ? ' (a narrator plus one role voice, switching only at story beats)' : ''}, connection "${p.connection || 'not chosen yet'}". Paid generation waits for approve.js script and picture approvals.`);
  r.push(`Music: ${p.music === 'supplied' ? 'a licensed track supplied by the user, added with add-music.sh and ducked under the voice' : 'none'}.`);
  r.push('Loudness near -16 LUFS, true peak at or below -1 dBTP (qc.sh). Nothing is published, posted, pushed or uploaded without a yes for that exact item.');
  return r;
}

function brief(p) {
  const l = (k, v) => `- **${k}:** ${v || '(not given)'}`;
  return `# Video brief

This file and project.json are the saved decisions for this video. They survive a cleared or compacted session. Read them first, follow them, and change them only through \`intake.js set\` after the user agrees.

## Context (asked at the start)
${l('Topic', p.topic)}
${l('Audience, and what they decide afterwards', p.audience)}
${l('Goal (what the viewer should do or remember)', p.goal)}
${l('Platform', `${p.platform_label} (${p.platform})`)}
${l('Type', `${p.type_label} (${p.type})`)}
${l('View', p.view === 'mobile' ? 'mobile (vertical, watched on a phone)' : 'desktop (landscape, watched on a screen)')}
${l('Languages', p.languages)}
${l('Voice', p.voiceover === 'silent' ? 'silent, captions only' : `voiceover, ${p.voices} voice(s), connection: ${p.connection || 'not chosen yet'}`)}
${l('Track (how the picture is made)', ({ html: 'html: HTML/GSAP motion and live recordings (the original track)', remotion: 'remotion: character explainer in Remotion (references/remotion-track.md)', generated: 'generated: AI-generated key frames and clips (references/generative-frames.md)', mixed: 'mixed: more than one track, scene by scene (references/tracks.md)' })[p.track])}
${l('Voice source', p.voice_source === 'supplied' ? 'the user supplies the recording: cut it with import-voice.js (references/voice-first.md); no paid voice is generated' : 'generated after the script and picture are approved (Step 6)')}
${l('Music', p.music === 'supplied' ? 'user-supplied licensed track' : 'none')}
${l('Must never appear', p.never)}
${l('Real vs illustrated', p.illustrated)}
${l('Brand assets', p.brand)}
${l('Claims the owner can prove', p.claims)}

## Settings derived from these choices (also in project.json and env.sh)
| Setting | Value |
|---|---|
| View | ${p.view} |
| Frame size | ${p.size} |
| Frame rate | ${p.fps} fps |
| Target length | ${p.length_s} s (platform range ${p.length_range_s[0]} to ${p.length_range_s[1]} s) |
| Pace style | ${p.pace} |
| Lead-in / tail / crossfade | ${p.lead} s / ${p.tail} s / ${p.xf} s |
| Energy | ${p.energy}: change every ${p.change_every_s} s, no still over ${p.max_still_s} s |
| Hook | within ${p.hook_s} s |
| Story spine | ${p.spine} |
| Voices | ${p.voices} |
| Loudness | ${p.lufs} LUFS, true peak at or below -1 dBTP |

## Rules this choice implies
${rules(p).map((x) => '- ' + x).join('\n')}

Platform specs here are starting points from general knowledge, not checked against the platform's current help pages. Check them before the final export.

## Where the rest lives
- **DECISIONS.md**: every decision the user made, dated, with the reason (append-only). Read it before proposing anything.
- **TODO.md**: the task list. **STORY.md**: hook, beats, close. **FACTS.md**: every claim with its source. **RESUME.md**: where to restart.
- Run \`node <skill>/scripts/track.js status\` for a one-screen summary.
`;
}

function envSh(p) {
  return `# Generated by intake.js from project.json. Source it before any video command:  . ./env.sh
export SIZE=${p.size}
export VIEW=${p.view}
export FPS=${p.fps}
export LEAD=${p.lead}
export TAIL=${p.tail}
export XF=${p.xf}
export LUFS=${p.lufs}
export SFX_DB=${p.sfx_db}
export PACE_STYLE=${p.pace}
export CHANGE_EVERY=${p.change_every_s}
export MAX_STILL=${p.max_still_s}
`;
}

function claudeBlock() {
  return `${BEGIN}
## Video project rules (video-studio)
This folder is a video project. At the start of every session, and after any context compaction, do this first:
1. Run \`node <skill>/scripts/track.js status\`, then read BRIEF.md, DECISIONS.md and TODO.md (and RESUME.md if it has content). They hold what the user already decided. Do not re-ask answered questions and do not contradict a decision: if a proposal conflicts with DECISIONS.md, say so and ask.
2. Run \`. ./env.sh\` before any video command, so size, pace and loudness match the brief.
3. If BRIEF.md is missing, do not start work: ask the user what the video is about, who it is for, which platform, which type (promo, pitch, walkthrough, explainer, story) and mobile or desktop view, then run intake.js init.
4. Facts come only from FACTS.md. State nothing about the product, a number or a name that is not there with a source; if you need a fact, ask the user or read the source and add it. Never invent figures, quotes or capabilities.
5. Keep TODO.md current: \`track.js todo start T##\` before a task, \`todo done T##\` after. One task in progress at a time. Add tasks with \`todo add\`.
6. Record every decision the user makes with \`track.js decide --text=... --why=...\`. Never edit old rows; add a new row to reverse one.
7. Phase order: context, research, story, script, setup, fonts (fonts.js suggest, confirm with the user, fonts.js choose), picture, approvals, voice, final render, sound, mix, checks. Paid voice needs approve.js script and picture approvals. Use the chosen fonts for every scene and caption; run fonts.js verify.
8. Nothing is published, posted, pushed or uploaded without a yes for that exact item. Never type or repeat passwords or keys.
9. Before a break or when context is long, run \`track.js resume --done=... --inflight=... --questions=...\`.
${END}
`;
}

function writeClaude() {
  let cur = ''; try { cur = fs.readFileSync('CLAUDE.md', 'utf8'); } catch {}
  const b = cur.indexOf(BEGIN), e = cur.indexOf(END);
  const next = b >= 0 && e > b ? cur.slice(0, b) + claudeBlock() + cur.slice(e + END.length).replace(/^\n/, '') : (cur ? cur.replace(/\n*$/, '\n\n') : '') + claudeBlock();
  fs.writeFileSync('CLAUDE.md', next);
}

function save(p, logLine, why) {
  fs.writeFileSync('project.json', JSON.stringify(p, null, 2) + '\n');
  fs.writeFileSync('BRIEF.md', brief(p));
  const made = D.ensureFiles(p);
  D.addDecision(logLine, why, 'user');
  fs.writeFileSync('env.sh', envSh(p));
  writeClaude();
}

if (cmd === 'status') { process.exit(readProject() && fs.existsSync('BRIEF.md') ? 0 : 1); }
if (cmd === 'show') { try { process.stdout.write(fs.readFileSync('BRIEF.md', 'utf8')); } catch { die('no BRIEF.md here: ask the user the intake questions, then run: intake.js init ...'); } process.exit(0); }
if (cmd === 'log') {
  if (!opt.text) die('usage: intake.js log --text="..."');
  const p = readProject(); if (!p) die('no project.json: run intake.js init first');
  console.log('recorded decision #' + D.addDecision(opt.text, opt.why, 'user')); process.exit(0);
}
if (cmd === 'init') {
  for (const k of ['topic', 'platform', 'type']) if (!opt[k] || !opt[k].trim()) die(`missing --${k}. Ask the user first: what is the video about, which platform, which type.`);
  // re-running init keeps earlier answers unless a new value is given; the length is re-derived when the platform changed
  const prev = readProject() || {};
  const given = {
    topic: opt.topic, audience: opt.audience, goal: opt.goal, platform: opt.platform, type: opt.type, length_s: opt.length,
    languages: opt.languages, voiceover: opt.voiceover, voices: opt.voices, connection: opt.connection, music: opt.music,
    track: opt.track, voice_source: opt['voice-source'] || opt.voice_source, never: opt.never, illustrated: opt.illustrated, brand: opt.brand, claims: opt.claims, size_override: opt.size, view: opt.view,
  };
  for (const k of Object.keys(given)) if (given[k] === undefined) delete given[k];
  if (prev.platform && prev.platform !== opt.platform && !given.length_s) delete prev.length_s;
  const p = derive(Object.assign({ languages: 'en', voiceover: 'voice', music: 'none' }, prev, given));
  p.voiceover = p.voiceover === 'silent' ? 'silent' : 'voice'; p.music = p.music === 'supplied' ? 'supplied' : 'none';
  Object.assign(p, p.overrides || {});
  const [lo, hi] = p.length_range_s;
  save(p, `Intake: "${p.topic}" for ${p.platform_label}, ${p.type_label}, ${p.view} view, ${p.size}, ${p.length_s} s, pace ${p.pace}, ${p.voices} voice(s), voice connection ${p.connection || 'not chosen'}, music ${p.music}.`, 'answers given at the start');
  console.log(`saved project.json, BRIEF.md, env.sh, DECISIONS.md, TODO.md, STORY.md, FACTS.md, RESUME.md and the CLAUDE.md block for ${p.platform_label} / ${p.type_label}.`);
  if (p.length_s < lo || p.length_s > hi) console.log(`note: ${p.length_s} s is outside this platform's usual ${lo} to ${hi} s; say so to the user.`);
  console.log('next: . ./env.sh ; node "' + __dirname + '/track.js" ready ; then research and STORY.md (Step 1 and 2 in SKILL.md).');
  process.exit(0);
}
if (cmd === 'set') {
  const p = readProject(); if (!p) die('no project.json: run intake.js init first');
  const why = opt.why || ''; delete opt.why;
  const changed = [];
  for (const [k, v] of Object.entries(opt)) { const old = p[k]; p[k] = /^-?\d+(\.\d+)?$/.test(v) ? Number(v) : v; changed.push(`${k}: ${old} -> ${p[k]}`); }
  if (!changed.length) die('usage: intake.js set --key=value ... [--why="reason"]');
  // every change re-derives the settings that follow from the brief (a silent video has no voices, a new type changes the pace);
  // a value the user set explicitly in this call (for example --lead=0.5) is kept on top of the derived one
  const explicit = {}; for (const k of Object.keys(opt)) if (!['platform', 'type', 'view', 'voiceover', 'topic', 'audience', 'goal', 'languages', 'connection', 'music', 'never', 'illustrated', 'brand', 'claims', 'length_s', 'voices'].includes(k)) explicit[k] = p[k];
  const lenWas = p.length_s; if (opt.platform) delete p.length_s; if (opt.platform || opt.view) delete p.size_override;
  if (opt.voiceover === 'silent' || opt.voiceover === 'voice') p.voiceover = opt.voiceover;
  p.overrides = Object.assign(p.overrides || {}, explicit);   // kept in project.json, so a later change of type does not silently undo them
  Object.assign(p, derive(p), p.overrides);
  if (opt.platform && lenWas !== p.length_s) changed.push(`length_s: ${lenWas} -> ${p.length_s} (platform range)`);
  save(p, `Changed ${changed.join('; ')}.`, why);
  console.log('updated: ' + changed.join('; ')); process.exit(0);
}
die('usage: intake.js init|show|status|set|log  (see the header of this file)');
