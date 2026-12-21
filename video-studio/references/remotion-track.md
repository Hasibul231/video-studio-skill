# Track 2: Remotion character explainer

A long (2 to 4 minute) 2D flat-vector explainer where the voiceover is the master timeline and each scene is a React component whose animation is a pure function of the frame. It was built and shipped once (25 scenes, 2560x1440, 30 fps, a Bangla voiceover, a cast of 7 SVG characters). The reusable parts of that project are bundled at `tracks/remotion-character-explainer/` (timing, audio and animation helpers, the character rig, scripts; not the scenes, the UI kit or a `package.json`: see `TRACK.md` there). `TRACK.md` has the workflow and `references/` has architecture, voice sync, audio and render, and review notes. This page says when to use it and how it plugs into the spine.

## Use it when
- A character-led pitch or explainer with a fixed cast, devices, dashboards, chat UIs and simple environments.
- The user supplied a script, or a recorded voiceover, and wants a finished animated video.
- Timing must follow the voice and may change later (a new voice, a re-edit).
- The team already works in React.

Do not use it for: the real product on screen (Track 1 live recording), photoreal footage (Track 3), or 3D.

## Licence and cost, before starting
Remotion has its own licence. As described on its public page it is free for individuals and small teams, with a paid tier above a company size that was not checked here. Tell the user and let them decide; log it with `track.js decide`. The audio in this track is synthesised by `gen-audio.mjs`, so no music licence is involved.

## How it plugs into the spine
| Spine step | In this track |
|---|---|
| Step 0 context | Same. Record the track with `intake.js set --track=remotion --why=...` (it is stored in `project.json`). Size is often larger than 1080p (the source build was 2560x1440): record it with `intake.js set --size=...` or note it in `DECISIONS.md` so `qc.sh` checks the right size |
| Story, script | Same. Keep quoted speech in quotation marks so a two-voice pass can split narrator and quotes |
| Fonts | Same choice flow; load them with `@remotion/google-fonts` or local files |
| Picture | Remotion scenes (`SceneNN.tsx`) instead of `motion/sNN.html`. No `lint-scene.sh` or `audit.js`; use the stills review and `tsc` below |
| Voice | Voice-first (`references/voice-first.md`) when a recording exists; otherwise the normal Step 6 gates |
| Sound | Original music and effects from `gen-audio.mjs`, placed in `config/sfx.ts`, ducked in `AudioTrack.tsx` |
| Checks | `npx tsc --noEmit`, stills of every scene, then `qc.sh` on the final MP4 (set the size first) |

## Hard rules of the track
1. No CSS animation, transition or timer. Everything comes from `useCurrentFrame()`. This is what makes renders repeatable.
2. All timing in one file (`src/config/timeline.ts`): scene starts and named cues. Scenes never hard-code their length.
3. Facts only from the user's script and `FACTS.md`. No invented numbers, claims, URLs or logos. If the user gave a URL for a QR code, use exactly that one, and verify the QR from a rendered frame with a decoder (a real one; jsQR worked).
4. Anything you add that is not in the script (a tagline, a sub-line) is disclosed to the user in the hand-over.

## Workflow in short
1. Project: `npx create-video` (Remotion 4), add `@remotion/google-fonts`, `@remotion/media`, `qrcode`. Copy the bundle's `assets/core/*` and `assets/rig/*` into `src/`.
2. Voice analysis: `$SKILL/scripts/analyze-voice.py`, then the scene table.
3. Characters and the UI kit first. Render a cast test frame and fix proportions before any scene.
4. Scenes, one component each, every action tied to a spoken phrase by a cue.
5. Review loop: `scripts/stills.mjs <outDir> <scale> <frames,...>` renders many stills in one bundle; stitch with ffmpeg `xstack`; look for overlaps, clipping, small text, off-proportion characters, empty areas, safe-margin violations (7 percent in the source brief).
6. Audio, render, level, mux. Measure the raw render, trim gain, then limit. Verify the final file by numbers.
7. Hand-over: say what was checked by number, by stills, and what nobody watched or listened to.

## Windows and file locks (learned the hard way)
- A file open in the user's player is locked: writing the same name fails with "Permission denied". Write a new name (`-v2`, `-v3`) and tell the user which is current.
- Do not delete the temp audio before the mux is verified.
- Git pushes may open a browser for Git Credential Manager. The user authorises in their own browser; never type or ask for credentials.

## Parallel scene building
Once the kit and a short authoring brief exist, scenes can be built in parallel by separate agents. Give each disjoint files, require a stills check per scene, plan for rate limits, and review the results yourself. Run `tsc` after merging.

## What was not verified in the build this came from
Nobody listened to the audio or watched the video in motion. All checks were numbers and stills. The QR was decoded from a rendered frame, not scanned by a phone. Mid-scene cue timing after a voice swap is about plus or minus 0.5 s.

## Related Remotion material
If the `remotion` plugin skills are installed in the session (`remotion-best-practices` and its children), read them for Remotion API details. This page and the bundle cover the character-explainer workflow, not Remotion itself.
