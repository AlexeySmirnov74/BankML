import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {bankBrief} from '../assets/bank-views.js';
import {projectComparison} from '../assets/discovery-comparison.js';
import {discoveryQuality} from '../assets/discovery-view.js';
import {projectDiscovery} from '../assets/discovery.js';
import {printView} from '../assets/handbook.js';
import {buildLaunchPlan} from '../assets/launch-plan.js';
import {estimate} from '../assets/model.js';

const load = name => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url), 'utf8'));
const ideas = new Map(load('ideas').map(idea => [idea.id, idea]));
const salaries = load('salaries');
const contracts = load('project-contracts');

const referenceCases = [
  ['ru-alfa-operator-ai-coaching', 'Повтор ошибки после обучения', 'Владелец программы обучения контакт-центра'],
  ['ru-vtb-mobile-identity-ocr', 'Анкеты, принятые с первого предъявления', 'Руководитель выездного розничного сервиса'],
  ['client-knowledge-assistant', 'Подтверждённые полезные ответы', 'Руководитель клиентского сервиса']
];

test('Карточка, план запуска и выгрузки используют одни условия оценки и одного принимающего', () => {
  for (const [id, metric, approver] of referenceCases) {
    const idea = ideas.get(id), contract = contracts[id], cost = estimate(idea, salaries);
    const discovery = projectDiscovery(idea, contract);
    const {assessment} = discovery;
    const comparison = projectComparison(idea, discovery, cost);
    const quality = discoveryQuality(discovery);
    const [, , , verification, pilot, approval] = buildLaunchPlan(idea, contract, cost.staffing);
    const markdown = bankBrief(idea, cost, contract);
    const brief = printView(idea, contract, cost);
    assert.equal(assessment.primary.name, metric, id);
    assert.equal(assessment.approver, approver, id);
    assert.equal(approval.lead, approver, id);
    assert.equal(comparison.baseline, assessment.baseline, id);
    assert.ok([...comparison.pairs, ...comparison.targets, ...comparison.checks].some(row => (row.name || row.metric) === metric), id);
    assert.ok(pilot.actions.some(({task}) => task.includes(assessment.observation)), id);
    assert.ok(approval.gate.includes(assessment.decision), id);
    assert.ok(verification.actions.some(({task}) => task.includes(assessment.criteria.find(row => row.kind === 'guardrail').name)), id);
    for (const text of [quality, markdown, brief]) {
      for (const phrase of [metric, approver, assessment.observation, assessment.stop]) assert.ok(text.includes(phrase), `${id}: ${phrase}`);
      if (assessment.requirement) assert.ok(text.includes(assessment.requirement), id);
    }
    if (assessment.requirement) assert.ok(verification.gate.includes(assessment.requirement), id);
    if (id === 'ru-alfa-operator-ai-coaching') {
      assert.doesNotMatch(JSON.stringify([verification, pilot, approval]), /NDCG|утверждённую сортировку/u);
      assert.ok(verification.actions.some(({task}) => task.includes('независимому наставнику')));
      assert.ok(approval.actions.some(({task}) => task.includes('Упражнения, принятые без замены')));
    }
  }
});

test('Профиль без авторской цели использует свой контроль и согласование порога до старта', () => {
  const id = 'ru-psb-payment-scan';
  const idea = ideas.get(id);
  const unplanned = {...idea, id: 'ocr-example'};
  const {assessment} = projectDiscovery(unplanned, contracts[id]);
  assert.equal(assessment.primary.name, 'Критичные поля без исправлений');
  assert.equal(assessment.criteria.find(metric => metric.kind === 'guardrail').name, 'Нечитаемые документы на ручном маршруте');
  assert.equal(assessment.requirement, undefined);
  assert.ok(assessment.criteria.every(metric => metric.target === undefined));
  assert.match(assessment.decision, /согласованной цели/u);
});
