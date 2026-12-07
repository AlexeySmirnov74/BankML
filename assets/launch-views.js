import { safe } from './demo.js';
import { buildLaunchPlan } from './launch-plan.js';

export function launchPlanSummary(idea, demo, staffing) {
  const stages = buildLaunchPlan(idea, demo, staffing);
  return `<ol class="guide-phases">${stages.map(stage => `
    <li><strong>${safe(stage.title)}</strong><span>Отвечает ${safe(stage.lead)}</span></li>
  `).join('')}</ol>`;
}

export function launchPlanSection(idea, demo, staffing, expanded = false) {
  const stages = buildLaunchPlan(idea, demo, staffing);
  const duration = idea.guide?.pilotWeeks?.join('–') || '4–12';
  return `<section class="content-card launch-plan">
    <h2>Этапы запуска</h2>
    <p>Ориентир для пилота при готовых доступах — ${safe(duration)} недель. Длительность и критерии приёмки уточняются на первом этапе.</p>
    <ol class="launch-steps">
      ${stages.map((stage, index) => `<li>
        <details class="launch-step launch-step-${stage.number}" ${expanded || index === 0 ? 'open' : ''}>
          <summary>
            <span class="launch-step-number" aria-hidden="true">${stage.number}</span>
            <span class="launch-step-heading">
              <strong>${safe(stage.title)}</strong>
              <span class="launch-step-lead">Отвечает ${safe(stage.lead)}</span>
              <span class="launch-result-preview">${safe(stage.result)}</span>
            </span>
          </summary>
          <div class="launch-step-content">
            <div class="launch-work">
              <div class="launch-actions">
                <h3>Кто и что делает</h3>
                <ul>${stage.actions.map(action => `<li><strong>${safe(action.role)}</strong><span>${safe(action.task)}</span></li>`).join('')}</ul>
              </div>
              <div class="launch-inputs">
                <h3>Что запросить и у кого</h3>
                <ul>${stage.inputs.map(input => `<li><strong>${safe(input.from)}</strong><span>${safe(input.what)}</span></li>`).join('')}</ul>
              </div>
            </div>
            <dl class="launch-checks">
              <div class="launch-result"><dt>Результат</dt><dd>${safe(stage.result)}</dd></div>
              <div class="launch-gate"><dt>Условие перехода</dt><dd>${safe(stage.gate)}</dd></div>
            </dl>
          </div>
        </details>
      </li>`).join('')}
    </ol>
  </section>`;
}

export function launchPlanMarkdown(idea, demo, staffing) {
  return buildLaunchPlan(idea, demo, staffing).flatMap(stage => [
    '',
    `### Этап ${stage.number} · ${stage.title}`,
    `Ответственный — ${stage.lead}`,
    '',
    '**Кто и что делает**',
    ...stage.actions.map(action => `- ${action.role} — ${action.task}`),
    '',
    '**Что запросить и у кого**',
    ...stage.inputs.map(input => `- ${input.from} — ${input.what}`),
    '',
    `Результат — ${stage.result}`,
    `Условие перехода — ${stage.gate}`
  ]);
}
