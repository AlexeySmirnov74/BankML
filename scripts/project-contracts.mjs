const rootKeys = ['id', 'family', 'title', 'context', 'outcome', 'result', 'artifacts', 'stages', 'technical'];
const artifactKeys = ['id', 'title', 'kind', 'columns'];
const columnKeys = ['key', 'label', 'type', 'description'];
const stageKeys = ['title', 'actor', 'description', 'inputs', 'output', 'check', 'exception'];
const modelKeys = ['task', 'inputs', 'baseline', 'candidate', 'outputPolicy', 'monitoring'];
const policyKeys = ['classification', 'retention', 'logs', 'deletion'];
const recordFields = {
  controls: ['id', 'boundary', 'rule', 'enforcement', 'failure'],
  risks: ['id', 'risk', 'impact', 'detection', 'response', 'owner'],
  tests: ['id', 'input', 'expected', 'gate'],
  acceptanceMatrix: ['metric', 'threshold', 'dataset', 'reaction'],
  components: ['name', 'purpose'],
  launch: ['phase', 'gate'],
};
const technicalKeys = [
  'inputContract', 'outputContract', 'automation', 'modelPlan', ...Object.keys(recordFields), 'dataPolicy', 'openDecisions', 'assurance',
];
const types = ['string', 'integer', 'number', 'boolean', 'object', 'array', 'null'];
const fieldKey = /^[a-z][a-z0-9]*(?:_[a-z0-9]+)*$/;
const exampleIds = /\b(?!(?:ISO|IEC|RFC|HTTP|UTF|TLS|C|R|AT)-)[A-Z]{1,18}-(?:(?:REF|DEMO|SAMPLE)-)?\d{2,}(?:[-/.]\d+)*\b/;
const exampleVersion = /\b(?:case-\d+\.\d+|RISK-\d{4}Q[1-4]-v\d+|PL-(?:RISK|FTR)-\d+\.\d+)\b|(?:верси[а-яё]*|редакци[а-яё]*|пункт[а-яё]*|фрагмент[а-яё]*)\s+\d+\.\d+/i;
const exampleDate = /\b(?:20\d{2}-\d{2}(?:-\d{2})?|\d{2}\.\d{2}\.20\d{2})(?:T\d{2}:\d{2})?\b/;
const exampleTimecode = /\b\d{2}:\d{2}(?::\d{2})?\b/;
const exampleMoney = /\d[\d \u00a0]*(?:[.,]\d+)?\s*(?:₽|тыс\.|млн\.?\s*руб|млрд\.?\s*руб|руб(?:\.|л[а-яё]*))/i;
const exampleCalculation = /\d+(?:[.,]\d+)?\s*[+−×÷=≤≥]\s*\d|\d+(?:[.,]\d+)?\s+(?:п\.\s*п\.|га)(?![а-яё])/i;
const exampleMarker = /\bDEMO\b|демостенд|демонстрац[а-яё]*|учебн(?:ый|ого|ому|ым|ом|ая|ой|ую|ое|ые|ых|ыми)(?![а-яё])(?:\s+(?!(?:курс|модул|материал|программ|задани|упражнен|сесси|план|ИИ-ассистент))|[.,;:]|$)|синтетическ[а-яё]*\s+(?:пример|селфи)|(?:^|\s)(?:в|для|из) пример[ае]?(?:\s|$)|показанн[а-яё]*\s+(?:пакет|строк|запис|данн)|по каждой записи видно решение/i;
const sampleDialogue = /«[^»]+[?]»/;
const sampleQuery = /^\s*(?:SELECT|WITH)\s[\s\S]+\bFROM\b/i;
const sampleFilename = /[a-zа-яё0-9][a-zа-яё0-9_.-]*\.(?:mp3|wav|webm|mp4|pdf|docx|xlsx|jpe?g|png)(?=$|[\s»"',.;])/i;

function hasValue(value) {
  return exampleMarker.test(value) || exampleIds.test(value) || exampleDate.test(value) || exampleTimecode.test(value)
    || exampleMoney.test(value) || exampleCalculation.test(value) || exampleVersion.test(value)
    || sampleDialogue.test(value) || sampleQuery.test(value) || sampleFilename.test(value);
}

function normalizeType(type) {
  const present = new Set(String(type).split('|').map(part => part.trim()));
  if (present.size === 1 && present.has('null')) present.add('string');
  const result = types.filter(part => present.has(part));
  if (result.length !== present.size || !result.length) throw Error(`Unsupported field type: ${type}`);
  return result.join(' | ');
}

function checkKeys(object, required, location, optional = []) {
  if (!object || typeof object !== 'object' || Array.isArray(object)
    || required.some(key => !Object.hasOwn(object, key))
    || Object.keys(object).some(key => !required.includes(key) && !optional.includes(key))) {
    throw Error(`Unexpected specification structure: ${location}`);
  }
}

function checkFields(value, location) {
  if (typeof value === 'string') {
    if (!value.trim() || hasValue(value)) throw Error(`Example value or empty text: ${location}: ${value}`);
  } else if (value && typeof value === 'object') {
    for (const [key, child] of Object.entries(value)) checkFields(child, `${location}.${key}`);
  } else {
    throw Error(`Unexpected literal value in specification: ${location}`);
  }
}

export function validateProjectContracts(ideas, contracts) {
  const ids = new Set(ideas.map(idea => idea.id));
  if (ids.size !== ideas.length || !contracts || Array.isArray(contracts)
    || Object.keys(contracts).length !== ids.size || Object.keys(contracts).some(id => !ids.has(id))) {
    throw Error('Project contracts must cover each project exactly once');
  }
  for (const id of ids) {
    const contract = contracts[id];
    checkKeys(contract, rootKeys, id, ['analogApproach']);
    if (contract.id !== id || !Array.isArray(contract.artifacts) || !contract.artifacts.length || !Array.isArray(contract.stages) || !contract.stages.length) {
      throw Error(`Missing contract, artifacts or stages: ${id}`);
    }
    const artifacts = new Map();
    for (const artifact of contract.artifacts) {
      const location = `${id}.${artifact.id}`;
      checkKeys(artifact, artifactKeys, location);
      if (artifacts.has(artifact.id) || !['table', 'text'].includes(artifact.kind) || !Array.isArray(artifact.columns) || !artifact.columns.length) {
        throw Error(`Invalid or duplicated artifact: ${location}`);
      }
      const keys = new Set();
      for (const column of artifact.columns) {
        checkKeys(column, columnKeys, `${location}.${column.key}`);
        if (!fieldKey.test(column.key)) throw Error(`Field key must use English snake_case: ${location}.${column.key}`);
        if (keys.has(column.key) || column.type !== normalizeType(column.type)) throw Error(`Invalid or duplicated field: ${location}.${column.key}`);
        keys.add(column.key);
      }
      artifacts.set(artifact.id, artifact);
    }
    checkKeys(contract.technical, technicalKeys, `${id}.technical`);
    checkKeys(contract.technical.modelPlan, modelKeys, `${id}.technical.modelPlan`);
    checkKeys(contract.technical.dataPolicy, policyKeys, `${id}.technical.dataPolicy`);
    if (!Array.isArray(contract.technical.openDecisions)) throw Error(`Expected array: ${id}.technical.openDecisions`);
    for (const link of [contract.result, contract.technical.inputContract, contract.technical.outputContract]) {
      if (!artifacts.has(link)) throw Error(`Unknown artifact ${link} in ${id}`);
    }
    for (const [index, stage] of contract.stages.entries()) {
      checkKeys(stage, stageKeys, `${id} stage ${index + 1}`);
      if (!Array.isArray(stage.inputs) || !stage.inputs.length || [...stage.inputs, stage.output].some(link => !artifacts.has(link))) {
        throw Error(`Unknown input or output for ${id} stage ${index + 1}`);
      }
      if (stage.inputs.includes(stage.output)) throw Error(`Output repeats an input for ${id} stage ${index + 1}`);
    }
    for (const [group, fields] of Object.entries(recordFields)) {
      if (!Array.isArray(contract.technical[group])) throw Error(`Expected array: ${id}.technical.${group}`);
      for (const record of contract.technical[group]) checkKeys(record, fields, `${id}.technical.${group}`);
    }
    checkFields(contract, id);
  }
}
