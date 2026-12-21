/**
 * CENTRAL TIMING CONFIGURATION
 * All times are seconds on the master voiceover (public/audio/voice.mp3, 207.386 s: ElevenLabs "Snigdha - Warm, Soft").
 * Edit SCENE_DEFS (scene in/out) and CUES (moments inside scenes) to re-sync the video.
 */
import {FPS} from '../theme';

export const VOICE_SECONDS = 207.386;
export const TOTAL_FRAMES = 6222;

export type SceneDef = {id: string; title: string; start: number};

// Scene cut points = mid-pause between sentences (ffmpeg silencedetect); every piece between pauses was identified with a local whisper.cpp pass over the voiceover.
// S08/S09 share one unbroken sentence in this voice; their cut sits on the comma pause after 'Enterprise AI Communication Platform'.
export const SCENE_DEFS: SceneDef[] = [
  {id: 's01', title: 'Morning at the office', start: 0},
  {id: 's02', title: "The CEO's question", start: 5.17},
  {id: 's03', title: 'Sales challenges', start: 15.27},
  {id: 's04', title: 'HR challenges', start: 24.52},
  {id: 's05', title: 'Operations challenges', start: 33.43},
  {id: 's06', title: 'Customer care challenges', start: 41.35},
  {id: 's07', title: "The CEO's idea", start: 51.22},
  {id: 's08', title: 'Meet the product', start: 61.32},
  {id: 's09', title: 'System integration', start: 66.13},
  {id: 's10', title: 'Employee purchase request', start: 75.05},
  {id: 's11', title: 'ERP response', start: 81.53},
  {id: 's12', title: 'Company knowledge', start: 92.63},
  {id: 's13', title: 'IT support', start: 99.38},
  {id: 's14', title: 'After-hours enquiry', start: 108.62},
  {id: 's15', title: 'Automated response', start: 116.61},
  {id: 's16', title: 'Automated booking', start: 124.51},
  {id: 's17', title: 'Unified inbox', start: 133.79},
  {id: 's18', title: 'AI capabilities', start: 143.19},
  {id: 's19', title: 'Enterprise security', start: 152.13},
  {id: 's20', title: 'Business transformation', start: 162.68},
  {id: 's21', title: 'Sales and HR impact', start: 170.94},
  {id: 's22', title: 'Customer care impact', start: 176.93},
  {id: 's23', title: 'Industry applications', start: 186.04},
  {id: 's24', title: 'Call to action', start: 195.2},
  {id: 's25', title: 'Final brand signature', start: 200.97},
];

export const SCENES = SCENE_DEFS.map((d, i) => {
  const startF = Math.round(d.start * FPS);
  const endF = i + 1 < SCENE_DEFS.length ? Math.round(SCENE_DEFS[i + 1].start * FPS) : TOTAL_FRAMES;
  return {...d, no: i + 1, startF, endF, durF: endF - startF};
});

/** Scene start times of the first timeline (voice v1). The scene-relative cue defaults were tuned against those lengths,
 *  so cf() stretches them to the length the scene has on the current voice. */
const OLD_STARTS = [0, 5.84, 16.26, 24.49, 33.78, 41.02, 49.83, 58.99, 63.38, 71.57, 77.65, 88.07, 94.45, 102.81, 110.16, 117.77, 126.38, 135.05, 143.11, 152.68, 160.91, 166.7, 174.92, 183.35, 188.98];
const OLD_END = 195.396;
/** newDuration / oldDuration of a scene (1 = same length). */
export const sceneScale = (id: string) => {
  const i = SCENES.findIndex((x) => x.id === id);
  const oldDur = (i + 1 < OLD_STARTS.length ? OLD_STARTS[i + 1] : OLD_END) - OLD_STARTS[i];
  return SCENES[i].durF / FPS / oldDur;
};

export const sceneById = (id: string) => SCENES.find((s) => s.id === id)!;

/** Cue points, absolute seconds on the voice. Key format: '<sceneId>.<name>'. */
export const CUES: Record<string, number> = {
  // scene 2: CEO question ('আমাদের business বাড়ছে…' begins after 'CEO একটি প্রশ্ন করলেন,')
  's02.graph': 7.0,
  's02.quote': 7.6,
  's02.efficiency': 11.3,
};

/** Local frame (inside its scene) of a cue. Falls back to `dflt` seconds from scene start. */
export const cf = (key: string, dflt = 0) => {
  const sc = sceneById(key.slice(0, 3));
  const abs = CUES[key];
  return Math.round(((abs ?? sc.start + dflt * sceneScale(sc.id)) - sc.start) * FPS);
};
