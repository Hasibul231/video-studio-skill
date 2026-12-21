# Tools, packages, and popular skills to borrow from

Read this to decide whether to stay on this skill's pipeline or borrow from another project, and what to borrow. Everything about other projects below is **as described by the project's own public page when a reviewer last read it, and was not re-verified while writing this**. Licence names are as shown there; confirm the current licence yourself before shipping anything commercial. Star counts and install numbers vary by snapshot, so they are left out. **A third-party skill is code and instructions that run with the agent's permissions. Read it before installing, and install only what the user approves.**

## What this skill's own pipeline uses
| Layer | Tool | Notes |
|---|---|---|
| Animation | GSAP (paused timeline per scene) | Free of charge under GSAP's own licence; check its current terms for your use; `setup.sh` installs it from npm |
| Frames | Playwright + real Chrome, parallel workers | Measure the best worker count on your machine (more workers stop helping early) |
| Encode and mix | ffmpeg | Needs `loudnorm`, `amix`, `acrossfade`, `xfade`; `sidechaincompress` only for a music bed |
| Icons | Lucide, simple-icons | Both are usually described as permissively licensed (ISC and CC0 for the paths); the brand marks belong to their owners. Check each yourself |
| Sound effects | Tone.js rendered offline in headless Chrome (`sfx-render.js`) | Plain synthesis, judged by numbers only |
| Voice | ElevenLabs API, or the macOS `say` stand-in (`narrate.js`) | See `narration-and-audio.md` |
| Live footage | Playwright with the helpers in `$SKILL/scripts/live/` | See `live-recording.md` |

Stay on this pipeline when the video is mostly HTML motion plus some screen recording and you want narration-led timing, parallel renders and the bundled gates. Consider another option when the team already works in React, needs a maintained studio, or the job is mostly something this pipeline lacks (3D, maths, generated footage).

## Alternatives for the same job
| Option | What it is (as described by the project) | Licence as shown | When to choose it |
|---|---|---|---|
| **HyperFrames** (HeyGen) | Renders HTML/CSS/JS with seekable animations to MP4; CLI plus agent skills; a loop of plan, write HTML, wire animations, lint, preview, render; a registry of ready-made blocks | Apache-2.0 | A maintained version of the same idea (HTML as the video) with linting and a studio. Its Node requirement was read as a recent release (about 22); check before relying on it |
| **Remotion** (this skill's Track 2: `remotion-track.md`) | React components rendered to video, strong tooling and docs | A custom licence: described as free for individuals and small teams, with a paid tier for companies above a size threshold that was not verified | The team already writes React. The licence is a business decision for the user |
| **video-shotcraft** | A skill for promo videos with Remotion: capture real pages, shot recipe cards (roughly a hundred or more, count unverified), storyboard, animate, beat-sync, sound design, frame QA. Several repos share similar names; confirm the owner | Apache-2.0 (bundled audio has its own licences) | Fast product promos |
| **claude-code-video-toolkit** (digitalsamba) | A whole workflow (script, assets, scene review, design, audio, preview, render, publish), QC checks, brand files, templates. The repository now resolves under a different name (agent-video-toolkit was seen), so the name may have changed. It reads as assuming open models on cloud GPUs, which is unverified | MIT | Borrowing process and QC ideas |
| **Manim** | Programmatic maths and diagram animation (more than one fork exists; check which one you install) | MIT | Equations, graphs, a "3Blue1Brown" look |
| **Blender** (+ an optional community MCP server) | 3D modelling and rendering | Blender: GPL (version not checked here); the MCP server was shown as GPL-3.0 | Hero product shots: `blender-3d.md` (untested here) |
| **Three.js / CSS 3D** | 3D inside the same HTML pipeline | Three.js is shown as MIT | Simple 3D (doors, rotating cards, product cube) with deterministic `__seek` |
| **Lottie / Rive** | Pre-made vector animations | Check each file | Quick micro-animations; free packs have mixed licences |
| **ffmpeg skills** (community) | Natural-language ffmpeg editing | Various | Quick cuts, trims and concatenation; weaker for motion graphics |
| **Google AI Studio + Google Flow** (Veo) | Key frames from Gemini image models in AI Studio; Flow animates a start (and end) frame or reference images into short clips | Google's terms and plan limits; check current ones | Hyper-realistic or cinematic shots. This skill's Track 3: `generative-frames.md`. Not for product screens: they invent UI |
| Other AI video generators | Text or image to video | Vendor terms | Mood shots and b-roll. Not for product screens: they invent UI |

## Ideas worth borrowing from popular skills
Each one saves a class of mistake; the ones marked "bundled" are already in this skill.
- **A lint step before render** (HyperFrames). Errors fail fast instead of costing a render. Bundled as `lint-scene.sh`.
- **A read-first entry skill that points to references.** Keeps the always-loaded text short; detail loads only when needed. This skill's layout.
- **Block registry or shot recipe cards** (HyperFrames, video-shotcraft): named, reusable units (lower-third, device frame, door scene, counter burst), each with a working demo. Reuse beats reinvention; grow `references/` with the project's own cards.
- **Style sampling** for a series: lock one look before building, so episodes match.
- **A design contract file** (the toolkit's `DESIGN.md`-style): palette per act, one accent, type scale, motion durations. Prevents drift across scenes.
- **A QC script before and after render** (the toolkit): loudness, caption reading pace, black frames, missing audio. Bundled as `qc.sh`.
- **A caption pace check:** characters per second under a readable limit, minimum display time. In `qc.sh`.
- **Beat sync and sound-design references** (video-shotcraft): cut on beats for promos.
- **SFX sourcing with a licence manifest** and a music `ATTRIBUTION.md` (video-shotcraft): so licences are settled before delivery, not after.
- **Visual verification** (Blender MCP's "look" tool): let the agent view its own result from several angles before approving.
- **Safe mode and approval gates** (Blender MCP): validate scripts before running them, confirm before expensive renders or cloud calls.
- **Dry-run before any publish step** (video-shotcraft). Bundled for spending, as `narrate.js --dry-run`.
- **A learning rule** (the toolkit): write each new method or fix into the docs so the next project doesn't relearn it. Do this in `lessons.md`.

## Review help (plugins that may be available in a session)
- A keyframe-sampling video review plugin (a "watch-video" style one) gives an independent read of a finished clip.
- A design-critique and accessibility-review plugin can check contrast, text size and reading order on stills.
- A code-review skill reviews code diffs, not video, so it is the wrong tool here.

## Where to look for more
Search skill directories and GitHub for "video", "remotion", "ffmpeg", "hyperframes", "manim" and "blender mcp". Directory sites (skills.sh, claudemarketplaces.com were named by a reviewer; not verified) change often. Check each repository's licence and last update, and read its `SKILL.md` before use.
