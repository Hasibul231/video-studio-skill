#!/usr/bin/env bash
# Make one image from a video, one thumbnail every N seconds, so a whole scene can be judged at a glance
# (pacing, empty stretches, overlaps, text that is too small). Good for the review step.
# Usage: bash scripts/contact-sheet.sh <video.mp4> <out.png> [seconds-between-thumbs=2] [columns=5]
set -euo pipefail
IN=${1:?video}; OUT=${2:?out.png}; EVERY=${3:-2}; COLS=${4:-5}
DUR=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$IN")
N=$(python3 -c "import math;print(max(1,math.ceil($DUR/$EVERY)))")
ROWS=$(python3 -c "import math;print(math.ceil($N/$COLS))")
ffmpeg -y -loglevel error -i "$IN" -vf "fps=1/$EVERY,scale=384:-1,tile=${COLS}x${ROWS}:padding=6:color=0x222222" -frames:v 1 "$OUT"
echo "contact sheet: $OUT ($N thumbs, every ${EVERY}s)"
