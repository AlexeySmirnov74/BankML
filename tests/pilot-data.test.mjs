import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {pilotDataPackage, validatePilotLinks} from '../assets/pilot-data.js';
import {pilotArchitecture} from '../assets/pilot-architecture.js';
import {projectExamples} from '../scripts/project-examples.mjs';
import {validateProjectExamples} from '../scripts/project-example-validation.mjs';

const read = name => JSON.parse(readFileSync(new URL('../data/' + name + '.json', import.meta.url), 'utf8'));
const contracts = read('project-contracts');
const seeds = read('project-example-seeds');
const coaching = 'ru-alfa-operator-ai-coaching';
const ocr = 'ru-vtb-mobile-identity-ocr';
const assistant = 'client-knowledge-assistant';
const examplesFor = id => projectExamples(contracts[id], seeds[id]);

test('Для трёх опорных проектов пакет содержит схемы, записи и отрицательный пример', () => {
  for (const id of [coaching, ocr, assistant]) {
    const project = contracts[id];
    const examples = examplesFor(id);
    const pack = pilotDataPackage(project, examples);
    assert.doesNotThrow(() => validateProjectExamples(project, examples), id);
    assert.deepEqual(Object.keys(pack.artifacts), project.artifacts.map(artifact => artifact.id), id);
    assert.equal(pack.inputContract, project.technical.inputContract, id);
    assert.equal(pack.outputContract, project.technical.outputContract, id);
    for (const {schema, rows} of Object.values(pack.artifacts)) {
      assert.deepEqual(schema.required, Object.keys(schema.properties), id);
      assert.equal(rows.length, 5, id);
    }
    const {artifact, row, missingField} = pack.rejectedExample;
    assert.ok(pack.artifacts[artifact].schema.required.includes(missingField), id);
    assert.ok(!Object.hasOwn(row, missingField), id);
    assert.ok(Object.hasOwn(pack.artifacts[artifact].rows[0], missingField), id);
    assert.ok(pack.links.length >= project.stages.length, id);
  }
});

test('Проверка релиза отклоняет дату без времени, нулевую страницу и статус вне схемы', () => {
  const examples = examplesFor(coaching);
  examples['source-data'][0].received_at = '2026-12-04';
  assert.throws(() => validateProjectExamples(contracts[coaching], examples), /date-time/u);

  const pages = examplesFor(ocr);
  pages.files[0].pages = 0;
  assert.throws(() => validateProjectExamples(contracts[ocr], pages), /must be >= 1/u);

  const status = examplesFor(ocr);
  status.result[0].sync_status = 'Произвольное значение';
  assert.throws(() => validateProjectExamples(contracts[ocr], status), /must be equal to one of the allowed values/u);
});

test('Связь OCR и ссылка ассистента учитывают соответствие исходной записи', () => {
  const examples = examplesFor(ocr);
  examples.result[0].document_id = examples.files[1].document_id;
  assert.throws(() => validateProjectExamples(contracts[ocr], examples), /result\[1\] has no matching review reference/u);

  const data = examplesFor(assistant);
  const pack = pilotDataPackage(contracts[assistant], data);
  assert.doesNotThrow(() => validatePilotLinks(pack));
  data.allowed[0].version = '3.9';
  assert.throws(() => validatePilotLinks(pack), /allowed\[1\] has no matching documents reference/u);
  data.allowed[0].version = null;
  assert.throws(() => validatePilotLinks(pack), /allowed\[1\] has no matching documents reference/u);
});

test('Путь и контроль нагрузки зависят от задачи проекта', () => {
  const profile = id => pilotArchitecture(contracts[id]);
  assert.match(profile(coaching).path, /проверка наставником/u);
  assert.match(profile(ocr).measurement, /страницы в минуту/u);
  assert.match(profile(assistant).integration, /группа доступа/u);
  assert.match(profile('ru-alfa-ivr-voice-routing').measurement, /одновременных звонков/u);
  assert.match(profile('transaction-fraud-scoring').measurement, /поздних метках/u);
});
