import { quickEconomicsProjectId } from './economics.js';
import { num } from './model.js';
import { createQuickEconomicsDraft } from './quick-economics-model.js';

const units = {
  percent: '%',
  minutes: ' мин',
  seconds: ' с',
  hours: ' ч',
  ms: ' мс',
  rubles: ' ₽',
  count: '',
  text: ''
};
export const measurementUnits = Object.freeze(Object.keys(units));

// Each volume unit below matches the unit of work in the labor estimate.
export const laborComparisons = {
  [quickEconomicsProjectId]: { unit: 'сообщений', label: 'Время сотрудника на обращение', metric: 'Активное время сотрудника на обращение' },
  'complaint-investigation': { unit: 'дел', label: 'Время на разбор жалобы', metric: 'Трудозатраты на завершение' },
  'credit-document-extraction': { unit: 'пакетов', label: 'Время на обработку пакета', metric: 'Проверка и повторный ввод' },
  'aml-investigation-copilot': { unit: 'расследований', label: 'Время работы с одним делом', metric: 'Время работы с одним делом' },
  'payment-exception-assistant': { unit: 'платёжных исключений', label: 'Время на платёжное исключение', metric: 'Трудозатраты на завершение' },
  'reconciliation-breaks': { unit: 'позиций сверки', label: 'Время разбора позиции сверки', metric: 'Трудозатраты на завершение' },
  'procurement-request-assistant': { unit: 'закупочных комплектов', label: 'Время проверки комплекта', metric: 'Трудозатраты на завершение' },
  'dwh-data-assistant': { unit: 'аналитических запросов', label: 'Время на аналитический запрос', metric: 'Трудозатраты на завершение' }
};

export function comparisonValue(value, unit, threshold) {
  if (typeof value !== 'number') return value;
  const limit = threshold === 'min' ? '≥' : threshold === 'max' ? '≤' : '';
  if (unit === 'seconds' && value >= 60 && value % 60 === 0) return `${limit}${num(value / 60)} мин`;
  return `${limit}${num(value, unit === 'minutes' ? 3 : 2)}${units[unit]}`;
}

export function comparisonDelta({ before, after, unit, threshold, qualifier }) {
  if (!Number.isFinite(before) || !Number.isFinite(after) || unit === 'text' || threshold || qualifier) return null;
  if (unit !== 'percent' && before <= 0) return null;
  const change = unit === 'percent' ? after - before : (after - before) / before * 100;
  const magnitude = num(Math.abs(change), 1);
  const sign = magnitude === '0' ? '' : change < 0 ? '−' : '+';
  return `${sign}${magnitude}${unit === 'percent' ? ' п. п.' : '%'}`;
}

function modeledLabor(idea, result) {
  const spec = laborComparisons[idea.id];
  if (!spec || spec.unit !== idea.workload.unit || !result?.economics) return null;
  const { settings, economics } = result;
  const { releasedHours, riskVolume } = economics;
  const calls = idea.id === quickEconomicsProjectId;
  const monthly = calls ? createQuickEconomicsDraft(idea, settings).monthlyInquiries : settings.monthly;
  let workloadChange = 'нагрузка на команду прежняя';
  const hours = num(Math.abs(releasedHours), 1);
  if (releasedHours > 0) workloadChange = `команда высвобождает около ${hours} ч в месяц`;
  if (releasedHours < 0) workloadChange = `команде потребуется около ${hours} дополнительных часов в месяц`;
  return {
    row: { ...spec, unit: 'minutes', before: settings.beforeMinutes, after: settings.afterMinutes, origin: 'calculation' },
    scope: `${num(riskVolume, 1)} из ${num(monthly)} ${calls ? 'обращений' : spec.unit}`,
    workloadChange
  };
}

export function projectComparison(idea, discovery, result) {
  const plan = discovery.pilot;
  const planned = plan?.rows.map(row => ({ ...row, origin: 'plan' })) ?? [];
  const labor = modeledLabor(idea, result);
  const curated = [...planned, ...(labor ? [labor.row] : [])];
  const byMetric = new Map(curated.map(row => [row.metric, row]));
  const guardrail = idea.id === quickEconomicsProjectId ? undefined : discovery.metrics.find(metric => metric.kind === 'guardrail');
  const names = new Set([
    discovery.primary?.name, ...planned.map(row => row.metric), guardrail?.name,
    ...byMetric.keys(), ...discovery.metrics.map(metric => metric.name)
  ].filter(Boolean));
  const rows = [...names].slice(0, 3).map(name => {
    if (byMetric.has(name)) return byMetric.get(name);
    const metric = discovery.metrics.find(item => item.name === name);
    return {
      metric: name, unit: 'text', before: 'Замерить до пилота', origin: 'measurement',
      after: discovery.decisionTargets?.[metric.kind] || 'По результатам пилота'
    };
  });
  return {
    rows,
    requirement: plan?.requirement,
    labor: rows.includes(labor?.row) ? labor : null,
    published: discovery.published?.measurement ? discovery.published : null
  };
}
