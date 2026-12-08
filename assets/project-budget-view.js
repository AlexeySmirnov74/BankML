import { safe } from './demo.js';
import { annotateTerms } from './glossary.js';
import { compactMoney, num } from './model.js';

function budgetAmount(value) {
  if (value > 0 && value < 0.01) return '< 0,01 ₽';
  return value < 1000 ? `${num(value, 2)} ₽` : compactMoney(value);
}

function budgetSummary(idea, { economics: e, settings: s, resources }) {
  const environments = {
    onprem: resources.recommended.gpu > 0 ? 'Свой контур с GPU' : 'Свой контур без GPU',
    cpu: 'Свой контур на CPU',
    cloud: 'Корпоративное облако',
  };
  return {
    context: `${environments[s.environment]} · ${num(s.monthly)} ${idea.workload.unit}/мес.`,
    costs: [
      ['pilot', 'Команда пилота', e.buildCost],
      ['launch', e.infraCapex > 0 ? 'Переход и закупка' : 'Переход в эксплуатацию', e.transitionCost + e.infraCapex],
      ['operations', 'Эксплуатация в месяц', e.opex],
      ['tco', 'Всего за три года', e.tco36],
    ],
  };
}

export function projectBudgetPreview(idea, result) {
  const { context, costs } = budgetSummary(idea, result);
  return `<section class="project-budget-preview" aria-labelledby="project-budget-preview-heading">
    <div class="project-budget-heading">
      <h2 id="project-budget-preview-heading">Плановая оценка</h2>
      <button class="project-budget-link" type="button" data-tab="economics" data-tab-target="budget-calculator">К расчёту</button>
    </div>
    <p data-project-budget-context>${safe(context)}</p>
    <dl>${costs.map(([key, label, value]) => `<div><dt>${label}</dt><dd data-project-budget-metric="${key}">${safe(budgetAmount(value))}</dd></div>`).join('')}</dl>
    ${idea.implementation ? '<p class="project-budget-note">Оценка BankML для аналогичного запуска.</p>' : ''}
  </section>`;
}

export function updateProjectBudgetPreview(preview, idea, result) {
  if (!preview) return;
  const { context, costs } = budgetSummary(idea, result);
  const contextElement = preview.querySelector('[data-project-budget-context]');
  if (contextElement.textContent !== context) {
    contextElement.textContent = context;
    annotateTerms(contextElement);
  }
  for (const [key, label, value] of costs) {
    const metric = preview.querySelector(`[data-project-budget-metric="${key}"]`);
    const term = metric.previousElementSibling;
    if (term.textContent !== label) term.textContent = label;
    const amount = budgetAmount(value);
    if (metric.textContent !== amount) metric.textContent = amount;
  }
}
