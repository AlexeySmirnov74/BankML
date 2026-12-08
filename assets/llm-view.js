import { safe } from './demo.js';
import { gpuCards } from './hardware.js';
import { catalogBenchmarkProfile, llmFit, normalizeLlmOptions } from './llm-fit.js';
import { num } from './model.js';

const engineLabels = {auto:'Автоматически', llamacpp:'llama.cpp', vllm:'vLLM'};
const quantLabels = {
  auto:'Автоматически',
  'q4-k-m':'Q4_K_M',
  'q4-0':'Q4_0',
  'mxfp4-gguf':'MXFP4 · GGUF',
  'gptq-int4':'GPTQ INT4',
  'q8-0':'Q8_0',
  fp8:'FP8',
  fp16:'FP16 / BF16',
  native:'Исходный формат'
};
const layoutLabels = {auto:'Автоматически', single:'Одна GPU', layer:'По слоям', tp:'Тензорный параллелизм'};
const focusLabels = {general:'Общие задачи', reasoning:'Рассуждения', code:'Код', ru:'Русский язык', vision:'Изображения'};
const statusLabels = {
  fits:'Помещается в память',
  offload:'Часть модели в ОЗУ',
  unknown:'Нужны данные',
  insufficient:'Не хватает памяти',
  unsupported:'Режим не поддерживается'
};
const statusOrder = Object.keys(statusLabels);
const resultPageSize = 18;
const fold = value => String(value ?? '').toLocaleLowerCase('ru').replace(/ё/g, 'е');
const gib = value => Number.isFinite(value) ? `${num(value, 1)} GiB` : '—';
const tokensPerSecond = value => Number.isFinite(value) ? `${num(value, 1)} ток./с` : 'Нет замера';
function hardwareHref(project, model) {
  const params = new URLSearchParams();
  if (model) params.set('model', model);
  if (project?.id) params.set('project', project.id);
  return '/hardware/' + (params.size ? '?' + params : '');
}
const hardwareLink = (label, project, primary = false) => `<a class="button ${primary ? 'primary' : 'secondary'}" href="${safe(hardwareHref(project))}" data-page="hardware">${label}</a>`;

function sourceLink(url, label) {
  if (!url) return '';
  try {
    const source = new URL(url);
    if (source.protocol !== 'https:' && source.protocol !== 'http:') return '';
    return `<a href="${safe(source.href)}" target="_blank" rel="noopener noreferrer">${safe(label)}</a>`;
  } catch {
    return '';
  }
}

function displayOptions(choices, selected) {
  const entries = Array.isArray(choices) ? choices : Object.entries(choices);
  return entries.map(([key, text]) =>
    `<option value="${safe(key)}"${String(selected) === key ? ' selected' : ''}>${safe(text)}</option>`).join('');
}

function selectField(type, key, label, values, selected) {
  const id = `llm-${type}-${key}`;
  return `<label class="llm-field" for="${id}">${label}<select id="${id}" data-llm-${type}="${key}">
    ${displayOptions(values, selected)}
  </select></label>`;
}

function numberField(key, label, value, min, max) {
  const id = `llm-setting-${key}`;
  return `<label class="llm-field" for="${id}">${label}<input type="number" id="${id}" data-llm-setting="${key}"
    value="${safe(value)}" min="${min}" max="${max}" step="1" inputmode="numeric"></label>`;
}

function metric(label, value) {
  return `<div><dt>${label}</dt><dd>${safe(value)}</dd></div>`;
}

function inventoryView(inventory, card, example, project) {
  if (!inventory) return `<section class="llm-inventory" aria-label="Оборудование">
    <div><h2>Выберите оборудование</h2><p>Для оценки моделей нужны видеокарта и количество карт на сервер.</p></div>
    ${hardwareLink('Выбрать оборудование', project, true)}
  </section>`;
  const hasGpu = inventory.perHost > 0 && card;
  const memory = [
    hasGpu ? `${card.vram} ГБ на карту` : '',
    inventory.ram ? `${num(inventory.ram)} ГБ ОЗУ на сервер` : '',
    inventory.hosts > 1 ? `Серверов — ${num(inventory.hosts)}` : ''
  ].filter(Boolean).join(' · ');
  const cardName = card?.name.split(' · ')[0];
  return `<section class="llm-inventory" aria-label="Оборудование">
    <div><h2>${example ? 'Пример конфигурации' : 'Конфигурация из «Мои ресурсы»'}</h2>
      <strong class="llm-machine">${hasGpu ? `${num(inventory.perHost)} × ${safe(cardName)} на сервер` : inventory.perHost > 0 ? 'Видеокарта пока не определена' : 'Сервер без видеокарт'}</strong>
      ${memory ? `<p>${safe(memory)}</p>` : ''}
    </div>
    ${hardwareLink('Изменить оборудование', project)}
  </section>`;
}

function projectView(project) {
  if (!project?.id) return '';
  const id = encodeURIComponent(project.id);
  return `<p class="llm-project-context"><strong>Подбор для этого проекта.</strong>
    <a href="/projects/${id}/?tab=resources" data-project="${id}" data-open-tab="resources">${safe(project.title)}</a>
    ${Number.isFinite(project.monthly) ? ` · ${num(project.monthly)} ${safe(project.workload.unit)}/мес.` : ''}
    ${Number.isFinite(project.contextTokens) && project.contextTokens > 0 ? ` · Ориентир по контексту ${num(project.contextTokens)} токенов` : ''}
  </p>`;
}

function settingsView(options, inventory) {
  const hasGpu = inventory.perHost > 0;
  const maximum = Math.min(8, Math.max(Number(inventory.perHost) || 0, options.devices));
  const cards = [['0', 'Автоматически'], ...Array.from({length:maximum}, (_, index) => [String(index + 1), num(index + 1)])];
  return `<details class="llm-options">
    <summary>Параметры запуска
      <span class="llm-options-hint">Контекст ${num(options.context)} · Параллельность ${num(options.parallel)}</span>
    </summary>
    <div class="llm-options-body">
      <div class="llm-options-grid">
        ${selectField('setting', 'engine', 'Среда запуска', engineLabels, options.engine)}
        ${selectField('setting', 'quant', 'Квантование', quantLabels, options.quant)}
        ${numberField('context', 'Контекст запроса, токены', options.context, 256, 1048576)}
        ${numberField('parallel', 'Одновременные запросы', options.parallel, 1, 128)}
        ${hasGpu ? selectField('setting', 'layout', 'Размещение модели', layoutLabels, options.layout) : ''}
        ${hasGpu ? selectField('setting', 'devices', 'GPU на один экземпляр', cards, options.devices) : ''}
      </div>
      ${hasGpu ? `<label class="llm-offload"><input id="llm-setting-offload" type="checkbox" data-llm-setting="offload"${options.offload ? ' checked' : ''}> Учитывать частичную загрузку в ОЗУ</label>` : ''}
      <p class="llm-help">${hasGpu ? 'При распределении модели учитываются карты одного сервера. Для частичной загрузки в ОЗУ нужны llama.cpp и указанный объём памяти.' : 'Для запуска на CPU учитывается ОЗУ сервера. Скорость зависит от процессора и пропускной способности памяти.'}</p>
    </div>
  </details>`;
}

function filterView(models, filter) {
  const focus = [...new Set(models.flatMap(model => model.focus || []))];
  const purpose = {all:'Все задачи', ...Object.fromEntries(focus.map(key => [key, focusLabels[key] || key]))};
  return `<div class="llm-filters" role="group" aria-label="Фильтры справочника моделей">
    <label class="llm-field" for="llm-search">Поиск модели<input type="search" id="llm-search" value="${safe(filter.query || '')}" placeholder="Например, Qwen"></label>
    ${selectField('filter', 'focus', 'Назначение', purpose, filter.focus || 'all')}
    ${selectField('filter', 'status', 'Совместимость', {all:'Все варианты', ...statusLabels}, filter.status || 'all')}
    <label class="llm-field" for="llm-filter-minSpeed">Генерация от, ток./с<input type="number" id="llm-filter-minSpeed" data-llm-filter="minSpeed" min="0" max="100000" step="1" value="${safe(filter.minSpeed || '')}" placeholder="Любая скорость"></label>
  </div>`;
}

function benchmarkView(benchmarks, gpu, models) {
  const rows = benchmarks.filter(benchmark => benchmark.gpuId === gpu);
  if (!rows.length) return '';
  const modelNames = new Map(models.map(model => [model.key, model.name]));
  return `<details class="llm-benchmarks" data-llm-benchmark-list>
    <summary>Опубликованные замеры для этой серии GPU <span class="llm-options-hint">${num(rows.length)}</span></summary>
    <div class="llm-benchmark-body">
      <p class="llm-help">Скорость получена на указанных стендах. Сверяйте версию карты, модель, движок и параметры запроса.</p>
      <ul class="llm-benchmark-items">${rows.map(benchmark => {
        const name = benchmark.modelName || modelNames.get(benchmark.modelKey) || benchmark.modelKey;
        const context = [
          `${num(benchmark.devices || 1)} × ${benchmark.board || 'GPU'}`,
          benchmark.variantLabel,
          engineLabels[benchmark.engine] || benchmark.engine
        ].filter(Boolean).map(safe).join(' · ');
        return `<li><strong>${safe(name)}</strong><p>${context}</p>
          <dl class="llm-benchmark-rates">
            ${metric('Обработка входа · prompt', tokensPerSecond(benchmark.prompt))}
            ${metric('Генерация ответа · decode', tokensPerSecond(benchmark.decode))}
          </dl>
          ${benchmark.conditions ? `<p>${safe(benchmark.conditions)}</p>` : ''}
          ${sourceLink(benchmark.sourceUrl, 'Источник замера')}
        </li>`;
      }).join('')}</ul>
    </div>
  </details>`;
}

function memoryView(memory, notes, model) {
  const key=model.key;
  const entries = [
    ['Веса экземпляра', memory.weightsGiB !== memory.weightsPerGpuGiB ? memory.weightsGiB : null],
    ['Кеш контекста экземпляра', memory.kvGiB !== memory.kvPerGpuGiB ? memory.kvGiB : null],
    ['Веса на карте', memory.weightsPerGpuGiB || null],
    ['Кеш контекста на карте', memory.kvPerGpuGiB || null],
    ['Резерв среды на карте', memory.runtimeGiB || null],
    ['Нужно ОЗУ сервера', memory.ramRequiredGiB],
    ['Доступно ОЗУ сервера', Number.isFinite(memory.ramRequiredGiB) ? memory.ramAvailableGiB : null]
  ].filter(([, value]) => Number.isFinite(value));
  return `<details class="llm-memory llm-memory-${safe(encodeURIComponent(key))}">
    <summary>Память и условия запуска</summary>
    ${entries.length ? `<dl class="llm-breakdown">${entries.map(([label, value]) => metric(label, gib(value))).join('')}</dl>` : ''}
    ${notes.length ? `<ul>${notes.map(note => `<li>${safe(note)}</li>`).join('')}</ul>` : ''}
    <div class="llm-links">${sourceLink(model.configUrl, 'Конфигурация модели')}${sourceLink(model.licenseUrl, 'Условия лицензии')}</div>
  </details>`;
}

function resultCard(result, project) {
  const { model, variant, engine, layout, devices, status, reason, memory, performance } = result;
  const focus = (model.focus || []).map(key => focusLabels[key] || key);
  const activeSize = Number.isFinite(model.activeParamsB) ? `, ${num(model.activeParamsB,2)} млрд активных` : '';
  const size = Number.isFinite(model.paramsB) ? `${num(model.paramsB,2)} млрд параметров${activeSize}` : '';
  const maxContext = Number.isFinite(model.contextTokens) ? `До ${num(model.contextTokens)} токенов` : '';
  const details = [size, maxContext, model.license, ...focus].filter(Boolean).map(safe).join(' · ');
  const cpu = layout === 'cpu' || !memory.card;
  const deviceLabel = devices > 1 ? `${num(devices)} GPU · ${layoutLabels[layout] || ''}` : cpu ? 'CPU' : '';
  const config = [engineLabels[engine], variant?.label, deviceLabel].filter(Boolean).map(safe).join(' · ');
  const measured = performance.status === 'measured';
  const estimated = performance.status === 'estimated';
  const modelSource = sourceLink(model.url, 'Карточка модели');
  const quantSource = variant?.sourceUrl && variant.sourceUrl !== model.url ? sourceLink(variant.sourceUrl, 'Источник весов') : '';
  const speedSource = measured || estimated ? sourceLink(performance.sourceUrl, estimated ? 'Опорный замер' : 'Источник замера') : '';
  const needed = cpu ? memory.ramRequiredGiB : memory.requiredGiB;
  const available = cpu ? memory.ramAvailableGiB : memory.availableGiB;
  const memoryLabel = Number.isFinite(needed) && Number.isFinite(available) ? `${gib(needed)} из ${gib(available)}` : gib(needed);
  const missingSpeed = performance.status === 'unavailable';
  const canTransfer = Boolean(catalogBenchmarkProfile(result, memory.card?.id));
  const decodeSpeed = estimated && Number.isFinite(performance.decodeMin) && Number.isFinite(performance.decodeMax)
    ? `${num(performance.decodeMin,1)}–${num(performance.decodeMax,1)} ток./с`
    : tokensPerSecond(performance.decode);
  return `<article class="llm-model" data-llm-model="${safe(model.key)}" data-llm-status="${safe(status)}">
    <header class="llm-model-header">
      <div><h3>${safe(model.name)}</h3>
      ${details ? `<p class="llm-model-meta">${details}</p>` : ''}
      ${config ? `<p class="llm-model-config">${config}</p>` : ''}</div>
      <span class="llm-state">${statusLabels[status] || statusLabels.unknown}</span>
    </header>
    <p class="llm-reason">${safe(reason)}</p>
    <dl class="llm-measures">
      ${metric(cpu ? 'ОЗУ сервера' : 'VRAM на карту', memoryLabel)}
      ${metric('Обработка входа · prompt', missingSpeed ? '—' : tokensPerSecond(performance.prompt))}
      ${metric(estimated ? 'Оценка генерации · decode' : 'Генерация ответа · decode', missingSpeed ? '—' : decodeSpeed)}
    </dl>
    <div class="llm-source-notes">
      <p>${safe(performance.label || 'Нет сопоставимого замера')}${(measured || estimated) && performance.conditions ? `. ${safe(performance.conditions)}` : ''}</p>
      <div class="llm-links">${modelSource}${quantSource}${speedSource}
        <a href="${safe(hardwareHref(project, model.key))}" data-page="hardware">К подбору проектов</a>
      </div>
      ${canTransfer ? `<button class="button secondary llm-transfer" type="button" data-llm-benchmark="${safe(model.key)}">Перенести замер в подбор проектов</button>` : ''}
    </div>
    ${memoryView(memory, result.notes || [], model)}
  </article>`;
}

function matchesModel(model, filters, selected, terms) {
  if (selected && model.key !== selected) return false;
  if (filters.focus && filters.focus !== 'all' && !model.focus?.includes(filters.focus)) return false;
  const text = fold([model.name, model.key, model.architecture, ...(model.focus || []).map(key => focusLabels[key] || key)].join(' '));
  return terms.every(term => text.includes(term));
}

function empty(title, detail, action = '') {
  return `<div class="llm-empty"><h2>${title}</h2><p>${detail}</p>${action}</div>`;
}

export function llmView(inventory, {
  models = [], benchmarks = [], settings = {}, filters = {}, loading = false, error = '', example = false, project, selected = '', asOf = ''
} = {}) {
  const card = inventory && gpuCards.find(candidate => candidate.id === inventory.gpu);
  const page = `<div class="llm-view"><h1>Модели под ваши ресурсы</h1>
    <p class="llm-intro">Сравните требования моделей к памяти и доступные замеры скорости на конфигурации из «Мои ресурсы».</p>
    ${projectView(project)}${inventoryView(inventory, card, example, project)}`;
  if (!inventory) return page + '</div>';
  if (inventory.perHost > 0 && !card) {
    return page + empty('Нужна модель видеокарты', 'Выберите видеокарту в настройках оборудования.') + '</div>';
  }
  const options = normalizeLlmOptions(settings, inventory);
  const form = settingsView(options, inventory);
  if (loading) return page + form + `<div class="llm-empty" role="status">Загружаем справочник моделей…</div></div>`;
  if (error) return page + form + empty('Справочник недоступен', safe(error), '<button type="button" class="button secondary" data-llm-retry>Повторить загрузку</button>') + '</div>';
  if (!models.length) return page + form + empty('В справочнике пока нет моделей', 'Проверьте загрузку каталога.') + '</div>';
  const terms = fold(filters.query).trim().split(/\s+/).filter(Boolean);
  const matching = models.filter(model => matchesModel(model, filters, selected, terms));
  const results = matching.map(model => llmFit(model, inventory, options, benchmarks))
    .filter(row => !filters.status || filters.status === 'all' || row.status === filters.status)
    .filter(row => !filters.minSpeed || (row.performance.decode ?? row.performance.decodeMin ?? 0) >= filters.minSpeed)
    .sort((a, b) => statusOrder.indexOf(a.status) - statusOrder.indexOf(b.status));
  const visible = results.slice(0, filters.limit || resultPageSize);
  const more = Math.min(results.length - visible.length, resultPageSize);
  const clear = '<button type="button" class="button secondary" data-llm-reset>Показать все модели</button>';
  const selectedNotice = selected ? `<p class="llm-selected-model">Подбор одной модели. <button type="button" class="text-button" data-llm-reset>Показать весь справочник</button></p>` : '';
  return `${page}${form}${card && inventory.perHost > 0 ? benchmarkView(benchmarks, inventory.gpu, models) : ''}<section class="llm-results" aria-labelledby="llm-results-title">
    <div class="llm-results-heading"><h2 id="llm-results-title">Результаты подбора</h2>
      <p class="llm-result-count" aria-live="polite">${num(results.length)} из ${num(models.length)}${more ? ` · показано ${num(visible.length)}` : ''}</p>
    </div>
    ${selectedNotice}
    ${filterView(models, filters)}
    ${results.length
      ? `<p class="llm-results-note">Совместимость оценена по памяти при заданном контексте. Для мультимодальных моделей расчёт относится к текстовому вводу.</p>
      <div class="llm-model-list">${visible.map(row => resultCard(row, project)).join('')}</div>
      ${more ? `<button id="llm-more" class="button secondary llm-more" type="button" data-llm-more>Показать ещё ${num(more)}</button>` : ''}`
      : empty('Совпадений нет', 'Измените поиск, совместимость или порог скорости.', clear)}
  </section>
  <details class="llm-benchmarks">
    <summary>Как устроена оценка моделей</summary>
    <div class="llm-benchmark-body">
      <p>Память на карту складывается из её части весов, KV-кеша и рабочего резерва. Контекст и одновременные запросы увеличивают кеш. Размещение по картам зависит от движка, формата весов и архитектуры внимания.</p>
      <p><b>Обработка входа</b> показывает, сколько токенов запроса стенд читает в секунду. <b>Генерация</b> показывает скорость вывода токенов ответа. Замер относится к указанному файлу весов, устройству и истории запроса. Для части плотных моделей доступен расчётный диапазон генерации по опорному замеру.</p>
      <p>Фильтр по скорости учитывает измеренную генерацию или нижнюю границу расчётного диапазона. Для оценки банковского сценария отдельно проверьте качество на своих данных и нагрузку при нужной параллельности.</p>
      ${asOf?`<p class="llm-help">Срез каталога · ${safe(asOf.split('-').reverse().join('.'))}</p>`:''}
    </div>
  </details></div>`;
}
