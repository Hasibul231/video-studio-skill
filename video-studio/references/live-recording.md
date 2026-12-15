# Recording the real product

Contents: tools, one live scene step by step, why real Chrome, signing in, what each action looks like, reliable steps, read-only, secrets, mute test, small UI, traps, captions, limits.

## Tools
Used straight from the skill folder (not copied into the project). `SKILL` is the folder that holds `SKILL.md`; in JavaScript, `require` the absolute path: `require('<skill>/scripts/live/record.js')`.

| File | What it gives you |
|---|---|
| `record.js` | `startScene(name, {mask, maskBlur, allow, auth, viewport, sync})`: real Chrome (viewport from the brief: 1920×1080 for desktop view, 540×960 with a phone layout for mobile view), cursor dot, smooth `glide`, `mark`, `box`, a calibrated start mark, `verifyMask`, `finish` |
| `overlay.js` | `spotlight`, `clearSpotlight`, `clickRing`, `caption`, `highlightClick` (drawn in the page, so they are in the video) |
| `mask.js` | blur secret fields before the first paint, verify it, watch while recording, make an unmasked reference for the scanner |
| `guard.js` | read-only click guard (allow list of selectors) |
| `drive.js` | `loadCues`, `at`, `scene`: run actions at cue-sheet times |
| `cut-scene.js` | turn the recording into `out/motion/<scene>-<lang>.mp4` for the mix |
| `scan-frames.js` | prove a masked field is never sharp in any frame |
| `example-walkthrough.js` | the script the tools were tested with; copy and edit |

Env: `CHROME_CHANNEL` (default `chrome`; an empty value uses Playwright's bundled Chromium, installed with `npx playwright install chromium`), `HEADED=1` shows the window, `NOCAP=1` records without captions.

## One live scene, step by step
A live scene is a scene like any other: a name `sNN`, text in `narration/scenes.json`, a cue sheet, a silent clip, no HTML file. Why: the mix, `qc.sh` and the narration-led rule then treat live and motion scenes identically.

1. **Voice and cues.** Put the scene's text in `narration/scenes.json` and run `node "$SKILL/scripts/narrate.js" en --scenes=s02`. You get `narration/final/en/s02.wav` and `narration/cues/en/s02.json`.
2. **Record.** Start from `example-walkthrough.js`. The shape is `startScene('live', {mask: ['#apikey'], allow: ['nav a']})`, `page.goto`, `await rec.verifyMask()`, then `scene(rec, 's02', cues, [{at: 0.2, do: ...}, {at: at(cues, 1, 'phrase'), do: ...}])`, then `await rec.finish()`. Actions fire at cue times. `at(cues, i, 'phrase')` estimates the phrase from its character position (good to a few tenths of a second), so aim about 0.2 s early; the eye forgives early. A Playwright call costs 10 to 300 ms, so keep steps short and do slow waits before the scene or inside the lead-in. `finish()` writes `out/video/<name>/` with the `.webm`, `marks.json`, `boxes.json`, `guard.json`, `mask.json`.
3. **Cut.** `node "$SKILL/scripts/live/cut-scene.js" s02 en` writes `out/motion/s02-en.mp4` (the frame size from the brief, 30 fps, H.264, no audio, exactly the cue sheet's length, starting at the scene's start mark) plus `s02-en.cues.json`. Flags: `--video`, `--start-mark`, `--cues` or `--len`, `--out`, `--fps`, `--crf`, `--offset`, `--verify=<mark>`.
4. **Mix.** `LANG_CODE=en SCENES="s01 s02" bash "$SKILL/scripts/mix-join.sh"`. Live scenes get no sound effects: `K.sfx` exists only in motion scenes, so add an `out/sfx/s02-en.wav` yourself if a click needs a sound.
5. **Scan.** `scan-frames.js` on the raw recording and on the final mp4 (see Secrets).

Why the start is calibrated: Playwright's video clock starts at its first frame, not when the page was created, and the gap changed with the machine and the run (0.04 s to 0.6 s in tests). `startScene` paints a dark page and flashes the screen magenta for 0.5 s; `cut-scene.js` finds both flash edges in the video and cuts at mark minus the measured offset. In 5 runs a second flash at a known mark landed within 5 ms of it (a frame is 33 ms; the recording itself is about 25 fps). `--verify=<mark>` measures your own error. Don't switch `sync` off unless you pass `--offset`.

## Why real Chrome at full size
The built-in browser pane in a desktop app is half-width and doesn't show the desktop layout, so footage looks cramped. Playwright launches real Chrome (`channel: 'chrome'`) at 1920×1080, headless by default, with `--hide-scrollbars`.

## Signing in
Never type the user's password. Either the user signs in themselves in a headed window, or they run once:
```bash
npx playwright codegen --save-storage=auth/<name>.json <login-url>
```
and close the window. Pass `auth: 'auth/<name>.json'` to `startScene`. `auth/` is git-ignored. A saved login can go stale; if a page shows the login form, ask for a fresh one. Real logged-in sites (popups, cookie banners, single-page apps that replace the document) were not tested.

## What each action looks like on camera
1. **Spotlight** the target: the rest of the page dims and a pulsing outline surrounds it.
2. **Glide** the cursor there in about 25 to 30 steps (not a teleport).
3. The caption appears as the voice describes it.
4. **Click ring** on press, then click, then a short settle.
5. Clear the spotlight before the next one.

Captions are drawn in the page (the `#ov-cap` bar, about y 962 to 1036 for one line) so they are in the recording and render every script correctly. It differs in look from the motion kit's `#cap` bar; in a mixed video restyle one to match the other.

## Reliable steps
- Cookie banners, "verify your email" banners and upgrade nudges show up in the first seconds. Dismiss them in a warm-up and trim, or hide them with injected CSS in the recorder only (it doesn't touch the user's account).
- Use exact role or name locators. One that matches two regions clicks the wrong thing or fails.
- Wait for spinners to finish before holding a shot, or the clip ends on a half-loaded page.
- `boxes.json` holds the rectangles you recorded with `rec.box(name, locator)` and `marks.json` the marks, so a motion scene can later zoom to the same element.
- Long page waits (30 s) can fail when two chapters record in parallel. Record heavy chapters one at a time.
- `recordVideo` output is soft (about 25 fps, low bitrate) and Playwright exposes no bitrate setting. Look at a still before sending; if a hero shot is soft, record slower or recreate the moment as a motion scene.

## Read-only by default
Why: a click on a live account changes real data (a saved setting, a deleted record, a message to a real customer), and a recording is made fast, with locators that can match the wrong thing. So only press navigation: sidebar links, tabs, a record card, an approved test record. Never press Save, Delete, Disconnect, Sync, Reload, Take over, Pause, Add/Create, toggles, presets or "Ask". Auto-saving settings count as "Save". Outline those controls instead. If a step needs a real action, use a named test record the user approved, reverse it afterwards, and tell them.

The rule has a seat belt. `allow: ['nav a']` in `startScene` (or `guard.install(context, [...])`) stops every pointer event and submit outside those selectors before the page sees it, prints `BLOCKED click on button#save "Save settings"`, and writes `guard.json`. Check `blockedClicks` after recording; it should be 0 unless you were testing the guard. It does not stop typing, `form.submit()`, auto-save or background requests, so it is a seat belt for recording, not a security boundary. Still do not type into a live account.

## Secrets and personal data
- **Mask from the first frame.** `mask: ['#apikey']` in `startScene` blurs the value and keeps labels readable, before the first paint on every page load. Trap: an init script runs before `<html>` exists, so the obvious `(document.head || document.documentElement).appendChild(style)` throws, Playwright swallows the error, and the key is recorded in clear. It happened. `mask.js` adds the style with a MutationObserver instead. Don't write your own init script for this, and don't rely on `DOMContentLoaded`.
- **Prove it.** `await rec.verifyMask()` reads the computed style and throws if the mask is off; call it again after navigating to the view that holds the field. While recording, a watcher checks every 250 ms. If a masked field was ever on screen unmasked, `finish()` throws and renames the video `*.REJECTED-mask-not-applied.webm`, which `cut-scene.js` refuses. If the field never appeared you get a warning that the mask was never exercised.
- **Scan the frames.** Make an unmasked reference in a throwaway browser with `mask.reference({url, selectors, out, prepare})` (never in the recorded page: the unmasked moment would be in the video). Then `node "$SKILL/scripts/live/scan-frames.js" <video> --ref=<out.png> --boxes=<out.png.boxes.json>`. Exit 0 means the field is never sharp in any frame; exit 1 lists the frame times. It compares edge patterns, so other page content in the box does not fool it. Run it on the raw recording and on the final mp4, and once on a recording made without the mask to see it fail: a scan that cannot fail proves nothing. It needs 1920×1080 input and fixed boxes (scrolling pages are untested).
- Limits: a field in a closed shadow root or a cross-origin iframe is out of reach of selectors, a value the app copies elsewhere (a toast, a page title) is not masked, and blur is a visual mask, not data protection.
- Customer names, emails and chats: decide with the user. Options: blur by default (CSS blur on list rows and addresses in the recorder), filter to a demo record, or the user explicitly says "show everything". Even then, watch the clip before it reaches a client.
- Message logs may hold old failed test answers that look like product failures. Don't show those panels.
- Never claim what a field does beyond its on-screen name until the owner confirms. Keep captions literal.

## Mute test for live recordings
`capture.js --nocap` works only for motion scenes: a live scene's captions are already in the video, and nothing can switch them off afterwards. So the mute test needs its own pass.
1. Record the scene again with `NOCAP=1` under another name (`NAME=live-mute` in the example script, or `startScene('live-mute', ...)`). Keep the spotlight and click ring: they are part of the picture.
2. Cut it into a separate folder so it doesn't overwrite the real clip: `cut-scene.js s02 en --video=out/video/live-mute --out=out/mute`.
3. Take stills about 0.5 s after each change, not right after it. The spotlight slides for about 0.35 s, so a still taken sooner shows a stray box mid-move: `ffmpeg -ss 4.5 -i out/mute/s02-en.mp4 -frames:v 1 out/frames/s02-4.5-mute.png`.
4. Ask the usual question of each still: could someone with no sound and no captions say what this beat means?

## Small product UI
Product text is often 14 to 16 px, which is hard to read at 1920×1080 on a phone, and the spotlight does not enlarge it. Options, none verified here: zoom the page (CSS `zoom` or browser zoom; it can break `100vh` layouts), record at a larger device scale factor, record at a smaller viewport such as 1280×720 and let `cut-scene.js` scale to 1920×1080 (it warns, and the result is softer), or do a "smart zoom" in a motion scene using `boxes.json`. Try one scene, look at a still at phone size, and keep the layout that stays readable. `scan-frames.js` accepts only 1920×1080 files.

## Frame extraction trap
Raw ffmpeg frame extraction can silently drop frames unless `-fps_mode passthrough` is set (an earlier run got 1178 of 1209 frames). Always set it when you scan or dump every frame, and compare the count with `ffprobe -count_frames`. `scan-frames.js` does both. (The newer ffmpeg option is `-fps_mode`; `-vsync` was rejected by one build.) Also crop to even coordinates: yuv420 rounds odd crops, so a 572×39 crop came out 572×38.

## Captions for silent videos
One caption per click, in the viewer's language, literal to the interface text. Chapter cards between chapters, a title card and an end card.

## Not tested
Real logged-in sites, scroll-heavy pages, mobile or other viewport sizes, headed mode, closed shadow roots and cross-origin iframes. Only a local demo page on macOS with Chrome was used. The spotlight and click ring use wall-clock CSS (a 0.35 s slide, a pulsing outline), so no two stills of one beat are identical and the spotlight can read as "about to press" while it slides over a button.

## Mobile view (a phone-shaped recording)

Set by the brief (`view: mobile` in `project.json`, or `VIEW=mobile`). What it does and why:
- `record.js` records at **540×960** with `isMobile` and touch, so the product serves its phone layout (a test page reported a 540 px layout). It is not recorded at 1080×1920 because **Playwright does not scale a recording up**: a video larger than the viewport is the page in the corner of a grey canvas (tested). So the recording is the phone viewport, and the cut scales it up.
- `cut-scene.js` scales it to the frame (an upscale by 2 for 1080×1920, so it is softer than a desktop recording). Keep product text large, spotlight the one thing that matters, and zoom in rather than showing a whole screen. If the recording is a different shape from the frame (a desktop recording in a vertical video, or the reverse) it is fitted inside with a dark margin, not stretched.
- The caption and spotlight overlay shrink for a small viewport (caption 22 px, clear of the bottom controls).
- `mask.reference` and `scan-frames.js` use the same viewport, so the masked-field proof works at the phone size. The reference screenshot and the video must be the same size.
- Tested once, on a local demo page: layout, mask, cut to 1080×1920, mix and `qc.sh`. Not tested: a real logged-in product, a site that needs a real mobile user agent, or sharpness judged on a real phone screen.
