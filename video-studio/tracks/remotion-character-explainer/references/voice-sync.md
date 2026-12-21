# Syncing scenes to a voiceover

Tools needed: ffmpeg/ffprobe, whisper.cpp (`main` / `main.exe`) with a `ggml-small.bin` model (about 470 MB; ask before downloading), Python 3.

## Steps
1. `python "$SKILL/scripts/analyze-voice.py" voice.mp3 --whisper-dir path/to/whisper.cpp` (the folder with the `whisper-cli` binary and the model; older builds call it `main`)
   - `silencedetect` (default −35 dB, ≥0.18 s) gives the pauses.
   - The file is cut in the middle of every pause; each piece is transcribed alone.
   - Output: `start-end  text` per piece, plus `*.pieces.json`.
2. Match pieces to the script lines. Choose each scene cut at the **mid-pause between the last sentence of one scene and the first of the next**. A scene starts a little before its first word, so the cut is slightly early and anticipation reads as natural.
3. Where two scenes share one unbroken sentence, re-run `silencedetect` on that range with `noise=-28dB:d=0.07` and cut on the comma.
4. Write the starts into `SCENE_DEFS`; set `VOICE_SECONDS` (ffprobe duration) and `TOTAL_FRAMES = ceil(VOICE_SECONDS × fps)`.
5. Spot-check with stills: the frame at "scene start + 2 s" should show the idea of the sentence being spoken there.

## Pitfalls
- Direct Bangla transcription (`-l bn`) returns garbage with the small model. Use `-l bn -tr` (translate to English) per piece, or `-l en`; the English output is enough to anchor sentences.
- Whisper's own segment timestamps over a long file drift by seconds. Use the pause positions for times and whisper only for **what** was said.
- Run whisper while nothing else is rendering; with the CPU busy a 200 s file takes 10+ minutes.
- Words in quotation marks and narration can be spoken in one voice; if a script has quotes, mark them (“ ”) so a two-voice TTS pass (`gen-voice.py`) can split narrator and quoted lines.
