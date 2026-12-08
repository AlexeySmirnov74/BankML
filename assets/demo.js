import {artifactSchema, hasPilotData} from './pilot-data.js';
import {pilotArchitecture} from './pilot-architecture.js';

export {artifactSchema, pilotDataPackage} from './pilot-data.js';

export const safe = value => String(value ?? '—').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

const block = (title, body, cls = '') => `<section class="content-card ${cls}"><h2>${safe(title)}</h2>${body}</section>`;
const items = lines => `<ul class="detail-list">${lines.map(line => `<li>${safe(line)}</li>`).join('')}</ul>`;
const pair = (label, text) => `<div><dt>${safe(label)}</dt><dd>${safe(text)}</dd></div>`;
const downloadSpecification = '<button type="button" class="button secondary" data-demo-json>Скачать спецификацию проекта (JSON)</button>';

const exampleLabel = project => project.examples ? '<p class="artifact-examples-label">Пример заполнения</p>' : '';
const exportFields = artifact => artifact.kind === 'table' ? `<button type="button" class="text-button" data-csv="${safe(artifact.id)}">Скачать описание полей (CSV)</button>` : '';
const valueText = value => value !== null && typeof value === 'object' ? JSON.stringify(value) : value;

function artifactFields(artifact, fields) {
  return `<div class="table-scroll" tabindex="0" role="region" aria-label="${safe(artifact.title)} — описание полей">
      <table class="artifact-table">
        <thead><tr><th scope="col">Поле</th><th scope="col">Формат</th><th scope="col">Назначение</th></tr></thead>
        <tbody>${fields.map(field => `<tr data-field="${safe(field.key)}"><th scope="row">${safe(field.label)}<code>${safe(field.key).replaceAll('_', '_<wbr>')}</code></th><td><code>${safe(field.type)}</code></td><td>${safe(field.description)}</td></tr>`).join('')}</tbody>
      </table>
    </div>`;
}

function artifactRecords(artifact, fields, records) {
  const columns = fields.map(({key, label}) => {
    const values = records.map(record => valueText(Object.hasOwn(record, key) ? record[key] : null));
    const timestamps = values.some(value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/u.test(value));
    const longText = values.some(value => typeof value === 'string' && value.length > 30);
    const style = timestamps ? 'artifact-time' : longText ? 'artifact-long-text' : '';
    return {key, label, values, style};
  });
  return `<div class="table-scroll artifact-record-scroll" tabindex="0" role="region" aria-label="${safe(artifact.title)} — записи">
    <table class="artifact-records">
      <thead><tr>${columns.map(({key, label, style}) => `<th scope="col" data-column="${safe(key)}"${style ? ` class="${style}"` : ''}>${safe(label.replaceAll('_', ' '))}</th>`).join('')}</tr></thead>
      <tbody>${records.map((_, index) => `<tr>${columns.map(({values, style}) => {
        const value = values[index];
        const cellClass = typeof value === 'number' ? 'artifact-number' : style;
        const display = value == null ? '<span class="artifact-null">NULL</span>'
          : safe(typeof value === 'boolean' ? (value ? 'Да' : 'Нет') : value);
        return `<td${cellClass ? ` class="${cellClass}"` : ''}>${display}</td>`;
      }).join('')}</tr>`).join('')}</tbody>
    </table>
  </div>`;
}

export function artifactView(project, artifact, {limit, schema = false} = {}) {
  if (!artifact) return '<p>Описание данных недоступно.</p>';
  const fields = artifact.columns;
  const shown = limit === undefined ? fields : fields.slice(0, limit);
  const records = project.examples?.[artifact.id];
  const jsonSchema = schema ? `<pre>${safe(JSON.stringify(artifactSchema(artifact, project.id), null, 2))}</pre>` : '';
  const schemaTitle = schema ? 'Схема полей и типы (JSON Schema)' : 'Схема полей и типы';
  const fieldTable = artifactFields(artifact, shown);
  const note = shown.length < fields.length ? `<p class="artifact-note">Показано ${shown.length} из ${fields.length} полей. Полный состав — во вкладке «Данные».</p>` : '';
  if (!records?.length) {
    return `<article class="demo-artifact" data-artifact="${safe(artifact.id)}">
      <div class="artifact-heading"><h3>${safe(artifact.title)}</h3>${exportFields(artifact)}</div>
      ${fieldTable}${note}
      ${schema ? `<details class="schema-details"><summary>${schemaTitle}</summary>${jsonSchema}</details>` : ''}
    </article>`;
  }
  return `<article class="demo-artifact" data-artifact="${safe(artifact.id)}">
    <div class="artifact-heading"><h3>${safe(artifact.title)}</h3><button type="button" class="text-button" data-example-csv="${safe(artifact.id)}">Скачать записи (CSV)</button></div>
    ${artifactRecords(artifact, shown, records)}${note}
    <details class="schema-details"><summary>${schemaTitle}</summary>
      ${fieldTable}${exportFields(artifact)}${jsonSchema}
    </details>
  </article>`;
}

export function processSequence(project) {
  const titles = new Map(project.artifacts.map(artifact => [artifact.id, artifact.title]));
  return `<ol class="process-sequence" role="list" aria-label="Последовательность обработки">
    ${project.stages.map((stage, index) => `<li class="process-step">
      <span class="process-step-number" aria-hidden="true">${index + 1}</span>
      <div class="process-step-action">
        <h3>${safe(stage.title)}</h3>
        <p class="process-step-actor">${safe(stage.actor)}</p>
        <p class="process-step-description">${safe(stage.description)}</p>
        <details class="process-step-check">
          <summary>Проверка и обработка ошибок</summary>
          <dl>${pair('Как проверяем', stage.check)}${pair('При отказе', stage.exception)}</dl>
        </details>
      </div>
      <dl class="process-step-data">
        ${pair('Вход', stage.inputs.map(id => titles.get(id)).join(' · '))}
        ${pair('Выход', titles.get(stage.output))}
      </dl>
    </li>`).join('')}
  </ol>`;
}

export function demoOverview(idea, project) {
  const result = project.artifacts.find(artifact => artifact.id === project.result);
  return `<section class="demo-intro"><span class="eyebrow">${safe(project.family)}</span><h2>${safe(project.title)}</h2><p>${safe(project.context)}</p><div class="demo-outcome"><span>Что получаем</span><strong>${safe(project.outcome)}</strong></div></section>
    ${processSequence(project)}
    ${block('Данные на выходе', exampleLabel(project) + artifactView(project, result))}
    <div class="demo-navigation"><button type="button" class="button primary" data-tab="data">Разобрать данные и этапы</button><button type="button" class="button secondary" data-tab="quality">Открыть план приёмки</button></div>
    <div class="two-columns">${block('Задача бизнеса', `<p>${safe(idea.problem)}</p>`)}${block('Границы автоматизации', `<p>${safe(project.technical.automation)}</p>`)}</div>`;
}

export function demoData(project) {
  const artifacts = new Map(project.artifacts.map(artifact => [artifact.id, artifact]));
  const stageOutputs = new Set(project.stages.map(stage => stage.output));
  const inputs = [...new Set(project.stages.flatMap(stage => stage.inputs))].filter(id => !stageOutputs.has(id));
  const packageLink = hasPilotData(project.id) && project.examples ? `<div class="pilot-data-download">
    <button type="button" class="button secondary" data-pilot-data-json>Скачать пакет данных пилота (JSON)</button>
    <p class="artifact-note">Схемы полей, пять связанных записей на каждом этапе, правила сверки связей и запись для проверки отказа.</p>
  </div>` : '';
  return `${block('Исходные материалы', packageLink + exampleLabel(project) + inputs.map(id => artifactView(project, artifacts.get(id), {schema: true})).join(''))}
    <div class="stage-list">${project.stages.map((stage, index) => `<section class="content-card demo-stage" id="stage-${index + 1}">
      <div class="stage-heading"><span class="stage-number" aria-hidden="true">${index + 1}</span><div><h2>${safe(stage.title)}</h2><p>${safe(stage.actor)}</p></div></div>
      <p>${safe(stage.description)}</p>
      <details class="stage-input"><summary>Что поступает на этот этап</summary>${stage.inputs.map(id => artifactView(project, artifacts.get(id))).join('')}</details>
      <div class="stage-output"><span class="eyebrow">РЕЗУЛЬТАТ ЭТАПА</span>${artifactView(project, artifacts.get(stage.output), {schema: true})}</div>
      <div class="stage-check"><strong>Как проверяем</strong><p>${safe(stage.check)}</p></div>
      <div class="stage-exception"><strong>При отказе</strong><p>${safe(stage.exception)}</p></div>
    </section>`).join('')}</div>
    ${downloadSpecification}`;
}

export function demoQuality(idea, project) {
  const scenarios = project.technical.acceptanceMatrix.map(test => `<article>
    <h3>${safe(test.metric)}</h3>
    <dl>${pair('Предлагаемый критерий', test.threshold)}${pair('Проверочная выборка', test.dataset)}${pair('Действие при нарушении', test.reaction)}</dl>
  </article>`).join('');
  return block('План приёмки', `<p>До пилота согласуйте критерии, независимую выборку и ответственных за решение о выпуске.</p>
    ${items(idea.acceptance)}<div class="acceptance-tests">${scenarios}</div>`, 'acceptance-plan');
}

export function demoControls(_idea, project) {
  const t = project.technical;
  const architecture = pilotArchitecture(project);
  const modelPlan = architecture ? {...t.modelPlan, monitoring: architecture.measurement} : t.modelPlan;
  const artifacts = new Map(project.artifacts.map(artifact => [artifact.id, artifact]));
  const modelLabels = {task:'Задача',inputs:'Признаки и входы',baseline:'Базовый метод',candidate:'Кандидат для проверки',outputPolicy:'Политика результата',monitoring:'Контроль после выпуска'};
  const dataLabels = {classification:'Классификация',retention:'Срок хранения',logs:'Журналы',deletion:'Удаление'};
  return `${block('Как ограничиваем модель и действия', `<p>${safe(t.automation)}</p><p class="assurance-note">${safe(t.assurance)}</p>
    <div class="control-list">${t.controls.map(control => `<article><span class="requirement-id">${safe(control.id)}</span><div><h3>${safe(control.boundary)}</h3><p>${safe(control.rule)}</p><p class="control-enforcement"><b>Механизм.</b> ${safe(control.enforcement)}</p><p><b>При нарушении.</b> ${safe(control.failure)}</p></div></article>`).join('')}</div>`)}
    ${block('Как выбираем модель и ограничиваем результат', `<dl class="spec-description">${Object.entries(modelPlan).map(([key, text]) => pair(modelLabels[key] ?? key, text)).join('')}</dl>`)}
    ${block('Контракты обмена', `<p>Ключи схемы передаются в каждой записи. Для поля с типом null допустимо пустое значение. Согласуйте соответствие этой схемы с владельцами подключаемых систем.</p>${exampleLabel(project)}${[t.inputContract, t.outputContract].map(id => artifactView(project, artifacts.get(id), {schema: true})).join('')}`)}
    ${block('Из каких компонентов состоит решение', `<div class="component-list">${t.components.map(component => `<article><h3>${safe(component.name)}</h3><p>${safe(component.purpose)}</p></article>`).join('')}</div>`)}
    ${block('Риски и реакция', `<div class="risk-list">${t.risks.map(risk => `<article><h3>${safe(risk.id)} · ${safe(risk.risk)}</h3><p>${safe(risk.impact)}</p><dl>${pair('Обнаружение', risk.detection)}${pair('Реакция', risk.response)}${pair('Владелец', risk.owner)}</dl></article>`).join('')}</div>`)}
    ${block('Испытания до запуска', `<div class="acceptance-tests">${t.tests.map(test => `<article><h3>${safe(test.id)}</h3><dl>${pair('Подаём', test.input)}${pair('Ожидаем', test.expected)}${pair('Условие приёмки', test.gate)}</dl></article>`).join('')}</div>`)}
    ${block('Доступ, хранение и удаление', `<dl class="spec-description">${Object.entries(t.dataPolicy).map(([key, text]) => pair(dataLabels[key] ?? key, text)).join('')}</dl>`)}
    ${block('Порядок выпуска', `<ol class="launch-gates">${t.launch.map(gate => `<li><strong>${safe(gate.phase)}</strong><p>${safe(gate.gate)}</p></li>`).join('')}</ol>`)}
    ${block('Что нужно согласовать с банком', items(t.openDecisions))}
    ${downloadSpecification}`;
}

function csvText(lines) {
  const quote = value => {
    const text = String(valueText(value) ?? '');
    const prefix = typeof value === 'string' && /^(?:\s*[=+\-@]|[\t\r\n])/u.test(text) ? "'" : '';
    return `"${prefix}${text.replaceAll('"', '""')}"`;
  };
  return '\uFEFF' + lines.map(line => line.map(quote).join(';')).join('\r\n');
}

export function csvFor(artifact) {
  return csvText([
    ['Поле', 'Название', 'Формат', 'Назначение'],
    ...artifact.columns.map(({key, label, type, description}) => [key, label, type, description])
  ]);
}

export function sampleCsvFor(artifact, records) {
  const keys = artifact.columns.map(({key}) => key);
  return csvText([keys, ...records.map(record => keys.map(key => Object.hasOwn(record, key) ? record[key] : null))]);
}

const md = value => String(value ?? '').replaceAll('\\', '\\\\').replaceAll('|', '\\|').replace(/\r?\n/g, ' ');

export function demoBrief(project) {
  const titles = new Map(project.artifacts.map(artifact => [artifact.id, artifact.title]));
  const technical = project.technical;
  return [
    '', '## Спецификация проекта', project.context, '', '### Результат', project.outcome, '',
    ...project.stages.flatMap((stage, index) => [
      `### Этап ${index + 1}. ${stage.title}`, stage.description, '',
      `- Ответственный — ${stage.actor}`,
      `- Вход — ${stage.inputs.map(id => titles.get(id)).join(', ')}`,
      `- Выход — ${titles.get(stage.output)}`,
      `- Проверка — ${stage.check}`,
      `- При отказе — ${stage.exception}`, ''
    ]),
    '### Описание полей',
    ...project.artifacts.flatMap(artifact => [
      `#### ${artifact.title} · ${artifact.id}`, '',
      '| Поле | Название | Формат | Назначение |',
      '| --- | --- | --- | --- |',
      ...artifact.columns.map(({key, label, type, description}) => `| ${md(key)} | ${md(label)} | ${md(type)} | ${md(description)} |`), ''
    ]),
    '### Контроль и границы', technical.assurance, '',
    ...technical.controls.map(control => `- ${control.id} ${control.boundary} — ${control.rule} Механизм — ${control.enforcement}. При нарушении — ${control.failure}`), '',
    '### План приёмки', '',
    ...technical.acceptanceMatrix.map(({metric, threshold, dataset, reaction}) => `- ${metric} — ${threshold} Проверочная выборка — ${dataset}. При нарушении — ${reaction}`), '',
    '### Испытания до запуска', '',
    ...technical.tests.map(test => `- ${test.id} — ${test.input} → ${test.expected} Условие приёмки — ${test.gate}`), '',
    '### Открытые решения', '',
    ...technical.openDecisions.map(decision => `- ${decision}`)
  ].join('\n');
}
