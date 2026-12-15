# Blender for 3D promo shots (optional)

**Status: untested.** Blender was not available when this skill was written and checked, so nothing here has been run end to end. It is a plan built from Blender's command-line behaviour and one community integration. Verify each step on the first shot and update this file.

## When 3D is worth it
- Hero shots in a promo: product on a plinth, device turntable, logo reveal with depth, abstract "network" or "data" backdrops, a camera fly-through.
- Not worth it for explainers, walkthroughs or anything dominated by UI. HTML and CSS 3D (doors, rotating cards, perspective planes) and Three.js already cover most needs inside the deterministic HTML pipeline.

Order of preference: CSS 3D, then Three.js with `__seek`, then Blender.

## Workflow
1. **Storyboard the 3D shot** in the script: duration (3 to 6 s), camera move, what it must show, what follows it.
2. **Grey-box first.** Block out scale, layout and camera with simple shapes and a fast render. A text prompt alone leaves a model guessing; a scene fixes scale and camera.
3. **Get a style frame approved** (one still) and key frames before the long render.
4. **Render headless** to a PNG frame sequence at the project's resolution and frame rate (1920×1080, 30 fps) so it drops into the same ffmpeg mix:
   ```bash
   blender -b shot.blend -E <engine> -s 1 -e 150 -o //frames/f_#### -F PNG -a
   ```
   (`-b` background, `-E` render engine, `-s/-e` frame range, `-o` output pattern, `-F` format, `-a` render the animation.) Engine names change between Blender versions; run `blender --version` and `blender -E help` and use what the installed version lists. For a Python scene script: `blender -b -P build_scene.py -- --arg value`.
5. **Transparency for compositing:** enable film transparency and render RGBA PNGs, then overlay the sequence on an HTML scene's background with ffmpeg `overlay` or by loading frames as images in the HTML scene.
6. **Encode** the frames: `ffmpeg -framerate 30 -i frames/f_%04d.png -c:v libx264 -pix_fmt yuv420p -crf 17 out.mp4`. Match fps, resolution and colour with the motion scenes; check a joined sample for a colour shift.
7. **Join** with a normal crossfade or a shared motion (light bloom, dive) like any other scene.

## Cost and speed
3D renders are slow. Budget frames × seconds per frame before promising a shot (150 frames at 20 s each is 50 minutes). Use a fast engine for blocking and the final settings only once. On Apple Silicon the GPU backend can speed up the final; confirm in the installed version.

## Blender MCP (community)
There is a third-party MCP server and Blender add-on (published by a community author as "blender-mcp"; the project may since have been renamed) that lets an agent create and edit scenes, run Python inside Blender, import assets and look at the scene from several angles. As described by the project, not verified here: a community project, not by the Blender Foundation; GPL-3.0; includes a tool for running Blender code and a visual-check tool; offers a safe mode that validates scripts before running them. Package names differ across sources, so read the current README before installing.

Safety: running agent-written Python inside Blender is arbitrary code execution on the user's machine. Install only with the user's OK, turn on the safe mode, review scripts before running, and keep API keys for asset or generation services out of chat (use the add-on's credential setting).

A vendor blog describes a flow where the agent builds a grey-box scene in Blender and a hosted video model turns the render into a photoreal clip. That is the vendor's own promotional claim and wasn't verified. Treat it as an idea, and never upload client material to a hosted model without permission.

## Licences
Blender is distributed under the GPL (which version was not checked here). The user's own renders and scenes are generally theirs, but read Blender's current licence page before shipping a commercial video, and read the licence of every asset (HDRIs, models, textures) pulled into the scene. Keep a manifest of asset sources next to the video.

## Checks before accepting a 3D shot
Camera never clips through geometry; text on 3D surfaces is readable at phone size; motion blur and depth of field are consistent; frame count equals duration × fps; the first and last frames match the neighbouring scenes' hand-off.
