import { discoveryExamples } from './discovery-examples.js';
import { discoveryProfile } from './discovery-profiles.js';
import { discoveryPublished } from './discovery-published.js';
import { pilotTargets } from './discovery-pilot-targets.js';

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

export function discoveryMarkdown(discovery) {
  return [
    '## Как проверить проект на пилоте',
    `С чем сравнить — ${discovery.baseline}`,
    'Исходные значения, выборку и пороги согласовать до пилота.',
    '',
    ...discovery.metrics.map(({kind, name, measure, source}) =>
      `- ${metricKinds[kind]} — ${name}\n  ${measure}\n  Источник замера — ${source}`),
    ...(discovery.steps || []).map(({owner, action, output}) => `- ${owner}. ${action} Результат — ${output}`),
    discovery.decision || '',
    ...(discovery.published ? [
      '', '### Результат из публикации', discovery.published.text, discovery.published.context,
      `${discovery.published.label} — ${discovery.published.url}`
    ] : []),
    ''
  ];
}
