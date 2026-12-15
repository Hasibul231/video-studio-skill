# Typography for video and captions

Fonts decide whether a video looks like a product or a draft. Choose them on purpose, once, with the user, and use them everywhere (scenes, captions, end card). The tool is `scripts/fonts.js`; the curated list is `scripts/lib/fonts.json`.

## The workflow (one minute of the user's time)

1. `node "$SKILL/scripts/fonts.js" suggest` reads `project.json` (type, languages) and prints a pairing with the reason. Offer it to the user as a default, in plain words ("a bold, friendly headline font with a calm plain font for captions"). Show the alternatives from `fonts.js list --role=headline --mood=bold` only if they want to choose.
2. **Look before you decide.** Render one still with the real headline and the real caption in the candidates (`capture.js ... --stills=2`). Judge by the picture, not the font name: size, weight and spacing on the actual words.
3. `node "$SKILL/scripts/fonts.js" choose --headline="Poppins" --body="Inter" --caption="Inter"` downloads the files into the project (`motion/fonts/`), writes `motion/lib/fonts.css` and the CSS variables, records the choice in `project.json` and `DECISIONS.md`.
4. Scenes use `var(--f-head)`, `var(--f-body)`; the caption bar uses `var(--f-cap)`. The starter scenes already do. Add `<link rel="stylesheet" href="lib/fonts.css">` to any scene not made from a starter.
5. `node "$SKILL/scripts/fonts.js" verify motion/s01.html en` renders the scene and fails if any visible text falls back to a default font. Run it for every scene and every language (`CUES=narration/cues/<lang>/s01.json` for real timing). `qc.sh` cannot see fonts, so this is the only check.

## Sources (why several)

| Source | Use it when | Notes |
|---|---|---|
| `google` | the default | Google Fonts. Open-source families, free for commercial use. Every family in the shortlist is SIL OFL 1.1 according to its `@fontsource` package metadata; a family you add yourself may differ. Downloaded once as local `.woff2` files; renders never touch the network. |
| `fontsource` | the Google API is blocked or you want a pinned version | The same families as npm packages (`@fontsource/<id>`), each script as its own file. `auto` tries Google, then this. |
| `file` | the user has a brand or paid font | `--source=file --file=path --licence="..."`. The licence line is required and is stored in `project.json`. The skill never downloads commercial fonts; licensing them is the user's job. |
| `system` | a quick draft only | Declares a name already installed on this machine. Not portable: another machine renders a different font. Never for a deliverable. |

Why local files and not a font link in the page: frames render in parallel Chrome workers. A font that arrives from the network after the first frame leaves early frames in a fallback face, and two renders of the same scene differ. Local `@font-face` files with `font-display:block` plus `document.fonts.ready` make every frame exact.

**Licences.** Every family in the shortlist is under the SIL Open Font License 1.1, which allows commercial video. Still read a family's licence page for a client project, and say in the hand-over which fonts were used and where they came from. If a font is redistributed with the project (a shared repo), keep its licence file.

## Choosing well

- **Two families, three at most.** A headline face and a body/caption face. A third only for code or numbers (a mono). More looks like a ransom note.
- **Pair by contrast, not similarity.** A characterful headline (Poppins, Plus Jakarta Sans, Sora, Playfair Display) with a quiet, very legible body (Inter, Source Sans 3, Lexend). Two similar fonts look like a mistake.
- **Tone from the brief.** Pitch for leaders: Plus Jakarta Sans or Manrope with Inter. Social promo: Poppins 700 to 800, short lines. Story or premium: a serif headline (Playfair Display, Fraunces) over a plain sans. Walkthrough: the product's own look, so Inter. Impact words only: Bebas Neue or Anton, a few words at most, and never for captions.
- **Captions are not headlines.** Use the most legible face you have: Inter, Lexend, Atkinson Hyperlegible, Noto Sans Bengali. Weight 600, generous line height (1.3 to 1.4), white on a dark bar, and no tight tracking. A caption is read for a second and a half, so legibility beats personality.
- **Sizes for video.** On a 1920x1080 frame: headlines 72 to 120 px, body 40 to 56 px, captions 34 to 40 px. On a 1080x1920 vertical frame: captions about 44 to 52 px (the bar sits above the app's controls), headlines 84 to 130 px. Phones are viewed small and at arm's length, so go larger than you think and keep lines to two.
- **Weights.** Headlines 600 to 800, body 400 to 600. Install only the weights you use; each is a file.
- **Numbers.** Use tabular figures for counters (`font-variant-numeric: tabular-nums`) so digits do not jitter as they count. Space Grotesk and JetBrains Mono have distinctive numerals for stat scenes.
- **Contrast and size beat decoration.** If a font choice makes a line harder to read, change the font, not the line.

## Other writing systems

A font without your script falls back silently, and the result looks broken. `fonts.js suggest` and `choose` warn when a family lacks a script in the project's languages. Defaults:

| Script | Headline | Body and caption | Notes |
|---|---|---|---|
| Bangla | Anek Bangla | Noto Sans Bengali | Complete conjuncts. Hind Siliguri when a line mixes Bangla and English, so the two scripts look even. Baloo Da 2 only for a playful tone; Noto Serif Bengali for a formal, editorial one. |
| Arabic, Urdu | Cairo | Noto Sans Arabic | Right to left: check the layout mirrors, and that captions align right. |
| Hindi, Marathi, Nepali | Poppins (covers Devanagari) | Noto Sans Devanagari | |
| Cyrillic, Greek | Inter, Manrope, Montserrat | Inter, Source Sans 3 | |

Two languages in one video are two renders, so each language can have its own pairing (`fonts.js choose` per language project, or load a per-language stylesheet). A line that mixes scripts needs a family that covers both, or two `font-family` entries in order (`'Noto Sans Bengali','Inter',system-ui`).

Bangla text needs more line height than Latin (1.4 to 1.5) because of its ascenders and below-base marks, and never uppercase or letter-spaced. Check a real Bangla line in a still: a missing conjunct shows as a broken glyph or a dotted circle.

## Live recordings

The recorded page is the product, so its own fonts stay as they are. Only the guidance layer (caption bar, callouts) is yours: `overlay.useFont(page, 'Inter', [{ file: 'motion/fonts/inter/inter-latin-600-normal.woff2', weight: 600 }])` embeds the font as a data URL and uses it for the caption bar on any site. Call it once after the page loads, before the first caption.

## What not to do

- Do not use a font because it is trendy; use one that makes the actual words easy to read at the actual size.
- Do not mix more than two families, and do not use a display face for body text or captions.
- Do not let a scene fall back to the system font; run `fonts.js verify`.
- Do not fetch or ship a paid font the user has not licensed.
- Do not change fonts between scenes of one video, or between the video and its end card.
