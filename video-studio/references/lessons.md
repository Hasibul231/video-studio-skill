# General lessons (learned from building real videos; add to this as you go)

Each item cost real time. Read before building.

## Process
- **Plan before you render.** A first motion attempt that looks like a slideshow (cards fading up on a flat background) gets redone, and a phone mockup in every scene makes the message vague. Agree the visual language (picture per idea, mute test) before building scene 1.
- **Narration first.** Estimated timings drift from real audio, so scenes get re-rendered. Generate the voice early (after the script is locked) and build to it.
- **Ask what is real.** Whether a claim like "this already happens daily" is true is the client's call, not yours. Keep a claims checklist and mark unconfirmed lines.
- **A feature that isn't built is still sayable** if the owner words it ("as part of the rollout"). Ask for the wording instead of hedging or overstating.
- **Offers belong to people.** When a human team handles pricing and pilots, a pitch video ends with confidence and a held logo, not an offer.
- **Keep an orchestration board and a resume file.** Sessions end mid-render; the resume file's first line should be the command that checks what exists.
- **Log decisions the user makes** (voice kept, label removed, secrets masked) so later passes don't undo them.

## Tooling
- ffmpeg builds can lack `drawtext` and `subtitles`. Draw captions in the HTML page instead; it also shapes complex scripts correctly.
- Parallel renders: more Chrome workers stop helping early because software rendering already uses several cores per worker. Measure on your machine before assuming.
- Metal or GPU flags for headless Chrome gave no speedup in testing.
- zsh doesn't word-split variables in loops, and `$T[v]` is a subscript in zsh; use bash scripts for batch jobs.
- Write non-ASCII files with the editor or Node, not shell heredocs; one Python version mangled non-Latin text that way.
- A `cd` inside a compound command can change the working directory for later commands; use absolute paths or `cd` back. Quote skill paths: they often contain spaces.
- Overwriting `auth/<name>.json` with a logged-out session breaks recordings; re-run the sign-in step and check the file has cookies.
- Playwright's `recordVideo` is soft (about 25 fps, low bitrate). Check footage sharpness early.
- ffmpeg's `loudnorm` shifts timestamps by about 0.1 s partway through a stream. Filters that go by timestamps afterwards cut real audio short and make the voice drift against the picture. Judge sync by decoded sample count (`mix-join.sh` and `qc.sh` do).
- Raw ffmpeg frame extraction silently drops frames without `-fps_mode passthrough`, and odd crops on yuv420 round to even sizes. Compare the frame count with ffprobe.
- `capture.js --stills` rewrites the `.cues.json` and `.sfx.json` in `--out`; point `--out` somewhere else for stills runs.

## Motion bugs that recurred
- Stray ring in the middle of every frame: an effect's `fromTo` rendered immediately. Use `immediateRender:false`.
- Banner or notification stuck on screen: its exit wasn't scheduled. Schedule every exit (the audit notes a STUCK candidate).
- Cards overlapping: transparent cards entering at the centre. Give each card its own slot and an opaque background; run the overlap audit.
- Highlight timing off by a phrase: anchor to `K.at(cues, i, 'phrase')` rather than a fixed number. It is a character-position estimate (a few tenths of a second), so for tight sync use real word timestamps.
- Group scaling from the screen corner: sizeless groups need a size or `transform-origin`.
- Reply text and language pill out of sync: derive both from the same timestamps.
- Tick on the wrong cell in a calendar scene: check the picked cell in a still at the moment the pill lands.
- A promo that opens on an empty background for the first second: start the first beat at t=0, not at the first cue.

## Windows, files and long sessions (from a 25-scene Remotion build)
- A file open in the user's player is locked: overwriting it fails with "Permission denied". Write a new name (`-v2`, `-v3`) and say which is current. Do not delete the temp audio until the mux is verified.
- Run `track.js` only from the folder that holds `project.json`. Run from a sub-folder it used to create a stray second `DECISIONS.md`; it now refuses and names the right folder.
- Audio-only change (new voice, music, loudness)? Render the audio alone and mux with `ffmpeg -c:v copy`; the frames do not need re-rendering.
- Loudness order: measure the raw mix, trim gain, then limit. A raw render peaked above 0 dBFS until a trim and `alimiter` were applied.
- A push may open a browser for Git Credential Manager and wait. The user authorises in their own browser. Kill only the stale git processes you started, then retry.
- "I cannot hear the voice" is usually the player or Studio, not the file. Prove the file by numbers (mean level, correlation with the voice track) before changing anything, and say you cannot listen.
- Bash on Windows: `/tmp` is not `C:/tmp`. Use relative or drive paths inside scripts.

## Voice supplied by the user, or swapped later
- The recording is the master timeline; cut scenes at pauses, not at whisper's own timestamps (they drift over a long file). Details: `voice-first.md`.
- Store cues as offsets from the scene start and scale them when the voice length changes. Mid-scene accuracy after a swap is about half a second; say so.
- A change of voice from two voices to one is a user decision: ask and log it, do not drop a voice silently.
- When the user says the opening sounds hopeless or flat, that is the recording's performance. Say so; remove only the effects you added yourself.

## Feedback this kind of user gives, so default to it
These came up in every pass of a corporate explainer. Start from them instead of waiting to be told:
- Transition whooshes and other effects: keep them far under the voice. They were lowered twice; start low (about 0.3 of the voice-relative gain used for UI sounds).
- Music: soft, no drums, no noise riser, ducked under the voice, fading in after the first sentence rather than with it.
- Text on screen: word-by-word reveals with a little blur and overshoot read as lively; static fade-ups read as dull.
- Remove on-screen text that repeats what the voice just said or that was not in the script (time stamps, slogans the agent added). Anything the agent adds beyond the script is disclosed.
- Hand-over: say plainly that nobody watched the video in motion or listened to it, and what was verified by number or still.

## Live-product recordings
- A locator that matches two regions clicked or highlighted the wrong one. Use exact names.
- Captions covered low targets and spotlights drifted during smooth scrolling; check stills at every click, about 0.5 s after the move (the spotlight slides for 0.35 s).
- Banners (cookie, verify email, upgrade) and plan-usage warnings clutter the first seconds. Remove them in the recorder only.
- A log panel showed old failed test answers that read as a product failure. Don't show it.
- Chapters recorded two at a time failed on 30 s waits; record heavy ones alone.
- An init script runs before `<html>` exists: a naive style append throws silently and the secret is recorded in clear. Use the bundled mask, and verify it.
- The recording's clock starts at its first frame, not at your `Date.now()`. Calibrate (the recorder flashes the screen for the cutter to find).
- Small product text is hard to read at 1920×1080 on a phone; decide on a zoom approach before recording (`live-recording.md`).

## Audio
- Check model language support before paying. Test the riskiest language on the shortest scene.
- Hash-named audio files saved credits whenever only some scenes changed.
- When the voice and picture disagree on one sentence, show the user both options and the cost, then log their choice.
- A stand-in voice (macOS `say`) is much faster than a real one: re-check caption speed and scene lengths with the real voice.
- Short sound effects have little energy; by RMS they can sit far below the voice even at a "-3 dB" setting. Decide their level by listening.

## Working with the client's data
- The client may say "show everything" for one video and want the safe default for another (a technical audience). Keep the decision per video and log it.
- Inbox, logs and settings pages contain real people. Even with permission, watch the clip before it ships.
- Don't type passwords for the user, and don't repeat credentials pasted in chat. Tell them to rotate them.
