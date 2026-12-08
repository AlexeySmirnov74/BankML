const formatNumber = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 });
const creditStatements = [
  {
    period: 2025, unit: 'тыс. ₽', page: 2, pages: 4,
    revenue: 128040, expenses: 99870, profit: 28170,
    check: 'Сверка прибыли от продаж', result: '128 040 − 99 870 = 28 170',
    action: 'Сверить строки со сканом', checkedField: 'Прибыль от продаж', checkedValue: 28170,
    review: 'Подтверждена сверка со сканом', verification: 'Суммы сверены', status: 'Принято витриной'
  },
  {
    period: 2025, unit: 'тыс. ₽', page: 1, pages: 2,
    revenue: 53810, scannedRevenue: 53310, expenses: 41750, profit: 12060,
    check: 'Арифметика и читаемость строки 2110', result: 'OCR: 53 310 − 41 750 = 11 560. В строке прибыли указано 12 060.',
    action: 'Направить реквизит на проверку', checkedField: 'Выручка', checkedValue: 53810,
    review: 'Вручную исправлена цифра в выручке по изображению', verification: 'Выручка исправлена, арифметика сходится', status: 'Принято витриной'
  },
  {
    period: 2024, unit: 'тыс. ₽', page: 2, pages: 3,
    revenue: null, expenses: 31560, profit: 8820,
    check: 'Полнота строки 2110', result: 'Правая часть строки с суммой выручки обрезана',
    action: 'Запросить полный скан страницы', checkedField: 'Выручка', checkedValue: null,
    review: 'Открыт запрос на повторную загрузку страницы', verification: 'Сверка приостановлена до получения полного скана', status: 'Передача приостановлена', blocked: true
  },
  {
    period: 2025, unit: 'млн ₽', page: 3, pages: 4,
    revenue: 86.4, expenses: 64.8, profit: 21.6,
    check: 'Единица представления и арифметика', result: 'Единица подтверждена заголовком: 86,4 − 64,8 = 21,6 млн ₽',
    action: 'Сохранить единицу из отчёта', checkedField: 'Прибыль от продаж', checkedValue: 21.6,
    review: 'Подтверждены расчёт и единица «млн ₽»', verification: 'Суммы сверены в исходной единице', status: 'Принято витриной'
  },
  {
    period: 2025, unit: 'тыс. ₽', page: 2, pages: 3,
    revenue: 98500, expenses: 82430, profit: 16017,
    check: 'Арифметика по подписанному отчёту', result: '98 500 − 82 430 = 16 070. В отчёте указано 16 017.',
    action: 'Запросить исправленный отчёт', checkedField: 'Прибыль от продаж', checkedValue: 16017,
    review: 'Отличие подтверждено по файлу, требуется уточнение от заявителя', verification: 'Арифметическое расхождение в документе', status: 'Передача приостановлена', blocked: true
  }
];

function financialText(row, revenue) {
  return [`Отчёт за ${row.period} год, единица: ${row.unit}.`,
    '2110 Выручка — ' + (revenue === null ? '[сумма вне кадра]' : formatNumber.format(revenue)),
    'Расходы по продажам — ' + formatNumber.format(row.expenses),
    '2200 Прибыль от продаж — ' + formatNumber.format(row.profit)].join('\n');
}

function creditArtifacts(row, index) {
  const file = `финрез_${row.period}_${index + 1}.pdf`;
  const documentId = `doc_fin_${index + 1}`;
  const source = `${documentId}, стр. ${row.page}`;
  const capturedAt = `2026-10-${String(index + 12)}T09:15:00+05:00`;
  const reviewedAt = `2026-10-${String(index + 12)}T10:20:00+05:00`;
  const scannedRevenue = row.scannedRevenue ?? row.revenue;
  const text = { document_id: documentId, page: row.page, block: 'Прибыль от продаж' };
  return {
    files: { document_id: documentId, file_name: file, document_type: 'Отчёт о финансовых результатах', captured_at: capturedAt, pages: row.pages },
    original: { ...text, text: financialText(row, row.revenue) },
    ocr: { ...text, text: financialText(row, scannedRevenue) },
    fields: {
      document_id: documentId, period: row.period, unit: row.unit, revenue: scannedRevenue, expenses: row.expenses,
      profit: row.profit, source, needs_review: row.blocked || scannedRevenue !== row.revenue
    },
    checks: { document_id: documentId, check: row.check, result: row.result, action: row.action },
    review: {
      document_id: documentId, checked_field: row.checkedField, checked_value: row.checkedValue, action: row.review,
      owner: 'Кредитный специалист', reviewed_at: reviewedAt
    },
    result: {
      document_id: documentId, period: row.period, unit: row.unit, revenue: row.blocked ? null : row.revenue,
      expenses: row.blocked ? null : row.expenses, profit: row.blocked ? null : row.profit,
      verification: row.verification, reviewed_at: reviewedAt, source, sync_status: row.status
    }
  };
}

const paymentCases = [
  {
    sender: 'ООО «Меридиан-Снаб»', senderCity: 'Пермь', recipient: 'ООО «Техпаритет»', recipientCity: 'Киров',
    purpose: 'Оплата по счёту за подшипники. Частичная поставка.',
    check: 'Сверка сторон платежа и городов', result: 'Все сущности совпадают с заголовком поручения',
    decision: 'Принять классификацию сущностей без исправлений'
  },
  {
    sender: 'ООО «Донкомплект»', senderCity: 'Ростов-на-Дону', recipient: 'ООО «Юг-Транспорт»', recipientCity: 'Таганрог',
    purpose: 'Оплата перевозки оборудования по договору.', draftSenderCity: 'Ростов',
    check: 'Целостность составного названия города', result: 'У плательщика пропущена часть названия «-на-Дону»',
    decision: 'Исправить город плательщика на Ростов-на-Дону по заголовку', corrected: true
  },
  {
    sender: 'ООО «Склад-Проект»', senderCity: 'Тула', recipient: 'ООО «Сфера Кабель»', recipientCity: null,
    purpose: 'Аванс за кабель. Адрес получателя в сообщении отсутствует.',
    check: 'Полнота данных о получателе', result: 'Город получателя в тексте отсутствует',
    decision: 'Запросить карточку контрагента. Передачу результата приостановить', blocked: true
  },
  {
    sender: 'ООО «Маяк-Сервис»', senderCity: 'Нижний Новгород', recipient: 'ООО «Маяк-Логистика»', recipientCity: 'Арзамас',
    purpose: 'Оплата складских услуг за сентябрь.', draftRecipient: 'ООО «Маяк-Сервис»',
    check: 'Разделение ролей при похожих наименованиях', result: 'Черновик ошибочно повторил наименование плательщика в поле получателя',
    decision: 'Восстановить наименование получателя по его блоку в платёжном поручении', corrected: true
  },
  {
    sender: 'ООО «Регион-Арматура»', senderCity: 'Йошкар-Ола', recipient: 'ООО «Стройсервис Поволжье»', recipientCity: 'Чебоксары',
    purpose: 'Оплата материалов с доставкой в Казань.', draftSenderCity: 'Казань',
    check: 'Разграничение адреса стороны и пункта доставки', result: 'Модель присвоила плательщику город из назначения платежа',
    decision: 'Подтвердить город плательщика по блоку реквизитов. Пункт доставки в поле стороны не включать', corrected: true
  }
];

function paymentArtifacts(row, index) {
  const date = `2026-10-${String(12 + index)}`;
  const type = 'Платёжное поручение';
  const text = `Плательщик: ${row.sender}, ${row.senderCity}. Получатель: ${row.recipient}${row.recipientCity ? `, ${row.recipientCity}` : ''}. Назначение: ${row.purpose}`;
  const entities = { sender: row.sender, sender_city: row.senderCity, recipient: row.recipient, recipient_city: row.recipientCity };
  const needsReview = row.corrected || row.blocked || false;
  return {
    'source-data': { text, type, received_at: `${date}T08:30:00+05:00`, ingest_method: 'Реестр платежей', source_state: 'Пакет принят' },
    prepared: { text, type, source_state: 'Сохранены секции поручения', prepared_at: `${date}T08:31:00+05:00` },
    draft: {
      ...entities, sender_city: row.draftSenderCity ?? row.senderCity, recipient: row.draftRecipient ?? row.recipient,
      state: needsReview ? 'Нужна сверка' : 'Готов к подтверждению', generated_at: `${date}T08:32:00+05:00`
    },
    controls: {
      check: row.check, result: row.result, passed: !needsReview,
      exception_route: needsReview ? 'Ручная проверка' : null, checked_at: `${date}T08:34:00+05:00`
    },
    approval: { decision: row.decision, approved: !row.blocked, decision_at: `${date}T08:45:00+05:00` },
    result: {
      ...entities, state: row.blocked ? 'Проверка не завершена' : 'Сущности подтверждены',
      handoff_status: row.blocked ? 'Ожидает уточнения' : 'Передано на анализ',
      handoff_ref: row.blocked ? null : `handoff_${index + 1}`, recorded_at: `${date}T08:46:00+05:00`
    }
  };
}

const knowledgeRequests = [
  {
    question: 'Клиент заметил ошибку в адресе. Заявка ещё не отправлена. Где исправить?',
    role: 'Специалист отделения', group: 'Розничное обслуживание',
    key: 'KYC-EDIT', document: 'Корректировка анкеты клиента', version: 'v4', section: '§ 2.3', since: '2026-03-01',
    excerpt: 'В черновике открыть «Данные клиента», исправить адрес и повторить проверку анкеты.',
    allowed: 'Раздел действует и доступен сотруднику', relevance: 'Вопрос касается черновика и поля адреса',
    answer: 'Откройте «Данные клиента» в черновике, исправьте адрес и повторите проверку анкеты.', review: 'Ответ сверён с действующим разделом'
  },
  {
    question: 'Куда передать заявку на возврат, если она не обработана до конца смены?',
    role: 'Специалист платёжных операций', group: 'Платёжные операции',
    key: 'PAY-RETURN', document: 'Контроль очереди возвратов', version: 'v3', section: '§ 4.1', since: '2026-07-01', retired: 'v2',
    excerpt: 'К завершению смены перенести необработанную заявку в очередь «Возвраты / контроль смены» и указать причину задержки.',
    allowed: 'Активна v3. Предыдущая v2 утратила силу', relevance: 'В разделе есть маршрут для незавершённых возвратов',
    answer: 'Перенесите заявку в очередь «Возвраты / контроль смены» и укажите причину задержки.', review: 'Маршрут подтверждён по актуальной версии'
  },
  {
    question: 'Как открыть карточку индивидуального исключения по кредитной заявке?',
    role: 'Специалист поддержки', group: 'Поддержка', readerGroup: 'Кредитный риск',
    key: 'RISK-EXCEPT', document: 'Индивидуальные решения по риску', version: 'v2', section: '§ 3', since: '2026-01-19', denied: true,
    excerpt: null, allowed: 'Полномочия группы для этого раздела отсутствуют', relevance: 'Извлечение остановлено до чтения документа',
    answer: 'Раздел закрыт для вашей роли. Передайте обращение ответственному за кредитный риск.', review: 'Доступ к внутреннему разделу отклонён'
  },
  {
    question: 'Можно ли дистанционно заменить представителя организации?',
    role: 'Менеджер корпоративного сервиса', group: 'Корпоративное обслуживание',
    key: 'CORP-ACCESS', document: 'Управление полномочиями в интернет-банке', version: 'v5', section: '§ 1.1', since: '2026-02-16',
    excerpt: 'Раздел описывает продление и отзыв имеющихся полномочий представителя.',
    allowed: 'Роль имеет доступ к разделу', relevance: 'Фрагмент касается продления и отзыва. Условий замены в нём нет', noGrounding: true,
    answer: 'В доступных документах нет порядка замены представителя. Запросите актуальный порядок у владельца процесса.', review: 'Дан ответ о нехватке подтверждённой информации'
  },
  {
    question: 'Как изменить реквизиты платёжного поручения?',
    role: 'Специалист платёжных операций', group: 'Платёжные операции',
    key: 'PAY-EDIT', document: 'Редактирование поручения', version: 'v7', section: '§ 2.1', since: '2026-06-08',
    excerpt: 'Редактирование реквизитов доступно для черновика до отправки поручения на исполнение.',
    allowed: 'Роль имеет доступ к актуальной версии', relevance: 'Раздел применим к черновику, а статус в вопросе не указан',
    answer: 'Уточните статус поручения. Реквизиты можно изменить в черновике до отправки на исполнение.', review: 'Запрошен статус, который определяет применимость правила'
  }
];

function knowledgeArtifacts(row, index) {
  const source = row.denied || row.noGrounding ? null : `${row.key} ${row.version}, ${row.section}`;
  return {
    request: { question: row.question, asked_at: `2026-10-${String(12 + index)}T09:10:00+05:00`, role: row.role, group: row.group },
    documents: {
      document_key: row.key, document: row.document, version: row.version, part: row.section,
      valid_from: row.since, valid_until: null, group: row.readerGroup ?? row.group, text: row.excerpt
    },
    allowed: {
      ...(row.denied ? { document_id: null } : {}), version: row.denied ? null : row.version,
      ...(row.retired || row.denied ? {} : { excluded_id: null }),
      excluded_version: row.denied ? row.version : row.retired ?? null, reason: row.allowed
    },
    chunks: {
      ...(row.denied ? { chunk_id: null, document_id: null } : {}),
      version: row.denied ? null : row.version, part: row.denied ? null : row.section, text: row.excerpt
    },
    retrieval: { ...(row.denied ? { chunk_id: null } : {}), source, reason: row.relevance },
    draft: { ...(row.denied || row.noGrounding ? { chunk_id: null } : {}), answer: row.answer, source },
    answer: { answer: row.answer, source, review: row.review }
  };
}

const serviceCalls = [
  {
    device: false, number: true, reviewRequired: false,
    question: 'Старый телефон остался у вас? Привязанный номер работает?',
    reply: 'Старого телефона уже нет, но SIM-карта с прежним номером работает.',
    draft: 'Откройте инструкцию штатного восстановления на новом устройстве при доступном номере.',
    check: 'Привязанный номер доступен. Старое устройство отсутствует.',
    status: 'Инструкция дана', next: 'Предоставить порядок восстановления на новом устройстве.'
  },
  {
    device: false, number: false, reviewRequired: true,
    question: 'Сохранилось старое устройство или есть доступ к привязанному номеру?',
    reply: 'Телефон потерял вместе с SIM-картой. На этот номер сообщение получить не могу.',
    draft: 'Передать оператору специализированной линии восстановления доступа.',
    check: 'У клиента отсутствуют оба подтверждённых способа входа.',
    status: 'Передано специалисту', next: 'Перейти к процедуре подтверждения личности по регламенту.'
  },
  {
    device: false, number: null, reviewRequired: true,
    question: 'Можете открыть приложение на старом телефоне или получить сообщение на прежний номер?',
    reply: 'Телефона уже нет, а номер… [неразборчиво].',
    draft: 'Уточнить, доступен ли привязанный номер.',
    check: 'Реплика о номере неразборчива, значение оставлено пустым.',
    status: 'Ожидает уточнения', next: 'Повторно задать вопрос о доступности номера.'
  },
  {
    device: true, number: true, reviewRequired: false,
    question: 'Приложение на старом телефоне открывается? Номер остался прежним?',
    reply: 'Да, на старом телефоне приложение открывается. Номер тот же, он работает.',
    draft: 'Подобрать инструкцию для переноса доступа при действующей сессии.',
    check: 'Подтверждён доступ к устройству с действующей сессией и к номеру.',
    status: 'Маршрут подтверждён', next: 'Предоставить инструкцию переноса доступа при действующей сессии.'
  },
  {
    device: false, number: true, reviewRequired: true,
    question: 'Есть ли старое устройство и готовы ли вы начать восстановление сейчас?',
    reply: 'Старого телефона нет. Номер работает, но подтверждать в приложении сейчас не хочу.',
    draft: 'Зафиксировать, что клиент отложил восстановление.',
    check: 'Номер доступен, согласие начать процедуру в этом сеансе отсутствует.',
    status: 'Восстановление отложено', next: 'Предложить вернуться к штатной процедуре позже.'
  }
];

function callArtifacts(row, index) {
  const second = String(12 + index * 2).padStart(2, '0');
  const segment = {
    timestamp: '00:04', speaker: 'Оператор', text: row.question,
    reply_at: `00:${second}`, reply_speaker: 'Клиент', reply: row.reply
  };
  const source = `Реплика клиента, 00:${second}`;
  const access = { old_device_available: row.device, registered_phone_available: row.number, source };
  return {
    audio: {
      started_at: `2026-10-${String(12 + index)}T11:10:00+05:00`, filename: `входящий_10${12 + index}.wav`,
      duration_sec: 29 + index * 2, sample_rate_hz: 8000, channels: 2, channel: 'Входящая линия', file_available: true
    },
    script: segment,
    transcript: { ...segment },
    facts: access,
    draft: { topic: 'Восстановление доступа к приложению', text: row.draft, source, review_required: row.reviewRequired },
    review: { check: row.check, owner: 'Оператор контакт-центра', source },
    result: { ...access, status: row.status, next_action: row.next }
  };
}

const profiles = new Map([
  ['credit-document-extraction', creditStatements.map(creditArtifacts)],
  ['ru-gazprombank-aml-payment-ner', paymentCases.map(paymentArtifacts)],
  ['employee-knowledge', knowledgeRequests.map(knowledgeArtifacts)],
  ['operator-copilot', serviceCalls.map(callArtifacts)]
]);

export function profileRows(projectId, artifactId) {
  const cases = profiles.get(projectId);
  return cases && Object.hasOwn(cases[0], artifactId) ? cases.map(project => project[artifactId]) : undefined;
}
