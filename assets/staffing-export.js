import { safe } from './demo.js';
import { money, num } from './model.js';

function scenarios(staffing) {
  const { pilot, transition, operations } = staffing;
  return [
    { title: 'Минимум для пилота', plan: pilot, period: `за ${num(pilot.months, 2)} мес.`, gross: pilot.gross, budget: pilot.budget },
    { title: 'Доведение до промышленного запуска', plan: transition, period: `за ${num(transition.months, 2)} мес.`, gross: transition.gross, budget: transition.budget },
    { title: 'Промышленная эксплуатация', plan: operations, period: 'в месяц', gross: operations.monthlyGross, budget: operations.monthlyEmployer }
  ];
}

export function staffingMarkdown(staffing) {
  if (!staffing) return [];
  return scenarios(staffing).flatMap(({ title, plan, period, gross, budget }) => [
    '',
    `### ${title}`,
    `Выделено ${plan.dedicatedPeople} · подключается ${plan.sharedPeople} · общая занятость ${num(plan.fte, 2)} FTE.`,
    `Начисленный ФОТ ${money(gross)} ${period}. Бюджет работодателя ${money(budget)} ${period}.`,
    plan.assumptions,
    ...plan.rows.map(row => `- ${row.name} · ${num(row.fte, 2)} FTE · оклад ${money(row.monthlyRate)}/мес. gross. ${row.work}`)
  ]);
}

export function staffingPrint(staffing, full) {
  if (!staffing) return '';
  return `<section class="print-staffing">
    <h2>Команда и ФОТ</h2>
    ${scenarios(staffing).map(({ title, plan, period, gross, budget }) => `
      <article>
        <h3>${safe(title)}</h3>
        <p>Выделено ${plan.dedicatedPeople} · подключается ${plan.sharedPeople} · общая занятость ${num(plan.fte, 2)} FTE.</p>
        <p>Начисленный ФОТ ${money(gross)} ${safe(period)}. Бюджет работодателя ${money(budget)} ${safe(period)}.</p>
        ${full ? `<ul class="detail-list">${plan.rows.map(row => `
          <li><b>${safe(row.name)}</b> · ${num(row.fte, 2)} FTE · оклад ${money(row.monthlyRate)} в месяц до НДФЛ. ${safe(row.work)}</li>
        `).join('')}</ul>`
        : `<p>${safe(plan.rows.map(row => row.name).join(' · '))}.</p>`}
        <p class="artifact-note">${safe(plan.assumptions)}</p>
      </article>
    `).join('')}
  </section>`;
}
