# Reviewing the picture

```
node scripts/stills.mjs out/review 0.4 1200,1500,1800        # global frame numbers, scale 0.4
```
Bundles once, renders each frame to PNG. Global frame = `SCENES[i].startF + local`.

Contact sheet:
```
ffmpeg -i a.png -i b.png … -filter_complex "[0][1]…xstack=inputs=N:layout=0_0|1024_0|…" sheet.png
```
Look at every sheet. Typical faults: text clipped or tiny in panels, overlapping cards, characters off-proportion, hands floating, empty areas, content outside the 7% margin, a cue that lands in the wrong sentence.

Render at least 3 frames per scene (start + 2 s, middle, late) on first pass, and re-render after each fix. Run `npx tsc --noEmit` before every full render; an unused import or variable is an error in this project.

Honest limit: stills show layout, not motion or pacing, and no tool here can hear the mix.
