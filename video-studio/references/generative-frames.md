# Track 3: Generated frames (Google AI Studio and Google Flow)

Use this track for hyper-realistic or cinematic shots: people, places, a product in the world, mood and b-roll. The idea is a two-stage workflow: make the **key frames** as still images (Google AI Studio, Gemini image models), approve them, then animate them into short clips (Google Flow, Veo "Frames to Video"), then cut the clips into the video with the same voice, mix and checks as every other track.

**Status of this page: nothing here was run by the author.** It is a workflow plus facts gathered from Google's help pages as summarised by third-party sites in December 2026. Model names, lengths, credit costs and plan limits change fast. Before relying on any number, open Google's own pages (Flow Help, "Learn about Google Flow models and supported features"; the Gemini API and Veo docs on ai.google.dev) and read the current limits. Say in the hand-over which numbers you checked.

## What each tool is for
| Tool | Use it for | Notes (verify) |
|---|---|---|
| **Google AI Studio** | Generating and iterating still images with a Gemini image model; writing prompts; for developers, API keys and the Gemini API | Output is described as carrying an invisible SynthID watermark; some sources say visible marks differ by tier. Check the current terms |
| **Google Flow** | Turning frames or reference images into short video clips with Veo, and arranging them into scenes | Web app. Modes: Text to Video, **Frames to Video** (a start image, or a start and an end image, plus a prompt for the motion between them), **Ingredients to Video** (reference images for a character, object or style so it stays consistent). Clips are short (about 4 to 8 s per generation, up to about 15 s on some paid plans); "Extend" has restrictions. Some Veo versions were reported as retiring in December 2026, so check which models exist when you start |
| ffmpeg (this skill) | Normalising size and fps, cutting, grading, joining, the mix | Same as every track |

## Hard rules for this track
1. **Never for product screens, text, logos, charts or QR codes.** Generators invent UI and misspell text. Those layers come from Track 1 or 2 and sit on top of the generated clip.
2. **Label it.** Generated footage is "illustrative, AI-generated" unless the owner says otherwise, and is never presented as real customers, real offices or real events. Keep Google's own provenance (SynthID, any metadata) intact; do not try to strip it.
3. **No real person's likeness.** Do not generate or animate a real, named person, an employee, a client or a celebrity without that person's written permission, and do not use a photo of a real person as a start frame unless the user confirms they have the rights. When in doubt, ask.
4. **Nothing leaves the machine without a yes.** Uploading the user's images, logos, brand files or clips to Google is sending them to an outside service. Ask first, name the files, and say they may be retained. Prompts are sent too: do not put private facts (client names, numbers) into them.
5. **Credits and plans are the user's money.** Flow and the API are paid or credit-limited. Estimate the number of generations before starting (see "Budget"), get a yes for that number, log each batch in `narration/LEDGER.md` style (`generation/LEDGER.md`), and do not loop retries.
6. **Sign-in is the user's.** Never type, store or ask for a Google password, key or token in chat. If you drive the web UI in the browser pane, the user signs in themselves. If you use an API key, it lives in a git-ignored `.env`, set by the user.
7. **Downloads need a yes.** Downloading generated files from Flow is a download from an external site: name the files and count, get the yes.
8. **Licensing check.** Before shipping commercially, the user confirms the current Google terms allow commercial use of the output on their plan. Record that in `DECISIONS.md`.

## Pipeline

### 1. Shot list (from the approved script)
Take only the beats that need realism. One row per shot in `shots.md`:
`shot id | scene | sentence it illustrates | what we see | camera move | length (s) | start frame | end frame (optional) | consistency needs (same person? same room?)`.
A shot's length is the length of its sentence plus a short tail, capped by the clip length the tool gives (plan 4, 6 or 8 s shots; a longer sentence is two shots).

### 2. Style bible
Write `style.md` once and paste it into every prompt: look (lens, light, time of day, colour palette tied to the brand palette), era, location, wardrobe, what must not appear (logos, text, hands doing detail work). This is what keeps shots from different generations looking like one video. For recurring people or products use Ingredients: one reference image per character, object and style, kept in `generation/refs/`.

### 3. Key frames in AI Studio
- Generate 2 to 4 candidates per shot. Prefer a wide aspect that matches the project size (16:9 for landscape, 9:16 for vertical); do not crop afterwards.
- Check each for: extra fingers or limbs, garbled text or signage, logos that are not yours, a face that looks like a real person, objects that change between frames.
- Keep the chosen frame as `generation/frames/<shot>.png`. For a start and end frame pair, keep both and make the two share the same subject and light.
- **Approval gate:** show the contact sheet of chosen frames; the user says yes (`approve.js picture` applies as for any picture) before any video credit is spent.

### 4. Clips in Flow
- Use **Frames to Video** with the approved start frame (and an end frame when the motion has a clear destination). The prompt says only the motion and camera ("slow push in, her hand reaches the laptop"), not the whole scene again.
- Use **Ingredients** when the same character or product must reappear across shots.
- Generate one shot at a time; check it before the next. Reject clips with morphing faces, melting hands, text that appears, or physics that breaks.
- Keep Flow's generated audio off the final track by default (see "Audio"). Name each file `<shot>-v<N>.mp4` and record which one was chosen.

### 5. Ingest as a scene clip
Every track hands the spine the same thing: `out/motion/sNN-<lang>.mp4` (silent, project size and fps, an exact number of frames) plus `sNN-<lang>.cues.json`. For a generated clip:
```bash
LANG_CODE=en bash "$SKILL/scripts/ingest-clip.sh" generation/clips/s07-a-v2.mp4 s07 [seconds]
```
Size and fps come from `project.json`; the length comes from `[seconds]`, else from `narration/cues/<lang>/s07.json`, else the clip's own length. `FIT=crop` (default) fills the frame, `FIT=pad` keeps the whole picture. A clip that is too short is slowed by at most 15 percent (`MAX_SLOW`) and then held on its last frame, with a warning when the hold is longer than `MAX_STILL`; a clip that is too long is cut. Audio is dropped.
- Generated clips are usually shorter than the sentence. Join two shots with a 0.3 to 0.5 s cross-dissolve, or slow the clip by no more than 15 percent. Do not freeze on a still for more than `MAX_STILL`.
- Source resolution is often below the project size. Upscaling by 1.5x or more looks soft; either set the project to the delivered resolution, or keep generated shots as short inserts between sharp motion-graphics scenes.
- Write the cue sheet from the voice (or `cut-scene.js`-style: a plain `{"total": seconds}` is enough for a silent scene with captions drawn elsewhere).
- Captions and lower-thirds: generated clips have no caption layer. Burn captions with the same method used for live recordings (`live-recording.md`), or render a caption-only overlay in Track 1 or 2 and composite it with ffmpeg `overlay`. Do not paint text into the generation.

### 6. Colour and consistency pass
Apply one grade to all generated clips (`eq` or `curves` in ffmpeg) so they sit together, and a light film grain so generated and motion-graphics scenes do not feel like two videos. Compare a still from each side by side.

### 7. Audio
- Voice, music and effects come from the spine (`voice-first.md` or Step 6). Mute the generated audio unless a shot needs ambience; if kept, treat it as a bed 18 to 24 dB under the voice and check the loudness with `qc.sh`.
- Do not use generated speech or lip-sync for the main voice without the user's choice and a gate, since it is a paid and quality-sensitive step.

### 8. Checks specific to this track
- **Mute stills** at the first, middle and last frame of every clip (morphing shows at the ends).
- **Artifact scan:** play each clip at half speed, once, looking for faces and hands. The agent cannot judge this reliably from stills alone, so say so and ask the user to watch.
- **Text scan:** any text visible in a generated frame is a defect unless it is meant and correct.
- **Labelling:** the end card or description carries the AI-generated note when the brief asks for it.
- `qc.sh` as for every video.

## Budget (do this before generating)
`shots x candidates per shot (images) + shots x takes per shot (clips)`. Example: 8 shots, 3 image candidates, 2 clip takes each = 24 images and 16 clips. Look up the credit or price per generation on the user's plan, multiply, show the total, and get a yes. Stop at a floor the user sets, as `narrate.js` does for voice.

## Prompting notes (starting points, not tested)
- One subject, one action, one camera move per clip. Real-world physics and slow moves hold up better than fast action.
- Describe light and lens (soft window light, 35 mm, shallow depth of field) rather than adjectives like "stunning".
- Say what must stay still ("background static") when you only want a subject to move.
- Keep people at medium or wide distance when you need consistency; close-ups expose small errors.
- For vertical video generate 9:16 frames directly.

## Google AI Studio as an agent helper (optional)
AI Studio also gives access to Gemini text models and an API key flow. The key may be used by a script to batch-generate images; if so it lives in `.env` (never in chat, never committed), the same ledger and floor rules apply, and the user approves the first call. Using the web UI instead needs no key.

## Not covered
Sound effects or music from Google tools, 3D, and Blender. See `blender-3d.md` for 3D.

## One continuous shot
When a clip must not cut, say so in the prompt: "one continuous uncut shot, no transitions", then name one slow camera move and one action. Add the framing for the shape ("vertical, smartphone framing" for 9:16). Watch the whole clip: models can still cut or morph.
