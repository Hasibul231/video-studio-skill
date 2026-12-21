"""Find where each sentence of a voiceover sits, so scene cut points can be set from the real voice.

  python analyze-voice.py <voice.mp3|wav> [--whisper-dir DIR] [--model ggml-small.bin] [--lang bn] [--noise -35] [--min-pause 0.18] [--no-transcribe]

1. ffmpeg silencedetect -> list of pauses
2. the audio is cut in the middle of every pause; each piece between two pauses is transcribed on its own
   (whisper.cpp `main.exe`, task = translate to English, which is far more reliable than direct Bangla output)
3. prints  start-end  text  per piece and writes voice-pieces.json next to the input

Scene cut points are then chosen by hand as the mid-pause between the sentences that belong to different scenes.
If two scenes share one unbroken sentence, re-run silencedetect on that range with a lower threshold/duration
(for example  -af silencedetect=noise=-28dB:d=0.07 ) and cut on the comma.
"""
import argparse, json, os, re, subprocess, sys

ap = argparse.ArgumentParser()
ap.add_argument('audio')
ap.add_argument('--whisper-dir', default=os.environ.get('WHISPER_DIR', 'whisper.cpp'))
ap.add_argument('--model', default='ggml-small.bin')
ap.add_argument('--lang', default='bn')
ap.add_argument('--noise', default='-35')
ap.add_argument('--min-pause', default='0.18')
ap.add_argument('--no-transcribe', action='store_true')
a = ap.parse_args()

tmp = os.path.splitext(a.audio)[0]
log = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', a.audio, '-af', f'silencedetect=noise={a.noise}dB:d={a.min_pause}', '-f', 'null', '-'], capture_output=True, text=True).stderr
starts = [float(x) for x in re.findall(r'silence_start: ([\d.]+)', log)]
ends = [float(x) for x in re.findall(r'silence_end: ([\d.]+)', log)]
dur = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', a.audio], capture_output=True, text=True).stdout)
pauses = list(zip(starts, ends[: len(starts)]))
cuts = [0.0] + [round((s + e) / 2, 2) for s, e in pauses] + [round(dur, 2)]
print(f'{len(pauses)} pauses, duration {dur:.2f}s')
pieces = []
wav16 = tmp + '.16k.wav'
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', a.audio, '-ar', '16000', '-ac', '1', wav16], check=True)
exe = os.path.join(a.whisper_dir, 'main.exe' if os.name == 'nt' else 'main')
for i in range(len(cuts) - 1):
    s, e = cuts[i], cuts[i + 1]
    text = ''
    if not a.no_transcribe:
        piece = tmp + '.piece.wav'
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-ss', str(s), '-t', str(e - s), '-i', wav16, piece], check=True)
        text = subprocess.run([exe, '-f', piece, '-m', os.path.join(a.whisper_dir, a.model), '-l', a.lang, '-tr', '-t', '8', '-nt', '-bo', '1', '-bs', '1', '-mc', '0'], capture_output=True, text=True, encoding='utf8').stdout.strip().replace('\n', ' ')
    pieces.append({'start': s, 'end': e, 'text': text})
    print(f'{s:7.2f}-{e:7.2f}  {text}', flush=True)
json.dump({'pauses': pauses, 'pieces': pieces}, open(tmp + '.pieces.json', 'w'), ensure_ascii=False, indent=1)
