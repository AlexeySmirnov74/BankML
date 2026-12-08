import { safe } from './demo.js';
import { money } from './model.js';
import { buildXlsx } from './xlsx.js';

export const PORTFOLIO_LIMIT = 8;
export const PORTFOLIO_NOTE_LIMIT = 240;

const costs = [
  { field: 'buildCost', label: 'Команда пилота', exportLabel: 'Команда пилота с начислениями, ₽' },
  { field: 'tco36', label: 'Стоимость за 36 месяцев', exportLabel: 'Стоимость за 36 месяцев, ₽' },
  { field: 'infraCapex', label: 'Закупка инфраструктуры', exportLabel: 'Закупка инфраструктуры, ₽' },
  { field: 'opex', label: 'Эксплуатация в месяц', exportLabel: 'Эксплуатация, ₽/мес.' }
];

const scope = 'Команда пилота указана с начислениями. В отдельных оценках могут повторяться расходы на общую команду и инфраструктуру.';
const statusLabels = {
  loading: 'Загружаем оценку',
  error: 'Не удалось загрузить оценку',
  unavailable: 'Оценка недоступна',
  ready: 'Оценка готова'
};

function projectPath(id) {
  return `/projects/${encodeURIComponent(id)}/`;
}

export function portfolioRows(ideas, { estimateFor, noteFor = () => '', statusFor = () => 'loading' }) {
  return ideas.map(idea => {
    const estimate = estimateFor(idea);
    const values = Object.fromEntries(costs.map(({field}) => {
      const value = estimate?.economics?.[field];
      return [field, Number.isFinite(value) ? Math.round(value) : null];
    }));
    let status = 'loading';
    if (estimate) status = Object.values(values).some(value => value !== null) ? 'ready' : 'unavailable';
    else if (statusFor(idea.id) === 'error') status = 'error';
    const note = noteFor(idea.id);
    return {
      idea,
      values,
      status,
      note: typeof note === 'string' ? note.slice(0, PORTFOLIO_NOTE_LIMIT) : ''
    };
  });
}

export function portfolioTotals(rows) {
  return costs.map(cost => {
    const amounts = rows.map(row => row.values[cost.field]).filter(value => value !== null);
    return {
      ...cost,
      amount: amounts.length ? amounts.reduce((sum, amount) => sum + amount, 0) : null,
      calculated: amounts.length
    };
  });
}

function costValue(value, missing = '—') {
  return value === null ? missing : money(value);
}

function statusMessage(row) {
  return `<div class="portfolio-status" role="status"><span>${statusLabels[row.status]}</span>${
    row.status === 'error'
      ? `<button class="text-button" type="button" data-portfolio-retry="${safe(row.idea.id)}">Повторить загрузку</button>`
      : ''
  }</div>`;
}

function portfolioCard(row) {
  const { idea, values, note } = row;
  const id = safe(idea.id);
  return `<article class="content-card portfolio-project">
    <header>
      <h2><a href="${projectPath(idea.id)}" data-project="${id}">${safe(idea.title)}</a></h2>
      <button class="text-button portfolio-remove" type="button" data-portfolio-remove="${id}" aria-label="Убрать из портфеля: ${safe(idea.title)}">Убрать</button>
    </header>
    ${row.status === 'ready' ? `<dl class="portfolio-project-costs">
      ${costs.map(({field,label}) => `<div><dt>${label}</dt><dd>${costValue(values[field], 'Нет оценки')}</dd></div>`).join('')}
    </dl>` : statusMessage(row)}
    <div class="ym-hide-content">
      <label class="portfolio-project-note" for="portfolio-note-${id}">Следующий шаг</label>
      <input id="portfolio-note-${id}" class="ym-disable-keys" type="text" autocomplete="off"
        data-portfolio-note="${id}" maxlength="${PORTFOLIO_NOTE_LIMIT}" value="${safe(note)}"
        placeholder="Например, уточнить объём обращений" />
    </div>
  </article>`;
}

export function portfolioView(rows) {
  if (!rows.length) {
    return `<div class="portfolio-view">
      <div class="workspace-heading"><h1>Портфель проектов</h1></div>
      <div class="empty-state large">
        <h2>Портфель пока пуст</h2>
        <p>Откройте карточку и нажмите «В портфель». Можно сохранить до ${PORTFOLIO_LIMIT} проектов.</p>
        <a class="button primary" href="/scenarios/" data-page="scenarios">Открыть каталог</a>
      </div>
    </div>`;
  }
  const totals = portfolioTotals(rows);
  return `<div class="portfolio-view">
    <div class="workspace-heading"><h1>Портфель проектов</h1><p class="idea-summary">Проекты и заметки сохраняются в этом браузере.</p></div>
    <section class="content-card portfolio-summary" aria-labelledby="portfolio-totals-heading">
      <header>
        <h2 id="portfolio-totals-heading">Сумма отдельных оценок</h2>
        <button class="button secondary" type="button" data-portfolio-xlsx>Скачать Excel</button>
      </header>
      <dl class="portfolio-totals" aria-live="polite">
        ${totals.map(({label,amount,calculated}) => `<div>
          <dt>${label}</dt>
          <dd>${costValue(amount, 'Оценок пока нет')}${
            calculated < rows.length ? `<small>Оценено ${calculated} из ${rows.length}</small>` : ''
          }</dd>
        </div>`).join('')}
      </dl>
      <p class="portfolio-scope">${scope}</p>
    </section>
    <div class="portfolio-projects">${rows.map(portfolioCard).join('')}</div>
  </div>`;
}

export function buildPortfolioXlsx(rows) {
  return buildXlsx([{ name: 'Портфель', widths: [43,27,23,22,22,26,43,21], rows: [
    ['Портфель проектов BankML'],
    [scope],
    [],
    ['Показатель', 'Сумма отдельных оценок, ₽', 'Проектов с оценкой', 'Проектов в портфеле'],
    ...portfolioTotals(rows).map(({label,amount,calculated}) => [label, amount, calculated, rows.length]),
    [],
    ['Проект', ...costs.map(({exportLabel}) => exportLabel), 'Состояние', 'Следующий шаг', 'Карточка BankML'],
    ...rows.map(({idea, values, status, note}) => [
      idea.title,
      ...costs.map(({field}) => values[field]),
      statusLabels[status],
      note,
      {text:'Открыть карточку',url:'https://bankml.ru' + projectPath(idea.id)}
    ])
  ] }]);
}
