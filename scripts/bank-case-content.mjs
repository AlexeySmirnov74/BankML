import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { artifactSchema } from '../assets/demo.js';
import { analogApproaches } from './bank-case-approaches.mjs';
import { absolutRiskFactoryId, absolutRiskFactoryDemo, refineAbsolutRiskFactoryIdea, refineAbsolutRiskFactoryTechnical } from './bank-case-absolut-risk.mjs';
import { enrichIdeas } from './bank-profiles.mjs';
import { diagramSVG } from './demo-diagram.mjs';
import { T } from './demo-families.mjs';
import { technicalFor } from './demo-technical.mjs';
import { projectPictograms } from './project-pictograms.mjs';
import { validateIdeasSchema } from './validate-content.mjs';

const sourcePath = 'data/new-bank-cases.json';
const checkedOn = '2026-12-07';
const load = async path => JSON.parse(await readFile(path, 'utf8'));
const scopes = ['Клиенты', 'Операции', 'Риски', 'Корпоративный банк', 'Внутренние сервисы'];
const initialVolumes = { documents: 2000, messages: 4000, audio: 6000, transactions: 50000 };
const units = { documents: 'документов', messages: 'запросов', audio: 'минут аудио', transactions: 'событий' };
const text = value => typeof value === 'string' && value.trim().length > 0;
const record = value => value && typeof value === 'object' && !Array.isArray(value) &&
  Object.keys(value).length > 0 && Object.values(value).every(field =>
    field === null || ['string', 'boolean'].includes(typeof field) || Number.isFinite(field));

export async function readNewBankCases() {
  try {
    return await load(sourcePath);
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
}

function checkSource(rows) {
  if (!Array.isArray(rows)) throw Error(sourcePath + ': expected a case array');
  const ids = new Set();
  for (const row of rows) {
    const recordedText = ['bank', 'title', 'summary', 'sourceTitle', 'sourceUrl', 'sourcePublisher', 'evidence', 'input', 'output'];
    const example = row.example || {};
    if (!/^ru-[a-z0-9]+(?:-[a-z0-9]+)*$/.test(row.id) || ids.has(row.id)) throw Error('Invalid or duplicate case ID ' + row.id);
    if (!recordedText.every(key => text(row[key])) || !Object.hasOwn(units, row.kind)) throw Error('Incomplete source or data description for ' + row.id);
    if (!Object.hasOwn(analogApproaches, example.approach) || !record(example.in) || !record(example.out) ||
      !['context', 'check', 'failure'].every(key => text(example[key]))) throw Error('Incomplete synthetic example for ' + row.id);
    if ((row.kind === 'audio' || example.approach.startsWith('speech')) && !text(example.text)) throw Error('Missing spoken excerpt for ' + row.id);
    ids.add(row.id);
  }
  return ids;
}

function newIdea(row) {
  const { bank, id, title, summary, sourceTitle, sourceUrl, sourcePublisher, publishedAt, evidence, input, output, example } = row;
  const { approach, check, failure, context } = example;
  const settings = analogApproaches[approach];
  const kind = approach.startsWith('speech') ? 'audio' : row.kind;
  const language = approach === 'language' || approach === 'speech-language';
  const unit = approach === 'vision' ? 'изображений' : units[kind];
  const category = scopes.includes(row.category) ? row.category
    : approach === 'mlops' ? 'Внутренние сервисы'
    : /risk|fraud|scor|aml|collateral|collection/.test(id) ? 'Риски'
    : /corporate|sme|b2b|sberbusiness/.test(id) ? 'Корпоративный банк'
    : kind === 'documents' || kind === 'transactions' ? 'Операции'
    : 'Клиенты';
  const idea = {
    id, title, category, summary, problem: context, solution: summary,
    outcomes: ['Время получения проверенного результата', settings.quality],
    inputs: [
      { name: 'Входные данные', detail: input, minVolume: 'Для пилота определить репрезентативные типы входов и независимый проверочный набор.' },
      { name: 'Эталон и исключения', detail: check, minVolume: 'Отдельные эталоны по сегментам и контрольные случаи отказа.' }
    ],
    departments: [
      { name: 'Владелец процесса', why: 'Утверждает выход, ручной маршрут и порядок приёмки.' },
      { name: 'Данные и прикладная разработка', why: 'Версионируют вход, движок и проверяемые основания, измеряют ошибки и нагрузку.' },
      { name: 'Информационная безопасность', why: 'Согласует состав данных, права и журнал обработки.' },
      { name: 'Сопровождение', why: 'Контролирует очередь, задержку, ошибки, откат и доступность резервного маршрута.' }
    ],
    readiness: ['Согласовать разрешённые источники и схему результата.', check, 'Обеспечить ручной маршрут и ответственного за его выполнение.'],
    risks: ['Ошибочный вывод без достаточного основания или вне области применения.', 'Недостаток данных или сбой на шаге проверки: ' + failure],
    acceptance: [check, settings.quality, 'Все согласованные сбои и недопустимые действия уводят задачу на ручной маршрут.'],
    teamProfile: settings.profile,
    workload: {
      kind, unit, defaultMonthly: initialVolumes[kind], avgPages: 1,
      inputTokens: language ? 1800 : 0, outputTokens: language ? 300 : 0,
      llmShare: language ? 1 : 0, ocrShare: approach === 'ocr' && kind === 'documents' ? 1 : 0,
      retentionMonths: 3, peakFactor: 3
    },
    implementation: {
      bank, status: 'production', sourceTitle, sourcePublisher, sourceUrl,
      ...(publishedAt ? { publishedAt } : {}), checkedAt: row.checkedAt || checkedOn, evidence
    }
  };
  if (id === absolutRiskFactoryId) refineAbsolutRiskFactoryIdea(idea);
  return idea;
}

function newDemo(row) {
  const { id, title, input, output, example } = row;
  if (id === absolutRiskFactoryId) return absolutRiskFactoryDemo(row);
  const { context, approach, check, failure, text: excerpt, reply } = example;
  const settings = analogApproaches[approach];
  const demoTitle = title.includes(': ') ? title.split(': ').slice(1).join(': ') : title;
  const incoming = { id: 'CASE-DEMO-42', ...example.in };
  const outgoing = { id: incoming.id, ...example.out };
  const artifacts = [T('source-data', input, [incoming], 'Синтетическая запись для обсуждения полей и требований.')];
  const isSpoken = approach.startsWith('speech') || row.kind === 'audio';
  const prepareInputs = ['source-data'];
  if (text(excerpt)) {
    if (isSpoken) {
      const dialogue = [{ timestamp: '00:00', speaker: 'Говорящий 1', text: excerpt }];
      if (text(reply)) dialogue.push({ timestamp: '00:09', speaker: 'Говорящий 2', text: reply });
      artifacts.push(T('example-content', 'Фрагмент учебного разговора', dialogue));
    } else {
      artifacts.push({ id: 'example-content', title: 'Фрагмент учебного входа', kind: 'text', content: excerpt });
    }
    prepareInputs.push('example-content');
  }
  const testRows = [
    { check, expected: 'Результат можно передать после сверки', result: 'В учебном примере проверка завершилась', passed: true },
    { check: 'Сбои: отсутствует обязательное основание или наступил сценарий отказа', expected: failure, result: failure, passed: true }
  ];
  artifacts.push(
    T('prepared', 'Подготовленные сведения', [{ ...incoming, 'Ссылка входа': 'source-data / CASE-DEMO-42' }], 'Пример структуры после проверки типов, версии и доступа.'),
    T('draft', 'Черновой результат', [outgoing], 'Упражнение показывает предлагаемый формат. Модель не выполнялась.'),
    T('controls', 'Результат контрольных проверок', testRows),
    T('approval', 'Журнал решения специалиста', [{ id: 'CASE-DEMO-42', decision: 'Подтверждена проверяемая карточка', source: 'source-data', version: 'DEMO-1' }]),
    T('result', output, [outgoing], 'Учебный пример аналогичного решения, без действий в банковских системах.')
  );
  const steps = [
    ['Принимаем вход', 'Оператор процесса', 'Принимаем «' + input + '» и проверяем права, формат и версию.', prepareInputs, 'prepared', 'Все обязательные поля заполнены и документированы.', failure],
    ['Готовим результат', settings.component, settings.candidate, ['prepared'], 'draft', check, failure],
    ['Сверяем с основанием', 'Контроль / правила', check, ['prepared', 'draft'], 'controls', 'Пройдены проверки результата и отдельный контрольный сценарий отказа.', failure],
    ['Принимаем решение', 'Уполномоченный сотрудник', 'Сотрудник сопоставляет черновик с входной записью и фиксирует решение для текущей версии.', ['draft', 'controls'], 'approval', 'У подтверждения есть версия, источник и идентификатор дела.', 'При правке результата вернуть его на повторную сверку.'],
    ['Передаём карточку', 'Целевая система', 'Сохраняем «' + output + '» с ссылкой на проверенную запись.', ['draft', 'approval'], 'result', 'Повтор с тем же идентификатором и версией не создаёт дубликат.', 'При сбое записи не показывать успех; сохранить состояние для повтора.']
  ];
  const passed = testRows.filter(row => row.passed).length;
  return {
    id, title: demoTitle, context, family: settings.family, analogApproach: approach,
    outcome: 'Учебный выход: ' + output + '. Результат подтверждается по показанным входным данным.',
    provenance: 'synthetic', notice: 'Демонстрационные данные аналогичного проекта. Ни модели, ни банковские системы не запускаются.',
    artifacts, result: 'result',
    stages: steps.map(([title, actor, description, inputs, output, check, exception]) => ({ title, actor, description, inputs, output, check, exception })),
    metrics: [{
      name: 'Пройденные учебные проверки', kind: 'illustrative', value: Math.round(passed / testRows.length * 1000) / 10, unit: '%',
      numerator: passed, denominator: testRows.length, formula: passed + ' / ' + testRows.length + ' × 100',
      target: 'Критичные проверки обязательны в независимом наборе',
      method: 'Только показанные условия учебной карточки. Процент не измеряет качество модели или показатель внедрения.'
    }],
    validation: 'Пилот измеряет ' + settings.quality.charAt(0).toLowerCase() + settings.quality.slice(1) + ' Показанные записи нужны для обсуждения формата и не заменяют независимую выборку.'
  };
}

export function completeDemo(idea, demo) {
  const technical = technicalFor(idea, demo);
  const policy = analogApproaches[demo.analogApproach];
  if (policy) {
    technical.modelPlan.baseline = policy.baseline;
    technical.modelPlan.candidate = policy.candidate;
    technical.components[2] = { name: policy.component, purpose: policy.candidate };
    technical.acceptanceMatrix[1].metric = policy.quality;
    if (policy.sizingNote) technical.openDecisions.push(policy.sizingNote);
  }
  if (demo.id === absolutRiskFactoryId) refineAbsolutRiskFactoryTechnical(technical, demo);
  technical.schemas = {
    input: artifactSchema(demo.artifacts.find(artifact => artifact.id === technical.inputContract)),
    output: artifactSchema(demo.artifacts.find(artifact => artifact.id === technical.outputContract))
  };
  demo.technical = technical;
  demo.diagram = {
    desktop: `assets/processes/${demo.id}.svg`, mobile: `assets/processes/${demo.id}-mobile.svg`,
    alt: demo.stages.map(stage => stage.title).join(' → ')
  };
  idea.architecture = demo.stages.map(stage => stage.description);
}

function combine(previous, additional) {
  const updated = new Map(additional.map(row => [row.id, row]));
  const result = previous.map(row => {
    const latest = updated.get(row.id);
    if (!latest) return row;
    updated.delete(row.id);
    return latest;
  });
  return [...result, ...updated.values()];
}

export function compileNewBankCases(rows, existingIdeas, existingDemos, existingDesigns) {
  const ids = checkSource(rows);
  const protectedIds = new Set(existingDemos.filter(demo => !demo.analogApproach).map(demo => demo.id));
  for (const id of ids) if (protectedIds.has(id)) throw Error('New case ID would replace an original project: ' + id);
  const newIdeas = rows.map(newIdea);
  const newDemos = rows.map(newDemo);
  for (let index = 0; index < newIdeas.length; index++) completeDemo(newIdeas[index], newDemos[index]);
  enrichIdeas(newIdeas, newDemos);
  const ideas = combine(existingIdeas, newIdeas);
  const demos = combine(existingDemos, newDemos);
  const designs = { ...existingDesigns };
  for (const { id, pictogram } of rows) designs[id] = pictogram;
  return { ideas, demos, designs, changedIds: ids };
}

export async function prepareCatalogueWrite({ ideas, demos, designs, changedIds }) {
  await validateIdeasSchema(ideas);
  projectPictograms(ideas, designs);
  const ideaIds = new Set(ideas.map(idea => idea.id));
  const demoIds = new Set(demos.map(demo => demo.id));
  if (ideas.length !== demos.length || ideaIds.size !== ideas.length || demoIds.size !== demos.length ||
    [...ideaIds].some(id => !demoIds.has(id)) || new Set(demos.map(demo => demo.context)).size !== demos.length) {
    throw Error('Missing, duplicate or unpaired synthetic cases');
  }
  const files = [];
  for (const demo of demos.filter(demo => changedIds.has(demo.id))) {
    for (const file of [demo.diagram.desktop, demo.diagram.mobile]) {
      if (!file.startsWith('assets/processes/') || file.includes('..') || file.includes('\\')) throw Error('Invalid diagram path for ' + demo.id);
    }
    files.push([demo.diagram.desktop, diagramSVG(demo)], [demo.diagram.mobile, diagramSVG(demo, true)]);
  }
  const json = data => JSON.stringify(data, null, 2) + '\n';
  return [...files, ['data/demos.json', json(demos)], ['data/ideas.json', json(ideas)], ['data/project-thumbnails.json', json(designs)]];
}

export async function publishCatalogue(files) {
  await mkdir('assets/processes', { recursive: true });
  for (const [path, data] of files) {
    const pending = path + '.' + process.pid + '.tmp';
    await writeFile(pending, data);
    await rename(pending, path);
  }
}

export const readProjectFiles = () => Promise.all(['data/ideas.json', 'data/demos.json', 'data/project-thumbnails.json'].map(load));
