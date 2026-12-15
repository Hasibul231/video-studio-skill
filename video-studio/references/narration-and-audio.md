# Narration, sound effects and the mix

Contents: narrate.js, credit rules, model and voice choice, two voices and switches, soothing and confident voices, directing an energetic human voice, voice from the ElevenLabs plugin (no key) and word alignment, cue sheets and timing, caption alignment, sound effects and animation feedback, mix and loudness, music, tools you may have.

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

### Voice for each type of video
Choose the voice from the video's job, then confirm it by ear. Search the library by the words below, shortlist three, and listen to the free previews. Rates are words a second while speaking (see `pacing-and-flow.md`). Stability is the ElevenLabs setting: lower means more expressive, higher means steadier; these are starting points, not measured results.

| Video type | Voice qualities to search for | Pace | Stability to start | Delivery |
|---|---|---|---|---|
| Leadership pitch, trust and decisions | mature, warm, steady, authoritative, calm | 1.8 to 2.2 | 0.6 to 0.75 | no tags; short sentences; full stops as breaths |
| Energetic promo or launch | bright, confident, energetic, promo or advertisement, crisp | 2.2 to 2.7 | 0.35 to 0.5 | one tag at the opener at most; stressed last word per scene |
| Product walkthrough or tutorial | clear, friendly, neutral, explainer or tutorial | 2.0 to 2.3 | 0.6 to 0.7 | plain verbs; name each click once |
| Technical briefing for engineers | plain, neutral, unhurried | 1.9 to 2.2 | 0.65 to 0.8 | exact terms; no emotional tags |
| Social or short explainer | conversational, relaxed, friendly | 2.2 to 2.5 | 0.4 to 0.55 | a conversational tone; under 45 s |

- **Two voices by default** (a narrator and one role voice), **three at most**, and a switch only at a story beat that changes place or role. One voice is fine for a walkthrough or a silent-style video. See "Two voices, and when to switch them" below.
- **Languages:** confirm the model supports the language before generating. A bilingual video uses one voice family for both languages if the library offers it; otherwise two voices that sound like the same brand.
- **Sounding human:** choose a voice whose preview has natural breath and intonation. Avoid any voice that sounds like an announcement or a news reader for a conversational video, and any voice that sounds sales-driven for a leadership audience.
- **Audition cheaply:** previews are free. Do not generate test lines to audition unless the user asks, and then only one short line per finalist.

### Two voices, and when to switch them
Why two: one voice all the way through can make a long video feel flat, while a second voice at a story beat gives the ear a reason to stay. Two is the default. Three is the limit, and only when a third role is real (for example a customer, an expert and the narrator).
- **Roles, not decoration.** The first voice is the narrator who carries the story. The second voice takes a different role in the story: the person with the problem, the customer's words, or the answer from the team. Never switch voices to add energy.
- **Pair by contrast, not by copying.** Pick a male and a female voice of the same brand family (same tone, similar pace, similar loudness), so the switch reads as a change of speaker and not of product.
- **Switch only at story beats**, once or twice in a 60-second video and about three times in a 5-minute one. Put the switch in a pause (`stitch-voices.py` places it in the middle of the gap), and pair it with a visual change and a sound cue on the same frame.
- **Never switch mid-sentence or within two sentences of the last switch.**
- **Level each voice to the same loudness** (the stitch tool does this), so the switch does not jump in volume.
- **Generate each voice part as its own file, approved as part of the same script** (the approval gate applies to every part). Use `scripts/stitch-voices.py` with a manifest listing each part, its voice and its exact text. It returns word cues and the switch times, so the picture can follow them.

### Voices that soothe and convince
Viewers keep listening to a voice that is steady, warm and sure of itself, and they trust a voice that does not rush or shout. Search the library for these qualities, shortlist three per role, and listen to previews:
- **For the narrator:** confident, warm, steady, reassuring, "soothing" or "calm authority". Low to mid stability (0.5 to 0.7) so it sounds like a person, not a readout.
- **For the second voice:** clear, friendly, bright but not sharp, with a confident lift at the end of a point. Keep it at the same pace as the narrator.
- **Avoid:** voices that sound like an advert for a pitch, a news reader for an intimate story, or a whisper-soft voice for a claim the viewer must trust.
- **Confidence comes from the script as much as the voice:** short declarative sentences, one claim per sentence, no hedging words in a row.

### Model
- `eleven_v4` accepts inline tags (`[excited]`, `[confident]`, `[short pause]`) and handled Bengali and English in the tested runs.
- Pick a different model only after checking the model list for the language and the feature you need.


- **Confirm the model supports the language** before generating. Models differ in which languages they list. Check the model list, don't assume.
- Pick the voice per language: one voice rarely sounds natural in two languages, and both should still sound like one brand.
- Two voices by default, three at most (a third only for a real third role). A second voice marks a change of place or role and removes the dullness of one tone for a long time. A switch with no story reason is a gimmick.
- Calm, warm, adult, mid-pace beats "announcer" for a leadership audience.
- Complex scripts (Bangla, Arabic, Devanagari): check line height and letter-spacing on screen and get a native reader before audio is paid for.

## Directing a human, energetic voice
A stand-in voice (`say`) reads like a machine, and a viewer decides in two seconds whether to keep watching. For a promo or explainer, use a real neural voice and direct it:
- **Pick for the brief, by ear.** Search the voice library by use case (advertisement, social media, narration), a short list of 3 to 4, and listen to the free previews before spending anything. Look for the words the library uses: "energetic", "confident", "crisp articulation", "bright". A deep calm narrator suits a leadership pitch; a bright mid-register voice suits a 45 s promo. One voice per video (two at most, and only to mark a change of place or role).
- **Write for the ear.** Short sentences. A question or a fragment now and then ("And silent clips? Nobody gets them."). Numbers and symbols as words. A full stop is a breath; a comma is a half-breath; "Every. Single. Time." forces three hits. Never rely on capitals to shout.
- **Direct with tags where the model supports them.** `eleven_v4` accepts inline tags such as `[excited]`, `[confident]` and `[short pause]` at the start of a line or sentence; a tag is an instruction, not text. Use one tag per scene opener at most, then listen for any tag read aloud as a word (a failure you can only catch by transcribing the result: `align-words.py` reports unmatched words). Older models ignore tags or speak them.
- **Energy comes from pace and contrast, not volume.** About 2.4 to 2.9 words a second suits a promo; leadership pitches stay near 2.0. Alternate short punchy lines with one longer line, and end each scene on a stressed word.
- **A human voice is not a flat one.** Keep stability low to mid, never maximum, so intonation moves. Do not add compression or EQ to hide the voice; level it (one pass to -16 LUFS), pad it, and let the picture follow its natural timing.
- **Never retime the voice to fit the picture** (no stretching, no cutting pauses): the picture follows the voice.

## Voice from the ElevenLabs plugin (no API key) and word alignment
When the ElevenLabs plugin/MCP is signed in, speech is generated by its tool (`creative_generate_speech`: `model_id`, `voice_id` from `creative_list_voices`, `generations_count: 1`, one scene per call, never retried because a retry bills again). It returns while the take is still generating; fetch the finished file with `creative_get_generations` (a `full_res_url` or `preview_url` for the mp3) and download it into `narration/el/sNN.mp3`. It returns no timestamps, so align afterwards:
```
pip install faster-whisper          # in a virtualenv; Python 3.10+ recommended
python scripts/align-words.py narration/scenes.json narration/el narration [--lang en] [--lead 0.5] [--tail 0.8]
```
`align-words.py` transcribes each scene mp3 with faster-whisper (audio is decoded by ffmpeg, so no PyAV dependency), matches the heard words to the script words, and writes `narration/final/<lang>/sNN.wav` (levelled to -16 LUFS, with lead-in and tail) and `narration/cues/<lang>/sNN.json` with `sent` AND `words` (per-word `t0`/`t1`; `est: true` marks a word the recogniser missed and was interpolated). Use the `words` array to land a visual on the exact stressed word. It never cuts or stretches the voice. Tested on English with `base.en`; for other languages use a multilingual model (`--model small`) and check the result, since this was not tested on non-Latin scripts. Keep a ledger of the characters you spend (`narration/LEDGER.md`), because the plugin does not stop at a floor for you.

## Cue sheets and timing
- Pace and pause limits, scene starts and ends, and the checker: `references/pacing-and-flow.md`. Run `scripts/pace-check.js` on every cue folder before building pictures.
- Cue sheets drive the picture: scenes render with `CUES=narration/cues/<lang>/sNN.json`, and the video length equals `total` within one frame (pictures are whole frames, so equality is within 1/fps).
- **Lead-in and tail.** `LEAD` and `TAIL` are read by both `narrate.js` and `capture.js` from the environment, else from `project.json` (the brief), else 0.8 and 1.2, so both tools stay on the same values even if `. ./env.sh` was not sourced. 0.8 s and 1.2 s give a slow, calm video room to breathe. In a 15 to 30 s promo they can eat a third of the length: suggest `LEAD=0.5 TAIL=0.8` (suggestions, adjust by eye). A 0.4 s crossfade also eats part of the tail.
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
| whoosh | fast movement, soft | ping | notification, short and high |
| chime | success, three rising partials | thump | low impact, the "haptic" part |
| hit | punchy impact for a text or object slam (body plus crack) | whip | very fast swipe or whip-pan |
| sparkle | rising glints on a payoff or reveal | type | one key tick; use several with `pitch` 0.9 to 1.2 while text builds |
| boom | deep drop for the big moment | swell | soft rise to a beat; `t` is where it starts, `dur` its length |
| snap | finger snap, a crisp accent | sweepdown | descending glide: rewind, glitch, "falling apart" |
- Tag cues in the scene: `K.sfx(t, 'pop')`, with optional extras `{gain: -3}` (dB), `{pitch: 0.8}`, `{dur: 1.5}` (riser, swell) and `{haptic: true}` (a short 62 Hz press under the sound, for impacts and landings). `capture.js` writes them to `out/motion/<scene>-<lang>.sfx.json`.
- Render with `node "$SKILL/scripts/sfx-render.js" out/motion`: one mono 48 kHz WAV per scene in `out/sfx/<scene>-<lang>.wav`, exactly the scene length, peaks below -3 dBFS (sample peak). It uses Tone.js offline in headless Chrome (`npm i tone`, which `setup.sh` does). An unknown name falls back to a soft tick with a warning. Do not compare the WAVs by hash: a few samples differ by one bit between runs.

### Animation sound feedback (every movement has a matching sound)
Why: a motion with no sound feels weightless, and a sound with no motion feels broken. When both land on the same frame the viewer reads "that was a real object". Pair them by kind of movement, and put the cue on the frame of the visual event, not on the start of the tween:

| Movement | Sound | Options |
|---|---|---|
| Big word or object slams in | `hit` or `slam` | `haptic: true`; `pitch` 0.8 for heavier |
| Fast swipe, whip-pan, wipe | `whip` (fast) or `whoosh` (slow) | `gain: -3` under the voice |
| Text builds letter by letter | `type` per letter or per word | alternate `pitch` 0.9 / 1.2, not every letter |
| Something pops into place | `pop` | `pitch` 1.2 for small, 0.9 for large |
| List item stamps in | `tick` or `ping` | rise `pitch` for each item |
| Build-up to a beat | `riser` or `swell` | start `t` = beat time - `dur` |
| Payoff, success, check | `chime` or `sparkle` | after the visual lands, +0.05 s |
| Falling apart, glitch, rewind | `sweepdown` | with `click` for scratchy detail |
| The big moment (scene hit) | `boom` | `haptic: true`, once per video or two |

Rules that kept it clean: roughly one cue per visual event; never more than three cues inside 0.1 s; no sound on a decorative drift or a parallax; leave a quiet beat before the biggest hit; and keep the voice dominant (measure the effects against the voice, see Level below).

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
