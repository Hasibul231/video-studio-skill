# video-studio: an AI agent skill for making professional videos (pitch, explainer, promo, YouTube, Shorts, Reels, TikTok)

[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)

**video-studio** is a skill for [Claude Code](https://claude.com/claude-code) that guides a coding agent through making a polished short video end to end: a pitch, a product walkthrough, an animated explainer, a promo, or a vertical video for YouTube Shorts, Instagram Reels, TikTok, Facebook or LinkedIn. You describe the video; the agent asks what it needs first, then writes the story and script, builds animated scenes in code, records your real product if you want it shown, generates a human-sounding voice, adds sound effects and mixes the result, with checks at every step.

It is built around one idea that keeps long agent sessions from drifting: **the project's decisions live in files, not in chat**, so a cleared or compacted session picks up exactly where it stopped.

## What it does

- **Asks first, then tunes everything to the answers.** Topic, platform (YouTube, Shorts, Reels, TikTok, Facebook, LinkedIn, X, website, meeting), type (promo, story, explainer, pitch, walkthrough) and **mobile or desktop view**. It saves them to `project.json`, `BRIEF.md`, `DECISIONS.md`, `TODO.md`, `STORY.md`, `FACTS.md` and `RESUME.md`, and sets frame size, length, pace, voices and checks from them.
- **Story and script before pixels.** A hook, stakes and turn for feed and YouTube videos; every factual claim listed in `FACTS.md` and confirmed before it is spoken.
- **Voice only after approval.** It suggests voices by video type (one male-leaning and one female-leaning voice is the default), connects to ElevenLabs by API key or plugin, and refuses to generate paid audio until you have approved the script and the picture (`approve.js` stores a hash, so a later edit blocks generation until you confirm again).
- **Motion and infographics from code.** Kinetic type, camera moves, counters, bar and ring charts, flows and before/after scenes on a deterministic HTML and GSAP timeline, rendered frame by frame in real Chrome. Every frame is a function of time, so renders repeat exactly.
- **Professional fonts.** `fonts.js` suggests a pairing for the video type and language and installs it as local files from Google Fonts, Fontsource or your own licensed file; `fonts.js verify` fails a scene that falls back to a default font. Bangla, Arabic and Devanagari have their own pairings.
- **Live product recording, safely.** Highlights, click rings and captions drawn into the page, secret fields blurred from the first frame, a read-only click guard, and a frame scan that proves the mask held.
- **Sound and mix.** Synthesised sound-effect cues placed on the frame of each visual event, a mix levelled to -16 LUFS with ducking and crossfades, optional licensed music.
- **Checks that measure.** Speaking-pace and pause check, overlap audit, motion-density check, loudness and true peak, caption speed, black-frame and silence detection, a mute test, caption files (`.srt`) and a thumbnail frame.

## What you can make

| Video | Typical shape |
|---|---|
| Product promo or launch | 15 to 60 s, hook in 3 s, vertical or landscape |
| YouTube video or Short | story spine, retention beats, thumbnail frame |
| Instagram Reel, TikTok | 9:16, captions from frame one, big type |
| Explainer or pitch | calm pace, one idea per beat, for decision makers |
| Product walkthrough | real recording with highlights and captions, secrets masked |

## Install

As a Claude Code plugin:

```bash
claude plugin marketplace add Hasibul231/video-studio-skill
claude plugin install video-studio@hasibul-skills
```

Or copy the skill by hand:

```bash
git clone https://github.com/Hasibul231/video-studio-skill.git
mkdir -p ~/.claude/skills
cp -R video-studio-skill/video-studio ~/.claude/skills/video-studio
```

Or unzip the packaged `video-studio.skill` into `~/.claude/skills`. Restart Claude Code (or start a new session) so it picks up the skill.

## Use it

Just ask Claude Code, in plain words:

> Make a 45 second vertical TikTok promo for my parcel-locker app. Two voices, captions on.

> I need a 4 minute pitch video for our leadership team that shows how our assistant answers staff questions.

> Make a YouTube walkthrough of our dashboard (desktop view), and mask the API key field.

The agent starts by asking what it needs, then works through the steps and stops for your yes at the points that cost money or are hard to undo. **[USAGE.md](USAGE.md)** is a plain guide for the person making the video: the questions it asks, the project files it keeps, where you say yes, and how to resume.

## Three tracks (versions), chosen per video

One shared spine (ask-and-save context, story then script, approval gates, voice, mix, checks, honest hand-over) and three ways to make the picture. The original track is unchanged and is the default.

| Track | Use it for | Where |
|---|---|---|
| **1. HTML motion** (original) | Kinetic type, infographics, UI mock-ups, masked live-product recordings, promos, shorts, pitches, walkthroughs | `video-studio/SKILL.md` Steps 3 to 8 |
| **2. Remotion character explainer** | A long (2 to 4 min) 2D vector explainer with a fixed SVG cast, many scenes, a supplied voiceover | `references/remotion-track.md`, working source in `video-studio/tracks/remotion-character-explainer/` |
| **3. Generated frames** (Google AI Studio + Google Flow) | Hyper-realistic or cinematic shots: key frames from AI Studio, clips from Flow, conformed with ffmpeg | `references/generative-frames.md` |

Also added: `references/voice-first.md` (the user already has a voiceover, or swaps it later: cut scenes at its pauses, scale cues instead of rebuilding the picture), `references/reference-clips.md` (reading example clips as a look brief), Windows and long-session lessons, defaults taken from user feedback, and a wrong-folder guard in `track.js`.

Status of the additions: Track 2 and voice-first come from one real 25-scene Bangla explainer (checked by numbers and stills, never listened to or watched in motion). Track 3 was written from Google's public help pages as summarised by third-party sites and **has not been run**: check Google's current Flow and API terms and limits before relying on any number there. Choosing between tracks: `references/tracks.md`.

## Who it is for

People who ask a coding agent to make a short video (about 15 seconds to a few minutes) and want it repeatable and checkable: founders, product and marketing people, and developers comfortable running a few terminal commands. It is not a video editor, and it does not edit existing footage.

## The three core ideas

1. **Narration leads, picture follows.** Viewers trust a voice and a picture that agree, so the words are locked first and every timing comes from the real voice.
2. **A picture for every idea.** Many people watch muted or in a second language. Each idea gets a noun, a verb and a motion that shows it, and passes a mute test.
3. **Every frame is a function of time.** Scenes are driven by a paused timeline, never timers, CSS transitions or video playback, so renders repeat exactly, run in parallel, and one scene can be fixed and re-rendered alone.

The reasons behind each rule are in `video-studio/references/`.

## What is in the box

```
video-studio/
  SKILL.md                workflow the agent follows (Steps 0 to 9, hard rules, release bar)
  scripts/
    intake.js track.js    ask-and-save project context, task list, decisions, ready check
    approve.js            script and picture approval gate for paid voice
    setup.sh preflight.sh project setup and machine check
    narrate.js            script -> voice file + cue sheet per scene (ElevenLabs, or macOS say for drafts)
    capture.js            render a motion scene to mp4 or review stills
    fonts.js              suggest, install (Google Fonts, Fontsource, own file) and verify fonts
    lint-scene.sh audit.js pace-check.js motion-density.js   pre-render and timing checks
    sfx-render.js mix-join.sh add-music.sh   sound effects, mix, join, loudness, music bed
    qc.sh cues-to-srt.js thumbnail.sh contact-sheet.sh      final checks and share files
    analyze-voice.py import-voice.js   voice-first: find the pauses in a supplied voiceover, cut it into per-scene voice files and cue sheets
    ingest-clip.sh        conform any clip (generated, stock, a Remotion export) into a silent scene clip at the project size and fps
    live/                 live-product recording: record, overlay, mask, guard, drive, cut-scene, scan-frames
  references/             video types, story and motion, typography, visual language, energy kit, live recording, narration and audio, pacing, review gates, lessons,
                          tracks, remotion-track, generative-frames (Google AI Studio + Flow), voice-first, reference-clips
  tracks/remotion-character-explainer/   Track 2 bundle: workflow, SVG character rig, timeline and audio code, voice-analysis scripts
  assets/starter/         scene and feed-scene templates, the small scene kit, the energy kit
```

## Requirements

- The original tracks were tested on macOS. Track 2 and the voice-first workflow were used on Windows 11 (Node, ffmpeg, Python 3). Linux is untested.
- Node.js (tested with v25) and npm; `python3` (used by `contact-sheet.sh` and `mix-join.sh`).
- ffmpeg and ffprobe with the filters `loudnorm`, `amix`, `acrossfade`, `xfade` (tested with Homebrew ffmpeg 9.0.1). `preflight.sh` checks.
- Google Chrome installed (Playwright drives it with channel `chrome`). Fallback `npx playwright install chromium` with `CHROME_CHANNEL=` is described in the skill but untested.
- Optional, per track: Track 2 needs Remotion 4 in the user's own project (its licence has a company-size condition, see THIRD_PARTY.md). `analyze-voice.py` transcription needs a whisper.cpp build (`whisper-cli`) and a model; pauses alone need only ffmpeg. `gen-voice.py` needs `pip install edge-tts numpy` and sends text to an online service, only after the user says yes. Track 3 needs the user's own Google sign-in and plan.
- Optional: an ElevenLabs API key for a real voice, kept in a git-ignored `.env`, never pasted in chat. Without it, macOS `say` is a draft stand-in for timing and layout only, not a release voice.
- `setup.sh` installs `playwright`, `gsap` and `tone` from npm into your project (see THIRD_PARTY.md for their licences, including GSAP's own terms).

## Quick start (what the agent runs, so you can see each part)

Every command below was run on one machine (macOS) in a throwaway project. In practice you ask Claude Code for the video and the skill drives these steps.

```bash
SKILL="$HOME/.claude/skills/video-studio"
mkdir my-video && cd my-video

# 1. Ask-and-save: topic, platform, type and view tune size, pace and checks
node "$SKILL/scripts/intake.js" init --topic="Parcel lockers" --audience="Shoppers" \
  --platform=youtube --type=explainer --view=desktop --connection=none
bash "$SKILL/scripts/setup.sh"        # npm installs playwright, gsap, tone; copies the kit and templates
bash "$SKILL/scripts/preflight.sh"    # shows what is present or missing on your machine
node "$SKILL/scripts/track.js" status # the one-screen summary a resumed session reads first

# 2. Two scenes of narration (a macOS voice stands in for drafts, no key and no cost)
cat > narration/scenes.json <<'EOF'
[
  {"en": "A question arrives. It is answered in seconds."},
  {"en": "Every answer comes from approved sources. Nothing is guessed."}
]
EOF
node "$SKILL/scripts/narrate.js" en
cp motion/scene-template.html motion/s01.html
cp motion/scene-template.html motion/s02.html

# 3. Check, render, review
bash "$SKILL/scripts/lint-scene.sh" motion/s01.html
for s in s01 s02; do CUES=narration/cues/en/$s.json node "$SKILL/scripts/capture.js" motion/$s.html en; done
CUES=narration/cues/en/s01.json node "$SKILL/scripts/audit.js" motion/s01.html en

# 4. Sound effects, mix, join, quality check
node "$SKILL/scripts/sfx-render.js" out/motion
LANG_CODE=en SCENES="s01 s02" bash "$SKILL/scripts/mix-join.sh"
bash "$SKILL/scripts/qc.sh" out/final/final-en.mp4 narration/cues/en/s*.json
```

The starter scene is a bare template, so a few WARN lines (short captions, a still moment) are expected on this tiny run; the final check reports no FAIL.

## Honest limits

Copied from the skill's own "Verified vs untested" section:

> Tested by running them (one Mac; real Chrome, Homebrew ffmpeg and Node): `capture.js` (also at 1080x1920 with SIZE), `mix-join.sh`, `narrate.js` (say engine; the ElevenLabs engine only against a local mock server), `sfx-render.js` (judged by numbers, nobody listened), `audit.js`, `qc.sh`, `lint-scene.sh` (each against seeded good and bad input), `intake.js` (view, voices validation, overrides, upgrade of an old project), `track.js` and the tracking files (ready check, one task at a time, append-only decisions), `approve.js` (including live scenes), `pace-check.js`, `cues-to-srt.js`, `motion-density.js` (flags a seeded freeze), `thumbnail.sh`, `stitch-voices.py` (with a split real take), `selftest.sh` (38 checks, no network), the energy and infographic kit (`energy.js`: lint and audit clean and viewed as stills in a vertical frame, not watched in motion), and the live helpers on one local demo page, in desktop view and in mobile view (a 540×960 phone-layout recording cut to 1080×1920, then narrate with the stand-in voice, mix and `qc.sh`, run once end to end on the demo page).
>
> Run for real: an ElevenLabs voice through the plugin for five English promo scenes (and an earlier Bangla pitch), aligned with `align-words.py` (faster-whisper) into word-level cues.
>
> Fonts, tested by running `fonts.js`: suggest, list, choose and install from Google Fonts and from Fontsource, an unlicensed file refused, a family that does not exist, `verify` passing a good scene and failing one that uses an uninstalled font, English and Bangla stills. Not tested: `--source=file` with a real font file, `overlay.useFont` on a real site, and fonts judged on a real phone.
>
> Not tested: a full run with a paid voice since the restructure; `narrate.js`'s own ElevenLabs engine against the real API (its response format comes from documentation); two real voices stitched from two real takes; `add-music.sh` with a real track (only a generated tone); `align-words.py` and `pace-check.js` limits on non-Latin scripts beyond one Bangla run; Blender; recording a real logged-in product; the bundled-Chromium fallback; Linux and Windows; 9:16 renders beyond stills and the audit; the official skill-creator evals and description-optimisation loop (the CLI they need was not usable). Platform specs in `scripts/lib/profiles.json` come from general knowledge and are not checked against each platform's current help pages. When you report to the user, say which of these your result depends on.

Added here: everything was tested on a single machine (macOS). The macOS `say` voice is a stand-in for drafts. Nobody has listened to the synthesised sound effects. The notes about other projects in `video-studio/references/tools-and-alternatives.md` come from those projects' public pages as read once and may be out of date.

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
