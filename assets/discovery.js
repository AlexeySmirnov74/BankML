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

export function projectDiscovery(idea, demo) {
  const profile = discoveryExamples[idea.id] || discoveryProfile(idea, demo);
  return {
    ...profile,
    primary: profile.metrics.find(metric => metric.kind === 'outcome'),
    pilot: pilotTargets[idea.id],
    published: discoveryPublished[idea.id]
  };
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
      const target = comparisonValue(row.after, row.unit, row.threshold);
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
  return [
    `## ${pilotTitle || 'Как проверить проект на пилоте'}`,
    '',
    ...(pilotExample ? [pilotExample, ''] : []),
    ...(baseline ? [`С чем сравнить — ${baseline}`, ''] : []),
    ...pairedComparisonMarkdown(pairs),
    ...plannedTargetsMarkdown(targets),
    ...(labor ? [`При охвате ${labor.scope} ${labor.workloadChange}.`, ''] : []),
    ...(requirement ? [requirement, ''] : []),
    '### Метрики и источники замера',
    '',
    ...metrics.map(({kind, name, measure, source}) =>
      `- ${metricKinds[kind]} — ${name}\n  ${measure}\n  Источник замера — ${source}`),
    ...(discovery.steps || []).map(({owner, action, output}) => `- ${owner}. ${action} Результат — ${output}`),
    discovery.decision || '',
    ...(discovery.published ? [
      '', '### Результат из публикации', discovery.published.text, discovery.published.context,
      ...publishedMeasurementMarkdown(comparison.published?.measurement),
      `${discovery.published.label} — ${discovery.published.url}`
    ] : []),
    ''
  ];
}
