function link(from, to, fields, nullable = []) {
  return {from, to, fields: Object.fromEntries(fields.map(field => typeof field === 'string' ? [field, field] : field)), nullable};
}

const documentKey = ['case_id', 'document_id'];
const profiles = {
  'ru-alfa-operator-ai-coaching': {
    rules: {
      'source-data': {received_at: {format: 'date-time'}},
      prepared: {prepared_at: {format: 'date-time'}},
      draft: {generated_at: {format: 'date-time'}},
      controls: {checked_at: {format: 'date-time'}},
      approval: {decision_at: {format: 'date-time'}},
      result: {recorded_at: {format: 'date-time'}}
    },
    links: [
      link('prepared', 'source-data', ['trace_id', ['input_ref', 'trace_id'], 'assessment_ref']),
      link('draft', 'prepared', ['trace_id', 'snapshot_ref']),
      link('controls', 'draft', ['trace_id', 'draft_id']),
      link('approval', 'controls', ['trace_id', 'control_id']),
      link('result', 'approval', ['trace_id', 'approval_id'])
    ]
  },
  'ru-vtb-mobile-identity-ocr': {
    rules: {
      files: {captured_at: {format: 'date-time'}, pages: {type: 'integer', minimum: 1}},
      original: {page: {type: 'integer', minimum: 1}},
      ocr: {page: {type: 'integer', minimum: 1}},
      fields: {birth_date: {format: 'date'}, issue_date: {format: 'date'}},
      review: {reviewed_at: {format: 'date-time'}},
      result: {
        birth_date: {format: 'date'}, issue_date: {format: 'date'}, reviewed_at: {format: 'date-time'},
        sync_status: {enum: ['Передано', 'Не передано', 'В очереди синхронизации', 'Вернули прежнюю запись']}
      }
    },
    links: [
      link('original', 'files', documentKey),
      link('ocr', 'original', [...documentKey, 'page']),
      link('fields', 'ocr', documentKey),
      link('checks', 'fields', documentKey),
      link('review', 'checks', documentKey),
      link('result', 'review', documentKey)
    ]
  },
  'client-knowledge-assistant': {
    rules: {
      request: {asked_at: {format: 'date-time'}},
      documents: {valid_from: {format: 'date'}, valid_until: {format: 'date'}},
      answer: {review: {enum: ['Основание подтверждено', 'Отказ без цитаты']}}
    },
    links: [
      link('allowed', 'request', ['id']),
      link('allowed', 'documents', [['document_id', 'id'], 'version'], ['document_id', 'version']),
      link('allowed', 'documents', [['excluded_id', 'id'], ['excluded_version', 'version']], ['excluded_id', 'excluded_version']),
      link('chunks', 'allowed', ['id', 'document_id', 'version'], ['document_id', 'version']),
      link('chunks', 'allowed', ['id']),
      link('retrieval', 'chunks', ['id', 'chunk_id']),
      link('draft', 'retrieval', ['id', 'chunk_id', 'source']),
      link('answer', 'draft', ['id', 'source'])
    ]
  }
};

export const hasPilotData = projectId => Object.hasOwn(profiles, projectId);

export function artifactSchema(artifact, projectId) {
  const rules = hasPilotData(projectId) ? profiles[projectId].rules[artifact.id] : undefined;
  const properties = Object.fromEntries(artifact.columns.map(({key, type, description}) => {
    const types = type.trim().split(/\s*\|\s*/u);
    return [key, {type: types.length === 1 ? types[0] : types, description, ...rules?.[key]}];
  }));
  return {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    title: artifact.title,
    type: 'object',
    additionalProperties: false,
    required: Object.keys(properties),
    properties
  };
}

export function pilotDataPackage(project, examples = project.examples) {
  if (!hasPilotData(project.id) || !examples) return null;
  const {inputContract, outputContract} = project.technical;
  const stages = project.stages.map(({inputs, output}) => ({inputs, output}));
  const artifacts = Object.fromEntries(project.artifacts.map(artifact => [artifact.id, {
    schema: artifactSchema(artifact, project.id), rows: examples[artifact.id]
  }]));
  const [first] = examples[inputContract];
  const [field] = artifacts[inputContract].schema.required;
  const rejectedRow = {...first};
  delete rejectedRow[field];
  return {
    projectId: project.id,
    inputContract,
    outputContract,
    stages,
    artifacts,
    links: profiles[project.id].links,
    rejectedExample: {artifact: inputContract, row: rejectedRow, missingField: field}
  };
}

export function validatePilotLinks({artifacts, links}) {
  for (const {from, to, fields, nullable} of links) {
    const keys = Object.entries(fields);
    if (keys.some(([key, target]) => !Object.hasOwn(artifacts[from]?.schema?.properties ?? {}, key)
      || !Object.hasOwn(artifacts[to]?.schema?.properties ?? {}, target))) {
      throw Error(`Unresolved pilot data link between ${from} and ${to}`);
    }
    const references = new Set(artifacts[to].rows.map(row => JSON.stringify(keys.map(([, target]) => row[target]))));
    for (const [index, row] of artifacts[from].rows.entries()) {
      if (nullable.length && nullable.every(key => row[key] === null)) continue;
      if (nullable.some(key => row[key] === null) || !references.has(JSON.stringify(keys.map(([key]) => row[key])))) {
        throw Error(`${from}[${index + 1}] has no matching ${to} reference for ${Object.keys(fields).join(', ')}`);
      }
    }
  }
}
