# Video types: shape, length, pacing

Pick the type first. The same footage is cut very differently for each.

| Type | Goal | Length | Shape | Visual mix |
|---|---|---|---|---|
| **Pitch** | A decision-maker wants to buy or sponsor | 3 to 5 min | Pain, reveal, proof, trust, close | Mostly motion scenes, short slices of real product |
| **Walkthrough** | A user learns to do something | 6 to 12 min in chapters; or 30 to 60 s as a mini-walkthrough | One task per chapter, in the order users do it | Mostly real, read-only screen recording with literal captions |
| **Explainer** | A newcomer understands one idea | 60 to 120 s | One metaphor, one problem, one solution | All motion, one consistent illustration style |
| **Promo / launch** | Attention and desire | 15 to 60 s | Hook in 2 s, three benefits (fewer when shorter), one end card | Fast motion, bold type, optional 3D |

## Pitch (what works for senior, non-technical leaders)
1. **Hook (0:00 to 0:20):** a person with a problem they recognise, shown as a picture, not a claim.
2. **Name the pain at their scale:** many cases, many questions, delays that cost trust. Don't quote the audience's own statistics at them.
3. **Reveal the product** as a team member or a single front door, not as a feature list.
4. **Proof scenes (the bulk):** the three or four things they care about most, each a short real or simulated moment. Order them by the audience's priority, not by the product's menu.
5. **Trust beat:** control, safety, a person can step in. Leaders ask "how safe?" right after "how good?".
6. **Real-life moments:** one or two concrete situations a viewer can picture. Concrete beats abstract.
7. **Close with confidence.** If a human team handles pricing, pilots and next steps, the video contains no offer, price or pilot. End on the logo and name, held still for a moment.

Technical reassurance in a pitch is one plain sentence plus a labelled line for the technical person in the room ("For your technical team: ..."). Never make the presenter explain mechanisms.

## Walkthrough
- Chapter cards between chapters so people can jump around; keep chapter titles literal.
- One caption per click, matching on-screen text wherever possible. Don't claim what a field does beyond what you verified.
- Read-only: highlight and point at the controls, don't press Save, Delete or toggles. Why: a recording on a real account changes real data (details in `live-recording.md`).
- Never show secrets: mask token, key and password-like fields from the first frame.
- Silent walkthroughs with captions in one language are fine and cheaper; add voice only when asked.
- About 10 minutes is acceptable for a technical audience that wants completeness. Offer a shorter cut rather than silently trimming.
- **Mini-walkthrough (30 to 60 s):** a title card, three or four live moments, an end card, no chapter cards. The fixed overhead per scene (lead-in, tail, crossfade) is a large share of a short video, so use few scenes and set shorter `LEAD` and `TAIL`.

## Explainer
- One sentence you could say in 5 seconds is the spine. Everything else supports it.
- Use one illustration style, one palette, one recurring character or object.
- Problem, turn, solution, "how it feels now". Avoid feature lists.

## Feed and YouTube videos
For anything meant for YouTube or a social feed, follow the story spine, the first-ten-seconds rules and the retention beats in `youtube-story-and-motion.md`. Length: 45 to 90 s for a feed clip, 3 to 8 min for a YouTube explainer.

## Promo
Why it is built this way: a promo is seen once, often muted and in a feed, and decided in the first seconds, so everything is front-loaded and short.
- The first 2 seconds must be visually strong with the sound off, and visible at t=0 (the starter scene shows how).
- With music, cut to its beat; with no music, pace to the voice and the sound-effect cues.
- One idea per second or two; big type; strong contrast; end on the logo and a short line.
- Make vertical (9:16) and square versions only if asked; re-layout instead of cropping.
- 3D shots (Blender or Three.js) pay off most here: `blender-3d.md`.
- For 15 to 30 s use few scenes (3 to 5) and shorter lead-in and tail, for example `LEAD=0.5 TAIL=0.8` (a suggestion, not a measured rule).

## Cut-downs
Why separate edits: speeding up audio makes the voice tiring and desyncs the beats, and cutting a scene short strands its setup. So 15, 30 and 60 second versions are separate edits of the same scenes: keep the hook, one proof, the trust beat and the close. Re-time against fresh narration instead of speeding up the audio.

## Word budgets
English narration runs about 2.5 words a second; add 0.5 s per sentence for breath, plus the lead-in and tail of each scene (0.8 s and 1.2 s by default). Crossfades overlap scenes by 0.4 s each, which gives a little back. So:

speech seconds ≈ length − scenes × (lead + tail) − sentences × 0.5 (+ 0.4 per join) and words ≈ speech seconds × 2.5.

Examples: a 5-minute pitch with 15 scenes and 45 sentences: 300 − 30 − 22.5 + 6 ≈ 253 s, so about 600 to 650 words. A 25-second promo with 5 scenes at `LEAD=0.5 TAIL=0.8` and 7 sentences: 25 − 6.5 − 3.5 + 1.6 ≈ 16.6 s, so about 40 words. Other languages differ; measure with a real voice (a stand-in `say` voice runs faster than a real one). Starting from length × 2.5 alone overshoots, and the first draft comes out long.
