import {readFile} from 'node:fs/promises';

const sources = [
  'documents', 'speech', 'language', 'retrieval-mlops', 'classification', 'estimates'
];

export async function readBankExampleVariants(cases) {
  const knownIds = new Set(cases.map(({id}) => id));
  const entries = await Promise.all(sources.map(async source => {
    const file = new URL(`../data/case-examples-${source}.json`, import.meta.url);
    return Object.entries(JSON.parse(await readFile(file, 'utf8')));
  }));
  const variants = new Map();
  for (const [id, rows] of entries.flat()) {
    if (!knownIds.has(id) || variants.has(id) || !Array.isArray(rows) || rows.length !== 4) {
      throw Error('Invalid example variants for ' + id);
    }
    variants.set(id, rows);
  }
  return Object.fromEntries(variants);
}
