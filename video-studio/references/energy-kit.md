# Energy and infographic kit (`assets/starter/energy.js`)

Setup copies it to `motion/lib/energy.js`; load it after `gsap.min.js` and `kit-min.js`. It exists so feed and YouTube-style scenes look the same from scene to scene and so every effect is safe for frame-by-frame rendering. A starter that uses it is `motion/feed-template.html` (`assets/starter/feed-scene.html`).

Why a kit and not "write it each time": every agent rebuilt shockwaves, counters and kinetic type differently, and the ad-hoc versions broke the rules (random numbers, effects that lingered, text that overlapped the next beat). These helpers follow the three ideas: each starts on a sentence's frame, is a pure function of time, and ends hidden before the next begins.

Rules every helper follows
- It only adds tweens to the paused GSAP timeline you pass in. No timers, no `Math.random`, no CSS transitions (so `lint-scene.sh` stays clean).
- Every transient effect starts hidden and ends hidden. A hook is the exception: its first word is on screen at t=0 so frame 0 is never blank.
- It puts its sound on the frame of the visual event through `K.sfx` (`{sfx:false}` turns that off). Impacts add a low press with `haptic`.
- Positions are pixels in the stage. Lay the scene out from `K.w`, `K.h` and `K.vertical`.
- It returns the time it ends (or its element), so beats chain without overlap. Put scene content inside `<div id="cam">` for camera moves; captions stay outside it.

## `E` (energy)

| Call | What it does |
|---|---|
| `E.words(tl, el, t, {stagger, dur, by:'char'})` | Kinetic type: words pop in with the voice. First word is already visible at t=0 (`keepFirst:false` to hide it). Returns end time. |
| `E.slam(tl, sel, t, {from, shake, amp})` | A heavy arrival: big and fast down to size, then an impact (`hit` + haptic) and a short camera shake. |
| `E.whip(tl, sel, t, {dir})` | A fast whip in from the side with a skew, plus a whip sound. |
| `E.shockwave(tl, x, y, t, {size, scale, color})` | An expanding ring from a point; ends invisible. |
| `E.burst(tl, x, y, t, {n, radius, colors})` | Confetti thrown from a point, placed by a fixed formula, with a sparkle. |
| `E.speedLines(tl, t, {n, dur})` | Streaks across the frame for a quick transition. |
| `E.highlight(tl, sel, t)` | Draws a bar (underline) across a word. |
| `E.push(tl, sel, t, dur, scale)` | Slow camera push-in for emphasis on a long beat. |
| `E.shake(tl, sel, t, amp)` | A short shake from fixed offsets that settles back to rest; pair it with an impact. |
| `E.drift(tl, sel, t, dur, dx, dy)`, `E.pulse(tl, sel, t, n)` | Ambient movement so a held picture never looks frozen. |
| `E.out(tl, sel, t)` | The standard exit: 0.35 s, finishes before the next entrance. |

## `G` (infographics) — numbers must be confirmed by the owner, never invented

| Call | What it does |
|---|---|
| `G.counter(tl, el, t, dur, to, {from, decimals, prefix, suffix})` | Counts to a value with a tick and a ping on landing. |
| `G.bars(tl, data, t, {x, y, w, h, highlight})` | Bar chart `[ {label, value} ]`; one accent bar, the rest neutral. |
| `G.ring(tl, pct, t, {x, y, size})` | Progress ring with a counting label. |
| `G.flow(tl, steps, t, {y})` | Steps joined by arrows, drawn one by one; stacks vertically on a vertical frame. |
| `G.compare(tl, left, right, t, {delay})` | Before and after, in sequence: the left panel leaves, then the right one is revealed by a wipe (never stacked, so the overlap audit stays clear). |

## Tested and not tested

Linted, audited and viewed as stills: in a 1080x1920 frame the hook, underline, counter with confetti and vertical flow; in 1920x1080 `E.slam`, `E.whip`, `E.speedLines`, `G.bars` and `G.ring`; the audit was run on both sizes for a scene using all of them (`G.compare` was fixed after the audit caught an always-visible panel and a stacked wipe). Not tested: playing in real time, the sounds by ear, `E.shockwave` and `E.pulse` and `E.drift` on their own, and `G.compare` as a viewed still after the final change. Render a still of any helper before relying on it, and run `audit.js`.
