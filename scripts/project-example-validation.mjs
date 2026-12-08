import Ajv2020 from 'ajv/dist/2020.js';
import {pilotDataPackage, validatePilotLinks} from '../assets/pilot-data.js';

export const exampleRowCount = 5;

const idKey = /(?:^|_)id$/u;
const shortId = /^[a-z0-9][a-z0-9_.\/-]{0,31}$/iu;
const legacyRecord = /(?<![\p{L}\d])(?:(?:case|doc)-(?:[a-z0-9]+-)+\d+|(?:q|self|id|audio|pay)-26-\d{1,5}|atb-app-\d{3}|dos-641|login-8421[78]|img-\d{6}-[a-z0-9]+-\d{2})(?![\p{L}\d])/iu;
const exampleMarker = /(?<![\p{L}\d])(?:demo|демо)(?![\p{L}\d])/iu;
const calendarDateKey = /(?:^|_)date$/u;
const timestampKey = /(?:_at|(?:^|_)timestamp)$/u;
const calendarDate = /^\d{4}-\d{2}-\d{2}$/u;
const clockTime = /^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d+)?)?$/u;
const timestamp = /^(\d{4}-\d{2}-\d{2})T(?:[01]\d|2[0-3]):[0-5]\d(:[0-5]\d(?:\.\d+)?)?(?:Z|[+-](?:0\d|1[0-4]):[0-5]\d)$/u;
const lineageKeys = ['trace_id', 'case_id', 'request_id'];
const referenceKeys = [...lineageKeys, 'draft_id', 'control_id', 'approval_id', 'input_ref', 'snapshot_ref', 'evidence_ref'];
const upstreamAliases = {
  prepared: { input_ref: { 'source-data': 'trace_id' } },
  controls: { evidence_ref: { draft: 'snapshot_ref' } },
};

function isRecord(value) {
  if (!value || typeof value !== 'object') return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

const types = {
  string: value => typeof value === 'string',
  number: Number.isFinite,
  integer: Number.isSafeInteger,
  boolean: value => typeof value === 'boolean',
  object: isRecord,
  array: Array.isArray,
  null: value => value === null,
};

function fail(location, reason) {
  throw new Error(`Invalid project example at ${location}: ${reason}`);
}

function checkKeys(record, keys, location) {
  if (!isRecord(record)) fail(location, 'expected an object');
  for (const key of keys) {
    if (!Object.hasOwn(record, key)) fail(location, `missing ${key}`);
  }
  for (const key of Object.keys(record)) {
    if (!keys.has(key)) fail(location, `unexpected ${key}`);
  }
}

function isDate(value) {
  if (!calendarDate.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function checkText(value, key, location) {
  if (!value.trim()) fail(location, 'expected non-empty text');
  if (legacyRecord.test(value)) fail(location, 'legacy record identifier');
  if (exampleMarker.test(value)) fail(location, 'example placeholder');
  if (idKey.test(key) && !shortId.test(value)) fail(location, 'expected a short identifier');
  if (calendarDateKey.test(key) && !isDate(value)) fail(location, 'expected a valid ISO calendar date');
  if (timestampKey.test(key)) {
    const datePart = value.match(timestamp)?.[1];
    if (!isDate(value) && !clockTime.test(value) && !(datePart && isDate(datePart))) {
      fail(location, 'expected a valid ISO timestamp, date or timecode');
    }
  }
}

function checkValue(value, key, location) {
  if (typeof value === 'string') {
    checkText(value, key, location);
  } else if (Array.isArray(value) || isRecord(value)) {
    for (const [nestedKey, child] of Object.entries(value)) {
      checkValue(child, nestedKey, `${location}.${nestedKey}`);
    }
  } else if (value !== null && typeof value !== 'boolean' && !Number.isFinite(value)) {
    fail(location, 'expected a JSON value');
  }
}

export function usableExampleValue(column, value) {
  if (!column.type.split('|').some(part => types[part.trim()]?.(value))) return false;
  try {
    checkValue(value, column.key, column.key);
    return true;
  } catch {
    return false;
  }
}

function checkLinks(contract, examples, columnsByArtifact) {
  for (const stage of contract.stages) {
    const output = columnsByArtifact.get(stage.output);
    const links = new Map();
    for (const key of referenceKeys) {
      if (!output.has(key)) continue;
      const sourceRows = [];
      for (const id of stage.inputs) {
        const columns = columnsByArtifact.get(id);
        const upstreamKey = upstreamAliases[stage.output]?.[key]?.[id] ?? key;
        if (!columns.has(upstreamKey)) continue;
        for (const row of examples[id]) {
          if (row[upstreamKey] != null) sourceRows.push([row, row[upstreamKey]]);
        }
      }
      if (sourceRows.length) links.set(key, sourceRows);
    }
    for (const [index, row] of examples[stage.output].entries()) {
      for (const [key, sourceRows] of links) {
        if (row[key] == null) continue;
        const matches = sourceRows.some(([source, reference]) => reference === row[key]
          && lineageKeys.every(anchor => source[anchor] == null || row[anchor] == null || source[anchor] === row[anchor]));
        if (!matches) fail(`${contract.id}.${stage.output}[${index + 1}].${key}`, 'does not refer to an input record for this stage');
      }
    }
  }
}

const schemaValidator = new Ajv2020();
schemaValidator.addFormat('date', isDate);
schemaValidator.addFormat('date-time', value => {
  const [, datePart, seconds] = value.match(timestamp) ?? [];
  return Boolean(seconds && isDate(datePart));
});

function checkPilotPackage(contract, examples) {
  const pack = pilotDataPackage(contract, examples);
  if (!pack) return;
  for (const [id, {schema, rows}] of Object.entries(pack.artifacts)) {
    const validate = schemaValidator.compile(schema);
    for (const [index, row] of rows.entries()) {
      if (!validate(row)) fail(`${contract.id}.${id}[${index + 1}]`, schemaValidator.errorsText(validate.errors));
    }
    const {artifact, row, missingField} = pack.rejectedExample;
    if (artifact === id && (validate(row) || !validate.errors.some(error =>
      error.keyword === 'required' && error.params.missingProperty === missingField))) {
      fail(`${contract.id}.${id}`, 'the negative example must fail the required field check');
    }
  }
  validatePilotLinks(pack);
}

export function validateProjectExamples(contract, examples) {
  const artifacts = new Set(contract.artifacts.map(artifact => artifact.id));
  checkKeys(examples, artifacts, contract.id);
  const columnsByArtifact = new Map();
  for (const artifact of contract.artifacts) {
    const location = `${contract.id}.${artifact.id}`;
    const rows = examples[artifact.id];
    if (!Array.isArray(rows) || rows.length !== exampleRowCount) {
      fail(location, `expected exactly ${exampleRowCount} rows`);
    }
    const keys = new Set(artifact.columns.map(column => column.key));
    columnsByArtifact.set(artifact.id, keys);
    const columns = artifact.columns.map(({ key, type }) => [key, type, type.split('|').map(part => types[part.trim()])]);
    const seen = new Set();
    for (const [index, row] of rows.entries()) {
      const rowLocation = `${location}[${index + 1}]`;
      checkKeys(row, keys, rowLocation);
      for (const [key, type, predicates] of columns) {
        const value = row[key];
        const cellLocation = `${rowLocation}.${key}`;
        if (!predicates.some(matches => matches?.(value))) fail(cellLocation, `expected ${type}`);
        checkValue(value, key, cellLocation);
      }
      const signature = JSON.stringify(columns.map(([key]) => row[key]));
      if (seen.has(signature)) fail(rowLocation, 'duplicates an earlier row');
      seen.add(signature);
    }
  }
  checkLinks(contract, examples, columnsByArtifact);
  checkPilotPackage(contract, examples);
}
