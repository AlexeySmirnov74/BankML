import assert from 'node:assert/strict';
import test from 'node:test';
import { discoveryProfile } from '../assets/discovery-profiles.js';
import { comparisonDelta, comparisonValue } from '../assets/discovery-comparison.js';
import { validateComparisonMeasurement } from '../scripts/validate-discovery-comparisons.mjs';

function outcome(idea, demo) {
  const { baseline, metrics } = discoveryProfile(idea, demo);
  assert.ok(baseline.trim());
  assert.ok(metrics.length === 3 || metrics.length === 4);
  for (const { kind, name, measure, source } of metrics) {
    assert.ok(['outcome', 'guardrail', 'diagnostic', 'economic'].includes(kind));
    assert.ok(name.trim() && measure.trim() && source.trim());
  }
  const outcomes = metrics.filter(metric => metric.kind === 'outcome');
  assert.equal(outcomes.length, 1);
  return outcomes[0].name;
}

test('Метрики различают досье по AML-сигналу, детекцию и кредитный отбор', () => {
  assert.match(outcome({ id: 'aml-investigation-copilot' }), /подготовки досье/);
  assert.match(outcome({ title: 'Проверка операций в финмониторинге' }, { analogApproach: 'classification' }), /события .+ объёме проверок/);
  assert.match(outcome({
    title: 'Машинное обучение в скоринге',
    guide: { resultTitle: 'Оценка для следующего шага кредитного процесса' },
  }, { analogApproach: 'classification' }), /исходов .+ уровне отбора/);
  assert.match(outcome({
    title: 'Управление риском моделей на протяжении жизненного цикла',
    guide: { aiRole: { component: 'MLOps' } },
  }), /Воспроизводимость технического результата/);
  assert.match(outcome({ title: 'Подбор мер снижения риска при доступе' }, { analogApproach: 'ranking' }), /Релевантность/);
});

test('Профиль учитывает цель голосовой обработки и отличие поиска от генерации ответа', () => {
  assert.match(outcome({ title: 'Звонки: контроль качества обслуживания' }, { analogApproach: 'speech' }), /Найденные нарушения/);
  assert.match(outcome({ title: 'Синтез фирменного голоса' }, { analogApproach: 'other-ml' }), /реплики без перезаписи/);
  assert.match(outcome({ title: 'Протокол рабочих встреч' }, { analogApproach: 'speech-language' }), /пункты итоговой карточки/);
  assert.match(outcome({ title: 'Маршрутизация звонков' }, { analogApproach: 'speech' }), /завершённые обращения/);
  assert.match(outcome({ title: 'Расшифровка аудио' }, { analogApproach: 'speech' }), /Ошибка в расшифровке/);
  assert.match(outcome({ title: 'Поиск по архиву' }, { analogApproach: 'retrieval' }), /источники среди первых/);
  assert.match(outcome({ workload: { llmShare: 1 } }, { analogApproach: 'retrieval' }), /подтверждённые полезные ответы/i);
});

test('Прикладные методы различимы по метаданным и без объекта учебного примера', () => {
  const guide = component => ({ family: 'Прикладная оценка', aiRole: { component } });
  assert.match(outcome({ guide: guide('Прогнозирование') }), /прогноза по горизонтам/);
  assert.match(outcome({ guide: guide('Регрессия') }), /числовой оценки/);
  assert.match(outcome({ guide: guide('Компьютерное зрение') }), /размеченных изображениях/);
  assert.match(outcome({ guide: { family: 'Документы и проверки' } }), /поля без исправлений/);
  assert.match(outcome({ guide: { family: 'Сравнительная аналитика' } }), /расчёты, подтверждённые пересчётом/);
  assert.match(outcome({ title: 'Прикладная методика пилота', guide: { resultTitle: 'Согласованное заключение' } }), /Пригодность результата/);
});

test('Сравнение считает процентные пункты и относительное изменение только для сопоставимых значений', () => {
  assert.equal(comparisonDelta({ unit: 'percent', before: 85, after: 97 }), '+12 п. п.');
  assert.equal(comparisonDelta({ unit: 'seconds', before: 420, after: 20 }), '−95,2%');
  assert.equal(comparisonValue(420, 'seconds'), '7 мин');
  assert.equal(comparisonValue(90, 'percent', 'min'), '≥90%');
  assert.equal(comparisonDelta({ unit: 'text', before: '1 месяц', after: '10 дней' }), null);
  assert.equal(comparisonDelta({ unit: 'percent', after: 90 }), null);
  assert.equal(comparisonDelta({ unit: 'minutes', before: 0, after: 2 }), null);
  assert.equal(comparisonDelta({ unit: 'rubles', before: -10, after: 5 }), null);
  assert.throws(() => validateComparisonMeasurement({ unit: 'seconds', before: '1 месяц', after: 20 }, 'Несовместимые единицы'), /incompatible baseline/);
  assert.throws(() => validateComparisonMeasurement({ unit: 'percent', after: 101 }, 'Доля'), /invalid target/);
  assert.throws(() => validateComparisonMeasurement({ unit: 'percent', before: 80, after: 90, threshold: 'min' }, 'Оценка до порога'), /invalid bound/);
});
