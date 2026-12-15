# Pacing, pauses and flow

Contents: why this matters, speaking pace, pauses, scene starts and ends, joins, motion flow, sound flow, the checker, and the steady-workflow rules.

## Why
Viewers feel audio faults before they can name them. A voice that rushes sounds like an advert. A gap that runs too long sounds like a dropped line. A voice that starts on the first frame or stops mid-word sounds cut. A sound that stops with the picture sounds broken. Each rule below was broken once in a real video, and each one is cheap to check before the picture is built.

## Speaking pace
- Calm explainer for leaders: 1.8 to 2.2 words a second while speaking.
- Energetic promo: 2.2 to 2.7. Above 2.8 listeners hear rushing. Fix it by cutting words, never by speeding the voice.
- Measure pace after alignment: words divided by speaking time (first word to last word). A word count from the script is only an estimate.
- Keep pace steady within a scene. Change pace between scenes only, and only on purpose (a slower line before a big reveal is one such purpose).
- Never time-stretch audio (`atempo`) to fit a picture. Fit the picture to the voice.

## Pauses
- Between sentences in a promo: 0.35 to 1.0 s. Calm narration: 0.5 to 1.0 s. Under 0.3 s runs sentences together. Over 1.4 s reads as a dropped line unless it is a deliberate beat.
- A deliberate beat is written into the script (for example a `[short pause]` tag, or a sentence that is only a word) and the picture holds or changes on it.
- Never remove pauses to shorten a video. Cut words, not pauses.
- Keep the gaps steady within a scene. Several gaps of 0.6 s and then one of 1.5 s sounds like a glitch even when each value is legal.

## Scene starts and ends
- No voice in the first 0.3 s of a scene. Lead-in: 0.4 s for a promo, 0.8 s for calm narration (`LEAD`).
- Audio fades in over about 80 ms. The first picture frame is already a readable state, never a blank frame that the picture then pops into. Start a scene's first beat at t = 0 (see `lessons.md`).
- Tail after the last word: 0.5 s for a promo, 0.8 s for calm narration (`TAIL`), then a fade out of about 150 ms. Never end on a cut mid-phrase. The checker compares the last word with the total length.
- Joins: crossfade of 0.25 to 0.4 s for both picture and sound (`XF`). A scene whose last 0.4 s is still moving is joined with the fade, not with a cut.

## Motion flow
- One animation finishes before the next one starts. `audit.js` enforces this; an exit takes about 0.35 s and an entrance about 0.5 s, with the same easing family throughout.
- Something on screen keeps moving between beats (a drift, a pulse, a counter), so nothing sits frozen longer than the project's limit (`max_still_s` in project.json: 1.2 s for promos and stories, 1.5 s for explainers and pitches, 3 s for walkthroughs; `motion-density.js` measures it). The exception is one deliberate held frame before a hit.
- Sound and motion share a frame. A cue 0.1 s late reads as lag, so place cues on the frame of the visual event (see the table in `narration-and-audio.md`).

## Sound flow
- Each sound starts on the frame of its visual event and ends by its own decay. A sound longer than its scene is faded at the scene edge, so no effect is cut.
- The voice stays dominant. Effects sit under it at `SFX_DB` (default -3 dB). Judge the level by measurement and by listening; RMS alone misled us once.
- Music, when the user approves a licensed track, fades in before the first word and out after the last, and ducks under the voice.

## The checker
`node "$SKILL/scripts/pace-check.js" <cue folder or files> --style=calm|promo [--strict]`

It reads the cue sheets (`narration/cues/<lang>/sNN.json`) and reports per scene: words, speaking time, words per second, the smallest and largest sentence gap, the lead-in, the tail, and the number of interpolated words. Each scene gets OK, WARN or FAIL. A FAIL means the voice will sound rushed, cut or dropped, so fix the script or the timing before the picture is built. `--strict` makes WARN fail too. Thresholds are rules of thumb in the script's header; they are not measured against listeners.

Run it after alignment and again after any voice regeneration.

Honest limit: the checker reads timings, not sound. Two sentences can look fine in timings and still sound wrong, so listen to the scene. Word timings from the recogniser are also less reliable on very short, staccato words, and a run of them (for example "Every. Single. Time.") can come out with near-zero gaps even when the voice pauses. Treat such a sentence as suspect until someone has listened to it.

## Steady-workflow rules
These keep a project steady across sessions. Each one was broken once. Follow them without being asked.

1. **Keep the phase order.** Brief, script, voice, align, picture, sound, mix, checks, package, publish. Do not start a phase until the previous phase's gate has passed, and write the gate result in `ORCHESTRATION.md`.
2. **One set of render settings.** FPS, `LEAD`, `TAIL`, `XF`, `LUFS`, `SFX_DB` are set once in an env file and sourced by every command. Never pass different values per scene, or the scenes will not join evenly.
3. **Change one phase at a time.** A new voice means re-aligning, rebuilding the cue sheets, and re-rendering every scene that uses them. Say so before doing it. A picture change never regenerates audio.
4. **Run the pace check after every voice change.** A FAIL stops the phase. A WARN is written down and either fixed or accepted by the user.
5. **Log every spend and every decision.** Credits go in the ledger before the next request. Choices (voice kept, label removed, secrets masked) go in the decision log with the date, so later passes do not undo them.
6. **Nothing public without a yes.** Publishing, pushing, posting and uploading each need approval for that exact item, and an earlier approval does not carry over.
7. **Report the gate, not the hope.** Say which checks ran, what they found, and what nobody has watched or listened to.
8. **Resume, do not restart.** After a usage limit or a break, read `RESUME.md`, check the ledger and the file timestamps, and continue from the first unfinished gate.

## Tested status
The checker was run on five real English promo cue sheets (aligned with faster-whisper) and on a deliberately bad sheet. It flagged a real pace problem in one promo scene (3.0 words a second). It has not been run on Bangla cue sheets.

## Where the numbers come from, and their limits

- The pace, lead-in, tail and crossfade values are set by the brief (`project.json`, from `intake.js`): promo and story use the fast set, explainer and pitch the calm set, short-form (Shorts, Reels, TikTok) a still faster start. `pace-check.js` and `qc.sh` read them, so the same limits apply at every gate.
- The limits were measured on English narration. One real Bangla pitch (calm style) measured 1.76 to 2.22 words a second per scene with the same voice settings, so the calm limits held, but words are not equal across scripts: check a non-Latin script by listening, and override with `--style` or a flag rather than trusting a count.
- A pace check cannot hear. It finds numbers (fast, rushed, too-long pause, cut-in start). Whether the voice sounds human and confident is decided by a person listening.
