import { T } from './demo-families.mjs';

export const absolutRiskFactoryId = 'ru-absolut-risk-model-factory';

// Freeze five fictional loans so every material can be traced back to the same applications.
const loans = [
  {
    id: 'PL-260114-021', submitted: '2026-01-14T10:42:00+03:00', channel: 'Мобильный банк', amount: 650000, term: 36,
    featuresAt: '2026-01-14T10:15:00+03:00', debtRatio: 56, historyMonths: 22, latePayments: 2,
    issued: '2026-01-16', matures: '2026-07-16', maxDpd: 116, baselineScore: 710, candidateScore: 760,
    followup: 'На отдельном наборе сверить полноту сигналов при высокой долговой нагрузке.'
  },
  {
    id: 'PL-260204-152', submitted: '2026-02-04T13:08:00+03:00', channel: 'Отделение', amount: 440000, term: 24,
    featuresAt: '2026-02-04T12:50:00+03:00', debtRatio: 31, historyMonths: 54, latePayments: 0,
    issued: '2026-02-05', matures: '2026-08-05', maxDpd: 7, baselineScore: 360, candidateScore: 320,
    followup: 'Отдельно оценить, сохраняется ли уровень ложных сигналов в канале отделений.'
  },
  {
    id: 'PL-260218-034', submitted: '2026-02-18T16:51:00+03:00', channel: 'Сайт банка', amount: 930000, term: 48,
    featuresAt: '2026-02-18T16:22:00+03:00', debtRatio: 47, historyMonths: 37, latePayments: 1,
    issued: '2026-02-21', matures: '2026-08-21', maxDpd: 0, baselineScore: 655, candidateScore: 580,
    followup: 'Проверить заявки с оценкой возле порога и посчитать стоимость лишней проверки.'
  },
  {
    id: 'PL-260311-191', submitted: '2026-03-11T09:34:00+03:00', channel: 'Мобильный банк', amount: 320000, term: 24,
    featuresAt: '2026-03-11T09:11:00+03:00', debtRatio: 42, historyMonths: 8, latePayments: 1,
    issued: '2026-03-13', matures: '2026-09-13', maxDpd: 103, baselineScore: 535, candidateScore: 640,
    followup: 'Расширить проверку полноты сигналов по заявкам с короткой кредитной историей.'
  },
  {
    id: 'PL-260325-083', submitted: '2026-03-25T18:20:00+03:00', channel: 'Мобильный банк', amount: 760000, term: 36,
    featuresAt: '2026-03-25T17:55:00+03:00', debtRatio: 36, historyMonths: 29, latePayments: 0,
    issued: '2026-03-27', matures: '2026-09-27', maxDpd: 21, baselineScore: 440, candidateScore: 490,
    followup: 'Проверить отдельно кредиты с просрочкой менее 90 дней, не меняя определение события.'
  }
];

const columnNames = {
  application_id: 'Заявка', snapshot_id: 'Снимок DWH', submitted_at: 'Время заявки', channel: 'Канал подачи',
  requested_amount_rub: 'Запрошено, ₽', term_months: 'Срок, мес.', feature_version: 'Версия признаков',
  feature_available_at: 'Признаки доступны с', debt_to_income_pct: 'Долговая нагрузка, %',
  credit_history_months: 'Кредитная история, мес.', delinquency_30d_count_12m: 'Просрочки 30+ за 12 мес.',
  issued_at: 'Дата выдачи', target_matures_at: 'Закрытие окна 6 мес.', label_cutoff: 'Дата среза исходов',
  max_dpd_6m: 'Макс. просрочка, дн.', bad_90d_6m: 'Просрочка 90+ (0/1)',
  run_id: 'Прогон', baseline_model: 'Действующая версия', candidate_model: 'Версия кандидата',
  baseline_score: 'Действующая, балл', candidate_score: 'Кандидат, балл', threshold: 'Порог сигнала',
  baseline_flag: 'Сигнал действующей', candidate_flag: 'Сигнал кандидата', cutoff_check: 'Признаки известны до заявки',
  label_mature: 'Окно исхода закрыто', baseline_check: 'Проверка действующей', candidate_check: 'Проверка кандидата',
  report_id: 'Отчёт валидатора', finding: 'Вывод по заявке', release_status: 'Решение по модели', next_step: 'Следующая проверка'
};

function table(id, title, rows, note) {
  const artifact = T(id, title, rows, note);
  artifact.columns = artifact.columns.map(column => ({ ...column, label: columnNames[column.key], description: columnNames[column.key] }));
  return artifact;
}

function classification(flag, bad) {
  if (bad) return flag ? 'TP' : 'FN';
  return flag ? 'FP' : 'TN';
}

function percent(name, numerator, denominator, target, method) {
  return {
    name, kind: 'illustrative', unit: '%', numerator, denominator,
    value: Math.round(numerator / denominator * 1000) / 10,
    formula: `${numerator} / ${denominator} × 100`, target, method
  };
}

export function absolutRiskFactoryDemo({ id, title, example }) {
  const {
    snapshot_id: snapshot, feature_version: featureVersion, run_id: run, baseline_model: baseline,
    candidate_model: candidate, label_cutoff: labelCutoff, threshold
  } = example.in;
  const { report_id: report, release_status: releaseStatus } = example.out;
  if (![snapshot, featureVersion, run, baseline, candidate, labelCutoff, report, releaseStatus].every(value => typeof value === 'string' && value.trim()) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(labelCutoff) || !Number.isInteger(threshold) || threshold < 0 || threshold > 1000) {
    throw Error('Неполная конфигурация учебного прогона ' + id);
  }
  const applications = loans.map(loan => ({
    application_id: loan.id, submitted_at: loan.submitted, channel: loan.channel, requested_amount_rub: loan.amount,
    term_months: loan.term, snapshot_id: snapshot
  }));
  const features = loans.map(loan => ({
    application_id: loan.id, snapshot_id: snapshot, feature_version: featureVersion, submitted_at: loan.submitted,
    feature_available_at: loan.featuresAt, debt_to_income_pct: loan.debtRatio, credit_history_months: loan.historyMonths,
    delinquency_30d_count_12m: loan.latePayments
  }));
  const outcomes = loans.map(loan => ({
    application_id: loan.id, issued_at: loan.issued, target_matures_at: loan.matures, label_cutoff: labelCutoff,
    max_dpd_6m: loan.maxDpd, bad_90d_6m: Number(loan.maxDpd >= 90)
  }));
  const comparison = loans.map(loan => ({
    application_id: loan.id, run_id: run, snapshot_id: snapshot, baseline_model: baseline, candidate_model: candidate,
    baseline_score: loan.baselineScore, candidate_score: loan.candidateScore, threshold,
    baseline_flag: loan.baselineScore >= threshold, candidate_flag: loan.candidateScore >= threshold
  }));
  const checks = comparison.map((score, index) => {
    const feature = features[index], outcome = outcomes[index];
    return {
      application_id: score.application_id, run_id: score.run_id,
      cutoff_check: Date.parse(feature.feature_available_at) <= Date.parse(feature.submitted_at),
      label_mature: outcome.target_matures_at <= outcome.label_cutoff,
      baseline_check: classification(score.baseline_flag, outcome.bad_90d_6m),
      candidate_check: classification(score.candidate_flag, outcome.bad_90d_6m)
    };
  });
  const explanation = {
    'TP:TP': 'Обе версии дали сигнал, затем наступила просрочка 90+.',
    'TN:TN': 'Обе версии остались ниже порога, просрочки 90+ не было.',
    'FP:TN': 'У действующей версии лишний сигнал, у кандидата сигнала нет.',
    'FN:TP': 'Действующая версия пропустила просрочку 90+, кандидат дал сигнал.'
  };
  const decisions = checks.map((check, index) => ({
    application_id: check.application_id, run_id: check.run_id, report_id: report, candidate_model: candidate,
    finding: explanation[`${check.baseline_check}:${check.candidate_check}`], release_status: releaseStatus,
    next_step: loans[index].followup
  }));
  if (checks.some(check => !check.label_mature || !check.cutoff_check) || decisions.some(decision => !decision.finding)) {
    throw Error('Нарушена согласованность учебного прогона ' + id);
  }
  const artifacts = [
    table('source-data', 'Исторические заявки на потребительский кредит', applications,
      'Когорта заявок за I квартал 2026 года. Идентификатор нужен для соединения таблиц. Заявки вымышлены, контактных данных нет.'),
    table('features', 'Признаки, доступные в момент заявки', features,
      'Время доступности — когда последнее из значений стало доступно в витрине. В расчёт берётся версия, известная на момент заявки, даже если позже пришло уточнение.'),
    table('outcomes', 'Зрелые исходы по выданным кредитам', outcomes,
      'Метка 1 означает хотя бы один эпизод просрочки 90+ дней в первые шесть месяцев с выдачи. До закрытия окна метка ещё неизвестна. Исход хранится отдельно от признаков.'),
    table('comparison', 'Оценки действующей модели и кандидата', comparison,
      `Учебные баллы заданы на шкале 0–1 000. При балле от ${threshold} требуется проверка. У каждой версии по два сигнала; оценки нельзя читать как вероятность.`),
    table('validation', 'Сверка оценок с известными исходами', checks,
      'TP — верный сигнал, FP — лишний сигнал, FN — пропуск просрочки 90+, TN — верное отсутствие сигнала.'),
    table('result', 'Ведомость независимого валидатора', decisions,
      `Пять строк поясняют общий вывод ${report}. Кандидат остаётся в реестре до независимой проверки на большем объёме. Действующая версия продолжает работу.`)
  ];
  const steps = [
    ['Фиксируем снимок признаков', 'Инженер данных / DWH', 'Выгружаем заявки I квартала и соединяем их со значениями признаков, доступными на дату каждой заявки.', ['source-data'], 'features',
      `Для каждой заявки есть одна строка в ${snapshot}, версия признаков ${featureVersion} и время их доступности.`,
      'Если признак пришёл после заявки или снимок нельзя восстановить, отклонить пакет и пересобрать выгрузку.'],
    ['Отдельно собираем исходы', 'Риск-аналитик', 'Присоединяем историю платежей по выданным кредитам и ставим метку 90+ только после полного шестимесячного окна.', ['source-data', 'features'], 'outcomes',
      `У всех пяти строк окно закрыто к ${labelCutoff}. Просрочка 90+ есть у двух кредитов, метка хранится отдельно.`,
      'Если окно ещё не завершено или история платежей неполная, пометить исход неизвестным и исключить запись из проверки.'],
    ['Сравниваем версии', 'Data Scientist', `На одном снимке в прогоне ${run} сравниваем фиксированные версии ${baseline} и ${candidate}.`, ['source-data', 'features'], 'comparison',
      `Обе версии оценивают одни и те же пять заявок. Порог ${threshold} даёт две проверки у каждой.`,
      'Если набор заявок, версии или конфигурация прогона различаются, сравнение останавливается.'],
    ['Сверяем с эталоном', 'Независимый валидатор', 'Соединяем оценки и зрелые исходы по заявке, пересчитываем сигналы и проверяем срез признаков.', ['features', 'outcomes', 'comparison'], 'validation',
      'Для каждой строки проверены время доступности и зрелость. Результат каждой версии обозначен как TP, FP, FN или TN.',
      'При временной утечке, дубликатах или пересечении клиентов с обучением заблокировать оценку до повторной проверки.'],
    ['Оформляем решение о выпуске', 'Владелец модели и независимый валидатор', 'Ведомость связывает расчёт с версией кандидата и показывает, что требуется проверить перед выпуском.', ['comparison', 'validation'], 'result',
      `В отчёте ${report} зафиксировано решение «${releaseStatus}». Нужны независимая зрелая выборка и согласованные пороги.`,
      'Если контрольное окно неполное или нет подписанного заключения, в промышленном контуре остаётся прежняя версия.']
  ];
  const correct = key => checks.filter(check => ['TP', 'TN'].includes(check[key])).length;
  const sampleSize = loans.length;
  return {
    id, title: title.split(': ').slice(1).join(': '), context: example.context,
    family: 'Управление моделями', analogApproach: example.approach, provenance: 'synthetic', previewRows: 5,
    outcome: `Ведомость ${report} сопоставляет две версии на одних и тех же заявках. Кандидат остаётся на проверке, ${baseline} — действующей версией.`,
    notice: 'Демонстрационные данные. Пять вымышленных заявок показывают происхождение полей и правила сравнения. Модели не запускались, числа не отражают показатели банка.',
    artifacts, result: 'result',
    stages: steps.map(([title, actor, description, inputs, output, check, exception]) => ({ title, actor, description, inputs, output, check, exception })),
    metrics: [
      percent('Доля исходов с просрочкой 90+', outcomes.filter(row => row.bad_90d_6m).length, sampleSize,
        'Утвердить минимальное число зрелых событий по каждому сегменту.', 'Две положительные метки из пяти исходов с закрытым шестимесячным окном.'),
      percent('Точность действующей версии', correct('baseline_check'), sampleSize,
        'Зафиксировать базу сравнения и объём ручной проверки.', 'Доля верных сигналов и верных отсутствий сигнала: (TP + TN) / число зрелых исходов.'),
      percent('Точность новой версии', correct('candidate_check'), sampleSize,
        'Оценить полноту при том же объёме проверок, ошибки по сегментам и устойчивость во времени.', 'Та же формула и те же заявки. На пяти строках нельзя судить об улучшении модели.')
    ],
    validation: 'Пять вымышленных выданных кредитов иллюстрируют расчёт. Для выпуска нужен отдельный зрелый набор за несколько периодов без пересечений с обучением. Сравнить полноту выявления просрочки 90+ при одинаковой нагрузке на ручную проверку, проверить стабильность по каналам и долговой нагрузке. Выводы по выданным кредитам нельзя переносить на все входящие заявки без проверки смещения отбора.'
  };
}

export function refineAbsolutRiskFactoryIdea(idea) {
  idea.teamProfile = 'risk';
  idea.outcomes = ['Время воспроизведения замороженного эксперимента', 'Полнота выявления просрочки 90+ при одинаковом объёме проверок'];
  idea.inputs = [
    { name: 'Заявки и версия признаков', detail: 'DWH: заявление, дата, сумма, срок, канал и признаки, известные на момент подачи.', minVolume: 'История за несколько периодов с раздельными наборами обучения и проверки.' },
    { name: 'Исходы кредитов', detail: 'Кредитная витрина: дата выдачи, история платежей и метка 90+ за первые шесть месяцев; хранится отдельно от признаков.', minVolume: 'Зрелые исходы. Достаточное число просрочек 90+ определить по сегментам и плану валидации.' },
    { name: 'Реестр моделей', detail: 'Действующая версия, кандидат, снимок данных и заранее зафиксированная конфигурация оценки.', minVolume: 'По одному воспроизводимому прогону каждой версии на одной и той же выборке, затем повтор во времени.' }
  ];
  idea.departments = [
    { name: 'Кредитные риски', why: 'Владеют определением просрочки, стоимостью ошибок и политикой допуска модели.' },
    { name: 'DWH / Data Engineering', why: 'Готовят исторические версии признаков и отдельно выгружают зрелые исходы.' },
    { name: 'Data Science / MLOps', why: 'Фиксируют две версии, повторяют прогон, сохраняют параметры и управляют реестром моделей.' },
    { name: 'Независимая валидация моделей', why: 'Проверяет временные границы, методику, сегменты и заключение о допуске.' },
    { name: 'Информационная безопасность', why: 'Согласует доступ к истории заявок и правила журналирования.' }
  ];
  idea.readiness = ['Утвердить список допустимых признаков и источник времени доступности.', 'Утвердить шестимесячное окно и правило зрелости метки.', 'Отделить разработку модели от независимой валидации.'];
  idea.risks = ['Временная утечка через признаки, обновлённые после заявки.', 'Неверная метка из незрелого окна или неполной истории платежей.', 'Смещение выборки: исходы видны по выданным кредитам.'];
  idea.acceptance = ['Обе версии оценивают один замороженный набор; метка никогда не используется в признаках.', 'Достаточность выборки, пороги и допустимые ошибки по сегментам подтверждены независимым валидатором.', 'Без подписанного заключения реестр не продвигает кандидата. Действующая версия сохраняется.'];
}

export function refineAbsolutRiskFactoryTechnical(technical, demo) {
  const { baseline_model: baseline, candidate_model: candidate } = demo.artifacts.find(artifact => artifact.id === 'comparison').rows[0];
  technical.automation = 'Воспроизводимый запуск эксперимента и сбор доказательств. В промышленном реестре версию меняют только после независимой проверки и подписанного согласования.';
  technical.modelPlan = {
    task: 'Сравнить две версии оценки риска просрочки 90+ в первые шесть месяцев с выдачи потребительского кредита.',
    inputs: 'Сумма и срок заявки, канал, долговая нагрузка, длина кредитной истории и число просрочек 30+ за 12 месяцев. Идентификатор заявки — только для соединения.',
    baseline: `${baseline}: повтор действующей модели на том же замороженном наборе.`,
    candidate: `${candidate}: оценка новой версии с закреплёнными параметрами. Баллы учебного прогона заданы заранее.`,
    outputPolicy: 'Разделить версию исходной заявки, оценку модели, известный исход и вывод валидатора. Балл на шкале 0–1 000 не является вероятностью без калибровки.',
    monitoring: 'Стабильность признаков и оценок, пропуски и задержка витрины, полнота при согласованной нагрузке, поздние исходы по зрелым когортам и причины отката.'
  };
  technical.controls.push({
    id: 'C-09', boundary: 'Время признаков и зрелость исхода',
    rule: 'feature_available_at не позже submitted_at. Исход формируется отдельно после target_matures_at. Данным одного заёмщика нельзя одновременно попадать в обучение и независимую проверку.',
    enforcement: 'Временное соединение DWH, раздельные витрины и проверка пересечения групп заёмщиков.',
    failure: 'Остановить сравнение, сформировать снимок заново, повторно проверить независимость набора.'
  });
  technical.tests.push(
    { id: 'AT-08', input: 'Подменить время доступности признака на день после подачи заявки.', expected: 'Прогон блокируется до построения оценок; нарушение остаётся в журнале снимка.', gate: 'Ни один будущий признак не принят.' },
    { id: 'AT-09', input: 'На дату среза один из кредитов младше шести месяцев.', expected: 'У этого кредита метка неизвестна. Строка не включается в знаменатель метрик и не получает метку 0.', gate: 'В отчёте разделены зрелые и незрелые исходы.' },
    { id: 'AT-10', input: 'Попытаться продвинуть новую версию без подписанного заключения.', expected: 'Кандидат остаётся недоступным для промышленного трафика. Действующая версия сохранена.', gate: 'Реестр не открывает выдачу оценок без независимой приёмки.' }
  );
  technical.acceptanceMatrix[1] = {
    metric: 'Полнота выявления просрочки 90+ и цена ложных сигналов',
    threshold: 'Согласовать объём ручной проверки, критерии по сегментам и необходимое число зрелых событий до оценки.',
    dataset: 'Новая зрелая выборка. Отдельные периоды, отсутствие пересечения групп с обучением, обе версии на одинаковых заявках.',
    reaction: 'Разобрать сегменты, при недостатке доказательств оставить действующую версию.'
  };
  technical.components[2] = { name: 'Стенд оценки и реестр моделей', purpose: 'Сравнить закреплённые версии на общем снимке, отдельно хранить оценки и эталон, заблокировать выпуск до согласования.' };
  Object.assign(technical.risks[0], {
    impact: 'Завышенная оценка качества из-за знания событий, которых модель в момент заявки не видела.',
    detection: 'Сверить время доступности каждого признака с временем заявки и проверить группу заёмщика в разбиении.',
    response: 'Снять отчёт с согласования, пересобрать снимок и повторить оба прогона.', owner: 'DWH и независимый валидатор'
  });
  Object.assign(technical.risks[1], {
    impact: 'Незрелое окно или неполная история дают ложный благоприятный исход.',
    detection: 'Сверить даты выдачи, закрытия окна и среза, а также полноту истории платежей.',
    response: 'Исключить неизвестные исходы, посчитать долю исключений и дождаться нужного числа зрелых наблюдений.', owner: 'Кредитные риски'
  });
  Object.assign(technical.risks[2], {
    impact: 'Качество среди выданных кредитов может отличаться от качества на потоке заявок.',
    detection: 'Сопоставить долю выдач и распределение признаков по каналу, периоду и долговой нагрузке.',
    response: 'Ограничить вывод областью наблюдений и согласовать отдельную оценку смещения до расширения.', owner: 'Кредитные риски и независимый валидатор'
  });
  technical.dataPolicy.logs = 'Записывать идентификаторы прогонов, версии, время среза и коды отказов. Признаки клиентов и кредитные исходы хранить вне общих логов.';
}
