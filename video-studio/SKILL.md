---
name: video-studio
description: End-to-end workflow for making pitch videos, product walkthroughs, animated explainers and promo videos with a coding agent. Script first, narration-led timing (ElevenLabs or any TTS), deterministic HTML/GSAP motion scenes rendered frame by frame with Playwright and real Chrome, highlighted live-product screen recordings, sound effects and a loudness-checked ffmpeg mix, optional Blender for 3D promo shots, and review gates (mute test, overlap audit, contact sheets). Use this skill whenever the user wants a pitch video, sales video, demo or walkthrough video, explainer, promo or product launch video, animated video, "make a video for our product", motion graphics from HTML, a screen recording with voiceover and captions, or a bilingual video, even if they never say "skill". Also use it to plan a video before building it.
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

## Verified vs untested

Tested by running them (one Mac; real Chrome, Homebrew ffmpeg and Node): `capture.js`, `mix-join.sh`, `narrate.js` (say engine; the ElevenLabs engine only against a local mock server), `sfx-render.js` (judged by numbers, nobody listened), `audit.js`, `qc.sh`, `lint-scene.sh` (each against seeded good and bad input), and the live helpers (record, mask, guard, cut, scan) on one local demo page.

Not tested: the real ElevenLabs API (its response format comes from documentation), Blender, recording a real logged-in product, narration audio in non-Latin scripts, the bundled-Chromium fallback, Linux and Windows. There is no music-bed support in the mix script; music is described, not built. When you report to the user, say which of these your result depends on.

## Step 0. Brief (ask only what you can't infer)

Get these in one short exchange and write them at the top of `BRIEF.md`, with a decision log under them (short jobs keep the log there; see Step 9 for long ones).

| Question | Why it matters |
|---|---|
| Who watches, and what do they decide afterwards? | Sets vocabulary, depth and what to leave out. Non-technical leaders want outcomes and safety; engineers want mechanisms. |
| Type: pitch, walkthrough, explainer or promo? | Each has a different shape and length: `references/video-types.md`. |
| Length ceiling and languages | The word budget comes from length minus per-scene overhead, not seconds × 2.5 alone (formula in `video-types.md`). Each language is a separate render. |
| Voiceover, on-camera, or silent with captions? | Silent videos need on-screen text for every action. |
| What must never appear? | Prices, offers, customer data, real brand names, secrets. Treat them as hard rules (see Hard rules below). |
| What is real vs illustrated? | Real product footage must be real. Simulated chats and sample data get an "illustrative" label unless the user removes it. |
| Which claims can the client prove? | Marketing numbers, testimonials, certifications. Never invent figures. |
| Brand assets | Logo, colours, fonts. A placeholder mark is fine for drafts, but say so. |

If the user already supplied much of this (a pasted brief, earlier chat), restate it in the brief and move on.

## Step 1. Research the product and the audience

- Read the real product (public site, docs, FAQ, and the logged-in app if the user signs in for you). Note what each screen *actually* does. Only claim what you saw or the user confirmed.
- Collect inconsistencies (pricing that differs between pages, say) in an open-items list instead of choosing silently.
- For a named client, research their public site to find 3 to 5 needs the product genuinely fits, and use generic categories in the video unless they gave permission for real names and logos.

## Step 2. Script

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
- Keep a **claims checklist** at the bottom: each factual claim, its source, whether the client confirmed it.
- Count words per scene against the budget before writing visuals. Trim words, not pacing.
- Write a second language natively, not line by line from a machine translation, and get a native reader before audio is paid for.

## Step 3. Pick the visual track per scene

| Scene needs | Track | How |
|---|---|---|
| Show the real product doing something | **Live recording** | Playwright in real Chrome, 1920×1080, spotlight, click ring, caption, mask and read-only guard; cut into the scene clip. `references/live-recording.md` |
| Explain an idea, a flow, a feeling, an outcome | **Motion scene** | HTML + GSAP paused timeline rendered by `capture.js`. `references/visual-language.md` |
| A conversation or app that can't be shown live safely | **Mockup** | An HTML motion scene like any other, text from `narration/scenes.json`, labelled illustrative |
| Hero object, product turntable, logo reveal | **3D (optional)** | Blender, headless, untested here. `references/blender-3d.md`. Skip unless the brief calls for it |
| Math, equations, graphs | Manim, or draw it in a motion scene | |

Mixing tracks is normal. Real footage floats in a device or browser frame inside a motion scene, so it connects to the story instead of cutting hard. A live scene is a scene like any other: give it a name `sNN`, a cue sheet and a silent clip `out/motion/sNN-<lang>.mp4`, and the mix treats it the same.

## Step 4. Set up the project

`SKILL` is the folder that holds this SKILL.md. Use its absolute path in quotes (it often contains spaces). Run every command from the project folder. Scripts are not copied into the project, so every command calls `"$SKILL/scripts/..."`. Use bash for shell snippets.

```bash
SKILL="/absolute/path/to/video-studio"
bash "$SKILL/scripts/setup.sh"      # playwright, gsap, tone, motion/lib (gsap + kit), motion/scene-template.html, .gitignore, .env.example
bash "$SKILL/scripts/preflight.sh"  # what is present on this machine
```

Preflight reports Chrome, ffmpeg filters, packages, the stand-in voice, whether `ELEVENLABS_API_KEY` is set (never its value), and Blender. Adapt to what is missing. If ffmpeg has no `drawtext` or `subtitles`, nothing changes: captions are drawn in the page anyway, because Chrome shapes complex scripts correctly. Without real Chrome, `npx playwright install chromium` and run the scripts with `CHROME_CHANNEL=` (empty; untested).

## Step 5. Narration (before building any timed scene)

`node "$SKILL/scripts/narrate.js" <lang> [--scenes=s01,s02] [--dry-run] [--yes]` turns `narration/scenes.json` into one voice file and one cue sheet per scene: `narration/final/<lang>/sNN.wav` (mono 48 kHz, starts with a 0.8 s lead-in) and `narration/cues/<lang>/sNN.json` (`{"sent":[{"text","t0","t1"}],"total":seconds}`, total = last sentence end + 1.2 s tail). `capture.js` takes the cue sheet as `CUES=`, `mix-join.sh` takes the wav.

- **say engine** (macOS, the default without a key): a free *stand-in* for layout and timing drafts. It is never the release voice; say so whenever you hand over a render that uses it.
- **elevenlabs engine** (with `ELEVENLABS_API_KEY`, `VOICE_ID_<LANG>`, `ELEVENLABS_MODEL` in the shell or a git-ignored `.env`): it prints the plan and refuses to spend without `--yes`. It caches by a hash of text, voice, model and settings, appends every request to `narration/LEDGER.md`, checks the balance before each request and stops at `CREDIT_FLOOR`, sends one request per scene and never retries (a retry would be charged again). Run `--dry-run`, then the shortest scene of the riskiest language, then the rest.
- The ElevenLabs response format is taken from documentation and was tested only against a local mock. After the first real scene, inspect its cue sheet and listen before generating more.
- `LEAD` and `TAIL` (seconds) change the silence before and after the speech. 0.8 and 1.2 suit a calm 3 to 5 minute video; for a 15 to 30 s promo try 0.5 and 0.8 (suggestions, not measured rules). Give `capture.js` the same values.
- Estimated timing (what `capture.js` uses when `CUES` is not set) is for layout drafts only. Never ship a scene built on it.
- Credits are money, and voice choice, spending and regenerating are the user's calls. Never paste keys in chat. Details: `references/narration-and-audio.md`.

## Step 6. Build scenes

Start every motion scene from the template that setup copied: `cp motion/scene-template.html motion/s01.html` (one file per scene, named `sNN`). A scene page follows a small contract: `window.__init(cues)` builds one paused GSAP timeline from the cue sheet, `window.__seek(t)` puts the page in the exact state for time `t`, `K.at(cues, i)` gives the start of sentence `i`, `K.captions` draws the caption bar (`#cap`), `K.driver` drives counters and typing from the timeline, and `K.finish` pads the timeline and registers `__seek`. Grow a project kit (icons, device frames, counters) as patterns repeat. Core rules (full list in `references/visual-language.md`):

- **Mute test:** render stills with `--nocap` at every beat. Could someone with no sound and no captions say what this beat means?
- Every beat is a noun and a verb with a matching motion. A phone appears only for "a message arrived", never as a default frame.
- Pace like a good explainer: something changes every 1 to 3 seconds, nothing perfectly still for more than about a second, one new idea per beat, big text, strong contrast, a clear focal point. A promo hook must be visible at t=0; the starter shows how.
- Set elements hidden at the start and reveal them with `autoAlpha`. Schedule the exit of every banner and highlight.
- Keep content above y 890 (two-line captions reach y 895).
- Hand scenes off with a shared motion (a dive into light, a door opening) rather than fading to black.
- Official brand glyphs only say "works with"; check each icon set's licence.

```bash
bash "$SKILL/scripts/lint-scene.sh" motion/s01.html                  # wall-clock code breaks parallel rendering
CUES=narration/cues/en/s01.json WORKERS=2 node "$SKILL/scripts/capture.js" motion/s01.html en
CUES=narration/cues/en/s01.json node "$SKILL/scripts/capture.js" motion/s01.html en --stills=2,6,10 --nocap --out=out/stillrun   # mute test
```

Outputs: `out/motion/sNN-<lang>.mp4` (`-mute` suffix with `--nocap`), `sNN-<lang>.sfx.json` and `.cues.json` beside it, and stills in `out/frames/` always (they ignore `--out`; stills mode also rewrites the two json files in `--out`, so point it elsewhere). Pass `CUES=` to stills too, or they show estimated timing. `--nocap` works for motion scenes only; for live recordings see `references/live-recording.md`.

## Step 7. Review gates (every scene, before showing anyone)

Details, and what each tool does not catch: `references/review-gates.md`.
1. **Lint** before rendering: `lint-scene.sh` (timers, `Date.now`, CSS transitions, `<video>`, missing `__init` or `__seek`).
2. **Mute stills** at each beat (above).
3. **Overlap audit:** `CUES=... node "$SKILL/scripts/audit.js" motion/s01.html en` flags something arriving on top of something still leaving, stacked content, content in the caption zone, and registered exclusive beats. Exit 1 means look. Mark decorative art `data-decor` (or class `blob`, `aria-hidden`) so it isn't judged.
4. **Contact sheet:** `bash "$SKILL/scripts/contact-sheet.sh" out/motion/s01-en.mp4 out/frames/s01.png 2` for pacing and dead stretches.
5. **Real cues and voice:** render against the real cue sheet; picture length equals voice length within a frame.
6. **After joining:** `bash "$SKILL/scripts/qc.sh" out/final/final-en.mp4 narration/cues/en/s*.json` (size, fps, audio, loudness, true peak, black frames, silence gaps, caption speed, expected length; exit 1 on FAIL).
7. **Live footage:** the frame scan proves a masked field is never sharp in any frame.
8. **Independent look:** a design-critique or video-review plugin can give a second opinion. It adds to the steps above. Don't upload clips to an external service without the user's OK.

Report honestly which gates ran and what nobody watched in real time. A still shows layout, not pacing, and no tool here can hear.

## Step 8. Sound and mix

- Sound effects: tag moments in the scene with `K.sfx(t, name)` using one small vocabulary (tick, click, pop, whoosh, chime, thump, riser, slam, lock, ping). `node "$SKILL/scripts/sfx-render.js" out/motion` renders them to `out/sfx/<scene>-<lang>.wav`, and the mix picks them up. They are plain synthesis and were judged by numbers, not by ear: in a test they sat about 17 dB under the voice by RMS. Raise them with `SFX_DB` and decide by listening. Details: `references/narration-and-audio.md`.
- Music is optional and a licensing decision for the user. Never take a track without checking its licence.
- Mix and join: `LANG_CODE=en SCENES="s01 s02 ..." bash "$SKILL/scripts/mix-join.sh"`. It levels each voice, adds effects, joins with crossfades, then normalises the whole mix to about -16 LUFS with a true-peak target of -1.5 dBTP. Read the numbers it prints (and `qc.sh`); do not assume.

## Step 9. Run long projects like a project

For anything over a few scenes keep three living files: `ORCHESTRATION.md` (task board with owner, status and review gate; the decisions table; the decision log), `RESUME.md` (what is done, what was in flight, the first command to run on resume), and the script's claims checklist. When the user is away, pick the safe default, log it and keep going; never spend money, change live settings or show secrets without them.

## Hard rules (these protect the user and the people in the footage)

- **Never type passwords or secrets into a page**, even if the user pastes them and asks. The user signs in themselves. Don't repeat pasted credentials anywhere, and advise the user to change them.
- Live recordings are **read-only**: no Save, Delete, toggle, Disconnect, or reply to a real customer unless the user approved that exact action on a named test record, and undo it afterwards. Use the click guard as a seat belt.
- **Mask secrets from the first frame** (token, API key, service key fields) and decide about customer data on screen (blur, filter to a demo record, or the user explicitly accepts showing it). Scan the frames and watch the clip before it goes to a client.
- No invented numbers, testimonials, logos or endorsements. Simulated content is labelled unless the user says otherwise. Don't imply a client endorses the product.
- Features that aren't built yet are described as roadmap in the words the owner chose, never as live.
- Don't publish, upload, post or send the video anywhere without being asked.

## Deliverables

Per language: the scene clips, one joined cut, caption files if requested, and a short **unverified list** (what is open, what was not watched in real time, which claims need confirmation, licences to settle, whether the voice is a stand-in). Send clips as they are ready rather than at the end.
