#!/usr/bin/env bash
# Set up a video project folder: install Playwright, GSAP and Tone.js (for sfx-render.js), copy the starter files, write .gitignore and .env.example.
# Usage (from the project folder):  bash <skill-path>/scripts/setup.sh
# Safe to re-run: it never overwrites files that already exist.
set -euo pipefail
SKILL="$(cd "$(dirname "$0")/.." && pwd)"
[ -f package.json ] || npm init -y >/dev/null
LOG=$(mktemp)
npm install --save-dev playwright gsap tone >"$LOG" 2>&1 || { tail -5 "$LOG" >&2; echo "npm install failed (offline?): npm i -D playwright gsap tone" >&2; exit 1; }
mkdir -p motion/lib narration out
[ -f motion/lib/gsap.min.js ] || cp node_modules/gsap/dist/gsap.min.js motion/lib/gsap.min.js
[ -f motion/lib/kit-min.js ] || cp "$SKILL/assets/starter/kit-min.js" motion/lib/kit-min.js
[ -f motion/scene-template.html ] || cp "$SKILL/assets/starter/scene.html" motion/scene-template.html
[ -f narration/scenes.json ] || echo '[]' > narration/scenes.json
[ -f .env.example ] || printf 'ELEVENLABS_API_KEY=\nELEVENLABS_MODEL=\nVOICE_ID_EN=\n# one VOICE_ID_<LANGCODE> per language, e.g. VOICE_ID_ES=\n# CREDIT_FLOOR=1500\n' > .env.example
touch .gitignore
for p in auth/ .env node_modules/ out/; do grep -qxF "$p" .gitignore || echo "$p" >> .gitignore; done
[ -d node_modules/tone ] || { echo "tone is missing: run npm i -D tone" >&2; exit 1; }
echo "ready: motion/lib/{gsap.min.js,kit-min.js}, motion/scene-template.html, .gitignore (auth/, .env, node_modules/, out/)"
echo "next: bash \"$SKILL/scripts/preflight.sh\""
