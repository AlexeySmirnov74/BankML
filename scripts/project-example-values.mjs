const amounts = [48_760, 126_450, 312_800, 17_940, 83_200];
const regions = ['Екатеринбург', 'Казань', 'Самара', 'Тюмень', 'Пермь'];
const periods = [1, 3, 6, 9, 12];
const technicalStates = ['В очереди проверки', 'Подготовлено к согласованию', 'Сверено с источником', 'Нужно уточнение', 'Передано на ручную проверку'];

const conversations = [
  ['Справка по счёту', 'Где можно скачать справку по счёту за прошлый месяц?', 'Выберите счёт и нужный период. Если требуется подписанный документ, уточните формат справки.'],
  ['Статус перевода', 'Перевод отправлен, но получатель пока его не видит. Как проверить статус?', 'Сначала проверьте состояние операции в истории, затем передайте спорный случай специалисту по расчётам.'],
  ['График платежей', 'Хочу уточнить дату следующего взноса по кредиту.', 'Уточните, о каком договоре идёт речь. Дату можно подтвердить по действующему графику после проверки доступа.'],
  ['Уточнение тарифа', 'Хочу узнать, включена ли выписка с подписью в обслуживание счёта.', 'Проверьте редакцию тарифа для нужного продукта и укажите ссылку на условие.'],
  ['Несовпадение сведений', 'В двух документах разные даты. Какой вариант использовать?', 'Передайте материалы сотруднику для сверки с источником и действующей редакцией документа.'],
];

const domainDescriptions = {
  voice: [
    'Разговор разбит на реплики с отметками времени. Значимые даты и суммы сверены с аудио.',
    'Намерение клиента определено по нескольким репликам. Маршрут обработки подтверждает оператор.',
    'Подготовлена краткая карточка обращения с фрагментами, которые обосновывают итог.',
    'На шумном фрагменте число расслышать не удалось. Требуется прослушивание сотрудником.',
    'В записи клиент уточнил сказанное ранее. До ручной сверки итоговая формулировка отложена.',
  ],
  documents: [
    'Реквизиты сверены с исходным документом. Для проверяемых полей сохранена ссылка на страницу.',
    'Данные сопоставлены с реестром документов по дате и ключу заявки.',
    'Обязательные сведения выделены в структурированную карточку для проверки сотрудником.',
    'Поле на скане читается частично. Для подтверждения запрошен исходный файл.',
    'В приложении есть расхождение с основной формой. Пакет направлен на дополнительную сверку.',
  ],
  search: [
    'Подходящая инструкция найдена в действующей редакции. В ответ добавлена ссылка на нужный раздел.',
    'Найденное правило применимо к указанному продукту и роли пользователя.',
    'Ответ подготовлен по двум согласованным источникам с указанием конкретных пунктов.',
    'Материал найден, но применимость исключения нужно уточнить у владельца регламента.',
    'Доступные источники не дают достаточного основания. Вопрос передан профильному сотруднику.',
  ],
  risk: [
    'Проверены признаки, доступные на момент события. Балл и состав признаков сохранены для анализа.',
    'Оценка сопоставлена с разрешённым порогом и текущим маршрутом проверки.',
    'Запись включена в очередь по признакам, которые аналитик может воспроизвести по источнику.',
    'Один из значимых признаков недоступен. Требуется проверка полноты входа.',
    'Случай находится за пределами проверенного сегмента. Итоговое решение передано специалисту.',
  ],
  forecast: [
    'Прогноз построен на зафиксированном срезе. Для проверки выбрано отдельное временное окно.',
    'Учтено изменение недельного профиля. Отклонение от базового прогноза выделено отдельно.',
    'Значение сопоставлено с фактическим результатом после закрытия периода.',
    'В источнике отсутствует часть наблюдений. Прогноз требует проверки ряда.',
    'Расчёт попал в период смены режима работы. Рекомендация направлена на ручное уточнение.',
  ],
  platform: [
    'Версии кода, данных и конфигурации связаны с протоколом контрольного запуска.',
    'Повторный запуск воспроизвёл результат на зафиксированном наборе входов.',
    'Результат сверки передан владельцу сервиса вместе с журналом проверок.',
    'Отсутствует результат одной проверки. Версия осталась в очереди до завершения испытаний.',
    'Контрольный запуск обнаружил расхождение. Требуется решение владельца контура.',
  ],
  workflow: [
    'Запись обработана по согласованному маршруту. Основание решения сохранено в карточке.',
    'Входные сведения сопоставлены с правилом процесса и переданы ответственному.',
    'Сформирован черновик результата с перечнем источников и отметкой о сверке.',
    'Для продолжения не хватает одного сведения. Сформулирован запрос на уточнение.',
    'Данные из двух источников расходятся. Случай направлен сотруднику до передачи результата.',
  ],
};

const domainSources = {
  voice: ['Архив звонков', 'Карточка обращения', 'Журнал маршрутизации'],
  documents: ['Архив документов', 'Реестр приложений', 'Журнал сверки'],
  search: ['Внутренняя база знаний', 'Реестр регламентов', 'Журнал обращений'],
  risk: ['Витрина операций', 'Журнал решений', 'Реестр контрольных событий'],
  forecast: ['Витрина временных рядов', 'Календарь наблюдений', 'Реестр прогнозов'],
  platform: ['Реестр версий', 'Журнал испытаний', 'Мониторинг сервиса'],
  workflow: ['Карточка задачи', 'Правила процесса', 'Журнал согласования'],
};

function domainOf(project) {
  const { family = '', analogApproach = '' } = project;
  if (family === 'Речь и диалоги' || analogApproach.startsWith('speech')) return 'voice';
  if (family === 'Документы и проверки' || analogApproach === 'ocr' || analogApproach === 'vision') return 'documents';
  if (family === 'Поиск и ответы' || analogApproach === 'retrieval') return 'search';
  if (family === 'Прогноз и аналитика' || analogApproach === 'forecast') return 'forecast';
  if (family === 'Управление моделями' || analogApproach === 'mlops') return 'platform';
  if (family.startsWith('ML') || ['classification', 'ranking', 'regression'].includes(analogApproach)) return 'risk';
  return 'workflow';
}

function dayString(serial, index, shift = 0) {
  return new Date(Date.UTC(2026, 9, 6 + serial % 18 + index + shift)).toISOString().slice(0, 10);
}

function amountValue(key, seed, label) {
  let amount = amounts[seed % amounts.length] + (seed % 9) * 230;
  if (/balance|portfolio|contract|loan|credit|collateral|valuation|limit|turnover|revenue|ebitda|capital|assets|estimated_value/.test(key)) amount *= 8;
  if (/real_estate|mortgage|property|collateral|assets/.test(key)) amount *= 4;
  if (/fee|commission|unit_price|unit_cost|ticket_price/.test(key)) amount = Math.round(amount / 60);
  if (/income|salary|payroll/.test(key)) amount = 79_500 + (seed % 8) * 11_250;
  if (/prior|previous|baseline|opening|yesterday/.test(key)) amount = Math.round(amount * 0.9);
  if (/forecast|projected|predicted/.test(key)) amount = Math.round(amount * 1.08);
  if (/change|delta|variance|difference|net_profit|profit_delta|cash_flow|profit_loss|pnl/.test(key) && seed % 3 === 1) amount = -amount;
  if (/(?:^|_)(?:million|mln)_rub(?:_|$)/.test(key) || /млн[\s_]*(?:₽|руб)/i.test(label)) return Math.round(amount / 10_000) / 100;
  if (/(?:^|_)(?:thousand|thousands|k)_rub(?:_|$)/.test(key) || /тыс\.?[\s_]*(?:₽|руб)/i.test(label)) return Math.round(amount / 10) / 100;
  return amount;
}

function numberValue(key, label, seed, index) {
  if (/(?:^|_)(?:rub|amount|price|cost|income|salary|revenue|budget|balance|pnl|ebitda|cash_flow|valuation)(?:_|$)/.test(key)
    || /₽|рубл|[\s_(]руб(?:\.|[\s_)]|$)/i.test(label)) return amountValue(key, seed, label);
  if (/score_out_of_|rating_out_of_/.test(key)) {
    const maximum = Number(key.match(/\d+$/)?.[0]) || 5;
    return [maximum, Math.max(1, maximum - 1), maximum, Math.max(1, maximum - 2), 1][index];
  }
  if (/^(?:is_|has_)/.test(key) || /^label$|^flag$/.test(key)) return index < 3 ? 1 : 0;
  if (/(?:^|_)(?:pp|bps)(?:_|$)/.test(key)) {
    const change = [-1.4, 0.6, 1.8, -0.3, 2.2][index];
    return key.endsWith('_bps') ? Math.round(change * 100) : change;
  }
  if (/(?:^|_)(?:pct|percent|percentage)(?:_|$)/.test(key) || /%|процент/i.test(label)) {
    if (/delta|change|growth|yield/.test(key)) return [-1.6, 3.2, 0.7, -0.5, 2.4][index];
    if (/risk|rate|decline|default|delinquency|miss|error|overdue|churn|interest/.test(key)) return [4.1, 7.8, 2.6, 16.3, 9.5][index];
    return [82.4, 95.1, 88.7, 61.2, 74.6][index];
  }
  if (/^pd_|probability|threshold|confidence|relevance|similarity|accuracy|recall|precision|anomaly_score|(?:^|_)f1$|(?:^|_)roc_auc(?:_|$)|(?:^|_)ndcg(?:_|$)|(?:^|_)ratio$|(?:^|_)risk_score$/.test(key)) {
    if (/^pd_|default_probability|risk_probability/.test(key)) return [0.028, 0.043, 0.017, 0.116, 0.064][index];
    return [0.91, 0.86, 0.94, 0.68, 0.52][index];
  }
  if (/latitude|^lat$/.test(key)) return [56.84, 55.79, 53.20, 57.15, 58.01][index];
  if (/longitude|^lon$|^lng$/.test(key)) return [60.59, 49.12, 50.15, 65.53, 56.25][index];
  if (/birth_year/.test(key)) return 1984 + seed % 17;
  if (/^(?:year|report_year|forecast_year)$/.test(key)) return 2026;
  if (/sample_rate_hz|sampling_rate_hz/.test(key)) return [16_000, 16_000, 8_000, 48_000, 16_000][index];
  if (/image_(?:width|height)|(?:^|_)px$/.test(key)) return /width/.test(key) ? [1920, 1280, 1440, 1024, 1600][index] : [1080, 720, 900, 768, 900][index];
  if (/(?:^|_)ms$/.test(key)) return /offset|evidence|timestamp|timecode/.test(key) ? [12_400, 31_250, 48_500, 7_900, 62_800][index] : [148, 236, 93, 510, 345][index];
  if (/(?:^|_)(?:sec|secs|seconds|s)$|audio_duration|video_duration/.test(key)) return /offset|start|end/.test(key) ? [15, 32, 49, 8, 63][index] : [38, 72, 124, 215, 54][index];
  if (/(?:^|_)(?:min|minutes)$/.test(key)) return [8, 14, 23, 37, 11][index];
  if (/(?:^|_)(?:hours|hrs)$/.test(key)) return [4, 7, 12, 2, 16][index];
  if (/(?:^|_)months?$/.test(key)) return /term|credit|loan|maturity/.test(key) ? [12, 24, 36, 48, 60][index] : periods[index];
  if (/(?:^|_)(?:days?|days_overdue|days_past_due)$/.test(key)) {
    return /overdue|past_due/.test(key) ? [0, 4, 9, 17, 32][index] : [7, 14, 30, 45, 90][index];
  }
  if (/(?:^|_)(?:sqm|m2)$/.test(key)) return [37.6, 52.3, 64.8, 48.5, 79.1][index];
  if (/(?:^|_)rps$/.test(key)) return [18, 30, 42, 75, 120][index];
  if (/tokens?/.test(key)) return /output|completion/.test(key) ? [112, 190, 135, 64, 230][index] : [742, 1240, 980, 380, 1560][index];
  if (/^(?:rank|position|page|source_page|page_number)$/.test(key)) return [1, 3, 2, 5, 4][index];
  if (/page_count|^pages$/.test(key)) return [3, 7, 2, 11, 5][index];
  if (/^rating|nps/.test(key)) return [5, 4, 5, 3, 2][index];
  if (/^quantity|count|(?:^|_)(?:attempts|records|contacts|active_products)$/.test(key)) return [4, 12, 7, 2, 19][(seed + index) % 5];
  if (/^rank_score$|^score$|score$/.test(key)) return [74, 82, 91, 58, 46][index];
  if (/delta|change|deviation|difference/.test(key)) return [-2.4, 1.1, 0.5, -0.7, 3.2][index];
  return [12, 24, 36, 8, 17][seed % 5];
}

function stringValue({ key, label, description, artifact, index, serial, seed, domain }) {
  const [topic, question, reply] = conversations[index];
  const note = domainDescriptions[domain][index];
  const sources = domainSources[domain];
  const source = sources[seed % sources.length];
  const date = dayString(serial, index);
  const code = 40_270 + serial * 37 + index * 13;

  if (/birth_date|date_of_birth/.test(key)) return `${1984 + index * 3}-0${index + 2}-1${index + 2}`;
  if (/email|e_mail/.test(key)) return `client-${code}@example.invalid`;
  if (/phone|mobile_number/.test(key)) return `+7 000 000-${String(code).slice(-4, -2)}-${String(code).slice(-2)}`;
  if (/^person_name$|^full_name$|^customer_name$|^employee_name$|^given_name$|^first_name$/.test(key)) return ['Анна', 'Павел', 'Ирина', 'Михаил', 'Мария'][index];
  if (/surname|last_name|family_name/.test(key)) return ['Северина', 'Рощин', 'Лесина', 'Каменский', 'Луговая'][index];
  if (/^patronymic$|^middle_name$/.test(key)) return ['Сергеевна', 'Андреевич', 'Павловна', 'Дмитриевич', 'Игоревна'][index];
  if (/taxpayer_id|^tax_id$|^inn$|^snils$|^ogrn$|passport_number|passport_series/.test(key)) return `••••${String(code).slice(-4)}`;
  if (/account_number|card_number|number_last4|last_4/.test(key)) return (key.includes('last') ? '' : '•••• ') + String(code).slice(-4);
  if (/^company_name$|^organization_name$|^borrower_name$|^counterparty$/.test(key)) return ['Северный силуэт', 'Вектор традиций', 'Озёрный контур', 'Тихая долина', 'Трасса Лесная'][index];
  if (/^currency$|currency_code/.test(key)) return 'RUB';
  if (/language|^locale$/.test(key)) return 'ru-RU';
  if (/country_code/.test(key)) return 'RU';
  if (/^country$/.test(key)) return 'Россия';
  if (/city|^region$|^locality$/.test(key)) return regions[index];
  if (/address|location_description/.test(key)) return `${regions[index]}, без детализации до адреса`;
  if (/time_zone|timezone/.test(key)) return 'Europe/Moscow';
  if (/timecode|offset|position_time/.test(key)) return `00:0${index}:${String([15, 32, 49, 8, 23][index]).padStart(2, '0')}`;
  if (/(?:^|_)date(?:_|$)|(_at|_on)$|timestamp|as_of|expiry|expir(?:es|ation)/.test(key)) {
    const shift = /next|due|end|expir|promis/.test(key) ? 7 : /previous|start|begin/.test(key) ? -3 : 0;
    const day = dayString(serial, index, shift);
    if (/month_year|expiration/.test(key)) return day.slice(0, 7);
    return /(_at|timestamp)$/.test(key) ? `${day}T${String(index + 9).padStart(2, '0')}:2${index}:00Z` : day;
  }
  if (/period|cohort|year_month|^month$/.test(key)) return date.slice(0, 7);
  if (/mime_type|content_type/.test(key)) return domain === 'voice' ? 'audio/wav' : 'application/pdf';
  if (/file_format|media_format/.test(key)) return domain === 'voice' ? 'WAV' : 'PDF';
  if (/audio_file|recording_file|video_file|file_name|filename|^file$|^document_file$|^audio$|^video$/.test(key)) {
    const audio = /audio|recording/.test(key) || domain === 'voice';
    const extension = /video/.test(key) ? 'mp4' : audio ? 'wav' : /image|photo|scan|selfie/.test(key) ? 'jpg' : 'pdf';
    return `${extension === 'pdf' ? 'document' : audio ? 'call' : 'capture'}_${code}.${extension}`;
  }
  if (/^.*(?:selfie|photo|scan|image).*(?:ref|key|token)$/.test(key)) return `IMG-${code}`;
  if (/^.*(?:recording|audio|call|session).*(?:ref|key|token|_id)$/.test(key)) return `${key.includes('session') ? 'SESSION' : 'CALL'}-${code}`;
  if (/^.*(?:contract|loan|agreement).*(?:ref|key|token|_id)$/.test(key)) return `AGR-${code}`;
  if (/^.*(?:applic|request|requester).*(?:ref|key|token|_id)$/.test(key)) return `REQ-${code}`;
  if (/^.*(?:document|passport|attachment).*(?:ref|key|token|_id)$/.test(key)) return `DOC-${code}`;
  if (/^.*(?:model|artifact|release).*(?:ref|key|token|_id)$/.test(key)) return `MODEL-${code}`;
  if (/^.*(?:customer|client|person|borrower).*(?:ref|key|token|_id)$/.test(key)) return `CUST-${code}`;
  if (/^.*(?:transaction|operation|payment).*(?:ref|key|token|_id)$/.test(key)) return `TX-${code}`;
  if (/(?:^|_)(?:id|ref|key|code|token)$/.test(key)) {
    const prefix = key.replace(/(?:^|_)(?:id|ref|key|code|token)$/, '').replaceAll('_', '-').slice(0, 13).toUpperCase();
    return `${prefix || 'REC'}-${code}`;
  }
  if (/version|revision/.test(key)) return `${serial % 3 + 1}.${index + 1}`;
  if (/^channel$|delivery_channel|contact_channel/.test(key)) return domain === 'voice' ? 'Телефон' : ['Мобильный банк', 'Интернет-банк', 'Отделение', 'Чат поддержки', 'Личный кабинет'][index];
  if (/^speaker$|speaker_role/.test(key)) return index % 2 ? 'Сотрудник' : 'Клиент';
  if (/staff_reply|operator_reply|response_text|^answer$|^reply$|^response$/.test(key)) return reply;
  if (/^question$|customer_question|user_query|^query$/.test(key)) return question;
  if (/recorded_text|transcript|utterance|speech_text|dialogue_text/.test(key)) return `Клиент: ${question}\nСотрудник: ${reply}`;
  if (/intent|topic|subject/.test(key)) return topic;
  if (/document_type|document_kind|certificate_type/.test(key)) return ['Выписка по счёту', 'Анкета клиента', 'Приложение к договору', 'Справка о доходах', 'Платёжное поручение'][index];
  if (/^product$|product_family|product_type/.test(key)) return ['Расчётный счёт', 'Дебетовая карта', 'Потребительский кредит', 'Сберегательный счёт', 'Расчётно-кассовое обслуживание'][index];
  if (/^segment$|customer_segment/.test(key)) return ['Розничные клиенты', 'Малый бизнес', 'Действующие заёмщики', 'Новые обращения', 'Корпоративные клиенты'][index];
  if (/color|palette/.test(key)) return ['Графитовый и белый', 'Тёмно-синий и светло-серый', 'Белый с синим акцентом', 'Светло-серый и зелёный', 'Тёмно-синий и голубой'][index];
  if (/^exclusion_reason$/.test(key)) return 'Входные признаки не подтверждают применимость сценария.';
  if (/priority/.test(key)) return ['Обычный', 'Повышенный', 'Высокий', 'Обычный', 'Высокий'][index];
  if (/status|stage_state|^state$/.test(key)) return technicalStates[index];
  if (/^source$|data_source|^basis$/.test(key)) return source;
  if (/return_to|handoff|route|next_step|next_action|queue/.test(key)) return [
    'Продолжить проверку по регламенту', 'Передать владельцу процесса для согласования', 'Согласовать выходную запись',
    'Запросить недостающие данные', 'Направить профильному сотруднику на повторную сверку',
  ][index];
  if (/owner|assignee|reviewer|^role$/.test(key)) return ['Операционный специалист', 'Профильный эксперт', 'Ответственный за данные', 'Контролёр качества', 'Владелец процесса'][index];
  if (/^unit$|unit_of_measure/.test(key)) return domain === 'voice' ? 'минуты' : domain === 'forecast' ? 'рубли' : 'записи';
  if (/rub|amount|price|score|duration|count|percent/.test(key)) return String(numberValue(key, label, seed, index));
  if (/exception|error|reason|failure/.test(key)) return [
    'Версия источника зафиксирована', 'Результат сверки соответствует исходным данным', 'Основание подтверждено ответственным сотрудником',
    'Не хватает сведений для автоматической обработки', 'Расхождение с источником требует ручной проверки',
  ][index];
  if (/scope|requirement|condition|limitation|policy/.test(key)) return `Использовать данные из согласованного источника «${source}» в пределах выданных прав.`;
  if (/name$|^title$|headline/.test(key)) return `${topic}. ${source}`;
  if (/file|attachment|archive|document/.test(key)) return `document_${code}.pdf`;
  if (/^check$|criterion|control|verification/.test(key)) return `Сверить основание и версию сведений в источнике «${source}».`;
  if (/summary|comment|description|evidence|recommendation|observation|message|record|result|outcome|action|decision|^text$/.test(key)) return note;
  const meaning = `${label} ${description}`;
  if (/регион|город/i.test(meaning)) return regions[index];
  if (/регламент|источник|реестр/i.test(meaning)) return source;
  if (/вопрос|намерение|тематика/i.test(meaning)) return question;
  if (/состояние|статус|проверен/i.test(meaning)) return technicalStates[index];
  return artifact.kind === 'text' ? `${topic}. ${note}` : note;
}

export function exampleValue({ column, artifact = {}, project = {}, index = 0, variant = 0 }) {
  const key = column.key.toLowerCase();
  const label = column.label || '';
  const serial = Math.abs(Math.trunc(Number(variant) || 0)) % 997;
  const seed = serial + index;
  const [type, additionalType] = column.type.split(' | ');
  if (additionalType === 'null') {
    if (/^(?:final|hiring)_decision$/.test(key) && artifact.id === 'draft') return null;
    if (key === 'exception_route' && index < 3) return null;
    if (key === 'exclusion_reason' && index < 3) return null;
    if (key === 'staff_reply' && /meeting|media-transcript/.test(project.id || '')) return null;
  }
  if (type === 'number' || type === 'integer') {
    const value = numberValue(key, label, seed, index);
    return type === 'integer' ? Math.trunc(value) : value;
  }
  if (type === 'boolean') {
    if (/review_required|needs_review|missing|rejected|blocked|unavailable|outcome_used|auto_action|escalation|conflict|invalid|obscured|expired/.test(key)) return index >= 3;
    if (/^is_|^has_|eligible|authorized|confirmed|consent|available|complete|verified|current|valid|accepted/.test(key)) return index < 3;
    return index % 2 === 0;
  }
  if (type === 'null') return null;
  if (type === 'array') return [domainDescriptions[domainOf(project)][index]];
  if (type === 'object') return { source: domainSources[domainOf(project)][0], recorded_on: dayString(serial, index) };
  return stringValue({ key, label, description: column.description || '', artifact, index, serial, seed, domain: domainOf(project) });
}
