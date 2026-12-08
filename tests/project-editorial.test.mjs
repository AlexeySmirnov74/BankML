import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { projectEditorial } from '../scripts/project-editorial.mjs';

const load = async name => JSON.parse(await readFile(new URL(`../data/${name}.json`, import.meta.url), 'utf8'));
const [ideas, contracts] = await Promise.all([load('ideas'), load('project-contracts')]);
const sourceById = new Map(ideas.map(idea => [idea.id, idea]));
const model = id => projectEditorial(sourceById.get(id), contracts[id]);

test('Публичные материалы сохраняют источники, статусы и плановые параметры для всех карточек', () => {
  for (const raw of ideas) {
    const item = model(raw.id);
    assert.equal(item.id, raw.id);
    assert.equal(item.title, raw.title);
    assert.deepEqual(item.implementation && { ...item.implementation, evidence: raw.implementation.evidence }, raw.implementation);
    assert.deepEqual(item.attribution.public_source, raw.attribution.public_source);
    assert.deepEqual(item.workload, raw.workload);
    assert.deepEqual(item.economics.people_fot, raw.economics.people_fot);
    assert.deepEqual(item.architecture, contracts[raw.id].stages.map(stage => stage.description));
    assert.ok(item.inputs.every(input => input.detail.trim() && input.minVolume.trim()), raw.id);
    assert.ok(item.acceptance.every(criterion => criterion.trim()), raw.id);
    assert.equal(item.economics.money_impact.monthly_baseline_rub, 0);
    assert.equal(item.economics.money_impact.reduction_rate, 0);
    assert.equal(item.economics.money_impact.attribution_rate, 0);
    assert.equal(item.economics.money_impact.default_enabled, false);
  }
});

test('АТБ описывает вход и критерии сопоставления портретов без примера заявки', () => {
  const project = model('ru-atb-loan-face-match');
  assert.equal(project.inputs[0].detail, 'Селфи клиента и портрет из его паспорта.');
  assert.match(project.acceptance.join(' '), /ложных совпадений и ложных отказов/u);
  assert.match(project.problem, /кредитной заявки в мобильном приложении/u);
  assert.doesNotMatch(JSON.stringify({ problem: project.problem, inputs: project.inputs, acceptance: project.acceptance }), /демонстрац|синтетическ|учебн|ATB-APP/iu);
});

test('У ВТБ OCR численные пороги проверки оставлены на согласование', () => {
  const project = model('ru-vtb-mobile-identity-ocr');
  assert.doesNotMatch(JSON.stringify({ inputs: project.inputs, acceptance: project.acceptance, decisions: project.adr.open_questions }), /3000|500|1000|98%|синтетическ/iu);
  assert.match(project.acceptance.join(' '), /точность критичных полей.*согласованн/iu);
});
