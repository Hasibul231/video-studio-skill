# Story, motion and graphics for YouTube and social feeds

Contents: the story spine, the first ten seconds, retention beats, motion language, graphics and infographics, the ready-to-share checklist, and what is not promised.

## Why this file exists
A video that is accurate but flat loses people before the point. Viewers on YouTube and social feeds decide in seconds, often with the sound off, and they stay only while something keeps changing and a reason to keep watching keeps arriving. The techniques below are craft rules, not guarantees: a good edit improves the odds, and the audience decides the outcome.

## The story spine
Use one spine for every feed video. Write it into `script.md` before any scene is built.
1. **Hook (0 to 10 s):** the viewer's problem, or a surprising truth, in one sentence with a picture that carries it alone.
2. **Stakes (10 to 25 s):** what the problem costs in plain terms. Use the audience's words, not statistics you cannot source.
3. **Turn (25 to 40 s):** the idea, product or change that makes the difference, shown as a picture of a single action.
4. **Proof (the middle):** three to five beats, each with its own picture, ordered by what the viewer wants to know. Each beat answers one question.
5. **Payoff (last third):** the result as a picture, then the one thing the viewer should do or remember.
6. **Close (last 5 s):** the name, the link or the next step, held still for a moment. No pricing or offers unless the owner has approved the wording.

Rules that keep the spine honest: no claim without a source the owner can point to; a claim that cannot be checked is removed or marked as an intention.

## The first ten seconds
- The first frame is already a readable picture, never a blank or a logo fade. Start the first beat at t = 0.
- A question or a stated problem in the first sentence, spoken before any title card.
- A visual change inside the first two seconds, and a sound cue on it (a `whip`, `hit` or `pop` on the frame it lands).
- Captions on from the first frame, because most viewers start muted.

## Retention beats (keep the attention moving)
- **A change every 2 to 3 seconds.** Something moves, grows, switches or counts. A still image that holds longer than the project's limit (`max_still_s`: 1.2 s promo and story, 1.5 s explainer and pitch, 3 s walkthrough) needs a drift, a pulse or a caption change.
- **A pattern interrupt every 20 to 30 seconds.** A new layout, a camera push, a colour shift, a voice change, or a short sound accent. Use it at a story beat, never at random.
- **Voice changes at story beats only.** A second voice marks a change of role or of place (for example "here is the problem" to "here is the answer"). It does not change every sentence.
- **Open loops.** Say what the viewer will learn, then deliver it in the middle or at the end. Do not open more than two loops at once.
- **Earn the end.** The last third must pay off the hook, not repeat it.

## Motion language
Motion carries meaning, so each motion needs a reason:
- **Kinetic type.** Key words arrive in large size on the voice's stressed word (use the word timings from `align-words.py`). Split a phrase into words or letters and animate them in order. Keep one exit per entrance.
- **Camera.** A slow push-in for emphasis, a whip-pan between two connected ideas, a parallax drift behind a static picture. Never a shake without a hit.
- **Transitions.** A wipe or zoom-through that carries the same shape into the next scene (the crossfade in the mix handles the audio). A cut is fine when the story is a hard break.
- **Easing.** One curve family across the video. Entrances ease out, exits ease in, and an overshoot is reserved for the biggest beat.
- **Energy by contrast.** Quiet scenes exist so the loud ones land. Plan one quiet beat for every two loud ones.

## Graphics and infographics
Every number on screen must come from the owner or a cited source, and it must read in one second. Use these forms:
- **Counter.** A figure that counts up to a confirmed value, with its unit and what it compares to ("3 of 4 requests answered in under a minute" only if the owner confirmed it).
- **Bar or ring.** One comparison per chart: a before and after bar, or a progress ring for a single share. Label the axis, never a rainbow of series.
- **Flow.** Boxes and arrows drawn in order, with a dot travelling along the path that matches the narration.
- **Timeline.** Milestones that appear one per beat, with the date or step above each.
- **Comparison split.** Two halves that wipe between "before" and "after" on the same frame.
- **Icon grid.** A small set of icons from one family, appearing one at a time as the voice names them.
- **Lower third.** A name or role for two seconds when a person or product first appears, never longer than the line it supports.
- **Callout.** A line and a short label that point at the thing being explained, on a frame where it is still.

Keep graphics off the caption zone (see the safe-zone section of `visual-language.md`). The `dataviz` skill, if it is installed, gives tested chart palettes and colour rules.

## Ready-to-share checklist
Run this before the owner approves an upload. Each item is a check, not a promise.
- Hook visible and audible in the first 3 seconds, with captions on from frame one.
- Story spine followed, and every claim matches a source on the claims checklist.
- Change every 2 to 3 seconds (count the picture changes in the contact sheet); run `motion-density.js` on the cut: no held still longer than `max_still_s`, and no stretch of twice the change interval with no strong change.
- Voice changes and pattern interrupts placed at story beats, noted in the decision log.
- Captions word for word with the voice, at 17 characters a second or fewer, each shown at least 1 second.
- Loudness near -16 LUFS, true peak at or below -1 dBTP (`qc.sh`).
- Final frame holds the name, the link or the next step for about 3 seconds.
- A thumbnail frame chosen from the video (a clear face or object, large text, no more than six words), and a title and description that match the first 10 seconds.
- Export at 1920 by 1080, 30 fps, for YouTube. Vertical or square versions are re-laid out, not cropped (see `video-types.md`).
- Nobody has watched the export in real time or listened to it on a phone speaker yet, and the release note says so.

## What is not promised
The skill cannot predict views, watch time or shares. It can only make a video that holds attention through its structure, its pace, its graphics and its voice. Say that plainly when reporting to a client or the owner.
