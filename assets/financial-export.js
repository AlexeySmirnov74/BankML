import { parameterNames } from './handbook.js';
import { buildXlsx } from './xlsx.js';
import { monetaryEffectStatus, quickEconomicsCashLabels } from './economics.js';

const contours = { cpu: 'Только CPU', onprem: 'Собственный контур', cloud: 'Корпоративное облако' };
const effectModes = { capacity: 'Пропускная способность', cash: 'Денежный эффект' };
const round2 = value => Math.round(value * 100) / 100;
const rubles = value => Number.isFinite(value) ? Math.round(value) : '—';
const percent = value => Number.isFinite(value) ? round2(value * 100) : '—';

export function financialModelFilename(id) {
  return `bankml-${id}-finmodel.xlsx`;
}

export function buildFinancialModelXlsx(idea, result) {
  const sheets = [{ name: 'Сводка', widths: [41, 64, 36], rows: summaryRows(idea, result) }];
  if (result.economics) {
    sheets.push({ name: 'Экономика', widths: [49, 26, 22, 21, 22, 25], rows: economicsRows(result.economics) });
  }
  sheets.push(
    { name: 'Команда', widths: [36, 27, 21, 12, 25, 22, 64], rows: teamRows(result.staffing) },
    { name: 'Ресурсы', widths: [40, 35, 38], rows: resourceRows(result) },
    { name: 'Параметры', widths: [52, 48], rows: settingsRows(result.settings) }
  );
  return buildXlsx(sheets);
}

function summaryRows(idea, { staffing: { pilot }, settings, economics }) {
  const projectUrl = `https://bankml.ru/projects/${encodeURIComponent(idea.id)}/`;
  const source = idea.implementation;
  const rows = [
    ['BankML. Финансовая модель проекта'],
    ['Проект', idea.title],
    ['Карточка проекта', { text: projectUrl, url: projectUrl }],
    ['Тип материала', source ? (source.status === 'pilot' ? 'Проведённый пилот' : 'Публичный банковский кейс') : 'Проектная идея']
  ];
  if (source) {
    rows.push(
      ['Банк', source.bank],
      ['Первичная публикация', { text: source.sourceTitle || source.sourceUrl, url: source.sourceUrl }],
      ['Дата публикации', source.publishedAt || '—'],
      ['Об опубликованном опыте', source.evidence],
      ['Граница оценок', 'Расчёт описывает запуск похожего проекта по допущениям BankML.']
    );
    if (source.conference) rows.push(['Конференция', source.conference.name, source.conference.year]);
  }
  rows.push(
    [],
    ['Нагрузка в месяц', settings.monthly, idea.workload.unit],
    ...(settings.messagesPerInquiry ? [['Обращений в месяц', Math.round(settings.monthly / settings.messagesPerInquiry), 'Для расчёта трудозатрат']] : []),
    ['Контур', contours[settings.environment] || settings.environment],
    ['Срок пилота, мес.', round2(pilot.months)],
    ['Команда пилота, FTE', round2(pilot.fte), `Выделено ${pilot.dedicatedPeople}, подключаются ${pilot.sharedPeople}`],
    ['ФОТ за пилот, ₽', rubles(pilot.gross)],
    ['Бюджет работодателя за пилот, ₽', rubles(pilot.budget)]
  );
  if (economics) {
    rows.push(
      ['TCO за 36 месяцев, ₽', rubles(economics.tco36)],
      ['OpEx в месяц эксплуатации, ₽', rubles(economics.opex)],
      ['Денежный эффект за год работы, ₽', rubles(economics.annualBenefit)],
      ['NPV за 36 месяцев, ₽', rubles(economics.npv36)],
      ['ROI за 36 месяцев, %', percent(economics.roi36)],
      ['Окупаемость от старта, мес.', payback(economics.paybackMonths, economics.valid)]
    );
    const effect = monetaryEffectStatus({ economics, settings });
    if (effect === 'unassessed') {
      rows.push(['Статус денежной оценки', 'Денежный эффект ещё не оценён. В сценарии расходов учтено 0 ₽ денежного эффекта.']);
    } else if (effect === 'invalid') {
      rows.push(['Статус денежной оценки', 'Проверьте вводные расчёта денежного эффекта.']);
    }
  } else {
    rows.push(['Экономика', 'Для этого проекта доступна оценка команды и ресурсов.']);
  }
  rows.push(
    [],
    ['Допущения', 'Суммы взяты из текущего расчёта BankML для обсуждения проекта и округлены до рубля.'],
    ['ФОТ и бюджет', 'ФОТ рассчитан по начисленным окладам и долям занятости. Бюджет работодателя указан с выбранным коэффициентом начислений.'],
    ['Параметры расчёта', 'Этот файл сохраняет текущие значения. Для пересчёта измените вводные в калькуляторе BankML и выгрузите новый файл.']
  );
  return rows;
}

function payback(months, valid) {
  if (!valid) return 'Проверьте параметры ошибок';
  return months ?? 'За 120 месяцев не достигнута';
}

function economicsRows(economics) {
  const e = economics;
  const rows = [
    ['Затраты', 'Сумма, ₽'],
    ['Команда пилота с начислениями', rubles(e.buildCost)],
    ['Доведение до эксплуатации', rubles(e.transitionCost)],
    ['Закупка (CapEx)', rubles(e.infraCapex)],
    ['Всего инвестиций на старте', rubles(e.investment)],
    [],
    ['Эксплуатация', 'Сумма, ₽/мес.'],
    ['Инфраструктура', rubles(e.infraMonthly)],
    ['Сопровождение с начислениями', rubles(e.supportMonthly)],
    ['Лицензии', rubles(e.licenses)],
    ['Всего OpEx', rubles(e.opex)],
    ['Промышленный старт от начала проекта, мес.', round2(e.productionStartMonths)],
    ['Месяцев эксплуатации из первых 36', round2(e.operationMonths36)],
    ['TCO за 36 месяцев, ₽', rubles(e.tco36)],
    [],
    ['Эффект после выхода на плановый объём', 'Значение'],
    ['Высвобождаемое время, ч/мес.', round2(e.releasedHours)],
    ['Высвобождаемое время, FTE', round2(e.releasedFte)],
    ['Оценочная стоимость времени, ₽/мес.', rubles(e.capacityValue)],
    ['Учтённая денежная экономия ФОТ, ₽/мес.', rubles(e.realizedPeople)],
    ['Прямой атрибутированный эффект, ₽/мес.', rubles(e.direct)],
    ['Снижение потерь от ошибок, ₽/мес.', rubles(e.riskBenefit)],
    ['Денежный эффект, ₽/мес.', rubles(e.monthlyBenefit)],
    ['Денежный эффект за год работы, ₽', rubles(e.annualBenefit)],
    ['Денежный эффект за год за вычетом OpEx, ₽', rubles(e.annualNet)],
    ['Денежный эффект за первые 36 месяцев, ₽', rubles(e.benefit36)],
    ['NPV за 36 месяцев, ₽', rubles(e.npv36)],
    ['ROI за 36 месяцев, %', percent(e.roi36)],
    ['Окупаемость от старта, мес.', payback(e.paybackMonths, e.valid)],
    ['Окупаемость с дисконтированием, мес.', payback(e.discountedPaybackMonths, e.valid)],
    [],
    ['Сценарии чувствительности'],
    ['Сценарий', 'TCO36, ₽', 'ROI36, %', 'NPV36, ₽', 'Окупаемость, мес.'],
    ...e.scenarios.map(scenario => [
      scenario.name, rubles(scenario.tco36), percent(scenario.roi36), rubles(scenario.npv36),
      payback(scenario.payback, e.valid)
    ]),
    [],
    ['Денежный поток по месяцам (базовый сценарий)'],
    ['Месяц', 'Инвестиции, ₽', 'Эффект, ₽', 'OpEx, ₽', 'Чистый поток, ₽', 'Накопленный поток, ₽'],
    [0, rubles(e.investment), 0, 0, rubles(-e.investment), rubles(-e.investment)],
    ...e.months.map(month => [
      month.month, 0, rubles(month.benefit), rubles(month.opex), rubles(month.net), rubles(month.cumulative)
    ]),
    [],
    ['Методика', e.note],
    ['Как рассчитан TCO', e.formulas.tco],
    ['Как рассчитан ROI', e.formulas.roi]
  ];
  if (e.overlapBlocked) rows.push(['Прямой эффект', 'Прямой эффект исключён во избежание двойного учёта потерь от ошибок.']);
  if (!e.valid) rows.push(['Проверка вводных', 'Проверьте суммы частот ложноположительных и ложноотрицательных ответов на 1 000 операций.']);
  return rows;
}

function teamRows({ pilot, transition, operations }) {
  const phases = [
    ['Пилот', pilot],
    ['Доведение до эксплуатации', transition],
    ['Эксплуатация', operations]
  ];
  return phases.flatMap(([title, phase]) => [
    [title],
    ['Роль', 'Подразделение', 'Участие', 'FTE', 'Оклад gross, ₽/мес.', 'ФОТ, ₽/мес.', 'Задачи'],
    ...phase.rows.map(role => [
      role.name, role.department, role.shared ? 'Частичная загрузка' : 'Выделен',
      round2(role.fte), rubles(role.monthlyRate), rubles(role.monthlyGross), role.work
    ]),
    ['Итого', '', '', round2(phase.fte), '', rubles(phase.monthlyGross)],
    ['Бюджет работодателя в месяц, ₽', rubles(phase.monthlyEmployer)],
    ...(phase.months ? [
      ['Длительность, мес.', round2(phase.months)],
      ['ФОТ за этап, ₽', rubles(phase.gross)],
      ['Бюджет работодателя за этап, ₽', rubles(phase.budget)]
    ] : []),
    ['Допущение', phase.assumptions],
    []
  ]);
}

function resourceRows({ resources, settings, economics }) {
  const { min, recommended } = resources;
  const rows = [
    ['Ресурс', 'Минимум под нагрузку', 'Рекомендуется с резервом'],
    ['CPU, vCPU', min.cpu, recommended.cpu],
    ['RAM, ГБ', min.ram, recommended.ram],
    ['Собственные GPU для LLM', min.llmGpu, recommended.llmGpu],
    ['Собственные GPU для ASR', min.asrGpu, recommended.asrGpu],
    ['Хранилище, ГБ', min.storageGb, recommended.storageGb],
    ['Узлы приложения', min.appNodes, recommended.appNodes],
    ['Процессы OCR', min.ocrWorkers, min.ocrWorkers ? 'Учесть обработку повторов' : 0],
    [],
    ['Контур расчёта', contours[settings.environment] || settings.environment],
    ['Основное ограничение', resources.bottleneck]
  ];
  if (settings.environment === 'cloud') rows.push(['Эквивалент GPU в облаке', resources.managedGpuEstimate]);
  if (economics) rows.push(['Оценка числа серверов', economics.servers]);
  rows.push(
    ['Допущение', 'Предварительную оценку мощности уточняют нагрузочным тестом выбранного оборудования.'],
    ['Хранилище', 'В минимуме указан логический объём, в рекомендуемой конфигурации учтён резерв копий.']
  );
  return rows;
}

function settingsRows(settings) {
  const rows = Object.entries(settings).map(([key, value]) => [
    parameterNames[key] || key, key === 'quickCashBasis' ? quickEconomicsCashLabels[value] ?? '—' : effectModes[value] ?? contours[value] ?? value
  ]);
  return [['Параметр расчёта', 'Значение'], ...rows];
}
