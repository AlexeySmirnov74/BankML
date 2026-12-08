import { safe } from './demo.js';
import { comparisonValue } from './discovery-comparison.js';
import { projectDiscovery } from './discovery.js';
import { monetaryEffectStatus } from './economics.js';
import { compactMoney, num } from './model.js';

export const compareLimit = 3;

export function compareUrl(base, ids) {
  const url = new URL('/', base);
  url.searchParams.set('view', 'compare');
  for (const id of ids) url.searchParams.append('project', id);
  return url;
}

export function readCompareIds(params, ideas) {
  if (!params.has('project')) return null;
  const known = new Set(ideas.map(idea => idea.id));
  return [...new Set(params.getAll('project'))].filter(id => known.has(id)).slice(0, compareLimit);
}

function amount(value) {
  const absolute = Math.abs(value);
  if (absolute < 1000) return `${num(value, 2)} ₽`;
  return `${value < 0 ? '−' : ''}${compactMoney(absolute)}`;
}

function compareLink(idea, title, tab) {
  const id = safe(idea.id);
  return `<a href="/projects/${id}/${tab ? `?tab=${tab}` : ''}" data-project="${id}">${title}</a>`;
}

function secondary(text) {
  return `<small>${safe(text)}</small>`;
}

function pilotTiming({ staffing }) {
  const { months, dedicatedPeople, sharedPeople, fte } = staffing.pilot;
  return `<strong>${num(months, 1)} мес.</strong>${secondary(`${dedicatedPeople} выделено · ${sharedPeople} частично · ${num(fte, 2)} FTE`)}`;
}

function pilotMetric({ assessment, primary }) {
  const measure = assessment?.primary || primary;
  const target = measure?.target;
  return measure ? `<strong>${safe(measure.name)}</strong>${target ? secondary(`Цель пилота · ${comparisonValue(target.after, target.unit, target.threshold)}`) : ''}` : '';
}

function publication(idea, discovery) {
  const source = idea.implementation;
  if (!source) return 'Проектная идея BankML';
  const published = discovery?.published;
  const result = published?.measurement;
  const label = source.status === 'pilot' ? 'Проведённый пилот' : 'Внедрение';
  const observed = result && comparisonValue(result.after, result.unit, result.threshold);
  const measurement = result ? `<small><a href="${safe(published.url)}" target="_blank" rel="noopener noreferrer">Опубликованный замер</a> · ${safe(`${result.label} — ${observed}`)}</small>` : '';
  return `<strong>${label}</strong> · <a href="${safe(source.sourceUrl)}" target="_blank" rel="noopener noreferrer">Публикация</a>${measurement}`;
}

function operatingContext(idea, { settings, resources }) {
  const environment = settings.environment === 'cloud' ? 'Корпоративное облако'
    : resources.recommended.gpu ? 'Свой контур с GPU' : 'Свой контур без GPU';
  return `<strong>${safe(`${num(settings.monthly)} ${idea.workload.unit}/мес.`)}</strong>${secondary(environment)}`;
}

function monetaryEffect(estimate) {
  const status = monetaryEffectStatus(estimate);
  if (status === 'invalid') return 'Проверьте вводные';
  if (status === 'unassessed') return 'Не оценён';
  return `<strong>${amount(estimate.economics.annualBenefit)}</strong>${secondary('До вычета расходов на эксплуатацию')}`;
}

function prerequisite(idea, discovery) {
  const input = idea.inputs?.[0];
  const fallback = idea.discovery_nogo?.stop_factors.find(factor => factor.code === 'INPUT')?.condition;
  return `${input ? `<strong>${safe(input.name)}</strong>` : ''}${secondary(discovery?.assessment?.prerequisite || fallback || 'Согласовать исходные данные с владельцем процесса.')}`;
}

const comparisonRows = [
  { heading: 'Команда пилота', cell: ({ estimate }) => `<strong>${amount(estimate.economics.buildCost)}</strong>${secondary('ФОТ с начислениями')}` },
  { heading: 'Срок и команда', cell: ({ estimate }) => pilotTiming(estimate) },
  { heading: 'Что проверим', cell: ({ discovery }) => pilotMetric(discovery) },
  { heading: 'Перед стартом', cell: ({ idea, discovery }) => prerequisite(idea, discovery) },
  { heading: 'Когда остановиться', cell: ({ discovery }) => safe(discovery?.assessment?.stop || 'Согласовать до запуска') },
  { heading: 'Что известно о проекте', cell: ({ idea, discovery }) => publication(idea, discovery), availableEarly: true },
  { heading: 'Нагрузка и контур', cell: ({ idea, estimate }) => operatingContext(idea, estimate) },
  { heading: 'Эксплуатация в месяц', cell: ({ estimate }) => amount(estimate.economics.opex) },
  { heading: 'Стоимость за 3 года', cell: ({ estimate }) => amount(estimate.economics.tco36) },
  { heading: 'Денежный эффект за год', cell: ({ estimate }) => monetaryEffect(estimate) }
];

export function compareView(entries) {
  const heading = '<div class="workspace-heading"><h1>Сравните проекты</h1></div>';
  if (!entries.length) return `${heading}<div class="empty-state large"><h2>Выберите проекты для сравнения</h2><p>Откройте до трёх карточек и нажмите «Сравнить».</p><a class="button primary" href="/scenarios/" data-page="scenarios">Открыть каталог</a></div>`;
  const columns = entries.map(entry => ({
    ...entry,
    discovery: entry.contract ? projectDiscovery(entry.idea, entry.contract) : null
  }));
  const headers = columns.map(({ idea, estimate, status }) => `<th scope="col" class="compare-card">
    <h2>${compareLink(idea, safe(idea.title))}</h2>
    ${estimate ? compareLink(idea, 'К расчёту', 'economics') : status === 'error'
      ? `${secondary('Не удалось загрузить оценку')}<button type="button" class="text-button" data-compare-retry="${safe(idea.id)}">Повторить загрузку</button>`
      : secondary('Загружаем оценку')}
  </th>`);
  const rows = comparisonRows.map(({ heading, cell, availableEarly }) => `<tr><th scope="row">${heading}</th>
    ${columns.map(column => `<td>${column.estimate || availableEarly ? cell(column) : '—'}</td>`).join('')}
  </tr>`);
  const actions = columns.map(({ idea, inPortfolio }) => `<td><div class="compare-actions">
    <button type="button" class="button secondary" data-portfolio-toggle="${safe(idea.id)}" aria-pressed="${inPortfolio}">${inPortfolio ? 'В портфеле' : 'В портфель'}</button>
    <button type="button" class="text-button" data-compare="${safe(idea.id)}" aria-label="Убрать из сравнения: ${safe(idea.title)}">Убрать</button>
  </div></td>`);
  return `<section class="comparison-view" aria-label="Выбор варианта для пилота">
    ${heading}<div class="compare-toolbar">
      <p>Оценки BankML для вашего запуска. Расчёт использует сохранённые в браузере или начальные вводные.</p>
      <button type="button" class="button secondary" data-share-compare>Скопировать ссылку на проекты</button>
    </div>
    <div class="compare-scroll" tabindex="0" role="region" aria-label="Таблица сравнения проектов">
      <table class="compare-table" aria-label="Сравнение проектов">
        <thead><tr><th scope="col">Критерий</th>${headers.join('')}</tr></thead>
        <tbody>${rows.join('')}<tr><th scope="row">Выбор</th>${actions.join('')}</tr></tbody>
      </table>
    </div>
    <p class="compare-note">Срок пилота отсчитывается от готовности доступов. Дополнительные расходы на оборудование и лицензии для пилота уточняются отдельно. Ссылка передаёт список проектов, а вводные остаются в вашем браузере.</p>
  </section>`;
}
