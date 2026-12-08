import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { bankBrief } from '../assets/bank-views.js';
import { discoveryProfile } from '../assets/discovery-profiles.js';
import { comparisonDelta, comparisonValue } from '../assets/discovery-comparison.js';
import { estimate } from '../assets/model.js';
import { validateComparisonMeasurement } from '../scripts/validate-discovery-comparisons.mjs';

const read = name => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url), 'utf8'));
const ideas = read('ideas'), salaries = read('salaries'), contracts = read('project-contracts');

function projectMarkdown(id, settings) {
  const idea = ideas.find(item => item.id === id);
  return bankBrief(idea, estimate(idea, salaries, settings), contracts[id]);
}

function markdownSection(markdown, heading) {
  const value = markdown.split(`### ${heading}\n`)[1]?.split(/\n#{2,3} /u)[0];
  assert.ok(value, heading);
  return value;
}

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

test('Markdown переносит числовые пары и время по текущим вводным', () => {
  const assistant = projectMarkdown('client-knowledge-assistant', {
    monthly: 60_000, messagesPerInquiry: 4, beforeMinutes: 12, afterMinutes: 3,
    employees: 120, adoption: 0.6, eligibleShare: 1
  });
  const comparison = markdownSection(assistant, 'Как может измениться результат');
  assert.ok(comparison.includes('| Показатель | До пилота | Цель пилота | Разница | Основание |'));
  assert.ok(comparison.includes('| Время сотрудника на обращение | 12 мин | 3 мин | −75% | Из калькулятора'));
  assert.ok(comparison.includes('| Полезные ответы с источником | 80% | 90% | +10 п. п. | Плановый ориентир'));
  assert.match(comparison, /При охвате 9\s*000 из 15\s*000 обращений команда высвобождает около 1\s*350 ч в месяц/u);
  assert.match(assistant, /Источник замера/u);
});

test('Markdown оформляет одностороннюю цель одной строкой с основанием', () => {
  const employee = projectMarkdown('employee-knowledge');
  const targets = markdownSection(employee, 'Плановые цели пилота');
  assert.match(targets, /Ответы, подтверждённые источником — ≥90%\. На 200 отложенных вопросах/u);
  assert.doesNotMatch(employee, /### Как может измениться результат|Замерить до пилота \||\| По результатам пилота/u);
});

test('Markdown сохраняет пример пилота, базу сравнения и методику проверки без повторения', () => {
  const alpha = projectMarkdown('ru-alfa-operator-ai-coaching');
  const pilot = alpha.split('## Помогает ли ИИ-наставник исправить ошибку?\n')[1]?.split(/\n## /u)[0];
  assert.ok(pilot);
  assert.match(pilot, /Оператор назвал срок рассмотрения обращения, но пропустил, с какого события его считать/u);
  assert.equal(pilot.match(/Сравнить ручной подбор и рекомендации ИИ по одним и тем же замечаниям/gu)?.length, 1);
  assert.equal(pilot.match(/сравнить долю повторов целевой ошибки/gu)?.length, 1);
  assert.match(pilot, /Источник замера — Оценки исходных разговоров и результаты сопоставимых симуляций/u);
  assert.doesNotMatch(pilot, /Замерить до пилота|По результатам пилота|\| Показатель \|/u);
});

test('Markdown выводит опубликованные замеры со ссылкой и периодом, а разницу считает по двум значениям', () => {
  const otp = markdownSection(projectMarkdown('ru-otp-collections-call-summary'), 'Результат из публикации');
  assert.match(otp, /7 мин → 20 с/u);
  assert.match(otp, /−95,2%/u);
  assert.match(otp, /25 марта 2026 года/u);
  assert.match(otp, /Один диалог с клиентом в процессе взыскания/u);
  assert.match(otp, /https:\/\/www\.naumen\.ru\/events\/news\/7686\//u);

  const gazprom = markdownSection(projectMarkdown('ru-gazprombank-aml-payment-ner'), 'Результат из публикации');
  assert.match(gazprom, /Корректно извлечённые сущности[^\n]*90%/u);
  assert.match(gazprom, /28 октября 2024 года/u);
  assert.match(gazprom, /https:\/\/www\.gazprombank\.tech\/blog\/1217\//u);
  assert.doesNotMatch(gazprom, /→|п\. п\.|[+−]\d/u);
});
