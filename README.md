# video-studio (a Claude Code skill)

A skill for Claude Code that guides an agent through making pitch videos, product walkthroughs, animated explainers and promo videos: script first, narration-led timing, deterministic HTML/GSAP motion scenes rendered frame by frame with Playwright and real Chrome, optional highlighted screen recordings of a live product, sound effects, and a loudness-checked ffmpeg mix, with review gates (mute test, overlap audit, contact sheets, QC). The bundled scripts do the mechanical work; the references hold what was learned.

## Who it is for

People who ask a coding agent to make a short video (about 15 seconds to a few minutes) and want it repeatable and checkable: founders, product and marketing people, and developers comfortable running a few shell commands. It is not a video editor and not a hosted service.

## The three core ideas

1. **Narration leads, picture follows.** Viewers trust a voice and a picture that agree; a visual that lands early or late reads as a mistake. So the words are locked first, every timing comes from them (a cue sheet per scene), and each change on screen starts when its sentence starts. Why: it removes guessing about timing and makes scenes easy to re-time when the script changes.
2. **A picture for every idea.** Many people watch muted or in a second language, so an idea without its own image is lost. Each idea gets a noun, a verb and a motion that shows it. Why: it passes the "mute test" (stills with captions off still make sense).
3. **Every frame is a function of time.** Scenes are driven by a paused timeline, never by timers, CSS transitions or video playback. Why: renders repeat exactly, can run in parallel, and one scene can be fixed and re-rendered alone. `lint-scene.sh` flags the usual offenders.

## What is in the box

```
video-studio/
  SKILL.md                      the workflow the agent follows (Steps 0 to 9, hard rules)
  scripts/
    setup.sh preflight.sh       project setup and machine check
    narrate.js                  script -> voice file + cue sheet per scene (macOS say, or ElevenLabs)
    capture.js                  render a motion scene to mp4, or review stills
    lint-scene.sh audit.js      pre-render lint, overlap audit
    contact-sheet.sh qc.sh      pacing sheet, final-video checks
    sfx-render.js mix-join.sh   synthesised sound effects, mix + join + loudness
    live/                       live-product recording helpers: record, overlay, mask, guard, drive, cut-scene, scan-frames, one example
  references/                   video types, visual language, live recording, narration and audio, review gates, tools, Blender, lessons
  assets/starter/               scene.html (scene template) and kit-min.js (the small scene kit)
```

## Requirements

- macOS is the only platform tested. Linux and Windows are untested.
- Node.js (tested with v25) and npm; `python3` (used by `contact-sheet.sh` and `mix-join.sh`).
- ffmpeg and ffprobe with the filters `loudnorm`, `amix`, `acrossfade`, `xfade` (tested with Homebrew ffmpeg 9.0.1). `preflight.sh` checks.
- Google Chrome installed (Playwright drives it with channel `chrome`). Fallback `npx playwright install chromium` with `CHROME_CHANNEL=` is described in the skill but untested.
- Optional: an ElevenLabs API key for a real voice, kept in a git-ignored `.env`, never pasted in chat. Without it, macOS `say` is a draft stand-in for timing and layout only, not a release voice.
- `setup.sh` installs `playwright`, `gsap` and `tone` from npm into your project (see THIRD_PARTY.md for their licences, including GSAP's own terms).

## Quick start

Every command below was run on one machine (macOS) in a throwaway project.

```bash
# 1. Install the skill, run from the folder that holds video-studio/ (personal skills live in ~/.claude/skills)
mkdir -p ~/.claude/skills
cp -R video-studio ~/.claude/skills/video-studio
#    or, from the packaged file:  unzip video-studio.skill -d ~/.claude/skills

# 2. In a new, empty project folder
SKILL="$HOME/.claude/skills/video-studio"
mkdir my-video && cd my-video
bash "$SKILL/scripts/setup.sh"        # npm installs playwright, gsap, tone; copies the kit and scene template
bash "$SKILL/scripts/preflight.sh"    # shows what is present or missing on your machine

# 3. Smallest possible run: two scenes from the starter template
cat > narration/scenes.json <<'EOF'
[
  {"en": "A question arrives. It is answered in seconds."},
  {"en": "Every answer comes from approved sources. Nothing is guessed."}
]
EOF
node "$SKILL/scripts/narrate.js" en            # macOS say stand-in: voice + cue sheets (no key, no cost)
cp motion/scene-template.html motion/s01.html
cp motion/scene-template.html motion/s02.html

# 4. Lint, render, review stills (mute test), audit, contact sheet
bash "$SKILL/scripts/lint-scene.sh" motion/s01.html
for s in s01 s02; do CUES=narration/cues/en/$s.json node "$SKILL/scripts/capture.js" motion/$s.html en; done
CUES=narration/cues/en/s01.json node "$SKILL/scripts/capture.js" motion/s01.html en --stills=1,3 --nocap --out=out/stillrun
CUES=narration/cues/en/s01.json node "$SKILL/scripts/audit.js" motion/s01.html en
bash "$SKILL/scripts/contact-sheet.sh" out/motion/s01-en.mp4 out/frames/s01.png 2

# 5. Sound effects, mix, join, quality check
node "$SKILL/scripts/sfx-render.js" out/motion
LANG_CODE=en SCENES="s01 s02" bash "$SKILL/scripts/mix-join.sh"
bash "$SKILL/scripts/qc.sh" out/final/final-en.mp4 narration/cues/en/s*.json
```

In practice you tell Claude Code what video you want and the skill drives these steps; the commands are here so you can see what it does and try each part. Restart Claude Code (or start a new session) after installing so it picks up the skill.

## Honest limits

Copied from the skill's own "Verified vs untested" section:

> Tested by running them (one Mac; real Chrome, Homebrew ffmpeg and Node): `capture.js`, `mix-join.sh`, `narrate.js` (say engine; the ElevenLabs engine only against a local mock server), `sfx-render.js` (judged by numbers, nobody listened), `audit.js`, `qc.sh`, `lint-scene.sh` (each against seeded good and bad input), and the live helpers (record, mask, guard, cut, scan) on one local demo page.
>
> Not tested: the real ElevenLabs API (its response format comes from documentation), Blender, recording a real logged-in product, narration audio in non-Latin scripts, the bundled-Chromium fallback, Linux and Windows. There is no music-bed support in the mix script; music is described, not built. When you report to the user, say which of these your result depends on.

Added here: everything was tested on a single machine (macOS). The macOS `say` voice is a stand-in. Nobody has listened to the sound effects. The notes about other projects in `references/tools-and-alternatives.md` come from those projects' public pages as read once and may be out of date.

## How it was tested

Two test briefs, neither one an original production video, each built once with the skill and once without it by a coding agent (single runs, observations only, not benchmarks):

| Brief | Config | Length | Tokens | Wall time | QC script result |
|---|---|---|---|---|---|
| ~22 s promo for a made-up parcel-locker product | with skill | 22.2 s | 222,180 | 808 s | 0 fail, 1 warn (2.0 s silence near end) |
| same | without skill | 23.2 s | 145,904 | 569 s | 0 fail, 0 warn |
| ~40 s walkthrough of a made-up pantry planner page (secret field masked, read-only clicks) | with skill | 40.3 s | 191,726 | 858 s | 0 fail, 1 warn (audio 0.30 s shorter than picture; a mix-join drift bug, since fixed) |
| same | without skill | 41.1 s | 89,887 | 312 s | 1 fail, 2 warn (silence gaps up to 6.7 s while the video held) |

What this shows and does not show: the with-skill runs cost more tokens and time and also produced review artefacts (mute stills, contact sheets, loudness numbers, a friction log) that the baseline runs were not asked for. The baseline agents independently re-invented several of the same ideas. The with-skill runs exposed real defects in the scripts (audio drift in the join, a setup re-run failure), which were fixed afterwards; the fixes were checked by re-running the quick start above, not by repeating these two briefs.

## Credits and licences

Ideas learned from, and tools used: HyperFrames, claude-code-video-toolkit, video-shotcraft, blender-mcp, Remotion, GSAP, Playwright, ffmpeg, Tone.js, Lucide. No code from those projects is copied into this skill. Links and licences as found: see [THIRD_PARTY.md](THIRD_PARTY.md).

Licence of this skill: MIT (see `LICENSE`). Third-party tools and packages keep their own licences (see `THIRD_PARTY.md`).
