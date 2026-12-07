import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { matchScenarios, relatedProjects, wizardView } from '../assets/wizard.js';

const task = 'Разобрать документы';
const data = 'Документы';

function project(id, { guide = {}, workload = {} } = {}) {
  return {
    id,
    title: id,
    summary: 'Подтверждённая сумма из сканированной заявки.',
    guide: {
      task,
      family: 'Документы и проверки',
      dataKinds: [data],
      technologies: ['OCR'],
      inputTitle: 'Скан заявления',
      resultTitle: 'Подтверждённая сумма',
      ...guide
    },
    workload: {
      kind: 'documents',
      unit: 'документов',
      defaultMonthly: 200,
      llmShare: 0,
      ocrShare: 1,
      inputTokens: 0,
      outputTokens: 0,
      ...workload
    }
  };
}

test('Подбор проверяет и задачу, и доступные данные', () => {
  const document = project('doc');
  const otherTask = project('other', { guide: { task: 'Найти знания' } });
  const otherData = project('audio', { guide: { dataKinds: ['Аудио'] } });
  const ideas = [document, otherTask, otherData];

  assert.deepEqual(matchScenarios(ideas, { task, data }).map(({ idea }) => idea.id), ['doc']);
  assert.deepEqual(matchScenarios(ideas, { contour: 'cpu' }), []);
});

test('Подбор на CPU исключает ASR, LLM и сценарии с неопределённым ИИ-компонентом', () => {
  const ideas = [
    project('ocr'),
    project('asr', { workload: { kind: 'audio' } }),
    project('llm', { workload: { llmShare: 1 } }),
    project('context', { guide: { aiRole: { status: 'context' } } })
  ];
  const matches = matchScenarios(ideas, { task, contour: 'cpu' });

  assert.deepEqual(matches.map(({ idea, fit }) => [idea.id, fit.status]), [['ocr', 'ready']]);
});

test('При подборе учитываются ресурсы и выбранный режим эксплуатации', () => {
  const idea = project('ocr');
  const selection = { task, contour: 'inventory' };
  const hardware = { mode: 'production', cpu: 64, ram: 128, perHost: 0 };

  assert.deepEqual(matchScenarios([idea], selection, { ...hardware, hosts: 1 }), []);
  assert.equal(matchScenarios([idea], selection, { ...hardware, hosts: 2 })[0].fit.status, 'ready');
  assert.deepEqual(matchScenarios([idea], selection, { mode: 'prototype', cpu: 1, ram: 8 }), []);
});

test('Похожие сценарии объясняют общие данные и ставят близкий результат выше', () => {
  const reference = project('reference');
  const unrelated = project('unrelated', { guide: { family: 'Сравнительная аналитика' } });
  const partial = project('partial', { guide: { resultTitle: 'Исправленные реквизиты' } });
  const same = project('same');
  const matches = relatedProjects([reference, unrelated, partial, same], reference);

  assert.deepEqual(matches.map(({ idea }) => idea.id), ['same', 'partial']);
  assert.ok(matches[0].reasons.includes('Результат: Подтверждённая сумма'));
  assert.ok(matches[1].reasons.includes('Подход: OCR'));
});

test('Пустой поиск и расчётные условия отображаются явно', () => {
  const idea = project('transcript', { workload: { kind: 'audio' } });
  const empty = wizardView([idea], { task, contour: 'cpu' });
  const conditional = wizardView([idea], { task, contour: 'inventory' });

  assert.match(empty, /Для этих условий сценарии не найдены/);
  assert.match(conditional, /Подойдёт при условиях/);
  assert.match(conditional, /Проверьте память выбранной модели распознавания/);
  assert.doesNotMatch(conditional, /Совпадений:|баллов/);
});

test('Следующая порция сохраняет фильтры и учитывает последний неполный набор', () => {
  const cpuProjects = Array.from({ length: 25 }, (_, index) => project(`doc-${index + 1}`));
  const llm = project('a-llm', { workload: { llmShare: 1 } });
  const ideas = [llm, ...cpuProjects];
  const selection = { task, data, contour: 'cpu' };

  for (const [page, visible] of [[1, 12], [2, 24], [3, 25]]) {
    const html = wizardView(ideas, { ...selection, page });
    assert.match(html, new RegExp(`Показано ${visible} из 25`));
    assert.equal([...html.matchAll(/data-project=/g)].length, visible);
    assert.equal(html.includes('data-wizard-more'), visible < 25);
    assert.doesNotMatch(html, /data-project="a-llm"/);
  }
});
