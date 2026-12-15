#!/usr/bin/env bash
# Lint a motion scene for things that break "every frame is a function of time".
#
# Usage:  bash <skill>/scripts/lint-scene.sh <scene.html>
# Prints  file:line: <problem>  for each hit (with the offending line) and exits 1 if there is any; 0 if clean.
#
# Why: capture.js renders frames by calling window.__seek(t) in several Chrome workers. Anything driven by the
# wall clock (timers, Date.now, CSS transitions and animations, video playback) runs at whatever moment the
# screenshot happens to land, so frames differ between workers and between re-renders. Math.random differs per
# worker too. Drive everything from the GSAP timeline or K.now instead.
#
# Flagged: Date.now, new Date(), performance.now, Math.random, setInterval, setTimeout, requestAnimationFrame,
#   CSS transition: / animation: / animation-name: declarations (also -webkit-/-moz- and el.style.transition = ...),
#   <video> elements, and a page that never defines window.__init or window.__seek. K.finish(...) counts as
#   defining __seek because the starter kit (kit-min.js) assigns window.__seek inside it.
# Not flagged: text inside comments (// line, /* block */, <!-- html -->), including comment-only lines and the
#   comment tail of a code line. Limits: a pattern inside a string literal is still flagged, and "//" is only
#   treated as a comment when it follows whitespace or starts the line (so https://... is safe).
set -uo pipefail
F=${1:-}
[ -n "$F" ] || { echo "usage: bash lint-scene.sh <scene.html>" >&2; exit 2; }
[ -f "$F" ] || { echo "lint-scene.sh: file not found: $F" >&2; exit 2; }
awk -v F="$F" '
function strip(s,   out, c, c2, prev) {            # remove comments, keep everything else (and line numbers)
  out = ""; prev = " "
  while (length(s) > 0) {
    if (inblk) { i = index(s, "*/"); if (i == 0) return out; s = substr(s, i + 2); inblk = 0; continue }
    if (inhtml) { i = index(s, "-->"); if (i == 0) return out; s = substr(s, i + 3); inhtml = 0; continue }
    c = substr(s, 1, 1); c2 = substr(s, 1, 2)
    if (c2 == "/*") { inblk = 1; s = substr(s, 3); continue }
    if (substr(s, 1, 4) == "<!--") { inhtml = 1; s = substr(s, 5); continue }
    if (c2 == "//" && (prev == " " || prev == "\t")) return out
    out = out c; prev = c; s = substr(s, 2)
  }
  return out
}
function hit(msg) { printf "%s:%d: %s\n    %s\n", F, NR, msg, orig; bad++ }
{
  orig = $0; sub(/^[ \t]+/, "", orig)
  line = " " strip($0); lc = tolower(line); code = code line "\n"
  if (line ~ /Date\.now/)                 hit("Date.now reads the wall clock; use K.now or the timeline time")
  if (line ~ /new[ \t]+Date[ \t]*\(\)/)   hit("new Date() reads the wall clock")
  if (line ~ /performance\.now/)          hit("performance.now reads the wall clock")
  if (line ~ /Math\.random/)              hit("Math.random differs per render worker; use a seeded function of the index")
  if (line ~ /setInterval/)               hit("setInterval is wall-clock animation; schedule on the GSAP timeline")
  if (line ~ /setTimeout/)                hit("setTimeout is wall-clock animation; schedule on the GSAP timeline")
  if (line ~ /requestAnimationFrame/)     hit("requestAnimationFrame runs on the real display clock; use window.__seek(t)")
  if (lc ~ /(^|[^a-z0-9_-])(-webkit-|-moz-)?transition[ \t]*:/ || lc ~ /\.transition[ \t]*=/)
                                          hit("CSS transition: runs on the wall clock; animate with GSAP instead")
  if (lc ~ /(^|[^a-z0-9_-])(-webkit-|-moz-)?animation(-name)?[ \t]*:/ || lc ~ /\.animation[ \t]*=/)
                                          hit("CSS animation: runs on the wall clock; animate with GSAP instead")
  if (lc ~ /<video[ \t>\/]/ || lc ~ /<video$/) hit("<video> plays on the wall clock; pre-render frames or use a still image sequence")
}
END {
  if (code !~ /__init[ \t]*=/)                          { printf "%s:1: window.__init is never defined (capture.js calls it with the cue sheet)\n", F; bad++ }
  if (code !~ /__seek[ \t]*=/ && code !~ /K\.finish[ \t]*\(/) { printf "%s:1: window.__seek is never defined (and K.finish(tl, cues) is not called)\n", F; bad++ }
  if (bad) { printf "lint-scene: %d problem(s) in %s\n", bad, F; exit 1 }
  printf "lint-scene: %s is clean\n", F
}' "$F"
