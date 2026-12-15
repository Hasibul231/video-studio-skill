#!/usr/bin/env bash
# Check the machine before starting a video project. Prints what is present, what is missing, and what it means.
# It never prints secret values: for keys it only says whether the variable is set.
echo "== core tools"
for c in node npm ffmpeg ffprobe python3; do
  if command -v "$c" >/dev/null 2>&1; then echo "ok   $c"; else echo "MISS $c"; fi
done
command -v node >/dev/null 2>&1 && echo "     node $(node -v)"
echo "== browser (real Chrome gives the closest match to what viewers' browsers draw)"
CH=""
for p in "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" /usr/bin/google-chrome /usr/bin/google-chrome-stable; do [ -x "$p" ] && CH="$p"; done
if [ -n "$CH" ]; then echo "ok   Chrome: $("$CH" --version 2>/dev/null)"; else
  echo "MISS Chrome. Fallback: Playwright's bundled Chromium. Install it once with"
  echo "       npx playwright install chromium"
  echo "     then run capture.js, audit.js and the live scripts with  CHROME_CHANNEL=  (empty value; the default is 'chrome')"
  [ -d "$HOME/Library/Caches/ms-playwright" ] && ls "$HOME/Library/Caches/ms-playwright" 2>/dev/null | grep -q '^chromium' && echo "     (a Playwright Chromium is already installed on this machine)"
fi
echo "== ffmpeg filters this pipeline needs"
if command -v ffmpeg >/dev/null 2>&1; then
  F=$(ffmpeg -hide_banner -filters 2>/dev/null)
  for f in loudnorm amix acrossfade xfade sidechaincompress afade tile; do
    echo "$F" | grep -qw "$f" && echo "ok   $f" || echo "MISS $f"
  done
  for f in subtitles drawtext; do
    echo "$F" | grep -qw "$f" && echo "ok   $f (burned-in captions possible)" || echo "note $f missing: draw captions inside the HTML scene instead (the default here)"
  done
  echo "     video encoders: $(ffmpeg -hide_banner -encoders 2>/dev/null | grep -Eo 'libx264|h264_videotoolbox|libx265|libvpx-vp9' | sort -u | tr '\n' ' ')"
fi
echo "== node packages in this folder"
for p in playwright gsap; do
  [ -d "node_modules/$p" ] && echo "ok   $p $(node -p "require('./node_modules/$p/package.json').version" 2>/dev/null)" || echo "none $p (run scripts/setup.sh)"
done
[ -d node_modules/tone ] && echo "ok   tone (sound effects: scripts/sfx-render.js)" || echo "none tone (needed by scripts/sfx-render.js: run scripts/setup.sh or npm i -D tone)"
echo "== stand-in voice (no key needed)"
if command -v say >/dev/null 2>&1; then echo "ok   say (macOS built-in voice: node scripts/narrate.js uses it when no ElevenLabs key is set; for timing and drafts only)"; else echo "none say (macOS only). Without an ElevenLabs key there is no bundled stand-in voice on this machine: narrate.js --engine=say will not work"; fi
echo "== voice (ElevenLabs): key must live in .env or the shell, never in chat"
if [ -n "${ELEVENLABS_API_KEY:-}" ] || ( [ -f .env ] && grep -q '^ELEVENLABS_API_KEY=.\+' .env ); then echo "ok   ELEVENLABS_API_KEY is set"; else echo "MISS ELEVENLABS_API_KEY (copy .env.example to .env and fill it in yourself)"; fi
[ -f .gitignore ] && grep -q '^\.env$' .gitignore && echo "ok   .env is git-ignored" || echo "WARN .env is not in .gitignore"
echo "== optional: Blender for 3D promo shots"
if command -v blender >/dev/null 2>&1; then echo "ok   $(blender --version 2>/dev/null | head -1)"; elif [ -x /Applications/Blender.app/Contents/MacOS/Blender ]; then echo "ok   $(/Applications/Blender.app/Contents/MacOS/Blender --version 2>/dev/null | head -1)"; else echo "none Blender (only needed for 3D shots; see references/blender-3d.md)"; fi
echo "== machine"; (sysctl -n hw.ncpu hw.memsize 2>/dev/null || nproc) | tr '\n' ' '; echo "(cpus, bytes of memory)"
