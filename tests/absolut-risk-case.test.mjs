import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { artifactSchema, csvFor, demoBrief } from '../assets/demo.js';

const id = 'ru-absolut-risk-model-factory';
const read = name => JSON.parse(readFileSync(new URL('../data/' + name + '.json', import.meta.url), 'utf8'));
const contract = read('project-contracts')[id];
const artifacts = new Map(contract.artifacts.map(artifact => [artifact.id, artifact]));
const fields = artifact => artifact.columns.map(column => column.key);

test('В спецификации Абсолют Банка все этапы связываются идентификатором заявки', () => {
  assert.deepEqual([...artifacts.keys()], ['source-data', 'features', 'outcomes', 'comparison', 'validation', 'result']);
  for (const artifact of artifacts.values()) {
    const schema = artifactSchema(artifact);
    assert.ok(schema.properties.application_id, artifact.id);
    assert.equal(schema.additionalProperties, false, artifact.id);
    assert.ok(!Object.hasOwn(artifact, 'rows'), artifact.id);
    const csv = csvFor(artifact);
    assert.ok(csv.includes('application_id'), artifact.id);
    assert.equal(csv.split(/\r?\n/).length, artifact.columns.length + 1, artifact.id);
  }
});

test('Спецификация проверяет доступность признаков и связывает исходы с решением о выпуске', () => {
  const features = fields(artifacts.get('features'));
  const outcomes = fields(artifacts.get('outcomes'));
  assert.ok(features.includes('feature_available_at') && features.includes('snapshot_id'));
  assert.ok(outcomes.includes('target_matures_at') && outcomes.includes('label_cutoff'));
  assert.ok(outcomes.includes('bad_90d_6m') && !features.includes('bad_90d_6m'));
  assert.ok(fields(artifacts.get('comparison')).includes('candidate_model'));
  for (const artifact of ['comparison', 'validation', 'result']) {
    assert.ok(fields(artifacts.get(artifact)).includes('run_id'));
  }
  assert.ok(fields(artifacts.get('result')).includes('release_status'));
  const brief = demoBrief(contract);
  assert.match(brief, /feature_available_at/);
  assert.match(brief, /target_matures_at/);
  assert.doesNotMatch(brief, /MRV-2026-041|RISK-2026Q1-v3|PL-FTR-1\.8/);
});
