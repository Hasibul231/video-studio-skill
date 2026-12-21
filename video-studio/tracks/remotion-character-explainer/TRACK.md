# Track 2 bundle: Remotion character explainer

> This is a reference page and code bundle, not a separate skill. The entry point is `../../references/remotion-track.md`.

A workflow and a code base for a long (2–4 min) flat-vector explainer where **the voiceover is the master timeline** and every scene is a React component whose animation is a pure function of the current frame. It was built and shipped once as a 25-scene explainer (2560×1440, 30 fps, Bangla voiceover). This folder holds the reusable parts of that project, not the whole project: see "What is and is not bundled" below.

## When to use it
- The user supplies a script and/or a recorded voiceover and wants a finished animated video, not a storyboard.
- The look is 2D flat vector: seated/standing SVG characters, devices, dashboards, chat UIs, icon bubbles, simple environments.
- Timing must follow the narration, and might change later (new voice, re-edit).

Not for: live product screen recordings, photoreal/AI-generated video, or 3D.

## Hard rules
1. **No CSS animations, transitions or timers.** Everything is derived from `useCurrentFrame()` (`interpolate`, `spring`, the helpers in `assets/core/anim.ts`). That is what makes renders repeatable and parallel.
2. **All timing lives in one file** (`src/config/timeline.ts`): scene start times, named cues. Scenes never hard-code their length; they use `useVideoConfig().durationInFrames` and `cf('sNN.cue', defaultSecondsFromSceneStart)`.
3. **Facts come from the user's script.** Do not invent product claims, numbers, URLs or logos. Use supplied logo files as they are. If a URL is missing (for example for the QR code), use the one the user gave and say which was used.
4. **Nothing is published, pushed or sent to an outside service without the user's yes** for that exact item (voice services, GitHub, uploads).
5. Report honestly what was only checked from stills or numbers. Nobody can hear the audio from a tool; say so.

## Workflow
1. **Brief and decisions.** Read the script, note size/fps/palette/fonts, record decisions (what the user fixed, what you assumed). Keep a resume note if the work is long.
2. **Project.** `npx create-video` (Remotion 4), add `@remotion/google-fonts`, `@remotion/media`, `qrcode`. Copy `assets/core/*` into `src/` (`config/timeline.ts`, `config/sfx.ts`, `audio/AudioTrack.tsx`, `lib/anim.ts`, `theme.ts`) and `assets/rig/*` into `src/characters/`. See `references/architecture.md`.
3. **Voice analysis → timeline.** Follow `references/voice-sync.md`: find pauses, transcribe the piece between pauses, choose scene cut points at mid-pause, write them into `SCENE_DEFS`, set `VOICE_SECONDS` and `TOTAL_FRAMES`.
4. **Characters and kit first.** Render a cast test frame; fix proportions before any scene. Then the shared UI kit (cards, chips, on-screen text, devices, icons) and the environments.
5. **Scenes.** One `SceneNN.tsx` per scene exporting `SceneNN`, mounted in `<Sequence>`s by `MainVideo.tsx`. Time every action to a spoken phrase through cues. Parallel agents can build scenes once the kit and `AUTHORING.md`-style brief exist (give each agent disjoint files, tell it to verify with stills; plan for rate limits and review their work yourself).
6. **Review loop.** `scripts/stills.mjs` renders many frames in one bundle; stitch with ffmpeg `xstack`; look at the PNGs; fix overlaps, clipping, small text, off-proportion characters, empty areas, safe-margin violations; run `npx tsc --noEmit` (the project uses `noUnusedLocals`).
7. **Audio.** Original music and SFX with `scripts/gen-audio.mjs` (no licences to clear); place SFX in `config/sfx.ts` relative to scene starts; music ducking in `AudioTrack.tsx`. See `references/audio-and-render.md`.
8. **Render and mux.** Full render, then measure loudness and trim gain; for audio-only changes re-render just the audio and mux with `-c:v copy`. Verify the QR from a rendered frame with a decoder.
9. **Hand-over.** Say what was checked by number, by stills, and what nobody watched or listened to.

## Changing the voice later (no motion rework)
Motion follows the voice through `SCENE_DEFS` and cue defaults. To swap the voiceover: run `$SKILL/scripts/analyze-voice.py` (shared with the voice-first workflow), update the scene starts, set the new `VOICE_SECONDS`/`TOTAL_FRAMES`, and let `sceneScale()` stretch the scene-relative cue defaults and SFX offsets to each scene's new length. Re-time only the cues that land visibly off. Then regenerate music for the new length, render, level, mux.

## Bundled files
The `assets/` files come from that project. The scene table, cast, palette and SFX placements in them are the original's example values: keep the structure, replace the values.

- `assets/core/` – `timeline.ts` (scene table, `cf`, `sceneScale`, `CUES`), `sfx.ts`, `AudioTrack.tsx` (voice, music level curve, SFX sequences), `anim.ts` (ease/prog/pop/typed helpers), `theme.ts`.
- `assets/rig/` – `Character.tsx` (SVG character rig with poses, faces, 3/4 turn, blink/breathe) and `cast.ts` (example cast specs).
- `scripts/` – `stills.mjs` (bundle once, render many stills), `gen-audio.mjs` (synthesised music + SFX), `gen-voice.py` (optional: two-voice TTS fitted into scene windows; it sends the narration text to an online service and refuses to run without `--yes-send-text`). Voice analysis is `$SKILL/scripts/analyze-voice.py`, shared with voice-first.
- `references/` – `architecture.md`, `voice-sync.md`, `audio-and-render.md`, `review.md`.

## What is and is not bundled
Bundled: the timing, audio and animation helpers (`assets/core/`), the SVG character rig and example cast (`assets/rig/`), the audio synthesis script, the stills script and the notes in `references/`.

**Not bundled** (you write these per project, using the notes in `references/architecture.md`): `Root.tsx`, the video component that mounts one `<Sequence>` per scene, the UI kit (`ui/`: cards, chips, devices, `Camera`, the shared SVG defs), environments, the scene components themselves, `package.json` and `tsconfig.json`. Nothing in this bundle was compiled or rendered in the review that produced this copy; run `npx tsc --noEmit` first in a real project and fix what it finds.

Copy the scripts into the project before running them (`tools/` or `scripts/`): `stills.mjs`, `gen-audio.mjs` and `gen-voice.py` resolve paths from the project root (the current folder, or the parent of the script's folder).
