import { readdir, readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateProjectContracts } from './project-contracts.mjs';
import { validateReleaseLanguage } from './public-project-language.mjs';
import { validateProjectExamples } from './project-example-validation.mjs';

function summarize(files) {
  const limit = 10;
  return files.slice(0, limit).join(', ') + (files.length > limit ? ` (+${files.length - limit} more)` : '');
}

export async function validateReleaseProjects(distDirectory, ideas) {
  const expected = new Set(ideas.map(({ id }) => `${id}.json`));
  if (!expected.size || expected.size !== ideas.length) throw Error('Expected a non-empty catalogue with unique project IDs');

  const projectDirectory = join(distDirectory, 'data', 'projects');
  const entries = await readdir(projectDirectory, { withFileTypes: true });
  const actual = new Set(entries.filter(entry => entry.isFile()).map(entry => entry.name));
  const missing = [...expected].filter(name => !actual.has(name));
  const unexpected = entries.filter(({ name }) => /\.json$/i.test(name) && !expected.has(name)).map(({ name }) => name).sort();
  if (missing.length || unexpected.length) {
    const differences = [];
    if (missing.length) differences.push(`missing: ${summarize(missing)}`);
    if (unexpected.length) differences.push(`unexpected: ${summarize(unexpected)}`);
    throw Error(`Release project files differ from the catalogue (${differences.join('; ')})`);
  }

  const entriesToValidate = [];
  for (const { id } of ideas) {
    let payload;
    try {
      payload = JSON.parse(await readFile(join(projectDirectory, `${id}.json`), 'utf8'));
    } catch (cause) {
      throw new Error(`Cannot read release project JSON: ${id}.json`, { cause });
    }
    if (!payload || payload.id !== id || payload.project?.id !== id
      || !payload.project.economics || typeof payload.project.economics !== 'object' || Array.isArray(payload.project.economics)) {
      throw Error(`Release project ID or metadata mismatch: ${id}.json`);
    }
    const { project, examples, ...contract } = payload;
    entriesToValidate.push({ id, contract, examples });
  }
  validateProjectContracts(ideas, Object.fromEntries(entriesToValidate.map(({ id, contract }) => [id, contract])));
  for (const { contract, examples } of entriesToValidate) validateProjectExamples(contract, examples);
  return expected.size;
}

export async function validateRelease(distDirectory, ideas) {
  const count = await validateReleaseProjects(distDirectory, ideas);
  await validateReleaseLanguage(distDirectory, ideas, { hydrate: true });
  return count;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const dist = fileURLToPath(new URL('../dist/', import.meta.url));
  const ideas = JSON.parse(await readFile(new URL('../data/ideas.json', import.meta.url), 'utf8'));
  const count = await validateRelease(dist, ideas);
  console.log(`Проверены спецификации и содержание всех вкладок ${count} проектов.`);
}
