import React from 'react';
import {Sequence, interpolate, staticFile} from 'remotion';
import {Audio} from '@remotion/media';
import {CUES, SCENES, VOICE_SECONDS, sceneById} from '../config/timeline';
import {SFX} from '../config/sfx';
import {FPS} from '../theme';

/** Global sound-effect level (transition whooshes get an extra cut). */
const SFX_GAIN = 0.36;
const WHOOSH_GAIN = 0.3;

const resolve = (at: number | string, offset = 0) => {
  if (typeof at === 'number') return at + offset;
  const abs = CUES[at];
  if (abs !== undefined) return abs + offset;
  return sceneById(at.slice(0, 3)).start + offset; // fallback to scene start
};

/** Strictly increasing input range for interpolate(): it throws on equal or decreasing values (a shorter voice used to cause that). */
const strict = (xs: number[]) => xs.reduce<number[]>((acc, x) => [...acc, acc.length ? Math.max(x, acc[acc.length - 1] + 0.01) : x], []);
const startOf = (index: number, fallback: number) => SCENES[index]?.start ?? fallback;

/**
 * Music level (0..1) at absolute second t: quiet under narration, lifts for the brand reveal and the finale.
 * Every breakpoint follows SCENE_DEFS / VOICE_SECONDS, so a new voice or a re-cut timeline needs no edit here.
 * Edit the scene indices (0-based) to move the lifts: REVEAL = the scene where the product appears, FINALE = the scene
 * where the closing starts, LAST = the final card.
 */
const REVEAL = 7, FINALE = SCENES.length - 2, LAST = SCENES.length - 1;
export const musicLevel = (t: number) => {
  const base = 0.16;
  const r = startOf(REVEAL, VOICE_SECONDS * 0.3);
  const f = startOf(FINALE, VOICE_SECONDS * 0.94);
  const l = startOf(LAST, VOICE_SECONDS * 0.97);
  const reveal = interpolate(t, strict([r - 3.3, r, r + 9.7, r + 18.7]), [0, 1, 1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const finale = interpolate(t, strict([f, l, l + 4, VOICE_SECONDS]), [0, 1, 1, 0.4], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  // the opening line is voice only; the music slowly comes in after the first scene
  const s2 = startOf(1, 5.2);
  const fadeIn = interpolate(t, strict([s2, s2 + 4.8]), [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const lift = Math.max(reveal * 0.08, finale * 0.06);
  return (base + lift) * fadeIn;
};

export const AudioTrack: React.FC = () => (
  <>
    <Audio src={staticFile('audio/voice.mp3')} volume={1} />
    <Audio src={staticFile('audio/music.mp3')} volume={(f) => musicLevel(f / FPS)} />
    {SFX.map((e, i) => {
      const t = resolve(e.at, e.offset ?? 0);
      return (
        <Sequence key={i} from={Math.max(0, Math.round(t * FPS))} durationInFrames={FPS * 4}>
          <Audio src={staticFile(`audio/sfx/${e.name}.mp3`)} volume={(e.vol ?? 0.5) * SFX_GAIN * (e.name === 'whoosh' ? WHOOSH_GAIN : 1)} />
        </Sequence>
      );
    })}
  </>
);
