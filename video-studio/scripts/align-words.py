#!/usr/bin/env python3
"""Word-level timing for narration audio, matched to the script text.

  align-words.py <scenes.json> <audio-dir> <out-dir> [--lang en] [--lead 0.4] [--tail 0.7] [--lufs -16]

For every scene sNN (scene number = index+1 in scenes.json) it reads <audio-dir>/sNN.mp3 (or .wav),
transcribes it with faster-whisper (word timestamps), matches the recognised words to the words of the script
text, and writes
  <out-dir>/final/<lang>/sNN.wav   levelled to LUFS, LEAD seconds of silence before the first word, TAIL after the last
  <out-dir>/cues/<lang>/sNN.json   {"sent":[{"text","t0","t1"}], "words":[{"w","t0","t1"}], "total":seconds}
The voice keeps its own natural timing: nothing is cut or stretched. Needs: pip install faster-whisper (and ffmpeg). Audio is decoded by ffmpeg, so a PyAV mismatch does not matter.
Words are matched by sequence, so a mis-heard word is placed by interpolation between its neighbours (flagged "est").
"""
import sys, os, re, json, subprocess, difflib, argparse

ap = argparse.ArgumentParser()
ap.add_argument('scenes'); ap.add_argument('audio'); ap.add_argument('out')
ap.add_argument('--lang', default='en'); ap.add_argument('--lead', type=float, default=0.4)
ap.add_argument('--tail', type=float, default=0.7); ap.add_argument('--lufs', type=float, default=-16)
ap.add_argument('--model', default='base.en')
a = ap.parse_args()

from faster_whisper import WhisperModel
model = WhisperModel(a.model, device='cpu', compute_type='int8')
scenes = json.load(open(a.scenes, encoding='utf-8'))
norm = lambda w: re.sub(r"[^\w']", '', w.lower())
def run(*c): return subprocess.run(c, check=True, capture_output=True, text=True)
def dur(f): return float(run('ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f).stdout)

os.makedirs(f'{a.out}/final/{a.lang}', exist_ok=True); os.makedirs(f'{a.out}/cues/{a.lang}', exist_ok=True)
for i, sc in enumerate(scenes, 1):
    name = f's{i:02d}'
    src = next((f'{a.audio}/{name}{e}' for e in ('.mp3', '.wav') if os.path.exists(f'{a.audio}/{name}{e}')), None)
    if not src: print('skip', name); continue
    text = sc[a.lang]
    sents = [s for s in re.split(r'(?<=[.?!])\s+', text.strip()) if s]
    script_words = [(si, w) for si, s in enumerate(sents) for w in s.split()]
    import numpy as np
    pcm = subprocess.run(['ffmpeg','-v','error','-i',src,'-f','f32le','-ac','1','-ar','16000','-'],check=True,capture_output=True).stdout
    audio = np.frombuffer(pcm, dtype=np.float32)
    segs, _ = model.transcribe(audio, language=a.lang, word_timestamps=True, beam_size=5)
    heard = [(norm(w.word), w.start, w.end) for s in segs for w in s.words if norm(w.word)]
    sw = [norm(w) for _, w in script_words]
    sm = difflib.SequenceMatcher(a=sw, b=[h[0] for h in heard], autojunk=False)
    t = [None] * len(sw)
    for blk in sm.get_matching_blocks():
        for k in range(blk.size): t[blk.a + k] = (heard[blk.b + k][1], heard[blk.b + k][2], False)
    # interpolate script words the recogniser missed
    d = dur(src)
    for k in range(len(sw)):
        if t[k] is None:
            lo = next((j for j in range(k - 1, -1, -1) if t[j]), None); hi = next((j for j in range(k + 1, len(sw)) if t[j]), None)
            t0 = t[lo][1] if lo is not None else 0.0; t1 = t[hi][0] if hi is not None else d
            gap = [j for j in range(k, len(sw)) if t[j] is None and (hi is None or j < hi)]
            n = len(gap); idx = gap.index(k)
            t[k] = (t0 + (t1 - t0) * idx / n, t0 + (t1 - t0) * (idx + 1) / n, True)
    # level, pad, fade
    m = run('ffmpeg', '-hide_banner', '-nostats', '-i', src, '-af', 'ebur128=peak=true', '-f', 'null', '-').stderr
    lufs = float(re.findall(r'I:\s+(-?[\d.]+) LUFS', m)[-1]); gain = a.lufs - lufs
    total = a.lead + d + a.tail
    wav = f'{a.out}/final/{a.lang}/{name}.wav'
    run('ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-i', src, '-ar', '44100', '-ac', '1', '-af',
        f'volume={gain:.2f}dB,alimiter=limit=0.84:level=disabled,afade=t=in:d=0.04,afade=t=out:st={d-0.12:.3f}:d=0.12,adelay={int(a.lead*1000)}:all=1,apad=whole_dur={total:.3f}', wav)
    words = [{'w': w, 't0': round(a.lead + t[k][0], 3), 't1': round(a.lead + t[k][1], 3), **({'est': True} if t[k][2] else {})} for k, (_, w) in enumerate(script_words)]
    sent = []
    for si, s in enumerate(sents):
        ws = [words[k] for k, (j, _) in enumerate(script_words) if j == si]
        sent.append({'text': s, 't0': ws[0]['t0'], 't1': ws[-1]['t1']})
    json.dump({'sent': sent, 'words': words, 'total': round(total, 3)}, open(f'{a.out}/cues/{a.lang}/{name}.json', 'w'), indent=1)
    miss = sum(1 for x in words if x.get('est'))
    print(f'{name}: {d:.2f}s voice, {len(words)} words, {miss} interpolated, gain {gain:+.1f} dB -> total {total:.2f}s')
