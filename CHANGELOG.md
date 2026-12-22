# Changelog

## 1.3.0
- Installable as a Claude Code plugin (`.claude-plugin/`), and a project page in `docs/`.
- HyperFrames support: `scripts/hf-export.js` turns a motion scene (effects, captions, sound) into a HyperFrames project; guide in `references/hyperframes.md`. Optional; `capture.js` stays the default.
- New `assets/starter/fx.js`: 13 signature effects with a gallery scene, and a step where the agent suggests effects per scene for approval.
- New notes: hooks, captions, sound design, beat sync.
- New `scripts/beat-grid.py` (tempo and beat times from a music file; tested on generated audio only).
- Review gates: fresh-eyes review before delivery. Generated frames: one-shot prompting.

## 1.2.0

Builds on pull request #1 (three tracks, voice-first workflow, Google AI Studio and Flow track). The tracks and the original HTML track are unchanged as the default; this release makes the additions work with the rest of the skill and fixes problems found in review.

### Added
- `scripts/import-voice.js`: cut a voiceover the user already has into `narration/final/<lang>/sNN.wav` and `narration/cues/<lang>/sNN.json`, so `capture.js`, `pace-check.js`, `mix-join.sh`, `qc.sh` and `cues-to-srt.js` work as if `narrate.js` had made the voice. Caption sentence times are character-weighted estimates (marked `est`).
- `scripts/ingest-clip.sh`: conform any clip (a generated shot, stock footage, a Remotion export) to a silent scene clip at the project size and frame rate, with an exact frame count and a cue sheet.
- `intake.js --track` (`html`, `remotion`, `generated`, `mixed`) and `--voice-source` (`generate`, `supplied`), stored in `project.json` and shown in `BRIEF.md`.
- `build-skill.sh`: rebuilds `video-studio.skill` the same way every time; refuses CRLF files and a failing selftest.
- `selftest.sh` grew from 38 to 54 checks: description length and YAML, line endings, the track fields, the `track.js` wrong-folder guard, pause detection, `import-voice.js`, `ingest-clip.sh` and the `gen-voice.py` upload refusal.

### Changed
- The `SKILL.md` description is 1010 characters (the limit is 1024; the PR made it 1311) and valid plain YAML. The selftest fails if it grows.
- `scripts/analyze-voice.py` is the single copy; it finds whisper.cpp's `whisper-cli` (or the old `main`), cleans its temporary files, and prints candidate scene starts. Pauses alone need only ffmpeg (`--no-transcribe`).
- Track 2: `gen-voice.py` refuses to run without `--yes-send-text` (it sends the narration text to an online service), reads the voice length and scenes from `timeline.ts`, and checks scene counts and windows. `gen-audio.mjs` takes its length and lift points from the timeline and writes mp3. `musicLevel` follows `SCENE_DEFS` and `VOICE_SECONDS`, and no longer throws for a voice of 205 s or less. The nested `SKILL.md` is now `TRACK.md`; the docs say what is and is not bundled; the client name is removed from code and example titles.
- `THIRD_PARTY.md` lists Remotion as a Track 2 dependency and adds whisper.cpp, faster-whisper, edge-tts, the QR packages and the Google tools, with licences read from npm and GitHub metadata (unknown ones marked as not checked).
- Fixed the "22 checks" versus "38 checks" mismatch in `SKILL.md`.

### Not verified in this release
whisper transcription in `analyze-voice.py`, `gen-voice.py` with the upload, every Remotion `.ts` and `.tsx` file (not compiled or rendered), and all of Track 3 (written from Google's help pages; nothing was generated). Nothing new was watched or listened to.

## Next (suggested)
1. A runnable Remotion starter project, proven with `npm install`, `tsc --noEmit` and `remotion still`.
2. `--align` for `import-voice.js` (word-level cue sheets through faster-whisper).
3. Export a Remotion scene as a clip so tracks can mix.
4. One approval step for every paid or uploading action, with a ledger.
5. CI on macOS, Linux and Windows, plus a check that the committed `.skill` equals a fresh build; attach the package to a Release instead of committing it.
6. Dated platform specs and Veo/Flow limits with a refresh checklist.
7. Run the description-optimisation evals now that the description covers three tracks.
8. Caption overlay for non-HTML tracks; a look-sheet script for reference clips; say plainly that Windows needs Git Bash or WSL for the shell scripts.

## 1.1.0
Ask-first intake, approval gate for paid voice, fonts, mobile view, new README.
