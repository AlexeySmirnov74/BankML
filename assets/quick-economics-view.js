import { safe } from './demo.js';
import { compactMoney, money, num } from './model.js';
import { createQuickEconomicsDraft, quickEconomicsHasCash } from './quick-economics-model.js';
import { quickEconomicsCashLabels } from './economics.js';

const environments = {
  onprem: 'Свой контур с GPU',
  cpu: 'Свой контур на CPU',
  cloud: 'Корпоративное облако',
};
const formId = 'quick-economics-form';
const feedback = target => `<section id="quick-feedback-${target}" class="quick-economics-feedback" data-quick-feedback role="status" hidden></section>`;

function amount(value) {
  if (value === 0) return '0 ₽';
  return value < 0 ? `−${compactMoney(-value)}` : compactMoney(value);
}

export function quickBudgetPreview({ economics: e, settings: s }, visible) {
  const costs = [
    ['pilot', 'Команда пилота', e.buildCost],
    ['launch', e.infraCapex > 0 ? 'Переход и закупка' : 'Переход в эксплуатацию', e.transitionCost + e.infraCapex],
    ['operations', 'Эксплуатация в месяц', e.opex],
    ['tco', 'Всего за три года', e.tco36]
  ];
  return `<section class="project-budget-preview" aria-labelledby="project-budget-preview-heading"${visible ? '' : ' hidden'}>
    <div class="project-budget-heading">
      <h2 id="project-budget-preview-heading">Плановая оценка</h2>
      <button class="project-budget-link" type="button" data-tab="economics" data-tab-target="budget-calculator">К расчёту</button>
    </div>
    <p data-project-budget-context>${environments[s.environment]} · ${num(s.monthly)} сообщений/мес.</p>
    <dl>${costs.map(([key, label, value]) => `<div><dt>${label}</dt><dd data-project-budget-metric="${key}">${amount(value)}</dd></div>`).join('')}</dl>
  </section>`;
}

function input(key, label, value, { min = 0, max, step = 'any', linked = false, advanced = false, percent = false } = {}) {
  return `<label for="quick-${key}">${safe(label)}
    <input id="quick-${key}" name="${key}" type="number" data-quick-label="${safe(label)}" value="${safe(value)}" min="${min}" ${max === undefined ? '' : `max="${max}"`} step="${step}"${linked || advanced ? ` form="${formId}"` : ''}${advanced ? ' data-quick-setting' : ''}${percent ? ' data-quick-percent' : ''} aria-describedby="quick-error-${key}">
    <small class="quick-economics-error" id="quick-error-${key}" data-quick-error="${key}"></small>
  </label>`;
}

function options(entries, value) {
  return Object.entries(entries).map(([key, label]) => `<option value="${key}"${value === key ? ' selected' : ''}>${safe(label)}</option>`).join('');
}

function teamSummary(r, staffingDetails) {
  const { pilot, operations } = r.staffing;
  return `<section class="content-card quick-economics-team" aria-labelledby="quick-team-heading">
    <h2 id="quick-team-heading">Команда по этапам</h2>
    <dl class="quick-economics-team-rows">
      <div><dt>Минимальный пилот</dt><dd>${pilot.dedicatedPeople} выделено · ${pilot.sharedPeople} подключаются · ${num(pilot.fte, 2)} FTE</dd></div>
      <div><dt>Промышленная эксплуатация</dt><dd>${operations.dedicatedPeople} выделено · ${operations.sharedPeople} подключаются · ${num(operations.fte, 2)} FTE</dd></div>
    </dl>
    <details class="quick-economics-team-details"><summary>Роли, занятость и оклады</summary>${staffingDetails}</details>
  </section>`;
}

function costChart(e) {
  const segments = [
    ['Пилот', e.buildCost], ['Промышленный переход', e.transitionCost],
    ['Закупка', e.infraCapex], ['Эксплуатация', e.opex * e.operationMonths36],
  ];
  const label = segments.map(([name, value]) => `${name} — ${amount(value)}`).join(', ');
  return `<figure class="quick-economics-costs" data-quick-cost-chart>
    <figcaption>Из чего складывается стоимость за три года</figcaption>
    <div class="quick-economics-segments" role="img" aria-label="${safe(label)}">
      ${segments.map(([, value]) => `<span style="--share:${value / Math.max(1, e.tco36) * 100}%" aria-hidden="true"></span>`).join('')}
    </div>
    <ul class="quick-economics-legend">${segments.map(([name, value]) => `<li><span>${name}</span><strong>${amount(value)}</strong></li>`).join('')}</ul>
  </figure>`;
}

function cashFlow(e, discountRate) {
  const series = [{ month: 0, cumulative: -e.investment }, ...e.months];
  const lo = Math.min(0, ...series.map(point => point.cumulative));
  const hi = Math.max(0, ...series.map(point => point.cumulative));
  const range = hi - lo || 1;
  const x = month => 88 + month / 36 * 464;
  const y = value => 16 + (hi - value) / range * 142;
  const labelZero = Math.min(-lo, hi) / range >= .16;
  const values = [...new Set(labelZero ? [lo, 0, hi] : [lo, hi])];
  const monthTicks = [0, 12, 24, 36];
  const payback = e.paybackMonths !== null ? series.find(point => point.month === e.paybackMonths) : null;
  return `<figure class="quick-economics-graph" data-quick-cashflow tabindex="0" aria-labelledby="quick-cashflow-heading">
    <figcaption id="quick-cashflow-heading">Накопленный денежный поток за три года</figcaption>
    <svg viewBox="0 0 570 190" role="img" aria-label="Денежный поток в рублях по месяцам от старта пилота">
      <line x1="88" x2="552" y1="${y(0)}" y2="${y(0)}" class="quick-chart-zero"/>
      ${values.map(value => `${value === 0 ? '' : `<line x1="88" x2="552" y1="${y(value)}" y2="${y(value)}" class="quick-chart-grid"/>`}<text x="82" y="${y(value) + 4}" text-anchor="end">${amount(value)}</text>`).join('')}
      ${monthTicks.map(month => `<text x="${x(month)}" y="179" text-anchor="${month === 0 ? 'start' : month === 36 ? 'end' : 'middle'}">${month === 0 ? 'Старт' : `${month} мес.`}</text>`).join('')}
      <polyline points="${series.map(point => `${x(point.month)},${y(point.cumulative)}`).join(' ')}" class="quick-chart-line"/>
      ${payback ? `<circle cx="${x(payback.month)}" cy="${y(payback.cumulative)}" r="5" class="quick-chart-payback"><title>Окупаемость · ${payback.month} мес.</title></circle>` : ''}
    </svg>
    <p>${e.paybackMonths === null ? 'При этих вводных окупаемость не достигается за 120 месяцев.' : `Окупаемость от старта пилота · ${e.paybackMonths} мес.${e.paybackMonths > 36 ? ' (за пределами графика)' : ''}`}</p>
    <p class="quick-economics-note">NPV за 36 месяцев · ${amount(e.npv36)} при ставке ${num(discountRate * 100, 1)}% в год.</p>
    <p class="quick-economics-note">После промышленного запуска денежный эффект растёт линейно первые три месяца.</p>
  </figure>`;
}

export function quickEconomicsResults(idea, r) {
  const e = r.economics, s = r.settings;
  const flow = createQuickEconomicsDraft(idea, s);
  const cashEstimate = quickEconomicsHasCash(r);
  const cash = cashEstimate ? `${amount(e.annualBenefit)} / год` : 'Не оценён';
  const realization = num(s.realizationRate * 100, 1);
  let payrollNote = `${quickEconomicsCashLabels[s.quickCashBasis]} · ${realization}% резерва времени.`;
  if (e.releasedHours < 0) payrollNote = `Дополнительные расходы на ФОТ · ${realization}% дополнительного времени.`;
  if (e.releasedHours === 0) payrollNote = 'По этим вводным оплачиваемое время остаётся прежним.';
  return `<section id="quick-economics-results" class="quick-economics-results" aria-labelledby="quick-result-heading" tabindex="-1">
    <h3 id="quick-result-heading">Плановая оценка</h3>
    <dl class="quick-economics-metrics">
      <div><dt>Бюджет пилота</dt><dd data-quick-metric="pilot">${amount(e.buildCost)}</dd></div>
      <div><dt>Эксплуатация в месяц</dt><dd data-quick-metric="operations">${amount(e.opex)}</dd></div>
      <div><dt>Стоимость за три года</dt><dd data-quick-metric="tco">${amount(e.tco36)}</dd></div>
      <div><dt>${e.releasedHours < 0 ? 'Дополнительное время' : 'Резерв времени'}</dt><dd data-quick-metric="hours">${num(Math.abs(e.releasedHours), 1)} ч/мес.</dd></div>
    </dl>
    <p class="quick-economics-note"><strong data-quick-flow="inquiries">${num(flow.monthlyInquiries)} обращений</strong> для расчёта времени · <strong data-quick-flow="messages">${num(s.monthly)} сообщений</strong> для расчёта мощностей в месяц.</p>
    <p class="quick-economics-note" data-quick-manual-flow>Ручной этап требуется для ${num(e.eligible, 1)} обращений. Команда покрывает ${num(e.covered, 1)}, из них ${num(e.riskVolume, 1)} входят в расчёт эффекта.</p>
    <p class="quick-economics-note">Бюджет пилота покрывает работу команды и начисления.${s.monthly === 0 ? ' При нулевом потоке смета включает минимальную инфраструктуру, сопровождение и лицензии.' : ''}</p>
    ${costChart(e)}
    <div class="quick-economics-cash-result"><span>Денежный эффект за год работы</span><strong data-quick-metric="cash">${cash}</strong></div>
    ${cashEstimate ? '<p class="quick-economics-note" data-quick-cash-period>За полный год после выхода на плановый охват, до расходов эксплуатации.</p>' : ''}
    ${s.effectMode === 'cash' && s.quickCashBasis ? `<p class="quick-economics-note">${safe(payrollNote)}</p>` : ''}
    ${cashEstimate ? cashFlow(e, s.discountRate) : ''}
  </section>`;
}

function advancedFields(s) {
  const adv = (key, label, max, step = 'any', percent = false, min = 0) =>
    input(key, label, percent ? numInput(s[key] * 100) : s[key], { min, max, step, advanced: true, percent });
  return `<details class="quick-economics-assumptions">
    <summary>Дополнительные вводные</summary>
    <fieldset><legend>Поток и сотрудники</legend><div class="quick-economics-fields">
      ${linkedInput('messagesPerInquiry', 'Сообщений на обращение в среднем', s.messagesPerInquiry, { min: 1, max: 100 })}
      ${adv('employees', 'Сотрудников в текущем процессе', 100000, 1)}
      ${adv('eligibleShare', 'Доля обращений с ручной обработкой, %', 100, 'any', true)}
      ${adv('adoption', 'Доля внедрения, %', 100, 'any', true)}
      ${adv('processSalaryGross', 'Оклад сотрудника, ₽/мес. (0 — по справочнику)', 3e6)}
      ${adv('salaryFactor', 'Множитель окладов из справочника', 2.5, 'any', false, .5)}
      ${adv('employerFactor', 'Коэффициент начислений работодателя', 2.5, 'any', false, 1)}
    </div><p class="quick-economics-note">Множитель влияет на оклады команды проекта и на оклад сотрудника текущего процесса, если он взят из справочника.</p></fieldset>
    <fieldset><legend>Инфраструктура и сроки</legend><div class="quick-economics-fields">
      ${adv('buildMonths', 'Длительность пилота, мес.', 36, 'any', false, .25)}
      ${adv('cpuServerPrice', 'Цена CPU-сервера, ₽', 1e9)}
      ${adv('gpuPrice', 'Цена одной GPU, ₽', 1e9)}
      ${adv('cloudBase', 'Фиксированная плата за облако, ₽/мес.', 1e9)}
      ${adv('cloudUnit', 'Облако, ₽ за сообщение', 1e6)}
      ${adv('prefill', 'GPU, входных токенов/с', 100000, 'any', false, 50)}
      ${adv('decode', 'GPU, выходных токенов/с', 10000, 'any', false, 5)}
      ${adv('cpuPrefill', 'CPU, входных токенов/с', 100000, 'any', false, 1)}
      ${adv('cpuDecode', 'CPU, выходных токенов/с', 10000, 'any', false, .1)}
      ${adv('discountRate', 'Дисконтирование, % в год', 100, 'any', true)}
    </div></fieldset>
    <button class="button secondary" type="submit" id="quick-economics-submit-advanced" data-quick-action="advanced" form="${formId}">Применить вводные</button>
    ${feedback('advanced')}
  </details>`;
}

const numInput = value => Number(value.toFixed(5));

const linkedInput = (key, label, value, bounds) => input(key, label, value, { ...bounds, linked: true });

function monetaryFields(fields, s) {
  const cash = fields.effectMode === 'cash';
  return `<details class="quick-economics-money"${cash || s.impactEnabled ? ' open' : ''}>
    <summary>Посчитать денежный эффект</summary>
    <p>Укажите, какие оплачиваемые часы или расходы действительно изменятся.</p>
    <label class="quick-economics-check"><input id="quick-effectMode" form="${formId}" name="effectMode" type="checkbox" data-quick-label="Учесть изменение затрат на ФОТ" value="cash"${cash ? ' checked' : ''}> Учесть изменение затрат на ФОТ</label>
    <fieldset id="quick-cash-fields"${cash ? '' : ' disabled'}><legend>Основание и доля изменения ФОТ</legend><div class="quick-economics-fields">
      <label for="quick-cashBasis">За счёт какого решения меняются расходы
        <select id="quick-cashBasis" name="cashBasis" data-quick-label="Основание изменения расходов на ФОТ" form="${formId}" aria-describedby="quick-error-cashBasis"><option value="">Выберите основание</option>${options(quickEconomicsCashLabels, fields.cashBasis)}</select>
        <small class="quick-economics-error" id="quick-error-cashBasis" data-quick-error="cashBasis"></small>
      </label>
      ${linkedInput('realizationRatePct', 'Доля изменения времени, которая отразится на расходах, %', fields.realizationRatePct, { min: 0, max: 100 })}
    </div><p class="quick-economics-note">Если обработка занимает больше времени, та же доля используется для оценки дополнительных расходов.</p></fieldset>
    <details class="quick-economics-direct"><summary>Учесть отдельный прямой эффект</summary>
      <label class="quick-economics-check"><input id="quick-impactEnabled" form="${formId}" name="impactEnabled" type="checkbox" data-quick-label="Учесть отдельный прямой эффект" data-quick-setting${s.impactEnabled ? ' checked' : ''}> Добавить подтверждаемое снижение других расходов или прирост маржи</label>
      <div class="quick-economics-fields">
        ${input('baselineLoss', 'База прямого эффекта, ₽/мес.', s.baselineLoss, { max: 1e12, advanced: true })}
        ${input('lossReduction', 'Снижение расходов или прирост маржи, %', numInput(s.lossReduction * 100), { max: 100, advanced: true, percent: true })}
        ${input('impactAttribution', 'Доля эффекта, относимая к проекту, %', numInput(s.impactAttribution * 100), { max: 100, advanced: true, percent: true })}
      </div>
    </details>
    <button class="button secondary" type="submit" id="quick-economics-submit-money" data-quick-action="money" form="${formId}">Рассчитать денежный эффект</button>
    ${feedback('money')}
  </details>`;
}

export function quickEconomicsTab(idea, r, staffingDetails) {
  const fields = createQuickEconomicsDraft(idea, r.settings);
  return `${teamSummary(r, staffingDetails)}
    <section class="content-card quick-economics" id="budget-calculator" aria-labelledby="quick-calculator-heading" tabindex="-1">
      <h2 id="quick-calculator-heading">Быстрая оценка затрат и эффекта</h2>
      <div class="quick-economics-layout">
        <form class="quick-economics-form" id="${formId}" novalidate>
          <div class="quick-economics-fields">
            ${input('monthlyInquiries', 'Обращений в месяц', fields.monthlyInquiries, { max: 1e9, step: 1 })}
            <label for="quick-environment">Где запускаем
              <select id="quick-environment" name="environment" data-quick-label="Где запускаем" aria-describedby="quick-error-environment">${options(environments, fields.environment)}</select>
              <small class="quick-economics-error" id="quick-error-environment" data-quick-error="environment"></small>
            </label>
            ${input('beforeMinutes', 'Минут на обращение сейчас', fields.beforeMinutes, { min: .001, max: 10000 })}
            ${input('afterMinutes', 'Минут с ИИ и проверкой сотрудником', fields.afterMinutes, { max: 10000 })}
          </div>
          <p class="quick-economics-note">Для расчёта мощностей используем ${num(fields.messagesPerInquiry, 2)} сообщ. на обращение. Это допущение можно изменить в дополнительных вводных.</p>
          <div class="quick-economics-actions"><button class="button primary" type="submit" id="quick-economics-submit" data-quick-action="main">Рассчитать</button><p id="quick-economics-status" role="status"></p>${feedback('main')}</div>
        </form>
        ${quickEconomicsResults(idea, r)}
      </div>
      ${advancedFields(r.settings)}
      ${monetaryFields(fields, r.settings)}
    </section>`;
}
