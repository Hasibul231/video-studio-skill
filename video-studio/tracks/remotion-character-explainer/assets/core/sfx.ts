/**
 * Sound-effect placements (synthesised originals in public/audio/sfx).
 * `at` is an absolute second on the master timeline; the helper `on(sceneId, offsetSeconds, name)` places an effect
 * relative to a scene start so it follows the scene if the timeline is re-synced.
 */
import {sceneById, sceneScale} from './timeline';

export type SfxName = 'type' | 'notify' | 'click' | 'whoosh' | 'paper' | 'calendar' | 'success' | 'lock' | 'logo' | 'pulse' | 'ping';
export type SfxEvent = {at: number | string; name: SfxName; vol?: number; offset?: number};

const on = (id: string, off: number, name: SfxName, vol = 0.4): SfxEvent => ({at: sceneById(id).start + off * sceneScale(id), name, vol});

export const SFX: SfxEvent[] = [
  // department panels
  ...[0.9, 2.0, 3.1, 4.3, 5.4].map((o) => on('s03', o, 'notify', 0.32)),
  on('s03', 7.3, 'whoosh', 0.35),
  on('s04', 0.0, 'whoosh', 0.3),
  on('s04', 0.7, 'type', 0.35),
  ...[1.8, 3.2, 4.7, 6.2].map((o) => on('s04', o, 'notify', 0.3)),
  on('s04', 5.0, 'type', 0.3),
  on('s05', 0.0, 'whoosh', 0.3),
  on('s05', 1.1, 'paper', 0.4),
  on('s05', 3.4, 'ping', 0.3),
  on('s05', 5.4, 'notify', 0.3),
  on('s06', 0.0, 'whoosh', 0.3),
  ...[1.0, 2.2, 3.3, 4.4, 5.5].map((o) => on('s06', o, 'notify', 0.28)),
  on('s06', 7.4, 'whoosh', 0.4),
  // idea
  on('s07', 2.5, 'ping', 0.3),
  on('s07', 4.8, 'whoosh', 0.3),
  on('s07', 8.4, 'pulse', 0.5),
  // brand reveal
  {at: sceneById('s08').start - 0.95, name: 'logo', vol: 0.55},
  // integration
  on('s09', 0.2, 'whoosh', 0.3),
  ...[1.0, 1.7, 2.4, 3.1, 3.8, 4.5].map((o) => on('s09', o, 'ping', 0.28)),
  on('s09', 5.8, 'success', 0.35),
  on('s09', 7.4, 'whoosh', 0.4),
  // purchase request
  on('s10', 0.4, 'click', 0.4),
  on('s10', 1.2, 'type', 0.4),
  on('s10', 4.6, 'notify', 0.3),
  on('s11', 0.7, 'ping', 0.3),
  on('s11', 1.5, 'ping', 0.3),
  on('s11', 2.3, 'ping', 0.3),
  on('s11', 6.3, 'success', 0.4),
  // knowledge + IT
  on('s12', 0.5, 'type', 0.35),
  on('s12', 2.3, 'paper', 0.45),
  on('s12', 4.6, 'success', 0.35),
  on('s13', 0.8, 'click', 0.4),
  on('s13', 1.8, 'notify', 0.35),
  ...[3.0, 3.9, 4.8].map((o) => on('s13', o, 'ping', 0.3)),
  on('s13', 6.0, 'click', 0.45),
  on('s13', 6.6, 'success', 0.35),
  on('s13', 7.4, 'whoosh', 0.3),
  // after-hours
  on('s14', 0.0, 'whoosh', 0.3),
  on('s14', 5.8, 'click', 0.4),
  on('s14', 6.6, 'notify', 0.3),
  on('s15', 3.8, 'type', 0.35),
  on('s15', 6.7, 'success', 0.4),
  on('s16', 0.3, 'calendar', 0.45),
  on('s16', 2.6, 'success', 0.35),
  on('s16', 4.4, 'whoosh', 0.3),
  on('s16', 6.2, 'notify', 0.4),
  on('s16', 6.9, 'notify', 0.4),
  // inbox
  ...[0.7, 1.4, 2.1, 2.8, 3.5, 4.2].map((o) => on('s17', o, 'click', 0.35)),
  ...[5.4, 6.0, 6.6, 7.2].map((o) => on('s17', o, 'notify', 0.25)),
  // capabilities + security
  ...[0.4, 2.6, 4.5, 6.2].map((o) => on('s18', o, 'ping', 0.3)),
  on('s18', 7.4, 'whoosh', 0.4),
  on('s19', 0.9, 'lock', 0.5),
  ...[3.0, 5.4, 7.8].map((o) => on('s19', o, 'ping', 0.3)),
  on('s19', 9.0, 'whoosh', 0.35),
  // transformation
  on('s20', 0.8, 'success', 0.35),
  on('s21', 1.0, 'ping', 0.28),
  on('s21', 3.4, 'ping', 0.28),
  ...[1.0, 2.0, 3.0].map((o) => on('s22', o, 'success', 0.25)),
  on('s22', 5.0, 'whoosh', 0.3),
  // city + end card
  on('s23', 0.0, 'whoosh', 0.3),
  ...[0.3, 1.2, 2.1, 3.0, 3.9].map((o) => on('s23', o, 'ping', 0.25)),
  on('s24', 0.1, 'whoosh', 0.3),
  on('s24', 3.5, 'click', 0.35),
  on('s25', 0.25, 'logo', 0.4),
];
