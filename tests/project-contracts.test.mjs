import assert from 'node:assert/strict';
import test from 'node:test';
import { validateProjectContracts } from '../scripts/project-contracts.mjs';

const id = 'contract-validation';

function specification() {
  const columns = [{
    key: 'text',
    label: 'Текст',
    type: 'string | null',
    description: 'Содержимое текстового материала или причина отсутствия.',
  }];
  const text = 'Сверить содержание с разрешённым источником.';
  return {
    id,
    family: 'Поиск и ответы',
    title: 'Проверка текстов',
    context: 'Проверка текста перед передачей сотруднику.',
    outcome: 'Подтверждённый текст.',
    result: 'output',
    artifacts: [
      { id: 'input', title: 'Текст', kind: 'text', columns },
      { id: 'output', title: 'Подтверждённый текст', kind: 'table', columns: structuredClone(columns) },
    ],
    stages: [{
      title: 'Сверить текст', actor: 'Сотрудник', description: text, inputs: ['input'], output: 'output',
      check: text, exception: 'Вернуть текст на ручную проверку.',
    }],
    technical: {
      inputContract: 'input', outputContract: 'output', automation: text,
      modelPlan: { task: text, inputs: text, baseline: text, candidate: text, outputPolicy: text, monitoring: text },
      controls: [], risks: [], tests: [], acceptanceMatrix: [{
        metric: 'Раскрытие закрытых данных', threshold: '0 нарушений при контроле доступа.', dataset: text, reaction: text,
      }], components: [], launch: [], openDecisions: [],
      dataPolicy: { classification: text, retention: text, logs: text, deletion: text },
      assurance: text,
    },
  };
}

function validate(contract) {
  validateProjectContracts([{ id }], { [id]: contract });
}

test('Принимает текстовый контракт, допускающий отсутствие значения, и требования контроля', () => {
  assert.doesNotThrow(() => validate(specification()));
});

test('Отклоняет строки данных, результаты испытаний и вычисленные схемы', () => {
  const examples = [
    contract => { contract.artifacts[0].rows = [{ text: 'Строка' }]; },
    contract => { contract.artifacts[0].content = 'Текст звонка'; },
    contract => { contract.metrics = []; },
    contract => { contract.diagram = {}; },
    contract => { contract.technical.schemas = {}; },
  ];
  for (const addExample of examples) {
    const contract = specification();
    addExample(contract);
    assert.throws(() => validate(contract), /Unexpected specification structure/);
  }
});

test('Отклоняет значения примеров в описаниях, а также неизвестные ссылки и дубликаты', () => {
  for (const value of [
    'Принять заявку CASE-DEMO-42.', 'Сохранить звонок case-2.4.', 'Сверить сумму 1500 ₽.',
    'Сверить 1500 + 500 ≤ 3000.', 'Сохранить результат на 2026-10-25.', 'Открыть файл call-voice.wav.',
    'Реплика клиента «Когда зачислится платёж?»',
  ]) {
    const contract = specification();
    contract.stages[0].description = value;
    assert.throws(() => validate(contract), /Example value/, value);
  }
  const contract = specification();
  contract.stages[0].output = 'unknown';
  assert.throws(() => validate(contract), /Unknown input or output/);
  contract.stages[0].output = 'input';
  assert.throws(() => validate(contract), /Output repeats an input/);
  contract.stages[0].output = 'output';
  contract.artifacts[0].columns.push({ ...contract.artifacts[0].columns[0] });
  assert.throws(() => validate(contract), /Invalid or duplicated field/);
  assert.throws(() => validateProjectContracts([{ id }, { id: 'other' }], { [id]: specification() }), /each project exactly once/);
});
