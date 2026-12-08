import { safe } from './demo.js';
import { metricKinds } from './discovery.js';
import { quickEconomicsProjectId } from './economics.js';
import { comparisonDelta, comparisonValue, projectComparison } from './discovery-comparison.js';

function comparisonEvidence(published) {
  const { measurement: m } = published;
  const before = comparisonValue(m.before, m.unit);
  const after = comparisonValue(m.after, m.unit, m.threshold);
  const delta = comparisonDelta(m);
  return `<aside class="discovery-comparison-evidence" aria-label="Результат из публикации">
    <div><strong>${safe(m.label)}</strong> <span>Из публикации</span></div>
    <p class="discovery-evidence-value">${before === undefined ? '' : `${safe(before)} → `}${m.qualifier === 'approx' ? '≈ ' : ''}${safe(after)}${delta === null ? '' : ` <small>${safe(delta)}</small>`}</p>
    <p class="discovery-note">${safe(m.denominator)}${m.period ? ` · ${safe(m.period)}` : ''}</p>
    <a href="${safe(published.url)}" target="_blank" rel="noopener noreferrer">${safe(published.label)}</a>
  </aside>`;
}

function comparisonTable(idea, pairs) {
  const clientPilot = idea.id === quickEconomicsProjectId;
  const deltas = pairs.map(comparisonDelta);
  const hasDelta = deltas.some(delta => delta !== null);
  const beforeLabel = clientPilot ? 'Без ИИ' : 'До пилота';
  const afterLabel = clientPilot ? 'С ИИ' : 'Цель пилота';
  const layout = [hasDelta && 'discovery-comparison-with-deltas', !clientPilot && 'discovery-comparison-stacked'].filter(Boolean).join(' ');
  const cell = (value, label) => `<td role="cell">${clientPilot ? '' : `<span class="discovery-column-label" aria-hidden="true">${label}</span>`}${safe(value)}</td>`;
  return `<table role="table" aria-labelledby="pilot-comparison-heading" class="${layout}">
      <thead role="rowgroup"><tr role="row"><th scope="col" role="columnheader">Показатель</th><th scope="col" role="columnheader">${beforeLabel}</th><th scope="col" role="columnheader">${afterLabel}</th>${hasDelta ? '<th scope="col" role="columnheader">Разница</th>' : ''}</tr></thead>
      <tbody role="rowgroup">${pairs.map((row, index) => {
        const before = comparisonValue(row.before, row.unit);
        const after = comparisonValue(row.after, row.unit, row.threshold);
        const basis = row.basis ? `<small>${safe(row.basis)}</small>` : '';
        const origin = row.origin === 'calculation' ? '<small>Из калькулятора</small>' : '';
        return `<tr data-metric-origin="${row.origin}" role="row"><th scope="row" role="rowheader">${safe(row.label || row.metric)}${origin}${basis}</th>${cell(before, beforeLabel)}${cell(after, afterLabel)}${hasDelta ? cell(deltas[index] ?? '—', 'Разница') : ''}</tr>`;
      }).join('')}</tbody>
    </table>`;
}

function pilotTargetsView(targets) {
  if (!targets.length) return '';
  return `<div class="discovery-pilot-targets">
    <h4>${targets.length === 1 ? 'Цель пилота' : 'Цели пилота'}</h4>
    <dl class="discovery-pilot-points">${targets.map(row => `<div data-pilot-target>
      <dt>${safe(row.label || row.metric)}</dt>
      <dd><strong>${safe(comparisonValue(row.after, row.unit, row.threshold))}</strong> ${safe(row.basis)}</dd>
    </div>`).join('')}</dl>
  </div>`;
}

function pilotChecksView({ checks, baseline, pilotExample }) {
  if (!checks.length && !pilotExample) return '';
  return `<div class="discovery-pilot-checks">
    ${pilotExample ? `<p><strong>Пример из карточки.</strong> ${safe(pilotExample)}</p>` : ''}
    ${checks.length ? `
      <p class="discovery-note"><strong>С чем сравнить.</strong> ${safe(baseline)}</p>
      <dl class="discovery-pilot-points">${checks.map(({ name, measure }) => `<div data-pilot-check>
        <dt>${safe(name)}</dt><dd>${safe(measure)}</dd>
      </div>`).join('')}</dl>` : ''}
  </div>`;
}

function comparisonView(idea, comparison) {
  const { pairs, targets, published, labor, requirement, pilotTitle } = comparison;
  const clientPilot = idea.id === quickEconomicsProjectId;
  const heading = pairs.length ? 'Как может измениться результат' : pilotTitle;
  return `<section class="discovery-comparison" aria-labelledby="pilot-comparison-heading">
    <h3 id="pilot-comparison-heading">${safe(heading)}</h3>
    ${published ? comparisonEvidence(published) : ''}
    ${clientPilot ? '<p class="discovery-note">Доли — ориентиры для пилота. Активное время сотрудника берём из калькулятора.</p>' : ''}
    ${pairs.length ? comparisonTable(idea, pairs) : ''}
    ${labor ? `<p class="discovery-comparison-impact">При охвате <strong>${safe(labor.scope)}</strong> ${safe(labor.workloadChange)}.</p>` : ''}
    ${pilotTargetsView(targets)}
    ${pilotChecksView(comparison)}
    ${requirement ? `<p class="discovery-note"><strong>Условие пилота.</strong> ${safe(requirement)}</p>` : ''}
    <div class="discovery-check discovery-next">
      <button class="text-button" type="button" data-scroll="project-data-example" aria-controls="project-data-example">Посмотреть вход и результат</button>
      <button class="text-button" type="button" data-tab="quality">Как измерить</button>
      ${labor && !clientPilot ? '<button class="text-button" type="button" data-tab="economics">Изменить вводные расчёта</button>' : ''}
    </div>
  </section>`;
}

export function discoveryOverview(idea, demo, discovery, result) {
  const { verification } = discovery;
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
  ${comparisonView(idea, projectComparison(idea, discovery, result))}`;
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
  const {baseline, criteria, requirement, approver, decision, observation, stop} = discovery.assessment;
  const assessmentMetrics = new Map(criteria.map(metric => [metric.name, metric]));
  return `<section class="content-card discovery-quality" aria-labelledby="pilot-measures-heading">
    <h2 id="pilot-measures-heading">Метрики пилота</h2>
    <p><strong>С чем сравнить.</strong> ${safe(baseline)}</p>
    <p class="discovery-note"><strong>Принимает результаты.</strong> ${safe(approver)}.${observation ? ` <strong>Окно наблюдения.</strong> ${safe(observation)}` : ' Период наблюдения и пороги согласуйте по данным банка до старта.'}</p>
    <dl class="discovery-measures">
    ${discovery.metrics.map(({kind, name, measure, source}) => {
      const metric = assessmentMetrics.get(name);
      const target = metric?.target;
      return `<div data-metric-kind="${kind}"${metric ? ' data-assessment-metric' : ''}>
      <dt><span>${metricKinds[kind]}</span>${safe(name)}</dt>
      <dd><p>${safe(measure)}</p>${target ? `<p><strong>Цель пилота.</strong> ${safe(comparisonValue(target.after, target.unit, target.threshold))}. ${safe(target.basis)}</p>` : ''}
      <p class="discovery-note"><strong>Источник замера.</strong> ${safe(source)}</p></dd>
    </div>`;
    }).join('')}
    </dl>
    ${requirement ? `<p class="discovery-note"><strong>Условие пилота.</strong> ${safe(requirement)}</p>` : ''}
    ${observation ? `<p class="discovery-decision"><strong>Решение по пилоту.</strong> ${safe(decision)}${stop ? ` <strong>Условие остановки.</strong> ${safe(stop)}` : ''}</p>` : ''}
  </section>`;
}

export function discoveryPlanning(discovery) {
  if (!discovery.steps?.length) return '';
  return `<section class="content-card discovery-plan" aria-labelledby="discovery-plan-heading">
    <h2 id="discovery-plan-heading">Что выяснить перед пилотом</h2>
    <ol class="discovery-steps">${discovery.steps.map(({owner, action, output}) => `<li>
      <div><h3>${safe(owner)}</h3><p>${safe(action)}</p><p class="discovery-note"><strong>Результат.</strong> ${safe(output)}</p></div>
    </li>`).join('')}</ol>
    <p class="discovery-decision"><strong>Решение по пилоту.</strong> ${safe(discovery.assessment.decision)}</p>
  </section>`;
}
