---
name: video-studio
description: End-to-end workflow for making professional videos with a coding agent. Covers pitch, sales, walkthrough, explainer and promo videos for YouTube, Shorts, Reels, TikTok, Facebook and LinkedIn, in vertical or landscape view. It first asks topic, platform, type, view and track, saves the answers as project files, then tunes size, pace, voices and checks. Story and script first; narration-led timing (ElevenLabs or any TTS, or the user's own voiceover; a paid voice only after the script and picture are approved). Three picture tracks, chosen per video, are HTML/GSAP motion with kinetic type and masked live-product recordings (default), a Remotion character explainer, and generated frames from Google AI Studio and Flow. Includes fonts, sound, a loudness-checked mix and review gates. Use whenever the user wants a video for a product, pitch, demo, explainer, promo, Short or Reel, motion graphics, or a screen recording with voiceover and captions, even if they never say "skill", or wants a video planned.
---

# Video studio

A workflow for making persuasive videos with an agent: script, voice, motion scenes or live recordings, sound, mix, review. It was learned from building real videos; the detail lives in `references/`, and the scripts it calls are bundled.

Three ideas carry the whole approach. When something doesn't fit the steps, go back to these.

1. **Narration leads, picture follows.** Viewers trust a voice and a picture that agree, and a visual that lands early or late reads as a mistake. So lock the words, take every timing from them (a cue sheet per scene), and start each change on screen when its sentence starts. With no voice, the captions are the clock. *Transfer:* unsure when something should appear? Ask which sentence it illustrates and start it there.
2. **A picture for every idea.** Many people watch muted or in a second language, so an idea without an image of its own is lost. Give each idea a noun, a verb and a motion that shows it; never reuse one container for everything. *Transfer:* for a new concept ask "what is the thing, what is it doing, what does that movement look like?", then check it with captions off.
3. **Every frame is a function of time.** Then renders repeat exactly, run in parallel, and one scene can be fixed and re-rendered alone. *Transfer:* if you reach for a CSS transition, a timer or video playback, drive the value from `K.now` (the timeline) instead. `lint-scene.sh` flags the usual offenders.

## Reference map

| File | Read it when |
|---|---|
| `references/video-types.md` | choosing shape, length, pacing and word budget for a pitch, walkthrough, explainer or promo |
| `references/visual-language.md` | designing motion scenes: the sound-off rule, vocabulary table, anti-deck rules, scene contract, safe zone |
| `references/live-recording.md` | recording the real product: masking, read-only guard, cutting a recording into a scene, frame scan |
| `references/narration-and-audio.md` | `narrate.js`, cost control, cue sheets and timing, sound effects, mix and loudness |
| `references/review-gates.md` | checking scenes and the joined video; what each tool catches and misses |
| `references/tools-and-alternatives.md` | choosing frameworks, hedged notes on other projects and skills |
| `references/blender-3d.md` | adding 3D shots for a promo (untested here) |
| `references/lessons.md` | avoiding mistakes already paid for |
| `references/youtube-story-and-motion.md` | writing and polishing a feed or YouTube video: the story spine, the first ten seconds, retention beats, motion, infographics and the ready-to-share checklist |
| `references/how-to-use.md` | explaining to a person how to start, what to answer and what the project files mean (a plain guide to hand them) |
| `references/energy-kit.md` | writing kinetic type, camera moves, counters, bar/ring charts, flows and before/after scenes with `energy.js`, and the feed starter scene |
| `references/typography.md` | choosing and installing fonts (Google Fonts, Fontsource, the user's own file), pairing headline and caption fonts, sizes for video, Bangla and other scripts, and `fonts.js verify` |
| `references/pacing-and-flow.md` | before any voice, mix or motion timing: speaking pace, pauses, how scenes start and end, and the steady-workflow rules (also run `scripts/pace-check.js`) |
| `references/tracks.md` | choosing between the three tracks (HTML motion, Remotion character explainer, generated frames) and mixing them |
| `references/remotion-track.md` | Track 2: a long character-led SVG explainer in Remotion; reusable code and notes are in `tracks/remotion-character-explainer/` (not a full project) |
| `references/generative-frames.md` | Track 3: realistic or cinematic shots from Google AI Studio (key frames) and Google Flow (clips), budget, rules and ingest |
| `references/voice-first.md` | the user already has a voiceover, or the voice changes after the picture is built: timing from pauses, scale cues, swap the voice without redoing motion |
| `references/reference-clips.md` | the user supplies clips as "make it like this": reading them as a look brief, rights and upload rules |
| `references/hyperframes.md` | the user wants HyperFrames (HeyGen), its catalog blocks, or to render a scene there (`scripts/hf-export.js`) |
| `references/effects.md` | suggesting and building signature effects (headline stack, frame escape, checklist pop, portal and dolly zooms, mockups and more, in `fx.js`) |
| `references/hooks.md` | writing and choosing the first three seconds |
| `references/captions.md` | how many words to show, timing, placement and contrast |
| `references/sound-design.md` | planning effects and music so they stay sparing and on the right frame |
| `references/beat-sync.md` | the user's music has a clear beat and cuts should land on it (`scripts/beat-grid.py`) |

## Tracks (versions): choose per video

One spine, three ways to make the picture. The original track is unchanged and remains the default; the other two are additions for needs it did not cover. Detail and the decision questions: `references/tracks.md`. Save the choice with `intake.js init ... --track=<html|remotion|generated|mixed>` (or `intake.js set --track=... --why=...` later); it lands in `project.json` and `BRIEF.md`.

| Track | Use when | Read |
|---|---|---|
| **1. HTML motion** (original, default) | Kinetic type, infographics, UI mock-ups, masked live-product recordings, promos, shorts, pitches, walkthroughs | Steps 3 to 8 below |
| **2. Remotion character explainer** | A long (2 to 4 min) 2D vector explainer with a fixed SVG cast, 20+ scenes, a supplied voiceover, or a team that works in React | `references/remotion-track.md`, `tracks/remotion-character-explainer/` |
| **3. Generated frames** (Google AI Studio + Flow) | Hyper-realistic or cinematic shots, people and places, hero and b-roll shots | `references/generative-frames.md` |

Independent of the track: if the user already has a voiceover (or swaps it later), read `references/voice-first.md`; if they supply example clips, read `references/reference-clips.md`. Never use Track 3 for product screens, exact text, logos or QR codes: those come from Track 1 or 2.

## Verified vs untested

**HyperFrames.** `hf-export.js` was tested with HyperFrames 0.10.63 on the effects gallery and the two starter scenes at 1080x1920 only (`references/hyperframes.md`).

**Added in 1.3.** The `fx.js` effects were rendered and viewed as stills with sample words in 9:16 and 16:9; nobody watched them in motion, and they were not run with real screenshots, long text or other scripts such as Bangla. `beat-grid.py` was tested on generated click tracks (96, 128, 140 BPM) and noise, never on real music. The new hook, caption, sound and beat notes and the fresh-eyes review are guidance that has not been tried on a real video.

**Added in 1.2 (tracks and voice-first).** Run in review on generated media with no network: `analyze-voice.py --no-transcribe`, `import-voice.js`, `ingest-clip.sh`, the `intake.js` `--track` and `--voice-source` fields, the `track.js` wrong-folder guard, `gen-voice.py` (plan mode and its guards only), `gen-audio.mjs` (a 20 s run, mp3 conversion) and `selftest.sh`. All of that is judged by numbers; none of it was watched or listened to. **Not run at all:** the transcription step of `analyze-voice.py` (needs a whisper.cpp build and model), `gen-voice.py` with `--yes-send-text` (it uploads text), every Remotion file (`*.ts`, `*.tsx`: never compiled or rendered in this copy), and everything in Track 3 (`generative-frames.md` was written from Google's help pages as summarised by third-party sites; nothing was generated). Track 2 and `voice-first.md` come from one real project (a 25-scene Bangla explainer) and were checked there by numbers and stills only.

Tested by running them (one Mac; real Chrome, Homebrew ffmpeg and Node): `capture.js` (also at 1080x1920 with SIZE), `mix-join.sh`, `narrate.js` (say engine; the ElevenLabs engine only against a local mock server), `sfx-render.js` (judged by numbers, nobody listened), `audit.js`, `qc.sh`, `lint-scene.sh` (each against seeded good and bad input), `intake.js` (view, voices validation, overrides, upgrade of an old project), `track.js` and the tracking files (ready check, one task at a time, append-only decisions), `approve.js` (including live scenes), `pace-check.js`, `cues-to-srt.js`, `motion-density.js` (flags a seeded freeze), `thumbnail.sh`, `stitch-voices.py` (with a split real take), `selftest.sh` (54 checks, no network), the energy and infographic kit (`energy.js`: lint and audit clean and viewed as stills in a vertical frame, not watched in motion), and the live helpers on one local demo page, in desktop view and in mobile view (a 540×960 phone-layout recording cut to 1080×1920, then narrate with the stand-in voice, mix and `qc.sh`, run once end to end on the demo page).

Run for real: an ElevenLabs voice through the plugin for five English promo scenes (and an earlier Bangla pitch), aligned with `align-words.py` (faster-whisper) into word-level cues.

Fonts, tested by running `fonts.js`: suggest, list, choose and install from Google Fonts and from Fontsource, an unlicensed file refused, a family that does not exist, `verify` passing a good scene and failing one that uses an uninstalled font, English and Bangla stills. Not tested: `--source=file` with a real font file, `overlay.useFont` on a real site, and fonts judged on a real phone.

Not tested: a full run with a paid voice since the restructure; `narrate.js`'s own ElevenLabs engine against the real API (its response format comes from documentation); two real voices stitched from two real takes; `add-music.sh` with a real track (only a generated tone); `align-words.py` and `pace-check.js` limits on non-Latin scripts beyond one Bangla run; Blender; recording a real logged-in product; the bundled-Chromium fallback; Linux and Windows; 9:16 renders beyond stills and the audit; the official skill-creator evals and description-optimisation loop (the CLI they need was not usable). Platform specs in `scripts/lib/profiles.json` come from general knowledge and are not checked against each platform's current help pages. When you report to the user, say which of these your result depends on.

## Step 0. Context first: ask, save, tune

Do this before anything else, and do not start a script or a scene until it is done. A video for TikTok and a pitch for leaders differ in size, length, pace, voice and hook, so everything downstream is tuned from these answers.

**Session start, every time (also after a compaction or a long break):** if `project.json` exists, do not ask again. Run `node "$SKILL/scripts/track.js" status`, read `BRIEF.md`, `DECISIONS.md` and `TODO.md` (and `RESUME.md`), run `. ./env.sh`, and continue from the first open task. Those files are what the user already decided; contradicting them, or re-asking, is the drift this step prevents. If a proposal conflicts with `DECISIONS.md`, say so and ask.

Otherwise ask the user these in one short message. The first five are required (topic, platform, view, type, audience); offer sensible defaults for the rest rather than interrogating.

| Ask | Why it matters |
|---|---|
| **What is the video about?** One sentence, the topic. | Everything is written from it. |
| **Which platform?** YouTube, YouTube Shorts, Instagram Reels, TikTok, Facebook (feed or Reels), LinkedIn, X, a website, or played in a meeting | Sets frame size (16:9, 9:16, 4:5 or 1:1), length range, safe zones, caption style and the hook. |
| **Mobile view or desktop view?** Is it made to be watched on a phone (vertical) or on a screen (landscape)? | Decides the shape of the picture and, for a recording, the viewport (phone-sized or desktop). Shorts, Reels and TikTok are vertical anyway; Facebook 4:5 and LinkedIn 1:1 keep their own shape. |
| **Which type?** Promo, feed or YouTube story, explainer, pitch, or walkthrough (or other) | Sets pace, energy, how fast the first beat lands and the story spine (`references/video-types.md`). |
| **Which look, which track?** Motion graphics and the real product (Track 1, default), a long character-led vector explainer (Track 2, Remotion), or realistic cinematic footage (Track 3, Google AI Studio and Flow)? Mixed is fine. | Decides the whole build (`references/tracks.md`). Ask also: is there a voiceover already, and are there example clips to match? Save the answers with `intake.js init ... --track=html\|remotion\|generated\|mixed --voice-source=generate\|supplied`. |
| **Who watches, and what do they decide afterwards?** | Vocabulary, depth, what to leave out. Leaders want outcomes and safety; engineers want mechanisms. |
| Length, languages | Word budget comes from length minus per-scene overhead. Each language is a separate render. |
| Voiceover or silent with captions? How many voices (two is preferred: one male-leaning, one female-leaning; three at most)? | Silent videos need on-screen text for every action. |
| How is a paid voice reached: ElevenLabs API key, the ElevenLabs plugin, or a stand-in for drafts? | The voice gate (Step 6) needs it; never ask for the key in chat. |
| Fonts: a suggested pairing for the type and language, or the user's own brand font? (Step 5, `references/typography.md`) | Type is half of how professional a video looks; captions must stay legible on a phone. |
| Music: none, or a licensed track the user supplies? | Music is a licence decision; none is the safe default. |
| What must never appear? What is real vs illustrated? Which claims can be proved? Brand assets? | Hard rules and labels (see Hard rules). Never invent figures. |

Then save the answers and tune the project from them:

```bash
node "$SKILL/scripts/intake.js" init --topic="..." --audience="..." --goal="..." --platform=tiktok --type=promo --view=mobile \
  --length=40 --languages=en --voices=2 --connection=plugin --music=none --never="..." --illustrated="..." --claims="..."
. ./env.sh      # exports SIZE FPS LEAD TAIL XF LUFS SFX_DB PACE_STYLE CHANGE_EVERY MAX_STILL for every later command
```

`intake.js` refuses to run without topic, platform, type and view, so the questions cannot be skipped. It writes the project's **memory**, which is files and not chat:

| File | Holds | Rule |
|---|---|---|
| `project.json`, `env.sh` | settings the renderer, audit, `qc.sh`, `pace-check.js` and `motion-density.js` read | change only through `intake.js set --key=value --why="..."` with the user's yes |
| `BRIEF.md` | the context, the derived settings, the rules they imply | rewritten by intake; read it first in every session |
| `DECISIONS.md` | every decision the user made, dated, with the reason | **append-only**: add with `track.js decide`; reverse a decision by adding a row, never by editing |
| `TODO.md` | the task list by phase, ids, one task in progress | `track.js todo start T05` before a task, `todo done T05` after, `todo add` for new work |
| `STORY.md` | hook, stakes, turn, proof, close, and the beats | agreed with the user before any scene is built |
| `FACTS.md` | every claim, number and name the video states, with its source and whether the owner confirmed it | the video states only what is here; unconfirmed rows are not used |
| `RESUME.md` | done, in flight, first command on resume | `track.js resume` before a break or when context is long |
| `CLAUDE.md` (managed block) | the session-start rules above | makes a new session read the files first |

`node "$SKILL/scripts/track.js" ready` checks that the context is complete before building (topic, platform, type, view, audience, voice connection, the never-show list, the claims answer). If the user is unsure about a choice, suggest a default for their platform and type and let them correct it; then record it with `decide`.

**Context discipline** (why these files exist: to stop invented facts and drifting plans). Before proposing anything, read `DECISIONS.md`. State no product fact, number, name or capability that is not in `FACTS.md` with a source. When a needed fact or choice is missing, ask the user rather than filling it in. Keep `TODO.md` honest: one task in progress, marked done only when its check passed. After each phase, update `RESUME.md` and tell the user what is done and what comes next.

What the choice changes (full values in `scripts/lib/profiles.json`, starting points and not checked against each platform's current specs):

| Choice | Effect |
|---|---|
| Landscape platform (YouTube, X, website, meeting) | 1920x1080. |
| Vertical (Shorts, Reels, TikTok) | 1080x1920, captions higher and larger, content kept out of the bottom 380 to 420 px, a first beat within 2 s. |
| Facebook feed 4:5, LinkedIn 1:1 | 1080x1350, 1080x1080; mostly watched muted, so captions are essential. |
| Promo or story | promo pace (2.2 to 2.7 words a second), change every 2 s, hook within 3 s, energetic kit (`energy.js`). |
| Explainer | calm to medium pace, change every 3 s. |
| Pitch | calm pace, longer lead-in and tail, hook is the pain, change every 3 s. |
| Walkthrough | calm, live recording first, still holds up to 3 s, one voice is enough. |

## Step 1. Research the product and the audience

Add a row to `FACTS.md` for every claim you plan to use (what the product does, a number, a name), with where you saw it and whether the owner has confirmed it. Mark the task in `TODO.md`.

- Read the real product (public site, docs, FAQ, and the logged-in app if the user signs in for you). Note what each screen *actually* does. Only claim what you saw or the user confirmed.
- Collect inconsistencies (pricing that differs between pages, say) in an open-items list instead of choosing silently.
- For a named client, research their public site to find 3 to 5 needs the product genuinely fits, and use generic categories in the video unless they gave permission for real names and logos.

## Step 2. Story, then script

Draft at least three hooks and let the user pick one (`references/hooks.md`). Before the script, fill `STORY.md` (hook, stakes, turn, proof, close, and one row per beat with its picture idea) and show it to the user. Record their yes with `track.js decide`. Only then write the script from the beats; each narration line cites the fact it uses from `FACTS.md`.

Write one `script.md` as the single source of truth: numbered scenes, each with a time range, the narration (every language side by side), what is on screen, and one action or picture per sentence. Then write `narration/scenes.json` (by hand, or ask the agent to generate it from `script.md`): a JSON array with one object per scene in order, keyed by language code. Scene `sNN` is entry `NN-1`, so `s01` is the first object, and the same name `sNN` is used for its voice, cue sheet and picture.

```json
[
  {"en": "A question arrives. It is answered in seconds.", "es": "Llega una pregunta. Se responde en segundos."},
  {"en": "Every answer comes from approved sources.",      "es": "Cada respuesta viene de fuentes aprobadas."}
]
```

Rules that made scripts better:
- **Open on the pain, close on confidence.** Don't open on features or the logo.
- **Bridge every scene to the next** in one clause ("Now the second door...") so the viewer always knows where they are.
- **One sentence, one visual beat.** Cues are sentences, and a full stop followed by a space ends one.
- Technical points get one plain sentence, plus at most one labelled aside for technical viewers.
- `FACTS.md` is the claims checklist: each factual claim, its source, whether the client confirmed it. A claim not confirmed is cut or labelled.
- Count words per scene against the budget before writing visuals. Trim words, not pacing.
- Write a second language natively, not line by line from a machine translation, and get a native reader before audio is paid for.

**Suggest effects.** Once the script has its beats, propose an effect per scene where one helps, in a short table, and let the user approve or change it (`references/effects.md`). Do this without being asked.

## Step 3. Pick the visual track per scene

| Scene needs | Track | How |
|---|---|---|
| Show the real product doing something | **Live recording** | Playwright in real Chrome (1920×1080 desktop view, or a 540×960 phone layout for mobile view), spotlight, click ring, caption, mask and read-only guard; cut into the scene clip. `references/live-recording.md` |
| Explain an idea, a flow, a feeling, an outcome | **Motion scene** | HTML + GSAP paused timeline rendered by `capture.js`, or by HyperFrames if the user asks (`references/hyperframes.md`). `references/visual-language.md` |
| A conversation or app that can't be shown live safely | **Mockup** | An HTML motion scene like any other, text from `narration/scenes.json`, labelled illustrative |
| Hero object, product turntable, logo reveal | **3D (optional)** | Blender, headless, untested here. `references/blender-3d.md`. Skip unless the brief calls for it |
| Math, equations, graphs | Manim, or draw it in a motion scene | |
| A recurring SVG cast across many scenes (Track 2) | **Remotion scene** | `references/remotion-track.md`. Remotion renders the whole video itself; to mix it with Track 1, export a scene as a silent clip and `scripts/ingest-clip.sh` it |
| Realistic people, places or cinematic mood (Track 3) | **Generated frames** | Key frames in Google AI Studio, clips in Google Flow, conformed with `scripts/ingest-clip.sh`; `references/generative-frames.md`. Never for product UI, text, logos or QR codes |

Mixing tracks is normal. Real footage floats in a device or browser frame inside a motion scene, so it connects to the story instead of cutting hard. A live scene is a scene like any other: give it a name `sNN`, a cue sheet and a silent clip `out/motion/sNN-<lang>.mp4`, and the mix treats it the same.

## Step 4. Set up the project

Run setup in the same folder that holds `BRIEF.md` (Step 0), so `project.json` and `env.sh` are found by every script.

`SKILL` is the folder that holds this SKILL.md. Use its absolute path in quotes (it often contains spaces). Run every command from the project folder. Scripts are not copied into the project, so every command calls `"$SKILL/scripts/..."`. Use bash for shell snippets.

```bash
SKILL="/absolute/path/to/video-studio"
bash "$SKILL/scripts/setup.sh"      # playwright, gsap, tone, motion/lib (gsap, kit, energy), scene and feed templates, .gitignore, .env.example
bash "$SKILL/scripts/preflight.sh"  # what is present on this machine
```

Preflight reports Chrome, ffmpeg filters, packages, the stand-in voice, whether `ELEVENLABS_API_KEY` is set (never its value), and Blender. Adapt to what is missing. If ffmpeg has no `drawtext` or `subtitles`, nothing changes: captions are drawn in the page anyway, because Chrome shapes complex scripts correctly. Without real Chrome, `npx playwright install chromium` and run the scripts with `CHROME_CHANNEL=` (empty; untested).

## Step 5. Build scenes (on estimated timing, before any paid voice)

**Fonts first.** Before the first scene run `node "$SKILL/scripts/fonts.js" suggest`, show the user the pairing in plain words, and on their yes run `fonts.js choose --headline=... --body=... --caption=...` (Google Fonts, Fontsource, or their own licensed file). It downloads local files, writes `motion/lib/fonts.css` and logs the decision. Scenes use `var(--f-head)` and `var(--f-body)`, captions use `var(--f-cap)`; the starters already do. Choose fonts for the language too (Bangla, Arabic and Devanagari need their own families), and run `fonts.js verify` on every scene. Rules for pairing, sizes and captions are in `references/typography.md`.

Start every motion scene from a template that setup copied: `motion/scene-template.html` (a calm explainer or pitch scene) or `motion/feed-template.html` (a hook-first feed scene that uses `energy.js`), as `motion/s01.html`, one file per scene, named `sNN`. Lay every scene out from `K.w` and `K.h` (the frame size from `project.json`), not from fixed pixel numbers, so one scene file serves 16:9, 1:1 and 9:16. `references/energy-kit.md` documents the kinetic-type, camera, counter, chart and flow helpers. A scene page follows a small contract: `window.__init(cues)` builds one paused GSAP timeline from the cue sheet, `window.__seek(t)` puts the page in the exact state for time `t`, `K.at(cues, i)` gives the start of sentence `i`, `K.captions` draws the caption bar (`#cap`), `K.driver` drives counters and typing from the timeline, and `K.finish` pads the timeline and registers `__seek`. Grow a project kit (icons, device frames, counters) as patterns repeat. Core rules (full list in `references/visual-language.md`):

- **Mute test:** render stills with `--nocap` at every beat. Could someone with no sound and no captions say what this beat means?
- Every beat is a noun and a verb with a matching motion. A phone appears only for "a message arrived", never as a default frame.
- Pace from the brief: something changes every `CHANGE_EVERY` seconds (2 for promos, 3 for explainers and pitches, 4 for walkthroughs), nothing perfectly still longer than `MAX_STILL`, one new idea per beat, big text, strong contrast, a clear focal point. A promo hook must be visible at t=0; the starter shows how.
- Set elements hidden at the start and reveal them with `autoAlpha`. Schedule the exit of every banner and highlight.
- Keep content out of the caption zone: above y 890 on a 1920x1080 frame (two-line captions reach y 895); on a vertical frame the captions sit higher (`K.capBottom`) and the bottom 380 to 420 px belongs to the app's own controls. `audit.js` checks the zone for the size in use.
- Hand scenes off with a shared motion (a dive into light, a door opening) rather than fading to black.
- Official brand glyphs only say "works with"; check each icon set's licence.

```bash
bash "$SKILL/scripts/lint-scene.sh" motion/s01.html                  # wall-clock code breaks parallel rendering
CUES=narration/cues/en/s01.json WORKERS=2 node "$SKILL/scripts/capture.js" motion/s01.html en
CUES=narration/cues/en/s01.json node "$SKILL/scripts/capture.js" motion/s01.html en --stills=2,6,10 --nocap --out=out/stillrun   # mute test
```

Outputs: `out/motion/sNN-<lang>.mp4` (`-mute` suffix with `--nocap`), `sNN-<lang>.sfx.json` and `.cues.json` beside it, and stills in `out/frames/` always (they ignore `--out`; stills mode also rewrites the two json files in `--out`, so point it elsewhere). Pass `CUES=` to stills too, or they show estimated timing. `--nocap` works for motion scenes only; for live recordings see `references/live-recording.md`.

## Step 6. Narration (after the script and the picture are approved)

**Voice already exists?** If the user brought a recording, skip generation and use `references/voice-first.md`: the recording is the master timeline, `analyze-voice.py` finds its pauses, `import-voice.js` cuts it into the per-scene `narration/final` and `narration/cues` files that `capture.js`, `pace-check.js`, `mix-join.sh` and `qc.sh` expect, and no paid voice is run. If the voice changes later, scale the cues rather than rebuilding the picture.

**Audio waits for approval. Nothing is generated with a paid voice until the user has confirmed, in chat, the final script and the ready picture.** Follow this order and do not skip a step:

1. **Choose the connection.** Ask the user which voice connection to use: an ElevenLabs API key in `.env` (billed per request by `narrate.js`), or the ElevenLabs plugin (MCP) signed in. A macOS `say` stand-in is for drafts only. `scripts/preflight.sh` shows what is present.
2. **Confirm the script.** Show the final text of every scene (each language) and ask: "Is this script final?" Wait for a yes. Then record it: `node "$SKILL/scripts/approve.js" script --quote="<the user's own words>"`. Any later edit to the script cancels the approval.
3. **Suggest voices for this type of video.** Two voices are the default (a narrator and one role voice, `scripts/stitch-voices.py` joins them; three is the limit). Offer three candidates per role matched to the video type (table in `references/narration-and-audio.md`), with free library previews. The user picks by ear. Never audition with the real script, and never spend credits to choose a voice.
4. **Confirm the picture.** Every scene is built in Step 5 and checked (lint, mute stills, overlap audit, timed with estimated cues, which the final render replaces). Show the stills or contact sheet and ask: "Is the picture ready for the voice?" Wait for a yes, then `node "$SKILL/scripts/approve.js" picture --quote="<their words>"`.
5. **Check the gate.** `node "$SKILL/scripts/approve.js" status` must print READY. `narrate.js` refuses any paid request otherwise, and so must any plugin call you make: run `status` first.
6. **Generate one scene per request**, never retried, and listen to the first scene before the rest (`narrate.js --dry-run` first; it shows the plan and the approval state without calling anything).
7. **Align and check.** Run `align-words.py` for word timings, then `pace-check.js`. Only then rebuild the picture to the real cue sheets and render the final.

Why: a changed word after generation is paid for twice, a picture built to a voice the user rejected is wasted work, and a voice chosen from a sample line rarely fits the real script. The approvals make the order enforced, not just advised.

- `narrate.js` with the stand-in engine is free and needs no approval, so drafts can run at any time.
- **elevenlabs engine** (`ELEVENLABS_API_KEY`, `VOICE_ID_<LANG>`, `ELEVENLABS_MODEL` in the shell or a git-ignored `.env`): the approvals, then `--yes`, then the request. It caches by a hash of text, voice, model and settings, appends every request to `narration/LEDGER.md`, checks the balance before each request and stops at `CREDIT_FLOOR`, sends one request per scene and never retries (a retry would be charged again).
- The ElevenLabs response format is taken from documentation and was tested only against a local mock. After the first real scene, inspect its cue sheet and listen before generating more.
- `LEAD` and `TAIL` (seconds) change the silence before and after the speech. Defaults suit calm narration (0.8 and 1.2); promos use 0.4 to 0.5 and 0.7 to 0.8. Give `capture.js` the same values.
- Estimated timing (what `capture.js` uses when `CUES` is not set) is for layout drafts only. Never ship a scene built on it.
- Credits are money, and voice choice, spending and regenerating are the user's calls. Never paste keys in chat. Details: `references/narration-and-audio.md`.

## Step 7. Review gates (every scene, before showing anyone)

Details, and what each tool does not catch: `references/review-gates.md`.
1. **Lint** before rendering: `lint-scene.sh` (timers, `Date.now`, CSS transitions, `<video>`, missing `__init` or `__seek`).
2. **Mute stills** at each beat (above).
3. **Overlap audit:** `CUES=... node "$SKILL/scripts/audit.js" motion/s01.html en` flags something arriving on top of something still leaving, stacked content, content in the caption zone, and registered exclusive beats. Exit 1 means look. Mark decorative art `data-decor` (or class `blob`, `aria-hidden`) so it isn't judged.
4. **Contact sheet and density:** `bash "$SKILL/scripts/contact-sheet.sh" out/motion/s01-en.mp4 out/frames/s01.png 2` for pacing and dead stretches. On the finished video, `node "$SKILL/scripts/motion-density.js" out/final/final-en.mp4` measures the longest still hold and the longest gap between strong changes against the brief (it also runs inside `qc.sh`).
5. **Real cues and voice:** render against the real cue sheet; picture length equals voice length within a frame.
6. **After joining:** `bash "$SKILL/scripts/qc.sh" out/final/final-en.mp4 narration/cues/en/s*.json` (size, fps, audio, loudness, true peak, black frames, silence gaps, caption speed, expected length, and the pace check on the cue sheets; set `PACE_STYLE=calm` for calm narration; exit 1 on FAIL).
7. **Live footage:** the frame scan proves a masked field is never sharp in any frame.
8. **Fresh-eyes review before delivery** (`references/review-gates.md`): a reviewer who did not build the video checks it against the brief.
9. **Outside opinion:** a design-critique or video-review plugin can give a second opinion. It adds to the steps above. Don't upload clips to an external service without the user's OK.

After editing any script in the skill itself, run `bash "$SKILL/scripts/selftest.sh"` (no network; it also guards the description length and line endings).

Report honestly which gates ran and what nobody watched in real time. A still shows layout, not pacing, and no tool here can hear.

## Step 8. Sound and mix

- Sound effects: tag moments in the scene with `K.sfx(t, name)` using one small vocabulary (tick click pop whoosh chime thump riser slam lock ping hit whip sparkle type boom swell snap sweepdown; `haptic: true` adds a low press under an impact). `node "$SKILL/scripts/sfx-render.js" out/motion` renders them to `out/sfx/<scene>-<lang>.wav`, and the mix picks them up. They are plain synthesis and were judged by numbers, not by ear: in a test they sat about 17 dB under the voice by RMS. Raise them with `SFX_DB` and decide by listening. Details: `references/narration-and-audio.md`.
- Music is optional and a licensing decision for the user. Never take a track without checking its licence; the user supplies the file. `bash "$SKILL/scripts/add-music.sh" video.mp4 track.mp3 out.mp4` trims it, fades it and ducks it under the voice, then levels the result to the target (tested with a generated tone only; listen before shipping).
- Mix and join: `LANG_CODE=en SCENES="s01 s02 ..." bash "$SKILL/scripts/mix-join.sh"`. It levels each voice, adds effects, joins with crossfades, then normalises the whole mix to about -16 LUFS with a true-peak target of -1.5 dBTP. Read the numbers it prints (and `qc.sh`); do not assume.
- For sharing: `node "$SKILL/scripts/cues-to-srt.js" out/final/final-en.srt narration/cues/en/s*.json` writes a caption file (platforms index and translate it); `bash "$SKILL/scripts/thumbnail.sh" out/final/final-en.mp4 <seconds>` pulls a thumbnail at the platform's size.

## Step 9. Run long projects like a project

The files from Step 0 (`BRIEF.md`, `DECISIONS.md`, `TODO.md`, `STORY.md`, `FACTS.md`, `RESUME.md`) are the project's memory; they already cover the board, the decisions and the resume note. For a team or a very long job add `ORCHESTRATION.md` (owner and review gate per task). When the user is away, pick the safe default, log it with `decide` and keep going; never spend money, change live settings or show secrets without them.

## Steady-workflow rules (short form)

Full text and reasons: `references/pacing-and-flow.md`. Follow them without being asked.

1. Keep the phase order (context, research, story, script, setup, picture on estimated timing, approvals, voice, align, final render, sound, mix, checks, package, publish), and the task list in `TODO.md` honest. Pass each gate and log it before the next phase starts.
2. Set the render values once, at intake (`. ./env.sh`: size, fps, `LEAD`, `TAIL`, `XF`, `LUFS`, `SFX_DB`), and use them everywhere. At the start of a session, and after a compaction, read `BRIEF.md` first.
3. Change one phase at a time. A voice change means re-aligning and re-rendering the scenes that use it; a picture change never touches audio.
4. Run `node "$SKILL/scripts/pace-check.js" narration/cues/<lang> --style=calm|promo` after every voice change. A FAIL stops the phase.
5. Log every credit spend (`narration/LEDGER.md`) and every user decision (`track.js decide`) with its date.
6. Nothing is published, pushed, posted or uploaded without a yes for that exact item.
7. Say which checks ran and what nobody has watched or listened to.
8. After a limit or a break, read `RESUME.md` and continue from the first open gate. Do not restart.

Audio flow in short: speaking pace 1.8 to 2.2 words a second for calm narration and 2.2 to 2.7 for promos (never above 2.8); pauses of 0.35 to 1.0 s between sentences, with no sudden silence; no voice in the first 0.3 s; a tail of at least 0.5 s after the last word; crossfades on every join; one animation finishes before the next starts.

## Hard rules (these protect the user and the people in the footage)

- **Never type passwords or secrets into a page**, even if the user pastes them and asks. The user signs in themselves. Don't repeat pasted credentials anywhere, and advise the user to change them.
- Live recordings are **read-only**: no Save, Delete, toggle, Disconnect, or reply to a real customer unless the user approved that exact action on a named test record, and undo it afterwards. Use the click guard as a seat belt.
- **Mask secrets from the first frame** (token, API key, service key fields) and decide about customer data on screen (blur, filter to a demo record, or the user explicitly accepts showing it). Scan the frames and watch the clip before it goes to a client.
- No invented numbers, testimonials, logos or endorsements. Simulated content is labelled unless the user says otherwise. Don't imply a client endorses the product.
- Features that aren't built yet are described as roadmap in the words the owner chose, never as live.
- Don't publish, upload, post or send the video anywhere without being asked.

## Release bar (what makes the output consistent and professional)

Every video from this skill should meet the same bar. Check each line, and say in the hand-over which lines you could not verify.

- **Voice.** A human neural voice for anything watched by other people. The macOS `say` stand-in is for drafts only and never ships. Two voices by default (a narrator and one role voice; three at most), the same voices across every scene, and a switch only at a story beat.
- **Pace and pauses.** `pace-check.js` has no FAIL: no rushed scene, no sudden silence, no voice cut in at a scene start or cut off at its end. Listen to every scene once, because a timing check cannot hear a flat or mispronounced word.
- **Picture.** Every beat reads with the sound off (mute stills). One animation finishes before the next starts (`audit.js`, with the real cue sheets). Each scene uses the same palette, type and motion easing, taken from one style file (`motion/lib/`) and not retyped per scene.
- **Sound.** Each cue lands on the frame of its visual event, the effects sit under the voice, and haptic presses are used only on impacts and landings. No stacks of more than three cues within 0.1 s.
- **Mix.** `qc.sh` has no FAIL: loudness within 1.5 LU of -16 LUFS, true peak at or below -1 dBTP, no black frames, no silence gaps.
- **Type.** Two families at most, chosen with the user from `fonts.js suggest`, installed as local files, and used for every scene, caption and the end card; `fonts.js verify` shows no fallback in any scene or language; captions in the most legible face, at the sizes in `references/typography.md`.
- **Captions.** At most 17 characters a second (22 is a hard FAIL), each shown at least 1 s, and matching the voice word for word.
- **Claims and labels.** Every factual claim is on the checklist and marked as confirmed or removed. Simulated screens and chats carry an "Illustrative" label unless the user has removed it on purpose.
- **Render settings.** `env.sh` (from `intake.js`) sets size, fps, `LEAD`, `TAIL`, `XF`, `LUFS` and `SFX_DB` for the whole project, so scenes join evenly and the next render matches the last one. `qc.sh` checks the size the brief chose.
- **Context.** `BRIEF.md`, `project.json` and `DECISIONS.md` match what was delivered (platform, view, size, length, voices); every change was logged with the user's yes; `FACTS.md` has no unconfirmed row used in the video; `TODO.md` has nothing left in progress.
- **Attention.** A visible change every 2 to 3 seconds, a pattern interrupt at each story beat (every 20 to 30 seconds at most), a hook in the first 3 seconds with captions on from frame one, and a voice switch only at a story beat (`references/youtube-story-and-motion.md`).
- **Voices.** Matched in brand and loudness, each confident and steady; no switch within two sentences of another; a walkthrough may use one.
- **Hand-over.** List what was checked by number, what was checked by stills, and what nobody has watched or listened to in real time.

## Deliverables

Also tell the user where the project files are (`BRIEF.md`, `DECISIONS.md`, `TODO.md`, `STORY.md`, `FACTS.md`). Per language: the scene clips, one joined cut, a caption file (`.srt`) and a thumbnail for feed and YouTube videos, and a short **unverified list** (what is open, what was not watched in real time, which claims need confirmation, licences to settle, whether the voice is a stand-in). Send clips as they are ready rather than at the end.
