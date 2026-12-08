import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { validateReleaseProjects } from '../scripts/release-projects.mjs';
import { projectExamples } from '../scripts/project-examples.mjs';

const id = 'ru-atb-loan-face-match';
const contracts = JSON.parse(readFileSync(new URL('../data/project-contracts.json', import.meta.url), 'utf8'));

async function fixture(t) {
  const tmp = resolve(tmpdir());
  const dist = await mkdtemp(join(tmp, 'bankml-release-'));
  t.after(() => {
    assert.equal(dirname(dist), tmp);
    assert.ok(basename(dist).startsWith('bankml-release-'));
    return rm(dist, { recursive: true, force: true });
  });
  const directory = join(dist, 'data', 'projects');
  await mkdir(directory, { recursive: true });
  const write = (value, filename = `${id}.json`) => writeFile(join(directory, filename), JSON.stringify(value), 'utf8');
  const contract = structuredClone(contracts[id]);
  return { dist, write, payload: { ...contract, examples: projectExamples(contract), project: { id, economics: {} } } };
}

test('Проверяет записанный JSON, сохраняя русские подписи полей', async t => {
  const { dist, write, payload } = await fixture(t);
  const selfie = payload.artifacts.find(artifact => artifact.id === 'source-data').columns.find(column => column.key === 'selfie_ref');
  assert.equal(selfie.label, 'Ссылка на селфи');
  await write(payload);
  assert.equal(await validateReleaseProjects(dist, [{ id }]), 1);
});

test('Отклоняет русский и смешанный технический ключ в готовом JSON с точным адресом поля', async t => {
  const { dist, write, payload } = await fixture(t);
  const selfie = payload.artifacts.find(artifact => artifact.id === 'source-data').columns.find(column => column.key === 'selfie_ref');
  for (const key of ['селфи', 'selfie_ссылка']) {
    selfie.key = key;
    await write(payload);
    await assert.rejects(() => validateReleaseProjects(dist, [{ id }]), {
      message: `Field key must use English snake_case: ${id}.source-data.${key}`,
    });
  }
});

test('Требует полный набор файлов с ожидаемыми идентификаторами', async t => {
  const { dist, write, payload } = await fixture(t);
  await write(payload, 'stale-project.json');
  await assert.rejects(() => validateReleaseProjects(dist, [{ id }]), {
    message: `Release project files differ from the catalogue (missing: ${id}.json; unexpected: stale-project.json)`,
  });
});

test('Отклоняет готовую карточку с неполным набором записей', async t => {
  const { dist, write, payload } = await fixture(t);
  payload.examples['source-data'].pop();
  await write(payload);
  await assert.rejects(() => validateReleaseProjects(dist, [{ id }]), /source-data: expected exactly 5 rows/u);
});

test('Отклоняет повреждённый или переименованный JSON проекта', async t => {
  const { dist, write, payload } = await fixture(t);
  const filepath = join(dist, 'data', 'projects', `${id}.json`);
  await writeFile(filepath, '{"id":', 'utf8');
  await assert.rejects(() => validateReleaseProjects(dist, [{ id }]), {
    message: `Cannot read release project JSON: ${id}.json`,
  });
  payload.project.id = 'different-project';
  await write(payload);
  await assert.rejects(() => validateReleaseProjects(dist, [{ id }]), {
    message: `Release project ID or metadata mismatch: ${id}.json`,
  });
});
