# Working from reference clips

Sometimes the user brings clips made elsewhere (AI-generated or filmed) and says "make it like this" or "use these as visual reference". Treat them as a **brief**, not as material to copy or to cut into the final video.

## Rules
1. **Reference only, unless told otherwise.** Ask once: "Use these only as a look reference, or put the footage itself in the video?" Log the answer. If they are AI-generated clips of unknown origin, or someone else's footage, do not ship them without the user confirming they hold the rights.
2. **Do not upload them** to any outside service (a video-review plugin, a generator, a transcription site) without a yes naming the file.
3. **Do not imitate a real person, brand or set** that appears in the clip. Take the *qualities*, not the identity.
4. **Never claim a clip's content as fact.** A reference showing "a CEO in a glass meeting room" gives staging ideas, not facts about the product. Facts come from `FACTS.md`.

## How to read a clip
- Extract keyframes: `ffmpeg -i ref.mp4 -vf "fps=1,scale=640:-1" ref-%03d.png`, then a contact sheet with `contact-sheet.sh`.
- Fill a **look sheet** in `DECISIONS.md` or `style.md`: setting and props, light and colour, camera (angle, distance, movement), pace (cuts per ten seconds), people (count, clothing style, expressions), mood. Plain words, no names.
- Note what the user liked or disliked about it, in their words.
- Show the look sheet and ask for a yes before building to it.

## Mapping to a track
- A **flat illustrated** look: Track 2 (or Track 1 with SVG scenes). Reproduce staging, not realism.
- A **realistic** look: Track 3 (generated frames) for those shots, with the look sheet pasted into the style bible.
- A **kinetic type** look: Track 1 with `energy.js`.

Say plainly when the requested look is beyond what the chosen track can do (for example photoreal faces in a vector track), and offer the closest honest alternative instead of a weaker version without telling the user.
