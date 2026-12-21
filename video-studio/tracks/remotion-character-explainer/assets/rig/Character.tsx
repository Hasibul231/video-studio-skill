import React from 'react';
import {useCurrentFrame} from 'remotion';
import {hash, mix, noise} from '../lib/anim';

/* ------------------------------------------------------------------ *
 * Reusable 2D character rig.
 * Layers (back to front): legs, back hair, torso, neck, arms
 * (upper arm, forearm, hand), head (face, ears, eyes, eyebrows, nose,
 * mouth, facial hair, glasses, front hair, headset).
 * Local units: hips at (0,0), shoulders at y=-190, head centre y=-262.
 * ------------------------------------------------------------------ */

export type HairStyle = 'short' | 'side' | 'long' | 'bun' | 'wavy';
export type Outfit = 'suit' | 'shirt' | 'blouse' | 'casual';

export type CharSpec = {
  id: string;
  female?: boolean;
  skin: string;
  skinShade: string;
  hair: string;
  hairStyle: HairStyle;
  outfit: Outfit;
  top: string; // jacket / shirt / blouse colour
  topDark: string;
  inner?: string; // inner shirt colour under jacket
  pants: string;
  shoes?: string;
  tie?: string;
  glasses?: boolean;
  headset?: boolean;
  beard?: 'stubble' | 'short' | 'none';
  lips?: string;
  lanyard?: string;
};

export type Hand = 'open' | 'fist' | 'point' | 'flat' | 'hold';
export type ArmPose = {u: number; f: number; hand?: Hand};
export type Mouth = 'smile' | 'neutral' | 'open' | 'worried' | 'think' | 'grin' | 'sad' | 'o';
export type Brows = 'neutral' | 'worried' | 'raised' | 'angry' | 'happy' | 'think';

export type Pose = {
  armL: ArmPose; // character's screen-left arm
  armR: ArmPose; // screen-right arm
  tilt?: number; // head tilt deg
  turn?: number; // -1..1, head turn (features shift)
  yaw?: number; // -1..1, body turned (torso squeezed)
  lean?: number; // torso lean deg
  nod?: number; // vertical head offset px
};

export type Face = {
  mouth?: Mouth;
  brows?: Brows;
  look?: [number, number]; // -1..1
  talk?: boolean;
  blinkSeed?: number;
  eyesClosed?: boolean;
};

/* -------------------------- pose helpers --------------------------- */

export const A = (u: number, f: number, hand: Hand = 'open'): ArmPose => ({u, f, hand});

export const POSE = {
  rest: {armL: A(8, -8), armR: A(8, -8)} as Pose,
  /** hands resting on the table in front */
  table: {armL: A(24, -78, 'flat'), armR: A(24, -78, 'flat')} as Pose,
  typing: {armL: A(22, -86, 'flat'), armR: A(22, -86, 'flat')} as Pose,
  phone: {armL: A(10, -10), armR: A(30, -128, 'hold')} as Pose,
  point: {armL: A(24, -78, 'flat'), armR: A(88, -8, 'point')} as Pose,
  chin: {armL: A(24, -78, 'flat'), armR: A(14, -150, 'fist')} as Pose,
  present: {armL: A(52, -40, 'open'), armR: A(52, -40, 'open')} as Pose,
  wave: {armL: A(8, -8), armR: A(125, -20, 'open')} as Pose,
  cheer: {armL: A(150, -10, 'open'), armR: A(150, -10, 'open')} as Pose,
  fold: {armL: A(14, -105, 'fist'), armR: A(14, -105, 'fist')} as Pose,
  hold: {armL: A(26, -70, 'hold'), armR: A(26, -70, 'hold')} as Pose,
};

export const lerpArm = (a: ArmPose, b: ArmPose, t: number): ArmPose => ({
  u: mix(a.u, b.u, t),
  f: mix(a.f, b.f, t),
  hand: t < 0.5 ? a.hand : b.hand,
});

export const lerpPose = (a: Pose, b: Pose, t: number): Pose => ({
  armL: lerpArm(a.armL, b.armL, t),
  armR: lerpArm(a.armR, b.armR, t),
  tilt: mix(a.tilt ?? 0, b.tilt ?? 0, t),
  turn: mix(a.turn ?? 0, b.turn ?? 0, t),
  lean: mix(a.lean ?? 0, b.lean ?? 0, t),
  nod: mix(a.nod ?? 0, b.nod ?? 0, t),
});

/** Natural speaking gesture: layered noise on the supplied arm(s). */
export const gesture = (base: Pose, f: number, amount = 1, seed = 0, which: 'both' | 'L' | 'R' = 'R'): Pose => {
  const sw = (n: number, sd: number) => noise(f / 22 + sd, seed + n);
  const arm = (a: ArmPose, k: number): ArmPose => ({
    ...a,
    u: a.u + sw(1, k) * 16 * amount,
    f: a.f + sw(2, k + 3) * 22 * amount,
  });
  return {
    ...base,
    armL: which === 'L' || which === 'both' ? arm(base.armL, 1) : base.armL,
    armR: which === 'R' || which === 'both' ? arm(base.armR, 7) : base.armR,
    tilt: (base.tilt ?? 0) + sw(3, 11) * 2.2 * amount,
    turn: (base.turn ?? 0) + sw(4, 13) * 0.25 * amount,
  };
};

export const typingPose = (f: number, speed = 1): Pose => {
  const w = (ph: number) => Math.sin((f * 0.9 + ph) * speed) * 6 + Math.sin((f * 1.7 + ph * 2) * speed) * 3;
  return {
    armL: A(22 + w(0) * 0.6, -86 + w(1.7), 'flat'),
    armR: A(22 + w(2.3) * 0.6, -86 + w(4.1), 'flat'),
    tilt: -3,
    nod: 4,
  };
};

/* ------------------------------ parts ------------------------------ */

const Hand: React.FC<{kind: Hand; spec: CharSpec}> = ({kind, spec}) => {
  const s = spec.skin;
  const sh = spec.skinShade;
  switch (kind) {
    case 'fist':
      return (
        <g>
          <rect x={-17} y={-6} width={34} height={34} rx={14} fill={s} />
          <path d="M-14 8 H14" stroke={sh} strokeWidth={2.5} strokeLinecap="round" />
          <path d="M-14 17 H14" stroke={sh} strokeWidth={2.5} strokeLinecap="round" />
        </g>
      );
    case 'point':
      return (
        <g>
          <rect x={-16} y={-4} width={32} height={30} rx={13} fill={s} />
          <rect x={-5} y={22} width={10} height={36} rx={5} fill={s} />
          <path d="M-14 12 H8" stroke={sh} strokeWidth={2.5} strokeLinecap="round" />
        </g>
      );
    case 'flat':
      return (
        <g>
          <rect x={-18} y={-4} width={36} height={32} rx={13} fill={s} />
          <rect x={-18} y={20} width={36} height={13} rx={6} fill={sh} opacity={0.35} />
        </g>
      );
    case 'hold':
      return (
        <g>
          <rect x={-16} y={-4} width={32} height={34} rx={13} fill={s} />
          <rect x={-7} y={-10} width={36} height={13} rx={6} fill={s} transform="rotate(-18)" />
        </g>
      );
    default:
      return (
        <g>
          <rect x={-18} y={-4} width={36} height={40} rx={15} fill={s} />
          <rect x={-26} y={4} width={13} height={26} rx={6.5} fill={s} transform="rotate(14 -20 10)" />
          <path d="M-8 24 V36 M2 24 V38 M12 24 V36" stroke={sh} strokeWidth={2} strokeLinecap="round" />
        </g>
      );
  }
};

const Arm: React.FC<{side: 'L' | 'R'; pose: ArmPose; spec: CharSpec; sleeve: string; cuff: string; short?: boolean}> = ({
  side,
  pose,
  spec,
  sleeve,
  cuff,
  short,
}) => {
  const sgn = side === 'L' ? 1 : -1;
  const sx = side === 'L' ? -72 : 72;
  const w = spec.female ? 30 : 36;
  return (
    <g transform={`translate(${sx} -176) rotate(${sgn * pose.u})`}>
      {/* upper arm */}
      <rect x={-w / 2} y={-6} width={w} height={112} rx={w / 2} fill={sleeve} />
      <circle cx={0} cy={102} r={w / 2 - 1} fill={sleeve} />
      {/* forearm */}
      <g transform={`translate(0 102) rotate(${sgn * pose.f})`}>
        <rect x={-(w - 6) / 2} y={-4} width={w - 6} height={98} rx={(w - 6) / 2} fill={short ? spec.skin : sleeve} />
        {!short && <rect x={-(w - 4) / 2} y={74} width={w - 4} height={14} rx={5} fill={cuff} />}
        <g transform="translate(0 92)">
          <Hand kind={pose.hand ?? 'open'} spec={spec} />
        </g>
      </g>
    </g>
  );
};

const Legs: React.FC<{spec: CharSpec; seated?: boolean; walk?: number}> = ({spec, seated, walk = 0}) => {
  const shoes = spec.shoes ?? '#1B1F2A';
  if (seated) {
    return (
      <g>
        {[-30, 30].map((x) => (
          <g key={x}>
            <rect x={x - 25} y={-8} width={50} height={92} rx={22} fill={spec.pants} />
            <rect x={x - 21} y={70} width={42} height={120} rx={18} fill={spec.pants} />
            <path d={`M${x - 26} 186 h52 q8 0 8 12 v6 h-70 v-6 q0 -12 10 -12z`} fill={shoes} />
          </g>
        ))}
      </g>
    );
  }
  const sw = Math.sin(walk) * 24;
  return (
    <g>
      {[-1, 1].map((d) => {
        const a = d * sw;
        const knee = Math.max(0, -d * Math.sin(walk)) * 18;
        return (
          <g key={d} transform={`translate(${d * 30} -6) rotate(${a})`}>
            <rect x={-24} y={0} width={48} height={118} rx={22} fill={spec.pants} />
            <g transform={`translate(0 108) rotate(${knee})`}>
              <rect x={-21} y={0} width={42} height={112} rx={19} fill={spec.pants} />
              <path d="M-26 104 h54 q10 0 10 12 v8 h-76 v-8 q0 -12 12 -12z" fill={shoes} />
            </g>
          </g>
        );
      })}
    </g>
  );
};

const Torso: React.FC<{spec: CharSpec; breath: number}> = ({spec, breath}) => {
  const f = spec.female;
  const sw = f ? 68 : 80;
  const ww = f ? 56 : 66;
  const hw = f ? 68 : 68;
  const path = `M${-sw} -166 Q${-sw} -198 ${-sw + 28} -202 L${sw - 28} -202 Q${sw} -198 ${sw} -166 L${ww + 6} -20 Q${hw} 8 ${hw - 18} 10 L${-hw + 18} 10 Q${-hw} 8 ${-ww - 6} -20 Z`;
  const inner = spec.inner ?? '#FFFFFF';
  return (
    <g transform={`translate(0 ${-breath * 1.6}) scale(1 ${1 + breath * 0.006})`} style={{transformOrigin: '0px 0px'}}>
      <path d={path} fill={spec.top} />
      <path d={path} fill="none" stroke={spec.topDark} strokeWidth={3} opacity={0.35} />
      {spec.outfit === 'suit' && (
        <g>
          {/* inner shirt V */}
          <path d="M-26 -204 L0 -128 L26 -204 Z" fill={inner} />
          {/* lapels */}
          <path d="M-26 -204 L-44 -192 L-6 -112 L-2 -130 Z" fill={spec.topDark} />
          <path d="M26 -204 L44 -192 L6 -112 L2 -130 Z" fill={spec.topDark} />
          {spec.tie && <path d="M-8 -190 L8 -190 L12 -160 L0 -118 L-12 -160 Z" fill={spec.tie} />}
          {spec.tie && <path d="M-10 -192 L10 -192 L7 -178 L-7 -178 Z" fill={spec.tie} opacity={0.75} />}
          <path d="M0 -112 V10" stroke={spec.topDark} strokeWidth={3} opacity={0.5} />
          <circle cx={-4} cy={-70} r={3} fill={spec.topDark} />
          <circle cx={-4} cy={-34} r={3} fill={spec.topDark} />
          <path d="M34 -150 h22" stroke={inner} strokeWidth={4} strokeLinecap="round" opacity={0.9} />
        </g>
      )}
      {(spec.outfit === 'shirt' || spec.outfit === 'casual') && (
        <g>
          <path d="M-22 -204 L0 -178 L22 -204 L34 -196 L0 -156 L-34 -196 Z" fill={spec.topDark} opacity={0.85} />
          <path d="M0 -156 V10" stroke={spec.topDark} strokeWidth={3} opacity={0.5} />
          {[-120, -82, -44, -8].map((y) => (
            <circle key={y} cx={0} cy={y} r={3.2} fill="#FFFFFF" opacity={0.85} />
          ))}
          {spec.outfit === 'shirt' && <rect x={30} y={-150} width={26} height={30} rx={4} fill={spec.topDark} opacity={0.35} />}
        </g>
      )}
      {spec.outfit === 'blouse' && (
        <g>
          <path d="M-30 -204 Q0 -150 30 -204 Z" fill={spec.skinShade} opacity={0.55} />
          <path d="M-30 -204 Q0 -146 30 -204" fill="none" stroke={spec.topDark} strokeWidth={5} strokeLinecap="round" />
          <path d="M-56 -60 Q0 -40 56 -60" fill="none" stroke={spec.topDark} strokeWidth={4} opacity={0.35} />
        </g>
      )}
      {spec.lanyard && (
        <g>
          <path d="M-20 -204 L0 -110 L20 -204" fill="none" stroke={spec.lanyard} strokeWidth={6} />
          <rect x={-18} y={-118} width={36} height={46} rx={6} fill="#FFFFFF" />
          <rect x={-18} y={-118} width={36} height={12} rx={4} fill={spec.lanyard} />
        </g>
      )}
    </g>
  );
};

const HairBack: React.FC<{spec: CharSpec}> = ({spec}) => {
  if (spec.hairStyle === 'long')
    return <path d="M-64 -34 C-76 -100 76 -100 64 -34 L76 132 Q0 160 -76 132 Z" fill={spec.hair} />;
  if (spec.hairStyle === 'bun')
    return <circle cx={0} cy={-84} r={30} fill={spec.hair} />;
  return null;
};

const HairFront: React.FC<{spec: CharSpec}> = ({spec}) => {
  const h = spec.hair;
  switch (spec.hairStyle) {
    case 'short':
      return (
        <g fill={h}>
          <path d="M-56 -6 C-62 -56 -32 -78 0 -78 C34 -78 62 -56 56 -6 C54 -26 46 -40 30 -48 C10 -40 -24 -42 -40 -30 C-50 -22 -54 -14 -56 -6 Z" />
        </g>
      );
    case 'side':
      return (
        <g fill={h}>
          <path d="M-56 -4 C-64 -58 -30 -80 4 -80 C40 -80 64 -56 56 -4 C54 -24 44 -38 26 -44 C2 -36 -22 -34 -34 -16 C-44 -26 -52 -18 -56 -4 Z" />
        </g>
      );
    case 'wavy':
      return (
        <g fill={h}>
          <path d="M-58 -2 C-72 -62 -30 -84 4 -84 C44 -84 72 -58 58 -2 C56 -22 48 -38 30 -46 C6 -40 -26 -42 -42 -28 C-52 -22 -56 -12 -58 -2 Z" />
        </g>
      );
    case 'long':
      return (
        <g fill={h}>
          <path d="M-60 12 C-72 -64 -30 -84 2 -84 C40 -84 72 -62 60 12 C58 -14 50 -34 34 -44 C20 -26 -8 -40 -22 -50 C-40 -40 -54 -24 -60 12 Z" />
        </g>
      );
    case 'bun':
      return (
        <g fill={h}>
          <path d="M-58 -2 C-64 -58 -30 -80 0 -80 C34 -80 64 -58 58 -2 C54 -26 44 -38 24 -46 C0 -34 -34 -36 -48 -22 C-54 -14 -56 -8 -58 -2 Z" />
        </g>
      );
  }
};

const Brow: React.FC<{x: number; kind: Brows; side: -1 | 1; color: string}> = ({x, kind, side, color}) => {
  let rot = 0;
  let dy = 0;
  switch (kind) {
    case 'worried':
      rot = -side * -14;
      dy = -3;
      break;
    case 'angry':
      rot = side * -14 * -1;
      dy = 3;
      break;
    case 'raised':
      dy = -8;
      break;
    case 'happy':
      rot = side * -4;
      dy = -4;
      break;
    case 'think':
      dy = side === 1 ? -9 : 0;
      rot = side === 1 ? -6 : 4;
      break;
  }
  return (
    <path
      d="M-14 0 Q0 -7 14 -1"
      fill="none"
      stroke={color}
      strokeWidth={6.5}
      strokeLinecap="round"
      transform={`translate(${x} ${-27 + dy}) rotate(${side === 1 ? -rot : rot}) scale(${side} 1)`}
    />
  );
};

const MouthShape: React.FC<{kind: Mouth; open: number; lips: string; skinShade: string}> = ({kind, open, lips, skinShade}) => {
  switch (kind) {
    case 'smile':
      return <path d="M-17 0 Q0 15 17 0" fill="none" stroke={lips} strokeWidth={4.5} strokeLinecap="round" />;
    case 'grin':
      return (
        <g>
          <path d="M-21 -2 Q0 22 21 -2 Z" fill="#7A2430" />
          <path d="M-18 0 Q0 7 18 0 L16 4 Q0 9 -16 4Z" fill="#FFFFFF" />
          <path d="M-21 -2 Q0 22 21 -2" fill="none" stroke={lips} strokeWidth={3.5} strokeLinecap="round" />
        </g>
      );
    case 'worried':
      return <path d="M-14 7 Q0 -4 14 7" fill="none" stroke={lips} strokeWidth={4.5} strokeLinecap="round" />;
    case 'sad':
      return <path d="M-12 8 Q0 -2 12 8" fill="none" stroke={lips} strokeWidth={4.5} strokeLinecap="round" />;
    case 'think':
      return <path d="M-12 3 Q2 0 14 -3" fill="none" stroke={lips} strokeWidth={4.5} strokeLinecap="round" />;
    case 'o':
      return <ellipse cx={0} cy={3} rx={7} ry={9} fill="#7A2430" />;
    case 'open': {
      const h = 3 + open * 15;
      return (
        <g>
          <path d={`M-16 0 Q0 ${2 + h * 1.1} 16 0 Q0 ${-3} -16 0 Z`} fill="#7A2430" />
          <path d={`M-12 ${h * 0.6 + 2} Q0 ${h + 3} 12 ${h * 0.6 + 2} Q0 ${h * 0.5 + 1} -12 ${h * 0.6 + 2}Z`} fill="#E36C73" opacity={h > 9 ? 0.9 : 0} />
          <path d="M-16 0 Q0 -4 16 0" fill="none" stroke={lips} strokeWidth={4} strokeLinecap="round" />
        </g>
      );
    }
    default:
      return <path d="M-12 2 H12" stroke={lips} strokeWidth={4.5} strokeLinecap="round" />;
  }
};

const Head: React.FC<{spec: CharSpec; face: Face; f: number; pose: Pose}> = ({spec, face, f, pose}) => {
  const turn = pose.turn ?? 0;
  const fx = turn * 24;
  const tAbs = Math.abs(turn);
  const seed = face.blinkSeed ?? 0;
  // deterministic blink: every ~3.2s with per-character offset
  const period = 96 + Math.floor(hash(seed + 3) * 40);
  const ph = (f + Math.floor(hash(seed) * period)) % period;
  const blink = face.eyesClosed ? 1 : ph < 5 ? Math.sin((ph / 5) * Math.PI) : 0;
  const look = face.look ?? [0, 0];
  const talkOpen = face.talk ? Math.max(0, Math.abs(Math.sin(f * 0.55 + seed)) * 0.6 + Math.abs(Math.sin(f * 0.23)) * 0.4 - 0.1) : 0;
  const mouth: Mouth = face.talk ? 'open' : face.mouth ?? 'neutral';
  const lips = spec.lips ?? (spec.female ? '#B5465B' : '#8F4A3C');
  const eyeRx = spec.female ? 12.5 : 11.5;
  const eyeRy = spec.female ? 13 : 12;
  const browC = spec.hair;
  return (
    <g>
      {/* ears */}
      <circle cx={-52 + fx * 0.4} cy={2} r={11} fill={spec.skin} opacity={turn < 0 ? 1 - tAbs : 1} />
      <circle cx={52 + fx * 0.4} cy={2} r={11} fill={spec.skin} opacity={turn > 0 ? 1 - tAbs : 1} />
      {/* face */}
      <path d="M-52 -8 C-52 -48 -30 -62 0 -62 C30 -62 52 -48 52 -8 C52 34 28 62 0 62 C-28 62 -52 34 -52 -8 Z" fill={spec.skin} />
      {/* soft jaw shade */}
      <path d="M-44 20 C-30 52 30 52 44 20 C34 60 -34 60 -44 20Z" fill={spec.skinShade} opacity={0.35} />
      {/* cheeks */}
      {(mouth === 'smile' || mouth === 'grin') && (
        <g opacity={0.35} fill="#E27D6D">
          <ellipse cx={-33 + fx} cy={20} rx={11} ry={7} />
          <ellipse cx={33 + fx} cy={20} rx={11} ry={7} />
        </g>
      )}
      <HairLayerBehind spec={spec} />
      {/* eyes */}
      {[-1, 1].map((s) => (
        <g key={s} transform={`translate(${s * 22 * (s * turn > 0 ? 1 - 0.32 * tAbs : 1) + fx} -4) scale(${s * turn > 0 ? 1 - 0.35 * tAbs : 1} 1)`}>
          <g transform={`scale(1 ${1 - blink * 0.92})`}>
            <ellipse rx={eyeRx} ry={eyeRy} fill="#FFFFFF" />
            <circle cx={look[0] * 4.5} cy={look[1] * 4} r={6.2} fill="#2A1B14" />
            <circle cx={look[0] * 4.5 + 2} cy={look[1] * 4 - 2} r={1.8} fill="#FFFFFF" />
            {spec.female && <path d={`M${-eyeRx} -2 Q0 ${-eyeRy - 4} ${eyeRx} -2`} fill="none" stroke="#1B1210" strokeWidth={3.2} strokeLinecap="round" />}
          </g>
          {blink > 0.5 && <path d={`M${-eyeRx} 0 Q0 5 ${eyeRx} 0`} fill="none" stroke="#1B1210" strokeWidth={3} strokeLinecap="round" />}
        </g>
      ))}
      {/* brows */}
      <Brow x={-22 + fx} kind={face.brows ?? 'neutral'} side={-1} color={browC} />
      <Brow x={22 + fx} kind={face.brows ?? 'neutral'} side={1} color={browC} />
      {/* nose */}
      <path d={`M${fx - 3} 6 Q${fx - 8} 18 ${fx} 19 Q${fx + 5} 19 ${fx + 6} 17`} fill="none" stroke={spec.skinShade} strokeWidth={3.5} strokeLinecap="round" />
      {tAbs > 0.35 && <path d={`M${fx} -2 L${fx + Math.sign(turn) * 15 * tAbs} 16 L${fx + Math.sign(turn) * 2} 20 Z`} fill={spec.skin} stroke={spec.skinShade} strokeWidth={2.5} strokeLinejoin="round" />}
      {/* beard */}
      {spec.beard === 'short' && (
        <g>
          <path d={`M-48 6 C-48 50 -26 66 0 66 C26 66 48 50 48 6 C44 32 34 40 ${fx + 24} 38 C${fx + 12} 30 ${fx - 12} 30 ${fx - 24} 38 C-34 40 -44 32 -48 6 Z`} fill={spec.hair} opacity={0.92} />
          <path d={`M${fx - 18} 30 Q${fx} 22 ${fx + 18} 30`} fill="none" stroke={spec.hair} strokeWidth={6} strokeLinecap="round" />
        </g>
      )}
      {spec.beard === 'stubble' && (
        <path d="M-46 10 C-46 50 -24 64 0 64 C24 64 46 50 46 10 C40 40 30 46 0 46 C-30 46 -40 40 -46 10Z" fill={spec.hair} opacity={0.3} />
      )}
      {/* mouth */}
      <g transform={`translate(${fx} 34)`}>
        <MouthShape kind={mouth} open={talkOpen} lips={lips} skinShade={spec.skinShade} />
      </g>
      {/* glasses */}
      {spec.glasses && (
        <g fill="none" stroke="#1E2735" strokeWidth={4.5}>
          <rect x={-42 + fx} y={-22} width={34} height={30} rx={11} fill="#BFE3F0" fillOpacity={0.22} />
          <rect x={8 + fx} y={-22} width={34} height={30} rx={11} fill="#BFE3F0" fillOpacity={0.22} />
          <path d={`M${-8 + fx} -9 Q${fx} -14 ${8 + fx} -9`} />
          <path d={`M${-42 + fx} -10 L-52 -14 M${42 + fx} -10 L52 -14`} />
        </g>
      )}
      <HairFront spec={spec} />
      {spec.headset && (
        <g>
          <path d="M-58 -10 C-66 -84 66 -84 58 -10" fill="none" stroke="#2A2F3B" strokeWidth={7} strokeLinecap="round" />
          <rect x={-66} y={-14} width={18} height={36} rx={9} fill="#2A2F3B" />
          <rect x={-63} y={-9} width={7} height={26} rx={3.5} fill="#A998E8" />
          <path d={`M-58 20 C-58 54 -30 64 ${fx - 8} 52`} fill="none" stroke="#2A2F3B" strokeWidth={5} strokeLinecap="round" />
          <circle cx={fx - 8} cy={52} r={7} fill="#2A2F3B" />
        </g>
      )}
    </g>
  );
};

/** long hair needs a mass behind the face but in front of the back hair */
const HairLayerBehind: React.FC<{spec: CharSpec}> = () => null;

/* ----------------------------- component ---------------------------- */

export type CharacterProps = {
  spec: CharSpec;
  x?: number;
  y?: number;
  scale?: number;
  flip?: boolean;
  pose?: Pose;
  face?: Face;
  seated?: boolean;
  walk?: number;
  /** hide everything below the waist (e.g. behind a desk) */
  cropLegs?: boolean;
  opacity?: number;
  shortSleeves?: boolean;
};

export const Character: React.FC<CharacterProps> = ({
  spec,
  x = 0,
  y = 0,
  scale = 1,
  flip,
  pose = POSE.rest,
  face = {},
  seated,
  walk,
  cropLegs,
  opacity = 1,
  shortSleeves,
}) => {
  const f = useCurrentFrame();
  const seed = (face.blinkSeed ?? hash(spec.id.length * 7 + spec.id.charCodeAt(0)) * 10);
  const breath = Math.sin(f / 22 + seed) * 1;
  const headBob = Math.sin(f / 31 + seed * 2) * 1.6;
  const lean = pose.lean ?? 0;
  const tilt = (pose.tilt ?? 0) + Math.sin(f / 47 + seed) * 0.8;
  const sleeve = spec.outfit === 'blouse' || shortSleeves ? spec.top : spec.top;
  const cuff = spec.outfit === 'suit' ? (spec.inner ?? '#FFFFFF') : spec.topDark;
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -scale : scale} ${scale})`} opacity={opacity}>
      {!cropLegs && <Legs spec={spec} seated={seated} walk={walk} />}
      <g transform={`rotate(${lean} 0 0)`}>
        <g transform={`translate(0 ${-262 + headBob + (pose.nod ?? 0)}) rotate(${tilt}) scale(1.12)`}>
          <HairBack spec={spec} />
        </g>
        <g transform={`scale(${1 - Math.abs(pose.yaw ?? 0) * 0.2} 1)`}><Torso spec={spec} breath={breath} /></g>
        {/* neck */}
        <rect x={-17} y={-224} width={34} height={42} rx={10} fill={spec.skinShade} transform={`translate(0 ${-breath})`} />
        <g transform={`scale(${1 - Math.abs(pose.yaw ?? 0) * 0.2} 1)`}><Arm side="L" pose={pose.armL} spec={spec} sleeve={sleeve} cuff={cuff} short={shortSleeves} />
        <Arm side="R" pose={pose.armR} spec={spec} sleeve={sleeve} cuff={cuff} short={shortSleeves} /></g>
        <g transform={`translate(0 ${-262 + headBob + (pose.nod ?? 0)}) rotate(${tilt}) scale(1.12)`}>
          <Head spec={spec} face={{...face, blinkSeed: seed}} f={f} pose={pose} />
        </g>
        {spec.hairStyle === 'long' && (
          <g fill={spec.hair}>
            <path d="M-72 -176 Q-86 -120 -70 -60 L-48 -66 Q-58 -120 -50 -170 Z" />
            <path d="M72 -176 Q86 -120 70 -60 L48 -66 Q58 -120 50 -170 Z" />
          </g>
        )}
      </g>
    </g>
  );
};
