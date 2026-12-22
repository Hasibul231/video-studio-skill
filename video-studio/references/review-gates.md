# Review gates

Run these on every scene before showing anyone. They exist because most defects in this kind of video are invisible when you only look at the final frame. Every command runs from the project folder, with `SKILL` set as in `SKILL.md` Step 4.

## Before rendering
**Lint.** `bash "$SKILL/scripts/lint-scene.sh" motion/s04.html` prints `file:line: problem` and exits 1 on any hit.
- Catches: `Date.now`, `new Date()`, `performance.now`, `Math.random`, `setInterval`, `setTimeout`, `requestAnimationFrame`, CSS `transition` and `animation`, `<video>`, and a page that never defines `__init` or `__seek`. Why: capture renders frames in several Chrome workers by calling `__seek(t)`, so anything driven by the wall clock lands differently per worker and per re-render.
- Does not catch: a wall-clock effect hidden in a string, a library that animates by itself, or anything that merely looks bad.

## Per scene
1. **Mute stills.** `CUES=narration/cues/en/s04.json node "$SKILL/scripts/capture.js" motion/s04.html en --stills=2,5,9,14 --nocap --out=out/stillrun`. Pass `CUES` (without it the stills show estimated timing that won't match the cut), and `--out` so the `.sfx.json` and `.cues.json` of a full render aren't overwritten. Stills land in `out/frames/` with a `-mute` suffix. Look at every beat: does the picture alone say it? Is any text clipped, overlapping, or too small to read at phone size? `--nocap` works only for motion scenes; live recordings need their own pass (`live-recording.md`, "Mute test").
2. **Overlap audit.** `CUES=narration/cues/en/s04.json node "$SKILL/scripts/audit.js" motion/s04.html en` steps the scene through `__seek` at 10 fps (no screenshots, about a second per scene) and exits 1 on any problem (`--quiet`, `--fps=N`, `--strict` exist).
   - Reports: OVERLAP (something fading in over something still fading out), STACKED (two visible things overlapping by more than 60% with neither containing the other), SAFEZONE (content in the one-line caption zone y 944 to 1024 for at least 0.4 s while a caption shows), EXCLUSIVE (pairs you registered in `window.__exclusive = [['#a','#b']]` visible together), and a NOTE for STUCK (visible at the last frame, revealed during the scene, something else left after it: a banner whose exit was never scheduled; a heading that stays is normal). STUCK is informational unless `--strict`.
   - It judges things that carry content (text, an image, an svg icon, a card holding them) as whole components, never their parts. Decorative art is ignored: give it class `blob`, `aria-hidden="true"` or a `data-decor` attribute. Opt a bare shape that matters (a chart bar) in with `data-content`. Escape hatches in the scene page: `window.__endCard = true` (held end card), `window.__persistent = ['#logo']`, `window.__allow = [['#a','#b']]` (an intended crossfade).
   - Does not catch: a one-frame overlap (10 fps), static things nested in one painted wrapper, filters and blend modes, iframes, or whether the design is any good. A caption two lines tall reaches y 895, above the audited zone. It was tested on small hand-made scenes and one set of real ones; expect an occasional false positive or miss on a large scene, and treat a hit as "look", not as a verdict.
3. **Contact sheet.** `bash "$SKILL/scripts/contact-sheet.sh" out/motion/s04-en.mp4 out/frames/s04.png 2 [columns]` shows pacing, dead stretches and clutter in one image. It shows nothing about sound or motion between thumbnails.
4. **Real cues and voice.** Render with `CUES=` and confirm the video length equals the voice length plus the tail within a frame (`ffprobe`).

## Per video, after joining
5. **QC.** `bash "$SKILL/scripts/qc.sh" out/final/final-en.mp4 narration/cues/en/s*.json` prints PASS, WARN or FAIL and exits 1 on any FAIL.
   - Catches: wrong size or fps, no audio track, audio and picture lengths that disagree (container and decoded), length that doesn't match the cue sheets (a scene rendered with draft timing), loudness far from -16 LUFS, true peak near or above 0, black frames inside the video (a scene that didn't render), silence gaps over 2 s (WARN) or 5 s (FAIL, a missing voice file), caption speed over 17 characters a second (WARN) or 22 (FAIL), captions shown under 1 s.
   - Does not catch: what the picture shows, whether the voice sounds good, whether effects are balanced, wrong words, claims. On a say stand-in render the caption-speed warnings are overstated.
6. **Sound check by numbers.** `mix-join.sh` and `qc.sh` give integrated loudness, true peak and the sync check. You cannot hear it, so say so. Effects were judged by numbers only; if a human can listen, ask about balance.
7. **Secrets scan on frames (live footage).** `scan-frames.js` proves a masked field is never sharp in any frame of the raw recording and the final mp4 (`live-recording.md`, "Secrets"). It checks only the boxes you give it, at fixed positions. Also scan for text no mask covers (a toast, a page title) by looking at stills.
8. **Independent look (optional).** A design-critique or video-review plugin can read keyframes of the finished clip. It is a second opinion, not a replacement for the gates above. Don't upload clips to any external service without the user's permission.

Also check by hand:
- Total length against the ceiling; scene time ranges recomputed from the real voice lengths, not the plan.
- The claims checklist: every factual claim has a source or a user confirmation.
- The "must never appear" list from the brief (prices, offers, real names, logos).
- Labels: illustrative content is labelled unless the user removed the label.
- Bilingual: each language rendered separately; captions in that language; no leftover text from the other.

## Gates for the other tracks
- **Track 2 (Remotion):** `npx tsc --noEmit` clean (the project uses `noUnusedLocals`); `stills.mjs` of every scene plus the scene boundaries; look for overlaps, clipping, small text, off-proportion characters, empty areas and the safe margin; decode the QR from a rendered frame; then `qc.sh` with the project size set. `lint-scene.sh` and `audit.js` are for HTML scenes only.
- **Track 3 (generated frames):** mute stills at the first, middle and last frame of each clip; no visible text, logos or real-person likeness; hands and faces checked by the user watching at half speed (the agent cannot judge it from stills); the AI-generated label present if the brief says so; each outside upload, download and credit spend logged and approved. Details: `generative-frames.md`.
- **Voice-first projects:** the frame at each scene start plus 2 s shows the idea of the sentence spoken there; scene starts match the pauses in the recording; total length equals the recording length within a frame.

## Defaults from user feedback (check before showing anyone)
Effects far under the voice (transition sounds especially); music soft, drum-free and faded in after the first sentence; on-screen text revealed word by word, not just faded; no on-screen text that the script did not contain, and no repeat of what the voice says in the same breath; anything the agent added beyond the script disclosed in the hand-off.

## Tell the truth in the hand-off
Every time you send a clip, say what was checked (which gates, by stills or by numbers) and what was not (not watched in real time; stand-in voice; native-speaker review pending; unverified claims). A still shows layout, not pacing. "Looks fine" is not a result; "lint and audit clear, mute stills at 12 beats clear, qc.sh PASS with -16 LUFS, voice is a stand-in, not watched in real time" is.

## Fixing
Fix the scene source, re-run lint and audit, re-render only that scene, re-mix and re-join. Keep a backup of the previous scene file before a big edit (`s05.pre-fix.html`) so a bad change is one `cp` away.

## Fresh-eyes review before delivery
The builder expects to see what they meant to make. Where the agent can start a subagent, give a new one (with no build history) the final video, a contact sheet, `BRIEF.md`, `STORY.md`, `FACTS.md` and the script. Ask it to report, with a timestamp or frame for each finding:
- anything on screen or spoken that is not in `FACTS.md`, and any unmasked private data;
- story beats or features in the brief that are missing;
- unreadable or covered text, dead stretches, jumps between scenes;
- places where picture and narration do not match.

It reads stills and numbers, so it still cannot judge sound or motion by feel. Fix or answer every finding, and keep "nobody watched this" items in the hand-over.
