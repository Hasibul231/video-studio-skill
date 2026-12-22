# HyperFrames (HeyGen's open-source HTML video framework)

[HyperFrames](https://github.com/heygen-com/hyperframes) (Apache-2.0) turns HTML and a paused, seekable timeline into MP4. Its model is close to this skill's, so it is an option for the same HTML motion track, not a new track. The default renderer stays `capture.js`.

## When to offer it
- The user asks for HyperFrames, or wants to keep working in its editor (`preview`) or render in its cloud.
- A scene would benefit from a ready-made block from its catalog (wipes, charts, captions).
- Otherwise stay with `capture.js`: it has no such Node requirement of its own, and the gates (`lint-scene.sh`, `audit.js`, `qc.sh`, `mix-join.sh`) are written around it.

## Needs
Node.js **22.19 or later** and FFmpeg. Install it in the video project, pinned: `npm i -D hyperframes@0.10.63` (the version tested here; check newer ones before moving). The CLI has telemetry; turn it off unless the user wants it:

```bash
export HYPERFRAMES_NO_TELEMETRY=1 DO_NOT_TRACK=1
```

## Turn a scene into a HyperFrames project
Build and check the scene as usual, effects from `fx.js` included, then export it. The scene file is not changed.

```bash
node "$SKILL/scripts/sfx-render.js" out/motion
node "$SKILL/scripts/hf-export.js" motion/s01.html en --cues=narration/cues/en/s01.json --audio=narration/final/en/s01.wav
cd out/hf/s01 && npx --no-install hyperframes lint && npx --no-install hyperframes render -o s01.mp4
```

- `out/sfx/<scene>-<lang>.wav` is attached automatically; add voice or music with `--audio=`. They play at the level of the file: there is no loudness normalising, so for a finished multi-scene video still use `mix-join.sh`, or `ingest-clip.sh` the picture and mix as usual.
- Size comes from `--size`, `SIZE` or `project.json`. Without a cue sheet use `--seconds=N`.
- Only the scene's folder is copied (not its `.html` files), so keep assets inside `motion/`.
- Run the export from the project folder. It overwrites `index.html` in the output folder, so edits made in HyperFrames are lost on re-export: after editing there, that project is the source.

## Catalog blocks
`npx --no-install hyperframes add <name>` (for example `directional-wipe`) downloads a block into the project and prints a snippet to paste. Read what it added and check its licence or credits before publishing. The catalog is online: <https://hyperframes.heygen.com/catalog>.

## Writing a native composition
Only if the user wants to work in HyperFrames from the start: `npx hyperframes init`, or their own agent skills (`npx skills add heygen-com/hyperframes`, installed only if the user says yes). The essentials: the root element has `data-composition-id`, `data-width`, `data-height`, `data-duration`; one paused GSAP timeline is registered in `window.__timelines[<id>]`; no clocks or random values; media is played by the framework, never by script.

## Money and accounts
The framework and local rendering are free. HyperFrames Studio's paid plans, cloud rendering and HeyGen's generation models spend money or credits and upload content: ask before any of them.

## Tested and not
Tested with 0.10.63 on macOS: the effects gallery and both starter scenes export, lint clean and render at 1080x1920, matching `capture.js` closely (SSIM 0.995 to 0.998), with captions (Latin and Bangla), effects sound and an added audio file. Not tested: other sizes, scenes with video or `energy.js` canvas drawing beyond the starters, cloud or Lambda rendering, the Studio editor, Windows and Linux.
