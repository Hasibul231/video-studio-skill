"""Re-voice the narration with two Microsoft Edge neural Bangla voices.

  narrator (text outside quotes)  -> female  bn-BD-NabanitaNeural
  quoted speech (inside “ ”)      -> male    bn-BD-PradeepNeural

Each scene is generated as one block and time-fitted into the scene's window on the master timeline
(the scene start comes from src/config/timeline.ts), so every cue and scene cut stays where it was.

usage: python tools/gen-voice.py            (needs: pip install edge-tts ; ffmpeg on PATH)
output: public/audio/voice.mp3  (the previous file is kept once as public/audio/voice-original.mp3)
"""
import asyncio, json, os, re, shutil, subprocess, sys, wave
import numpy as np
import edge_tts

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TMP = os.path.join(os.environ.get('TEMP', ROOT), 'harmonix-voice')
os.makedirs(TMP, exist_ok=True)
SR = 44100
FEMALE, MALE = 'bn-BD-NabanitaNeural', 'bn-BD-PradeepNeural'
TOTAL = 195.396

tl = open(os.path.join(ROOT, 'src/config/timeline.ts'), encoding='utf8').read()
starts = [float(x) for x in re.findall(r"start: ([\d.]+)\}", tl)]
assert len(starts) == 25, len(starts)
ends = starts[1:] + [TOTAL]
scenes = json.load(open(os.path.join(ROOT, 'script_vo.json'), encoding='utf8'))
assert len(scenes) == 25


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
            out.append((MALE if quoted else FEMALE, part))
    return out


def run(cmd):
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


async def synth(voice, text, path):
    if os.path.exists(path):
        return
    for attempt in range(4):
        try:
            await edge_tts.Communicate(text, voice, rate='+0%').save(path)
            return
        except Exception as e:  # network hiccup
            if attempt == 3:
                raise
            await asyncio.sleep(2)


def load(path):
    with wave.open(path) as w:
        return np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768


def save(path, a):
    with wave.open(path, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((np.clip(a, -1, 1) * 32767).astype(np.int16).tobytes())


async def main():
    mix = np.zeros(int((TOTAL + 1) * SR), dtype=np.float32)
    report = []
    for si, lines in enumerate(scenes):
        segs = segments(lines)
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
        placed = len(block) / SR
        s0 = int(t0 * SR)
        mix[s0:s0 + len(block)] += block[:len(mix) - s0]
        report.append((si + 1, round(dur, 2), round(win, 2), round(ratio, 2), round(placed, 2), len(segs)))
    # overall level close to the original voice (mean ~ -16 dB, peak below -1 dB)
    mix = mix[: int(TOTAL * SR)]
    save(os.path.join(TMP, 'mix.wav'), mix)
    out = os.path.join(ROOT, 'public/audio/voice.mp3')
    bak = os.path.join(ROOT, 'public/audio/voice-original.mp3')
    if not os.path.exists(bak):
        shutil.copy(out, bak)
    run(['ffmpeg', '-y', '-i', os.path.join(TMP, 'mix.wav'), '-af', 'loudnorm=I=-17:TP=-1.5:LRA=9', '-ar', '44100', '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '192k', out])
    print('scene  tts_s  window_s  atempo  placed_s  segments')
    for r in report:
        print(*r, sep='\t')


asyncio.run(main())
