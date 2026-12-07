import { safe } from './demo.js';
import { gpuCards, hardwareFit, initialHardware } from './hardware.js';
import { russianStem, tokens } from './morphology.js';

const collator = new Intl.Collator('ru');
const resultLimit = 12;
const resourceOptions = [
  ['any', 'Любые ресурсы'],
  ['inventory', 'Конфигурация из «Мои ресурсы»'],
  ['cpu', 'Только CPU, без GPU']
];
const modeNames = { prototype: 'Прототип', pilot: 'Пилот', production: 'Эксплуатация' };
const fitLabels = {
  ready: 'Расчётный минимум покрыт',
  conditional: 'Подойдёт при условиях',
  unknown: 'Нужны уточнения'
};
const fitOrder = ['ready', 'conditional', 'unknown'];

function chosenValue(value) {
  return typeof value === 'string' && value !== 'all' ? value.trim() : '';
}

function normalizeSelection(selection) {
  const { task, data, contour, page } = selection ?? {};
  return {
    task: chosenValue(task),
    data: chosenValue(data),
    contour: resourceOptions.some(([value]) => value === contour) ? contour : 'any',
    page: Number.isInteger(page) && page > 0 ? page : 1
  };
}

export function matchScenarios(ideas, selection, rawHardware = initialHardware()) {
  const { task, data, contour } = normalizeSelection(selection);
  if (!task && !data) return [];

  const hardware = initialHardware(rawHardware);
  if (contour === 'cpu') hardware.perHost = 0;
  const matches = [];
  for (const idea of ideas) {
    if (task && idea.guide?.task !== task) continue;
    if (data && !idea.guide?.dataKinds?.includes(data)) continue;

    const fit = contour !== 'any' && idea.workload ? hardwareFit(idea, hardware) : null;
    if (contour !== 'any' && !fit) continue;
    if (fit && (!fit[hardware.mode].ok || fit.status === 'insufficient')) continue;
    if (contour === 'cpu' && (fit.usesGpu || fit.status !== 'ready')) continue;
    matches.push({ idea, fit });
  }

  return matches.sort((a, b) => fitOrder.indexOf(a.fit?.status) - fitOrder.indexOf(b.fit?.status)
    || collator.compare(a.idea.title, b.idea.title));
}

const genericTerms = new Set(['банк', 'проект', 'процесс', 'материал', 'результат', 'вход', 'выход', 'сценарий'].map(russianStem));
const relatedSignals = new WeakMap();
function projectSignals(idea) {
  if (!relatedSignals.has(idea)) {
    const { guide } = idea;
    const bankPrefix = `${idea.implementation?.bank ?? ''}:`;
    const title = idea.title.startsWith(bankPrefix) ? idea.title.slice(bankPrefix.length) : idea.title;
    const words = tokens([title, guide.inputTitle, guide.resultTitle].filter(Boolean).join(' '));
    const stems = words.filter(word => word.length >= 4).map(russianStem).filter(stem => !genericTerms.has(stem));
    relatedSignals.set(idea, {
      words: new Set(stems),
      input: guide.inputTitle?.trim().toLocaleLowerCase('ru'),
      output: guide.resultTitle?.trim().toLocaleLowerCase('ru')
    });
  }
  return relatedSignals.get(idea);
}

function sharedValues(first = [], second = []) {
  return first.filter(value => second.includes(value));
}

export function relatedProjects(ideas, idea, limit = 4) {
  const reference = idea?.guide;
  if (!reference?.task || !reference.family) return [];
  const signals = projectSignals(idea);
  const matches = [];
  for (const candidate of ideas) {
    const guide = candidate.guide;
    if (candidate.id === idea.id || guide?.task !== reference.task || guide.family !== reference.family) continue;

    const data = sharedValues(reference.dataKinds, guide.dataKinds);
    if (!data.length) continue;
    const methods = sharedValues(reference.technologies, guide.technologies);
    const topics = sharedValues(reference.topics, guide.topics);
    const other = projectSignals(candidate);
    const sameInput = Boolean(other.input && signals.input === other.input);
    const sameOutput = Boolean(other.output && signals.output === other.output);
    const sharedWords = [...signals.words].filter(word => other.words.has(word)).length;
    if (!sameInput && !sameOutput && !methods.length && !topics.length && !sharedWords) continue;

    const reasons = [`Входные данные: ${data.join(', ')}`];
    if (sameOutput) reasons.push(`Результат: ${guide.resultTitle}`);
    else if (methods.length) reasons.push(`Подход: ${methods.join(', ')}`);
    if (topics.length) reasons.push(`Область: ${topics.join(', ')}`);
    matches.push({ idea: candidate, reasons, sameOutput, sameInput, sharedWords, methods: methods.length, topics: topics.length });
  }
  return matches.sort((a, b) => Number(b.sameOutput) - Number(a.sameOutput)
    || Number(b.sameInput) - Number(a.sameInput) || b.sharedWords - a.sharedWords
    || b.methods - a.methods || b.topics - a.topics || collator.compare(a.idea.title, b.idea.title))
    .slice(0, limit).map(({ idea: candidate, reasons }) => ({ idea: candidate, reasons }));
}

function option(value, label, active) {
  return `<option value="${safe(value)}"${active === value ? ' selected' : ''}>${safe(label)}</option>`;
}

function hardwareLabel(raw, contour) {
  const hardware = initialHardware(raw);
  const card = gpuCards.find(({ id }) => id === hardware.gpu);
  const accelerators = contour !== 'cpu' && hardware.perHost
    ? `${hardware.perHost} × ${card.name} на сервер`
    : 'без GPU';
  const cpu = hardware.cpu === null ? 'vCPU надо уточнить' : `${hardware.cpu} vCPU на сервер`;
  const ram = hardware.ram === null ? 'RAM надо уточнить' : `${hardware.ram} GB RAM на сервер`;
  return [modeNames[hardware.mode], `серверов: ${hardware.hosts}`, accelerators, cpu, ram].join(' · ');
}

function caseLink(idea) {
  const slug = encodeURIComponent(idea.id);
  return `<a href="/projects/${slug}/" data-project="${safe(idea.id)}">${safe(idea.title)}</a>`;
}

function hardwareLink() {
  return '<a href="/hardware/" data-page="hardware">Открыть «Мои ресурсы»</a>';
}

function resultRow({ idea, fit }) {
  return `<article class="wizard-result">
    <h3>${caseLink(idea)}</h3>
    <p>${safe(idea.summary)}</p>
    <p class="wizard-note">${safe((idea.guide?.dataKinds ?? []).join(' · '))}</p>
    ${fit ? `<p class="wizard-fit"><strong>${fitLabels[fit.status]}</strong>${fit.status === 'ready' ? '' : ` ${safe(fit.reason)}`}</p>` : ''}
  </article>`;
}

function searchResults(ideas, selection, hardware, hardwareChosen) {
  const { task, data, contour, page } = selection;
  const matches = matchScenarios(ideas, selection, hardware);
  const visibleCount = Math.min(page * resultLimit, matches.length);
  const config = contour === 'any' ? '' : `<p class="wizard-note">${hardwareChosen ? 'Указанная конфигурация' : 'Базовая конфигурация'} · ${safe(hardwareLabel(hardware, contour))}</p>`;
  let content;
  if (!task && !data) content = '<p>Выберите задачу или тип данных. Для подбора только по оборудованию используйте раздел «Мои ресурсы».</p>';
  else if (!matches.length) content = contour === 'any'
    ? '<p>Для этих условий сценарии не найдены. Выберите другую задачу или тип данных.</p>'
    : '<p>Для этих условий сценарии не найдены. Измените задачу, данные или конфигурацию ресурсов.</p>';
  else content = `<p>Показано ${visibleCount} из ${matches.length}.</p>
    <div class="wizard-result-list" id="wizard-result-list">${matches.slice(0, visibleCount).map(resultRow).join('')}</div>
    ${visibleCount < matches.length ? '<button class="button secondary" type="button" data-wizard-more aria-controls="wizard-result-list">Показать ещё</button>' : ''}`;
  return `<section class="content-card wizard-results" id="wizard-results" tabindex="-1" aria-labelledby="wizard-results-heading">
    <h2 id="wizard-results-heading">Результаты подбора</h2>
    ${config}
    ${content}
  </section>`;
}

export function wizardView(ideas, selection = null, hardware = initialHardware(), { hardwareChosen = false } = {}) {
  const values = normalizeSelection(selection);
  const tasks = [...new Set(ideas.map(idea => idea.guide?.task).filter(Boolean))].sort(collator.compare);
  const dataKinds = [...new Set(ideas.flatMap(idea => idea.guide?.dataKinds ?? []))].sort(collator.compare);
  return `<div class="directory-view wizard-view">
    <a class="back-link" href="/scenarios/" data-page="scenarios">Все сценарии</a>
    <h1>Подбор сценария</h1>
    <p class="idea-summary">Выберите задачу или данные, с которых вы готовы начать.</p>
    <form class="content-card wizard-form" id="wizard-form" action="/scenarios/" method="get">
      <div class="wizard-fields">
        <label for="wizard-task">Задача
          <select id="wizard-task" name="task">
            ${option('', 'Любая задача', values.task)}
            ${tasks.map(task => option(task, task, values.task)).join('')}
          </select>
        </label>
        <label for="wizard-data">Доступные данные
          <select id="wizard-data" name="data">
            ${option('', 'Любые данные', values.data)}
            ${dataKinds.map(kind => option(kind, kind, values.data)).join('')}
          </select>
        </label>
        <label for="wizard-contour">Ресурсы
          <select id="wizard-contour" name="contour" aria-describedby="wizard-resource-hint">
            ${resourceOptions.map(([value, name]) => option(value, name, values.contour)).join('')}
          </select>
        </label>
      </div>
      <p class="wizard-note" id="wizard-resource-hint">${hardwareLink()}</p>
      <button class="button primary" type="submit">Подобрать сценарии</button>
    </form>
    ${selection ? searchResults(ideas, values, hardware, hardwareChosen) : ''}
  </div>`;
}

export function relatedProjectsView(ideas, idea) {
  const matches = relatedProjects(ideas, idea);
  if (!matches.length) return '';
  return `<section class="content-card related-projects" aria-labelledby="related-projects-heading">
    <h2 id="related-projects-heading">Похожие сценарии</h2>
    <ul class="related-list">${matches.map(({ idea, reasons }) => `<li>
      ${caseLink(idea)}
      <span class="wizard-note">${safe(reasons.join(' · '))}</span>
    </li>`).join('')}</ul>
  </section>`;
}
