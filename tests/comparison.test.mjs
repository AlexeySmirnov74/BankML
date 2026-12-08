import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { compareUrl, compareView, readCompareIds } from '../assets/compare.js';
import { monetaryEffectStatus } from '../assets/economics.js';
import { estimate } from '../assets/model.js';

const read = name => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url), 'utf8'));
const ideas = read('ideas'), salaries = read('salaries'), contracts = read('project-contracts');
const employee = ideas.find(({ id }) => id === 'employee-knowledge');
const gazprom = ideas.find(({ id }) => id === 'ru-gazprombank-aml-payment-ner');

test('Ссылка передаёт не больше трёх известных уникальных проектов в исходном порядке', () => {
  const ids = [employee.id, '<foreign-bank>', employee.id, gazprom.id, 'client-knowledge-assistant', 'aml-investigation-copilot'];
  const url = compareUrl('https://bankml.ru/projects/employee-knowledge/?volume=1234#settings', ids);
  assert.equal(url.pathname, '/');
  assert.equal(url.hash, '');
  assert.deepEqual([...new Set(url.searchParams.keys())], ['view', 'project']);
  assert.deepEqual(readCompareIds(url.searchParams, ideas), [employee.id, gazprom.id, 'client-knowledge-assistant']);
  assert.deepEqual(readCompareIds(new URLSearchParams('view=compare&project=unknown'), ideas), []);
  assert.equal(readCompareIds(new URLSearchParams('view=compare'), ideas), null);
});

test('Денежный эффект отличает отсутствие оценки, оценённый ноль и ошибку вводных', () => {
  const initial = estimate(employee, salaries);
  assert.equal(initial.economics.annualBenefit, 0);
  assert.equal(monetaryEffectStatus(initial), 'unassessed');

  const measuredZero = estimate(employee, salaries, { impactEnabled: true, baselineLoss: 0 });
  assert.equal(measuredZero.economics.annualBenefit, 0);
  assert.equal(monetaryEffectStatus(measuredZero), 'assessed');

  const invalid = estimate(employee, salaries, { errorEnabled: true, baselineFP: 900, baselineFN: 200 });
  assert.equal(monetaryEffectStatus(invalid), 'invalid');
});

test('Таблица сравнивает одинаковые критерии, считает только загруженные проекты и показывает источник замера', () => {
  const render = (idea, settings, status) => ({
    idea, status, contract: status ? null : contracts[idea.id],
    estimate: status ? null : estimate(idea, salaries, settings)
  });
  const html = compareView([render(employee), render(gazprom, { monthly: 12_345, environment: 'cloud' })]);
  assert.match(html, /<th scope="row">Команда пилота<\/th>[\s\S]*?ФОТ с начислениями/u);
  assert.match(html, /Цель пилота · ≥90%/u);
  assert.match(html, /12\s345 [^<]+\/мес\.<\/strong><small>Корпоративное облако/u);
  assert.match(html, /https:\/\/www\.gazprombank\.tech\/blog\/1217\//u);
  assert.match(html, /Корректно извлечённые сущности — 90%/u);
  assert.equal(html.match(/Не оценён/gu)?.length, 2);
  assert.doesNotMatch(html, /0 тыс\. ₽/u);
  assert.match(compareView([render(employee, {}, 'error')]), /Повторить загрузку/u);
});
