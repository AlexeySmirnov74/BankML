import { T } from './demo-families.mjs';

const records = {
  'transaction-fraud-scoring': [
    [{ id: 'PAY-DEMO-4', amount_rub: 3500, new_device: false, operations_10min: 1 }, .19, 'Обычная обработка', 'Повседневная операция с ранее известного устройства'],
    [{ id: 'PAY-DEMO-5', amount_rub: 30500, new_device: true, operations_10min: 4 }, .76, 'Проверить операцию', 'Несколько необычных переводов подряд. Специалист сверяет обращение клиента']
  ],
  'mule-network-detection': [
    [{ id: 'ACC-DEMO-4', incoming_partners: 5, outgoing_delay_min: 720, shared_devices: 0 }, .22, 'Обычный мониторинг', 'В показанном графе нет связи с проверяемой группой'],
    [{ id: 'ACC-DEMO-5', incoming_partners: 11, outgoing_delay_min: 42, shared_devices: 1 }, .48, 'Продолжить раздельный мониторинг', 'Одно техническое совпадение само по себе не подтверждает связь']
  ],
  'early-credit-warning': [
    [{ id: 'LOAN-DEMO-4', turnover_change_pct: -8, days_overdue: 0, limit_utilization_pct: 65 }, .33, 'Оставить в плановом мониторинге', 'Просрочки нет, использование лимита умеренное'],
    [{ id: 'LOAN-DEMO-5', turnover_change_pct: -32, days_overdue: 6, limit_utilization_pct: 96 }, .79, 'Уточнить причины просрочки', 'Снижение оборота сочетается с просрочкой и высоким использованием лимита']
  ],
  'collection-specialist-assistant': [
    [{ id: 'DEBT-DEMO-4', days_overdue: 5, debt_rub: 4650, digital_consent: false, last_contact_days: 1 }, .29, 'Проверить разрешённый канал', 'Согласия на цифровой контакт нет, предыдущее обращение было вчера'],
    [{ id: 'DEBT-DEMO-5', days_overdue: 14, debt_rub: 41600, digital_consent: true, last_contact_days: 9 }, .77, 'Предложить специалисту проверить текст напоминания', 'Канал разрешён. Перед отправкой нужно подтвердить остаток и действующие ограничения']
  ],
  'ru-sber-corporate-credit': [
    [{ id: 'APP-DEMO-54', debt_ebitda: 2, interest_coverage: 3.9, revenue_change_pct: 6 }, .35, 'Продолжить стандартный анализ', 'Финансовые показатели требуют обычной проверки по отчётности'],
    [{ id: 'APP-DEMO-55', debt_ebitda: 4.2, interest_coverage: 1.4, revenue_change_pct: -21 }, .81, 'Запросить пояснения к прогнозу денежного потока', 'Высокая долговая нагрузка сочетается с падением выручки']
  ],
  'ru-sber-business-cashback-agent': [
    [{ id: 'ORG-DEMO-54', fuel_share_pct: 11, travel_share_pct: 26, monthly_spend_rub: 93800 }, .36, 'Показать выбор категорий', 'Топливо не основная статья затрат'],
    [{ id: 'ORG-DEMO-55', fuel_share_pct: 72, travel_share_pct: 3, monthly_spend_rub: 316000 }, .79, 'Проверить условия категории «Топливо»', 'Траты компании преимущественно связаны с топливом']
  ],
  'ru-vtb-sme-credit-scoring': [
    [{ id: 'SME-DEMO-64', monthly_turnover_rub: 1810000, overdue_days: 0, debt_service_ratio: .27 }, .31, 'Продолжить рассмотрение заявки', 'Признаки не требуют приоритетной проверки. Решение проходит стандартную процедуру'],
    [{ id: 'SME-DEMO-65', monthly_turnover_rub: 960000, overdue_days: 17, debt_service_ratio: .66 }, .82, 'Передать в кредитный анализ', 'Просрочка и доля обслуживания долга требуют проверки по финансовым документам']
  ],
  'ru-vtb-crm-channel-choice': [
    [{ id: 'CLIENT-DEMO-64', push_consent: true, push_open_rate: .23, email_open_rate: .57, last_contact_days: 16 }, .37, 'Проверить доступность письма', 'Отклик на письма выше. Наличие согласия на e-mail проверяется отдельно'],
    [{ id: 'CLIENT-DEMO-65', push_consent: true, push_open_rate: .68, email_open_rate: .19, last_contact_days: 1 }, .78, 'Отложить уведомление', 'Вариант push получил высокий балл, но ещё действует интервал после предыдущего контакта']
  ],
  'ru-vtb-corporate-case-classification': [
    [{ id: 'TICKET-DEMO-64', text: 'Пришлите справку об открытых расчётных счетах', payment_terms: 0, document_terms: 2 }, .14, 'Передать специалисту по документам', 'Клиент запрашивает справку по счетам'],
    [{ id: 'TICKET-DEMO-65', text: 'Перевод на оплату аренды отмечен как отклонённый', payment_terms: 3, document_terms: 0 }, .82, 'Передать в очередь платежей', 'Нужно уточнить причину отклонения перевода']
  ],
  'ru-tbank-transaction-antifraud': [
    [{ id: 'PAY-DEMO-74', amount_rub: 5600, new_payee: false, usual_amount_rub: 6200 }, .28, 'Продолжить штатную обработку', 'Сумма и получатель сопоставимы с предыдущими операциями'],
    [{ id: 'PAY-DEMO-75', amount_rub: 68200, new_payee: true, usual_amount_rub: 5800 }, .78, 'Передать на проверку', 'Дополнительная сверка нужна по необычной сумме и новому получателю']
  ],
  'ru-alfa-retail-credit-scoring': [
    [{ id: 'APP-DEMO-74', income_rub: 96500, monthly_debt_rub: 24900, employment_months: 23 }, .35, 'Обычная проверка заявки', 'Подтверждённый доход и занятость рассматриваются по стандартной политике'],
    [{ id: 'APP-DEMO-75', income_rub: 79000, monthly_debt_rub: 49300, employment_months: 7 }, .81, 'Проверить расчёт обязательств', 'Значительная часть дохода приходится на действующие платежи']
  ],
  'ru-alfa-transaction-antifraud': [
    [{ id: 'PAY-DEMO-84', amount_rub: 2350, failed_attempts_5min: 0, recipient_age_days: 250 }, .18, 'Продолжить штатную обработку', 'Известный получатель и согласующаяся с историей операция'],
    [{ id: 'PAY-DEMO-85', amount_rub: 49500, failed_attempts_5min: 4, recipient_age_days: 0 }, .77, 'Проверить обращение', 'По операции с новым получателем нужен дополнительный контроль']
  ],
  'ru-gazprombank-pos-recommendations': [
    [{ id: 'CLIENT-DEMO-94', grocery_share_pct: 19, travel_share_pct: 6, card_months: 3 }, .31, 'Оставить открытый список категорий', 'История короткая, покупки распределены по нескольким категориям'],
    [{ id: 'CLIENT-DEMO-95', grocery_share_pct: 69, travel_share_pct: 2, card_months: 20 }, .78, 'Показать вариант «Продукты»', 'Категория преобладает в подтверждённой истории. Выбор остаётся за клиентом']
  ],
  'ru-gazprombank-collection-next-action': [
    [{ id: 'DEBT-DEMO-94', days_overdue: 7, promise_kept_before: true, contact_allowed: false, last_contact_days: 3 }, .43, 'Запретить исходящий контакт и сверить правила', 'По этому сценарию контакт не разрешён'],
    [{ id: 'DEBT-DEMO-95', days_overdue: 18, promise_kept_before: true, contact_allowed: true, last_contact_days: 11 }, .8, 'Передать карточку специалисту', 'Можно рассмотреть согласованное напоминание после проверки ограничений']
  ],
  'ru-rshb-corporate-cvm': [
    [{ id: 'ORG-DEMO-94', payroll_employees: 165, payroll_product: false, marketing_consent: false }, .83, 'Исключить из рассылки', 'Высокий балл не отменяет отсутствие согласия'],
    [{ id: 'ORG-DEMO-95', payroll_employees: 42, payroll_product: false, marketing_consent: true }, .72, 'Включить в список для менеджера', 'Есть потенциальная потребность и разрешение на контакт']
  ],
  'ru-mkb-retail-credit-scoring': [
    [{ id: 'APP-DEMO-114', income_rub: 113000, obligations_rub: 28000, past_overdue_days: 0 }, .28, 'Стандартное рассмотрение', 'Подтверждённая история позволяет пройти обычный маршрут'],
    [{ id: 'APP-DEMO-115', income_rub: 81000, obligations_rub: 49500, past_overdue_days: 25 }, .83, 'Передать профильному специалисту', 'Требуется сверка действующих обязательств и истории просрочек']
  ],
  'ru-sovcombank-guarantee-scoring': [
    [{ id: 'GUARANTEE-DEMO-124', contract_amount_rub: 3100000, own_funds_rub: 2600000, completed_contracts: 11 }, .3, 'Проверить по стандартному маршруту', 'Есть история исполненных контрактов для сверки'],
    [{ id: 'GUARANTEE-DEMO-125', contract_amount_rub: 8400000, own_funds_rub: 810000, completed_contracts: 2 }, .8, 'Запросить договоры и сведения о финансировании', 'Масштаб контракта существенно выше собственных средств']
  ],
  'ru-tochka-chat-sentiment': [
    [{ id: 'CHAT-DEMO-154', text: 'Подскажите, когда зачислится перевод от контрагента?', repeat_requests: 0, negative_terms: 0 }, .18, 'Оставить в стандартном диалоге', 'Первый нейтральный запрос о статусе перевода'],
    [{ id: 'CHAT-DEMO-155', text: 'Уже второй день пишу по ошибке, а выписка всё ещё недоступна', repeat_requests: 3, negative_terms: 2 }, .8, 'Предложить эскалацию', 'Повторные обращения и выраженное недовольство. Старший специалист сверяет историю']
  ],
  'ru-tochka-tax-account-block-risk': [
    [{ id: 'ORG-DEMO-154', unresolved_notices: 1, notice_age_days: 1, reporting_missing: false }, .27, 'Показать обычное уведомление', 'Свежее уведомление требует чтения, признака пропуска отчётности нет'],
    [{ id: 'ORG-DEMO-155', unresolved_notices: 3, notice_age_days: 16, reporting_missing: true }, .82, 'Сверить уведомления с бухгалтером', 'Есть старые необработанные уведомления. Статус счёта нужно проверить отдельно']
  ],
  'ru-alfa-resume-vacancy-matching': [
    [{ id: 'CV-DEMO-84', sql_years: 5, python_years: 4, banking_years: 0, required_skill_match: .92 }, .91, 'Поставить первым на просмотр', 'Совпадают обязательные технические навыки. Предыдущий опыт в банке не обязателен'],
    [{ id: 'CV-DEMO-85', sql_years: 2, python_years: 0, banking_years: 1, required_skill_match: .55 }, .46, 'Уточнить наличие Python', 'В описании подтверждён SQL, но обязательный Python не указан']
  ],
  'ru-otp-recruitment-resume-search': [
    [{ id: 'CV-DEMO-144', sql_years: 6, etl_years: 5, airflow_experience: true }, .9, 'Поставить первым на просмотр', 'Подтверждён опыт построения ETL и оркестрации в Airflow'],
    [{ id: 'CV-DEMO-145', sql_years: 3, etl_years: 1, airflow_experience: false }, .42, 'Уточнить опыт оркестрации', 'Есть SQL и базовый ETL. Практика с Airflow не указана']
  ]
};

const workflowOwners = {
  'spending-classification': 'Владелец аналитики расходов',
  'transaction-fraud-scoring': 'Специалист антифрода',
  'mule-network-detection': 'Аналитик финансового мониторинга',
  'early-credit-warning': 'Риск-менеджер',
  'collection-specialist-assistant': 'Специалист урегулирования',
  'ru-sber-corporate-credit': 'Кредитный аналитик',
  'ru-sber-business-cashback-agent': 'Менеджер программы лояльности',
  'ru-vtb-sme-credit-scoring': 'Кредитный аналитик',
  'ru-vtb-crm-channel-choice': 'Менеджер кампании',
  'ru-vtb-corporate-case-classification': 'Координатор поддержки',
  'ru-tbank-transaction-antifraud': 'Специалист антифрода',
  'ru-alfa-retail-credit-scoring': 'Кредитный специалист',
  'ru-alfa-transaction-antifraud': 'Специалист антифрода',
  'ru-alfa-resume-vacancy-matching': 'Рекрутер',
  'ru-gazprombank-pos-recommendations': 'Менеджер программы лояльности',
  'ru-gazprombank-collection-next-action': 'Специалист урегулирования',
  'ru-rshb-corporate-cvm': 'Менеджер МСП',
  'ru-mkb-retail-credit-scoring': 'Кредитный специалист',
  'ru-sovcombank-guarantee-scoring': 'Аналитик гарантий',
  'ru-otp-recruitment-resume-search': 'Рекрутер',
  'ru-tochka-chat-sentiment': 'Координатор поддержки',
  'ru-tochka-tax-account-block-risk': 'Менеджер сервиса для бизнеса'
};

const columnLabels = {
  as_of: 'Дата среза', available_as_of: 'Факт доступен с', feature_as_of: 'Признаки актуальны на',
  observed_at: 'Дата закрытия факта', label_meaning: 'Смысл метки', rank: 'Место в выдаче', group_id: 'Группа для проверки',
  estimate: 'Оценка', absolute_error: 'Абсолютная ошибка', baseline: 'Наивный прогноз', baseline_error: 'Ошибка наивного прогноза',
  account: 'Счёт', missing: 'Факт отсутствует', peers_count: 'Участников группы', difference_pct: 'Отклонение, %',
  turnover_mln_rub: 'Оборот, млн ₽', median_turnover_mln_rub: 'Медианный оборот, млн ₽', action: 'Действие',
  amount_rub: 'Сумма, ₽', future_outcome_used: 'Использован будущий результат',
  query_id: 'Вакансия', candidate_id: 'Кандидат', object_profile: 'Тип объекта',
  status: 'Состояние', adjustment: 'Условие сценария', reference_category: 'Эталонная категория'
};

function artifact(demo, id) {
  return demo.artifacts.find(item => item.id === id);
}

function replaceRows(demo, id, rows, { title, note } = {}) {
  const previous = artifact(demo, id);
  const table = T(id, title ?? previous.title, rows, note ?? previous.note);
  for (const column of table.columns) {
    if (columnLabels[column.key]) column.label = columnLabels[column.key];
  }
  demo.artifacts[demo.artifacts.indexOf(previous)] = table;
}

function liveEvents(demo, rows) {
  const events = rows.map((row, index) => ({ ...row, event_at: `2026-11-${21 + index}` }));
  replaceRows(demo, 'events', events);
  replaceRows(demo, 'features', events.map(row => ({ ...row, feature_as_of: row.event_at, future_outcome_used: false })));
  const old = artifact(demo, 'split').rows;
  replaceRows(demo, 'split', [...old, {
    split: 'Новые наблюдения', period: '2026-11-21 — 2026-11-25', purpose: 'Пять предметных примеров применения после тестового окна'
  }], { note: 'Строки обозначают разные части данных. Пять новых событий не входят в отложенную выборку.' });
  return events;
}

function publishGraphQueue(demo, examples) {
  const old = artifact(demo, 'result').rows;
  const queue = examples.map(row => {
    const grouped = old.find(existing => existing.account === row.id);
    return grouped ? { ...grouped, score: row.score, owner: workflowOwners[demo.id] } : {
      group_id: null, account: row.id, action: row.action, reason: row.reason, score: row.score, owner: workflowOwners[demo.id]
    };
  });
  replaceRows(demo, 'result', queue, { title: 'Счета с группой проверки или обычным маршрутом' });
  const edges = artifact(demo, 'edges').rows;
  replaceRows(demo, 'edges', [
    ...edges,
    { from: 'ACC-DEMO-4', to: 'SHOP-DEMO-2', kind: 'Оплата услуг', amount_rub: 6400 },
    { from: 'DEVICE-DEMO-2', to: 'ACC-DEMO-5', kind: 'Устройство', amount_rub: 0 }
  ]);
}

function expandBinary(demo) {
  const extra = records[demo.id];
  const original = artifact(demo, 'scored').rows;
  const events = liveEvents(demo, [
    ...artifact(demo, 'events').rows,
    ...extra.map(([row]) => row)
  ]);
  const model = artifact(demo, 'model').rows[0];
  const examples = events.map((row, index) => {
    const [score, action, reason] = index < original.length
      ? [original[index].score, original[index].action, original[index].reason]
      : extra[index - original.length].slice(1);
    return { ...row, score, action, reason };
  });
  replaceRows(demo, 'scored', examples);
  if (demo.id === 'mule-network-detection') publishGraphQueue(demo, examples);
  else {
    const old = artifact(demo, 'result').rows[0];
    replaceRows(demo, 'result', examples.map(({ id, event_at, action, score, reason }) => ({
      id, event_at, action, score, reason, owner: workflowOwners[demo.id], decision: old.decision
    })));
  }
  const holdout = artifact(demo, 'holdout').rows;
  replaceRows(demo, 'holdout', holdout.map((item, index) => ({
    ...item, event_at: `2026-11-${String(1 + index).padStart(2, '0')}`,
    label_meaning: item.label ? 'Целевое событие подтверждено' : 'Целевое событие не подтверждено'
  })), {
    note: `Целевое событие: ${model.target}. 20 заданных учебных пар «оценка — эталон». Метка фиксируется после согласованного окна наблюдения.`
  });
  const split = artifact(demo, 'split').rows.map((row, index) => index === 2 ? { ...row, period: '2026-11-01 — 2026-11-20' } : row);
  replaceRows(demo, 'split', split);
}

function expandSpending(demo) {
  const first = artifact(demo, 'events').rows;
  const events = liveEvents(demo, [
    ...first,
    { id: 'PAY-DEMO-4', merchant: 'Городской транспорт', mcc: 4111, amount_rub: 73, repeat_months: 0 },
    { id: 'PAY-DEMO-5', merchant: 'Кофейня «Переулок»', mcc: 5812, amount_rub: 680, repeat_months: 0 }
  ]);
  const predicted = [
    ...artifact(demo, 'scored').rows,
    { id: events[3].id, category: 'Транспорт', recurring: false, source: 'MCC 4111 и описание поездки' },
    { id: events[4].id, category: 'Кафе и рестораны', recurring: false, source: 'MCC 5812 и название предприятия' }
  ];
  replaceRows(demo, 'scored', predicted.map((row, index) => ({ ...row, event_at: events[index].event_at })));
  const actions = [
    ...artifact(demo, 'result').rows.map(row => row.action),
    'Включить в транспортные расходы',
    'Включить в расходы на кафе'
  ];
  replaceRows(demo, 'result', predicted.map(({ id, category, recurring }, index) => ({
    id, event_at: events[index].event_at, category, amount_rub: events[index].amount_rub, recurring, action: actions[index]
  })));
  const labels = ['Переводы', 'Цифровые сервисы', 'Транспорт', 'Кафе и рестораны'];
  const holdout = artifact(demo, 'holdout').rows.map((item, index) => ({
    ...item, event_at: `2026-11-${String(1 + index).padStart(2, '0')}`, reference_category: item.label ? 'Продукты' : labels[(index + Math.floor(index / 4)) % labels.length]
  }));
  replaceRows(demo, 'holdout', holdout, { note: '20 заданных записей для проверки «Продукты» против остальных категорий. Регулярность оценивается отдельно.' });
  replaceRows(demo, 'model', artifact(demo, 'model').rows.map(row => ({ ...row, test_scope: 'Продукты против остальных категорий' })));
  const split = artifact(demo, 'split').rows.map((row, index) => index === 2 ? { ...row, period: '2026-11-01 — 2026-11-20' } : row);
  replaceRows(demo, 'split', split);
  demo.outcome = 'Пять операций получили категории. Оплата музыкального сервиса отмечена как возможный регулярный платёж.';
  demo.stages[3].description = 'Сверяем категорию «Продукты» с эталоном на 20 отложенных записях. Остальные категории входят в отрицательный класс.';
  demo.stages[4].description = 'Классифицируем пять операций. Повторяемость суммы и получателя используется для отдельной подсказки о подписке.';
}

function expandRanking(demo) {
  const added = records[demo.id];
  const query = demo.id === 'ru-alfa-resume-vacancy-matching' ? 'VACANCY-DEMO-R81' : 'VACANCY-DEMO-R141';
  const original = artifact(demo, 'scored').rows;
  const events = liveEvents(demo, [
    ...artifact(demo, 'events').rows,
    ...added.map(([row]) => row)
  ].map(row => ({ ...row, query_id: query })));
  const ranked = events.map(row => {
    const previous = original.find(item => item.id === row.id);
    if (previous) return { ...row, score: previous.score, action: previous.action, reason: previous.reason };
    const [, score, action, reason] = added.find(([event]) => event.id === row.id);
    return { ...row, score, action, reason };
  }).sort((a, b) => b.score - a.score).map((row, index) => ({ rank: index + 1, ...row }));
  replaceRows(demo, 'scored', ranked);
  replaceRows(demo, 'result', ranked.map(({ rank, query_id, id, action, score, reason }) => ({
    rank, query_id, id, action, score, reason, owner: workflowOwners[demo.id]
  })));
  replaceRows(demo, 'model', artifact(demo, 'model').rows.map(({ threshold, ...row }) => ({
    ...row, ordering: 'Пары для одной вакансии по убыванию оценки'
  })));
  const split = artifact(demo, 'split').rows.map((row, index) => index === 1
    ? { ...row, purpose: 'Подбор параметров ранжирования до просмотра теста' }
    : index === 2 ? { ...row, period: '2026-11-01 — 2026-11-20', purpose: 'Пять независимых вакансий, 20 размеченных пар' }
      : row);
  replaceRows(demo, 'split', split);
  demo.outcome = `Рекрутер получил пять резюме по одной вакансии. Первым показан кандидат ${ranked[0].id}: ${ranked[0].reason}`;
  demo.stages[1].description = 'Разделяем вакансии и кандидатов между частями. Пять новых резюме показаны для отдельной вакансии.';
  demo.stages[1].check = 'Вакансия и повторяющиеся или связанные резюме не должны пересекать части выборки.';
  demo.stages[4].description = 'Сортируем пять резюме по баллу внутри вакансии и показываем совпадающие требования.';
  demo.stages[5].check = 'Рекрутер сверяет основание выдачи и подтверждает следующий шаг самостоятельно.';
}

const forecastExamples = {
  'corporate-cash-flow-forecast': {
    spring: [11, 12, 12], summer: [13, 14, 14.5], owner: 'Казначей',
    plans: [
      [18.5, 'Включить подтверждённые отгрузки начала года', 'Сверить календарь крупных поступлений после праздников'],
      [17.8, 'Учесть график закупок сырья', 'Проверить достаточность резерва для поставщиков'],
      [20.1, 'Учесть ожидаемое закрытие квартальных счетов', 'Проверить даты оплаты крупнейших договоров'],
      [18.3, 'Проверить авансы по новым контрактам', 'Обновить план платежей после сверки авансов']
    ]
  },
  'ru-sber-macrodata-tracker': {
    spring: [98, 99, 99.5], summer: [101, 102, 102.5], owner: 'Макроаналитик',
    decemberAction: 'Проверить возможное снижение индекса со 108 до 107 пунктов с учётом сезонности.',
    plans: [
      [106.5, 'Учесть короткий рабочий январь', 'Отделить изменение индекса от эффекта календаря'],
      [107.8, 'Сохранить сопоставимую базу индекса', 'Обновить расчёт после выхода февральского факта'],
      [109.3, 'Учесть ожидаемый рост показателя к концу квартала', 'Сверить рост с другими агрегированными источниками'],
      [109.8, 'Проверить вес групп после закрытия квартала', 'Сверить состав индекса с мартовской методикой']
    ]
  },
  'ru-vtb-branch-profitability': {
    spring: [.91, 1.02, 1.11], summer: [1.24, 1.18, 1.22], owner: 'Руководитель розничной сети',
    plans: [
      [1.34, 'Учесть сокращённый рабочий календарь', 'Сверить график смен и прогноз операционных затрат'],
      [1.49, 'Сверить плановые затраты на обслуживание касс', 'Оценить потребность в отдельной смене на пиковые дни'],
      [1.62, 'Учесть квартальную нагрузку на обслуживание', 'Сопоставить затраты с доступными часами специалистов'],
      [1.57, 'Учесть обновление условий аренды', 'Пересчитать результат после подтверждения условий аренды']
    ]
  },
  'ru-vtb-savings-forecast': {
    spring: [115, 118, 117], summer: [122, 123, 126], owner: 'Владелец сберегательного продукта',
    plans: [
      [139, 'Учесть январские погашения вкладов', 'Сверить ближайшие сроки погашений и спрос на продление'],
      [142, 'Учесть подтверждённую кампанию по сбережениям', 'Проверить отклик в контрольной группе'],
      [147, 'Учесть ожидаемые пополнения в конце квартала', 'Обсудить диапазон со специалистами по ликвидности'],
      [145, 'Учесть срок окончания мартовской кампании', 'Актуализировать прогноз после замера мартовского факта']
    ]
  }
};

function nextMonth(period) {
  const date = new Date(`${period}-01T00:00:00Z`);
  date.setUTCMonth(date.getUTCMonth() + 1);
  return date.toISOString().slice(0, 7);
}

function formatNumber(number) {
  return String(number).replace('.', ',');
}

function averageError(rows, key) {
  const values = rows.map(row => row[key]);
  return {
    value: +(values.reduce((sum, value) => sum + value, 0) / values.length).toFixed(2),
    formula: `(${values.map(formatNumber).join(' + ')}) / ${values.length}`
  };
}

function expandForecast(demo) {
  const settings = forecastExamples[demo.id];
  const original = artifact(demo, 'history').rows;
  const { unit, segment } = original[0];
  const history = [
    ...settings.spring.map((actual, index) => ({ period: `2026-0${index + 3}`, segment, actual, unit })),
    ...original
  ].map((row, index) => ({
    ...row, split: index < 3 ? 'Более ранняя история' : index === 3 ? 'Валидационное окно' : 'Отложенная проверка'
  }));
  const backtestForecasts = [
    ...settings.summer,
    ...artifact(demo, 'backtest').rows.map(row => row.forecast)
  ];
  const backtest = history.slice(-5).map((row, index) => {
    const baseline = history[index + history.length - 6].actual;
    const forecast = backtestForecasts[index];
    return {
      period: row.period, as_of: `${row.period}-03`, observed_at: `${nextMonth(row.period)}-02`,
      actual: row.actual, forecast, absolute_error: +Math.abs(row.actual - forecast).toFixed(2),
      baseline, baseline_error: +Math.abs(row.actual - baseline).toFixed(2), unit
    };
  });
  const first = artifact(demo, 'future').rows[0];
  const firstAction = settings.decemberAction ?? artifact(demo, 'result').rows[0].action;
  const actions = [firstAction, ...settings.plans.map(([, , action]) => action)];
  demo.outcome = firstAction;
  const future = [{ ...first, adjustment: 'Ближайший период с актуальными на дату среза предположениями' }];
  for (const [forecast, adjustment] of settings.plans) {
    future.push({
      ...first, period: nextMonth(future.at(-1).period), forecast, adjustment,
      lower: +(forecast * .85).toFixed(2), upper: +(forecast * 1.15).toFixed(2)
    });
  }
  replaceRows(demo, 'history', history);
  replaceRows(demo, 'prepared', history.map(row => ({ ...row, missing: false, available_as_of: `${nextMonth(row.period)}-02` })));
  replaceRows(demo, 'split', history.map(({ period, split }) => ({ period, split })));
  replaceRows(demo, 'backtest', backtest, { note: 'Прогноз фиксируется 3-го числа. Наивная база — факт предыдущего месяца, доступный со 2-го числа.' });
  replaceRows(demo, 'future', future, { title: 'Пятимесячный учебный сценарий прогноза' });
  replaceRows(demo, 'result', future.map(({ period, as_of, segment, forecast }, index) => ({
    period, as_of, segment, forecast, unit, action: actions[index], owner: settings.owner,
    limitation: 'Сверить предположения с доступными данными перед решением'
  })));
  const metric = demo.metrics[0];
  demo.metrics = [
    { ...metric, ...averageError(backtest, 'absolute_error'), method: 'MAE на пяти отложенных периодах. Прогнозные числа заданы для иллюстрации.' },
    { ...metric, ...averageError(backtest, 'baseline_error'), name: 'MAE наивной базы',
      target: 'Ориентир для сравнения на тех же периодах', method: 'Для месяца используется последнее известное фактическое значение.' }
  ];
  demo.validation = 'Девять вымышленных исторических месяцев, пять учебных проверок и пять месяцев планового сценария. Прогнозные значения заданы вручную. Для пилота нужны более длинная история, перекатные окна и контроль сезонности.';
  demo.stages[2].description = 'Сверяем пять заданных прогнозов с фактом и с прогнозом по последнему доступному месяцу.';
  demo.stages[2].exception = 'При короткой или несопоставимой истории переносим проверку до накопления ряда.';
  demo.stages[3].description = 'Показываем сценарий на пять месяцев с диапазонами и предположениями, известными на дату среза.';
  demo.stages[4].description = 'Для каждого месяца указываем действие владельца показателя и предположение, которое нужно перепроверить.';
}

const regressions = {
  'ru-rshb-atm-location': {
    owner: 'Аналитик банкоматной сети',
    rows: [
      { id: 'LOCATION-DEMO-4', footfall_day: 1400, nearest_atm_m: 460, rent_rub_month: 21000, operations_month: 1580 },
      { id: 'LOCATION-DEMO-5', footfall_day: 980, nearest_atm_m: 1700, rent_rub_month: 26000, operations_month: 1260 }
    ],
    estimates: [1490, 1350],
    profiles: ['Торговый центр, зона входа', 'Отделение, рядом действующий банкомат', 'Транспортный узел', 'Продуктовый магазин', 'Районный центр услуг'],
    checks: [
      'Сверить недельный трафик и расходы на инкассацию', 'Проверить пересечение с ближайшим банкоматом',
      'Оценить часы доступа и нагрузку по выходным', 'Проверить место установки и доступность кассет',
      'Сравнить экономику с расходами на выезды и обслуживание'
    ],
    actions: [
      'Рассчитать экономику локации и проверить маршрут инкассации', 'Сравнить со сценарием без нового банкомата',
      'Обсудить условия аренды и рабочий график', 'Подготовить расчёт для точки в торговом зале',
      'Передать в план выездной проверки'
    ]
  },
  'ru-raiffeisen-collateral-valuation': {
    owner: 'Оценщик залога',
    rows: [
      { id: 'PROPERTY-DEMO-4', area_sqm: 76, location: 'Жилой квартал', condition: 'Хорошее', transaction_price_mln_rub: 9.2 },
      { id: 'PROPERTY-DEMO-5', area_sqm: 210, location: 'Промышленная зона', condition: 'Удовлетворительное', transaction_price_mln_rub: 13.4 }
    ],
    estimates: [9.6, 12.7],
    profiles: ['Торговое помещение', 'Помещение под услуги', 'Офисный блок', 'Помещение на первом этаже', 'Складское помещение'],
    checks: [
      'Проверить сделки по торговым объектам той же зоны', 'Проверить обоснованность поправки на ремонт',
      'Сверить площадь и класс объекта', 'Проверить отдельный вход и сопоставимость района',
      'Уточнить состояние склада и подобрать профильные аналоги'
    ],
    actions: [
      'Передать ориентир на сверку оценщику', 'Запросить документы о состоянии помещения',
      'Сопоставить с независимой стоимостью аналогов', 'Уточнить характеристики первого этажа',
      'Обсудить разницу в оценке склада с профильным специалистом'
    ]
  }
};

function expandRegression(demo) {
  const settings = regressions[demo.id];
  const original = artifact(demo, 'objects').rows;
  const target = artifact(demo, 'model').rows[0].target;
  const unit = artifact(demo, 'result').rows[0].unit;
  const estimates = [...artifact(demo, 'holdout').rows.map(row => row.prediction), ...settings.estimates];
  const objects = [...original, ...settings.rows].map((row, index) => ({
    ...row, object_profile: settings.profiles[index], as_of: `2026-09-${11 + 3 * index}`, observed_at: `2026-10-${12 + 3 * index}`
  }));
  replaceRows(demo, 'objects', objects, { note: 'Два момента показаны отдельно: дата оценки и дата, когда стал известен итог.' });
  const features = objects.map(({ [target]: actual, observed_at, ...row }) => ({ ...row, missing_critical: false }));
  replaceRows(demo, 'features', features);
  const split = artifact(demo, 'split').rows;
  replaceRows(demo, 'split', split.map((row, index) => index === 2
    ? { ...row, rule: 'Пять учебных объектов с известными результатами. Точность на реальном портфеле проверяется отдельно.' }
    : row));
  const holdout = objects.map((row, index) => ({
    id: row.id, as_of: row.as_of, observed_at: row.observed_at, actual: row[target],
    prediction: estimates[index], absolute_error: +Math.abs(row[target] - estimates[index]).toFixed(2), unit
  }));
  replaceRows(demo, 'holdout', holdout);
  replaceRows(demo, 'errors', holdout.map(({ id, actual, prediction, absolute_error }) => ({
    id, actual, prediction, absolute_error, unit,
    deviation: prediction > actual ? 'Завышение' : prediction < actual ? 'Занижение' : 'Совпадение'
  })));
  replaceRows(demo, 'review', holdout.map(({ id, absolute_error }, index) => ({
    id, check: settings.checks[index], absolute_error, unit, result: 'Ждёт сверки со специалистом'
  })));
  replaceRows(demo, 'result', holdout.map(({ id, as_of, prediction }, index) => ({
    id, as_of, estimate: prediction, unit, action: settings.actions[index], owner: settings.owner
  })));
  demo.metrics[0] = {
    ...demo.metrics[0], ...averageError(holdout, 'absolute_error'), unit,
    method: 'Средняя абсолютная ошибка по пяти объектам. Оценки заданы вручную и сверены с учебными эталонами.'
  };
  demo.validation = 'Пять синтетических объектов показывают расчёт отклонений. Модель не обучалась. Перед запуском нужна независимая выборка с временным разделением и анализом ошибок по сегментам.';
  demo.stages[3].exception = 'Результаты по пяти объектам не используют как основание для выпуска модели.';
  demo.stages[4].description = 'Для каждого объекта указываем следующий контроль с учётом его характеристик и отклонения.';
}

function expandComparison(demo) {
  const original = artifact(demo, 'company').rows[0];
  const peer = artifact(demo, 'peers').rows[0];
  const months = [
    ['2026-11', 3, 42, 2.8, 2.2, 3.4, 'Разбить разницу по числу заказов и среднему чеку'],
    ['2026-10', 2.7, 42, 2.72, 2.17, 3.3, 'Проверить динамику относительно октября прошлого года'],
    ['2026-09', 2.57, 41, 2.65, 2.11, 3.15, 'Сверить долю заказов в зале и доставки'],
    ['2026-08', 2.42, 40, 2.51, 2.02, 3.08, 'Проверить, менялся ли график работы в августе'],
    ['2026-07', 2.66, 39, 2.49, 1.98, 3.02, 'Проверить, повлияли ли разовые заказы на оборот']
  ];
  const company = months.map(([period, turnover_mln_rub]) => ({ ...original, period, turnover_mln_rub }));
  const peers = months.map(([period, , companies, median_turnover_mln_rub, p25, p75]) => ({
    ...peer, period, companies, median_turnover_mln_rub, p25, p75
  }));
  const comparison = months.map(([period, company, peers_count, median]) => ({
    id: original.id, period, company, median, difference: +(company - median).toFixed(2),
    difference_pct: +((company - median) / median * 100).toFixed(1), unit: 'млн ₽', peers_count
  }));
  replaceRows(demo, 'company', company);
  replaceRows(demo, 'peers', peers, { note: 'Показаны только анонимные сводные показатели сопоставимых кафе по месяцам.' });
  replaceRows(demo, 'comparison', comparison);
  replaceRows(demo, 'limits', comparison.map(({ period, peers_count }) => ({
    period, peers_count, check: 'Отрасль, масштаб и география совпадают. Учебный порог публикации — 30 компаний',
    result: peers_count >= 30 ? 'Доступен только агрегат группы' : 'Агрегат скрыт'
  })));
  replaceRows(demo, 'result', comparison.map(({ id, period, difference_pct }, index) => ({
    id, period, difference_pct, action: months[index][6], status: 'Вопрос для разбора предпринимателем'
  })));
  demo.stages[1].description = 'За каждый месяц оборот сравнивается с медианой сопоставимых кафе за тот же месяц.';
  demo.stages[3].description = 'Показываем динамику за пять месяцев и вопрос для проверки по каждому отклонению.';
  demo.metrics[0].name = 'Ноябрьское отклонение от медианы';
}

export function expandStatisticalRecords(demo) {
  if (demo.analogApproach) return;
  switch (demo.family) {
    case 'ML-модель': expandBinary(demo); break;
    case 'ML-классификация': expandSpending(demo); break;
    case 'ML-ранжирование': expandRanking(demo); break;
    case 'ML-регрессия': expandRegression(demo); break;
    case 'Прогноз и аналитика': expandForecast(demo); break;
    case 'Сравнительная аналитика': expandComparison(demo); break;
  }
}
