import { discoveryExamples } from './discovery-examples.js';
import { discoveryProfile } from './discovery-profiles.js';
import { discoveryPublished } from './discovery-published.js';
import { pilotTargets } from './discovery-pilot-targets.js';
import { comparisonDelta, comparisonValue } from './discovery-comparison.js';

export const metricKinds = {
  outcome: 'Основная метрика',
  guardrail: 'Ограничение',
  diagnostic: 'Дополнительная метрика',
  economic: 'Экономика'
};

function pilotAssessment(idea, profile, primary, pilot) {
  const targets = new Map((pilot?.rows || []).map(target => [target.metric, target]));
  const named = new Set(profile.overviewMetrics);
  const criteria = profile.metrics
    .filter(({kind, name}) => kind === 'outcome' || kind === 'guardrail' || targets.has(name) || named.has(name))
    .map(metric => ({ ...metric, target: targets.get(metric.name) }));
  const defaults = profile.assessment;
  return {
    baseline: profile.baseline,
    primary: criteria.find(metric => metric.name === primary.name),
    criteria,
    requirement: pilot?.requirement,
    approver: defaults?.approver || idea.departments?.[0]?.name || 'Владелец процесса',
    decision: profile.decision || `Продолжать, если результат по показателю «${primary.name}» соответствует согласованной цели в сравнении с базовым способом, обязательные ограничения соблюдены, а польза оправдывает стоимость.`,
    stop: defaults?.stop || idea.discovery_nogo?.stop_factors?.find(({code}) => code === 'INPUT')?.condition,
    prerequisite: defaults?.prerequisite,
    observation: defaults?.observation,
    test: defaults?.test,
    pilotAction: defaults?.pilotAction,
    fallback: defaults?.fallback
  };
}

export function projectDiscovery(idea, demo) {
  const profile = discoveryExamples[idea.id] || discoveryProfile(idea, demo);
  const primary = profile.metrics.find(metric => metric.kind === 'outcome');
  const pilot = pilotTargets[idea.id];
  return {
    ...profile,
    primary,
    pilot,
    assessment: pilotAssessment(idea, profile, primary, pilot),
    published: discoveryPublished[idea.id]
  };
}

export function pilotTargetText(target) {
  return comparisonValue(target.after, target.unit, target.threshold);
}

const comparisonOrigins = {
  plan: 'Плановый ориентир',
  calculation: 'Из калькулятора'
};

function markdownRow(cells) {
  return `| ${cells.map(value => String(value ?? '—')
    .replaceAll('\\', '\\\\').replaceAll('|', '\\|').replace(/\r?\n/g, ' ')).join(' | ')} |`;
}

function pairedComparisonMarkdown(pairs) {
  if (!pairs.length) return [];
  const deltas = pairs.map(comparisonDelta);
  const hasDelta = deltas.some(delta => delta !== null);
  const headings = ['Показатель', 'До пилота', 'Цель пилота', ...(hasDelta ? ['Разница'] : []), 'Основание'];
  return [
    '### Как может измениться результат',
    '',
    markdownRow(headings),
    markdownRow(headings.map(() => '---')),
    ...pairs.map((row, index) => markdownRow([
      row.label || row.metric,
      comparisonValue(row.before, row.unit),
      comparisonValue(row.after, row.unit, row.threshold),
      ...(hasDelta ? [deltas[index]] : []),
      [comparisonOrigins[row.origin], row.basis].filter(Boolean).join(' — ')
    ])),
    ''
  ];
}

function plannedTargetsMarkdown(targets) {
  if (!targets.length) return [];
  return [
    '### Плановые цели пилота',
    '',
    ...targets.map(row => {
      const target = pilotTargetText(row);
      return `- ${row.label || row.metric} — ${target}${row.basis ? `. ${row.basis}` : ''}`;
    }),
    ''
  ];
}

function publishedMeasurementMarkdown(measurement) {
  if (!measurement) return [];
  const { label, before, after, unit, threshold, qualifier, denominator, period } = measurement;
  const beforeValue = comparisonValue(before, unit);
  const afterValue = comparisonValue(after, unit, threshold);
  const delta = comparisonDelta(measurement);
  const value = `${beforeValue === undefined ? '' : `${beforeValue} → `}${qualifier === 'approx' ? '≈ ' : ''}${afterValue}`;
  return [
    '',
    `${label} — ${value}${delta === null ? '' : ` (${delta})`}.`,
    [denominator, period].filter(Boolean).join(' · '),
    ''
  ];
}

export function discoveryMarkdown(discovery, comparison) {
  const { pairs, targets, checks, baseline, pilotTitle, pilotExample, labor, requirement } = comparison;
  const checkNames = new Set(checks.map(check => check.name));
  const metrics = [...checks, ...discovery.metrics.filter(metric => !checkNames.has(metric.name))];
  const {approver, observation, decision, stop, prerequisite} = discovery.assessment;
  return [
    `## ${pilotTitle || 'Как проверить проект на пилоте'}`,
    '',
    ...(pilotExample ? [pilotExample, ''] : []),
    ...(baseline ? [`С чем сравнить — ${baseline}`, ''] : []),
    ...(prerequisite ? [`Первое условие запуска — ${prerequisite}`] : []),
    `Принимает результаты — ${approver}.`,
    ...(observation ? [`Окно наблюдения — ${observation}`] : []),
    '',
    ...pairedComparisonMarkdown(pairs),
    ...plannedTargetsMarkdown(targets),
    ...(labor ? [`При охвате ${labor.scope} ${labor.workloadChange}.`, ''] : []),
    ...(requirement ? [requirement, ''] : []),
    '### Метрики и источники замера',
    '',
    ...metrics.map(({kind, name, measure, source}) =>
      `- ${metricKinds[kind]} — ${name}\n  ${measure}\n  Источник замера — ${source}`),
    ...(discovery.steps || []).map(({owner, action, output}) => `- ${owner}. ${action} Результат — ${output}`),
    `Решение по пилоту — ${decision}`,
    ...(stop ? [`Стоп-сигнал — ${stop}`] : []),
    ...(discovery.published ? [
      '', '### Результат из публикации', discovery.published.text, discovery.published.context,
      ...publishedMeasurementMarkdown(comparison.published?.measurement),
      `${discovery.published.label} — ${discovery.published.url}`
    ] : []),
    ''
  ];
}
