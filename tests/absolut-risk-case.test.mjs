import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { artifactSchema, csvFor, demoBrief } from '../assets/demo.js';

const id = 'ru-absolut-risk-model-factory';
const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const demo = JSON.parse(read('data/demos.json')).find(project => project.id === id);
const idea = JSON.parse(read('data/ideas.json')).find(project => project.id === id);
const artifacts = new Map(demo.artifacts.map(artifact => [artifact.id, artifact]));

test('В каждой учебной таблице Абсолют Банка сохранены все пять заявок', () => {
  assert.deepEqual([...artifacts.keys()], ['source-data', 'features', 'outcomes', 'comparison', 'validation', 'result']);
  const applications = artifacts.get('source-data').rows.map(row => row.application_id).sort();
  assert.equal(new Set(applications).size, 5);
  assert.ok(applications.every(application => typeof application === 'string' && application.length > 3));

  for (const artifact of artifacts.values()) {
    assert.equal(artifact.kind, 'table');
    assert.equal(artifact.rows.length, 5, artifact.id);
    assert.deepEqual(artifact.rows.map(row => row.application_id).sort(), applications, artifact.id);
    const schema = artifactSchema(artifact);
    const columns = Object.keys(schema.properties).sort();
    for (const row of artifact.rows) {
      assert.deepEqual(Object.keys(row).sort(), columns, artifact.id);
      for (const [field, value] of Object.entries(row)) {
        const type = value === null ? 'null' : typeof value;
        assert.ok([schema.properties[field].type].flat().includes(type), `${artifact.id}.${field}`);
        if (type === 'number') assert.ok(Number.isFinite(value), `${artifact.id}.${field}`);
        if (schema.properties[field].enum) assert.ok(schema.properties[field].enum.includes(value), `${artifact.id}.${field}`);
      }
    }
    const csv = csvFor(artifact);
    assert.equal(csv.split('\r\n').length, 6, artifact.id);
    for (const application of applications) assert.ok(csv.includes(`"${application}"`), artifact.id);
    assert.doesNotMatch(csv, /DEMO/);
  }

  assert.doesNotMatch(JSON.stringify({ idea, demo }), /DEMO/);
  assert.doesNotMatch(demoBrief(demo), /DEMO/);
  for (const path of [demo.diagram.desktop, demo.diagram.mobile]) {
    const svg = read(path);
    assert.match(svg, /<svg/);
    assert.doesNotMatch(svg, /DEMO/);
  }
});

test('Снимок, проверка меток и решение валидатора связаны с той же выборкой', () => {
  const byApplication = key => new Map(artifacts.get(key).rows.map(row => [row.application_id, row]));
  const features = byApplication('features');
  const outcomes = byApplication('outcomes');
  const comparison = byApplication('comparison');
  const validation = byApplication('validation');
  const result = byApplication('result');
  const outcomesCount = { bad: 0, baselineCorrect: 0, candidateCorrect: 0, baselineFlags: 0, candidateFlags: 0 };
  const classify = (flag, bad) => flag ? (bad ? 'TP' : 'FP') : (bad ? 'FN' : 'TN');

  for (const input of artifacts.get('source-data').rows) {
    const key = input.application_id;
    const feature = features.get(key);
    const outcome = outcomes.get(key);
    const scores = comparison.get(key);
    const checked = validation.get(key);
    const decision = result.get(key);

    assert.ok(input.snapshot_id && scores.run_id && decision.report_id, key);
    assert.equal(feature.snapshot_id, input.snapshot_id, key);
    assert.equal(scores.snapshot_id, input.snapshot_id, key);
    assert.equal(feature.submitted_at, input.submitted_at, key);
    assert.ok(Number.isInteger(input.requested_amount_rub) && input.requested_amount_rub > 0, key);
    assert.ok(Number.isInteger(input.term_months) && input.term_months > 0, key);
    assert.ok(['Мобильный банк', 'Отделение', 'Сайт банка'].includes(input.channel), key);
    assert.ok(Date.parse(feature.feature_available_at) <= Date.parse(input.submitted_at), key);
    assert.ok(!Object.hasOwn(feature, 'bad_90d_6m') && !Object.hasOwn(feature, 'max_dpd_6m'), key);
    assert.ok(Number.isFinite(feature.debt_to_income_pct) && feature.debt_to_income_pct >= 0, key);
    assert.ok(Number.isInteger(feature.credit_history_months) && feature.credit_history_months >= 0, key);
    assert.ok(Number.isInteger(feature.delinquency_30d_count_12m) && feature.delinquency_30d_count_12m >= 0, key);
    assert.equal(checked.run_id, scores.run_id, key);
    assert.equal(decision.run_id, scores.run_id, key);
    assert.notEqual(scores.baseline_model, scores.candidate_model, key);
    assert.equal(decision.candidate_model, scores.candidate_model, key);
    assert.ok(Date.parse(input.submitted_at) <= Date.parse(outcome.issued_at), key);
    assert.ok(Date.parse(outcome.issued_at) <= Date.parse(outcome.target_matures_at), key);
    assert.equal(checked.label_mature, Date.parse(outcome.target_matures_at) <= Date.parse(outcome.label_cutoff), key);
    assert.equal(checked.cutoff_check, true, key);
    assert.equal(checked.label_mature, true, key);
    assert.ok([0, 1].includes(outcome.bad_90d_6m), key);
    assert.ok(Number.isInteger(outcome.max_dpd_6m) && outcome.max_dpd_6m >= 0, key);
    assert.equal(outcome.bad_90d_6m, Number(outcome.max_dpd_6m >= 90), key);
    assert.ok([scores.baseline_score, scores.candidate_score].every(score => Number.isFinite(score) && score >= 0 && score <= 1000), key);
    assert.equal(scores.threshold, 600, key);
    assert.equal(scores.baseline_flag, scores.baseline_score >= scores.threshold, key);
    assert.equal(scores.candidate_flag, scores.candidate_score >= scores.threshold, key);
    const bad = outcome.bad_90d_6m === 1;
    assert.equal(checked.baseline_check, classify(scores.baseline_flag, bad), key);
    assert.equal(checked.candidate_check, classify(scores.candidate_flag, bad), key);
    assert.equal(decision.release_status, 'Без выпуска', key);
    outcomesCount.bad += Number(bad);
    outcomesCount.baselineCorrect += Number(scores.baseline_flag === bad);
    outcomesCount.candidateCorrect += Number(scores.candidate_flag === bad);
    outcomesCount.baselineFlags += Number(scores.baseline_flag);
    outcomesCount.candidateFlags += Number(scores.candidate_flag);
  }

  assert.deepEqual(outcomesCount, { bad: 2, baselineCorrect: 3, candidateCorrect: 5, baselineFlags: 2, candidateFlags: 2 });
  assert.equal(new Set([...result.values()].map(row => row.report_id)).size, 1);
  assert.match(demo.validation, /отдельный зрелый набор/);
  const metrics = demo.metrics.map(metric => [metric.numerator, metric.denominator, metric.value]);
  for (const count of [outcomesCount.bad, outcomesCount.baselineCorrect, outcomesCount.candidateCorrect]) {
    assert.ok(metrics.some(([numerator, denominator, value]) => numerator === count && denominator === 5 && value === count / 5 * 100));
  }
});
