import assert from 'node:assert/strict';
import test from 'node:test';
import { exampleRowCount, validateProjectExamples } from '../scripts/project-example-validation.mjs';

const column = (key, type = 'string') => ({ key, type });
const artifact = (id, columns) => ({ id, columns });
const rows = create => Array.from({ length: exampleRowCount }, (_, index) => create(index + 1));

function fixture() {
  const contract = {
    id: 'credit-document-extraction',
    artifacts: [
      artifact('input', [column('trace_id'), column('input_ref'), column('captured_at'), column('file_name')]),
      artifact('review', [column('trace_id'), column('input_ref'), column('checked', 'boolean'), column('note', 'string | null')]),
      artifact('output', [column('trace_id'), column('input_ref'), column('report_date'), column('revenue', 'integer'), column('review_details', 'object | null')]),
    ],
    stages: [{ inputs: ['input'], output: 'review' }, { inputs: ['review'], output: 'output' }],
  };
  const references = index => ({ trace_id: `trace_${index}`, input_ref: `doc_fin_${index}` });
  const examples = {
    input: rows(index => ({ ...references(index), captured_at: '2026-03-10T09:12:00+03:00', file_name: `financials_${index}.pdf` })),
    review: rows(index => ({ ...references(index), checked: index % 2 !== 0, note: index % 2 ? 'Сверено с отчётом' : null })),
    output: rows(index => ({ ...references(index), report_date: '2024-02-29', revenue: 200000 * index, review_details: { pages: [1, 2], sample_id: `sample_${index}` } })),
  };
  return { contract, examples };
}

test('validates five records per artifact, including reordered linked rows and fields without IDs', () => {
  const { contract, examples } = fixture();
  contract.artifacts.push(artifact('checks', [column('status')]));
  contract.stages.push({ inputs: ['output'], output: 'checks' });
  examples.checks = rows(index => ({ status: `Проверка ${index}` }));
  examples.output.reverse();
  assert.doesNotThrow(() => validateProjectExamples(contract, examples));
});

test('requires every artifact, exactly five rows and an exact set of declared columns', () => {
  for (const [change, message] of [
    [examples => { delete examples.review; }, /credit-document-extraction: missing review/],
    [examples => { examples.extra = []; }, /credit-document-extraction: unexpected extra/],
    [examples => examples.review.pop(), /\.review: expected exactly 5 rows/],
    [examples => { examples.review[1] = []; }, /\.review\[2\]: expected an object/],
    [examples => { examples.review[1] = { ...examples.review[0] }; }, /\.review\[2\]: duplicates an earlier row/],
    [examples => { delete examples.review[0].note; }, /\.review\[1\]: missing note/],
    [examples => { examples.review[0].contradiction = false; }, /\.review\[1\]: unexpected contradiction/],
  ]) {
    const { contract, examples } = fixture();
    change(examples);
    assert.throws(() => validateProjectExamples(contract, examples), message);
  }
});

test('checks declared JSON types and rejects invalid calendar dates', () => {
  for (const [group, key, value, message] of [
    ['review', 'checked', 'true', /\.checked: expected boolean/],
    ['review', 'checked', null, /\.checked: expected boolean/],
    ['output', 'revenue', 0.1, /\.revenue: expected integer/],
    ['output', 'revenue', Infinity, /\.revenue: expected integer/],
    ['output', 'review_details', [], /\.review_details: expected object \| null/],
    ['output', 'report_date', '2025-02-29', /\.report_date: expected a valid ISO calendar date/],
    ['input', 'captured_at', '2026-01-01T25:00:00Z', /\.captured_at: expected a valid ISO timestamp/],
  ]) {
    const { contract, examples } = fixture();
    examples[group][0][key] = value;
    assert.throws(() => validateProjectExamples(contract, examples), message);
  }
});

test('identifies long historical IDs and placeholder tokens without exposing their values in errors', () => {
  for (const [group, key, value, message] of [
    ['input', 'trace_id', 'ordinary_but_overlong_project_trace_identifier_1', /\.trace_id: expected a short identifier/],
    ['review', 'input_ref', 'CASE-FINANSOVYY-OTCHET-01', /\.input_ref: legacy record identifier/],
    ['input', 'file_name', 'folder/DOC-FINANSOVYY-OTCHET-01.pdf', /\.file_name: legacy record identifier/],
    ['input', 'file_name', 'demo-document-42.pdf', /\.file_name: example placeholder/],
    ['output', 'review_details', { files: ['DOC_DEMO_42'] }, /\.review_details\.files\.0: example placeholder/],
  ]) {
    const { contract, examples } = fixture();
    examples[group][0][key] = value;
    assert.throws(() => validateProjectExamples(contract, examples), message);
  }
});

test('finds unknown or cross-linked upstream references while allowing a missing nullable link', () => {
  const { contract, examples } = fixture();
  examples.output[0].input_ref = examples.output[1].input_ref;
  assert.throws(() => validateProjectExamples(contract, examples), /\.output\[1\]\.input_ref: does not refer to an input record/);
  examples.output[0].input_ref = examples.input[0].input_ref;
  examples.output[0].trace_id = 'trace_99';
  assert.throws(() => validateProjectExamples(contract, examples), /\.output\[1\]\.trace_id: does not refer to an input record/);
  contract.artifacts[2].columns[0].type = 'string | null';
  examples.output[0].trace_id = null;
  assert.doesNotThrow(() => validateProjectExamples(contract, examples));
});

test('links the prepared record to the intake trace and the control evidence to the draft snapshot', () => {
  const contract = {
    id: 'bank-case',
    artifacts: [
      artifact('source-data', [column('trace_id')]),
      artifact('prepared', [column('trace_id'), column('input_ref')]),
      artifact('draft', [column('trace_id'), column('snapshot_ref')]),
      artifact('controls', [column('trace_id'), column('evidence_ref')]),
    ],
    stages: [
      { inputs: ['source-data'], output: 'prepared' },
      { inputs: ['prepared'], output: 'draft' },
      { inputs: ['prepared', 'draft'], output: 'controls' },
    ],
  };
  const examples = {
    'source-data': rows(index => ({ trace_id: `trace_${index}` })),
    prepared: rows(index => ({ trace_id: `trace_${index}`, input_ref: `trace_${index}` })),
    draft: rows(index => ({ trace_id: `trace_${index}`, snapshot_ref: `snap_${index}` })),
    controls: rows(index => ({ trace_id: `trace_${index}`, evidence_ref: `snap_${index}` })),
  };
  assert.doesNotThrow(() => validateProjectExamples(contract, examples));
  examples.prepared[0].input_ref = 'trace_2';
  assert.throws(() => validateProjectExamples(contract, examples), /\.prepared\[1\]\.input_ref: does not refer to an input record/);
  examples.prepared[0].input_ref = 'trace_1';
  examples.controls[0].evidence_ref = 'snap_2';
  assert.throws(() => validateProjectExamples(contract, examples), /\.controls\[1\]\.evidence_ref: does not refer to an input record/);
});
