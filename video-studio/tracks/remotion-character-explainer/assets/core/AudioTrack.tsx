import React from 'react';
import {Sequence, staticFile} from 'remotion';
import {Audio} from '@remotion/media';
import {CUES, VOICE_SECONDS, sceneById} from '../config/timeline';
import {SFX} from '../config/sfx';
import {FPS} from '../theme';
import {interpolate} from 'remotion';

/** Global sound-effect level (transition whooshes get an extra cut). */
const SFX_GAIN = 0.36;
const WHOOSH_GAIN = 0.3;

const resolve = (at: number | string, offset = 0) => {
  if (typeof at === 'number') return at + offset;
  const abs = CUES[at];
  if (abs !== undefined) return abs + offset;
  return sceneById(at.slice(0, 3)).start + offset; // fallback to scene start
};

/** Music level (0..1) at absolute second t: quiet under narration, lifts for the brand reveal and the finale. */
export const musicLevel = (t: number) => {
  const base = 0.16;
  const reveal = interpolate(t, [58, 61.3, 71, 80], [0, 1, 1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const finale = interpolate(t, [195, 201, 205, VOICE_SECONDS], [0, 1, 1, 0.4], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  // the opening line is voice only; the music slowly comes in after the first scene
  const fadeIn = interpolate(t, [5.2, 10], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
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
