#!/usr/bin/env bash
# Rebuild video-studio.skill from the video-studio/ folder, the same way every time.
#   bash build-skill.sh            (run from the repository root; needs zip and the selftest's tools: node, ffmpeg, python3)
# It refuses to package when: a file has CRLF line endings (a Windows checkout can add them: the committed .skill once held
# three CRLF files that differed from the source), or the selftest fails (that includes the description-length check).
# The archive has sorted entries, no extra file attributes, and no .DS_Store, __pycache__ or node_modules.
set -euo pipefail
cd "$(dirname "$0")"
[ -f video-studio/SKILL.md ] || { echo "run this from the repository root (video-studio/SKILL.md not found)" >&2; exit 2; }
if grep -rIl $'\r' video-studio --exclude=.DS_Store; then echo "the files above have CRLF line endings: convert them to LF (for example: sed -i '' 's/\\r\$//' <file>) and run again" >&2; exit 1; fi
bash video-studio/scripts/selftest.sh --no-chrome | tail -3
bash video-studio/scripts/selftest.sh --no-chrome | grep -q "^RESULT: .* 0 fail" || { echo "selftest failed: not packaging" >&2; exit 1; }
rm -f video-studio.skill
find video-studio -type f ! -name .DS_Store ! -path '*/__pycache__/*' ! -path '*/node_modules/*' | LC_ALL=C sort | zip -X -q video-studio.skill -@
echo "built video-studio.skill: $(unzip -l video-studio.skill | tail -1)"
