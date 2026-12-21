#!/usr/bin/env python3
"""Find the pauses in a voiceover, so scene cut points can be set from the real voice.

  analyze-voice.py <voice.mp3|wav> [--noise -35] [--min-pause 0.18] [--no-transcribe]
                   [--whisper-dir DIR] [--whisper-bin PATH] [--model ggml-small.bin] [--lang bn] [--keep-temp]

1. ffmpeg `silencedetect` lists the pauses (default: quieter than -35 dB for at least 0.18 s).
2. The file is cut in the middle of every pause. With transcription on, each piece between two pauses is transcribed
   on its own with whisper.cpp, so you can see WHICH sentence sits between which two pauses (whisper's own timestamps
   drift over a long file; the pause positions do not).
3. Prints  start-end  text  per piece and writes  <voice name>.pieces.json  next to the input:
     {"duration": s, "pauses": [[start, end], ...], "cuts": [0, mid-pause..., duration], "pieces": [{"start","end","text"}]}

Then pick the scene starts by hand (the mid-pause between the last sentence of one scene and the first of the next) and pass
them to  import-voice.js --starts=0,5.17,15.27,...  (HTML track) or write them into SCENE_DEFS (Remotion track).
If two scenes share one unbroken sentence, re-run on that range with --noise -28 --min-pause 0.07 and cut on the comma.

whisper.cpp: the command-line program is `whisper-cli` in current builds (older builds: `main`; Windows: `.exe`). It is found in
--whisper-dir, in PATH, or given with --whisper-bin. Without it, use --no-transcribe: pauses only, no download, no model.
Temporary files go to a temp folder and are removed (use --keep-temp to inspect them). Needs ffmpeg and ffprobe.
"""
import argparse, json, os, re, shutil, subprocess, sys, tempfile

ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
ap.add_argument('audio')
ap.add_argument('--whisper-dir', default=os.environ.get('WHISPER_DIR', 'whisper.cpp'))
ap.add_argument('--whisper-bin', default=None)
ap.add_argument('--model', default='ggml-small.bin')
ap.add_argument('--lang', default='bn')
ap.add_argument('--noise', default='-35')
ap.add_argument('--min-pause', default='0.18')
ap.add_argument('--no-transcribe', action='store_true')
ap.add_argument('--keep-temp', action='store_true')
a = ap.parse_args()

if not os.path.isfile(a.audio):
    sys.exit(f'no such file: {a.audio}')
for tool in ('ffmpeg', 'ffprobe'):
    if not shutil.which(tool):
        sys.exit(f'{tool} not found in PATH')


def run(cmd, **kw):
    return subprocess.run(cmd, capture_output=True, text=True, **kw)


def find_whisper():
    """whisper.cpp CLI: explicit path, then the folder, then PATH. Returns a path or None."""
    if a.whisper_bin:
        return a.whisper_bin if os.path.isfile(a.whisper_bin) else None
    names = ['whisper-cli', 'main'] if os.name != 'nt' else ['whisper-cli.exe', 'main.exe']
    for d in (a.whisper_dir, os.path.join(a.whisper_dir, 'build', 'bin'), os.path.join(a.whisper_dir, 'build', 'bin', 'Release')):
        for n in names:
            p = os.path.join(d, n)
            if os.path.isfile(p):
                return p
    return shutil.which(names[0])


base = os.path.splitext(a.audio)[0]
log = run(['ffmpeg', '-hide_banner', '-nostats', '-i', a.audio, '-af', f'silencedetect=noise={a.noise}dB:d={a.min_pause}', '-f', 'null', '-']).stderr
# ffmpeg can print a tiny negative silence_start at the very beginning of a file
starts = [max(0.0, float(x)) for x in re.findall(r'silence_start: (-?[\d.]+)', log)]
ends = [float(x) for x in re.findall(r'silence_end: (-?[\d.]+)', log)]
dur_txt = run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', a.audio]).stdout.strip()
if not dur_txt:
    sys.exit('ffprobe could not read the duration: is this an audio file?')
dur = float(dur_txt)
# only pauses that both start and end inside the file (a trailing silence has no end)
pauses = [(s, e) for s, e in zip(starts, ends) if e > s]
cuts = [0.0] + [round((s + e) / 2, 2) for s, e in pauses] + [round(dur, 2)]
print(f'{len(pauses)} pauses, duration {dur:.2f}s', flush=True)

exe = None if a.no_transcribe else find_whisper()
model = os.path.join(a.whisper_dir, a.model)
if not a.no_transcribe:
    if not exe:
        print('whisper.cpp program not found (looked for whisper-cli, then main); pauses only. Use --whisper-bin, --whisper-dir or --no-transcribe.', file=sys.stderr)
    elif not os.path.isfile(model):
        print(f'whisper model not found: {model}; pauses only. (The small model is about 470 MB: ask the user before downloading it.)', file=sys.stderr)
        exe = None

tmp = tempfile.mkdtemp(prefix='analyze-voice-')
pieces = []
try:
    wav16 = os.path.join(tmp, 'voice16k.wav')
    if exe:
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', a.audio, '-ar', '16000', '-ac', '1', wav16], check=True)
    for i in range(len(cuts) - 1):
        s, e = cuts[i], cuts[i + 1]
        text = ''
        if exe:
            piece = os.path.join(tmp, 'piece.wav')
            subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-ss', str(s), '-t', str(round(e - s, 3)), '-i', wav16, piece], check=True)
            r = run([exe, '-f', piece, '-m', model, '-l', a.lang, '-tr', '-t', '8', '-nt', '-bo', '1', '-bs', '1', '-mc', '0'], encoding='utf8')
            text = r.stdout.strip().replace('\n', ' ')
        pieces.append({'start': s, 'end': e, 'text': text})
        print(f'{s:7.2f}-{e:7.2f}  {text}', flush=True)
finally:
    if a.keep_temp:
        print(f'temporary files kept in {tmp}', file=sys.stderr)
    else:
        shutil.rmtree(tmp, ignore_errors=True)

out = base + '.pieces.json'
with open(out, 'w', encoding='utf8') as f:
    json.dump({'duration': round(dur, 3), 'pauses': pauses, 'cuts': cuts, 'pieces': pieces}, f, ensure_ascii=False, indent=1)
print(f'wrote {out}')
print('candidate scene starts (mid-pause, seconds): ' + ','.join(str(c) for c in cuts[:-1]))
