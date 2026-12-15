#!/usr/bin/env bash
# Automatic quality check of a finished video. Prints PASS / WARN / FAIL lines and exits 1 if any FAIL.
#
# Usage:  bash <skill>/scripts/qc.sh <final.mp4> [cues.json ...]
#   Give the cue sheets (narration/cues/<lang>/sNN.json, in scene order) to also check caption reading speed
#   and the expected length. Without them only the file itself is checked.
#
# Checks (limit, and why):
#   size/fps     SIZE (default 1920x1080, or project.json) or FAIL (wrong size is rewritten by every platform); fps other than FPS (30) is WARN.
#   audio        an audio track must exist (FAIL): a silent upload is the classic last-minute miss.
#   duration     audio and picture lengths within 0.25 s (WARN, FAIL beyond 2 s); DECODED audio (samples counted) within 0.05 s
#                of the picture (WARN): container durations can say "equal" while the audio is 0.1 s short; with cues, within 0.25 s of
#                sum(totals) - XF*(scenes-1) (WARN, XF=0.4 crossfade): catches a scene rendered with draft timing.
#   loudness     integrated LUFS within +-1.5 of LUFS (-16) (WARN); true peak <= -1 dBTP is PASS, between -1 and 0
#                WARN (lossy re-encodes by platforms can clip), 0 or above FAIL; silent audio FAIL.
#   black        blackdetect (BLACK_D=0.2 s minimum, BLACK_TH=0.10: pure black is Y=16 in video range,
#                so a threshold below about 0.07 never matches it). Black inside the video FAIL (a scene that did
#                not render); black touching the first or last frame is WARN (the guide says hand off with motion).
#   silence      silencedetect (SIL_DB=-45 dB). A gap longer than 2 s is WARN (dead air; maybe intended),
#                5 s or more FAIL (a missing voice file). The scene tails are 1.2 s, so normal cuts stay quiet.
#   captions     per sentence: characters / seconds shown (t1 - t0). Over 17 chars/s WARN, over 22 FAIL (viewers
#                cannot read it). Shortest display: under 1.0 s WARN, under 0.5 s FAIL. Characters are Unicode
#                code points, so scripts with combining marks (Bengali, Hindi) read slightly worse than the count.
#   density      motion-density.js: a freeze longer than MAX_STILL, or no strong change for twice CHANGE_EVERY, is a WARN.
#   pace         with cues: runs pace-check.js (same folder) on them. Its FAIL (rushed voice, sudden silence, cut-in start,
#                cut-off end) fails the video; its WARN is shown. PACE_STYLE=calm|promo (default promo).
# Needs ffmpeg, ffprobe, python3 (same as mix-join.sh). All limits can be overridden by env: FPS LUFS XF BLACK_D
# BLACK_TH SIL_DB.
set -uo pipefail
F=${1:-}; [ -n "$F" ] || { echo "usage: bash qc.sh <final.mp4> [cues.json ...]" >&2; exit 2; }
[ -f "$F" ] || { echo "qc.sh: file not found: $F" >&2; exit 2; }
shift
# defaults come from project.json (saved at intake); values already set in the environment win
if [ -f project.json ] && command -v node >/dev/null; then eval "$(node "$(dirname "$0")/lib/project.js" env 2>/dev/null)"; fi
SIZE=${SIZE:-1920x1080}; EW=${SIZE%x*}; EH=${SIZE#*x}
FPS=${FPS:-30}; LUFS=${LUFS:--16}; XF=${XF:-0.4}; BLACK_D=${BLACK_D:-0.2}; BLACK_TH=${BLACK_TH:-0.10}; SIL_DB=${SIL_DB:--45}
NF=0; NW=0
P() { echo "PASS  $*"; }
W() { echo "WARN  $*"; NW=$((NW+1)); }
X() { echo "FAIL  $*"; NF=$((NF+1)); }
num() { awk -v a="$1" 'BEGIN{ if (a ~ /^-?[0-9.]+$/) print a; else print "nan" }'; }   # "-inf" etc. -> nan
cmp() { awk -v a="$1" -v op="$2" -v b="$3" 'BEGIN{ r=(op=="<")?(a<b):(op=="<=")?(a<=b):(op==">")?(a>b):(a>=b); print r?1:0 }'; }
echo "QC: $F"

# --- size, fps, audio, duration ---
V=$(ffprobe -v error -select_streams v:0 -show_entries stream=width,height,r_frame_rate,duration -of csv=p=0 "$F" 2>/dev/null | head -1)
A=$(ffprobe -v error -select_streams a:0 -show_entries stream=codec_name,duration -of csv=p=0 "$F" 2>/dev/null | head -1)
[ -n "$V" ] || { X "no video stream (not a readable video file)"; echo "RESULT: $NF fail, $NW warn"; exit 1; }
IFS=, read -r WD HT FR VD <<<"$V"
[ "$WD" = "$EW" ] && [ "$HT" = "$EH" ] && P "size ${WD}x${HT}" || X "size ${WD}x${HT}, expected ${EW}x${EH} (SIZE or project.json)"
RATE=$(awk -v f="$FR" 'BEGIN{split(f,a,"/"); printf "%.3f", a[1]/(a[2]?a[2]:1)}')
[ "$(cmp "$(awk -v a="$RATE" -v b="$FPS" 'BEGIN{d=a-b; print (d<0?-d:d)}')" "<" 0.01)" = 1 ] && P "fps $RATE" || W "fps $RATE, expected $FPS"
if [ -z "$A" ]; then X "no audio track"; AD=""; else P "audio track present (${A%%,*})"; AD=${A#*,}; fi
FD=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$F")
if [ -n "$AD" ] && [ "$(num "$AD")" != nan ] && [ "$(num "$VD")" != nan ]; then
  D=$(awk -v a="$AD" -v v="$VD" 'BEGIN{d=a-v; print (d<0?-d:d)}')
  if [ "$(cmp "$D" "<=" 0.25)" = 1 ]; then P "duration $FD s (audio and picture agree, diff $D s)"
  elif [ "$(cmp "$D" ">" 2)" = 1 ]; then X "audio $AD s vs picture $VD s differ by $D s (voice cut off or missing)"
  else W "audio $AD s vs picture $VD s differ by $D s"; fi
else P "duration $FD s"; fi
if [ -n "$AD" ] && [ "$(num "$VD")" != nan ]; then   # decoded samples, not container durations: a short tail hides there (it made later scenes' voice drift early)
  DD=$(ffmpeg -v error -i "$F" -map 0:a:0 -f f32le -ac 1 -ar 48000 - 2>/dev/null | wc -c | awk '{printf "%.4f", $1/4/48000}')
  DDIFF=$(awk -v a="$DD" -v v="$VD" 'BEGIN{d=a-v; print (d<0?-d:d)}')
  [ "$(cmp "$DDIFF" "<=" 0.05)" = 1 ] && P "decoded audio $DD s matches picture $VD s (diff $DDIFF s)" || W "decoded audio $DD s differs from picture $VD s by $DDIFF s although the container says they agree: voice and picture drift apart (mix-join.sh keeps this under 0.02 s)"
fi
if [ "$#" -gt 0 ]; then
  EXP=$(python3 - "$XF" "$@" <<'PY'
import json, sys
xf = float(sys.argv[1]); t = [json.load(open(p))["total"] for p in sys.argv[2:]]
print(round(sum(t) - xf * (len(t) - 1), 3))
PY
)
  [ "$(cmp "$(awk -v a="$FD" -v b="$EXP" 'BEGIN{d=a-b; print (d<0?-d:d)}')" "<=" 0.25)" = 1 ] && P "length $FD s matches cues ($EXP s expected)" || W "length $FD s but cues expect $EXP s (is a scene rendered with draft timing?)"
fi

# --- loudness (loudnorm in measuring mode: its input_i / input_tp are integrated loudness and true peak) ---
if [ -n "$AD" ]; then
  L=$(ffmpeg -hide_banner -nostats -i "$F" -vn -af "loudnorm=I=$LUFS:TP=-1.5:LRA=11:print_format=json" -f null - 2>&1)
  I=$(num "$(echo "$L" | sed -n 's/.*"input_i" *: *"\([^"]*\)".*/\1/p')"); TP=$(num "$(echo "$L" | sed -n 's/.*"input_tp" *: *"\([^"]*\)".*/\1/p')")
  if [ "$I" = nan ]; then X "loudness: audio is silent or unmeasurable"
  else
    OFF=$(awk -v a="$I" -v b="$LUFS" 'BEGIN{d=a-b; print (d<0?-d:d)}')
    [ "$(cmp "$OFF" "<=" 1.5)" = 1 ] && P "loudness $I LUFS (target $LUFS +-1.5)" || W "loudness $I LUFS, target $LUFS +-1.5"
    if [ "$TP" = nan ]; then W "true peak not measurable"
    elif [ "$(cmp "$TP" "<=" -1)" = 1 ]; then P "true peak $TP dBTP (limit -1)"
    elif [ "$(cmp "$TP" "<" 0)" = 1 ]; then W "true peak $TP dBTP is above -1 (platform re-encodes may clip)"
    else X "true peak $TP dBTP: clipping"; fi
  fi
fi

# --- black frames ---
END=$FD; BL=$(ffmpeg -hide_banner -nostats -i "$F" -an -vf "blackdetect=d=$BLACK_D:pix_th=$BLACK_TH" -f null - 2>&1 | grep -o 'black_start:[0-9.]* black_end:[0-9.]*')
NB=0
while read -r line; do
  [ -z "$line" ] && continue
  s=${line#black_start:}; s=${s%% *}; e=${line##*black_end:}
  if [ "$(cmp "$s" "<" 0.05)" = 1 ] || [ "$(cmp "$e" ">=" "$(awk -v d="$VD" 'BEGIN{print d-0.1}')")" = 1 ]; then W "black frames at the very start or end (${s}s to ${e}s)"
  else X "black frames inside the video (${s}s to ${e}s)"; fi
  NB=$((NB+1))
done <<<"$BL"
[ "$NB" = 0 ] && P "no black frames (blackdetect d=${BLACK_D}s)"

# --- audio gaps ---
if [ -n "$AD" ]; then
  NS=0
  while read -r s d; do
    [ -z "$s" ] && continue
    if [ "$(cmp "$d" ">=" 5)" = 1 ]; then X "silence gap ${d}s at ${s}s"; else W "silence gap ${d}s at ${s}s"; fi
    NS=$((NS+1))
  done < <(ffmpeg -hide_banner -nostats -i "$F" -vn -af "silencedetect=n=${SIL_DB}dB:d=2" -f null - 2>&1 | awk '/silence_start/{s=$NF} /silence_duration/{print s, $NF}')
  [ "$NS" = 0 ] && P "no audio gap longer than 2 s (${SIL_DB} dB)"
fi

# --- caption reading speed ---
if [ "$#" -gt 0 ]; then
  RES=$(python3 - "$@" <<'PY'
import json, sys
worst = (0, "", ""); short = (9e9, "", "")
for p in sys.argv[1:]:
    for i, s in enumerate(json.load(open(p))["sent"]):
        d = max(s["t1"] - s["t0"], 1e-3); n = len(s["text"].strip())
        tag = f'{p.split("/")[-1]}#{i+1} "{s["text"][:28]}"'
        if n / d > worst[0]: worst = (n / d, f"{n} chars in {d:.2f} s", tag)
        if d < short[0]: short = (d, "", tag)
print(f"{worst[0]:.1f}|{worst[1]}|{worst[2]}|{short[0]:.2f}|{short[2]}")
PY
)
  IFS='|' read -r CPS WHAT WHERE SD SWHERE <<<"$RES"
  if [ "$(cmp "$CPS" ">" 22)" = 1 ]; then X "caption speed $CPS chars/s (max 22) at $WHERE: $WHAT"
  elif [ "$(cmp "$CPS" ">" 17)" = 1 ]; then W "caption speed $CPS chars/s (comfortable max 17) at $WHERE: $WHAT"
  else P "caption speed max $CPS chars/s ($WHERE)"; fi
  if [ "$(cmp "$SD" "<" 0.5)" = 1 ]; then X "shortest caption shown $SD s at $SWHERE"
  elif [ "$(cmp "$SD" "<" 1.0)" = 1 ]; then W "shortest caption shown $SD s at $SWHERE"
  else P "shortest caption shown $SD s ($SWHERE)"; fi
fi

# --- pace and pauses (the voice, not the picture: see references/pacing-and-flow.md) ---
if [ "$#" -gt 0 ]; then
  PC="$(dirname "$0")/pace-check.js"
  if [ -f "$PC" ] && command -v node >/dev/null; then
    PO=$(node "$PC" "$@" --style="${PACE_STYLE:-promo}" 2>&1); PR=$?
    echo "$PO" | sed -n '/^[^ ]/!p' | grep -E "FAIL|WARN" | sed 's/^ */pace  /' | head -40
    if [ "$PR" = 0 ]; then P "pace check (${PACE_STYLE:-promo}): no FAIL"; else X "pace check (${PACE_STYLE:-promo}) found a FAIL: see the pace lines above"; fi
  else W "pace check skipped: node or pace-check.js missing"; fi
fi

# motion density: nothing perfectly still for longer than MAX_STILL, a strong change every CHANGE_EVERY seconds (a WARN: judge the span by eye)
MD="$(dirname "$0")/motion-density.js"
if [ -f "$MD" ] && command -v node >/dev/null; then
  if DOUT=$(node "$MD" "$F" 2>&1); then P "motion density ok"; else W "motion density: $(echo "$DOUT" | grep -E 'STILL|SLOW' | head -2 | sed 's/^ *//' | tr '\n' ';')"; fi
fi
echo "RESULT: $NF fail, $NW warn"
[ "$NF" = 0 ]
