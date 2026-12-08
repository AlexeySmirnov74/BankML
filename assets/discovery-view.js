import { safe } from './demo.js';
import { metricKinds } from './discovery.js';

export function discoveryOverview(idea, demo, discovery) {
  const { primary, metrics, verification } = discovery;
  const indicators = [primary, metrics.find(metric => metric.kind === 'guardrail')].filter(Boolean);
  const current = discovery.current || (idea.implementation ? discovery.baseline : idea.problem || demo?.context || discovery.baseline);
  const proposed = discovery.proposed || demo?.outcome || idea.guide?.aiRole?.output;
  return `<div class="demo-intro discovery-intro">
    <h3>${safe(discovery.heading || demo?.title || idea.title)}</h3>
  </div>
  <dl class="discovery-process">
    <div><dt>Базовый процесс</dt><dd>${safe(current)}</dd></div>
    ${proposed ? `<div><dt>Предлагаемый процесс</dt><dd>${safe(proposed)}</dd></div>` : ''}
  </dl>
  ${verification ? `<p class="discovery-verification"><strong>Что проверить в результате.</strong> ${safe(verification)}</p>` : ''}
  <div class="discovery-check">
    <h3>Что проверить на пилоте</h3>
    <ul>${indicators.map(({kind, name}) => `<li><span>${metricKinds[kind]}</span><strong>${safe(name)}</strong></li>`).join('')}</ul>
    <button class="text-button" type="button" data-tab="quality">Как измерить</button>
  </div>`;
}

export function publishedMetricView(metric, sourceUrl) {
  if (!metric) return '';
  return `<aside class="discovery-published" aria-label="Результат из публикации">
    <strong>Результат из публикации</strong>
    <p>${safe(metric.text)}</p><p>${safe(metric.context)}</p>
    ${metric.url === sourceUrl ? '' : `<a href="${safe(metric.url)}" target="_blank" rel="noopener noreferrer">${safe(metric.label)}</a>`}
  </aside>`;
}

export function discoveryQuality(discovery) {
  return `<section class="content-card discovery-quality" aria-labelledby="pilot-measures-heading">
    <h2 id="pilot-measures-heading">Метрики пилота</h2>
    <p><strong>С чем сравнить.</strong> ${safe(discovery.baseline)}</p>
    <p class="discovery-note">Исходные значения, период проверки и пороги согласуйте по данным банка до старта.</p>
    <dl class="discovery-measures">
    ${discovery.metrics.map(({kind, name, measure, source}) => `<div data-metric-kind="${kind}">
      <dt><span>${metricKinds[kind]}</span>${safe(name)}</dt>
      <dd><p>${safe(measure)}</p><p class="discovery-note"><strong>Источник замера.</strong> ${safe(source)}</p></dd>
    </div>`).join('')}
    </dl>
  </section>`;
}

export function discoveryPlanning(discovery) {
  if (!discovery.steps?.length) return '';
  return `<section class="content-card discovery-plan" aria-labelledby="discovery-plan-heading">
    <h2 id="discovery-plan-heading">Что выяснить перед пилотом</h2>
    <ol class="discovery-steps">${discovery.steps.map(({owner, action, output}) => `<li>
      <div><h3>${safe(owner)}</h3><p>${safe(action)}</p><p class="discovery-note"><strong>Результат.</strong> ${safe(output)}</p></div>
    </li>`).join('')}</ol>
    <p class="discovery-decision"><strong>Решение по пилоту.</strong> ${safe(discovery.decision)}</p>
  </section>`;
}
