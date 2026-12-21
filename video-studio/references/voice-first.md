# Voice-first: when the user already has the voice

Use this when the user supplies a recorded voiceover (a studio take, an ElevenLabs export, a colleague's recording) before the picture exists, or when the voice changes after the picture is built. It works with every track. It reverses the normal order in `SKILL.md` Step 6: the recording is the master timeline, the picture is cut to it, and no paid voice is generated at all.

## What changes in the spine
- The approval gate for a paid voice does not apply to a recording the user brought. It does apply if you later offer to *replace* it with a paid or free TTS voice: ask first, and say what is sent to the service (the script text).
- `narrate.js` is not used. `align-words.py` is used only if it works for the language (see Bangla below).
- Intake still happens. Add one question: "Do you already have the voiceover?" and record the file name, length and who made it.

## Steps
1. **Probe.** `ffprobe` for length. Decode once to check there is real signal (mean level, not silence), because "I cannot hear it" is usually a player problem and the file can be proved good by numbers.
2. **Find the pauses.** `python3 "$SKILL/scripts/analyze-voice.py" voice.mp3` (add `--whisper-dir <whisper.cpp folder>` to also transcribe each piece; the program is `whisper-cli` in current builds, `main` in old ones; or `--no-transcribe` for pauses only). It runs `silencedetect` (default -35 dB, at least 0.18 s), cuts the file in the middle of every pause, prints the candidate scene starts and writes `voice.pieces.json`.
3. **Match pieces to the script.** The script is in `script.md`. Each scene starts at the **mid-pause between the last sentence of one scene and the first of the next**, slightly before its first word, so the picture leads the voice by a breath.
4. **Unbroken sentences.** If two scenes share one sentence, re-run `silencedetect` on that range with `noise=-28dB:d=0.07` and cut on the comma.
5. **Write the starts down.** Track 1 (HTML): `node "$SKILL/scripts/import-voice.js" voice.mp3 --starts=0,5.17,15.27,... --script=narration/scenes.json --lang=en` cuts the recording into `narration/final/<lang>/sNN.wav` and writes `narration/cues/<lang>/sNN.json`, so `capture.js`, `pace-check.js`, `mix-join.sh`, `qc.sh` and `cues-to-srt.js` work unchanged. Caption sentence times are character-weighted estimates (marked `est`); for word-level times run `align-words.py` on the slices. Track 2: the starts go into `SCENE_DEFS` in `timeline.ts` and the total into `VOICE_SECONDS`. Either way, build or re-time the picture to them.
6. **Spot-check.** A still at "scene start + 2 s" must show the idea of the sentence spoken there.

## Language notes (learned on a Bangla voiceover; not checked for other languages)
- whisper.cpp small model: direct Bangla (`-l bn`) returns garbage. `-l bn -tr` (translate to English) per piece gives text good enough to match sentences.
- Whisper's own segment timestamps drift by seconds over a long file. Take times from the pauses and use whisper only for *what* was said.
- Run whisper while nothing else is rendering. A 200 s file took over 10 minutes with a busy CPU.
- Ask before downloading a model (the small model is about 470 MB). Record the yes.

## Changing the voice later without redoing the picture
The picture should not be hard-wired to seconds. Store every cue as an offset from its scene start, and store the scene starts in one file.
1. Run steps 1 to 4 on the new voice. Write the new scene starts and total length.
2. For each scene compute `scale = newSceneLength / oldSceneLength` and apply it to scene-relative cue offsets and sound-effect offsets. (Track 2 does this in code: `sceneScale(id)`; Track 1: multiply the cue times when rebuilding the cue sheet.)
3. Re-time only the cues that land visibly off. Expect about plus or minus 0.5 s on mid-scene cues, because only scene boundaries were aligned, not every sentence. A sentence-level alignment fixes this if the user needs it.
4. Regenerate the music bed for the new length, re-render, re-level, mux.
5. Audio-only changes need no frame re-render: render the audio alone and mux with `ffmpeg -c:v copy`.
6. Keep the previous voice file (gitignored) so the user can compare.

## One voice or two
A recorded voice is usually one speaker. If the original plan was a narrator plus a role voice (see `narration-and-audio.md`) and the new recording has only one, ask once: "Keep the whole video on this one voice?" and log the answer. Do not silently drop the second voice.

## Voice swaps and emotion
When a user says the opening sounds wrong ("hopeless", "too slow"), that is the performance of the recording, not the picture. Say so, offer: re-record, a different voice, or trimming the lead-in. Never claim a fix you cannot hear. Remove only what you added yourself (an opening whoosh, an early music swell).
