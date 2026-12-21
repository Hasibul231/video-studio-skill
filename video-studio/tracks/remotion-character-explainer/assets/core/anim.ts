import {Easing, interpolate, spring} from 'remotion';
import {FPS} from '../theme';

export const ease = Easing.bezier(0.22, 1, 0.36, 1);
export const easeInOut = Easing.bezier(0.65, 0, 0.35, 1);
export const easeIn = Easing.bezier(0.5, 0, 0.9, 0.4);
export const easeBack = Easing.bezier(0.34, 1.56, 0.64, 1);

export const sec = (s: number) => Math.round(s * FPS);

/** 0..1 progress from `start` over `dur` frames, clamped. */
export const prog = (f: number, start: number, dur: number, e: (t: number) => number = ease) =>
  interpolate(f, [start, start + dur], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: e,
  });

/** 1 between in..out (with soft fades), else 0. */
export const windowed = (f: number, inF: number, outF: number, fade = 8) =>
  prog(f, inF, fade, easeInOut) * (1 - prog(f, outF, fade, easeInOut));
/** Same helper under its original name; `window` shadows the browser global inside any file that imports it, so prefer `windowed` in new code. */
export const window = windowed;

export const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export const pop = (f: number, start: number, damping = 13, stiffness = 140) =>
  spring({frame: Math.max(0, f - start), fps: FPS, config: {damping, stiffness, mass: 0.8}});

export const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** smooth value noise in [-1,1] */
export const noise = (t: number, seed = 0) => {
  const i = Math.floor(t);
  const fr = t - i;
  const u = fr * fr * (3 - 2 * fr);
  return (hash(i + seed * 17.3) * (1 - u) + hash(i + 1 + seed * 17.3) * u) * 2 - 1;
};

export const typed = (text: string, f: number, start: number, cps = 28) =>
  text.slice(0, Math.max(0, Math.min(text.length, Math.floor(((f - start) / FPS) * cps))));

/** Staggered start frame for item i. */
export const stagger = (base: number, i: number, gap = 6) => base + i * gap;

export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
