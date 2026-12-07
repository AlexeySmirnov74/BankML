import {readFile} from 'node:fs/promises';
import {conferenceCaseExample} from './conference-case-examples.mjs';
import {cues, shapes} from './pictogram-shapes.mjs';

const sourceFiles = ['conference-cases', 'documented-cases'].map(name =>
  new URL(`../data/${name}.json`, import.meta.url));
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

export async function readPublishedBankCases(ideas, designs) {
  const batches = await Promise.all(sourceFiles.map(async file => {
    const seeds = JSON.parse(await readFile(file, 'utf8'));
    if (!Array.isArray(seeds)) throw Error('Expected case array in ' + file.pathname);
    return seeds;
  }));
  const previous = new Map(ideas.map(idea => [idea.id, idea]));
  const seen = new Set();
  const taken = new Set(Object.values(designs).map(({shape, cue}) => `${shape}/${cue}`));
  return batches.flat().map(seed => {
    const existing = previous.get(seed.id);
    if (seen.has(seed.id) || existing && (
      existing.implementation?.bank !== seed.bank ||
      !existing.implementation.conference && existing.title !== seed.title &&
        existing.implementation.sourceUrl !== seed.sourceUrl
    )) throw Error('Published case would replace another project: ' + seed.id);
    seen.add(seed.id);
    if (!Object.hasOwn(treatments, seed.approach) || !['production', 'pilot'].includes(seed.status)) {
      throw Error('Incomplete method or application status for ' + seed.id);
    }
    if (!seed.conference && (seed.year != null || seed.conferenceUrl)) {
      throw Error('Conference details without named event for ' + seed.id);
    }
    return {
      ...seed,
      ...conferenceCaseExample(seed),
      conference: seed.conference ? {
        name: seed.conference,
        year: seed.year,
        ...(seed.conferenceUrl ? {url: seed.conferenceUrl} : {})
      } : undefined,
      pictogram: designs[seed.id] || pictogramFor(seed, taken)
    };
  });
}
