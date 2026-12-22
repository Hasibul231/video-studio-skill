# Cutting to a music beat

Use only when the user supplies a licensed track with a clear beat. With narration, the voice still leads; use the beat for scene changes in the gaps between sentences.

```bash
python3 "$SKILL/scripts/beat-grid.py" track.mp3 --out=out/beats.json
```

It prints the tempo, the time of the first beat and `match` (the share of grid beats that fall on a real hit). Needs only Python 3 and ffmpeg. It assumes one steady tempo.

- `match` under 0.8: don't trust the grid. The tempo may change, or the track has no clear beat; cut by ear or by the voice instead.
- Half and double tempo are easy to confuse. If cuts feel twice too fast or slow, rerun with `--min-bpm` and `--max-bpm` around the right value.
- Put scene boundaries on beats (`t0 + n * period`), and save the big visual hits for at most two or three of them. A punch on every beat looks like shake.
- Keep times in seconds and round to frames only at the end. At 30 fps rounding alone can be 17 ms.
- After the render, check the cut times against the grid. Within 3 frames is fine.
