#!/usr/bin/env bash
# Turn any video clip (a generated shot from Track 3, stock footage the user owns, a Remotion render) into the silent scene clip
# the rest of the pipeline takes: out/motion/<scene>-<lang>.mp4, project size and fps, H.264, no audio, an exact number of frames,
# plus out/motion/<scene>-<lang>.cues.json. mix-join.sh, qc.sh and motion-density.js then treat it like a rendered scene.
#
# Usage (from the project folder):
#   bash <skill>/scripts/ingest-clip.sh <clip> <scene> [seconds]
#   Env: LANG_CODE=en   SIZE=WxH and FPS (default from project.json, else 1920x1080 at 30)   CRF=14
#        FIT=crop|pad   crop (default) fills the frame and trims the edges; pad keeps the whole picture on black bars
#        MAX_SLOW=1.15  the most the clip may be slowed to reach the length (generated clips are often a little short)
#        MAX_STILL      (seconds, from project.json) the longest allowed freeze on the last frame; the script warns above it
# [seconds]: the scene length. Default: "total" from narration/cues/<lang>/<scene>.json when it exists, else the clip's own length.
#
# If the clip is shorter than the length: it is slowed down by at most MAX_SLOW, and any remaining gap is filled by holding the
# last frame, with a WARNING (a hold longer than MAX_STILL reads as a freeze: add a second shot or a cross-dissolve instead).
# If it is longer, it is cut. Audio in the clip is dropped (the voice and mix come from the spine). Needs ffmpeg, ffprobe, python3.
set -euo pipefail
CLIP=${1:?usage: ingest-clip.sh <clip> <scene> [seconds]}; SCENE=${2:?usage: ingest-clip.sh <clip> <scene> [seconds]}; SECS=${3:-}
LANG_CODE=${LANG_CODE:-en}; CRF=${CRF:-14}; FIT=${FIT:-crop}; MAX_SLOW=${MAX_SLOW:-1.15}
[ -f "$CLIP" ] || { echo "no such file: $CLIP" >&2; exit 2; }
if [ -f project.json ] && command -v node >/dev/null; then eval "$(node "$(dirname "$0")/lib/project.js" env 2>/dev/null)"; fi
SIZE=${SIZE:-1920x1080}; FPS=${FPS:-30}; MAX_STILL=${MAX_STILL:-1.5}
W=${SIZE%x*}; H=${SIZE#*x}
case "$FIT" in crop) FIT_VF="scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H}";; pad) FIT_VF="scale=${W}:${H}:force_original_aspect_ratio=decrease,pad=${W}:${H}:(ow-iw)/2:(oh-ih)/2:black";; *) echo "FIT must be crop or pad" >&2; exit 2;; esac
CUES="narration/cues/$LANG_CODE/$SCENE.json"
CLIPDUR=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$CLIP")
[ -n "$CLIPDUR" ] || { echo "ffprobe could not read $CLIP" >&2; exit 2; }
if [ -z "$SECS" ] && [ -f "$CUES" ]; then SECS=$(python3 -c "import json,sys; print(json.load(open(sys.argv[1]))['total'])" "$CUES"); fi
SECS=${SECS:-$CLIPDUR}
# whole frames: the scene length is rounded up to a frame, like capture.js and cut-scene.js
PLAN=$(python3 - "$CLIPDUR" "$SECS" "$FPS" "$MAX_SLOW" <<'PY'
import sys, math
clip, secs, fps, maxslow = map(float, sys.argv[1:5])
frames = math.ceil(secs * fps - 1e-6); need = frames / fps
slow = 1.0; hold = 0.0
if need > clip + 0.02:
    slow = min(maxslow, need / clip)
    hold = max(0.0, need - clip * slow)
print(frames, round(slow, 5), round(hold, 3))
PY
)
read -r FRAMES SLOW HOLD <<< "$PLAN"
mkdir -p out/motion
OUT="out/motion/$SCENE-$LANG_CODE.mp4"
VF="setpts=${SLOW}*PTS,fps=${FPS},${FIT_VF},format=yuv420p"
if python3 -c "import sys; sys.exit(0 if float('$HOLD') > 0.02 else 1)"; then VF="$VF,tpad=stop_mode=clone:stop_duration=$(python3 -c "print(round(float('$HOLD')+0.5,3))")"; fi
ffmpeg -y -loglevel error -i "$CLIP" -an -vf "$VF" -frames:v "$FRAMES" -r "$FPS" -c:v libx264 -preset medium -crf "$CRF" -pix_fmt yuv420p -movflags +faststart "$OUT"
if [ -f "$CUES" ]; then cp "$CUES" "out/motion/$SCENE-$LANG_CODE.cues.json"; else python3 -c "import json,sys; json.dump({'sent':[],'total':round(int(sys.argv[1])/float(sys.argv[2]),3)}, open(sys.argv[3],'w'))" "$FRAMES" "$FPS" "out/motion/$SCENE-$LANG_CODE.cues.json"; fi
echo "$OUT  ${W}x${H} @ ${FPS} fps, $FRAMES frames ($(python3 -c "print(round($FRAMES/$FPS,3))") s) from a ${CLIPDUR} s clip, fit=$FIT, slowed x${SLOW}"
if python3 -c "import sys; sys.exit(0 if float('$HOLD') > 0.02 else 1)"; then
  echo "WARNING: the clip is $(python3 -c "print(round(float('$SECS')-float('$CLIPDUR')*float('$SLOW'),2))") s short even after slowing; the last frame is held for ${HOLD} s." >&2
  python3 -c "import sys; sys.exit(0 if float('$HOLD') > float('$MAX_STILL') else 1)" && echo "         That is longer than MAX_STILL (${MAX_STILL} s): add a second shot or a cross-dissolve instead of a freeze." >&2
fi
exit 0
