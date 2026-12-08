import{capacity,num}from'./model.js';import{safe}from'./demo.js';import{searchCatalog}from'./search.js';
const mig='https://docs.nvidia.com/datacenter/tesla/mig-user-guide/latest/supported-gpus.html';
export const gpuCards=[
 {id:'rtx3090',name:'RTX 3090',vram:24,kind:'GeForce',source:'https://www.nvidia.com/en-us/geforce/graphics-cards/30-series/rtx-3090/',note:'24 GB GDDR6X. Проверить охлаждение, питание и фактическую свободную память.'},
 {id:'rtx4090',name:'RTX 4090',vram:24,kind:'GeForce',source:'https://www.nvidia.com/en-us/geforce/graphics-cards/40-series/rtx-4090/',note:'24 GB GDDR6X; NVLink отсутствует. Несколько карт требуют проверки топологии и runtime.'},
 {id:'rtx5090',name:'RTX 5090',vram:32,kind:'GeForce',source:'https://www.nvidia.com/en-us/geforce/graphics-cards/50-series/rtx-5090.html',note:'32 GB GDDR7; NVLink отсутствует. Проверить поддержку Blackwell выбранным runtime и драйвером.'},
 {id:'a10040',name:'A100 · 40 GB',vram:40,kind:'Data Center',source:mig,note:'Исполнения PCIe и SXM требуют подходящего сервера; уточните конкретную модификацию.'},
 {id:'a10080',name:'A100 · 80 GB',vram:80,kind:'Data Center',source:mig,note:'80 GB на карту. Для SXM нужен соответствующий серверный модуль.'},
 {id:'h10080',name:'H100 · 80 GB',vram:80,kind:'Data Center',source:mig,note:'PCIe / SXM: память одинакового класса, условия установки и производительность различаются.'},
 {id:'h10094',name:'H100 NVL · 94 GB',vram:94,kind:'Data Center',source:'https://www.nvidia.com/en-us/data-center/h100/',note:'94 GB на одну GPU NVL; это отдельный вариант, отличный от 80 GB.'},
 {id:'h200',name:'H200 · 141 GB',vram:141,kind:'Data Center',source:'https://www.nvidia.com/en-us/data-center/h200/',note:'141 GB HBM3e. Уточнить исполнение NVL / SXM и совместимость сервера.'}
];
export const referenceModels=[
 {id:'7b',name:'Qwen2.5 · класс 7B',params:7.7,layers:28,kvHeads:4,headDim:128,source:'https://huggingface.co/Qwen/Qwen2.5-7B-Instruct/raw/main/config.json'},
 {id:'14b',name:'Qwen2.5 · класс 14B',params:14.8,layers:48,kvHeads:8,headDim:128,source:'https://huggingface.co/Qwen/Qwen2.5-14B-Instruct/raw/main/config.json'},
 {id:'32b',name:'Qwen2.5 · класс 32B',params:32.8,layers:64,kvHeads:8,headDim:128,source:'https://huggingface.co/Qwen/Qwen2.5-32B-Instruct/raw/main/config.json'},
 {id:'72b',name:'Qwen2.5 · класс 72B',params:73,layers:80,kvHeads:8,headDim:128,source:'https://huggingface.co/Qwen/Qwen2.5-72B-Instruct/raw/main/config.json'}
];
const modes = [
  ['prototype', 'Прототип'],
  ['pilot', 'Пилот'],
  ['production', 'Промышленная эксплуатация']
];
const statusNames = {
  conditional: 'Подойдёт при определённых условиях',
  insufficient: 'Не хватает ресурсов для выбранного режима',
  unknown: 'Нужно уточнение'
};
const readyNames = {
  prototype: 'Можно начать с прототипа',
  pilot: 'Расчётный минимум покрыт',
  production: 'Есть ресурсы на случай отказа сервера'
};
const prototypeLimits = { documents: 50, messages: 100, audio: 60, transactions: 10000 };
const bound = (value, fallback, min, max) => value != null && String(value).trim() !== '' && Number.isFinite(Number(value))
  ? Math.max(min, Math.min(max, Number(value)))
  : fallback;
const integer = (value, fallback, min, max) => {
  const valid = bound(value, fallback, min, max);
  return valid === null ? null : Math.round(valid);
};
const workloadScale = h => h.scale ?? (h.mode === 'production' ? 1 : .1);
const processingHours = h => h.hours ?? (h.mode === 'production' ? 24 : 8);

export function normalizeHardware(raw = {}) {
  return {
    gpu: gpuCards.some(g => g.id === raw.gpu) ? raw.gpu : 'rtx3090',
    perHost: integer(raw.perHost, 1, 0, 8),
    hosts: integer(raw.hosts, 1, 1, 16),
    cpu: integer(raw.cpu, null, 1, 1024),
    ram: integer(raw.ram, null, 4, 8192),
    mode: modes.some(([id]) => id === raw.mode) ? raw.mode : 'prototype',
    model: raw.model === 'catalog' || referenceModels.some(m => m.id === raw.model) ? raw.model : '',
    bits: [4, 8, 16].includes(Number(raw.bits)) ? Number(raw.bits) : 4,
    tp: [1, 2, 4, 8].includes(Number(raw.tp)) ? Number(raw.tp) : 1,
    context: integer(raw.context, null, 256, 1048576),
    parallel: integer(raw.parallel, 1, 1, 128),
    reserve: bound(raw.reserve, .1, .05, .5),
    asrVram: bound(raw.asrVram, 8, 1, 80),
    scale: bound(raw.scale, null, .001, 100),
    hours: bound(raw.hours, null, 1, 24),
    peak: bound(raw.peak, null, 1, 30),
    utilization: bound(raw.utilization, .55, .1, .9),
    prefill: bound(raw.prefill, 0, 0, 1000000),
    decode: bound(raw.decode, 0, 0, 100000),
    asrSpeed: bound(raw.asrSpeed, 0, 0, 1000)
  };
}

export function initialHardware(saved) {
  return normalizeHardware({ cpu: 16, ram: 32, ...saved });
}

export function activeCatalogModel(model, h) {
  if (h.model !== 'catalog' || !h.perHost || !/^[a-z0-9][a-z0-9-]{0,99}$/.test(model?.key || '') ||
      model.gpu !== h.gpu || model.bits !== h.bits || model.context !== h.context || h.tp !== 1 || h.parallel !== 1 ||
      ![model.weights, model.kv, model.runtime, model.prompt, model.decode].every(value => Number.isFinite(value) && value > 0) ||
      typeof model.modelName !== 'string' || typeof model.conditions !== 'string') return null;
  return model;
}

export function workloadContext(workload, pages = workload.avgPages) {
  const pageFactor = workload.kind === 'documents' ? pages / (workload.avgPages || 1) : 1;
  return Math.ceil(workload.inputTokens * pageFactor) + workload.outputTokens;
}

export function modelMemory(raw = {}, prototype = false) {
  const h = normalizeHardware(raw);
  const card = gpuCards.find(g => g.id === h.gpu);
  const model = referenceModels.find(m => m.id === h.model) || referenceModels[0];
  const context = h.context ?? 8192;
  const parallel = prototype ? 1 : h.parallel;
  const weights = model.params * h.bits / 8 * 1.15;
  const kv = 2 * model.layers * model.kvHeads * model.headDim * 2 * context * parallel / 1e9;
  const perGpu = weights / h.tp + kv / Math.min(h.tp, model.kvHeads) + 2;
  const available = h.perHost ? card.vram * (1 - h.reserve) : 0;
  return { weights, kv, runtimePerGpu: 2, perGpu, available, fits: perGpu <= available,
    layout: h.tp <= h.perHost, context, card, model };
}

export function canPlace(hosts, perHost, llmInstances, asrInstances, tp) {
  return hosts >= 0 && llmInstances <= hosts * Math.floor(perHost / tp)
    && llmInstances * tp + asrInstances <= hosts * perHost;
}

function resourceBlockers(h, hosts, cpu, ram) {
  const blockers = [];
  if (h.cpu !== null && h.cpu * hosts < cpu) blockers.push(`Нужно от ${cpu} vCPU, доступно ${h.cpu * hosts}.`);
  if (h.ram !== null && h.ram * hosts < ram) blockers.push(`Нужно от ${ram} GB RAM, доступно ${h.ram * hosts} GB.`);
  return blockers;
}

export function hardwareFit(idea, raw = {}, { projectSettings, catalogModel } = {}) {
  const h = normalizeHardware(raw);
  const w = idea.workload;
  const llm = w.llmShare > 0;
  const asr = w.kind === 'audio';
  const cpuAsr = asr && !llm && !h.perHost;
  const asrGpu = asr && !cpuAsr;
  const ocr = w.ocrShare > 0;
  const usesGpu = llm || asrGpu;
  const selectedModel = llm ? activeCatalogModel(catalogModel, h) : null;
  const reference = llm && !selectedModel && (!h.model || h.model === 'catalog');
  const modelBits = reference ? 4 : h.bits;
  const modelCards = reference ? 1 : h.tp;
  const volumeTokens = workloadContext(w, projectSettings?.pages);
  const context = h.context ?? Math.max(2048, Math.min(32768, Math.ceil(volumeTokens / 512) * 512));
  const memorySettings = { ...h, context, bits: modelBits, tp: modelCards };
  const mem = selectedModel ? {
    model: { name: selectedModel.modelName }, weights: selectedModel.weights, kv: selectedModel.kv, runtimePerGpu: selectedModel.runtime,
    perGpu: selectedModel.weights + selectedModel.kv + selectedModel.runtime, available: gpuCards.find(g => g.id === h.gpu).vram * (1 - h.reserve),
    context, layout: true, unit: 'GiB'
  } : modelMemory(memorySettings);
  if (selectedModel) mem.fits = mem.perGpu <= mem.available;
  const protoMem = selectedModel ? mem : modelMemory(memorySettings, true);
  const monthly = projectSettings
    ? Math.max(0, Math.round(projectSettings.monthly ?? w.defaultMonthly))
    : Math.max(1, Math.round(w.defaultMonthly * workloadScale(h)));
  const prototypeMonthly = Math.min(monthly, prototypeLimits[w.kind] ?? 100);
  const hours = h.hours ?? projectSettings?.hours ?? processingHours(h);
  const peak = h.peak ?? projectSettings?.peak ?? w.peakFactor ?? 3;
  const base = capacity(idea, { ...projectSettings, monthly, environment: cpuAsr ? 'cpu' : 'onprem', hours, utilization: h.utilization, peak });
  const seconds = 22 * hours * 3600;
  const llmKnown = llm && !reference && h.prefill > 0 && h.decode > 0;
  const asrKnown = asrGpu && h.asrSpeed > 0;
  const publishedRate = Boolean(llmKnown && selectedModel && h.prefill === selectedModel.prompt && h.decode === selectedModel.decode);
  const measured = usesGpu && (!llm || llmKnown && !publishedRate) && (!asrGpu || asrKnown);
  const llmTime = llmKnown ? base.inputTokens / h.prefill + base.outputTokens / h.decode : 0;
  const asrTime = asrKnown ? monthly * 60 / h.asrSpeed : 0;
  const llmInstances = llm ? Math.max(1, Math.ceil(llmTime * peak / (seconds * h.utilization))) : 0;
  const asrInstances = asrGpu ? Math.max(1, Math.ceil(asrTime * peak / (seconds * h.utilization))) : 0;
  const minGpu = llmInstances * modelCards + asrInstances;
  const minCpu = base.min.cpu - base.min.gpu * 8 + minGpu * 8;
  const minRam = base.min.ram - base.min.gpu * 32 + minGpu * 32;
  const protoGpu = llm ? modelCards : asrGpu ? 1 : 0;
  const protoCpu = cpuAsr ? 16 : 4 + (ocr ? 2 : 0) + (w.kind === 'transactions' ? 4 : 0) + protoGpu * 2;
  const protoRam = cpuAsr ? 32 : 8 + (ocr || w.kind === 'transactions' ? 8 : 0) + protoGpu * 8;

  const memoryBlockers = memory => {
    if (usesGpu && !h.perHost) return ['Для выбранной схемы нужна GPU.'];
    const blockers = [];
    if (llm && !memory.layout) blockers.push(`Для модели нужно карт на одном сервере: ${modelCards}, указано: ${h.perHost}.`);
    if (llm && !reference && !memory.fits) blockers.push(`Выбранная модель требует ${num(memory.perGpu, 1)} ${memory.unit || 'GB'} на карту, доступно ${num(memory.available, 1)} ${memory.unit || 'GB'}.`);
    if (asrGpu && h.asrVram > memory.available) blockers.push(`Профиль распознавания речи требует ${num(h.asrVram, 1)} GB на карту, доступно ${num(memory.available, 1)} GB.`);
    return blockers;
  };

  const protoBlockers = [...memoryBlockers(protoMem), ...resourceBlockers(h, 1, protoCpu, protoRam)];
  const nodeBlockers = usesGpu ? resourceBlockers(h, 1, Math.max(modelCards * Number(llm), Number(asrGpu)) * 8,
    Math.max(modelCards * Number(llm), Number(asrGpu)) * 32) : cpuAsr ? resourceBlockers(h, 1, 16, 32) : [];
  const memoryLimits = memoryBlockers(mem);
  const flowBlockers = hosts => {
    const limits = [...resourceBlockers(h, hosts, minCpu, minRam)];
    if (!memoryLimits.length && !canPlace(hosts, h.perHost, llmInstances, asrInstances, modelCards)) {
      const available = h.perHost * hosts;
      limits.unshift(available < minGpu
        ? `Нужно от ${minGpu} GPU, доступно ${available}.`
        : `Не хватает групп по ${modelCards} GPU в одном сервере для размещения языковой модели.`);
    }
    return limits;
  };
  const blockers = [...memoryLimits, ...new Set([...nodeBlockers, ...flowBlockers(h.hosts)])];
  const productionBlockers = h.hosts < 2
    ? ['Для резерва на отказ нужно минимум два сервера.']
    : [...memoryLimits, ...new Set([...nodeBlockers, ...flowBlockers(h.hosts - 1)])];

  const prototype = { ok: !protoBlockers.length, gpu: protoGpu, cpu: protoCpu, ram: protoRam, blockers: protoBlockers };
  const pilot = { ok: !blockers.length, measured, gpu: minGpu, cpu: minCpu, ram: minRam, blockers };
  const production = { ok: !productionBlockers.length, measured, blockers: productionBlockers };
  const selected = { prototype, pilot, production }[h.mode];
  const screeningMemory = h.mode === 'prototype' ? protoMem : mem;
  const referenceMismatch = reference && !screeningMemory.fits;
  const needs = [];
  if (h.cpu === null || h.ram === null) {
    const missing = [h.cpu === null ? 'vCPU' : '', h.ram === null ? 'RAM' : ''].filter(Boolean).join(' и ');
    needs.push(`Уточните ${missing} на сервер.`);
  }
  if (llm && context < volumeTokens) needs.push('Уточните, как разбить данные на несколько запросов.');
  if (h.mode !== 'prototype' && usesGpu && !measured) {
    if (reference) needs.push('Выберите языковую модель и замерьте скорость на своей нагрузке.');
    else if (!publishedRate || asrGpu && !asrKnown) needs.push('Нужен замер скорости на своей нагрузке.');
  }
  if (publishedRate) needs.push('Опубликованный замер служит ориентиром. Проверьте скорость и задержку на своей нагрузке.');
  if (asrGpu && h.mode === 'prototype') needs.push('Проверьте память выбранной модели распознавания на своих записях.');
  if (cpuAsr) needs.push('Измерьте скорость и задержку распознавания на своём CPU и записях.');

  const contextual = idea.guide?.aiRole?.status === 'context';
  const sizingNote = idea.guide?.aiRole?.sizingNote;
  let status = 'ready';
  if (contextual || sizingNote) status = 'unknown';
  else if (!selected.ok) status = 'insufficient';
  else if (referenceMismatch) status = 'unknown';
  else if (!usesGpu && (h.cpu === null || h.ram === null)) status = 'unknown';
  else if (needs.length) status = 'conditional';

  const modelName = reference ? 'Пробный профиль 7B INT4' : screeningMemory.model.name;
  const memoryEvidence = `${num(screeningMemory.perGpu, 1)} из ${num(screeningMemory.available, 1)} ${screeningMemory.unit || 'GB'} на карту`;
  const prototypeCandidate = h.mode === 'prototype' && status === 'conditional' && usesGpu;
  const evidence = llm
    ? prototypeCandidate
      ? `Можно рассмотреть для прототипа: ${modelName} (${memoryEvidence}).`
      : `${modelName}: ${memoryEvidence}.`
    : cpuAsr
      ? 'Распознавание речи на CPU.'
      : asrGpu
      ? `${prototypeCandidate ? 'Можно рассмотреть для прототипа' : 'Распознавание речи'}: от ${num(h.asrVram, 1)} GB памяти GPU.`
      : 'GPU для описанного подхода не требуется.';
  const reason = sizingNote || (contextual
    ? 'Описан расчёт показателей на CPU. Для оценки ИИ-компонента нужна спецификация.'
    : status === 'insufficient'
      ? selected.blockers.slice(0, 2).join(' ')
      : [evidence, ...(referenceMismatch ? ['Уточните модель и длину контекста.'] : needs)].join(' '));

  let recommendedHosts = null;
  if ((!reference || mem.fits) && !memoryLimits.length && !nodeBlockers.length && h.cpu !== null && h.ram !== null) {
    for (let hosts = 2; hosts <= 128; hosts++) {
      if (!flowBlockers(hosts - 1).length) {
        recommendedHosts = hosts;
        break;
      }
    }
  }

  return { id: idea.id, idea, llm, asr, cpuAsr, usesGpu, monthly, prototypeMonthly, mem, protoMem, publishedRate,
    prototype, pilot, production, minGpu, minCpu, minRam, llmInstances, asrInstances,
    recommendedHosts, recommendedGpu: !usesGpu ? 0 : recommendedHosts === null ? null : recommendedHosts * h.perHost,
    blockers, measured, storage: base.logicalGb, status, reason, reference, peak, sizingNote };
}

const select = (key, label, values, h) => `<label class="hardware-field">${label}
  <select name="${key}" data-hardware="${key}">${values.map(([value, name]) =>
    `<option value="${safe(value)}"${String(h[key] ?? '') === String(value) ? ' selected' : ''}>${safe(name)}</option>`).join('')}</select>
  </label>`;
const field = (key, label, h, min, max, step = 1, placeholder = '', required = false) => `<label class="hardware-field">${label}
  <input type="number" name="${key}" data-hardware="${key}" min="${min}" max="${max}" step="${step}" value="${h[key] ?? ''}" placeholder="${placeholder}"${required ? ' required' : ''}>
  </label>`;
const percent = value => num(value * 100, 1) + '%';
const cardLabel = card => card.name.includes('GB') ? card.name : `${card.name} · ${card.vram} GB`;

function hardwareForm(h, result, project, catalogModel) {
  const scales = [['', 'По выбранному режиму'], [.01, '1%'], [.1, '10%'], [1, '100%'], [5, '500%']];
  if (h.scale !== null && !scales.some(([id]) => id === h.scale)) scales.push([h.scale, percent(h.scale)]);
  const models = [['', 'Модель ещё не выбрана'], ...referenceModels.map(m => [m.id, m.name])];
  if (catalogModel) models.push(['catalog', [catalogModel.modelName, catalogModel.quant].filter(Boolean).join(' · ')]);
  return `<form id="hardware-form" class="content-card hardware-input-card">
    <h2>Ваше оборудование</h2>
    <div class="hardware-inputs">
      ${select('gpu', 'Модель GPU', gpuCards.map(g => [g.id, cardLabel(g)]), h)}
      ${field('perHost', 'Карт на сервер (0 — без GPU)', h, 0, 8, 1, '', true)}
      ${field('hosts', 'Количество серверов', h, 1, 16, 1, '', true)}
      ${field('cpu', 'vCPU на сервер', h, 1, 1024, 1, 'Пока не знаю')}
      ${field('ram', 'RAM на сервер, GB', h, 4, 8192, 1, 'Пока не знаю')}
      ${select('mode', 'Что хотите запустить', modes, h)}
    </div>
    <div class="hardware-submit">
      <button class="button primary" type="submit" data-hardware-calculate>Рассчитать</button>
      ${result ? `<p id="hardware-dirty" role="status"${JSON.stringify(h) === JSON.stringify(result) ? ' hidden' : ''}>Вводные изменились. Нажмите «Рассчитать» для обновления подбора.</p>` : ''}
    </div>
    <details class="hardware-advanced">
      <summary>Уточнить модель и нагрузку <span>(необязательно)</span></summary>
      <p>Если LLM ещё не выбрана, для сравнения памяти используем профиль 7B INT4 на одной карте. ${project ? 'Для пилота и эксплуатации берём поток из параметров выбранного проекта.' : 'В пилоте берём 10% от примера потока проекта, в эксплуатации — весь поток.'} Для прототипа берём небольшую выборку и обрабатываем по одному запросу.</p>
      <div class="hardware-inputs">
        ${select('model', 'Языковая модель', models, h)}
        ${select('bits', 'Разрядность весов', [[4, 'INT4 · 4 бита'], [8, 'INT8 · 8 бит'], [16, 'BF16 / FP16 · 16 бит']], h)}
        ${select('tp', 'Карт на экземпляр LLM', [[1, '1 карта'], [2, '2 карты в одном сервере'], [4, '4 карты в одном сервере'], [8, '8 карт в одном сервере']], h)}
        ${field('context', 'Контекст запроса, токенов', h, 256, 1048576, 1, 'Из примера проекта')}
        ${field('parallel', 'Одновременных запросов', h, 1, 128)}
        ${field('asrVram', 'Память модели распознавания речи, GB', h, 1, 80, .1)}
        ${project ? `<input type="hidden" name="scale" value="${h.scale ?? ''}">` : select('scale', 'Доля потока из примера проекта', scales, h)}
        ${field('hours', 'Рабочих часов в день', h, 1, 24, 1, 'По выбранному режиму')}
        ${field('peak', 'Множитель пика', h, 1, 30, .1, 'Из примера проекта')}
      </div>
      <details class="hardware-rates">
        <summary>Ввести замеры скорости</summary>
        <p>Берите скорость выбранной модели и нагрузки. Для LLM указывайте токены в секунду на экземпляр на выбранном числе карт, включая замеры для входа и ответа. Пустое поле или ноль оставляют скорость открытой.</p>
        <div class="hardware-inputs">
          ${field('prefill', 'LLM: входных токенов/с', h, 0, 1000000, 'any')}
          ${field('decode', 'LLM: выходных токенов/с', h, 0, 100000, 'any')}
          ${field('asrSpeed', 'ASR: минут аудио на минуту обработки', h, 0, 1000, .1)}
          ${field('utilization', 'Доля полезной загрузки', h, .1, .9, .05)}
        </div>
      </details>
    </details>
  </form>`;
}

function projectRow(r, h) {
  const w = r.idea.workload;
  const sample = `${num(r.prototypeMonthly)} ${safe(w.unit)}`;
  const flow = `${num(r.monthly)} ${safe(w.unit)} в месяц`;
  const resources = stage => `${stage.gpu} GPU · ${stage.cpu} vCPU · ${stage.ram} GB RAM`;
  const memory = h.mode === 'prototype' ? r.protoMem : r.mem;
  const pipeline = r.idea.guide?.aiRole?.component || (r.llm && r.asr ? 'ASR и LLM' : r.llm ? 'LLM' : r.asr ? 'ASR' : 'Обработка на CPU');
  return `<article class="hardware-project" data-hardware-project="${safe(r.id)}">
    <h4><a href="/projects/${r.id}/" data-project="${r.id}">${safe(r.idea.title)}</a></h4>
    <p class="hardware-project-meta">${safe(pipeline)} · ${h.mode === 'prototype' ? `Пробная выборка до ${sample}` : flow}</p>
    <p>${safe(r.reason)}</p>
    <details>
      <summary>Минимум и запас</summary>
      <dl class="hardware-stage-resources">
        <div><dt>Прототип на одном сервере</dt><dd>${resources(r.prototype)}, до ${sample}.</dd></div>
        <div><dt>Поток ${flow}</dt><dd>${r.publishedRate ? 'Оценка по опубликованному замеру: ' : r.usesGpu && !r.measured ? 'Нижняя оценка: ' : ''}${resources(r.pilot)}.</dd></div>
        <div><dt>Запас на отказ сервера</dt><dd>${r.recommendedHosts === null
          ? 'Уточните конфигурацию или выберите другое размещение.'
          : r.usesGpu && !r.measured
            ? `Ориентир от ${r.recommendedHosts} серверов. Уточните запас на отказ после замера скорости.`
            : `Ориентир по количеству серверов: ${r.recommendedHosts}. После отказа одного сервера сохраняется расчётный минимум.`}</dd></div>
      </dl>
      ${r.llm ? `<p>${r.reference ? 'Память пробного профиля 7B INT4' : 'Память выбранной модели'}: ${num(memory.weights, 1)} ${memory.unit || 'GB'} на веса, ${num(memory.kv, 1)} ${memory.unit || 'GB'} на кеш контекста, ${memory.runtimePerGpu} ${memory.unit || 'GB'} на среду исполнения каждой карты. Контекст: ${num(memory.context)} токенов.</p>` : ''}
      <p>Хранилище для расчётного потока: от ${num(r.storage)} GB без резервных копий. ${safe(r.idea.guide?.blocker || 'Согласуйте доступ к данным и владельца процесса.')}</p>
      <a href="/projects/${r.id}/?tab=resources" data-project="${r.id}" data-open-tab="resources">Ресурсы и допущения проекта</a>
    </details>
  </article>`;
}

function hardwareResults(ideas, result, view) {
  const labels = { ready: readyNames[result.mode], ...statusNames };
  const card = gpuCards.find(g => g.id === result.gpu);
  const scopedIdeas = view.project ? [view.project] : searchCatalog(ideas, view.query || '').map(({ idea }) => idea);
  const rows = scopedIdeas.map(idea => hardwareFit(idea, result, { projectSettings: view.projectSettings, catalogModel: view.resultCatalogModel }));
  const readyFilter = result.mode === 'prototype' ? 'Можно начать' : 'Ресурсов достаточно';
  const options = [
    ['all', 'Все проекты'],
    ['ready', readyFilter],
    ['conditional', 'Подойдут при условиях'],
    ['insufficient', 'Не хватает ресурсов'],
    ['unknown', 'Нужно уточнение'],
    ['cpu', 'Без GPU']
  ];
  const matching = !view.project && options.some(([value]) => value === view.filter) ? view.filter : 'all';
  const filtered = rows.filter(r => matching === 'all' || (matching === 'cpu' ? !r.usesGpu && !r.sizingNote : r.status === matching));
  const groups = Object.entries(labels).map(([status, title]) => ({ status, title, rows: filtered.filter(r => r.status === status) }))
    .filter(group => group.rows.length);
  const limit = Math.ceil((view.limit || 24) / Math.max(1, groups.length));
  const modeName = modes.find(([mode]) => mode === result.mode)[1];
  return `<section class="hardware-result-section" id="hardware-results" tabindex="-1" aria-labelledby="hardware-result-title">
    <h2 id="hardware-result-title">Результаты подбора</h2>
    <p class="hardware-inventory">
      <b>${safe(modeName)}</b> · ${result.perHost ? `${result.perHost * result.hosts} × ${safe(card.name)}` : 'Без GPU'} · Серверы: ${result.hosts}.
      ${result.cpu === null ? 'vCPU не указаны.' : `vCPU на сервер: ${result.cpu}.`}
      ${result.ram === null ? 'RAM не указана.' : `RAM на сервер: ${result.ram} GB.`}
    </p>
    <p class="hardware-result-note">${result.mode === 'prototype'
      ? 'Проверяем небольшую выборку на одном сервере.'
      : view.project ? `Считаем поток из текущих параметров проекта. Расчёт: 22 дня по ${result.hours ?? view.projectSettings?.hours ?? processingHours(result)} ч.`
        : `Считаем ${percent(workloadScale(result))} от потока из примера каждого проекта. Расчёт: 22 дня по ${processingHours(result)} ч.`}
      ${result.perHost ? `<a href="${card.source}" target="_blank" rel="noopener noreferrer">Характеристики ${safe(card.name)}</a>` : ''}
    </p>
    ${view.project ? '' : `<div class="hardware-filters" role="group" aria-label="Группы результатов">
      ${options.map(([value, label]) => {
        const count = value === 'all' ? rows.length : rows.filter(r => value === 'cpu' ? !r.usesGpu && !r.sizingNote : r.status === value).length;
        return `<button id="hardware-filter-${value}" class="button secondary" type="button" data-hardware-filter="${value}" aria-pressed="${matching === value}"><span>${label}</span><strong>${count}</strong></button>`;
      }).join('')}
    </div>`}
    <div class="hardware-result-controls">
      ${view.project ? '' : `<label>Найти проект<input type="search" id="hardware-search" value="${safe(view.query || '')}" placeholder="Документы, речь, антифрод…"></label>`}
      <button class="button secondary" type="button" data-hardware-export>Скачать подбор</button>
    </div>
    <p class="small-copy" role="status">Найдено сценариев: ${filtered.length}.</p>
    ${groups.map(group => `<section class="hardware-group" data-hardware-status="${group.status}">
      <h3>${group.title} <span>${group.rows.length}</span></h3>
      <div class="hardware-results">${group.rows.slice(0, limit).map(row => projectRow(row, result)).join('')}</div>
    </section>`).join('') || '<p class="empty-state">Подходящих строк нет. Измените запрос или фильтр.</p>'}
    ${groups.some(group => group.rows.length > limit)
      ? '<button class="button secondary show-more" type="button" data-hardware-more>Показать ещё проекты</button>' : ''}
  </section>`;
}

function hardwareMethod(result) {
  const card = result?.perHost ? gpuCards.find(g => g.id === result.gpu) : null;
  return `<details class="content-card hardware-method">
    <summary>Формулы и допущения</summary>
    ${card ? `<p><b>${safe(card.name)}</b> · ${safe(card.note)}</p>` : ''}
    <p>Память карты взята из характеристик производителя. Единица GB равна 10⁹ байт. Оставляем 10% памяти свободными. В прототипе ASR и LLM могут использовать одну карту по очереди. Для пилота закладываем отдельные GPU для ASR и LLM.</p>
    <p>Память весов = число параметров × бит / 8 × 1,15. Кеш контекста = 2 × слои × KV-головы × размер головы × 2 байта × токены контекста × параллельные запросы. Число токенов берём из вводных либо из примера потока с пределом 32 768. При распределении веса делятся на GPU экземпляра, кеш — с учётом числа KV-голов. Ещё 2 GB оставляем на среду исполнения каждой карты.</p>
    <p>Для небольшого прототипа закладываем 4 vCPU и 8 GB RAM под данные и запуск. На каждую GPU добавляем 2 vCPU и 8 GB RAM. OCR и обработка рядов транзакций требуют дополнительной памяти и CPU. Для потока используем нормы из расчётов каталога и добавляем 8 vCPU и 32 GB RAM на каждую GPU.</p>
    <p>Для подбора считаем каждый проект отдельно. Скорость зависит от модели, данных и среды исполнения. Для совместного запуска сложите нагрузки и проверьте размещение. Резерв проверяем по доступности ресурсов после потери одного сервера. Перед промышленным запуском нужны замеры качества и задержек, проверка ограничений ИБ, восстановления и работы при отказе.</p>
    <ul>${referenceModels.map(m => `<li><a href="${m.source}" target="_blank" rel="noopener noreferrer">Конфигурация ${m.name}</a></li>`).join('')}
      <li><a href="https://huggingface.co/docs/transformers/main/cache_explanation" target="_blank" rel="noopener noreferrer">Как устроен кеш контекста</a></li>
      <li><a href="https://docs.vllm.ai/en/stable/serving/parallelism_scaling/" target="_blank" rel="noopener noreferrer">Распределение модели между GPU</a></li>
    </ul>
  </details>`;
}

export function hardwareView(ideas, raw = {}, view = {}) {
  const h = initialHardware(raw);
  const result = view.result ? normalizeHardware(view.result) : null;
  const project = view.project;
  const catalogModel = activeCatalogModel(view.catalogModel, h);
  const modelQuery = new URLSearchParams();
  const modelKey = view.linkedModel?.key || catalogModel?.key;
  if (modelKey) modelQuery.set('model', modelKey);
  if (project) modelQuery.set('project', project.id);
  const modelHref = '/models/' + (modelQuery.size ? '?' + modelQuery : '');
  const publishedRate = catalogModel && h.prefill === catalogModel.prompt && h.decode === catalogModel.decode;
  const sourceUrl = catalogModel?.sourceUrl;
  return `<div class="hardware-view">
    <h1>Подбор проектов по оборудованию</h1>
    <p class="idea-summary">Выберите оборудование и режим запуска. Подбор покажет, какие проекты подходят и чего не хватает.</p>
    ${project ? `<p class="artifact-note" data-hardware-scope>Считаем для проекта <a href="/projects/${safe(project.id)}/?tab=resources" data-project="${safe(project.id)}" data-open-tab="resources">${safe(project.title)}</a> · ${num(view.projectSettings?.monthly ?? project.workload.defaultMonthly)} ${safe(project.workload.unit)}/мес. <a href="/hardware/" data-page="hardware">К подбору по всему каталогу</a></p>` : ''}
    <div class="hardware-models-entry">
      <a class="button secondary" href="${safe(modelHref)}" data-page="models">Проверить модели на этом оборудовании</a>
      ${view.linkedModel ? `<p>Выбрана карточка <strong>${safe(view.linkedModel.name)}</strong>. Память и токены в секунду можно сверить в справочнике моделей.</p>` : ''}
    </div>
    ${publishedRate ? `<p class="artifact-note" data-model-benchmark-note>Скорости в расчёте перенесены из карточки <a href="${safe(modelHref)}" data-page="models">${safe(catalogModel.modelName)}</a>. ${safe(catalogModel.conditions)}${typeof sourceUrl === 'string' && sourceUrl.startsWith('https://') ? ` <a href="${safe(sourceUrl)}" target="_blank" rel="noopener noreferrer">Источник замера</a>` : ''}</p>` : ''}
    ${hardwareForm(h, result, project, catalogModel)}
    ${result ? hardwareResults(ideas, result, view) : ''}
    ${hardwareMethod(result)}
  </div>`;
}
