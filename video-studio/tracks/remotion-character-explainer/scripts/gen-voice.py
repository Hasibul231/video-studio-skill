#!/usr/bin/env python3
"""Optional: re-voice the narration with two Microsoft Edge neural voices and fit each scene into its window on the timeline.

  narrator (text outside quotes)  -> narrator voice
  quoted speech (inside “ ”)      -> quote voice

  python gen-voice.py [--project DIR] [--script script_vo.json] [--timeline src/config/timeline.ts]
                      [--narrator bn-BD-NabanitaNeural] [--quote bn-BD-PradeepNeural] [--yes-send-text]

THIS SENDS THE NARRATION TEXT TO AN ONLINE SERVICE. It uses the unofficial `edge-tts` client for Microsoft's Edge read-aloud
voices. Without --yes-send-text the script only prints the plan (scenes, characters, voices, what would leave this machine)
and exits with code 2. The user must say yes to that exact upload in chat first. Check the service's current terms for
commercial use before shipping a video made with it: that was not checked when this script was written.

The script needs, besides ffmpeg on PATH:  pip install edge-tts numpy
Inputs (relative to --project, default the current folder):
  script_vo.json         [[line, line, ...], ...]  one list of lines per scene, in scene order (quotes in “ ”)
  src/config/timeline.ts SCENE_DEFS ({id, title, start}) and VOICE_SECONDS, read with a regular expression
Output: public/audio/voice.mp3. The file that was there is kept as voice-original.mp3 (first time only) and voice-prev.mp3 (every time).
Each scene is generated as one block and time-fitted (atempo 0.88 to 1.35) into [scene start + 0.2, next start - 0.45], so scene cuts and cues stay.
"""
import argparse, asyncio, json, os, re, shutil, subprocess, sys, tempfile, wave

ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
ap.add_argument('--project', default='.')
ap.add_argument('--script', default='script_vo.json')
ap.add_argument('--timeline', default='src/config/timeline.ts')
ap.add_argument('--narrator', default='bn-BD-NabanitaNeural')
ap.add_argument('--quote', default='bn-BD-PradeepNeural')
ap.add_argument('--yes-send-text', action='store_true', help='confirm that the narration text may be sent to the online voice service')
a = ap.parse_args()

ROOT = os.path.abspath(a.project)
SR = 44100


def need(path, what):
    if not os.path.isfile(path):
        sys.exit(f'missing {what}: {path}')
    return path


tl = open(need(os.path.join(ROOT, a.timeline), 'timeline file'), encoding='utf8').read()
starts = [float(x) for x in re.findall(r"start:\s*([\d.]+)\s*\}", tl)]
m = re.search(r"VOICE_SECONDS\s*=\s*([\d.]+)", tl)
if not m:
    sys.exit('could not find VOICE_SECONDS in the timeline file')
TOTAL = float(m.group(1))
scenes = json.load(open(need(os.path.join(ROOT, a.script), 'script file'), encoding='utf8'))
if not starts:
    sys.exit('no scene starts found in the timeline file (expected lines like {id: \'s01\', title: \'...\', start: 0})')
if len(starts) != len(scenes):
    sys.exit(f'the timeline has {len(starts)} scenes but {a.script} has {len(scenes)}: they must match one to one')
ends = starts[1:] + [TOTAL]
bad = [i + 1 for i in range(len(starts)) if ends[i] - starts[i] < 1.0 or (i and starts[i] <= starts[i - 1])]
if bad:
    sys.exit(f'scene starts must increase and every scene needs at least 1 s before VOICE_SECONDS={TOTAL}: check scenes {bad}')


def segments(lines):
    """split a scene's lines into [(voice, text)] on “ ” quotes"""
    text = ' '.join(lines)
    text = text.replace('“', '\u0001“').replace('”', '”\u0001')
    out = []
    for part in text.split('\u0001'):
        part = part.strip()
        if not part:
            continue
        quoted = part.startswith('“')
        part = part.strip('“”').strip()
        if part:
            out.append((a.quote if quoted else a.narrator, part))
    return out


plan = [segments(lines) for lines in scenes]
chars = sum(len(t) for segs in plan for _, t in segs)
print(f'{len(plan)} scenes, {sum(len(s) for s in plan)} text blocks, {chars} characters, narrator {a.narrator}, quotes {a.quote}, length {TOTAL:.2f} s')
if not a.yes_send_text:
    print('\nNOTHING WAS SENT. Running this for real uploads all of the text above to an online text-to-speech service (the unofficial edge-tts client).')
    print('Ask the user for a yes to that exact step, then run again with --yes-send-text.')
    sys.exit(2)

try:
    import numpy as np
    import edge_tts
except ImportError as e:
    sys.exit(f'missing Python package ({e.name}). Install:  pip install edge-tts numpy')

TMP = tempfile.mkdtemp(prefix='gen-voice-')


def run(cmd):
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


async def synth(voice, text, path):
    for attempt in range(4):
        try:
            await edge_tts.Communicate(text, voice, rate='+0%').save(path)
            return
        except Exception:  # network hiccup
            if attempt == 3:
                raise
            await asyncio.sleep(2)


def load(path):
    with wave.open(path) as w:
        return np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768


def save(path, arr):
    with wave.open(path, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((np.clip(arr, -1, 1) * 32767).astype(np.int16).tobytes())


async def main():
    mix = np.zeros(int((TOTAL + 1) * SR), dtype=np.float32)
    report = []
    for si, segs in enumerate(plan):
        parts = []
        for k, (voice, text) in enumerate(segs):
            mp3 = os.path.join(TMP, f's{si+1:02d}_{k}.mp3')
            await synth(voice, text, mp3)
            wav = os.path.join(TMP, f's{si+1:02d}_{k}.wav')
            # mono 44.1k, trim silence at both ends, level each clip to the same loudness so the two voices match
            run(['ffmpeg', '-y', '-i', mp3, '-ac', '1', '-ar', str(SR), '-af',
                 'silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.05,areverse,'
                 'silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.05,areverse,'
                 'loudnorm=I=-17:TP=-2:LRA=7', wav])
            parts.append(load(wav))
        if not parts:
            report.append((si + 1, 0, 0, 1, 0, 0)); continue
        gap = np.zeros(int(0.32 * SR), dtype=np.float32)
        block = parts[0]
        for p in parts[1:]:
            block = np.concatenate([block, gap, p])
        dur = len(block) / SR
        t0, t1 = starts[si] + 0.2, ends[si] - 0.45
        win = t1 - t0
        ratio = min(1.35, max(0.88, dur / win))  # >1 speeds up, <1 slows down slightly
        if abs(ratio - 1) > 0.02:
            src = os.path.join(TMP, f'blk{si}.wav'); dst = os.path.join(TMP, f'blk{si}_t.wav')
            save(src, block)
            run(['ffmpeg', '-y', '-i', src, '-af', f'atempo={ratio:.4f}', dst])
            block = load(dst)
        s0 = int(t0 * SR)
        room = len(mix) - s0
        if len(block) > room:
            print(f'warning: scene {si+1} is {len(block)/SR:.1f} s after fitting and runs past the end of the voice; it is cut')
            block = block[:room]
        mix[s0:s0 + len(block)] += block
        report.append((si + 1, round(dur, 2), round(win, 2), round(ratio, 2), round(len(block) / SR, 2), len(segs)))
        if dur / win > 1.35:
            print(f'warning: scene {si+1}: speech is {dur:.1f} s for a {win:.1f} s window even at 1.35x; shorten the text or move the scene cut')
    mix = mix[: int(TOTAL * SR)]
    save(os.path.join(TMP, 'mix.wav'), mix)
    out = os.path.join(ROOT, 'public/audio/voice.mp3')
    os.makedirs(os.path.dirname(out), exist_ok=True)
    if os.path.exists(out):
        orig = os.path.join(ROOT, 'public/audio/voice-original.mp3')
        if not os.path.exists(orig):
            shutil.copy(out, orig)
        shutil.copy(out, os.path.join(ROOT, 'public/audio/voice-prev.mp3'))
    run(['ffmpeg', '-y', '-i', os.path.join(TMP, 'mix.wav'), '-af', 'loudnorm=I=-17:TP=-1.5:LRA=9', '-ar', '44100', '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '192k', out])
    print('scene  tts_s  window_s  atempo  placed_s  segments')
    for r in report:
        print(*r, sep='\t')
    print(f'wrote {out}. Nobody has listened to it: check by ear before shipping.')


try:
    asyncio.run(main())
finally:
    shutil.rmtree(TMP, ignore_errors=True)
