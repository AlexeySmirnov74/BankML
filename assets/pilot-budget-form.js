import { safe } from './demo.js';
import { compactMoney, num } from './model.js';

const environments = {
  cpu: 'Свой контур на CPU',
  onprem: 'Свой контур',
  cloud: 'Корпоративное облако'
};

function budgetFields(idea) {
  const { kind, unit } = idea.workload;
  const volume = kind === 'audio' ? 'Минут аудио в месяц' : `Поток в месяц (${unit})`;
  const extra = kind === 'documents' ? ['pages', 'Страниц в документе', 1, 1000]
    : kind === 'audio' ? ['hours', 'Часов обработки в день', 1, 24]
    : kind === 'transactions' ? ['peak', 'Пиковая нагрузка, множитель', 1, 30]
    : idea.teamProfile === 'knowledge' ? ['corpusDocs', 'Документов в базе знаний', 0, 100000000] : null;
  return [['monthly', volume, 0, 1000000000], ...(extra ? [extra] : [])];
}

export function pilotBudgetForm(idea, settings) {
  const inputs = budgetFields(idea).map(([key, label, min, max]) => `<label class="economic-field">${safe(label)}
    <input required type="number" name="${key}" min="${min}" max="${max}" step="any" value="${settings[key]}">
  </label>`).join('');
  const options = Object.entries(environments).map(([value,label]) => `<option value="${value}"${settings.environment === value ? ' selected' : ''}>${label}</option>`).join('');
  return `<form id="pilot-budget-form" class="pilot-budget-form">
    <div class="economic-inputs">${inputs}<label class="economic-field">Контур<select name="environment">${options}</select></label></div>
    <div class="pilot-budget-action"><button id="pilot-budget-calculate" type="submit" class="button primary">Рассчитать</button><p id="pilot-budget-status" role="status">Показана оценка по текущим вводным.</p></div>
  </form>`;
}

export function pilotBudgetSettings(idea, data) {
  return Object.fromEntries([...budgetFields(idea).map(([key]) => [key, Number(data.get(key))]), ['environment', data.get('environment')]]);
}

export function pilotBudgetFeedback(idea, before, after) {
  const from = compactMoney(before.economics.tco36);
  const to = compactMoney(after.economics.tco36);
  const cost = from === to ? `Стоимость за три года — ${to}.` : `Стоимость за три года — ${from} → ${to}.`;
  return `Расчёт обновлён. ${environments[after.settings.environment]} · ${num(after.settings.monthly)} ${idea.workload.unit}/мес. ${cost}`;
}
