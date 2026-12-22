# Signature effects: suggest, approve, build

Code: `assets/starter/fx.js` (setup copies it to `motion/lib/fx.js`). See them all: render `motion/fx-gallery.html`.

## Suggest before building
After the script has its beats, show the user one table and wait for the answer:

| Scene | Line spoken | Suggested effect | Why this one | Simpler alternative |
|---|---|---|---|---|

- Suggest at most one signature effect per scene, and leave scenes without one where plain motion reads better.
- Don't repeat an effect within a short video (within a minute on a long one).
- The effect must show what the sentence says. If you can't say why, don't suggest it.
- Offer the gallery video when the user hasn't seen the effects.
- Record the yes with `track.js decide`; note the effect on the scene's row in `script.md`.

## Catalog
| Say this to the user | Call | Fits | Avoid |
|---|---|---|---|
| Headline stack | `FX.headlineStack(tl,t,{lines})` | hook, chapter title, the promise | full sentences |
| Frame escape | `FX.frameEscape(tl,t,{icon or image,label})` | "more than", breaking a limit, a feature arriving | calm, formal pitches |
| Checklist pop | `FX.checklist(tl,t,{items,gap})` | steps, what is included; set `gap` to the voice | more than 5 items |
| Zoom portal | `FX.zoomPortal(tl,t,{to,x,y})` | entering the product, "inside it" | back to back with another transition |
| Dolly zoom | `FX.dollyZoom(tl,t,{title or image})` | the moment of the problem or realisation | more than once |
| Magazine cover | `FX.magazineCover(tl,t,{masthead,headline,lines,image,issue})` | introducing a person, product or result | real magazine names; faces without permission |
| Zoom-through cut | `FX.zoomThrough(tl,t,{from,to,x,y})` | moving between scenes or levels of detail | every cut |
| Phone mockup | `FX.phone(tl,t,{image,scroll} or {title,rows})` | an app or a message | invented screens presented as real |
| Browser mockup | `FX.browser(tl,t,{url,image,scroll})` | a website or web app | same |
| Card stack | `FX.cardStack(tl,t,{cards,gap})` | three points, options | long text |
| Notifications | `FX.notifications(tl,t,{items})` | demand piling up, things happening on their own | fake customer names or messages shown as real |
| Spotlight | `FX.spotlight(tl,t,{x,y,r,label})` | pointing at a button or number | moving targets |
| Stamp | `FX.stamp(tl,t,{text})` | a verdict you can prove | unproven claims such as "guaranteed" |

Already in `energy.js`, suggest them too: word pop, slam, whip, shockwave, confetti burst, speed lines, underline, camera push and shake, counter, bar chart, ring, flow, before/after.

## Using them
Load `gsap`, `kit-min.js`, `energy.js`, `fx.js` in that order. Each call returns `{el, end}`. Remove a layer before the next arrives:

```js
const a = FX.checklist(tl, s(1), { items: ['Plan', 'Build', 'Ship'], gap: 0.7 });
FX.out(tl, a.el, s(2) - 0.35);
```

Transitions (`zoomPortal`, `zoomThrough`) move between two elements you already have on stage. Then run the usual lint, mute stills and audit: the effects don't know where your captions or other content are.

These are for Track 1, and they also work in HyperFrames through `scripts/hf-export.js` (`references/hyperframes.md`). In Track 2 or 3, treat the names as a description of the motion and build it in that tool.
