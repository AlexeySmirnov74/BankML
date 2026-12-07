import { T } from './demo-families.mjs';

const rowCount = 5;
const prefixes = {
  language: 'TXT', retrieval: 'KB', ocr: 'DOC', vision: 'IMG', speech: 'CALL', 'speech-language': 'VOICE',
  classification: 'CLS', ranking: 'RANK', forecast: 'FC', regression: 'EST', mlops: 'RUN', 'other-ml': 'OPS'
};
const intake = {
  documents: ['Файловый шлюз', 'Кабинет специалиста', 'Пакетная выгрузка'],
  messages: ['Форма процесса', 'Кабинет специалиста', 'Внутренняя очередь'],
  audio: ['Очередь записей', 'Архив аудио', 'Кабинет специалиста'],
  transactions: ['Витрина DWH', 'Реестр событий', 'Пакетная выгрузка']
};
const controlActions = {
  language: 'Подтвердить по исходному тексту содержание полей', retrieval: 'Сверить с разрешённым источником поля',
  ocr: 'Сопоставить со сканом или встроенным текстом поля', vision: 'Сопоставить с измерениями и признаками изображения поля',
  speech: 'Сверить с фразой и контекстом разговора поля', 'speech-language': 'Сопоставить с фразами обоих участников поля',
  classification: 'Сверить с исходной записью и правилом классификации поля', ranking: 'Сверить применимость критериев и порядок в полях',
  forecast: 'Сопоставить с исходным рядом, датой среза и единицами поля', regression: 'Сопоставить с указанными показателями и единицами поля',
  mlops: 'Сверить со снимком данных и реестром моделей поля', 'other-ml': 'Сверить с условиями процесса поля'
};
const captureTime = Date.parse('2026-12-04T06:10:00Z');
const states = [
  { channel: 0, packet: 'Актуальный', verification: 'Сверено с исходником', decision: 'Принято', allowed: true },
  { channel: 1, packet: 'Актуальный', verification: 'Сверено вторым сотрудником', decision: 'Принято после второй сверки', allowed: true },
  { channel: 2, packet: 'Актуальный', verification: 'Первичная проверка и повтор совпали', decision: 'Принято после повтора', allowed: true },
  { channel: 1, packet: 'Устаревший снимок', verification: 'Версия источника устарела', decision: 'Пересобрать входной пакет', allowed: false },
  { channel: 0, packet: 'Нет подтверждающего материала', verification: 'Основание недоступно для сверки', decision: 'Передать на ручной разбор', allowed: false }
];

const label = {
  trace_id: 'Номер дела', received_at: 'Время приёма (UTC)', ingest_method: 'Получено через',
  snapshot_ref: 'Снимок источника', source_state: 'Состояние пакета', input_ref: 'Номер входной записи',
  prepared_at: 'Подготовлено (UTC)', draft_id: 'Версия черновика', generated_at: 'Собрано (UTC)',
  recorded_text: 'Слова первого участника', staff_reply: 'Слова второго участника', payload_text: 'Текст входного материала',
  checked_at: 'Проверено (UTC)', check: 'Что проверяли', evidence_ref: 'Снимок для проверки',
  control_id: 'Номер проверки', result: 'Результат сверки', passed: 'Допуск к передаче', exception_route: 'Маршрут при отказе', approval_id: 'Номер решения',
  decision: 'Решение специалиста', decision_at: 'Время решения (UTC)', approved: 'Можно передавать',
  handoff_status: 'Статус передачи', handoff_ref: 'Номер записи передачи', recorded_at: 'Зафиксировано (UTC)'
};

const isObject = value => Boolean(value) && typeof value === 'object' && !Array.isArray(value);
const valueType = value => value === null ? 'null' : typeof value;

function checkPatch(patch, base, path) {
  if (!isObject(patch)) throw Error(path + ': expected a field patch');
  for (const [key, value] of Object.entries(patch)) {
    if (!Object.hasOwn(base, key)) throw Error(path + ': unknown field ' + key);
    if ((value !== null && valueType(value) !== valueType(base[key])) || (typeof value === 'number' && !Number.isFinite(value))) {
      throw Error(path + ': unexpected type for ' + key);
    }
  }
}

function listVariants(row, external) {
  const variants = external ?? row.example.variants ?? [];
  if (!Array.isArray(variants) || variants.length >= rowCount) throw Error(row.id + ': expected up to four variants');
  for (const [index, item] of variants.entries()) {
    const path = `${row.id}: variant ${index + 2}`;
    if (!isObject(item) || Object.keys(item).some(key => !['in', 'out', 'text', 'reply', 'hold_reason'].includes(key))) {
      throw Error(path + ': expected in/out/text/reply/hold_reason patches');
    }
    if (Object.hasOwn(item, 'in')) checkPatch(item.in, row.example.in, path + '.in');
    if (Object.hasOwn(item, 'out')) checkPatch(item.out, row.example.out, path + '.out');
    for (const part of ['text', 'reply', 'hold_reason']) {
      if (Object.hasOwn(item, part) && typeof item[part] !== 'string') throw Error(path + ': expected text for ' + part);
    }
  }
  return variants;
}

function stamp(minutes) {
  return new Date(captureTime + minutes * 60_000).toISOString().replace('.000Z', 'Z');
}

function caseCode(id) {
  let hash = 2166136261;
  for (const char of id) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  return (hash >>> 0).toString(36).toUpperCase().padStart(7, '0');
}

// Vary compact record IDs in the example, including copies of those IDs in the output or excerpt.
// Leave factual document titles, calendar dates and amounts alone unless an author provides a patch.
const refField = /(?:id|_ид|файл|заявк|операци|обращени|звон|разговор|диалог|карточк|дело|договор|кадр|сеанс|сесси|задач|поручени|инцидент|событи|кандидат|запрос|профил|транскрипт|объект|^код)/i;
const refValue = /^[A-Z][A-Z0-9._-]*[-_]\d{2,5}(?:[-_][a-z]+)?(?:\.[a-z][a-z\d]{1,6})?$/;

function referencesFor(example, variant, slot) {
  const references = new Map();
  if (slot === 0) return references;
  for (const [key, value] of Object.entries(example.in)) {
    if (typeof value !== 'string' || !refField.test(key) || !refValue.test(value)) continue;
    const update = variant.in?.[key];
    if (update === value) continue;
    if (typeof update === 'string') {
      if (refValue.test(update)) references.set(value, update);
    } else {
      references.set(value, value.replace(/([-_])(\d{2,5})(?=(?:[-_][a-z]+)?(?:\.[a-z][a-z\d]{1,6})?$)/, (_, separator, index) =>
        separator + String(Number(index) + slot).padStart(index.length, '0')));
    }
  }
  return references;
}

function withReferences(value, refs) {
  if (typeof value !== 'string') return value;
  // Use one pass so IDs differing by one digit cannot be rewritten a second time.
  const tokens = [...refs.keys()].sort((a, b) => b.length - a.length);
  if (!tokens.length) return value;
  const escaped = tokens.map(token => token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const alternatives = escaped.join('|');
  const pattern = new RegExp(`(?<![A-Z0-9_-])(?:${alternatives})(?![A-Z0-9_-])`, 'g');
  return value.replace(pattern, token => refs.get(token));
}

function projectRecord(source, patch, refs) {
  return Object.fromEntries(Object.entries(source).map(([field, value]) => [field,
    Object.hasOwn(patch, field) ? patch[field] : withReferences(value, refs)
  ]));
}

function checkForVariant(approach, output, patch) {
  const keys = Object.keys(patch || {});
  const fields = (keys.length ? keys : Object.keys(output)).slice(0, 4).map(key => `«${key.replaceAll('_', ' ')}»`);
  return `${controlActions[approach]} ${fields.join(', ')}.`;
}

function exampleRows(row, external) {
  const { example, id, kind } = row;
  const variants = listVariants(row, external);
  const code = caseCode(id);
  const spoken = example.approach.startsWith('speech') || kind === 'audio';
  const entryMethods = intake[spoken ? 'audio' : kind];
  return states.map((defaultState, index) => {
    const authored = index > 0 && variants[index - 1];
    const variant = authored || {};
    const refs = referencesFor(example, variant, index);
    const source = projectRecord(example.in, variant.in || {}, refs);
    const output = projectRecord(example.out, variant.out || {}, refs);
    const holdReason = index===0 ? example.hold_reason : variant.hold_reason;
    const needsClarification = holdReason || authored && [...Object.values(source), ...Object.values(output)].includes(null);
    const state = needsClarification ? states[4] : authored ? states[index % 3] : defaultState;
    const trace_id = `${prefixes[example.approach]}-261204-${code}-${String(index + 1).padStart(2, '0')}`;
    const offset = (index * 29) + (parseInt(code.slice(-2), 36) % 17);
    const snapshot_ref = `SRC-${code}-${state.packet === 'Устаревший снимок' ? '04' : '05'}`;
    return {
      state, source, output, trace_id, received_at: stamp(offset), ingest_method: entryMethods[state.channel],
      snapshot_ref, offset,
      check: authored ? checkForVariant(example.approach, output, variant.out) : withReferences(example.check, refs),
      failure: holdReason || withReferences(example.failure, refs),
      excerpt: variant.text ?? withReferences(example.text, refs), reply: variant.reply ?? withReferences(example.reply, refs)
    };
  });
}

function table(id, title, rows, note) {
  const artifact = T(id, title, rows, note);
  artifact.columns = artifact.columns.map(column => label[column.key] ? { ...column, label: label[column.key], description: label[column.key] } : column);
  return artifact;
}

export function bankCaseExamples(row, variants) {
  const records = exampleRows(row, variants);
  const isSpoken = row.example.approach.startsWith('speech') || row.kind === 'audio';
  const incoming = records.map(({ trace_id, source, received_at, ingest_method, snapshot_ref, state }) => ({
    trace_id, ...source, received_at, ingest_method, snapshot_ref, source_state: state.packet
  }));
  const artifacts = [table('source-data', row.input, incoming,
    'Пять учебных дел. Поле trace_id связывает вход, снимок, проверку, решение и запись передачи.')];
  if (records.some(record => record.excerpt || record.reply)) {
    const content = records.map(({ trace_id, excerpt, reply }) => isSpoken
      ? { trace_id, recorded_text: excerpt ?? null, staff_reply: reply ?? null }
      : { trace_id, payload_text: excerpt ?? null });
    artifacts.push(table('example-content', isSpoken ? 'Фрагменты разговоров' : 'Фрагменты входных материалов', content,
      isSpoken ? 'Фразы приведены отдельно по каждому разговору.' : 'Текст связан с исходной записью по номеру дела.'));
  }
  const prepared = records.map(({ trace_id, source, offset, snapshot_ref, state }) => ({
    trace_id, ...source, input_ref: trace_id, snapshot_ref, source_state: state.packet, prepared_at: stamp(offset + 2)
  }));
  const drafts = records.map(({ trace_id, offset, snapshot_ref, output }) => ({
    trace_id, draft_id: `OUT-${trace_id}-01`, ...output, snapshot_ref, generated_at: stamp(offset + 5)
  }));
  const controls = records.map(({ trace_id, offset, check, failure, state, snapshot_ref }, index) => ({
    trace_id, control_id: `CTL-${trace_id}`, draft_id: drafts[index].draft_id, check,
    evidence_ref: snapshot_ref, result: state.verification, passed: state.allowed,
    exception_route: state.allowed ? null : failure, checked_at: stamp(offset + 11)
  }));
  const approvals = records.map(({ trace_id, offset, state }, index) => ({
    trace_id, approval_id: `REV-${trace_id}`, control_id: controls[index].control_id,
    decision: state.decision, approved: state.allowed, decision_at: stamp(offset + 16)
  }));
  const results = records.map(({ trace_id, offset, output, state }, index) => ({
    trace_id, ...Object.fromEntries(Object.entries(output).map(([key, value]) => [key, state.allowed ? value : null])),
    approval_id: approvals[index].approval_id, handoff_status: state.allowed ? 'Передано' : state.decision,
    handoff_ref: state.allowed ? `PUB-${trace_id}` : null, recorded_at: stamp(offset + 17)
  }));
  artifacts.push(
    table('prepared', 'Подготовленные сведения', prepared, 'Пакет связан с исходной строкой и версией материала, доступной для проверки.'),
    table('draft', 'Черновой результат', drafts, 'Черновики нужно проверить перед передачей. В них могут остаться сведения из спорного пакета.'),
    table('controls', 'Результат контрольных проверок', controls, 'Проверка связывает версию черновика со снимком источника и фиксирует решение о допуске.'),
    table('approval', 'Журнал решения специалиста', approvals, 'Пустой или неподтверждённый пакет возвращается на уточнение, статус и причина сохраняются.'),
    table('result', row.output, results, 'У переданной строки есть номер записи передачи. Для остановленных дел сохраняется маршрут, поля неподтверждённого результата остаются пустыми.')
  );
  return { artifacts, accepted: results.filter(result => result.handoff_ref).length, total: records.length };
}
