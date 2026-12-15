#!/usr/bin/env node
// Narration generator: turns narration/scenes.json into one voice WAV and one cue sheet per scene.
//
// Usage (from the project folder):
//   node <skill>/scripts/narrate.js <lang> [--scenes=s01,s02] [--engine=say|elevenlabs] [--dry-run] [--yes]
//
// Reads   narration/scenes.json   array; scene sNN is index NN-1; each entry keyed by language code.
// Writes  narration/final/<lang>/sNN.wav   mono 48 kHz WAV, starts at scene time 0 with LEAD (0.8) s of silence
//         narration/cues/<lang>/sNN.json   {"sent":[{"text","t0","t1"}],"total":seconds}
//         total = last sentence end + TAIL (1.2) s. capture.js (CUES=...) and mix-join.sh use these unchanged.
// Env LEAD=0.8 and TAIL=1.2 (seconds) change the silence before the first sentence and after the last one, for a faster
// promo (LEAD=0.5 TAIL=0.8). Set the same values when you run capture.js without CUES (its estimate) so draft and real agree.
// Sentences are split on . ? ! and the Devanagari/Bengali danda (। and ॥), only where whitespace follows,
// so "3.5" stays whole. Abbreviations such as "Dr. Smith" WILL split: write around them.
//
// Engines
//   say         macOS built-in voice. A STAND-IN for timing and drafts, never the release voice. Each sentence is
//               synthesised alone, trimmed, then joined with 0.5 s of silence, so every t0/t1 is exact.
//               Voice: SAY_VOICE_<LANG> or SAY_VOICE env (default: system voice). Default engine when no key.
//               A failed or crashed say call is retried up to 2 times (say only; the elevenlabs engine never retries).
//   elevenlabs  needs ELEVENLABS_API_KEY, VOICE_ID_<LANGCODE> (e.g. VOICE_ID_EN), ELEVENLABS_MODEL, from the
//               environment or a .env file in the project. Optional: VOICE_SETTINGS (JSON), CREDIT_FLOOR
//               (default 1500), ELEVENLABS_BASE_URL (default https://api.elevenlabs.io, for a local mock).
//
// Why the cost safeties exist (credits are money, and a repeated request is charged again):
//   cache     sha256(text + voice + model + settings) names narration/cache/<hash>.{mp3,json}. A scene whose cache
//             exists is never requested again, so re-running after editing one scene pays for that scene only.
//   dry run   --dry-run prints characters per scene and the total, and calls nothing (not even the balance).
//   --yes     without it the script prints the plan and refuses to call the API. Spending is the user's decision.
//   approval  paid requests also need both approvals (scripts/approve.js): the script is final and the picture is ready,
//             each confirmed by the user in chat. A dry run reports the approval state and never blocks.
//   ledger    every real request is appended to narration/LEDGER.md (scene, characters, date; never the key).
//   floor     the balance is read before EACH request; the run stops if the request would leave it below
//             CREDIT_FLOOR. Characters are used as the cost estimate (flash/turbo models cost less).
//   no retry  one request per scene, never an automatic retry: a retry would charge again. After any failure
//             the run stops; fix the cause and run again (cached scenes cost nothing).
//   key       the key is read from the environment or .env only, sent only as the xi-api-key header, and
//             redacted from all console output. It is never logged or written to a file.
//
// WHAT IS TESTED: the elevenlabs engine was tested only against a LOCAL MOCK server, never the real API (no key
// was available). Taken from documentation and UNVERIFIED against the real service: the endpoint
// POST /v1/text-to-speech/{voice_id}/with-timestamps and its JSON fields audio_base64 and
// alignment.{characters,character_start_times_seconds,character_end_times_seconds}; the default mp3 output; the
// balance read GET /v1/user/subscription (character_limit - character_count); that billing is per input
// character. Run one cheap scene first (--scenes=sNN) and check the cue sheet before generating the rest.
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto');
const { execFileSync, spawnSync } = require('child_process');
const PROJ = (() => { try { return require('./lib/project.js').read() || {}; } catch { return {}; } })();   // defaults come from the brief, so a forgotten `. ./env.sh` cannot change them
const LEAD = Number(process.env.LEAD ?? PROJ.lead ?? 0.8), GAP = 0.5, TAIL = Number(process.env.TAIL ?? PROJ.tail ?? 1.2), SR = 48000; // LEAD and TAIL: env, else project.json, else 0.8 / 1.2

// ---- arguments and environment -------------------------------------------------------------------------------
const args = process.argv.slice(2);
const flag = (k) => (args.find((a) => a.startsWith('--' + k + '=')) || '').split('=').slice(1).join('=');
const lang = args.find((a) => !a.startsWith('--'));
const dry = args.includes('--dry-run'), yes = args.includes('--yes');
if (!lang) { console.error('usage: node narrate.js <lang> [--scenes=s01,s02] [--engine=say|elevenlabs] [--dry-run] [--yes]'); process.exit(2); }
if (fs.existsSync('.env')) for (const l of fs.readFileSync('.env', 'utf8').split(/\r?\n/)) {
  const m = l.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
  if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
}
const KEY = process.env.ELEVENLABS_API_KEY || '';
const engine = flag('engine') || (KEY ? 'elevenlabs' : 'say');
if (KEY) for (const m of ['log', 'error', 'warn']) { // redact the key from everything printed, whatever goes wrong
  const orig = console[m].bind(console);
  console[m] = (...a) => orig(...a.map((x) => String(x).split(KEY).join('***')));
}

// ---- text -> sentences, scenes -----------------------------------------------------------------------------
function splitSentences(text) { // [{text, a, b}] with a,b = character range in `text`
  const out = [], re = /[\s\S]*?[.?!।॥]+["'”’)\]]*(?=\s|$)|[\s\S]+$/g;
  let m;
  while ((m = re.exec(text)) && m[0] !== '') {
    const raw = m[0], lead = raw.length - raw.trimStart().length, t = raw.trim();
    if (t && /[\p{L}\p{N}]/u.test(t)) out.push({ text: t, a: m.index + lead, b: m.index + lead + t.length });
  }
  return out;
}
const scenesFile = 'narration/scenes.json';
if (!fs.existsSync(scenesFile)) { console.error(`missing ${scenesFile} (array, one object per scene, keyed by language code)`); process.exit(1); }
const all = JSON.parse(fs.readFileSync(scenesFile, 'utf8'));
const pad = (i) => 's' + String(i + 1).padStart(2, '0');
const wanted = flag('scenes') ? flag('scenes').split(',') : null;
const scenes = [];
all.forEach((e, i) => {
  if (wanted && !wanted.includes(pad(i))) return;
  const text = e && typeof e[lang] === 'string' ? e[lang].trim() : '';
  if (!text) { console.warn(`skip ${pad(i)}: no "${lang}" text`); return; }
  scenes.push({ name: pad(i), text, sents: splitSentences(text) });
});
for (const w of wanted || []) if (!scenes.some((s) => s.name === w)) { console.error(`scene ${w} not found or has no "${lang}" text`); process.exit(1); }

// ---- audio helpers (all PCM is mono 16-bit 48 kHz, so scenes can be assembled sample-exactly) -----------------
const silence = (sec) => Buffer.alloc(Math.round(sec * SR) * 2);
const decode = (file) => execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-ac', '1', '-ar', String(SR), '-f', 's16le', '-'], { maxBuffer: 1 << 30 });
function trimQuiet(pcm, thr = 0.003) { // cut leading/trailing near-silence so t0/t1 hug the speech
  const n = pcm.length / 2, lim = thr * 32768; let a = 0, b = n;
  while (a < n && Math.abs(pcm.readInt16LE(a * 2)) < lim) a++;
  while (b > a && Math.abs(pcm.readInt16LE((b - 1) * 2)) < lim) b--;
  return pcm.subarray(a * 2, b * 2);
}
function writeScene(name, pcm, sent) {
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(SR, 24); h.writeUInt32LE(SR * 2, 28);
  h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
  const wd = `narration/final/${lang}`, cd = `narration/cues/${lang}`;
  fs.mkdirSync(wd, { recursive: true }); fs.mkdirSync(cd, { recursive: true });
  fs.writeFileSync(`${wd}/${name}.wav`, Buffer.concat([h, pcm]));
  const r = (x) => Math.round(x * 1000) / 1000, len = pcm.length / 2 / SR;
  const total = r(Math.max(sent[sent.length - 1].t1, len) + TAIL);
  fs.writeFileSync(`${cd}/${name}.json`, JSON.stringify({ sent: sent.map((s) => ({ text: s.text, t0: r(s.t0), t1: r(s.t1) })), total }, null, 1));
  console.log(`  ${name}: ${len.toFixed(2)} s voice, ${sent.length} sentence(s), total ${total} s -> ${wd}/${name}.wav, ${cd}/${name}.json`);
}

// ---- engine: say (stand-in) ---------------------------------------------------------------------------------
// macOS `say` has crashed once under heavy parallel load (EXC_BAD_ACCESS in ExtAudioFileDispose, shortly after launch).
// say is free, so this engine (and only this one) retries up to 2 times after a pause when say dies by signal, exits
// non-zero, or leaves no/empty file. NEVER copy this to the elevenlabs engine: a retry there is charged again.
function sayOnce(voice, txt, out) {
  const args = [...(voice ? ['-v', voice] : []), '-f', txt, '-o', out];
  for (let attempt = 0; ; attempt++) {
    fs.rmSync(out, { force: true });
    const r = spawnSync('say', args, { encoding: 'utf8' });
    const size = fs.existsSync(out) ? fs.statSync(out).size : 0;
    const bad = r.error ? String(r.error.message) : r.signal ? `killed by ${r.signal}` : r.status !== 0 ? `exit status ${r.status}${r.stderr ? ': ' + r.stderr.trim().slice(0, 120) : ''}` : size === 0 ? 'no output file' : '';
    if (!bad) return;
    if (r.error && r.error.code === 'ENOENT') throw new Error('say not found: macOS only. Use --engine=elevenlabs, or record the voice another way.');
    if (attempt >= 2) throw new Error(`say failed 3 times (${bad})`);
    console.log(`  say failed (${bad}); retry ${attempt + 1} of 2 in 1 s`);
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 1000);
  }
}
function runSay() {
  console.log('STAND-IN VOICE (macOS say): for timing and drafts only, not the release voice.');
  const voice = process.env['SAY_VOICE_' + lang.toUpperCase()] || process.env.SAY_VOICE || '';
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'narrate-'));
  try {
    for (const sc of scenes) {
      const parts = [silence(LEAD)], sent = []; let t = LEAD;
      sc.sents.forEach((s, i) => {
        fs.writeFileSync(`${tmp}/t.txt`, s.text);
        sayOnce(voice, `${tmp}/t.txt`, `${tmp}/t.aiff`);
        const pcm = trimQuiet(decode(`${tmp}/t.aiff`)), d = pcm.length / 2 / SR;
        if (d < 0.1) throw new Error(`say produced no speech for "${s.text.slice(0, 30)}" in ${sc.name}; the voice may not support "${lang}" (set SAY_VOICE_${lang.toUpperCase()}; list voices with: say -v '?')`);
        sent.push({ text: s.text, t0: t, t1: t + d }); parts.push(pcm); t += d;
        if (i < sc.sents.length - 1) { parts.push(silence(GAP)); t += GAP; }
      });
      writeScene(sc.name, Buffer.concat(parts), sent);
    }
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}

// ---- engine: elevenlabs --------------------------------------------------------------------------------------
async function runEleven() {
  const voice = process.env['VOICE_ID_' + lang.toUpperCase()] || '', model = process.env.ELEVENLABS_MODEL || '';
  const base = (process.env.ELEVENLABS_BASE_URL || 'https://api.elevenlabs.io').replace(/\/+$/, '');
  const floor = Number(process.env.CREDIT_FLOOR || 1500);
  let settings = null;
  if (process.env.VOICE_SETTINGS) try { settings = JSON.parse(process.env.VOICE_SETTINGS); } catch { console.error('VOICE_SETTINGS is not valid JSON'); process.exit(1); }
  if (!voice || !model) { console.error(`need VOICE_ID_${lang.toUpperCase()} and ELEVENLABS_MODEL (environment or .env)`); process.exit(1); }
  for (const sc of scenes) {
    sc.hash = crypto.createHash('sha256').update(JSON.stringify([sc.text, voice, model, settings])).digest('hex').slice(0, 20);
    sc.cache = `narration/cache/${sc.hash}`; sc.cached = fs.existsSync(sc.cache + '.mp3') && fs.existsSync(sc.cache + '.json');
  }
  const todo = scenes.filter((s) => !s.cached), cost = todo.reduce((n, s) => n + s.text.length, 0);
  console.log(`ElevenLabs plan: lang ${lang}, model ${model}, credit floor ${floor}`);
  for (const s of scenes) console.log(`  ${s.name}: ${String(s.text.length).padStart(5)} characters  ${s.cached ? 'cached (free)' : 'NEW request'}`);
  console.log(`  total ${scenes.reduce((n, s) => n + s.text.length, 0)} characters, of which ${cost} would be requested (${todo.length} request(s))`);
  // Approval gate: no paid request until the script and the picture are both approved in chat (approve.js).
  const gate = require('./approve.js').check();
  if (dry) { console.log('approvals: ' + (gate.ok ? 'READY' : 'BLOCKED') + ' (' + gate.lines.join('; ') + ')'); console.log('dry run: nothing was requested.'); return; }
  if (todo.length && !gate.ok) { console.error('Voice generation is blocked until the user approves the script and the picture in chat:'); gate.lines.forEach((l) => console.error('  ' + l)); console.error('Check with: node scripts/approve.js status'); process.exit(2); }
  if (todo.length && !yes) { console.error('Refusing to call the API without --yes (this spends credits). Review the plan, then add --yes.'); process.exit(2); }
  if (todo.length && !KEY) { console.error('ELEVENLABS_API_KEY is not set (environment or .env).'); process.exit(1); }
  const H = { 'xi-api-key': KEY };
  for (const sc of scenes) {
    if (!sc.cached) {
      let rem;
      try { // balance before every request
        const r = await fetch(base + '/v1/user/subscription', { headers: H, signal: AbortSignal.timeout(30000) });
        if (!r.ok) throw new Error('HTTP ' + r.status);
        const j = await r.json(); rem = j.character_limit - j.character_count;
        if (!Number.isFinite(rem)) throw new Error('no character_limit/character_count in the response');
      } catch (e) { console.error(`Cannot read the account balance (${e.message}); not spending blind. Stopping.`); process.exit(1); }
      if (rem - sc.text.length < floor) {
        console.error(`STOP: balance ${rem}, ${sc.name} needs about ${sc.text.length}, which would leave it below CREDIT_FLOOR ${floor}. Nothing requested for ${sc.name} or later. Top up or lower CREDIT_FLOOR, then re-run (cached scenes are free).`);
        process.exit(3);
      }
      const body = { text: sc.text, model_id: model, ...(settings ? { voice_settings: settings } : {}) };
      const stamp = new Date().toISOString(); let res;
      try {
        res = await fetch(`${base}/v1/text-to-speech/${encodeURIComponent(voice)}/with-timestamps?output_format=mp3_44100_128`,
          { method: 'POST', headers: { ...H, 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(300000) });
      } catch (e) { appendLedger(stamp, sc, model, voice, rem, 'NO RESPONSE ' + e.message); console.error(`Request for ${sc.name} failed (${e.message}). Not retrying: a retry could charge again. Stopping.`); process.exit(1); }
      appendLedger(stamp, sc, model, voice, rem, 'HTTP ' + res.status);
      if (!res.ok) { console.error(`Request for ${sc.name} failed: HTTP ${res.status} ${(await res.text()).slice(0, 300)}. Not retrying. Stopping.`); process.exit(1); }
      const j = await res.json();
      if (!j.audio_base64 || !j.alignment || !j.alignment.characters) { console.error(`Unexpected response shape for ${sc.name} (fields differ from the documented ones). Stopping.`); process.exit(1); }
      fs.mkdirSync('narration/cache', { recursive: true }); // save the paid-for audio before anything can fail
      fs.writeFileSync(sc.cache + '.mp3', Buffer.from(j.audio_base64, 'base64'));
      fs.writeFileSync(sc.cache + '.json', JSON.stringify({ alignment: j.alignment, characters: sc.text.length, saved: stamp }));
      console.log(`  ${sc.name}: requested ${sc.text.length} characters (balance before: ${rem})`);
    }
    const al = JSON.parse(fs.readFileSync(sc.cache + '.json', 'utf8')).alignment;
    const st = al.character_start_times_seconds, en = al.character_end_times_seconds, k = al.characters.length / sc.text.length;
    if (k !== 1) console.warn(`  warning ${sc.name}: alignment has ${al.characters.length} characters for ${sc.text.length}; scaling indices`);
    const at = (arr, i) => arr[Math.min(arr.length - 1, Math.max(0, Math.round(i * k)))];
    const pcm = Buffer.concat([silence(LEAD), decode(sc.cache + '.mp3')]), dur = pcm.length / 2 / SR;
    const sent = sc.sents.map((s) => ({ text: s.text, t0: LEAD + at(st, s.a), t1: Math.min(dur, LEAD + at(en, s.b - 1)) }));
    writeScene(sc.name, pcm, sent);
  }
}
function appendLedger(stamp, sc, model, voice, balance, status) {
  const f = 'narration/LEDGER.md';
  if (!fs.existsSync(f)) fs.writeFileSync(f, '# Narration ledger (every real ElevenLabs request; never contains the key)\n\n');
  fs.appendFileSync(f, `- ${stamp} | ${lang} | ${sc.name} | ${sc.text.length} characters | model ${model} | voice ${voice} | balance before ${balance} | ${status}\n`);
}

(async () => {
  if (!scenes.length) { console.error('no scenes to narrate'); process.exit(1); }
  if (engine === 'say') { if (dry) { for (const s of scenes) console.log(`  ${s.name}: ${s.text.length} characters, ${s.sents.length} sentence(s)`); console.log('dry run: nothing generated.'); } else runSay(); }
  else if (engine === 'elevenlabs') await runEleven();
  else { console.error('unknown engine: ' + engine + ' (say or elevenlabs)'); process.exit(2); }
})().catch((e) => { console.error(e.message); process.exit(1); });
