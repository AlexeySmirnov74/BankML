import { safe } from './demo.js';
import { money, num } from './model.js';
import { createQuickEconomicsDraft } from './quick-economics-model.js';

const labelOf = field => field?.dataset.quickLabel || field?.name;

export function quickEconomicsErrors(form, errors) {
  const entries = Object.entries(errors);
  return `<h4>Расчёт не изменился</h4>
    <p>Исправьте отмеченные поля (${entries.length}) и примените вводные снова. Ваши значения остались в форме.</p>
    <ul class="quick-feedback-errors">${entries.map(([key, message]) => {
      const field = form.elements.namedItem(key);
      return `<li>${field?.id ? `<a href="#${safe(field.id)}" data-quick-fix="${safe(key)}">${safe(labelOf(field))}</a>` : ''} <span>${safe(message)}</span></li>`;
    }).join('')}</ul>`;
}

export function quickEconomicsHasCash(r) {
  const e = r.economics, s = r.settings;
  return e.valid && ((s.effectMode === 'cash' && s.quickCashBasis && s.realizationRate > 0) || e.direct !== 0 || e.riskBenefit !== 0);
}

function metrics(idea, r) {
  const e = r.economics, cash = quickEconomicsHasCash(r), flow = createQuickEconomicsDraft(idea, r.settings);
  const hours = e.releasedHours < 0 ? `Дополнительно ${num(-e.releasedHours, 1)} ч/мес.` : `${num(e.releasedHours, 1)} ч/мес.`;
  return {
    inquiries: ['Обращения в месяц', num(flow.monthlyInquiries)],
    messages: ['Сообщения в месяц', num(r.settings.monthly)],
    pilot: ['Бюджет пилота', money(e.buildCost)],
    operations: ['Эксплуатация в месяц', money(e.opex)],
    tco: ['Стоимость за три года', money(e.tco36)],
    hours: ['Резерв времени', hours],
    cash: ['Денежный эффект до расходов эксплуатации', cash ? `${money(e.annualBenefit)} / год` : 'Не оценён'],
    payback: ['Окупаемость', cash ? (e.paybackMonths === null ? 'За 120 мес. не достигнута' : `${num(e.paybackMonths)} мес.`) : 'Не оценена'],
    npv: ['NPV за 36 месяцев', cash ? money(e.npv36) : 'Не оценён'],
  };
}

function inputValue(field, value) {
  if (field.type === 'checkbox') return value === true || value === 'cash' ? 'Да' : 'Нет';
  if (field.tagName === 'SELECT') return [...field.options].find(option => option.value === value)?.text || '—';
  if (field.name === 'processSalaryGross' && value === 0) return 'По справочнику';
  if (typeof value === 'number') return field.hasAttribute('data-quick-percent') ? `${num(value * 100, 4)}%` : num(value, 4);
  return value || '—';
}

function inputChanges(form, idea, before, after) {
  const previous = createQuickEconomicsDraft(idea, before.settings), current = createQuickEconomicsDraft(idea, after.settings);
  const changes = [];
  for (const field of form.elements) {
    if (!field.dataset.quickLabel) continue;
    const key = field.name, advanced = field.hasAttribute('data-quick-setting');
    const old = inputValue(field, (advanced ? before.settings : previous)[key]);
    const next = inputValue(field, (advanced ? after.settings : current)[key]);
    if (old !== next) changes.push([key, labelOf(field), old, next]);
  }
  return changes;
}

function deltaRows(rows, attribute) {
  return `<dl class="quick-feedback-deltas">${rows.map(([key, label, old, next]) => `<div ${attribute}="${safe(key)}">
    <dt>${safe(label)}</dt><dd><span data-quick-before>${safe(old)}</span><span aria-hidden="true">→</span><strong data-quick-after>${safe(next)}</strong></dd>
  </div>`).join('')}</dl>`;
}

export function quickEconomicsChanges(form, idea, before, after) {
  const old = metrics(idea, before), next = metrics(idea, after);
  const changedMetrics = Object.entries(next).flatMap(([key, [label, value]]) => old[key][1] === value ? [] : [[key, label, old[key][1], value]]);
  const changedInputs = inputChanges(form, idea, before, after);
  const cloudInputs = ['cloudBase', 'cloudUnit'];
  const cloudNote = after.settings.environment !== 'cloud' && changedInputs.some(([key]) => cloudInputs.includes(key))
    ? '<p>Облачные цены сохранены и учитываются при выборе корпоративного облака.</p>' : '';
  return `<h4>Расчёт обновлён</h4>
    ${changedMetrics.length ? `<p>Показатели до и после применения вводных</p>${deltaRows(changedMetrics, 'data-quick-delta')}` : '<p>Итоговые показатели остались прежними.</p>'}
    ${cloudNote}
    ${changedInputs.length ? `<details class="quick-feedback-inputs"><summary>Изменённые вводные (${changedInputs.length})</summary>${deltaRows(changedInputs, 'data-quick-input-change')}</details>` : ''}`;
}
