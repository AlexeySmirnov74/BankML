const kinds = {
  language: 'messages', retrieval: 'messages', ocr: 'documents', vision: 'documents',
  speech: 'audio', 'speech-language': 'audio', classification: 'transactions',
  ranking: 'transactions', forecast: 'transactions', regression: 'transactions',
  mlops: 'transactions', 'other-ml': 'transactions'
};

const samples = [
  { day: '2026-11-18', office: 'Северный', part: 'Основной поток', observations: 128, amount: 52400, score: .91 },
  { day: '2026-11-19', office: 'Речной', part: 'Новый сегмент', observations: 173, amount: 78100, score: .86 },
  { day: '2026-11-20', office: 'Восточный', part: 'Повторное обращение', observations: 114, amount: 29800, score: .77 },
  { day: '2026-11-21', office: 'Южный', part: 'Архивный снимок', observations: 98, amount: 44600, score: .64 },
  { day: '2026-11-22', office: 'Западный', part: 'Неполный комплект', observations: 143, amount: 63700, score: .41 }
];

const voiceScenes = [
  {
    match: /встреч|совещан|планёр|протокол|переговор/i,
    lines: [
      'Сверку отчёта берёт Марина. Черновик нужен в четверг до обеда.',
      'Вторую выгрузку перенесли на пятницу. До этого используем снимок за среду.',
      'Из пяти несверенных строк две остаются у операционной команды.',
      'В предыдущей договорённости стоял срок 17 ноября. Это уже неактуально.',
      'Проверку завершит… [запись прерывается]'
    ],
    topics: ['Ответственный и срок', 'Перенос выгрузки', 'Сверка строк', 'Отменённый срок', 'Потерянный фрагмент']
  },
  {
    match: /задолжен|взыскан|просроч|collection|кредит|ипотек|погашен/i,
    lines: [
      'Когда спишется ближайший платёж по кредиту? В приложении вижу 25 ноября.',
      'Часть суммы внёс вчера. Подскажите, когда изменится остаток.',
      'Я не прошу оформить новый кредит. Нужен график по действующему договору.',
      'Смотрю платёжную квитанцию за прошлую неделю. По новому графику её ещё не обновлял.',
      'Просрочки у меня нет, речь об операции от… [неразборчиво]'
    ],
    topics: ['Дата платежа', 'Частичное погашение', 'График действующего договора', 'Устаревшая квитанция', 'Не подтверждена дата']
  },
  {
    match: /синтез|озвуч|tts|голос.*диктор/i,
    reading: true,
    lines: [
      'Ваше обращение номер сто двадцать четыре принято. Ответ появится в приложении.',
      'Для подтверждения получения выписки откройте раздел «Документы».',
      'Проверьте реквизиты платежа и вернитесь к предыдущему экрану.',
      'Сообщаем о технических работах по графику, опубликованному в предыдущей редакции.',
      'Операция запланирована на… [в исходном сообщении отсутствует дата]'
    ],
    topics: ['Чтение номера', 'Чтение названия раздела', 'Фразовое ударение', 'Устаревшая редакция', 'Пропущенное поле']
  },
  {
    match: /бизнес|юрлиц|расч[её]тн|корпоратив|b2b/i,
    lines: [
      'Где скачать выписку с отметкой банка по расчётному счёту за октябрь?',
      'Бухгалтер видит счёт, но не может подписать платежи. Как проверить полномочия?',
      'Нужен статус рублёвого платежа поставщику от 19 ноября.',
      'У меня открыт старый регламент обслуживания. Условия в новой версии пока не сверял.',
      'Нужно уточнить по платежу нашей компании только… [связь прерывается]'
    ],
    topics: ['Выписка по счёту', 'Полномочия сотрудника', 'Платёж контрагенту', 'Версия регламента', 'Неполное обращение']
  },
  {
    lines: [
      'Я вижу уведомление об операции, но в истории оно пока не появилось.',
      'Подскажите, где взять выписку по карте за ноябрь без похода в отделение.',
      'Мне не нужно отменять перевод. Я хочу узнать, зачислили ли его получателю.',
      'Открыта распечатка со старыми условиями обслуживания за октябрь.',
      'Статус изменился после… [конец фразы потерян]'
    ],
    topics: ['Статус операции', 'Выписка по карте', 'Зачисление перевода', 'Устаревшие условия', 'Неполное обращение']
  }
];

const terminal = /[.!?]+$/;
const subject = value => value.trim().replace(terminal, '');
const sampleRef = (prefix, index) => `${prefix}-${164 + index * 7}`;

function valueUnit(text) {
  if (/руб|₽|стои?мост|сумм|выручк|баланс|ликвидност/i.test(text)) return '₽';
  if (/вероятност|конверс|дол[ияюе]|процент/i.test(text)) return '%';
  if (/врем[яени]|длительност|в минутах/i.test(text)) return 'мин';
  return 'ед.';
}

function textRecord(seed, sample, index, search) {
  const document = sampleRef('KB', index);
  const issue = subject(seed.output);
  const request = [
    `Что можно подготовить по поступившему материалу: ${issue}?`,
    `Уточните, какие условия относятся к новому сегменту. Нужен результат «${issue}».`,
    `Проверьте повторное обращение перед передачей результата «${issue}».`,
    'В пакете только предыдущая редакция. Проверьте, действует ли она на дату обращения.',
    'В карточке не хватает подтверждающего материала. Уточните, какой файл нужен для проверки.'
  ][index];
  const text = `${request} Входные материалы: ${subject(seed.input)}.`;
  if (search) return {
    in: { id: sampleRef('REQ', index), question: request, 'Роль': 'Специалист процесса', 'Версия индекса': index === 3 ? '2026.10' : '2026.11' },
    out: { 'Найденный документ': index === 4 ? null : document, 'Фрагмент': index === 4 ? null : `Раздел ${index + 2}. ${issue}`, score: sample.score },
    text
  };
  return {
    in: { id: sampleRef('REQ', index), 'Задача': request, 'Материал': document, 'Контур': sample.part },
    out: { 'Предмет результата': issue, 'Основание': index === 4 ? null : `${document}, фрагмент ${index + 2}`, action: index > 2 ? 'Запросить действующий пакет' : 'Подготовить черновик для проверки' },
    text
  };
}

function speechRecord(seed, sample, index) {
  const { lines, topics, reading } = voiceScenes.find(scene => scene.match?.test(seed.title)) ||
    voiceScenes.find(scene => scene.match?.test(seed.input)) || voiceScenes.at(-1);
  const text = lines[index];
  if (reading) return {
    in: { id: sampleRef('TTS', index), text, 'Код языка': 'ru-RU', 'Версия словаря': index === 3 ? '2.5' : '2.6' },
    out: { 'Файл синтеза': `notice-${164 + index * 7}.wav`, 'Частота, Гц': 24000, 'Объект проверки': topics[index], 'Фраза': text },
    text
  };
  return {
    in: { 'Файл записи': `call-${164 + index * 7}.wav`, 'Дата записи': sample.day, 'Длительность, с': [94, 122, 76, 110, 31][index], 'Каналы': 2, 'Частота, Гц': 16000 },
    out: { 'Таймкод': ['00:18', '00:32', '00:21', '00:48', '00:23'][index], 'Тема фрагмента': topics[index], 'Фраза': text, 'Назначение результата': subject(seed.output) },
    text
  };
}

function documentFields(seed, sample, index) {
  const topic = `${seed.title} ${seed.input} ${seed.output}`;
  if (/паспорт|удостоверен.*личност/i.test(topic)) return {
    'Дата выдачи': `202${index}-06-${14 + index}`, 'Код подразделения': `770-2${17 + index}`, 'Поле для сверки': 'Дата выдачи'
  };
  if (/сч[её]т[- ]фактур|накладн|сч[её]т на оплат|инвойс/i.test(topic)) return {
    'Номер документа': sampleRef('INV', index), 'Дата документа': sample.day, amount_rub: sample.amount
  };
  if (/справк.*доход|зарплат|2-ндфл|подтвержден.*доход/i.test(topic)) return {
    'Период дохода': '2026-10', income_rub: sample.amount, 'Источник подтверждения': 'Справка работодателя'
  };
  if (/подпис|печать|штамп/i.test(topic)) return {
    'Объект проверки': 'Поле подписи', 'Найден след на изображении': index < 4, 'Подлинность установлена': false
  };
  return { 'Фрагмент': `Строка ${index + 2}, участок ${sample.office}` };
}

function documentRecord(seed, sample, index, image) {
  const file = `${image ? 'frame' : 'packet'}-${164 + index * 7}.${image ? 'jpg' : 'pdf'}`;
  const page = [1, 2, 1, 3, 1][index];
  const quality = ['Читаемый', 'Небольшой наклон', 'Слабый контраст', 'Архивная версия', 'Часть поля вне кадра'][index];
  return {
    in: { 'Имя файла': file, [image ? 'Номер кадра' : 'Страница']: page, 'Тип материала': subject(seed.input), 'Качество': quality },
    out: {
      'Адрес фрагмента': `${file} / ${image ? 'кадр' : 'стр.'} ${page} / блок ${index + 1}`,
      ...documentFields(seed, sample, index),
      'Границы фрагмента': index === 4 ? null : `48,${120 + index * 46},420,${156 + index * 46}`,
      score: sample.score
    }
  };
}

function numericRecord(seed, sample, index, forecast) {
  const unit = valueUnit(seed.output);
  const measure = unit === '₽' ? sample.amount : unit === '%' ? Math.round(sample.score * 100) : sample.observations;
  const loss = [2, 5, 3, 8, 11][index];
  const prediction = unit === '₽' ? measure - loss * 100 : measure - loss;
  return {
    in: { id: sampleRef(forecast ? 'SERIES' : 'OBJ', index), 'Дата среза': sample.day, 'Сегмент': sample.office, 'Объём наблюдений': sample.observations, [forecast ? 'Последний факт' : 'Опорная оценка']: measure },
    out: { 'Целевой показатель': subject(seed.output), [forecast ? 'Прогноз' : 'Оценка']: prediction, unit, 'Метод сверки': forecast ? 'Историческое окно после даты среза' : 'Независимая оценка на том же объекте' }
  };
}

function classificationLabels(seed) {
  const text = `${seed.title} ${seed.output}`;
  if (/мошенн|антифрод|fraud|подозрительн/i.test(text)) return ['Обычная активность', 'Признаки риска', 'Дополнительная проверка', 'Устаревший источник', 'Недостаточно данных'];
  if (/дефолт|скоринг|невозврат|плат[её]жеспособ/i.test(text)) return ['Базовый риск', 'Повышенный риск', 'Нужна верификация признаков', 'Устаревший источник', 'Недостаточно данных'];
  if (/отзыв|кластер|обращен|претензи|жалоб/i.test(text)) return ['Платёж', 'Выписка', 'Доступ к приложению', 'Архивное обращение', 'Тема не определена'];
  return ['В пределах условий', 'В пределах условий после уточнения', 'Нужна сверка', 'Устаревший источник', 'Недостаточно данных'];
}

function scoreRecord(seed, sample, index, ranking) {
  const id = sampleRef(ranking ? 'ITEM' : 'EVENT', index);
  return {
    in: { id, 'Дата события': sample.day, 'Сегмент': sample.part, 'Версия признаков': index === 3 ? '1.8' : '1.9', 'Доступные признаки': [12, 12, 11, 12, 8][index] },
    out: { 'Назначение': subject(seed.output), [ranking ? 'Предварительное место' : 'Класс проверки']: ranking ? index + 1 : classificationLabels(seed)[index], score: sample.score, 'Порог ручной проверки': .7 }
  };
}

function releaseRecord(seed, sample, index) {
  return {
    in: { id: sampleRef('RUN', index), 'Снимок входа': `batch-${sample.day}`, 'Версия пайплайна': `2.${index + 4}.0`, 'Записей в проверке': sample.observations },
    out: { 'Артефакт': `report-${sample.day}.json`, 'Назначение': subject(seed.output), 'Пройдено проверок': [9, 9, 8, 7, 5][index], 'Всего проверок': 9, action: index < 3 ? 'Передать на приёмку' : 'Оставить текущую версию' }
  };
}

const records = {
  language: textRecord,
  retrieval: (...args) => textRecord(...args, true),
  ocr: documentRecord,
  vision: (...args) => documentRecord(...args, true),
  speech: speechRecord,
  'speech-language': speechRecord,
  classification: scoreRecord,
  ranking: (...args) => scoreRecord(...args, true),
  forecast: (...args) => numericRecord(...args, true),
  regression: numericRecord,
  mlops: releaseRecord,
  'other-ml': scoreRecord
};

function referencePatches(authored, index) {
  const refs = new Map();
  for (const [field, value] of [...Object.entries(authored.in || {}), ...Object.entries(authored.out || {})]) {
    if (!/(?:^id$|_(?:id|ref|key)$|^filename$)/i.test(field) || typeof value !== 'string') continue;
    const ref = /^([A-Z][A-Z0-9._-]*[-_])(\d{2,7})(\.[a-z][a-z\d]{1,6})?$/.exec(value);
    if (ref) refs.set(value, `${ref[1]}${String(Number(ref[2]) + index * 13).padStart(ref[2].length, '0')}${ref[3] || ''}`);
  }
  const patch = source => Object.fromEntries(Object.entries(source || {}).flatMap(([field, value]) =>
    refs.has(value) ? [[field, refs.get(value)]] : []));
  return { in: patch(authored.in), out: patch(authored.out) };
}

function variation(records, authored, base, index, failure) {
  const row = records[index];
  const patch = authored.variants?.[index - 1];
  const references = patch ? {} : referencePatches(authored, index);
  const generated = {
    in: authored.in ? references.in || {} : row.in,
    out: authored.out ? references.out || {} : row.out,
    ...(base.text && row.text && !authored.text ? { text: row.text } : {}),
    ...(!patch && index > 2 ? { hold_reason: index === 3 ? 'Снимок устарел. Найти актуальную версию и собрать вход повторно.' : failure } : {})
  };
  if (base.text && authored.text && !patch && row.text) {
    const markers = ['[Повтор вопроса]', '[После уточнения]', '[Предыдущая версия записи]', '[Фрагмент обрывается]'];
    generated.text = index === 4 ? `${base.text.split(/[.!?]/, 1)[0]}… ${markers[index - 1]}` : `${markers[index - 1]} ${base.text}`;
  }
  return { ...generated, ...patch, in: { ...generated.in, ...patch?.in }, out: { ...generated.out, ...patch?.out } };
}

export function conferenceCaseExample(seed) {
  const { id, approach, input, output, check, failure } = seed;
  const authored = seed.example || {};
  if (!Object.hasOwn(records, approach)) throw Error(`Unknown approach for ${id}: ${approach}`);
  const kind = kinds[approach] === 'audio' ? 'audio' : seed.kind || kinds[approach];
  const title = subject(seed.title.split(': ').slice(1).join(': ') || seed.title);
  const rows = samples.map((sample, index) => records[approach](seed, sample, index));
  const example = {
    ...rows[0], ...authored, approach, check: authored.check || check, failure: authored.failure || failure,
    context: authored.context || `Разбираем сценарий «${title}». Исходные данные: ${subject(input)}. Целевой результат: ${subject(output)}.`
  };
  example.variants = [1, 2, 3, 4].map(index => variation(rows, authored, example, index, example.failure));
  return { kind, example };
}
