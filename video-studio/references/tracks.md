# Pick a track (versions of this skill)

The skill has one shared spine and three ways to make the picture. The spine never changes; the track is chosen per video, from the user's requirement. Ask in Step 0 (one extra question) and save the answer with `intake.js init ... --track=...` (or `intake.js set --track=... --why=...`).

**Shared spine, every track:** Step 0 context questions and project files (`BRIEF.md`, `DECISIONS.md`, `TODO.md`, `FACTS.md`), story then script, the approval gates before any paid voice, narration-led timing, the mix and loudness target, `qc.sh`, and the honest hand-over. Hard rules apply to all tracks.

## The three tracks

| | **Track 1: HTML motion** (the original, default) | **Track 2: Remotion character explainer** | **Track 3: Generated frames** (Google AI Studio + Flow) |
|---|---|---|---|
| Look | Kinetic type, infographics, UI mock-ups, flat motion graphics, plus masked live-product recordings | 2D flat-vector scenes with a recurring SVG cast, devices, dashboards, environments; long (2 to 4 min) corporate explainers | Hyper-realistic or cinematic footage: people, places, product-in-the-world, mood shots, b-roll |
| Built with | HTML + GSAP, Playwright capture, ffmpeg | Remotion 4, React, TypeScript, SVG | Images from Google AI Studio (Gemini image models), clips from Google Flow (Veo), then cut and graded with ffmpeg |
| Timing | cue sheets from the voice; `__seek(t)` | `timeline.ts` scene table, `cf()` cues, `sceneScale()` | the voice sets clip lengths; clips are 4 to 8 s each, so the cut rhythm is the timing |
| Best for | Promos, shorts, pitches, walkthroughs, anything with the real product on screen | Character-driven pitch or explainer, a supplied voiceover, a fixed cast, 20+ scenes | Atmosphere, human moments, hero shots, opening and closing sequences |
| Worst for | Characters that must stay the same across many scenes | Photoreal footage; the real product UI | Product screens (AI invents UI), exact text, logos, QR codes, precise charts |
| Detail | `SKILL.md` Steps 3 to 8 | `references/remotion-track.md`, bundle in `tracks/remotion-character-explainer/` | `references/generative-frames.md` |

## Which one?
Ask these, in this order, and stop at the first yes:
1. Does the video show the real product working? **Track 1** (live recording, masked), possibly with Track 3 clips around it.
2. Is it a long, character-led explainer with a fixed cast, or did the user supply the voiceover first? **Track 2** (and read `references/voice-first.md`).
3. Does it need realistic people, places or cinematic footage? **Track 3** for those shots.
4. Otherwise **Track 1**.

## Mixing tracks
Mixing is normal, because every track delivers the same thing to the spine: a silent scene clip `out/motion/sNN-<lang>.mp4` with a cue sheet.
- Track 3 shot as the opening or closing of a Track 1 video: ingest it as a scene clip (`generative-frames.md`, "Ingest").
- Track 2 is its own Remotion project and renders the whole video, so mixing it with Track 1 means exporting a Remotion scene as a silent clip and joining it the same way. Do this only when the user needs both looks.
- Text, logos, QR codes and charts always come from Track 1 or 2, never from generated frames. Overlay them on top.

## What each track still shares with the others
- One voice workflow: script approved, picture approved, then voice (`SKILL.md` Step 6), or **voice-first** when the user brings a recording (`references/voice-first.md`).
- One definition of done: `qc.sh` numbers, mute stills at every beat, and the list of what nobody watched or listened to.
- One rule on outside services: nothing is uploaded to Google, ElevenLabs or any other service, and nothing paid is run, without the user's yes for that exact item.
