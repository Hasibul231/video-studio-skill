# Visual language: motion video, not a slide deck

Contents: the sound-off rule, vocabulary table, anti-deck rules, pacing, structure and acts, technique notes, the scene contract, safe zone and captions.

## The sound-off rule
A viewer who is muted, hears a language they half-know, or glances at the screen should still get each beat. Design so that, with sound and captions off, every beat reads as **a noun and a verb** with matching motion. Test it: render stills with `--nocap` at each beat and ask "what does this say?".

Corollary: **don't reuse one container for everything.** A common failure is starting every scene as a phone mockup, which makes the message vague: a phone means "a message arrived". Other ideas get their own picture.

## Vocabulary table (idea, picture, motion). Examples to extend per project
| Idea | Picture | Motion |
|---|---|---|
| Too many of something | Phones or tabs, each with an unread badge | Badges count up fast, banners fly in, a little shake |
| Waiting, no result | A clock or hourglass, "pending" | Hands spin, red edge glow |
| Instant result | Zap or tick on a result card | Flash plus shockwave, cards flip from red to green |
| Many sources, one place | Small tiles flying to one hub | Dashed lines draw, tiles stream in |
| A choice or setting | A pill with two options | Highlight slides, content cross-fades |
| Only the right people | Shield or lock on each card | Lock snaps shut, calm tone |
| Access refused | Lock with a plain "no access" bubble | Nothing flashes red; refusal looks calm and safe |
| Hand-off to a person | Card passed from one avatar to another, bell | Card slides across, bell rings |
| Booking | Calendar with free cells, one picked | Cell highlights, tick lands, pill says booked |
| Approved or verified | A stamp on documents | Stamp slams, documents orbit the hub |
| Quick to start | One typed line of code | Typing animation, then a live result |
| Outcomes | Four pulsing icons that accumulate | One beat each, no overlap |
| Many parts, one organisation | Constellation of tiles around a hub | Orbits, dashed links, labels fade in |

## Anti-deck rules
Why: a deck reads as "someone is presenting at me"; motion video earns attention by changing the picture to match the idea. Each rule removes one deck habit.
- No bullet lists and no equal card grids that fade in together: they make the viewer read instead of watch, and they show everything at once so nothing is a beat.
- No fade to black between scenes: it resets attention. Hand off with a shared motion instead (a dive into light, a door swinging open, a white-out) so the film feels like one journey.
- Nothing perfectly still for longer than the project's `max_still_s` (about a second for promos, up to 3 s for walkthroughs; `motion-density.js` checks the finished video): a frozen frame reads as a stall. Add drift, parallax, a slow zoom, a pulse.
- One new idea per beat. If two things arrive, one has to leave first (the overlap audit checks this).
- Real product footage floats in a browser or device frame and is revealed by a **smart zoom** on the part being explained, so the viewer knows where to look.
- Text is a caption for a picture, never the picture. Big, high contrast, short.

## Pacing like a retention-minded explainer
- Hook in the first 2 seconds, visible with no sound. The first frame counts: show something at t=0, not an empty background (the starter scene does).
- A change every 1 to 3 seconds; a rhythm of small beats with one bigger beat every 8 to 10 seconds.
- Alternate density: busy beat, then a clean beat so the eye can rest.
- Punch the important word: scale pulse, colour change or a screen shake exactly when the voice says it.
- End on a held frame (logo plate), not an abrupt cut.

## Structure: five acts with their own temperature
Noise (pain, cool and chaotic), Order (reveal, calm and bright), Proof (the product doing things, energetic), Trust (control and safety, steady and warm), Payoff (outcomes and close, open and bright). Let colour temperature and music energy follow the acts.

## Technique notes
- Build each scene as **one paused GSAP timeline**. Counters and typing are pure functions of time: `K.driver(tl, t0, dur, fn)` in the starter kit calls `fn(progress)` on every seek. Never `setInterval`, never a CSS transition.
- Start elements hidden, reveal with `autoAlpha`, and schedule the exit of every banner, highlight and glow.
- A `fromTo` renders its "from" state immediately, which can leave a stray element (a ring in the centre of every frame). Pass `immediateRender:false` on effects that start later.
- Groups without a size scale from the screen corner: give them a size or set `transform-origin`.
- Keep a **persistent header** across a scene so the viewer always knows the topic.
- Official brand glyphs say only "works with". Check each icon set's licence yourself (see `tools-and-alternatives.md`); the marks belong to their owners.
- Complex scripts (Bangla, Arabic, Devanagari): Chrome shapes them correctly, but check letter-spacing on signs, give lines extra height, and get a native reader to check the text before audio is paid for.
- Mock UIs and chats are labelled illustrative unless the user says remove the label. Drive related mocks from the same JSON so a chat that "lands" in an inbox matches the phone clip.

## Scene contract (so every scene renders the same way)
```
window.__init(cues)   // build the paused timeline from {sent:[{text,t0,t1}], total}
window.__seek(t)      // K.now = t; tl.time(t, false)   (K.finish registers this)
window.__sfx = []     // optional sound cues: {t, name}   (K.sfx fills it)
?lang=xx  ?cap=0      // language, and the mute test (captions off)
```
`assets/starter/scene.html` and `kit-min.js` are a working template; setup copies them to `motion/scene-template.html` and `motion/lib/kit-min.js`. Copy the template to `motion/sNN.html` per scene. Call order: build the timeline, `K.captions(tl, cues)`, then `K.finish(tl, cues)`. Anchor beats to sentences with `K.at(cues, i)`; `K.at(cues, i, 'phrase')` is a character-position estimate (a few tenths of a second off), good enough for layout, not for frame-tight sync.

Marking for the overlap audit: decorative art gets class `blob`, `aria-hidden="true"` or `data-decor`; a bare shape that carries meaning gets `data-content`; register beats that must never share the screen with `window.__exclusive = [['#a','#b']]`. See `review-gates.md`.

## Safe zone and the caption bar
`K.captions` draws a bar with id `#cap`: 36 px text, `left/right:160px; bottom:56px`, one line spans about y 943 to 1024, and a two-line caption reaches about y 895. Keep tags, labels and wordmarks above y 890 on every beat, or accept captions that stay on one line. The live-recording bar `#ov-cap` is a centred pill at about y 962 to 1036 and is a different look, so restyle one to match in a mixed video.

To restyle `#cap` (font, colours, position), add a rule to the scene's own CSS with `!important`, because the bar is inline-styled: `#cap{font-size:42px !important;background:rgba(255,255,255,.9) !important;color:#111 !important}`. The headline on screen and the caption may repeat each other; choose per video and keep it consistent.
