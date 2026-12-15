#!/usr/bin/env bash
# Mix each scene (voice + optional sound-effect track), join the scenes with crossfades, and normalise the
# whole joined mix once. One AAC encode per output file, from PCM intermediates.
#
# Usage:
#   LANG_CODE=en SCENES="s01 s02 s03" bash <skill-path>/scripts/mix-join.sh
#
# Inputs per scene (names must match):
#   $MOTION/<scene>-<lang>.mp4        silent picture (from capture.js, or live/cut-scene.js for a recorded scene)
#   $VOICE/<scene>.wav                narration for that scene (.wav only; convert an mp3 first)
#   $SFX/<scene>-<lang>.wav           optional sound effects (skipped if the file is missing)
# Env (defaults): MOTION=out/motion  VOICE=narration/final/$LANG_CODE  SFX=out/sfx  OUT=out/final
#                 XF=0.4 (crossfade seconds)  LUFS=-16  SFX_DB=-3  KEEP_WORK=0 (1 keeps the PCM intermediates)
# Output: $OUT/<scene>-<lang>-final.mp4 (one per scene) and $OUT/final-<lang>.mp4 (the join), plus a read-out.
#
# What the numbers mean (this is what the script does, nothing more):
#   1. Per scene the voice is normalised with loudnorm (I=$LUFS, TP=-1.5, one pass), so every scene starts at a similar level.
#   2. SFX are added at a FIXED SFX_DB (default -3 dB) relative to the voice file as it is after step 1. There is no
#      ducking and no measurement of the SFX; render them with peaks around -12 dBFS (sfx-render.js does).
#   3. The mix is padded or cut to exactly the picture length (to the sample), with 50 ms edge fades.
#   4. Scenes are joined (picture: xfade, sound: acrossfade, both XF seconds), then the WHOLE mix (voice + SFX) goes
#      through a second, two-pass loudnorm to I=$LUFS LUFS with true peak -1.5 dBTP. So the final loudness target is
#      the whole mix, not the voice alone; the SFX end up a little under the voice by the fixed offset above.
#   5. AAC (192 kbit/s) is encoded once per file, from 32-bit float PCM.
# After joining, the script decodes the joined audio, counts samples and compares with the picture length; it
# warns when they differ by more than 20 ms (container durations are NOT enough: see "Root cause" below).
#
# Root cause of the old drift (fixed here): ffmpeg's loudnorm filter outputs 192 kHz audio whose timestamps jump
# ahead by about 0.09 s partway through the stream, although the samples are contiguous. Everything that goes by
# timestamps afterwards (atrim, afade, amix, apad's end) then sees audio that "ends" 0.09 s late, so the scene's
# audio came out about 0.09 s shorter than its picture while its container still reported the picture's length.
# Each crossfade then pulled the next scene's voice 0.09 s earlier. The fix is to rebuild clean timestamps right
# after loudnorm (resample to 48 kHz, asetpts=N/SR/TB) and to size everything by samples. Needs ffmpeg with
# loudnorm, amix (normalize option), acrossfade, xfade, and python3.
set -euo pipefail
LANG_CODE=${LANG_CODE:-en}
SCENES=${SCENES:?set SCENES="s01 s02 ..."}
MOTION=${MOTION:-out/motion}; VOICE=${VOICE:-narration/final/$LANG_CODE}; SFX=${SFX:-out/sfx}; OUT=${OUT:-out/final}
# defaults come from project.json (the brief); a value already in the environment wins
if [ -f project.json ] && command -v node >/dev/null; then eval "$(node "$(dirname "$0")/lib/project.js" env 2>/dev/null)"; fi
XF=${XF:-0.4}; LUFS=${LUFS:--16}; SFX_DB=${SFX_DB:--3}; KEEP_WORK=${KEEP_WORK:-0}
SR=48000
mkdir -p "$OUT"
WORK=$(mktemp -d "$OUT/.mixwork.XXXXXX")
[ "$KEEP_WORK" = 1 ] && echo "keeping intermediates in $WORK" || trap 'rm -rf "$WORK"' EXIT
# Restore clean, sample-exact timestamps after loudnorm (see Root cause above).
CLEAN="aresample=$SR,asetpts=N/SR/TB"
dur_v() { ffprobe -v error -select_streams v:0 -show_entries stream=duration -of default=nw=1:nk=1 "$1"; }
dur_f() { ffprobe -v error -show_entries format=duration -of csv=p=0 "$1"; }
# decoded length in seconds (counts samples; container durations can lie)
decoded_s() { ffmpeg -v error -i "$1" -map 0:a:0 -f f32le -ac 1 -ar $SR - | wc -c | python3 -c "import sys; print(round(int(sys.stdin.read())/4/$SR, 4))"; }

for s in $SCENES; do
  v="$MOTION/$s-$LANG_CODE.mp4"; a="$VOICE/$s.wav"; x="$SFX/$s-$LANG_CODE.wav"
  [ -f "$v" ] || { echo "missing picture: $v" >&2; exit 1; }
  [ -f "$a" ] || { echo "missing voice:   $a" >&2; exit 1; }
  T=$(dur_v "$v")
  AT=$(dur_f "$a")
  python3 -c "
import sys
t,a=float('$T'),float('$AT')
if a>t+0.05: print(f'WARNING $s: voice {a:.2f}s is longer than picture {t:.2f}s, so speech will be cut off. Re-render the picture with CUES=<real cue sheet>.', file=sys.stderr)
elif t-a>2.0: print(f'WARNING $s: picture {t:.2f}s is {t-a:.1f}s longer than voice {a:.2f}s (expected about the tail, 1.2 s unless TAIL was changed). Check the lead-in silence and CUES.', file=sys.stderr)"
  NS=$(python3 -c "print(round($T*$SR))")       # picture length in samples
  FADE=$(python3 -c "print(round($NS/$SR-0.05,4))")
  inputs=(-i "$a")
  g="[0:a]aresample=$SR,loudnorm=I=${LUFS}:TP=-1.5:LRA=11:linear=true,${CLEAN},apad=whole_dur=$T[v];"
  if [ -f "$x" ]; then
    inputs+=(-i "$x")
    g+="[1:a]aresample=$SR,volume=${SFX_DB}dB,apad=whole_dur=$T[x];[v][x]amix=inputs=2:normalize=0:duration=longest,"
  else
    g+="[v]"
  fi
  g+="${CLEAN},atrim=end_sample=$NS,afade=t=in:d=0.05,afade=t=out:st=$FADE:d=0.05[a]"
  ffmpeg -y -loglevel error "${inputs[@]}" -filter_complex "$g" -map "[a]" -ac 2 -c:a pcm_f32le "$WORK/$s.wav"
  # per-scene deliverable: picture copied, AAC encoded once from the PCM
  ffmpeg -y -loglevel error -i "$v" -i "$WORK/$s.wav" -map 0:v -map 1:a \
    -c:v copy -c:a aac -ar $SR -ac 2 -b:a 192k -t "$T" "$OUT/$s-$LANG_CODE-final.mp4"
  D=$(decoded_s "$OUT/$s-$LANG_CODE-final.mp4")
  python3 -c "
d,t=float('$D'),float('$T')
if abs(d-t)>0.02: print(f'WARNING $s: decoded audio {d:.4f}s differs from picture {t:.4f}s by {abs(d-t)*1000:.0f} ms', flush=True)"
  echo "mixed $s ($T s)"
done

FINAL="$OUT/final-$LANG_CODE.mp4"
set -- $SCENES
if [ "$#" -eq 1 ]; then
  cp "$WORK/$1.wav" "$WORK/joined.wav"
  ffmpeg -y -loglevel error -i "$MOTION/$1-$LANG_CODE.mp4" -c:v copy -an "$WORK/joined-video.mp4"
else
  IN=(); for s in $SCENES; do IN+=(-i "$WORK/$s.wav"); done
  VIN=(); for s in $SCENES; do VIN+=(-i "$MOTION/$s-$LANG_CODE.mp4"); done
  ffmpeg -y -loglevel error "${IN[@]}" -filter_complex "$(python3 - "$XF" $# <<'PY'
import sys
xf = float(sys.argv[1]); n = int(sys.argv[2])
g = ''; pa = '0:a'
for k in range(1, n):
    g += f'[{pa}][{k}:a]acrossfade=d={xf}[a{k}];'; pa = f'a{k}'
print(g.rstrip(';').replace(f'[a{n-1}]', '[aout]'))
PY
)" -map "[aout]" -c:a pcm_f32le "$WORK/joined.wav"
  GRAPH=$(MOTION="$MOTION" LANG_CODE="$LANG_CODE" python3 - "$XF" $SCENES <<'PY'
import os, subprocess, sys
xf = float(sys.argv[1]); sc = sys.argv[2:]
mo, lang = os.environ['MOTION'], os.environ['LANG_CODE']
d = [float(subprocess.check_output(['ffprobe','-v','error','-select_streams','v:0','-show_entries','stream=duration','-of','default=nw=1:nk=1',f'{mo}/{s}-{lang}.mp4']).decode()) for s in sc]
fv = ''; pv = '0:v'; acc = d[0]
for k in range(1, len(sc)):
    off = round(acc - xf, 6)
    fv += f'[{pv}][{k}:v]xfade=transition=fade:duration={xf}:offset={off}[v{k}];'
    pv = f'v{k}'; acc += d[k] - xf
print(fv.rstrip(';') + '|' + pv)
PY
)
  FG=${GRAPH%%|*}; PV=${GRAPH#*|}
  ffmpeg -y -loglevel error "${VIN[@]}" -filter_complex "$FG" -map "[$PV]" -an \
    -c:v libx264 -crf 18 -preset medium -pix_fmt yuv420p "$WORK/joined-video.mp4"
fi

# Whole-mix loudness, two passes (short clips miss the target with one pass): measure, then correct with the
# measured values. Works on PCM, so the join is encoded to AAC exactly once, below.
JN=$(ffprobe -v error -show_entries stream=duration -of default=nw=1:nk=1 "$WORK/joined.wav")
NSJ=$(python3 -c "print(round(float('$JN')*$SR))")
M=$(ffmpeg -hide_banner -i "$WORK/joined.wav" -af loudnorm=I=${LUFS}:TP=-1.5:LRA=11:print_format=json -f null - 2>&1 | python3 -c "
import sys,json
t=sys.stdin.read(); j=json.loads(t[t.rindex('{'):t.rindex('}')+1]); print(' '.join(f'{k}={j[k]}' for k in ('input_i','input_tp','input_lra','input_thresh','target_offset')))")
set -- $M; MI=${1#input_i=}; MTP=${2#input_tp=}; MLRA=${3#input_lra=}; MTH=${4#input_thresh=}; MOFF=${5#target_offset=}
case "$MI" in
  -inf|inf|nan) echo "WARNING: joined audio is silent; skipping the loudness pass" >&2
                cp "$WORK/joined.wav" "$WORK/norm.wav" ;;
  *) ffmpeg -y -loglevel error -i "$WORK/joined.wav" -af "loudnorm=I=${LUFS}:TP=-1.5:LRA=11:measured_I=$MI:measured_TP=$MTP:measured_LRA=$MLRA:measured_thresh=$MTH:offset=$MOFF:linear=true,${CLEAN},apad=whole_dur=$JN,atrim=end_sample=$NSJ" \
       -ac 2 -c:a pcm_f32le "$WORK/norm.wav" ;;
esac
ffmpeg -y -loglevel error -i "$WORK/joined-video.mp4" -i "$WORK/norm.wav" -map 0:v -map 1:a \
  -c:v copy -c:a aac -ar $SR -ac 2 -b:a 192k -movflags +faststart "$FINAL"
echo "JOINED -> $FINAL ($(dur_f "$FINAL") s); target ${LUFS} LUFS"
ffmpeg -hide_banner -i "$FINAL" -af loudnorm=print_format=summary -f null - 2>&1 | grep -E "Input Integrated|Input True|Input LRA" | sed 's/^/measured /' || true
# Sync check by sample count, not by container duration.
VD=$(dur_v "$FINAL"); AD=$(decoded_s "$FINAL")
python3 -c "
v,a=float('$VD'),float('$AD'); d=abs(v-a)*1000
print(f'sync check: picture {v:.4f} s, decoded audio {a:.4f} s, difference {d:.1f} ms' + ('' if d<=20 else '   <-- WARNING: more than 20 ms'))"
