# Architecture

```
src/
  index.ts, Root.tsx          registers MainVideo (TOTAL_FRAMES) and a CastTest composition
  MainVideo.tsx           <Sequence> per scene from SCENES[], plus <AudioTrack/>
  theme.ts                    palette, W/H/FPS, safe margins, fonts (Google Fonts via @remotion/google-fonts)
  config/timeline.ts          SCENE_DEFS (id, title, start s), SCENES (startF/endF/durF), CUES, cf(), sceneScale()
  config/sfx.ts               SFX events, placed relative to scene starts
  audio/AudioTrack.tsx        voice + music level curve + SFX
  lib/anim.ts                 ease, easeInOut, easeBack, prog, pop, mix, typed, noise, stagger…
  characters/                 Character.tsx (rig), cast.ts (specs)
  ui/                         kit (cards, chips, OnScreenText, StageBox, Camera), devices, icons, QR/end card
  env/                        environments (rooms, exteriors) shared by several scenes
  scenes/SceneNN.tsx          one per scene; dept/ for a multi-panel block shared by scenes 3–6
tools/                        stills.mjs, gen-audio.mjs, gen-voice.py (copied from this bundle's scripts/)
```

## Timeline contract
- A scene component renders in a `<Sequence from={startF} durationInFrames={durF}>`, so its `useCurrentFrame()` is 0 at the scene start.
- `cf('s12.reply', 3.6)` returns the **local frame** of a cue: the absolute `CUES['s12.reply']` if present, otherwise the default seconds from scene start, stretched by `sceneScale('s12')` (new scene length ÷ the length the default was tuned against).
- Design each scene so everything has happened by about 0.9 × its length and the end state is stable; the next scene cuts or dissolves in. Shared transitions (a camera dive, a slide into a panel) belong to the start/end of the scenes involved and must hand over an identical frame.

## Character rig (Character.tsx)
- Origin at the hips, shoulders at y = −190, head centre y ≈ −262 (head scaled 1.12). Arm angles are "outward positive".
- `Pose = {armL, armR, tilt, turn, yaw, lean, nod}`, `Face = {mouth, brows, look, talk, blinkSeed, eyesClosed}`. `turn` gives a 3/4 head, `yaw` squeezes the torso. Blink and breathing are automatic from frame + seed.
- Helpers: `A(upper, fore, hand)`, `gesture`, `typingPose`, `lerpPose`, `POSE` presets. Props `seated`, `cropLegs`, `scale`.
- Specs in `cast.ts`: hair style, outfit, colours, glasses, beard, accessories. Keep one spec per recurring role so the same person looks the same in every scene.

## SVG/HTML rules learned
- Include the shared `<SvgDefs/>` in every `<svg>` that uses the shadow filters.
- UI inside devices is HTML in `foreignObject`, or absolutely positioned divs in the 2560×1440 space; `Camera` does zoom/pan with `transformOrigin` at the focal point.
- Text is real text (editable props), never baked into art. Keep a 7% safe margin.
- On-screen text: word-by-word spring in, soft blur, an accent underline that sweeps; remove it again if the user says the narration already carries the point.
- A focus-pull (a panel scales up toward the frame centre, then settles into its grid cell) is the cheap way to keep text readable in multi-panel layouts.
