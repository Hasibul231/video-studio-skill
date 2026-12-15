#!/usr/bin/env python3
"""Stitch one scene from several voice parts (two voices preferred, three at most), with word-level cues.

  python3 stitch-voices.py <manifest.json> [--lang en] [--model base.en] [--lufs -16] [--out narration]

manifest.json (times in seconds):
  {
    "scene": "s03", "lead": 0.4, "tail": 0.7, "gap": 0.5,
    "parts": [
      {"audio": "narration/el/s03a.mp3", "voice": "male",   "text": "First sentence. Second sentence."},
      {"audio": "narration/el/s03b.mp3", "voice": "female", "text": "Third sentence."}
    ]
  }

Writes  <out>/final/<lang>/<scene>.wav   (mono 44.1 kHz; every part levelled to the same loudness, so a switch
                                          does not jump in volume; quiet lead-in, `gap` between parts, quiet tail)
        <out>/cues/<lang>/<scene>.json   {"sent":[{"text","t0","t1","voice"}],
                                          "words":[{"w","t0","t1","voice"[,"est":true]}],
                                          "switches":[{"t","from","to"}], "voices":[...], "total"}
A switch is placed in the middle of the pause between two parts. Use it for the pattern interrupt on that frame
(a sound cue and a visual change), never in the middle of a sentence.

Rules this tool enforces: at most 3 distinct voices (2 is preferred; a warning is printed for 3); every part must
have text; parts are joined in manifest order. Words are placed by sequence matching against the script text, so
a word the recogniser missed is interpolated and marked "est". Needs ffmpeg, ffprobe and faster-whisper.
Nothing here calls any voice service: the audio files must already exist (for example downloaded after an approved
generation, see references/narration-and-audio.md).
"""
import sys, os, re, json, subprocess, difflib, argparse

ap = argparse.ArgumentParser()
ap.add_argument('manifest')
ap.add_argument('--lang', default='en')
ap.add_argument('--model', default='base.en')
ap.add_argument('--lufs', type=float, default=-16)
ap.add_argument('--out', default='narration')
ap.add_argument('--scenes', default='narration/scenes.json', help='script file; the parts must add up to this scene text (skipped if the file is missing)')
ap.add_argument('--index', type=int, help='scene position (1-based) in --scenes; default: taken from the scene name, s03 = 3')
a = ap.parse_args()

man = json.load(open(a.manifest, encoding='utf-8'))
parts = man['parts']
lead, tail, gap = float(man.get('lead', 0.4)), float(man.get('tail', 0.7)), float(man.get('gap', 0.5))
scene = man['scene']
voices = []
for p in parts:
    if not p.get('text', '').strip(): sys.exit(f"part {p.get('audio')}: text is empty")
    if p['voice'] not in voices: voices.append(p['voice'])
if len(voices) > 3: sys.exit(f'{len(voices)} voices: the limit is 3 (two is preferred)')
if len(voices) == 3: print('warning: three voices; two is preferred. Keep the third only if it marks a real change of role.')
if not parts: sys.exit('no parts')
# the parts must add up to the approved script text, or a paid take could drift from what was approved
if os.path.exists(a.scenes):
    try:
        sc = json.load(open(a.scenes, encoding='utf-8')); idx = (a.index or int(re.sub(r'\D', '', scene) or 0)) - 1
        want = sc[idx][a.lang] if 0 <= idx < len(sc) and isinstance(sc[idx], dict) and a.lang in sc[idx] else None
    except Exception: want = None
    if want is not None:
        flat = lambda t: re.sub(r'[^\w]+', ' ', t.lower()).split()
        got, exp = flat(' '.join(p['text'] for p in parts)), flat(want)
        if got != exp: sys.exit(f'the parts do not add up to {a.scenes} scene {idx + 1} ({a.lang}): parts have {len(got)} words, script has {len(exp)}. Fix the manifest or re-approve the script.')
        print(f'parts match the script text of scene {idx + 1} ({len(exp)} words)')

def run(*c): return subprocess.run(c, check=True, capture_output=True, text=True)
def dur(f): return float(run('ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f).stdout)
def lufs(f):
    m = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', f, '-af', 'ebur128=peak=true', '-f', 'null', '-'],
                       capture_output=True, text=True).stderr
    return float(re.findall(r'I:\s+(-?[\d.]+) LUFS', m)[-1])
norm = lambda w: re.sub(r"[^\w']", '', w.lower())

from faster_whisper import WhisperModel
import numpy as np
model = WhisperModel(a.model, device='cpu', compute_type='int8')
os.makedirs(f'{a.out}/final/{a.lang}', exist_ok=True); os.makedirs(f'{a.out}/cues/{a.lang}', exist_ok=True)
tmp = os.path.join(a.out, '.stitch-tmp'); os.makedirs(tmp, exist_ok=True)

seq = []          # list of (file, duration) in playing order, including silences
words, sent = [], []  # words: dict per word; sent: dict per sentence
switches = []
t_cursor = 0.0
seq.append((None, lead)); t_cursor += lead
prev_voice = None

for pi, p in enumerate(parts):
    src = p['audio']
    if not os.path.exists(src): sys.exit(f'missing audio: {src}')
    # level this part to the target loudness
    wav = os.path.join(tmp, f'part{pi}.wav')
    g = a.lufs - lufs(src)
    run('ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-i', src, '-ar', '44100', '-ac', '1',
        '-af', f'volume={g:.2f}dB,alimiter=limit=0.84:level=disabled,afade=t=in:d=0.04,afade=t=out:st={max(0.0, dur(src)-0.12):.3f}:d=0.12', wav)
    d = dur(wav)
    # word timings for this part
    pcm = subprocess.run(['ffmpeg', '-v', 'error', '-i', wav, '-f', 'f32le', '-ac', '1', '-ar', '16000', '-'],
                         check=True, capture_output=True).stdout
    segs, _ = model.transcribe(np.frombuffer(pcm, dtype=np.float32), language=a.lang, word_timestamps=True, beam_size=5)
    heard = [(norm(w.word), w.start, w.end) for s in segs for w in s.words if norm(w.word)]
    sents = [s for s in re.split(r'(?<=[.?!।])\s+', p['text'].strip()) if s]
    sw = [(si, w) for si, s in enumerate(sents) for w in s.split()]
    sm = difflib.SequenceMatcher(a=[norm(w) for _, w in sw], b=[h[0] for h in heard], autojunk=False)
    t = [None] * len(sw)
    for blk in sm.get_matching_blocks():
        for k in range(blk.size): t[blk.a + k] = (heard[blk.b + k][1], heard[blk.b + k][2], False)
    for k in range(len(sw)):
        if t[k] is None:
            lo = next((j for j in range(k - 1, -1, -1) if t[j]), None); hi = next((j for j in range(k + 1, len(sw)) if t[j]), None)
            t0 = t[lo][1] if lo is not None else 0.0; t1 = t[hi][0] if hi is not None else d
            gp = [j for j in range(k, len(sw)) if t[j] is None and (hi is None or j < hi)]
            idx = gp.index(k); n = len(gp)
            t[k] = (t0 + (t1 - t0) * idx / n, t0 + (t1 - t0) * (idx + 1) / n, True)
    # switch marker: the middle of the pause before this part
    if prev_voice is not None and p['voice'] != prev_voice:
        switches.append({'t': round(t_cursor - gap / 2, 3), 'from': prev_voice, 'to': p['voice']})
    for k, (si, w) in enumerate(sw):
        e = {'w': w, 't0': round(t_cursor + t[k][0], 3), 't1': round(t_cursor + t[k][1], 3), 'voice': p['voice']}
        if t[k][2]: e['est'] = True
        words.append(e)
    # sentence records for this part
    for si, s in enumerate(sents):
        ks = [i for i, (j, _) in enumerate(sw) if j == si]
        if not ks: continue
        sent.append({'text': s, 't0': round(t_cursor + t[ks[0]][0], 3), 't1': round(t_cursor + t[ks[-1]][1], 3), 'voice': p['voice']})
    seq.append((wav, d)); t_cursor += d; prev_voice = p['voice']
    if pi < len(parts) - 1:
        seq.append((None, gap)); t_cursor += gap

seq.append((None, tail)); t_cursor += tail
total = round(t_cursor, 3)

word_list = words

# join: concat list with silences made on the fly
lst = os.path.join(tmp, 'list.txt'); sil = {}
with open(lst, 'w') as f:
    for k, (fn, dd) in enumerate(seq):
        if fn is None:
            sf = os.path.join(tmp, f'sil{k}.wav')
            run('ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=mono', '-t', f'{dd:.3f}', sf)
            fn = sf
        f.write(f"file '{os.path.abspath(fn)}'\n")
out_wav = f'{a.out}/final/{a.lang}/{scene}.wav'
run('ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', lst, '-ar', '44100', '-ac', '1', out_wav)
real = dur(out_wav)
if abs(real - total) > 0.05: print(f'warning: joined length {real:.3f} s differs from the cue total {total:.3f} s')

json.dump({'sent': sent, 'words': word_list, 'switches': switches, 'voices': voices, 'total': total},
          open(f'{a.out}/cues/{a.lang}/{scene}.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
est = sum(1 for w in word_list if w.get('est'))
print(f'{scene}: {len(parts)} parts, voices {voices}, {len(switches)} switch(es) at {[s["t"] for s in switches]}, '
      f'{len(word_list)} words ({est} interpolated), total {total:.2f} s')
