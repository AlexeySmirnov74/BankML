import { createHash } from 'node:crypto';
import { safe } from '../assets/demo.js';
import { shapes, cues } from './pictogram-shapes.mjs';

const svgNamespace = 'http://www.w3.org/2000/svg';
const viewBox = '0 0 64 64';
const outline = 'fill="none" stroke-linecap="round" stroke-linejoin="round"';

function drawing(shape, cue) {
  const transcription = cue === 'transcript';
  const scanning = cue === 'scan';
  const shapePlacement = transcription ? 'translate(4 17) scale(.8)'
    : scanning ? 'translate(15 15) scale(.85)'
    : 'translate(5 5)';
  const cuePlacement = transcription ? 'translate(40 22)'
    : scanning ? 'translate(7 7) scale(2.5)'
    : 'translate(39 39)';
  const cueStroke = scanning ? 1.24 : 2.6;
  return `<g ${outline}>
  <g stroke="currentColor" stroke-width="3" transform="${shapePlacement}">${shapes[shape]}</g>
  <g stroke="var(--pictogram-accent, currentColor)" stroke-width="${cueStroke}" transform="${cuePlacement}">${cues[cue]}</g>
</g>`;
}

export function projectPictograms(ideas, designs) {
  if (Object.keys(designs).length !== ideas.length) throw Error('Expected one pictogram per project');
  const artwork = new Map();
  const combinations = new Set();
  for (const { id } of ideas) {
    const { shape, cue, description } = designs[id] || {};
    if (!Object.hasOwn(shapes, shape) || !Object.hasOwn(cues, cue) || typeof description !== 'string' || !description.trim()) {
      throw Error(`Invalid pictogram for ${id}`);
    }
    const pair = `${shape}/${cue}`;
    if (combinations.has(pair)) throw Error(`Duplicate pictogram ${pair} for ${id}`);
    combinations.add(pair);
    artwork.set(id, { content: drawing(shape, cue), description });
  }
  const spriteBody = [...artwork].map(([id, { content }]) =>
    `<symbol id="${safe(id)}" viewBox="${viewBox}">${content}</symbol>`
  ).join('\n');
  const sprite = `<svg xmlns="${svgNamespace}">\n${spriteBody}\n</svg>\n`;
  const version = createHash('sha256').update(sprite).digest('hex').slice(0, 12);
  const thumbnails = new Map();
  const files = new Map();
  for (const [id, { content, description }] of artwork) {
    thumbnails.set(id, { version, description });
    files.set(id, `<svg xmlns="${svgNamespace}" width="150" height="150" viewBox="${viewBox}" role="img" color="#285fe8" style="--pictogram-accent:#087f77">
  <title>${safe(description)}</title>
  ${content}
</svg>\n`);
  }
  return { sprite, version, thumbnails, files };
}
