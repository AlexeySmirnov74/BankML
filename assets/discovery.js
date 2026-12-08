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
  calculation: 'Из калькулятора',
  measurement: 'Замер на пилоте'
};

function markdownRow(cells) {
  return `| ${cells.map(value => String(value ?? '—')
    .replaceAll('\\', '\\\\').replaceAll('|', '\\|').replace(/\r?\n/g, ' ')).join(' | ')} |`;
}

function comparisonMarkdown({ rows, labor, requirement }) {
  const deltas = rows.map(comparisonDelta);
  const hasDelta = deltas.some(delta => delta !== null);
  const headings = ['Показатель', 'До пилота', 'Цель пилота', ...(hasDelta ? ['Разница'] : []), 'Основание'];
  return [
    '### Как может измениться результат',
    '',
    markdownRow(headings),
    markdownRow(headings.map(() => '---')),
    ...rows.map((row, index) => markdownRow([
      row.label || row.metric,
      comparisonValue(row.before, row.unit) ?? 'Замерить до пилота',
      comparisonValue(row.after, row.unit, row.threshold),
      ...(hasDelta ? [deltas[index]] : []),
      [comparisonOrigins[row.origin], row.basis].filter(Boolean).join(' — ')
    ])),
    '',
    ...(labor ? [`При охвате ${labor.scope} ${labor.workloadChange}.`, ''] : []),
    ...(requirement ? [requirement, ''] : [])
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
  return [
    '## Как проверить проект на пилоте',
    `С чем сравнить — ${discovery.baseline}`,
    'Исходные значения, выборку и пороги согласовать до пилота.',
    '',
    ...comparisonMarkdown(comparison),
    ...discovery.metrics.map(({kind, name, measure, source}) =>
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
