# Third-party projects and licences

Facts below were read from each project's public GitHub or licence page, and from `npm view <pkg> license`, on 2026-12-15. They are observations, not legal advice. This skill copies no code from any project listed. Re-check before shipping anything commercial.

## Relationship key
- **Ideas only**: we read about it and borrowed an idea; no code or files are included.
- **Dependency**: installed by `scripts/setup.sh` into the user's project (not bundled in this folder).
- **Tool used**: invoked or required on the user's machine; not installed or bundled by us.

## Projects

| Name | URL | Licence as found | Relationship | Notes |
|---|---|---|---|---|
| HyperFrames (HeyGen) | https://github.com/heygen-com/hyperframes | Apache-2.0 | Ideas only (lint-before-render, HTML as video) | |
| claude-code-video-toolkit (digitalsamba) | https://github.com/digitalsamba/claude-code-video-toolkit | MIT | Ideas only (QC checks, workflow) | The old URL redirects: the repo is now named `agent-video-toolkit`. |
| video-shotcraft | https://github.com/Vincentwei1021/video-shotcraft | Apache-2.0 (code and docs). Bundled audio has its own per-file licences (not verified). | Ideas only (shot recipes, dry-run before publish) | Five repos with this name exist (forks and copies); we link to the one that the others cite as original. Owner identity not otherwise verified. |
| blender-mcp (now shown as mcp-for-blender) | https://github.com/ahujasid/blender-mcp | GPL-3.0 or later from v2.4.0; MIT up to and including v2.3.4 | Ideas only; the skill's Blender page is untested and does not bundle it | **Copyleft.** If anyone installs and redistributes it, GPL terms apply to that code. Not bundled here. |
| Remotion | https://github.com/remotion-dev/remotion | Custom "Remotion License", not an OSI licence (`npm view remotion license` and `@remotion/media`, `@remotion/renderer`: "SEE LICENSE IN LICENSE.md"). Per LICENSE.md: free for individuals, non-profits, for-profit organisations of up to 3 employees; companies larger than that need a paid Company License. | **Dependency of Track 2**: the files in `tracks/remotion-character-explainer/` import `remotion`, `@remotion/media` and `@remotion/google-fonts`; the user installs them in their own project, nothing is bundled. | **Commercial-use limit** for anyone who chooses it. The page says terms change slightly in Remotion 5.0. |
| GSAP | https://gsap.com (licence: https://gsap.com/standard-license) | "Standard 'no charge' license" (npm metadata). Not an OSI licence. | **Dependency** (`gsap`, installed by setup.sh; `gsap.min.js` is copied from node_modules into the user's project, never into this folder) | **Restriction found:** no use in tools that let people build animations without code if that helps make a product competing with Webflow's visual animation features, without Webflow's written consent; do not remove branding or notices; terms may change. Generating GSAP code with AI is stated as not prohibited. Check it fits your use. |
| @remotion/google-fonts, qrcode, jsQR, pngjs | npm | MIT, MIT, Apache-2.0, MIT (`npm view <pkg> license`, 2026-12-21) | Track 2 dependencies in the user's own project; not bundled | jsQR and pngjs are only for decoding the end-card QR from a rendered frame. |
| whisper.cpp and its models | https://github.com/ggml-org/whisper.cpp | MIT for the code (GitHub licence metadata, 2026-12-21). Model files: licence not checked | **Tool used** by `analyze-voice.py` (optional); the user downloads the program and a model (the small model is about 470 MB: ask first) | |
| faster-whisper | https://github.com/SYSTRAN/faster-whisper | MIT (GitHub licence metadata, 2026-12-21) | **Tool used** by `align-words.py` (optional) | |
| edge-tts | https://github.com/rany2/edge-tts | GitHub shows no licence identifier (NOASSERTION); the licence text was not read | **Tool used** by `gen-voice.py` (optional, `pip install edge-tts`): an unofficial client for Microsoft's online read-aloud voices | **Sends the narration text to an online service.** Terms for commercial use of the audio were not checked. The script refuses to run without `--yes-send-text`. |
| Google AI Studio and Google Flow | https://aistudio.google.com , https://flow.google | Google's terms and plan limits; not checked | **Tool used by hand** in Track 3, with the user's own sign-in. Nothing is bundled or automated | Confirm commercial-use terms for your plan before shipping. |
| Playwright | https://github.com/microsoft/playwright | Apache-2.0 | **Dependency** (`playwright`, plus `playwright-core`) | |
| Tone.js | https://github.com/Tonejs/Tone.js | MIT | **Dependency** (`tone`, used offline for `sfx-render.js`) | |
| ffmpeg | https://ffmpeg.org (licence page: https://ffmpeg.org/legal.html) | Core LGPL v2.1 or later; some optional parts GPL v2 or later (depends on the build) | **Tool used** (run as an external program; not bundled) | The licence page does not say whether running it as a separate process triggers obligations; its compliance checklist is about linking and redistribution. We redistribute nothing of ffmpeg. Videos you make are your own output. |
| Lucide | https://github.com/lucide-icons/lucide | ISC | Mentioned in the references as an icon source; **not installed or bundled** | |
| simple-icons | https://github.com/simple-icons/simple-icons | CC0-1.0 per `npm view simple-icons license` (brand marks belong to their owners) | Mentioned only; not installed or bundled | Page for the repo itself was not fetched. |
| Google Chrome | https://www.google.com/chrome/ | Proprietary freeware (Google terms) | **Tool used**, on the user's machine | Licence not checked; not redistributed. |
| ElevenLabs API | https://elevenlabs.io | Service terms, paid credits | **Tool used** (optional, user's own key) | Not checked: the terms for commercial use of generated voices. |
| Manim | see `references/tools-and-alternatives.md` | could not verify | Mentioned as an alternative only | Not fetched. |

## npm dependencies installed by `setup.sh`

`setup.sh` runs `npm install --save-dev playwright gsap tone`. Licences from `npm view <pkg> license` (versions as installed 2026-12-15):

| Package | Version | Licence (npm metadata) |
|---|---|---|
| playwright | 1.66.0 | Apache-2.0 |
| gsap | 3.15.1 | Standard 'no charge' license: https://gsap.com/standard-license |
| tone | 15.1.22 | MIT |

Packages pulled in transitively in the test install (licence read from each installed package.json): playwright-core Apache-2.0; standardized-audio-context MIT; automation-events MIT; tslib 0BSD; @babel/runtime MIT. `fsevents` (an optional macOS dependency of playwright) is MIT per npm; it was not present in the test install.

## Fonts (`scripts/fonts.js`)

No font files are bundled in this repository. When a user runs `fonts.js`, it downloads the chosen families into that user's own project from the Google Fonts CSS API (fonts.googleapis.com and fonts.gstatic.com) or from the `@fontsource/<family>` npm packages. All 27 families in `scripts/lib/fonts.json` are **SIL Open Font License 1.1** according to their `@fontsource` package metadata (`npm view @fontsource/<id> license`, read at publishing time), which allows commercial use and embedding in video. A family a user adds that is not in the list may have a different licence; read it first. A user's own font file is accepted only with a licence statement, and the skill never fetches paid fonts. Google Fonts' terms of service for the API itself were not reviewed here.

## Flags

- No GPL/LGPL/AGPL package is installed by `setup.sh`.
- GSAP is free of charge but under its own licence with a stated restriction (above). This is the one non-OSI package the skill installs.
- blender-mcp is GPL-3.0 (from v2.4.0) and Remotion has a company licence: neither is installed or bundled, but a user who follows those references (Track 2 for Remotion) takes on those terms.
- Fonts: licences read from npm metadata only; the individual font licence files were not reviewed. Could not verify: Manim's licence, Chrome's current terms, ElevenLabs commercial-voice terms, the full text of Remotion's licence beyond the LICENSE.md summary, and the specific licences of video-shotcraft's bundled audio.

## HyperFrames (optional)
[HyperFrames](https://github.com/heygen-com/hyperframes) by HeyGen, Apache-2.0 (LICENSE file). Not bundled and not installed by `setup.sh`; a user installs it in their own project for `hf-export.js`. It sends telemetry unless turned off, and its catalog blocks have their own credits.

## Ideas adapted in 1.3 (rewritten in our own words; no code or text copied)
- [video-shotcraft](https://github.com/Vincentwei1021/video-shotcraft), Apache-2.0: independent final review, restraint with effects and hits, checking cuts against a beat grid, audio offset after encoding.
- [vargHQ/skills](https://github.com/vargHQ/skills), MIT: three-layer hooks by viewer awareness, caption word-count modes and contrast, sound planning and measuring effects.
- [muapi-skills](https://github.com/SamurAIGPT/muapi-skills), MIT: stating "one continuous uncut shot" in prompts.
