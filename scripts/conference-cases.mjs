import {readFile} from 'node:fs/promises';
import {conferenceCaseExample} from './conference-case-examples.mjs';
import {cues, shapes} from './pictogram-shapes.mjs';

const sourceFile = new URL('../data/conference-cases.json', import.meta.url);
const treatments = {
  language: [['chat', 'document', 'briefcase', 'code'], ['answer', 'rewrite', 'source', 'check']],
  retrieval: [['book', 'folder', 'database', 'globe'], ['search', 'source', 'link', 'filter']],
  ocr: [['document', 'passport', 'receipt', 'contract'], ['scan', 'fields', 'check', 'source']],
  vision: [['phone', 'tablet', 'atm', 'card'], ['scan', 'check', 'mask', 'alert']],
  speech: [['waveform', 'headset', 'microphone', 'phone'], ['transcript', 'check', 'category', 'answer']],
  'speech-language': [['headset', 'microphone', 'waveform', 'phone'], ['answer', 'transcript', 'rewrite', 'check']],
  classification: [['clipboard', 'table', 'shield', 'folder'], ['category', 'filter', 'priority', 'alert']],
  ranking: [['chart', 'storefront', 'card', 'people'], ['priority', 'arrow', 'category', 'compare']],
  forecast: [['calendar', 'chart', 'coins', 'calculator'], ['forecast', 'chart', 'clock', 'percent']],
  regression: [['calculator', 'scales', 'coins', 'chart'], ['percent', 'compare', 'chart', 'fields']],
  mlops: [['gear', 'server', 'network', 'database'], ['sync', 'code', 'history', 'check']],
  'other-ml': [['network', 'gauge', 'gear', 'table'], ['chart', 'filter', 'compare', 'check']]
};

const subjectShapes = [
  [/fraud|aml|risk|security|scor/, ['shield', 'gauge', 'scales']],
  [/cash|payment|money|atm|treasury/, ['coins', 'atm', 'card']],
  [/office|branch|site|geo/, ['building', 'map']],
  [/loan|credit|collateral|contract/, ['contract', 'briefcase', 'house']],
  [/employee|staff|operator|hr-/, ['people', 'resume', 'headset']],
  [/recsys|recommend|offers|loyalty/, ['storefront', 'card', 'chart']]
];

function pictogramFor(seed, taken) {
  const [approachShapes, approachCues] = treatments[seed.approach];
  const priorityShapes = new Set([
    ...subjectShapes.filter(([matcher]) => matcher.test(seed.id)).flatMap(([, selected]) => selected),
    ...approachShapes
  ]);
  const options = [
    [priorityShapes, approachCues],
    [priorityShapes, Object.keys(cues)],
    [Object.keys(shapes), approachCues],
    [Object.keys(shapes), Object.keys(cues)]
  ];
  for (const [main, accents] of options) {
    for (const shape of main) {
      for (const cue of accents) {
        const pair = `${shape}/${cue}`;
        if (taken.has(pair)) continue;
        taken.add(pair);
        return {shape, cue, description: `Пиктограмма: ${seed.title}`};
      }
    }
  }
  throw Error('No unused pictogram combination for ' + seed.id);
}

export async function readConferenceCases(ideas, designs) {
  const seeds = JSON.parse(await readFile(sourceFile, 'utf8'));
  if (!Array.isArray(seeds)) throw Error('Expected conference case array');
  const seen = new Set(ideas.filter(idea => !idea.implementation?.conference).map(idea => idea.id));
  const taken = new Set(Object.values(designs).map(({shape, cue}) => `${shape}/${cue}`));
  return seeds.map(seed => {
    if (seen.has(seed.id)) throw Error('Conference case would replace another project: ' + seed.id);
    seen.add(seed.id);
    if (!Object.hasOwn(treatments, seed.approach)) throw Error('Invalid conference case approach for ' + seed.id);
    return {
      ...seed,
      ...conferenceCaseExample(seed),
      conference: {
        name: seed.conference,
        year: seed.year,
        ...(seed.conferenceUrl ? {url: seed.conferenceUrl} : {})
      },
      pictogram: designs[seed.id] || pictogramFor(seed, taken)
    };
  });
}
