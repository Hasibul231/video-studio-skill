// usage: node tools/stills.mjs <outDir> <scale> <frame,frame,...> [compId]
import path from 'node:path';
import fs from 'node:fs';
import {bundle} from '@remotion/bundler';
import {renderStill, selectComposition} from '@remotion/renderer';
const [outDir, scaleArg, framesArg, compId = 'HarmonixVideo'] = process.argv.slice(2);
fs.mkdirSync(outDir, {recursive: true});
const serveUrl = await bundle({entryPoint: path.resolve('src/index.ts'), webpackOverride: (c) => c});
const comp = await selectComposition({serveUrl, id: compId});
for (const fr of framesArg.split(',').map(Number)) {
  const output = path.join(outDir, `${compId}-${String(fr).padStart(5, '0')}.png`);
  await renderStill({serveUrl, composition: comp, frame: fr, output, scale: Number(scaleArg), imageFormat: 'png'});
  console.log('ok', output);
}
