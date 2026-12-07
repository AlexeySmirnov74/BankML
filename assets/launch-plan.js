// A launch plan is an editorial projection of the case's own input, gates,
// example and responsibilities. It does not contain execution statuses.
const familyProfiles = {
  'Поиск и ответы': 'retrieval',
  'Документы и проверки': 'ocr',
  'Речь и диалоги': 'speech',
  'Процесс и агент': 'workflow',
  'ML-классификация': 'classification',
  'ML-модель': 'classification',
  'ML-ранжирование': 'ranking',
  'ML-регрессия': 'regression',
  'Прогноз и аналитика': 'forecast',
  'Сравнительная аналитика': 'comparison',
  'Прикладная оценка': 'other-ml',
  'Управление моделями': 'mlops'
};

const profiles = {
  retrieval: {
    prepare: 'Проверить версию, актуальность и права на документ до индексации. В эталоне разделить вопросы с допустимым основанием и без него.',
    evidence: ['documents', 'allowed', 'chunks'],
    build: ['retrieval', 'draft'],
    test: 'Проверить закрытый источник, архивную версию и отсутствие подтверждающего фрагмента. Записать, какой документ найден и почему ответ допустим.',
    measure: 'Сопоставить долю существенных утверждений с доступным действующим фрагментом и полноту найденных оснований.',
    manual: 'Возврат к согласованному поиску по разрешённым источникам и ответу профильного сотрудника.'
  },
  language: {
    prepare: 'Согласовать разрешённые источники для черновика. Отдельно собрать случаи расхождений, устаревших материалов и неполного контекста.',
    evidence: ['source-data', 'example-content', 'documents'],
    build: ['draft', 'proposal'],
    test: 'Проверить, что исполнитель видит основание каждого критичного вывода. Добавить неподтверждённое утверждение и противоречивый источник.',
    measure: 'Сравнить время проверки черновика, существенные исправления и отказы перед передачей результата.',
    manual: 'Приостановить подготовку черновиков и вернуть утверждённый шаблон с проверкой сотрудником.'
  },
  ocr: {
    prepare: 'Сверить состав страниц и эталон полей. Отложить нечитаемые фрагменты, разные шаблоны и пакеты с отсутствующей страницей.',
    evidence: ['files', 'original', 'ocr'],
    build: ['fields', 'draft'],
    test: 'Сверить каждый критичный реквизит с изображением или встроенным текстом и проверить обработку блика, пропуска и ошибочного формата.',
    measure: 'Сравнить точное совпадение критичных полей и долю документов, отправленных на дополнительную проверку.',
    manual: 'Остановить автоматическую передачу полей. Вернуть пакет в очередь ручного ввода с исходным документом.'
  },
  vision: {
    prepare: 'Зафиксировать версию изображения, координаты и условия съёмки. Независимый эталон должен включать пограничные зоны и дефекты изображения.',
    evidence: ['source-data', 'example-content', 'prepared'],
    build: ['draft', 'result'],
    test: 'Сопоставить разметку с исходным кадром и проверить новый масштаб, плохую видимость и границы объекта.',
    measure: 'Сравнить ошибки по объектам и по условиям съёмки на независимой разметке.',
    manual: 'Поставить автоматическую обработку на паузу и передать изображение профильному специалисту вместе с зоной сомнения.'
  },
  speech: {
    prepare: 'Согласовать права на запись и разметить говорящих, таймкоды и критичные сущности. Разделить записи по шуму, формату и типу обращения.',
    evidence: ['audio', 'script', 'example-content'],
    build: ['transcript', 'facts', 'draft'],
    test: 'Сверить сущности, отрицания и принадлежность реплик по таймкодам. Добавить разговор с шумом, перебиванием и недостающими сведениями.',
    measure: 'Измерить ошибки разметки по каналам и долю разговоров, корректно переданных на ручной разбор.',
    manual: 'Вернуть обращение оператору или очередь расшифровки. В журнале оставить таймкод и причину остановки.'
  },
  'speech-language': {
    prepare: 'Отдельно разметить речь и итоговую карточку. Связать каждое действие, фамилию и число с таймкодом разрешённой записи.',
    evidence: ['audio', 'transcript', 'example-content'],
    build: ['facts', 'draft'],
    test: 'Отдельно оценить расшифровку и подтверждённость итогов. Проверить неполный разговор, отрицание и обещание, которого в записи не было.',
    measure: 'Сопоставить ошибки ключевых сущностей, время проверки протокола и число существенных исправлений.',
    manual: 'Вернуть разговор оператору с таймкодом сомнительного фрагмента и отменить автоматическую передачу итогов.'
  },
  classification: {
    prepare: 'Отделить зрелые целевые классы от признаков на момент события. Разнести связанных клиентов или операции между обучением и тестом.',
    evidence: ['events', 'holdout', 'features'],
    build: ['model', 'scored', 'draft'],
    test: 'Сверить прогноз с независимыми классами и разобрать ложные и пропущенные сигналы отдельно. Проверить неизвестный класс и признаки из будущего.',
    measure: 'Сравнить ошибки по классам, стоимость ложных решений и доступный объём ручной проверки.',
    manual: 'Вернуть согласованные правила или ручной разбор. Сохранить признаки, версию и причину возврата.'
  },
  ranking: {
    prepare: 'Подготовить пары «запрос — кандидат» с экспертной релевантностью. Сохранять группы запросов при разделении данных и фиксировать обязательные фильтры.',
    evidence: ['holdout', 'features', 'events'],
    build: ['scored', 'draft', 'model'],
    test: 'Сверить порядок и релевантность первых результатов через NDCG@k или полноту на верхних позициях. Проверить отсутствие подходящего кандидата.',
    measure: 'Сравнить верхнюю часть выдачи с текущей сортировкой и время проверки списка профильным сотрудником.',
    manual: 'Переключить выдачу на утверждённую сортировку с обязательными фильтрами и сохранить причину переключения.'
  },
  regression: {
    prepare: 'Зафиксировать целевое числовое значение, единицы и момент появления оценки. Разнести связанные объекты между выборками.',
    evidence: ['objects', 'features', 'holdout'],
    build: ['errors', 'review', 'draft'],
    test: 'Посчитать абсолютную ошибку в единицах цели, проверить крупные отклонения и случаи вне области применимости.',
    measure: 'Сопоставить MAE, крупные ошибки и трудозатраты проверки с экспертной оценкой или медианой аналогов.',
    manual: 'Отключить автоматическую оценку и передать объект эксперту с исходными признаками и пометкой причины.'
  },
  forecast: {
    prepare: 'Согласовать единицы ряда, горизонт, время среза и дату, когда факт становится известен. Отложить несколько временных окон без доступа к будущему.',
    evidence: ['history', 'prepared', 'split'],
    build: ['backtest', 'future', 'draft'],
    test: 'Провести последовательный backtest на доступных к моменту прогноза данных. Проверить пропуск, сезонный сдвиг и покрытие интервала, если он предусмотрен.',
    measure: 'Сравнить ошибку и устойчивость по окнам, горизонтам и сегментам с наивным прогнозом.',
    manual: 'Вернуть базовый расчёт по тому же срезу. Поздний факт использовать только при последующей сверке.'
  },
  mlops: {
    prepare: 'Связать версию модели, срез данных и отчёт проверок с заявкой на выпуск. Зафиксировать права и воспроизводимость предыдущей версии.',
    evidence: ['source-data', 'controls', 'approval'],
    build: ['draft', 'approval'],
    test: 'Проверить отсутствующий отчёт, несогласованную версию, сбой при выпуске и восстановление конкретной последней проверенной версии.',
    measure: 'Сопоставить время выпуска, долю остановленных нарушений и время восстановления после отката.',
    manual: 'Остановить выпуск новой версии и вернуть согласованную предыдущую версию артефакта и конфигурации.'
  },
  comparison: {
    prepare: 'Зафиксировать срез показателей, правило сопоставимой группы и порог её раскрытия. Сверить единицы и методику до расчёта.',
    evidence: ['company', 'peers', 'limits'],
    build: ['comparison', 'limits'],
    test: 'Пересчитать результат по исходным агрегатам. Проверить разный период, слишком малую группу и несопоставимый сегмент.',
    measure: 'Сравнить воспроизводимость чисел и время получения полезного отчёта с текущей методикой.',
    manual: 'Вернуть проверяемый SQL-агрегат и ручную проверку сопоставимости. Скрыть вывод по неподходящей группе.'
  },
  workflow: {
    prepare: 'Восстановить состояние задачи на входе и связать ключ результата с исходным событием. Отдельно записать полномочия и разрешённые переходы.',
    evidence: ['input', 'analysis', 'source-data'],
    build: ['proposal', 'draft', 'checks'],
    test: 'Проверить повтор события, отказ целевой системы и изменение разрешённого состояния между проверкой и подтверждением.',
    measure: 'Сопоставить время обработки, долю ручных исправлений и соблюдение разрешённых переходов.',
    manual: 'Остановить новые действия и вернуть утверждённую операцию сотруднику с сохранением состояния задачи.'
  },
  'other-ml': {
    prepare: 'Утвердить разрешённые признаки, доступные к моменту решения. Сохранить происхождение результата и отдельный контрольный набор.',
    evidence: ['source-data', 'prepared', 'features'],
    build: ['draft', 'scored'],
    test: 'Проверить выброс, новый сегмент и пропуск критичного признака. Сопоставить результат со строгим базовым методом.',
    measure: 'Сверить профильную метрику по сегментам и объём ручного разбора относительно базового метода.',
    manual: 'Перейти на утверждённое правило и проверку специалистом. Сохранить версию и причину возврата.'
  }
};

const clean = value => String(value ?? '').replace(/\s+/g, ' ').trim();
const sentence = value => {
  const text = clean(value);
  return text && /[.!?]$/.test(text) ? text : text ? text + '.' : '';
};
const shorten = (value, limit = 92) => {
  const text = clean(value);
  if (text.length <= limit) return text;
  const space = text.lastIndexOf(' ', limit);
  return text.slice(0, space > limit * .62 ? space : limit) + '…';
};
const action = (role, task) => ({role, task});
const source = (from, what) => ({from, what});
const ruNumber = new Intl.NumberFormat('ru-RU', {maximumFractionDigits: 4});

function artifactDescription(artifact) {
  if (!artifact) return '';
  if (artifact.kind === 'text') return `«${artifact.title}» — «${shorten(artifact.content)}»`;
  const keys = (artifact.columns || []).map(column => column.key).slice(0, 6);
  const row = artifact.rows?.[0] || {};
  const shown = keys.filter(key => row[key] !== undefined && row[key] !== null);
  const identified = shown.find(key => /(^|_)id$/.test(key));
  const detail = shown.find(key => key !== identified && typeof row[key] !== 'boolean');
  const samples = [...new Set([identified || shown[0], detail].filter(Boolean))].map(key => {
    const value = typeof row[key] === 'number' ? ruNumber.format(row[key]) : shorten(row[key], 54);
    return `${key} = ${value}`;
  });
  return `«${artifact.title}»${keys.length ? ' · поля ' + keys.join(', ') : ''}${samples.length ? '. Учебная строка: ' + samples.join(', ') : ''}`;
}

function rolesFor(idea, staffing) {
  const planOwners = idea.action_plan_6w?.flatMap(phase => phase.owners || []) || [];
  const departments = idea.departments?.map(department => department.name) || [];
  const active = phase => new Map((phase?.rows || []).filter(row => row.fte > 0).map(row => [row.id, row]));
  const pilot = active(staffing?.pilot);
  const transition = active(staffing?.transition);
  const operations = active(staffing?.operations);
  const legacy = new Map((staffing?.rows || staffing?.team?.rows || [])
    .filter(row => row.min > 0 || row.recommended > 0).map(row => [row.role, row.name]));
  const label = row => row.name + (row.shared ? ' · частичное участие' : '');
  const find = (regex, fallback) => [...departments, ...planOwners].find(name => regex.test(name)) || fallback;
  const owner = idea.action_plan_6w?.[0]?.owners?.[0] || departments[0] || 'Владелец процесса';
  const reviewer = pilot.has('domain') ? label(pilot.get('domain')) : 'Предметный эксперт процесса · частичное участие';
  const hasLlm = idea.workload?.llmShare > 0;
  const technical = ['risk', 'analytics'].includes(idea.teamProfile) ? 'scientist'
    : !hasLlm && ['knowledge', 'documents'].includes(idea.teamProfile) ? 'backend' : 'ml';
  const primary = pilot.get(technical) || pilot.get('ml') || pilot.get('scientist') || pilot.get('backend');
  const engineer = primary ? label(primary) : legacy.get(technical) ||
    ({scientist: 'Data Scientist', backend: 'Backend-разработчик', ml: 'ML / LLM Engineer'})[technical];
  const assigned = (id, fallback) => pilot.has(id) ? label(pilot.get(id)) : fallback;
  return {
    owner,
    reviewer,
    analyst: assigned('analyst', assigned('product', reviewer)),
    architect: assigned('architect', engineer + ' · архитектура пилота'),
    data: assigned('data', engineer + ' · подготовка выборки с владельцем данных'),
    dataSource: find(/DWH|управление данными|Data Engineering/i, 'Владелец источника / DWH'),
    quality: assigned('qa', engineer + ' · совмещает QA на пилоте'),
    ml: engineer,
    annotator: assigned('annotator', reviewer),
    security: assigned('security', (legacy.get('security') || 'ИБ') + ' · частичное участие'),
    rollback: assigned('devops', engineer + ' · проверка отката на пилоте'),
    platformSupport: pilot.has('devops') ? '' : ' При необходимости согласовать помощь действующей службы платформы.',
    transitionQa: transition.has('qa') ? label(transition.get('qa')) + ' · при промышленном переходе' : '',
    transitionOps: transition.has('devops') ? label(transition.get('devops')) + ' · при промышленном переходе' : '',
    runOps: operations.has('devops') ? label(operations.get('devops')) + ' · после выпуска' : '',
    finance: (planOwners.find(name => /\bCFO\b/.test(name)) || 'Финансовая команда') + ' · согласование',
    technology: (planOwners.find(name => /CTO|CDO/.test(name)) || 'ИТ и данные') + ' · согласование'
  };
}

function followOn(roles) {
  const later = [];
  if (roles.transitionQa) later.push(source(roles.transitionQa, 'План независимой приёмки интеграций и отказов перед промышленным выпуском.'));
  if (roles.transitionOps) later.push(source(roles.transitionOps, 'Требования к промышленному контуру и порядку восстановления.'));
  if (roles.runOps) later.push(source(roles.runOps, 'Оценка добавочной занятости сопровождения после принятия решения о выпуске.'));
  return later;
}

function treasuryPlan(roles) {
  const owner = 'Казначейство';
  return [
    {
      actions: [
        action(owner, 'Утвердить учебный наблюдаемый список из 50 сущностей, включая облигации группы A. Зафиксировать учебный срез 20.11.2026 в 09:00 МСК.'),
        action(roles.analyst, 'Измерять время подготовки и проверки ручного утреннего обзора по этому же списку и времени среза.'),
        action(roles.security, 'С управлением рыночными данными проверить лицензии бюллетеней и отчётов, права групп на внутренние комментарии и правила распространения обзора.')
      ],
      inputs: [
        source(owner, 'Наблюдаемый список: инструменты, контрагенты, темы и существенные для них события. Ориентир пилота — 50 сущностей.'),
        source('Управление рыночными данными', 'Перечень разрешённых источников и владельцев, период ручного хронометража и учебный вопрос Q-26-42.')
      ],
      result: 'Паспорт обзора с владельцем, наблюдаемым списком, временем среза, перечнем источников и правилами замера.',
      gate: 'Казначейство и ИБ согласовали источники, время среза и границы использования. Торговое решение остаётся у казначея.'
    },
    {
      actions: [
        action(roles.data, 'Объединить разрешённые рыночные бюллетени, отчёты эмитентов и внутренние комментарии. Для снимка сохранить document_id, version, published_at, received_at и access.'),
        action(roles.data, 'Сформировать замороженный снимок на 20.11.2026 09:00 МСК. В учебной записи DOC-26-17 сохранить версию 3.2 и адрес раздела 4. DOC-26-16 и закрытое приложение DOC-26-99 оставить только в контрольных случаях.'),
        action(roles.annotator, 'С казначейством разметить существенные события и опровержения в независимом наборе из 30 ежедневных обзоров.')
      ],
      inputs: [
        source('Управление рыночными данными', 'Ориентир — 2 000 разрешённых публикаций за 8 недель. Для каждой сохраняются версия и время публикации и поступления.'),
        source(owner, 'Список наблюдения, эталон 30 обзоров и правило включения события к моменту среза.')
      ],
      result: 'Снимок источников с идентификатором среза, версиями и правами. Отдельный эталон с действующей, архивной и закрытой версиями для проверки.',
      gate: 'DWH воспроизводит один и тот же разрешённый снимок по времени среза. Эталон отделён от данных настройки.'
    },
    {
      actions: [
        action(roles.ml, 'Сравнить поиск по разрешённому снимку с ручным сбором обзора. Найти CHUNK-26-17-1 и вернуть DOC-26-17 / v3.2 / §4 как основание.'),
        action(roles.architect, 'Вычислить разницу доходности кодом: 12,5% − 12% = +0,5 п.п. В учебной карточке показать группу A и долю 30% в портфеле корпоративных облигаций отдельным полем.'),
        action(owner, 'Сверить черновик с бюллетенем. Интерпретацию и дальнейшее торговое решение оформляет казначей.')
      ],
      inputs: [
        source(roles.dataSource, 'Снимок 20.11.2026 09:00 МСК и DOC-26-17, версия 3.2, раздел 4.'),
        source(owner, 'Учебный вопрос Q-26-42 и доля группы A в учебном портфеле корпоративных облигаций — 30%.')
      ],
      result: 'Черновик обзора со связкой «группа A → доходность 12% → 12,5% → +0,5 п.п.», отдельной долей портфеля 30% и точной ссылкой на основание.',
      gate: 'Все числа пересчитываются и воспроизводятся по тому же снимку. Противоречие передаётся казначею для проверки.'
    },
    {
      actions: [
        action(roles.quality, 'Прогнать отказы: публикация после среза в 09:05 МСК, повторы события, архивная версия 2.0 и расхождение чисел с DOC-26-17. Проверить корректный отказ при отсутствии подтверждения и измерить время ответа на согласованном потоке.'),
        action(roles.security, 'Проверить запрет на выдачу DOC-26-99 и его пересказ при подмене роли или ссылке на закрытый фрагмент.'),
        action(roles.reviewer, 'С казначеем сверить полноту существенных событий и основания числовых утверждений на 30 отложенных обзорах.')
      ],
      inputs: [
        source(owner, 'Независимые обзоры с экспертной отметкой существенных событий, повторами и опровержениями.'),
        source('DWH / ИБ', 'Контрольные версии DOC-26-16, DOC-26-17 и DOC-26-99, поздняя публикация и матрица ролей.')
      ],
      result: 'Протокол приёмки с результатом каждого отказа, сверкой чисел, полнотой событий и журналом задержек.',
      gate: 'Каждое числовое утверждение подтверждено, полнота существенных событий не ниже 90%. Нет выдачи закрытых, архивных или поздних публикаций.'
    },
    {
      actions: [
        action(owner, 'Запускать ручной и тестовый обзоры по одному снимку. Казначей подтверждает, исправляет или отклоняет черновик до распространения.'),
        action(roles.reviewer, 'В журнале пилота фиксировать срез, источник и версию, решение казначея, существенное исправление и время проверки. При спорной трактовке запросить консультацию у команды рыночных рисков.'),
        action(roles.rollback, 'Имитировать отказ индекса или недоступность источника. Остановить автоматическую рассылку, передать срез казначею и проверить возврат к ручному обзору.' + roles.platformSupport)
      ],
      inputs: [
        source(roles.quality, 'Протокол пройденных проверок и согласованный список ошибок, при которых обзор передаётся вручную.'),
        source(owner, 'Ручные обзоры на одинаковом срезе, список участников и форма согласования результата.')
      ],
      result: 'Журнал параллельного пилота и согласований с замерами времени. В протоколе испытаний зафиксирован ручной возврат.',
      gate: 'Ни один черновик не распространён без согласования казначея. При сбое команда уже продемонстрировала рабочий ручной маршрут.'
    },
    {
      actions: [
        action(owner, 'Сравнить время утреннего обзора, полноту существенных событий и долю корректных оснований по сопоставимым срезам.'),
        action(roles.finance, 'Пересчитать TCO за 36 месяцев с подтверждёнными расходами на рыночные источники, поддержку и проверку. Отдельно учесть высвобождённое время.'),
        action(roles.technology, 'Зафиксировать в ADR решение о расширении или остановке, ответственность за источники и порядок возврата к ручному обзору.')
      ],
      inputs: [
        source(owner, 'Сопоставимые ручные и тестовые обзоры, журнал согласований и замеры времени.'),
        source(roles.rollback, 'Результаты испытания ручного возврата и план передачи в эксплуатацию.'),
        ...followOn(roles)
      ],
      result: 'Проверенный расчёт эффекта и TCO на 36 месяцев, подписанное решение о следующем этапе и согласованный порядок отката.',
      gate: 'Расширение возможно после выполнения критериев качества, подтверждения полезности и испытания ручного маршрута. Казначейство, ИТ и финансовая команда согласовали решение.'
    }
  ];
}

export function buildLaunchPlan(idea, demo, staffing) {
  const slots = idea.action_plan_6w || [];
  if (!slots.length) return [];
  const r = rolesFor(idea, staffing);
  const kind = demo?.analogApproach || familyProfiles[demo?.family || idea.guide?.family] ||
    (idea.workload?.kind === 'audio' ? 'speech' : idea.workload?.ocrShare > 0 ? 'ocr' : 'workflow');
  const p = profiles[kind] || profiles.workflow;
  const a = new Map((demo?.artifacts || []).map(artifact => [artifact.id, artifact]));
  const technical = demo?.technical;
  const stages = demo?.stages || [];
  const inputs = idea.inputs || [];
  const input = a.get(technical?.inputContract) || demo?.artifacts?.[0];
  const output = a.get(technical?.outputContract || demo?.result);
  const evidence = p.evidence.map(id => a.get(id)).find(artifact => artifact && artifact.id !== input?.id);
  const buildArtifact = p.build.map(id => a.get(id)).find(Boolean) || a.get(stages[1]?.output) || output;
  const qaArtifact = ['holdout', 'backtest', 'checks', 'controls', 'review', 'confusion', 'retrieval'].map(id => a.get(id)).find(Boolean);
  const pilotArtifact = a.get('approval') || a.get('review') || output;
  const domainStep = stages.find(stage => stage.output === buildArtifact?.id) || stages[1];
  const sampleCheck = domainStep?.check || idea.acceptance?.[0];
  const sampleException = domainStep?.exception || stages[2]?.exception || stages[0]?.exception;
  const inputDescription = artifactDescription(input) || inputs.map(item => item.name).join(', ') || 'Утверждённый вход процесса';
  const outputDescription = artifactDescription(output) || idea.guide?.resultTitle || 'Утверждённый выход процесса';
  const checkDescription = artifactDescription(qaArtifact) || sentence(idea.acceptance?.[0]) || 'Согласованный набор критериев приёмки';
  const baseline = technical?.modelPlan?.baseline || idea.discovery_nogo?.baseline_alternative || 'Ручной процесс по действующему регламенту';
  const indicator = idea.outcomes?.[0] || idea.economics?.time_sla?.metric || 'Время получения проверенного результата';
  const threshold = idea.acceptance?.[0] || idea.guide?.blocker || 'Согласованные пороги качества на независимом эталоне';
  const qaCase = technical?.tests?.find(test => test.id === 'AT-06');
  const proposals = idea.id === 'treasury-market-briefing' ? treasuryPlan(r) : [
    {
      actions: [
        action(r.owner, `Описать текущий процесс и согласовать, когда нужен выход ${outputDescription}.`),
        action(r.analyst, `Зафиксировать показатель «${indicator}» и способ его замера на действующем процессе. Согласовать базовый метод: ${sentence(baseline)}`),
        action(r.security, `Согласовать доступ к исходным материалам и запреты на передачу данных: ${sentence(inputs[0]?.detail || 'Использовать разрешённые источники процесса')}`)
      ],
      inputs: [
        source(r.owner, sentence(idea.problem || demo?.context || slots[0].deliverables?.[0] || 'Описание текущего процесса')),
        source(r.dataSource, inputDescription)
      ],
      result: `Паспорт процесса с владельцем и границами использования ${outputDescription}. Зафиксирован замер «${indicator}» для базового сравнения.`,
      gate: slots[0].gate
    },
    {
      actions: [
        action(r.data, `Зафиксировать схему и версию входа ${inputDescription}. ${p.prepare}`),
        action(r.annotator, `Подготовить эталон по исходникам и разобрать неоднозначные примеры. ${sentence(sampleException || idea.risks?.[0])}`),
        action(r.owner, `Утвердить эталон, по которому принимается выход ${outputDescription}.`)
      ],
      inputs: [
        ...inputs.slice(0, 3).map(item => source(item.name, [sentence(item.detail), sentence(item.minVolume)].filter(Boolean).join(' '))),
        ...(evidence ? [source(r.data, artifactDescription(evidence))] : [])
      ],
      result: `Проверочный срез с версиями источников и независимый эталон. В схеме зафиксирован ${inputDescription}.`,
      gate: slots[1]?.gate
    },
    {
      actions: [
        action(r.ml, `Собрать проверяемый прототип: ${sentence(technical?.modelPlan?.candidate || domainStep?.description || slots[2]?.deliverables?.[1] || idea.solution)}`),
        action(r.architect, `Связать ${inputDescription} с выходом ${outputDescription}. ${sentence(sampleCheck)}`),
        action(r.owner, `Проверить на одном и том же примере прототип и базовый метод: ${sentence(baseline)}`)
      ],
      inputs: [
        source(r.data, inputDescription),
        source(r.ml, artifactDescription(buildArtifact) || sentence(idea.solution || 'Подготовленный учебный пример'))
      ],
      result: `Ограниченный MVP с версионированными входом и выходом ${outputDescription}, протоколом сравнения и ручным маршрутом.`,
      gate: slots[2]?.gate
    },
    {
      actions: [
        action(r.quality, `${p.test} ${qaCase ? `Контрольный случай: ${sentence(qaCase.input)} Ожидаемая реакция: ${sentence(qaCase.expected)}` : sentence(sampleException)}`),
        action(r.reviewer, `С профильным инженером сверить результат с эталоном. ${p.measure} Зафиксировать согласованный критерий: ${sentence(threshold)}`),
        action(r.security, 'Проверить права на вход и результат. Включить контроли чужого объекта, таймаута и повтора запроса.')
      ],
      inputs: [
        source(r.owner, checkDescription),
        source(r.quality, sentence(sampleException || idea.risks?.[0] || 'Независимый набор исключений и отказов'))
      ],
      result: `Протокол испытаний для ${outputDescription}. В нём есть расхождения с эталоном и результаты негативных проверок.`,
      gate: sentence(threshold) + ' ' + sentence(slots[3]?.gate)
    },
    {
      actions: [
        action(r.owner, `Организовать параллельный разбор результата ${outputDescription} и назначить сотрудника для подтверждения, исправления или отклонения карточки.`),
        action(r.reviewer, `В журнале писать срез, версию, решение, существенные исправления, причину возврата и «${indicator}». ${sentence(technical?.dataPolicy?.logs)}`),
        action(r.rollback, `На учебном отказе проверить маршрут возврата. ${p.manual}${r.platformSupport}`)
      ],
      inputs: [
        source(r.quality, checkDescription),
        source(r.owner, artifactDescription(pilotArtifact) || 'Форма подтверждения результата и ручной регламент')
      ],
      result: `Журнал пилота по выходу ${outputDescription}. Есть согласования сотрудников, замер времени и протокол ручного возврата.`,
      gate: sentence(slots[4]?.gate) + ' Ручной маршрут испытан.'
    },
    {
      actions: [
        action(r.owner, `Сопоставить «${indicator}» на пилоте и в контрольном процессе. ${p.measure}`),
        action(r.finance, 'Обновить расчёт TCO на 36 месяцев по фактическим трудозатратам и подтверждённым расходам. Оценивать денежный эффект отдельно от высвобождённого времени.'),
        action(r.technology, `Принять решение о следующем этапе в ADR и согласовать условия остановки. ${sentence(idea.adr?.rollback || p.manual)}`)
      ],
      inputs: [
        source(r.owner, `Параллельные прогоны, протокол ручного возврата и замеры по метрике «${indicator}».`),
        source(r.finance, 'Согласованные расходы на подготовку, контур и сопровождение, объём ручных проверок и стоимость ошибок.'),
        ...followOn(r)
      ],
      result: `Сравнение с базовым методом для ${outputDescription}, модель TCO и подписанное решение о продолжении, ограничении или остановке.`,
      gate: 'Следующий этап согласуют после подтверждённого качества, проверенного отказа и сопоставления эффекта со стоимостью.'
    }
  ];
  return slots.map((slot, index) => {
    const proposed = proposals[index];
    return {
      number: slot.week || index + 1,
      title: slot.title,
      lead: proposed?.actions[0]?.role || slot.owners?.[0] || r.owner,
      actions: proposed?.actions || (slot.deliverables || []).map(item => action(slot.owners?.[0] || r.owner, item)),
      inputs: proposed?.inputs.length ? proposed.inputs : [source('Владелец данных', inputDescription)],
      result: proposed?.result || (slot.deliverables || []).join('. '),
      gate: clean(proposed?.gate || slot.gate)
    };
  });
}
