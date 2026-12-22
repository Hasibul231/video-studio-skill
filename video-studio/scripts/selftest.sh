#!/usr/bin/env bash
# Self-test of the skill's own tools on bundled fixtures. No network, no paid service, about a minute.
#   bash <skill>/scripts/selftest.sh [--no-chrome]
# Run it after any edit to a script. It would have caught the bugs found while testing the skill: a picture approval that
# crashed for live scenes, a size that did not reach the renderer, and a pace check that passed a rushed scene.
# Needs node and ffmpeg; the render/audit step also needs Playwright and Chrome (skipped with --no-chrome or when missing).
set -uo pipefail
S="$(cd "$(dirname "$0")" && pwd)"; K="$(dirname "$S")"; FX="$K/assets/selftest"
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT; cd "$T"
PASS=0; FAIL=0
ok()  { echo "PASS  $*"; PASS=$((PASS+1)); }
bad() { echo "FAIL  $*"; FAIL=$((FAIL+1)); }
expect() { local name=$1 want=$2; shift 2; "$@" >/dev/null 2>&1; local got=$?; [ "$got" = "$want" ] && ok "$name" || bad "$name (exit $got, wanted $want)"; }

# 1. scripts parse
for f in "$S"/*.js "$S"/lib/*.js "$S"/live/*.js; do [ -f "$f" ] && { node --check "$f" 2>/dev/null || bad "syntax $f"; }; done; ok "node scripts parse"
for f in "$S"/*.sh; do bash -n "$f" 2>/dev/null || bad "syntax $f"; done; ok "shell scripts parse"
python3 -c "import ast,sys; [ast.parse(open(f, encoding='utf8').read(), f) for f in sys.argv[1:]]" "$S"/*.py "$K"/tracks/*/scripts/*.py 2>/dev/null && ok "python scripts parse" || bad "python scripts parse"
for f in "$K"/tracks/*/scripts/*.mjs; do [ -f "$f" ] && { node --check "$f" 2>/dev/null || bad "syntax $f"; }; done; ok "track .mjs scripts parse"

# 2. intake: refuses without the basics, saves context, survives a re-run, changes are logged
expect "intake refuses a missing platform" 2 node "$S/intake.js" init --topic=x --type=promo --view=mobile
expect "intake refuses a missing view" 2 node "$S/intake.js" init --topic=x --platform=tiktok --type=promo
expect "intake saves a TikTok promo" 0 node "$S/intake.js" init --topic="Test" --audience="Shoppers" --platform=tiktok --type=promo --view=mobile --length=30 --connection=none --never=nothing --claims="none yet"
[ "$(node "$S/lib/project.js" get size)" = "1080x1920" ] && ok "size 1080x1920 derived from the platform" || bad "size derived"
[ -f BRIEF.md ] && [ -f env.sh ] && grep -q "video-studio:begin" CLAUDE.md && ok "BRIEF.md, env.sh and the CLAUDE.md block exist" || bad "persistent files"
node "$S/intake.js" init --topic="Test 2" --platform=tiktok --type=promo --view=mobile >/dev/null; [ "$(grep -c 'video-studio:begin' CLAUDE.md)" = 1 ] && ok "re-run keeps one CLAUDE.md block" || bad "CLAUDE.md block duplicated"
node "$S/intake.js" set --platform=youtube --why=selftest >/dev/null; [ "$(node "$S/lib/project.js" get size)" = "1080x1920" ] && ok "switching platform keeps the mobile view (still vertical)" || bad "view kept on platform change"
node "$S/intake.js" set --view=desktop --why=selftest >/dev/null; [ "$(node "$S/lib/project.js" get size)" = "1920x1080" ] && grep -q "selftest" DECISIONS.md && ok "set changes the size and logs the reason in DECISIONS.md" || bad "intake set"

# 2b. tracking: ready check, one task at a time, decisions append-only, tracked files created and kept
expect "ready passes once the context is complete" 0 node "$S/track.js" ready
[ -f DECISIONS.md ] && [ -f TODO.md ] && [ -f STORY.md ] && [ -f FACTS.md ] && [ -f RESUME.md ] && ok "tracking files created" || bad "tracking files"
node "$S/track.js" todo start T01 >/dev/null
expect "a second task cannot start while one is in progress" 2 node "$S/track.js" todo start T02
node "$S/track.js" todo done T01 >/dev/null; expect "next task can start after done" 0 node "$S/track.js" todo start T02
n1=$(grep -c '^| [0-9]' DECISIONS.md); node "$S/track.js" decide --text="Two voices" --why="variety" >/dev/null; n2=$(grep -c '^| [0-9]' DECISIONS.md); [ "$n2" -eq $((n1+1)) ] && ok "decide appends one row" || bad "decide append"
echo "my notes" >> STORY.md; node "$S/intake.js" init --topic="Test 3" --platform=tiktok --type=promo --view=mobile >/dev/null; grep -q "my notes" STORY.md && ok "re-running intake never overwrites STORY.md" || bad "STORY.md overwritten"
rm -f BRIEF.md; expect "ready fails when BRIEF.md is missing" 1 node "$S/track.js" ready; node "$S/intake.js" init --topic="Test 3" --platform=tiktok --type=promo --view=mobile >/dev/null

# 2c. intake edge cases: voice limit, silent video, a persisted override, upgrade of an old project
expect "intake rejects 7 voices" 2 node "$S/intake.js" set --voices=7 --why=selftest
node "$S/intake.js" set --voiceover=silent --why=selftest >/dev/null; [ "$(node "$S/lib/project.js" get voices)" = "0" ] && ok "a silent video has no voices" || bad "silent voices"
node "$S/intake.js" set --voiceover=voice --why=selftest >/dev/null
node "$S/intake.js" set --lead=0.55 --why=selftest >/dev/null; node "$S/intake.js" set --type=pitch --why=selftest >/dev/null; [ "$(node "$S/lib/project.js" get lead 2>/dev/null)" = "0.55" ] && ok "an explicit override survives a type change" || bad "override lost"
mkdir -p old && ( cd old && echo '{"topic":"t","platform":"youtube","type":"promo","audience":"x","size":"1920x1080","length_s":60,"languages":"en","voices":2}' > project.json && node "$S/track.js" status 2>&1 | grep -q UPGRADE && ok "an old project is told to upgrade" || bad "no upgrade notice" )
expect "an old project upgrades with set --view" 0 bash -c "cd old && node '$S/intake.js' set --view=desktop --why=selftest"

# 2d. fonts: the shortlist is consistent, suggestions work, an unlicensed or missing file is refused, a licensed file installs (no network)
node -e "const d=require('$S/lib/fonts.json');const f=d.families;let bad=[];for(const [k,v] of Object.entries(d.pairings))for(const r of ['headline','body','caption'])if(!f[v[r]])bad.push(k+':'+v[r]);for(const [k,v] of Object.entries(d.script_pairings))for(const r of ['headline','body','caption'])if(!f[v[r]])bad.push(k+':'+v[r]);for(const [n,v] of Object.entries(f))if(!v.fontsource||!v.scripts.length||!v.roles.length)bad.push('incomplete '+n);if(bad.length){console.error(bad.join(' '));process.exit(1)}" && ok "font shortlist is consistent (pairings and families exist)" || bad "font shortlist inconsistent"
mkdir -p fonts && ( cd fonts && node "$S/intake.js" init --topic=T --audience=A --platform=youtube --type=pitch --view=desktop --languages=en,bn >/dev/null && node "$S/fonts.js" suggest | grep -q "Plus Jakarta Sans" && node "$S/fonts.js" suggest | grep -q "Anek Bangla" && ok "fonts suggest gives a pitch pairing and a Bangla pairing" || bad "fonts suggest" )
expect "a file font without a licence is refused" 2 bash -c "cd fonts && node '$S/fonts.js' install Brand --source=file --file=/etc/hosts"
expect "a missing font file is refused" 2 bash -c "cd fonts && node '$S/fonts.js' install Brand --source=file --file=/nope.woff2 --licence=x"
printf 'wOF2fake' > fonts/brand.woff2
( cd fonts && node "$S/fonts.js" install Brand --source=file --file=brand.woff2 --licence="bought, test" --weights=600 >/dev/null 2>&1 && grep -q "font-family:'Brand'" motion/lib/fonts.css && node -e "process.exit(require('./project.json').fonts.installed.Brand.licence==='bought, test'?0:1)" && ok "a licensed own font installs and the licence is recorded" || bad "own font install" )

# 3. pace check: a good sheet passes, a rushed one fails
expect "pace-check passes a calm sheet" 0 node "$S/pace-check.js" "$FX/cues-good.json" --style=calm
expect "pace-check fails a rushed sheet" 1 node "$S/pace-check.js" "$FX/cues-bad.json" --style=calm

# 4. approval gate: blocks, then allows, then goes stale
mkdir -p narration motion; echo '[{"en":"One."},{"en":"Two."}]' > narration/scenes.json; echo '<html></html>' > motion/s01.html; echo '<html></html>' > motion/s02.html
expect "gate blocks with no approvals" 1 node "$S/approve.js" status
expect "script approval needs a quote" 2 node "$S/approve.js" script
node "$S/approve.js" script --quote="yes" >/dev/null; node "$S/approve.js" picture --quote="yes" >/dev/null
expect "gate is READY after both approvals" 0 node "$S/approve.js" status
echo '<html>changed</html>' > motion/s02.html
expect "an edit after approval makes it stale" 1 node "$S/approve.js" status
rm motion/s02.html; mkdir -p out/motion; echo clip > out/motion/s02-en.mp4; node "$S/approve.js" picture --quote="yes" >/dev/null 2>&1
expect "a live scene (clip, no html) can be approved" 0 node "$S/approve.js" status

# 5. lint flags wall-clock code
expect "lint flags setInterval and Math.random" 1 bash "$S/lint-scene.sh" "$FX/bad-scene.html"
expect "lint passes the starter scene" 0 bash "$S/lint-scene.sh" "$K/assets/starter/scene.html"
expect "lint passes the feed starter scene" 0 bash "$S/lint-scene.sh" "$K/assets/starter/feed-scene.html"

# 6. captions file, density
cp "$FX/cues-good.json" c1.json; expect "cues-to-srt writes a caption file" 0 node "$S/cues-to-srt.js" out.srt c1.json
grep -q -- "-->" out.srt && ok "srt has timed captions" || bad "srt content"
if command -v ffmpeg >/dev/null; then
  ffmpeg -loglevel error -y -f lavfi -i "testsrc2=size=160x90:rate=30:duration=2" -f lavfi -i "color=c=0x224466:size=160x90:rate=30:duration=4" -filter_complex "[0][1]concat=n=2:v=1:a=0" fr.mp4
  expect "motion-density flags a 4 s freeze" 1 node "$S/motion-density.js" fr.mp4 --max-still=1.5
fi

# 6b. skill hygiene: the description must fit the 1024-character limit and parse as YAML; no CRLF line endings anywhere
python3 - "$K/SKILL.md" <<'PY' && ok "SKILL.md description is at most 1024 characters and has no ': ' (valid plain YAML)" || bad "SKILL.md description length or YAML"
import re, sys
t = open(sys.argv[1], encoding='utf8').read()
m = re.search(r'^description: (.*)$', t, re.M)
sys.exit(0 if m and len(m.group(1)) <= 1024 and ': ' not in m.group(1) and ' #' not in m.group(1) else 1)
PY
grep -rIlq $'\r' "$K" --exclude=.DS_Store 2>/dev/null && bad "CRLF line endings found in the skill folder (run build-skill.sh to see which)" || ok "no CRLF line endings"

# 6c. tracks and voice-first (no network, no Chrome, no paid service)
expect "intake refuses an unknown track" 2 node "$S/intake.js" set --track=bogus
expect "intake accepts a track and a voice source" 0 node "$S/intake.js" set --track=remotion --voice-source=supplied --why=selftest
[ "$(node "$S/lib/project.js" get track)" = "remotion" ] && ok "track is stored in project.json" || bad "track stored"
mkdir -p subdir
expect "track.js refuses to write from a sub-folder of a project" 2 bash -c "cd subdir && node '$S/track.js' decide --text=x --why=y"
[ ! -f subdir/DECISIONS.md ] && ok "no stray DECISIONS.md was created in the sub-folder" || bad "stray DECISIONS.md"
if command -v ffmpeg >/dev/null; then
  ffmpeg -loglevel error -y -f lavfi -i "sine=f=300:d=1.2" -f lavfi -i "anullsrc=r=48000:cl=mono:d=0.6" -f lavfi -i "sine=f=400:d=1.2" -f lavfi -i "anullsrc=r=48000:cl=mono:d=0.6" -f lavfi -i "sine=f=500:d=1.2" -filter_complex "[0][1][2][3][4]concat=n=5:v=0:a=1[a]" -map "[a]" -ar 48000 -ac 1 voice.wav
  expect "analyze-voice finds the pauses (no transcription)" 0 python3 "$S/analyze-voice.py" voice.wav --no-transcribe
  python3 -c "import json,sys; d=json.load(open('voice.pieces.json')); sys.exit(0 if len(d['pauses'])==2 and d['cuts'][1:3]==[1.5,3.3] else 1)" && ok "two pauses, cut in the middle of each" || bad "pause positions"
  echo '[{"en":"First scene. Two sentences."},{"en":"Second scene, one sentence."}]' > vscenes.json
  expect "import-voice cuts a recording into scenes" 0 node "$S/import-voice.js" voice.wav --starts=0,3.3 --script=vscenes.json --lang=en
  python3 -c "import json,sys; c=json.load(open('narration/cues/en/s01.json')); sys.exit(0 if abs(c['total']-3.3)<0.01 and len(c['sent'])==2 and c['sent'][0]['est'] else 1)" && ok "cue sheet: total = slice length, two estimated sentences" || bad "import-voice cue sheet"
  [ "$(ffprobe -v error -show_entries stream=sample_rate -of csv=p=0 narration/final/en/s02.wav)" = "48000" ] && ok "scene voice is a 48 kHz wav that mix-join.sh accepts" || bad "scene wav"
  expect "import-voice refuses starts past the end" 2 node "$S/import-voice.js" voice.wav --starts=0,99
  ffmpeg -loglevel error -y -f lavfi -i "testsrc2=size=320x180:rate=24:duration=3" clip.mp4
  SIZE=320x180 FPS=30 bash "$S/ingest-clip.sh" clip.mp4 s09 4.0 >/dev/null 2>&1
  [ "$(ffprobe -v error -select_streams v:0 -count_frames -show_entries stream=nb_read_frames -of csv=p=0 out/motion/s09-en.mp4)" = "120" ] && [ -z "$(ffprobe -v error -select_streams a -show_entries stream=index -of csv=p=0 out/motion/s09-en.mp4)" ] && ok "ingest-clip: exactly 120 frames at 30 fps, silent" || bad "ingest-clip output"
fi
mkdir -p gv/src/config && cp "$K"/tracks/remotion-character-explainer/assets/core/timeline.ts gv/src/config/ && python3 -c "import json; json.dump([['x.']]*25, open('gv/script_vo.json','w'))"
expect "gen-voice.py refuses to upload text without --yes-send-text" 2 python3 "$K"/tracks/remotion-character-explainer/scripts/gen-voice.py --project gv

if command -v ffmpeg >/dev/null 2>&1; then
  ffmpeg -loglevel error -y -f lavfi -i "aevalsrc='if(lt(mod(t+0.21875\,0.46875)\,0.03)*gt(t\,0.2)\,0.8*sin(2*PI*1000*t)\,0)':s=44100:d=20" click.wav
  python3 "$S/beat-grid.py" click.wav | grep -Eq "^bpm=12[78]\.[0-9]+ .*match=(1\.0|0\.9)" && ok "beat-grid finds a 128 BPM click track" || bad "beat-grid on a click track"
fi

for f in fx.js; do node --check "$S/../assets/starter/$f" 2>/dev/null && ok "$f parses" || bad "$f has a syntax error"; done
expect "the effect gallery passes the scene lint" 0 bash "$S/lint-scene.sh" "$S/../assets/starter/fx-gallery.html"

mkdir -p hf/motion/lib && cp "$S"/../assets/starter/fx-gallery.html hf/motion/ && cp "$S"/../assets/starter/{fx.js,kit-min.js} hf/motion/lib/
( cd hf && node "$S/hf-export.js" motion/fx-gallery.html en --seconds=39 --size=1080x1920 >/dev/null )
H=hf/out/hf/fx-gallery/index.html
grep -q 'data-composition-id="fx-gallery"' "$H" && grep -q 'window.__timelines\["fx-gallery"\]' "$H" && grep -q 'hf-seek' "$H" && grep -q 'window.__init(' "$H" && ok "hf-export writes a HyperFrames composition" || bad "hf-export output"
expect "hf-export refuses a scene without a length" 2 node "$S/hf-export.js" hf/motion/fx-gallery.html

# 7. not covered here: rendering and auditing a scene needs a project with Playwright, GSAP and the starter libs.
#    Check it by hand after changing capture.js, audit.js, kit-min.js or energy.js: run setup.sh in a scratch project, copy
#    assets/starter/feed-scene.html to motion/, then  lint-scene.sh, audit.js and capture.js --stills=0,2,4  (SIZE=1080x1920 too).
echo "(render and audit checks are manual: see the comment above)"
echo "RESULT: $PASS pass, $FAIL fail"; [ "$FAIL" = 0 ]
