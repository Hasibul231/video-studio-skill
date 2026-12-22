#!/usr/bin/env python3
"""Find a steady beat grid in a music file. Needs ffmpeg; standard library only."""
import argparse, array, json, math, os, subprocess, sys

RATE, HOP = 8000, 80  # 10 ms frames
FPS = RATE / HOP

def onsets(path):
    p = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-ac", "1", "-ar", str(RATE),
                        "-f", "s16le", "-"], capture_output=True)
    if p.returncode != 0:
        sys.exit("ffmpeg could not read " + path + ": " + p.stderr.decode(errors="replace").strip())
    a = array.array("h")
    a.frombytes(p.stdout[: len(p.stdout) // 2 * 2])
    if sys.byteorder == "big":
        a.byteswap()
    env = [math.log1p(sum(x * x for x in a[i:i + HOP]) / HOP) for i in range(0, len(a) - HOP + 1, HOP)]
    return [max(0.0, env[i] - (env[i - 1] if i else 0.0)) for i in range(len(env))]

def at(o, x):
    i = int(x)
    if i + 1 >= len(o):
        return 0.0
    return o[i] + (o[i + 1] - o[i]) * (x - i)

def score(o, period, phase):
    n = int((len(o) - 1 - phase) / period) + 1
    return sum(at(o, phase + k * period) for k in range(n)) / max(1, n)

def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("file")
    ap.add_argument("--min-bpm", type=float, default=70)
    ap.add_argument("--max-bpm", type=float, default=180)
    ap.add_argument("--out")
    args = ap.parse_args()
    if not 0 < args.min_bpm < args.max_bpm <= 300:
        sys.exit("need 0 < --min-bpm < --max-bpm <= 300")
    raw = onsets(args.file)
    if len(raw) < FPS * 8 or max(raw) <= 0:
        sys.exit("need at least 8 seconds of audio with audible hits")
    # widen each hit by a frame so a slightly-off grid still finds it
    o = [max(raw[max(0, i - 1):i + 2]) * (1.0 if raw[i] == max(raw[max(0, i - 1):i + 2]) else 0.6)
         for i in range(len(raw))]
    lo, hi = int(FPS * 60 / args.max_bpm), int(math.ceil(FPS * 60 / args.min_bpm))
    ac = {l: sum(o[i] * o[i - l] for i in range(l, len(o))) / (len(o) - l) for l in range(lo, hi + 1)}
    rough = max(ac, key=ac.get)
    best = (-1.0, 0.0, 0.0)
    for step in range(-60, 61):           # +/-1.2 frames around the autocorrelation peak
        period = rough + step * 0.02
        for ph in range(int(period * 2)):
            s = score(o, period, ph * 0.5)
            if s > best[0]:
                best = (s, period, ph * 0.5)
    _, period, phase = best
    beats, hits = [], 0
    strong = sorted(x for x in raw if x > 0)
    floor = strong[len(strong) // 2] if strong else 0.0
    peak = max(raw)
    threshold = max(floor, 0.1 * peak)
    k = 0
    while phase + k * period < len(raw):
        i = int(round(phase + k * period))
        hits += max(raw[max(0, i - 3):i + 4] or [0.0]) >= threshold
        beats.append(round((phase + k * period) / FPS, 3))
        k += 1
    result = {"bpm": round(60 * FPS / period, 2), "t0": beats[0], "period": round(period / FPS, 5),
              "match": round(hits / len(beats), 3), "beats": beats}
    if args.out:
        os.makedirs(os.path.dirname(os.path.abspath(args.out)), exist_ok=True)
        with open(args.out, "w") as f:
            json.dump(result, f, indent=1)
    print("bpm=%(bpm)s t0=%(t0)ss period=%(period)ss match=%(match)s" % result)

if __name__ == "__main__":
    main()
