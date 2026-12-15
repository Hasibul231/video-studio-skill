#!/usr/bin/env bash
# Pull a thumbnail still from the finished video: the strongest frame, at the platform's size.
#   bash thumbnail.sh <video.mp4> <time_seconds> [out.jpg]
# Size follows project.json (or SIZE): landscape -> 1280x720, vertical -> 1080x1920, square -> 1080x1080.
# Why a script: the thumbnail is the first thing a viewer judges, and the best frame is rarely frame 0. Pick the time from the
# contact sheet (the frame where the picture and the hook meet), then crop to the right size here. Add a title in an editor
# or as a final scene if the platform wants one; this script does not draw text.
set -euo pipefail
V=${1:-}; T=${2:-}; O=${3:-thumbnail.jpg}
[ -f "$V" ] && [ -n "$T" ] || { echo "usage: bash thumbnail.sh <video.mp4> <seconds> [out.jpg]" >&2; exit 2; }
S=${SIZE:-}; [ -z "$S" ] && [ -f project.json ] && S=$(node "$(dirname "$0")/lib/project.js" get size 2>/dev/null || true); S=${S:-1920x1080}
W=${S%x*}; H=${S#*x}
if [ "$W" -gt "$H" ]; then OW=1280; OH=720; else OW=$W; OH=$H; fi
ffmpeg -loglevel error -y -ss "$T" -i "$V" -frames:v 1 -vf "scale=${OW}:${OH}:force_original_aspect_ratio=increase,crop=${OW}:${OH}" -q:v 2 "$O"
echo "wrote $O (${OW}x${OH}) from $V at ${T}s"
