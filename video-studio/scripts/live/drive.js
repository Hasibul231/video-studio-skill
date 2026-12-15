// Drive a live recording from a cue sheet, so on-screen actions land when the voice says them (narration leads).
//
// A live scene is a scene like any other. It has a name (s02), its text lives in narration/scenes.json, and
// `node <skill-path>/scripts/narrate.js en --scenes=s02` writes its voice file (narration/final/en/s02.wav, 0.8 s lead-in)
// and its cue sheet (narration/cues/en/s02.json: {sent:[{text,t0,t1}], total}). Record it with the same cues, cut it
// with cut-scene.js into out/motion/s02-en.mp4, and mix-join.sh treats it like a rendered scene. No HTML file is needed.
//
//   const { loadCues, at, scene } = require('<skill-path>/scripts/live/drive.js');
//   const cues = loadCues('s02', 'en');
//   await scene(rec, 's02', cues, [
//     { at: 0.15, do: async () => { await ov.spotlight(rec.page, nav); await rec.glide(nav); } },       // seconds into the scene
//     { at: { sent: 0, phrase: 'pantry' }, do: async () => ov.clickRing(rec.page, x, y) },               // when the voice reaches it
//     { at: { sent: 1 }, do: async () => { ... } },                                                      // start of sentence 1
//   ], { captions: true });
//
// loadCues(scene, lang, dir='narration/cues')   reads <dir>/<lang>/<scene>.json.
// at(cues, sent, phrase?)                        seconds into the scene: sentence start, or the phrase's position by CHARACTER
//   FRACTION inside the sentence (t0 + (t1-t0) * index/length). That is an estimate, good to a few tenths of a second;
//   exact word times exist only if the TTS returned them. Aim actions slightly early (0.2 s): the eye forgives early.
// scene(rec, name, cues, steps, {captions=true, tail=true})
//   marks `<name>_start` (the instant the scene clock starts: cut-scene.js cuts here), runs the steps in time order
//   (each waits until its time, then runs; a step that overruns delays the next one but never skips it), shows a
//   caption per sentence while it is spoken, waits for cues.total, marks `<name>_end`. The scene is cues.total long
//   in the video, exactly as for rendered scenes.
// Env NOCAP=1 skips the captions: record a second "mute" pass the same way (name it live-mute) when you need
// captions-off stills for the mute test; there is no way to switch a caption off after the fact in a video.
// Timing note: a Playwright call (click, screenshot, evaluate) takes 10 to 300 ms, so steps drift later by about
// that much. Keep steps short; do slow things (navigation waits) before the scene or in the lead-in (first 0.8 s).
const fs = require('fs');
const ov = require('./overlay');

const sleepUntil = async (clock0, t) => { const ms = clock0 + t * 1000 - Date.now(); if (ms > 0) await new Promise((r) => setTimeout(r, ms)); };

function loadCues(scene, lang, dir = 'narration/cues') {
  const f = `${dir}/${lang}/${scene}.json`;
  if (!fs.existsSync(f)) throw new Error(`no cue sheet ${f}: write the scene text into narration/scenes.json and run  node <skill-path>/scripts/narrate.js ${lang} --scenes=${scene}`);
  const c = JSON.parse(fs.readFileSync(f, 'utf8'));
  if (!c.sent || !c.sent.length || !(c.total > 0)) throw new Error(`${f} is not a cue sheet ({sent:[{text,t0,t1}], total})`);
  return c;
}

function at(cues, sent, phrase) {
  const s = cues.sent[sent]; if (!s) throw new Error(`cue sheet has no sentence ${sent} (it has ${cues.sent.length})`);
  if (!phrase) return s.t0;
  const p = s.text.toLowerCase().indexOf(String(phrase).toLowerCase());
  if (p < 0) { console.warn(`at(): phrase "${phrase}" not found in sentence ${sent}; using the sentence start`); return s.t0; }
  return s.t0 + (s.t1 - s.t0) * (p / s.text.length);
}

const when = (cues, a) => (typeof a === 'number' ? a : at(cues, a.sent, a.phrase));

async function scene(rec, name, cues, steps, { captions = !process.env.NOCAP } = {}) {
  const page = rec.page;
  await ov.clearSpotlight(page).catch(() => {}); await ov.caption(page, '').catch(() => {});
  const clock0 = Date.now(); rec.mark(name + '_start');
  const todo = steps.map((s) => ({ t: when(cues, s.at), run: s.do })).sort((a, b) => a.t - b.t);
  const capTask = captions ? Promise.all(cues.sent.map(async (s) => {
    await sleepUntil(clock0, s.t0); await ov.caption(page, s.text);
    await sleepUntil(clock0, Math.max(s.t0 + 0.2, s.t1 - 0.2)); await ov.caption(page, '');
  })) : Promise.resolve();
  for (const st of todo) { await sleepUntil(clock0, st.t); await st.run(); }
  await capTask;
  await sleepUntil(clock0, cues.total);
  await ov.clearSpotlight(page).catch(() => {}); rec.mark(name + '_end');
}

module.exports = { loadCues, at, scene, sleepUntil };
