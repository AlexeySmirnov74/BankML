import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { estimate } from '../assets/model.js';
import { scenarioFor, validateScenario } from '../assets/scenario.js';
import { createQuickEconomicsDraft, estimateQuickEconomics, quickEconomicsProjectId, validateQuickEconomicsDraft } from '../assets/quick-economics-model.js';

const read = path => JSON.parse(readFileSync(new URL('../data/' + path, import.meta.url), 'utf8'));
const ideas = read('ideas.json');
const salaries = read('salaries.json');
const idea = ideas.find(item => item.id === quickEconomicsProjectId);

test('Сообщения определяют инфраструктуру, а обращения определяют трудозатраты', () => {
  const draft = createQuickEconomicsDraft(idea);
  assert.equal(draft.monthlyInquiries, idea.workload.defaultMonthly / 2);
  assert.equal(draft.messagesPerInquiry, 2);

  const advanced = { employees: 60, adoption: 0.6, eligibleShare: 0.7, cloudBase: 90_000, cloudUnit: 2 };
  const inputs = { ...draft, monthlyInquiries: 20_000, messagesPerInquiry: '2,5', environment: 'cloud' };
  const first = estimateQuickEconomics(idea, salaries, advanced, inputs);
  const second = estimateQuickEconomics(idea, salaries, advanced, { ...inputs, messagesPerInquiry: 5 });
  assert.deepEqual(first.errors, {});
  assert.equal(first.fields.monthlyMessages, 50_000);
  assert.equal(first.estimate.economics.eligible, 14_000);
  assert.equal(first.laborHoursBefore, 1_400);
  assert.equal(first.laborHoursBefore - first.laborHoursAfter, first.estimate.economics.releasedHours);
  assert.equal(first.estimate.economics.annualBenefit, 0);
  assert.equal(second.estimate.economics.releasedHours, first.estimate.economics.releasedHours);
  assert.equal(second.estimate.economics.infraMonthly - first.estimate.economics.infraMonthly, 100_000);
  assert.ok(second.estimate.economics.tco36 > first.estimate.economics.tco36);
  assert.deepEqual(first.estimate, estimate(idea, salaries, first.estimate.settings));
});

test('Денежный эффект требует основания и положительной явно введённой доли', () => {
  const draft = createQuickEconomicsDraft(idea);
  assert.equal(draft.realizationRatePct, '');
  assert.equal(draft.cashBasis, '');

  const incomplete = { ...draft, effectMode: 'cash' };
  const pending = estimateQuickEconomics(idea, salaries, {}, incomplete);
  assert.equal(pending.estimate, null);
  assert.deepEqual(Object.keys(pending.errors).sort(), ['cashBasis', 'realizationRatePct']);
  assert.ok(validateQuickEconomicsDraft({ ...incomplete, cashBasis: 'overtime', realizationRatePct: 0 }).errors.realizationRatePct);

  const result = estimateQuickEconomics(idea, salaries, {}, { ...incomplete, cashBasis: 'overtime', realizationRatePct: 23 });
  const e = result.estimate.economics;
  assert.equal(e.realizedPeople, e.capacityValue * 0.23);
  assert.equal(result.estimate.settings.quickCashBasis, 'overtime');
  assert.equal(result.estimate.settings.realizationRate, 0.23);
});

test('Денежный поток учитывает неполный месяц старта и линейный выход на плановый охват', () => {
  const { economics: e } = estimate(idea, salaries, {
    buildMonths: 1.5, effectMode: 'cash', quickCashBasis: 'overtime', realizationRate: 0.25
  });
  assert.equal(e.productionStartMonths, 2.5);
  assert.equal(e.monthlyBenefit, 853_125);
  const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 0.01, `${actual} ≈ ${expected}`);
  const benefitShares = [0, 0, 1 / 24, 1 / 3, 2 / 3, 23 / 24];
  const expectedNpv = e.months.reduce((balance, actual, index) => {
    const benefit = e.monthlyBenefit * (benefitShares[index] ?? 1);
    const opex = e.opex * (index < 2 ? 0 : index === 2 ? 0.5 : 1);
    close(actual.benefit, benefit);
    close(actual.opex, opex);
    close(actual.net, benefit - opex);
    return balance + (benefit - opex) / 1.15 ** ((index + 1) / 12);
  }, -e.investment);
  close(e.benefit36, e.monthlyBenefit * 32);
  close(e.npv36, expectedNpv);
  close(e.months.at(-1).cumulative, e.benefit36 - e.tco36);
  assert.equal(e.paybackMonths, 45);
});

test('При нулевом охвате более медленная обработка не создаёт трудозатрат', () => {
  const { economics: e } = estimate(idea, salaries, { employees: 0, beforeMinutes: 6, afterMinutes: 8 });
  assert.equal(e.releasedHours, 0);
  assert.equal(e.releasedFte, 0);
  assert.equal(e.annualBenefit, 0);
});

test('Порог покрытия OpEx учитывает насыщение команды на дробном объёме', () => {
  const settings = {
    employees: 1, beforeMinutes: 6.01, afterMinutes: 2, processSalaryGross: 3_000_000,
    effectMode: 'cash', quickCashBasis: 'overtime', realizationRate: 0.28420671346
  };
  const { economics: e } = estimate(idea, salaries, settings);
  assert.equal(e.breakEvenVolume, 3195);
  assert.ok(e.monthlyBenefit > e.opex);
  const { economics: below } = estimate(idea, salaries, { ...settings, realizationRate: 0.28 });
  assert.ok(below.monthlyBenefit < below.opex);
  assert.equal(below.breakEvenVolume, null);
});

test('Валидация отклоняет объём выше предела до расчёта ресурсов', () => {
  const draft = createQuickEconomicsDraft(idea);
  const limit = estimateQuickEconomics(idea, salaries, {}, { ...draft, monthlyInquiries: 500_000_001, messagesPerInquiry: 2 });
  assert.ok(limit.errors.monthlyInquiries);
  assert.equal(limit.fields.monthlyMessages, null);
  assert.equal(limit.estimate, null);

  const invalid = validateQuickEconomicsDraft({ ...draft, monthlyInquiries: '10.5', messagesPerInquiry: '101', beforeMinutes: 0, afterMinutes: '' });
  assert.deepEqual(Object.keys(invalid.errors).sort(), ['afterMinutes', 'beforeMinutes', 'messagesPerInquiry', 'monthlyInquiries']);
});

test('Сценарий прототипа сохраняет единицы и переводит прежний денежный режим в резерв времени', () => {
  const draft = createQuickEconomicsDraft(idea);
  const result = estimateQuickEconomics(idea, salaries, {}, { ...draft, monthlyInquiries: 22_000, messagesPerInquiry: 4, effectMode: 'cash', realizationRatePct: 25, cashBasis: 'hiring' });
  const saved = scenarioFor(idea, result.estimate.settings);
  assert.deepEqual(validateScenario(JSON.parse(JSON.stringify(saved)), idea), saved);
  assert.equal(saved.settings.monthly, 88_000);
  assert.equal(saved.settings.messagesPerInquiry, 4);
  assert.equal(saved.settings.quickCashBasis, 'hiring');

  const old = { ...saved, settings: { monthly: 35_000, effectMode: 'cash', realizationRate: 0.5, beforeMinutes: 9 } };
  const restored = validateScenario(old, idea).settings;
  assert.equal(restored.effectMode, 'capacity');
  assert.equal(restored.realizationRate, 0.5);
  assert.equal(restored.beforeMinutes, 9);
  assert.equal(restored.monthly, 35_000);
  assert.equal(estimate(idea, salaries, restored).economics.realizedPeople, 0);
  assert.equal(createQuickEconomicsDraft(idea, restored).realizationRatePct, '');
  assert.throws(() => validateScenario({ ...saved, settings: { ...saved.settings, quickCashBasis: '' } }, idea), /допустимым диапазоном/);
});

test('Другие проекты сохраняют исходную единицу расчёта и формат сценария', () => {
  const other = ideas.find(item => item.id === 'employee-knowledge');
  const r = estimate(other, salaries, { monthly: 900, effectMode: 'cash', realizationRate: 0.5 });
  assert.equal(r.economics.eligible, 900);
  assert.ok(r.economics.realizedPeople > 0);
  assert.equal(Object.hasOwn(r.settings, 'messagesPerInquiry'), false);
  assert.equal(Object.hasOwn(r.settings, 'quickCashBasis'), false);
  assert.deepEqual(validateScenario(scenarioFor(other, r.settings), other).settings, r.settings);
});
