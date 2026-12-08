import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { artifactSchema, artifactView, csvFor, demoBrief, demoControls, demoData, demoOverview, demoQuality } from '../assets/demo.js';
import { validateProjectContracts } from '../scripts/project-contracts.mjs';

const read = name => JSON.parse(readFileSync(new URL('../data/' + name + '.json', import.meta.url), 'utf8'));
const ideas = read('ideas');
const contracts = read('project-contracts');

test('Спецификации всех проектов связывают входы, поля и результаты этапов', () => {
  assert.equal(Object.keys(contracts).length, ideas.length);
  for (const { id } of ideas) {
    const contract = contracts[id];
    assert.equal(contract.id, id);
    const { artifacts, stages, technical } = contract;
    const ids = new Set(artifacts.map(artifact => artifact.id));
    assert.equal(ids.size, artifacts.length, id);
    for (const key of [contract.result, technical.inputContract, technical.outputContract]) {
      assert.ok(ids.has(key), `${id}/${key}`);
    }
    for (const stage of stages) {
      assert.ok(stage.title && stage.description && stage.actor && stage.check && stage.exception, id);
      assert.ok(ids.has(stage.output) && stage.inputs.length && stage.inputs.every(key => ids.has(key)), id);
      assert.ok(!stage.inputs.includes(stage.output), id);
    }
  }
});

test('CSV и JSON Schema описывают рабочие поля', () => {
  for (const contract of Object.values(contracts)) {
    for (const artifact of contract.artifacts) {
      const { id, columns } = artifact;
      const schema = artifactSchema(artifact);
      assert.ok(columns.length, `${contract.id}/${id}`);
      assert.equal(schema.additionalProperties, false, id);
      assert.deepEqual(Object.keys(schema.properties), columns.map(column => column.key), id);
      for (const key of ['rows', 'content', 'metrics', 'diagram']) {
        assert.ok(!Object.hasOwn(artifact, key), `${contract.id}/${id}/${key}`);
      }
      const csv = csvFor(artifact);
      assert.equal(csv.split(/\r?\n/).length, columns.length + 1, id);
      assert.ok(csv.includes('Поле') && csv.includes('Формат'), id);
    }
  }
});

test('Таблицы всех проектов сохраняют точные ключи полей с переносами по подчёркиваниям', () => {
  for (const contract of Object.values(contracts)) {
    for (const artifact of contract.artifacts) {
      const html = artifactView(contract, artifact);
      const rows = [...html.matchAll(/<tr data-field="([^"]+)"><th scope="row">[^<]*<code>(.*?)<\/code><\/th>/g)];
      const keys = artifact.columns.map(({ key }) => key);
      const where = `${contract.id}/${artifact.id}`;
      assert.deepEqual(rows.map(row => row[1]), keys, where);
      assert.deepEqual(rows.map(row => row[2]), keys.map(key => key.replaceAll('_', '_<wbr>')), where);
    }
  }
});

test('Ключ поля английский, подпись и описание остаются русскими', () => {
  const id = 'ru-atb-loan-face-match';
  const contract = structuredClone(contracts[id]);
  const input = contract.artifacts.find(artifact => artifact.id === contract.technical.inputContract);
  const selfie = input.columns.find(column => column.key === 'selfie_ref');
  assert.equal(selfie.label, 'Ссылка на селфи');
  assert.match(csvFor(input), /"selfie_ref";"Ссылка на селфи"/u);
  assert.ok(Object.hasOwn(artifactSchema(input).properties, 'selfie_ref'));
  validateProjectContracts([{ id }], { [id]: contract });
  for (const invalid of ['селфи', 'selfie_', 'selfie__ref']) {
    selfie.key = invalid;
    assert.throws(() => validateProjectContracts([{ id }], { [id]: contract }), /Field key must use English snake_case/);
  }
});

test('Профильные проверки сохраняют смысл разных задач', () => {
  const stages = id => JSON.stringify(contracts[id].stages);
  assert.match(stages('ru-mkb-call-quality-analytics'), /обрывается.*ручную проверку/);
  assert.match(stages('ru-raiffeisen-collateral-valuation'), /целевое значение не является признаком/i);
  assert.match(stages('ru-otp-recruitment-resume-search'), /NDCG/);
  const valuation = contracts['ru-raiffeisen-collateral-valuation'];
  assert.ok(valuation.artifacts[0].columns.some(column => column.key === 'area_sqm'));
  const features = valuation.artifacts.find(artifact => artifact.id === 'features').columns;
  assert.ok(!features.some(column => column.key === 'transaction_price_mln_rub'));
});

test('В контрактах задан ответственный за риски и маршрут отказа', () => {
  for (const { id, technical } of Object.values(contracts)) {
    assert.ok(technical.controls.length >= 7 && technical.tests.length >= 6, id);
    assert.ok(technical.risks.length >= 2 && technical.risks.every(risk => risk.owner && risk.detection && risk.response), id);
    assert.equal(technical.launch.length, 4, id);
    assert.ok(technical.tests.some(item => item.id === 'AT-03'), id);
    assert.ok(technical.tests.some(item => item.id === 'AT-05'), id);
  }
});

test('HTML экранирует описания, CSV защищает текст ячеек', () => {
  const contract = structuredClone(contracts[ideas[0].id]);
  const marked = '<span>Рабочее поле</span>';
  contract.title = marked;
  contract.context = marked;
  contract.artifacts[0].columns[0].description = marked;
  const html = demoOverview(ideas[0], contract) + demoData(contract);
  assert.ok(!html.includes(marked));
  assert.ok(html.includes('&lt;span&gt;Рабочее поле&lt;/span&gt;'));
  const csv = csvFor({ columns: [{key:'formula', label:'Поле', type:'string', description:'=текст'}] });
  assert.ok(csv.includes("'=текст"));
});

test('Все карточки, спецификации и Markdown отображают этапы и проверки', () => {
  for (const idea of ideas) {
    const contract = contracts[idea.id];
    const html = demoOverview(idea, contract) + demoData(contract) + demoQuality(idea, contract) + demoControls(idea, contract);
    assert.doesNotMatch(html, /undefined|NaN|data-play|data-step|animateMotion/, idea.id);
    assert.match(html, /описание полей/i, idea.id);
    const brief = demoBrief(contract);
    assert.ok(brief.includes(contract.outcome), idea.id);
    assert.ok(brief.includes(contract.stages[0].title), idea.id);
    assert.match(brief, /Испытания до запуска/, idea.id);
  }
});
