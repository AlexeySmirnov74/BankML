import { projectDiscovery } from './discovery.js';
import { num } from './model.js';
import { pilotArchitecture } from './pilot-architecture.js';
import { workflowProfile } from './workflow-profiles.js';

const recordMetadata = new Set([
  'id', 'trace_id', 'case_id', 'document_id', 'request_id', 'input_ref', 'snapshot_ref', 'source_state',
  'received_at', 'ingest_method', 'prepared_at', 'generated_at', 'recorded_at',
  'handoff_ref', 'handoff_status', 'control_id', 'draft_id', 'approval_id'
]);
const genericArtifact = /^(поля и сведения этапа|содержимое исходных материалов|подготовленные сведения|черновой результат|входной пакет|результат контрольных проверок)$/iu;
const humanActor = /сотрудник|наставник|специалист|владелец процесса|независим|эксперт|проверяющ/iu;
const controlStage = /(?:check|control|confusion|validat|report)/i;
const evaluationInput = /эталон|контрольн[а-яё]* выборк|разметк|исходы|факт[а-яё]* результат|базов[а-яё]* лини/iu;
const ruleInput = /правил|справочник|шаблон|допуск|схем[а-яё]*|формат|ограничен|прав[а-яё]* доступ/iu;
const environmentNames = { onprem: 'Собственный контур', cpu: 'Контур на CPU', cloud: 'Корпоративное облако' };
const transportNames = {request: 'Запрос', event: 'События', stream: 'Непрерывный поток', batch: 'Пакетная обработка'};

function details(...pairs) {
  return pairs.filter(([, text]) => typeof text === 'string' && text.trim())
    .map(([label, text]) => ({label, text}));
}

function dataFields(artifact) {
  const substantive = artifact.columns.filter(({key}) => !recordMetadata.has(key));
  return substantive.length ? substantive : artifact.columns;
}

function fieldSummary(artifact, limit = 2) {
  return dataFields(artifact).slice(0, limit).map(({label}) => label).join(' · ');
}

function fieldDetails(artifact) {
  return artifact.columns.map(({key, label}) => key === label ? key : `${label} (${key})`).join(', ');
}

function flowLabel(artifact) {
  return genericArtifact.test(artifact.title) ? fieldSummary(artifact) : artifact.title;
}

function artifactNode(id, kind, title, artifact, lines, nodeDetails) {
  return {id, kind, title, lines: lines.filter(Boolean), details: nodeDetails,
    artifact: artifact.id, fields: artifact.columns.map(({key}) => key)};
}

function proposedSourceStore(artifact, workload) {
  const keys = new Set(artifact.columns.map(({key}) => key));
  if (artifact.id === 'holdout') return 'Отдельная контрольная витрина';
  if (keys.has('file_name') || keys.has('file') || artifact.id === 'original') return 'Защищённое хранилище оригиналов';
  if (keys.has('valid_from') && keys.has('version')) return 'Репозиторий версий документов';
  if (workload.kind === 'transactions') return 'Витрина событий и признаков';
  if (artifact.kind === 'text') return 'Хранилище разрешённых материалов';
  return 'Реестр входов и версий';
}

function sourceTitle(artifact, input, origin) {
  if (origin) return origin;
  return genericArtifact.test(artifact.title) && input ? input.name : flowLabel(artifact);
}

function runtimeSummary(idea, estimate) {
  const {workload} = idea;
  const {resources, settings} = estimate;
  const {min, recommended} = resources;
  const measurement = [
    min.ocrWorkers > 0 && `OCR: ${num(resources.ocrPages)} стр./мес., ${num(min.ocrWorkers)} рабочих процессов`,
    workload.kind === 'audio' && (min.asrGpu > 0 ? `ASR: ${num(min.asrGpu)} GPU`
      : resources.cpuAsrWorkers > 0 && `ASR: ${num(resources.cpuAsrWorkers)} рабочих процессов на CPU`),
    workload.llmShare > 0 && `LLM: ${num(resources.inputTokens)} входных и ${num(resources.outputTokens)} выходных токенов в месяц`,
    resources.managedGpuEstimate > 0 && `Расчётный эквивалент облачной мощности: ${num(resources.managedGpuEstimate)} GPU`
  ].filter(Boolean).join('. ');
  const ownResources = `${num(min.cpu)} vCPU · ${num(min.ram)} GB RAM · ${num(min.gpu)} GPU`;
  const productionResources = `${num(recommended.cpu)} vCPU · ${num(recommended.ram)} GB RAM · ${num(recommended.gpu)} GPU`;
  const throughput = `${num(settings.monthly)} ${workload.unit}/мес.`;
  return {
    throughput,
    environment: environmentNames[settings.environment],
    ownResources,
    capacity: measurement,
    flow: `${throughput}. Обработка ${num(settings.hours, 2)} ч/сутки, множитель пика ×${num(settings.peak, 2)}.`,
    storage: `Плановый логический объём ${num(resources.logicalGb)} GB, расчётный срок хранения ${num(settings.retention)} мес.`,
    deployment: `Расчётный минимум общего контура: ${ownResources}. Узлов API: ${num(min.appNodes)}${min.gpuHosts ? `, узлов с GPU: ${num(min.gpuHosts)}` : ''}.`,
    production: `${productionResources}. Узлов API: ${num(recommended.appNodes)}${recommended.gpuHosts ? `, узлов с GPU: ${num(recommended.gpuHosts)}` : ''}.`
  };
}

function defaultTransport({workload}, contract) {
  if (workload.kind === 'audio') return ['Аудиопоток / пакет записей', 'В обработку передаются запись или поток с идентификатором обращения и доступными метаданными.'];
  if (workload.kind === 'transactions') return ['Поток событий', 'События сохраняются с отметкой времени. Фактический результат добавляется после подтверждения.'];
  if (workload.kind === 'documents') return ['Пакет документов', 'В обработку поступают разрешённые версии файлов или извлечённого текста с идентификаторами источника.'];
  if (/Прогноз|Сравнительная аналитика/u.test(contract.family)) return ['Выгрузка на дату расчёта', 'Нужны период, время среза и версия входного набора.'];
  return ['Запрос или пакет из системы процесса', 'Передаются идентификатор, версия входа и поля, разрешённые для обработки.'];
}

function reviewPhase(stages, profile) {
  return stages.find(stage => stage.output === profile.review?.to)
    || stages.find(stage => stage.output === profile.queue?.to && humanActor.test(stage.actor))
    || stages.findLast(stage => humanActor.test(stage.actor));
}

function queuePhase(stages, profile, review) {
  return stages.find(stage => stage.output === profile.queue?.from)
    || stages.findLast(stage => controlStage.test(stage.output))
    || review
    || stages.at(-2);
}

function computePhase(stages, profile, workload) {
  const best = workload.kind === 'documents' && workload.ocrShare > 0 ? /ocr/i
    : workload.llmShare > 0 ? /draft|answer|summary/i : /model|scored|prediction|draft|ocr/i;
  return stages.find(stage => stage.output === profile.compute?.from)
    || stages.find(stage => best.test(stage.output)) || stages[1] || stages[0];
}

export function projectWorkflow(idea, contract, estimate) {
  const profile = workflowProfile(idea, contract);
  const discovery = projectDiscovery(idea, contract);
  const architecture = pilotArchitecture(contract);
  const runtime = runtimeSummary(idea, estimate);
  const { stages, technical } = contract;
  const artifacts = new Map(contract.artifacts.map(artifact => [artifact.id, artifact]));
  const produced = new Set(stages.map(stage => stage.output));
  const external = contract.artifacts.filter(artifact => !produced.has(artifact.id));
  const primaryInput = technical.inputContract;
  const primaryArtifact = artifacts.get(primaryInput);
  const buffer = profile.transport?.buffer;
  const bufferedInput = buffer && (external.find(item => buffer.inputs?.includes(item.id))?.id || primaryInput);
  const output = artifacts.get(contract.result);
  const review = reviewPhase(stages, profile);
  const queue = queuePhase(stages, profile, review);
  const compute = computePhase(stages, profile, idea.workload);
  const extraReview = profile.review?.from && !profile.review.to;
  const [transport, transportDetail] = defaultTransport(idea, contract);
  const reader = artifact => produced.has(artifact) && !profile.intermediateStores?.[artifact]
    ? `stage-${artifact}` : `storage-${artifact}`;
  const writer = artifact => produced.has(artifact) ? `stage-${artifact}` : `source-${artifact}`;
  const nodes = [];
  const edges = [];

  function edge(from, to, kind, label, artifact) {
    if (from && to && from !== to) edges.push({from, to, kind, label, ...(artifact ? {artifact} : {})});
  }

  for (const artifact of external) {
    const source = profile.sourceStores?.[artifact.id];
    const isPrimary = artifact.id === primaryInput;
    const input = isPrimary ? idea.inputs?.[0] : undefined;
    const usesBuffer = artifact.id === bufferedInput;
    nodes.push(artifactNode(writer(artifact.id), 'source', sourceTitle(artifact, input, source?.origin), artifact,
      [isPrimary && (profile.transport?.title || transport), fieldSummary(artifact)],
      details(['Входной артефакт', artifact.title], ['Поля', fieldDetails(artifact)], ['Источник', input?.detail],
        ['Тип передачи', isPrimary && transportNames[profile.transport?.mode]],
        ['Приём', isPrimary && (profile.transport?.detail || transportDetail)])));
    nodes.push(artifactNode(reader(artifact.id), 'storage', source?.title || proposedSourceStore(artifact, idea.workload), artifact,
      [flowLabel(artifact)], details(['Содержимое', source?.detail || artifact.title], ['Права и хранение', technical.dataPolicy.retention])));
    if (usesBuffer) {
      nodes.push(artifactNode('ingress', 'queue', buffer.title, artifact, [flowLabel(artifact)],
        details(['Ожидает обработки', buffer.detail], ['Идентификаторы входа', fieldDetails(artifact)])));
      edge(writer(artifact.id), 'ingress', 'data', 'Новое задание', artifact.id);
    }
    edge(usesBuffer ? 'ingress' : writer(artifact.id), reader(artifact.id), 'data', 'Версия входа', artifact.id);
  }

  for (const stage of stages) {
    const artifact = artifacts.get(stage.output);
    const phase = profile.stages?.[stage.output];
    const isReview = stage === review || (humanActor.test(stage.actor) && stage.inputs.some(id => produced.has(id)));
    const reviewProfile = stage === review && !extraReview ? profile.review : undefined;
    const candidate = stage === compute ? technical.modelPlan.candidate : undefined;
    nodes.push(artifactNode(writer(stage.output), isReview ? 'review' : 'process', phase?.title || reviewProfile?.title || stage.title, artifact,
      [reviewProfile?.title || stage.actor, fieldSummary(artifact)],
      details(['Ответственный', reviewProfile?.title || stage.actor], ['Роль в спецификации', reviewProfile?.title !== stage.actor && reviewProfile && stage.actor],
        ['Как обрабатывает', phase?.detail || stage.description], ['Подход', candidate],
        ['Вход', stage.inputs.map(id => flowLabel(artifacts.get(id))).join(' + ')], ['Поля результата', fieldDetails(artifact)],
        ['Проверка', stage.check], ['Ручной контроль', reviewProfile?.detail], ['Если проверка не пройдена', stage.exception])));
    const intermediate = profile.intermediateStores?.[stage.output];
    if (intermediate) {
      nodes.push(artifactNode(reader(stage.output), 'storage', intermediate.title, artifact, [fieldSummary(artifact)],
        details(['Содержимое', intermediate.detail], ['Поля', fieldDetails(artifact)])));
      edge(writer(stage.output), reader(stage.output), 'data', 'Запись версии', stage.output);
    }
    for (const id of new Set(stage.inputs)) {
      edge(reader(id), writer(stage.output), 'data', flowLabel(artifacts.get(id)), id);
    }
  }

  for (const source of profile.auxiliarySources || []) {
    const evaluation = source.to === 'metrics' || source.kind === 'telemetry';
    const target = evaluation && !produced.has(source.to) ? 'metrics' : produced.has(source.to) && writer(source.to);
    if (!target) continue;
    const id = `aux-${source.id}`;
    nodes.push({id, kind: 'source', title: source.title, lines: [], details: details(['Вход', source.detail])});
    edge(id, target, evaluation ? 'telemetry' : 'data', source.title);
  }

  const sourceNames = new Set(nodes.filter(node => node.kind === 'source').map(node => node.title.toLocaleLowerCase('ru')));
  for (const [index, input] of (idea.inputs || []).entries()) {
    if (!index || sourceNames.has(input.name.toLocaleLowerCase('ru')) || profile.auxiliarySources?.length) continue;
    const id = `input-${index}`;
    const evaluation = evaluationInput.test(input.name);
    const target = evaluation ? 'metrics' : ruleInput.test(input.name) ? writer(queue.output) : writer(stages[0].output);
    nodes.push({id, kind: 'source', title: input.name, lines: [], details: details(['Что запросить', input.detail])});
    edge(id, target, evaluation ? 'telemetry' : 'data', evaluation ? 'Независимая сверка' : input.name);
  }

  nodes.push(artifactNode('result', 'result', profile.resultStore?.title || output.title, output,
    [profile.resultStore && flowLabel(output), fieldSummary(output)],
    details(['Что сохраняем и передаём', profile.resultStore?.detail || contract.outcome], ['Поля', fieldDetails(output)],
      ['Условия передачи', technical.modelPlan.outputPolicy])));
  edge(reader(contract.result), 'result', 'data', 'Результат по схеме', contract.result);

  const reviewNode = review ? writer(review.output) : 'review';
  if (!review || extraReview) {
    const approver = discovery.assessment.approver;
    nodes.push({id: 'review', kind: 'review', title: profile.review?.title || approver,
      lines: [extraReview ? 'Выборочный контроль' : 'Проверка исключений'],
      details: details(['Ответственный', approver], ['Действие', profile.review?.detail || queue.exception])});
  }
  nodes.push({id: 'queue', kind: 'queue', title: profile.queue?.title || 'Очередь исключений',
    lines: [profile.queue?.outputLabel || review?.actor || discovery.assessment.approver],
    details: details(['Условие и действие', profile.queue?.detail || queue.exception],
      ['Резервный маршрут', discovery.assessment.fallback || architecture?.fallback],
      ['Возврат', 'Хранить идентификатор, версию и причину. Порядок повторной обработки согласовать на пилоте.'])});
  const queueEntry = profile.queue?.from && artifacts.has(profile.queue.from) ? writer(profile.queue.from) : writer(queue.output);
  const queueExit = profile.queue?.to && produced.has(profile.queue.to) ? writer(profile.queue.to) : reviewNode;
  edge(queueEntry, 'queue', 'exception', profile.queue?.inputLabel || 'Ошибка или исключение');
  edge('queue', queueExit, 'exception', profile.queue?.outputLabel || 'Ручной маршрут');
  for (const branch of profile.additionalQueues || []) {
    if (!artifacts.has(branch.from) || !artifacts.has(branch.to)) continue;
    const id = `queue-${branch.id}`;
    nodes.push({id, kind: 'queue', title: branch.title, lines: [branch.outputLabel],
      details: details(['Условие и действие', branch.detail])});
    edge(writer(branch.from), id, 'exception', branch.inputLabel);
    edge(id, writer(branch.to), 'exception', branch.outputLabel);
    edge(id, 'metrics', 'telemetry', 'Причины и повторы');
  }
  if (!review) edge(reviewNode, 'result', 'exception', 'Решение специалиста');
  if (extraReview && artifacts.has(profile.review.from)) {
    edge(profile.review.from === contract.result ? 'result' : reader(profile.review.from), 'review', 'telemetry', 'Проверка по итогам обработки');
    edge('review', 'metrics', 'telemetry', 'Оценка специалиста');
  }

  const measurements = discovery.assessment.criteria;
  const primary = discovery.assessment.primary || discovery.primary;
  nodes.push({id: 'metrics', kind: 'metrics', title: primary.name,
    lines: [primary.source],
    details: details(['Источник основной метрики', primary.source], ['Как измеряем', primary.measure],
      ...measurements.filter(metric => metric.name !== primary.name).map(metric => [metric.name, metric.source]),
      ['С чем сравнить', discovery.assessment.baseline],
      ['Работа сервиса', architecture?.measurement || technical.modelPlan.monitoring])});
  const evaluation = stages.findLast(stage => /confusion|holdout|eval/i.test(stage.output)) || review;
  if (profile.metricInputs?.length) {
    for (const entry of profile.metricInputs) {
      if (entry.output === 'queue' || entry.output === 'result' || entry.output === contract.result) {
        edge(entry.output === 'queue' ? 'queue' : 'result', 'metrics', 'telemetry', entry.label);
      } else if (artifacts.has(entry.output)) {
        edge(reader(entry.output), 'metrics', 'telemetry', entry.label);
      }
    }
  } else {
    if (evaluation) edge(reader(evaluation.output), 'metrics', 'telemetry', flowLabel(artifacts.get(evaluation.output)));
    edge('result', 'metrics', 'telemetry', 'Журнал результатов и задержек');
  }
  if (!profile.metricInputs?.some(entry => entry.output === 'queue')) edge('queue', 'metrics', 'telemetry', 'Причины исключений');

  nodes.push({id: 'compute', kind: 'compute', title: profile.compute?.title || runtime.environment,
    lines: [runtime.ownResources, runtime.throughput],
    details: details(['Среда', runtime.environment], ['Серверы и мощности', runtime.deployment], ['С резервом', runtime.production], ['Поток', runtime.flow],
      ['Хранение', runtime.storage], ['Специализированная нагрузка', runtime.capacity],
      ['Сервисы', profile.compute?.detail || architecture?.integration || technical.modelPlan.candidate])});
  edge('compute', writer(compute.output), 'infrastructure', 'Вычисления');
  edge('compute', reader(primaryArtifact.id), 'infrastructure', 'Приём и данные');

  const special = new Map([['result', 'result'], ['metrics', 'metrics'], ['queue', 'queue'], ['review', extraReview ? 'review' : reviewNode]]);
  const feedbackNode = key => special.get(key) || (artifacts.has(key) && reader(key));
  for (const {from, to, label} of profile.feedback || []) {
    edge(feedbackNode(from), feedbackNode(to), 'telemetry', label);
  }

  return {nodes, edges};
}
