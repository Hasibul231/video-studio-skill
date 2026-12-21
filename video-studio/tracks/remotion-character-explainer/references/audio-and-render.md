# Audio, render and mux

## Music and SFX
- `scripts/gen-audio.mjs` synthesises music (pad, soft bass, optional arp; drums off for a soft bed) and SFX (type, notify, click, whoosh, paper, calendar, success, lock, logo, pulse, ping) as WAV; convert to mp3 with ffmpeg (`libmp3lame`). Everything is original, so nothing needs a licence.
- Edit `DUR` and the `section()` times in the script when the voice length changes.
- For a calm result: no drums, a gentle low-pass at the end of the chain, no noise riser, music faded in after the first scene.
- `AudioTrack.tsx`: voice at volume 1, music through `musicLevel(t)`, SFX through `SFX_GAIN` and a lower `WHOOSH_GAIN`. Transition whooshes are the first thing people find too loud, so keep them quiet.

## Render
```
npx remotion render src/index.ts <CompId> out/raw.mp4 --codec=h264 --crf=18 --concurrency=4
```
About 4–5 s per second of output on a laptop CPU at 2560×1440.

## Level, then mux (always do this)
1. Measure: `ffmpeg -i raw.mp4 -af ebur128=peak=true -f null -` (integrated LUFS and true peak).
2. Trim to about −16 LUFS with a peak at or under −1 dBFS: `-af "volume=<dB>,alimiter=limit=0.89:level=disabled"` with `-c:v copy -c:a aac -b:a 256k -ar 48000 -movflags +faststart`.
3. Audio-only changes: `npx remotion render … out/audio-only.aac --codec=aac`, then `ffmpeg -i old.mp4 -i audio-only.aac -map 0:v -map 1:a -c:v copy …`. Seconds instead of a 25-minute re-render.
4. Preview copy: `-vf scale=1280:720 -crf 24`.
5. On Windows a file open in a player cannot be overwritten (`Permission denied`). Write to a new name (`-v2`, `-v3`).

## Checks
- `blackdetect=d=0.2:pic_th=0.98` should find nothing.
- Compare windows before/after a change with `volumedetect` or by subtracting decoded audio; a transcript of one scene window confirms voice and picture line up.
- The QR must be decoded from a **rendered frame** (jsQR + pngjs in a scratch folder), not only from the data.
