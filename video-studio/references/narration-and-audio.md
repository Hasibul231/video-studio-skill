# Narration, sound effects and the mix

Contents: narrate.js, credit rules, model and voice choice, cue sheets and timing, caption alignment, sound effects, mix and loudness, music, tools you may have.

## narrate.js: voice and cue sheets
`node "$SKILL/scripts/narrate.js" <lang> [--scenes=s01,s02] [--engine=say|elevenlabs] [--dry-run] [--yes]`, run from the project folder. It reads `narration/scenes.json` (array; scene `sNN` is entry `NN-1`; each entry keyed by language code) and writes, per scene:
- `narration/final/<lang>/sNN.wav`: mono 48 kHz, starting at scene time 0 with `LEAD` seconds (default 0.8) of silence before the first sentence.
- `narration/cues/<lang>/sNN.json`: `{"sent":[{"text","t0","t1"}],"total":seconds}`. Every `t0` and `t1` already includes the lead-in, and `total` = last sentence end + `TAIL` (default 1.2 s). `capture.js` (via `CUES=`) and `mix-join.sh` use both unchanged.

Sentences split on `. ? !` and the Devanagari and Bengali danda when whitespace follows, so "3.5" stays whole. Abbreviations such as "Dr. Smith" split wrongly: write around them.

**say engine** (macOS; the default when no key is set). A free stand-in for layout and timing drafts, never the release voice: label any render that uses it. Each sentence is synthesised alone, trimmed, and joined with 0.5 s gaps, so cue times are exact. It speaks faster than a real voice (about 19 characters a second measured), so caption-speed warnings from `qc.sh` overstate the problem; re-check with the real voice. Pick the voice with `SAY_VOICE_<LANG>` or `SAY_VOICE`; the system default stays silent for some scripts, and the script stops with a message instead of writing a silent file. A failed `say` call is retried up to twice (it is free).

**elevenlabs engine.** Needs `ELEVENLABS_API_KEY`, `VOICE_ID_<LANG>` (for example `VOICE_ID_EN`, `VOICE_ID_ES`) and `ELEVENLABS_MODEL`, from the shell or a git-ignored `.env`. Optional: `VOICE_SETTINGS` (JSON), `CREDIT_FLOOR` (default 1500). Why each safety exists: credits are money and a repeated request is charged again.
- **Dry run and `--yes`.** `--dry-run` prints characters per scene and calls nothing. Without `--yes` it prints the plan and refuses to call the API, because spending is the user's decision.
- **Cache.** `narration/cache/<hash>` is named by a hash of text, voice, model and settings. A cached scene is never requested again, so editing one scene pays for that scene only.
- **Ledger.** Every real request is appended to `narration/LEDGER.md` (scene, characters, date, never the key).
- **Credit floor.** The balance is read before each request, and the run stops if the request would leave it under `CREDIT_FLOOR`.
- **One request per scene, no retries.** After any failure it stops; fix the cause and run again (cached scenes cost nothing).
- The key is only sent as a header and is redacted from console output.

Status: the real ElevenLabs response format (endpoint `/v1/text-to-speech/{voice_id}/with-timestamps`, fields `audio_base64` and `alignment`, the balance read) is taken from documentation and was tested only against a local mock server. The mock proves the script is self-consistent; it cannot prove the real service answers that way. For the first real use run the shortest scene with `--scenes=sNN --yes`, inspect its cue sheet, and play the wav before the rest. If you build cues by hand instead, add `LEAD` to every `t0` and `t1`, prepend the same silence to the wav, and set `total` = wav length + tail.

## Credit rules (they apply to any paid TTS)
1. **Lock the script first.** A word changed after generation is paid for twice. Get a native read of non-English text before generating.
2. **Audition with free previews**, never with the real script. Shortlist from the voice library; generate at most one short line (about 120 characters) per finalist.
3. **One scene per request**, named by a hash of its inputs, so unchanged scenes are never paid for again (narrate.js does this).
4. **Cheapest risk check first:** generate only the shortest scene in the riskiest language. A wrong accent or model then costs a few hundred credits, not thousands.
5. **Ask for word timestamps in the same request.** The documentation describes the with-timestamps endpoint as billed like plain speech (not verified here). A second request just for timing could double the cost.
6. **Keep a ledger** and stop at a floor, so a loop or a typo cannot empty the account.
7. **Don't spend credits, switch voices or regenerate without the user's say-so.** When one sentence in a finished scene no longer matches the picture, offer both options: regenerate that sentence (cost in characters) or adjust the picture.
8. Standard models are described as costing about 1 credit per character and flash or turbo models about half; plans change, so verify both from the account. Check the plan's commercial-use terms before a client-facing video: that is the user's call.

## Model and voice choice
- **Confirm the model supports the language** before generating. Models differ in which languages they list. Check the model list, don't assume.
- Pick the voice per language: one voice rarely sounds natural in two languages, and both should still sound like one brand.
- Two voices at most. A second voice can mark a change of place or role, which helps the viewer follow. A third is a gimmick.
- Calm, warm, adult, mid-pace beats "announcer" for a leadership audience.
- Complex scripts (Bangla, Arabic, Devanagari): check line height and letter-spacing on screen and get a native reader before audio is paid for.

## Cue sheets and timing
- Cue sheets drive the picture: scenes render with `CUES=narration/cues/<lang>/sNN.json`, and the video length equals `total` within one frame (pictures are whole frames, so equality is within 1/fps).
- **Lead-in and tail.** `LEAD` and `TAIL` are env variables read by both `narrate.js` and `capture.js`; keep both tools on the same values. 0.8 s and 1.2 s give a slow, calm video room to breathe. In a 15 to 30 s promo they can eat a third of the length: suggest `LEAD=0.5 TAIL=0.8` (suggestions, adjust by eye). A 0.4 s crossfade also eats part of the tail.
- **Estimated timing** (`capture.js` without `CUES`: 2.5 words a second, +0.5 s per sentence) is for layout drafts only. It ran about a second long per scene against real voice. No scene built on it should ship.
- `K.at(cues, i, 'phrase')` places a beat by the phrase's character position inside its sentence. That is an estimate, good to a few tenths of a second. Tight in-sentence sync needs real word timestamps.
- `mix-join.sh` warns when the voice is longer than the picture (speech would be cut) or the picture runs more than 2 s past the voice. Crossfades shorten the joined file by `XF` seconds per join, so budget for it.

## Caption alignment check
After audio exists, transcribe it (ElevenLabs speech-to-text, or Whisper or faster-whisper) and compare the words and timing with the caption text. Captions are drawn in the page, so a mismatch means a cue edit and a re-render.

## Sound effects
Why a small vocabulary: effects that sound the same each time teach the viewer what a sound means, and a consistent set is far easier to mix than ten styles.
- Canonical names (the same in `K.sfx`, `kit-min.js` and `sfx-render.js`):

| Name | Use | Name | Use |
|---|---|---|---|
| tick | small UI step | riser | build-up; `t` is where the rise starts, `dur` its length (default 1.2 s) |
| click | press, with a faint 60 Hz thump under it | slam | heavy impact (thump plus crack) |
| pop | something appears | lock | calm low tone: "no access", safe |
| whoosh | fast movement | ping | notification, short and high |
| chime | success, three rising partials | thump | low impact, the "haptic" part |

- Tag cues in the scene: `K.sfx(t, 'pop')`, with optional extras `{gain: -3}` (dB), `{pitch: 0.8}`, `{dur: 1.5}` (riser). `capture.js` writes them to `out/motion/<scene>-<lang>.sfx.json`.
- Render with `node "$SKILL/scripts/sfx-render.js" out/motion`: one mono 48 kHz WAV per scene in `out/sfx/<scene>-<lang>.wav`, exactly the scene length, peaks below -3 dBFS (sample peak). It uses Tone.js offline in headless Chrome (`npm i tone`, which `setup.sh` does). An unknown name falls back to a soft tick with a warning. Do not compare the WAVs by hash: a few samples differ by one bit between runs.
- Honest status: the sounds are plain synthesis (sines, filtered noise) and were judged by numbers (level, timing, audibility), not by ear. Replace any of them with an ElevenLabs sound-effects result or a licensed sample saved under the same file name. Keep a licence note for every sourced sound (source, licence, attribution if required).
- Level: `mix-join.sh` adds the effects at a fixed `SFX_DB` (default -3 dB) relative to the voice file, with no ducking and no measurement. Short sounds have little energy: in one test the effects sat about 17 dB under the voice by RMS. If they feel too quiet, raise `SFX_DB` (for example `SFX_DB=0`) and decide by listening, not by the number. Raising them also lowers the voice a little, because the whole mix is normalised afterwards.
- "Haptic" feeling: video can't vibrate. A short low thump, a micro scale pulse on the target and a tiny screen shake at the same frame make an impact feel physical.
- Live scenes have no `K.sfx`; supply a WAV yourself if a click needs a sound.

## Mix and loudness (what `mix-join.sh` does)
`LANG_CODE=en SCENES="s01 s02" bash "$SKILL/scripts/mix-join.sh"`. Env: `MOTION`, `VOICE`, `SFX`, `OUT`, `XF=0.4`, `LUFS=-16`, `SFX_DB=-3`, `KEEP_WORK=1`.
1. Each scene's voice is normalised with `loudnorm` (I=-16, true peak -1.5, one pass), so scenes start at a similar level.
2. Effects are added at `SFX_DB` under that voice file.
3. The scene mix is padded or cut to exactly the picture length (counted in samples), with 50 ms edge fades. Why: a click at a cut is the cheapest audible defect to prevent.
4. Scenes are joined with 0.4 s crossfades (`xfade` for picture, `acrossfade` for sound).
5. The whole joined mix (voice plus effects) goes through a two-pass `loudnorm` to about -16 LUFS integrated with a true-peak target of -1.5 dBTP. So -16 is the loudness of the mix; the voice alone sits a little lower when effects are loud. About -16 LUFS is a common level for online video; check what the destination prefers.
6. AAC is encoded once per output file, from PCM.

Check the final numbers instead of trusting the target: `mix-join.sh` prints integrated loudness, true peak and a sync check by decoded sample count (it warns above 20 ms); `qc.sh` passes LUFS within 1.5 of -16 and true peak at or under -1 dBTP. A true peak is an estimate of the peak after reconstruction and is what matters for lossy re-encoding; the -3 dBFS from `sfx-render.js` is a sample peak, a different measure. Measuring by hand: `ffmpeg -i final.mp4 -af loudnorm=print_format=summary -f null -` and read the `Input` lines. The `Output` block previews a re-normalisation, not the file. If the true peak is over the limit, add a gentle `alimiter` to the joined audio rather than lowering everything.

If you write your own filter graph, know this: ffmpeg's `loudnorm` outputs 192 kHz audio with timestamp jumps of about 0.1 s, so anything that goes by timestamps afterwards (`atrim`, `afade`, `amix`) cuts real audio short and each crossfade pulls the next voice earlier. After `loudnorm` add `aresample=48000,asetpts=N/SR/TB`, pad with `apad=whole_dur=<picture seconds>`, and judge sync by decoded sample counts, not container durations. The script does this; an earlier version did not and the voice drifted early by about 0.09 s per join.

## Music
Optional and a licensing decision for the user. Free music sites have mixed licences; read each one. The mix script has no music input: a bed would be added in your own ffmpeg step, ducked under the voice with `sidechaincompress` so it stays quiet enough for the voice to hold its loudness. Some briefs say "no music, effects only": follow that, and pace to the voice and the effect cues. Untested.

## Tools you may already have
ElevenLabs skills (text-to-speech, sound-effects, music, speech-to-text, dubbing, voice-isolator) may be installed as `elevenlabs:*`. Dubbing can localise a finished video, but narration-led timing is usually better when the picture is built to the voice. ffmpeg needs `loudnorm`, `amix`, `acrossfade`, `xfade`; `preflight.sh` checks.
