#!/usr/bin/env bash
# Add a licensed music bed under the voice: trimmed to the video, faded in and out, and ducked while the voice speaks.
#   bash add-music.sh <video-with-voice.mp4> <music-file> <out.mp4> [music_db]
# music_db is how far below full scale the bed sits before ducking (default -20). The bed is ducked a further ~10 dB while
# the voice is present (sidechain compression), so it never fights the words. The video stream is copied, not re-encoded.
# The result is levelled again to LUFS (default -16, or the project's value) so adding music never moves the loudness off target.
# LICENCE: only use a track the user supplied and whose licence they have checked for this use (YouTube/Facebook monetised,
# paid ads, client work). Never take music from a site without reading its licence; ask the user to choose and supply the file.
set -euo pipefail
V=${1:-}; M=${2:-}; O=${3:-}; DB=${4:--20}
[ -f "$V" ] && [ -f "$M" ] && [ -n "$O" ] || { echo "usage: bash add-music.sh <video.mp4> <music> <out.mp4> [music_db]" >&2; exit 2; }
D=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$V")
FO=$(python3 -c "print(max(0, $D-1.5))")
ffmpeg -loglevel error -y -i "$V" -stream_loop -1 -i "$M" -filter_complex \
 "[1:a]atrim=0:${D},asetpts=PTS-STARTPTS,volume=${DB}dB,afade=t=in:st=0:d=1.2,afade=t=out:st=${FO}:d=1.5[m];\
  [0:a]asplit=2[v][sc];[m][sc]sidechaincompress=threshold=0.03:ratio=8:attack=20:release=400[md];\
  [v][md]amix=inputs=2:duration=first:normalize=0,loudnorm=I=${LUFS:--16}:TP=-1.5:LRA=11[a]" \
 -map 0:v -map "[a]" -c:v copy -c:a aac -b:a 192k -shortest "$O"
echo "wrote $O (music bed ${DB} dB, ducked under the voice). Re-run qc.sh: loudness must still be near the target."
