import { profileRows } from './project-example-profiles.mjs';
import { identityRows } from './project-example-identity.mjs';
import { exampleValue } from './project-example-values.mjs';
import { exampleRowCount, usableExampleValue } from './project-example-validation.mjs';

const flowIds = {
  trace_id: 'trace', case_id: 'case', draft_id: 'draft', control_id: 'check',
  approval_id: 'approval', snapshot_ref: 'snapshot', handoff_ref: 'handoff',
};
const clocks = {
  received_at: 0, prepared_at: 2, generated_at: 5, checked_at: 7, decision_at: 10, recorded_at: 12,
};
const fileGate = {
  source_state: ['Актуальный', 'Актуальный', 'Нужна сверка', 'Актуальный', 'Актуальный'],
  check: ['Совпадение источника', 'Формат и полнота', 'Подтверждение исходных данных', 'Обязательные поля', 'Связи между записями'],
  result: ['Пройдено', 'Пройдено', 'Нужна проверка', 'Пройдено', 'Пройдено'],
  decision: ['Принято', 'Принято', 'Передано на проверку', 'Принято', 'Принято'],
  handoff_status: ['Передано', 'Передано', 'Ожидает проверки', 'Передано', 'Передано'],
};
const operationalMeasure = /(?:duration|latency|elapsed|row_count|event_count|candidate_count|input_tokens|queue_size|page_count|^pages$|^steps_expected$)/u;
const variationByRow = [0, -0.07, 0.11, -0.13, 0.19];

function repeatedMeasurement(contract, seeds) {
  const source = contract.artifacts.find(artifact => artifact.id === contract.technical.inputContract);
  const records = seeds[source.id];
  if (!records || profileRows(contract.id, source.id) || identityRows(contract.id, source.id)) return null;
  const measurements = source.columns.filter(({ key, type }) => type.startsWith('number') && operationalMeasure.test(key));
  const column = measurements.find(({ key }) => {
    const first = records[0]?.[key];
    return Number.isFinite(first) && first > 0 && records.every(record => record[key] === first);
  });
  if (!column) return null;
  return { key: column.key, original: records[0][column.key] };
}

function variedMeasurement(original, index) {
  const offset = variationByRow[index];
  if (!offset) return original;
  const value = original * (1 + offset);
  return Number.isInteger(original) ? Math.max(1, Math.round(value)) : Number(value.toFixed(2));
}

function reference(key, index, contract) {
  const number = index + 1;
  if (Object.hasOwn(flowIds, key)) return `${flowIds[key]}_${number}`;
  if (key === 'input_ref') return `trace_${number}`;
  if (key === 'document_id') return `${contract.id === 'credit-document-extraction' ? 'doc_fin' : 'doc'}_${number}`;
  if (key === 'id') return `record_${number}`;
  const prefix = key.replace(/_id$/, '').split('_').slice(0, 3).join('_').slice(0, 25).replace(/_$/, '');
  return `${prefix}_${number}`;
}

function fallback(column, artifact, contract, index, variant) {
  const { key, type } = column;
  const allowed = type.split(' | ');
  if (allowed.includes('string')) {
    if (key === 'id' || key.endsWith('_id') || Object.hasOwn(flowIds, key) || key === 'input_ref') {
      return reference(key, index, contract);
    }
    if (Object.hasOwn(clocks, key)) {
      return new Date(Date.UTC(2026, 10, (variant % 24) + 1, 6, index * 9 + clocks[key])).toISOString();
    }
    if (key === 'exception_route') return index === 2 || !allowed.includes('null') ? 'Очередь проверки' : null;
    if (key === 'evidence_ref') return `draft_${index + 1}`;
    if (key === 'ingest_method') return ['API', 'Витрина DWH', 'Файловый шлюз'][variant % 3];
    if (Object.hasOwn(fileGate, key) && ['source-data', 'prepared', 'controls', 'approval', 'result'].includes(artifact.id)) {
      return fileGate[key][index];
    }
  }
  if ((key === 'passed' || key === 'approved') && allowed.includes('boolean')) return index !== 2;
  return exampleValue({ column, artifact, project: contract, index, variant });
}

function fixedLink(column, artifact, contract, index, selected) {
  if (!column.type.startsWith('string')) return undefined;
  const { key } = column;
  if (['trace_id', 'case_id', 'draft_id', 'control_id', 'approval_id', 'snapshot_ref'].includes(key)) {
    if (selected === null && column.type.endsWith('null')) return null;
    return reference(key, index, contract);
  }
  if (artifact.id === 'prepared' && key === 'input_ref' && contract.artifacts.some(a => a.id === 'source-data' && a.columns.some(c => c.key === 'trace_id'))) {
    return reference(key, index, contract);
  }
  if (artifact.id === 'controls' && key === 'evidence_ref' && contract.artifacts.some(a => a.id === 'draft' && a.columns.some(c => c.key === 'snapshot_ref'))) {
    return reference('snapshot_ref', index, contract);
  }
  return undefined;
}

export function projectExamples(contract, seeds = {}) {
  const variant = [...contract.id].reduce((sum, character) => (sum * 31 + character.charCodeAt(0)) >>> 0, 0);
  const measurement = repeatedMeasurement(contract, seeds);
  return Object.fromEntries(contract.artifacts.map(artifact => {
    const authored = profileRows(contract.id, artifact.id) ?? identityRows(contract.id, artifact.id);
    const records = seeds[artifact.id] ?? [];
    const rows = Array.from({ length: exampleRowCount }, (_, index) => {
      return Object.fromEntries(artifact.columns.map(column => {
        const key = column.key;
        const chosen = authored?.[index]?.[key];
        const seed = records[index]?.[key];
        const candidate = key === measurement?.key && seed === measurement.original
          ? variedMeasurement(measurement.original, index) : seed;
        const selected = chosen === undefined ? candidate : chosen;
        const link = fixedLink(column, artifact, contract, index, selected);
        const value = link !== undefined ? link : chosen !== undefined ? chosen
          : usableExampleValue(column, candidate) ? candidate : fallback(column, artifact, contract, index, variant);
        return [key, value];
      }));
    });
    return [artifact.id, rows];
  }));
}
