import { pilotTargetText, projectDiscovery } from './discovery.js';

// Build the launch plan from the project's contracts and responsibilities.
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
    manual: 'Возврат к согласованному поиску по разрешённым источникам и ответу профильного сотрудника.'
  },
  language: {
    prepare: 'Согласовать разрешённые источники для черновика. Отдельно собрать случаи расхождений, устаревших материалов и неполного контекста.',
    evidence: ['source-data', 'example-content', 'documents'],
    build: ['draft', 'proposal'],
    test: 'Проверить, что исполнитель видит основание каждого критичного вывода. Добавить неподтверждённое утверждение и противоречивый источник.',
    manual: 'Приостановить подготовку черновиков и вернуть утверждённый шаблон с проверкой сотрудником.'
  },
  ocr: {
    prepare: 'Сверить состав страниц и эталон полей. Отложить нечитаемые фрагменты, разные шаблоны и пакеты с отсутствующей страницей.',
    evidence: ['files', 'original', 'ocr'],
    build: ['fields', 'draft'],
    test: 'Сверить каждый критичный реквизит с изображением или встроенным текстом и проверить обработку блика, пропуска и ошибочного формата.',
    manual: 'Остановить автоматическую передачу полей. Вернуть пакет в очередь ручного ввода с исходным документом.'
  },
  vision: {
    prepare: 'Зафиксировать версию изображения, координаты и условия съёмки. Независимый эталон должен включать пограничные зоны и дефекты изображения.',
    evidence: ['source-data', 'example-content', 'prepared'],
    build: ['draft', 'result'],
    test: 'Сопоставить разметку с исходным кадром и проверить новый масштаб, плохую видимость и границы объекта.',
    manual: 'Поставить автоматическую обработку на паузу и передать изображение профильному специалисту вместе с зоной сомнения.'
  },
  speech: {
    prepare: 'Согласовать права на запись и разметить говорящих, таймкоды и критичные сущности. Разделить записи по шуму, формату и типу обращения.',
    evidence: ['audio', 'script', 'example-content'],
    build: ['transcript', 'facts', 'draft'],
    test: 'Сверить сущности, отрицания и принадлежность реплик по таймкодам. Добавить разговор с шумом, перебиванием и недостающими сведениями.',
    manual: 'Вернуть обращение оператору или очередь расшифровки. В журнале оставить таймкод и причину остановки.'
  },
  'speech-language': {
    prepare: 'Отдельно разметить речь и итоговую карточку. Связать каждое действие, фамилию и число с таймкодом разрешённой записи.',
    evidence: ['audio', 'transcript', 'example-content'],
    build: ['facts', 'draft'],
    test: 'Отдельно оценить расшифровку и подтверждённость итогов. Проверить неполный разговор, отрицание и обещание, которого в записи не было.',
    manual: 'Вернуть разговор оператору с таймкодом сомнительного фрагмента и отменить автоматическую передачу итогов.'
  },
  classification: {
    prepare: 'Отделить зрелые целевые классы от признаков на момент события. Разнести связанных клиентов или операции между обучением и тестом.',
    evidence: ['events', 'holdout', 'features'],
    build: ['model', 'scored', 'draft'],
    test: 'Сверить прогноз с независимыми классами и разобрать ложные и пропущенные сигналы отдельно. Проверить неизвестный класс и признаки из будущего.',
    manual: 'Вернуть согласованные правила или ручной разбор. Сохранить признаки, версию и причину возврата.'
  },
  ranking: {
    prepare: 'Подготовить пары «запрос — кандидат» с экспертной релевантностью. Сохранять группы запросов при разделении данных и фиксировать обязательные фильтры.',
    evidence: ['holdout', 'features', 'events'],
    build: ['scored', 'draft', 'model'],
    test: 'Сверить порядок и релевантность первых результатов через NDCG@k или полноту на верхних позициях. Проверить отсутствие подходящего кандидата.',
    manual: 'Переключить выдачу на утверждённую сортировку с обязательными фильтрами и сохранить причину переключения.'
  },
  regression: {
    prepare: 'Зафиксировать целевое числовое значение, единицы и момент появления оценки. Разнести связанные объекты между выборками.',
    evidence: ['objects', 'features', 'holdout'],
    build: ['errors', 'review', 'draft'],
    test: 'Посчитать абсолютную ошибку в единицах цели, проверить крупные отклонения и случаи вне области применимости.',
    manual: 'Отключить автоматическую оценку и передать объект эксперту с исходными признаками и пометкой причины.'
  },
  forecast: {
    prepare: 'Согласовать единицы ряда, горизонт, время среза и дату, когда факт становится известен. Отложить несколько временных окон без доступа к будущему.',
    evidence: ['history', 'prepared', 'split'],
    build: ['backtest', 'future', 'draft'],
    test: 'Провести последовательный backtest на доступных к моменту прогноза данных. Проверить пропуск, сезонный сдвиг и покрытие интервала, если он предусмотрен.',
    manual: 'Вернуть базовый расчёт по тому же срезу. Поздний факт использовать только при последующей сверке.'
  },
  mlops: {
    prepare: 'Связать версию модели, срез данных и отчёт проверок с заявкой на выпуск. Зафиксировать права и воспроизводимость предыдущей версии.',
    evidence: ['source-data', 'controls', 'approval'],
    build: ['draft', 'approval'],
    test: 'Проверить отсутствующий отчёт, несогласованную версию, сбой при выпуске и восстановление конкретной последней проверенной версии.',
    manual: 'Остановить выпуск новой версии и вернуть согласованную предыдущую версию артефакта и конфигурации.'
  },
  comparison: {
    prepare: 'Зафиксировать срез показателей, правило сопоставимой группы и порог её раскрытия. Сверить единицы и методику до расчёта.',
    evidence: ['company', 'peers', 'limits'],
    build: ['comparison', 'limits'],
    test: 'Пересчитать результат по исходным агрегатам. Проверить разный период, слишком малую группу и несопоставимый сегмент.',
    manual: 'Вернуть проверяемый SQL-агрегат и ручную проверку сопоставимости. Скрыть вывод по неподходящей группе.'
  },
  workflow: {
    prepare: 'Восстановить состояние задачи на входе и связать ключ результата с исходным событием. Отдельно записать полномочия и разрешённые переходы.',
    evidence: ['input', 'analysis', 'source-data'],
    build: ['proposal', 'draft', 'checks'],
    test: 'Проверить повтор события, отказ целевой системы и изменение разрешённого состояния между проверкой и подтверждением.',
    manual: 'Остановить новые действия и вернуть утверждённую операцию сотруднику с сохранением состояния задачи.'
  },
  'other-ml': {
    prepare: 'Утвердить разрешённые признаки, доступные к моменту решения. Сохранить происхождение результата и отдельный контрольный набор.',
    evidence: ['source-data', 'prepared', 'features'],
    build: ['draft', 'scored'],
    test: 'Проверить выброс, новый сегмент и пропуск критичного признака. Сопоставить результат со строгим базовым методом.',
    manual: 'Перейти на утверждённое правило и проверку специалистом. Сохранить версию и причину возврата.'
  }
};

const clean = value => String(value ?? '').replace(/\s+/g, ' ').trim();
const sentence = value => {
  const text = clean(value);
  return text && /[.!?]$/.test(text) ? text : text ? text + '.' : '';
};
const action = (role, task) => ({role, task});
const source = (from, what) => ({from, what});

function artifactDescription(artifact) {
  if (!artifact) return '';
  const keys = (artifact.columns || []).map(column => column.key).slice(0, 6);
  return `«${artifact.title}»${keys.length ? ' · поля ' + keys.join(', ') : ''}`;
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

function treasuryPlan(roles, assessment) {
  const {approver: owner, primary, criteria, observation, decision, stop} = assessment;
  const safeguards = criteria.filter(metric => metric.kind === 'guardrail');
  return [
    {
      actions: [
        action(owner, 'Утвердить список инструментов, эмитентов и событий для утреннего обзора. Задать время среза и часовой пояс.'),
        action(roles.analyst, 'Измерять время подготовки и проверки ручного утреннего обзора по этому же списку и времени среза.'),
        action(roles.security, 'С управлением рыночными данными проверить лицензии бюллетеней и отчётов, права групп на внутренние комментарии и правила распространения обзора.')
      ],
      inputs: [
        source(owner, 'Список наблюдения, критерии существенности и вопросы, на которые должен отвечать обзор.'),
        source('Управление рыночными данными', 'Перечень разрешённых источников и владельцев, расписание публикаций и период ручного хронометража.')
      ],
      result: 'Паспорт обзора с владельцем, наблюдаемым списком, временем среза, перечнем источников и правилами замера.',
      gate: 'Казначейство и ИБ согласовали источники, время среза и границы использования. Торговое решение остаётся у казначея.'
    },
    {
      actions: [
        action(roles.data, 'Объединить разрешённые рыночные бюллетени, отчёты эмитентов и внутренние комментарии. Для снимка сохранить document_id, version, published_at, received_at и access.'),
        action(roles.data, 'Сохранить версию источника и адрес раздела для каждого события. Отдельно подготовить архивную версию, позднюю публикацию и закрытый документ для контрольных проверок.'),
        action(roles.annotator, 'С казначейством разметить существенные события и опровержения в независимой выборке обзоров.')
      ],
      inputs: [
        source('Управление рыночными данными', 'Разрешённые рыночные публикации за согласованный период. Для каждой хранить версию, время публикации и время поступления.'),
        source(owner, 'Список наблюдения, экспертная разметка обзоров и правило включения события к моменту среза.')
      ],
      result: 'Снимок источников с идентификатором среза, версиями и правами. Отдельный эталон с действующей, архивной и закрытой версиями для проверки.',
      gate: 'DWH воспроизводит один и тот же разрешённый снимок по времени среза. Эталон отделён от данных настройки.'
    },
    {
      actions: [
        action(roles.ml, 'Сравнить поиск по разрешённому снимку с ручным сбором обзора. Вернуть найденный фрагмент с идентификатором документа, версией и разделом.'),
        action(roles.architect, 'Вычислять изменение доходности кодом как разницу между текущим и предыдущим значением. Долю инструмента в портфеле хранить отдельно и указывать дату расчёта.'),
        action(owner, 'Сверить черновик с бюллетенем. Интерпретацию и дальнейшее торговое решение оформляет казначей.')
      ],
      inputs: [
        source(roles.dataSource, 'Снимок публикаций на время среза с версиями источников и адресами разделов.'),
        source(owner, 'Перечень ключевых вопросов и согласованный источник долей инструментов в портфеле.')
      ],
      result: 'Черновик обзора с изменением доходности в процентных пунктах, отдельным полем доли в портфеле и ссылкой на раздел источника.',
      gate: 'Все числа пересчитываются и воспроизводятся по тому же снимку. Противоречие передаётся казначею для проверки.'
    },
    {
      actions: [
        action(roles.quality, 'Проверить позднюю публикацию после среза, повтор события, архивную версию и расхождение с числом в источнике. Проверить отказ при отсутствии подтверждения и измерить время ответа.'),
        action(roles.security, 'Проверить запрет на выдачу и пересказ закрытого приложения для роли без доступа.'),
        action(roles.reviewer, `С казначеем проверить ограничения на отложенных обзорах. ${safeguards.map(({measure}) => sentence(measure)).join(' ')}`)
      ],
      inputs: [
        source(owner, 'Независимые обзоры с экспертной отметкой существенных событий, повторами и опровержениями.'),
        source('DWH / ИБ', 'Контрольный набор действующих, архивных и закрытых документов, поздние публикации и матрица ролей.')
      ],
      result: 'Протокол приёмки с результатом каждого отказа, сверкой чисел, полнотой событий и журналом задержек.',
      gate: 'Каждое числовое утверждение должно подтверждаться источником. Полнота отвечает согласованному порогу. Выдача закрытых, архивных или поздних публикаций блокируется.'
    },
    {
      actions: [
        action(owner, 'Запускать ручной и тестовый обзоры по одному снимку. Казначей подтверждает, исправляет или отклоняет черновик до распространения.'),
        action(roles.reviewer, `В журнале пилота фиксировать срез, источник и версию, решение казначея, существенное исправление и время проверки. ${observation}`),
        action(roles.rollback, 'Имитировать отказ индекса или недоступность источника. Остановить автоматическую рассылку, передать срез казначею и проверить возврат к ручному обзору.' + roles.platformSupport)
      ],
      inputs: [
        source(roles.quality, 'Протокол пройденных проверок и согласованный список ошибок, при которых обзор передаётся вручную.'),
        source(owner, 'Ручные обзоры на одинаковом срезе, список участников и форма согласования результата.')
      ],
      result: 'Журнал параллельного пилота и согласований с замерами времени. В протоколе испытаний зафиксирован ручной возврат.',
      gate: `Распространение черновика требует согласования казначея. Ручной маршрут испытан. ${stop}`
    },
    {
      actions: [
        action(owner, `Сопоставить «${primary.name}» и активное время на обзор. ${primary.measure}`),
        action(roles.finance, 'Пересчитать TCO за 36 месяцев с подтверждёнными расходами на рыночные источники, поддержку и проверку. Отдельно учесть высвобождённое время.'),
        action(roles.technology, 'Зафиксировать в ADR решение о расширении или остановке, ответственность за источники и порядок возврата к ручному обзору.')
      ],
      inputs: [
        source(owner, 'Сопоставимые ручные и тестовые обзоры, журнал согласований и замеры времени.'),
        source(roles.rollback, 'Результаты испытания ручного возврата и план передачи в эксплуатацию.'),
        ...followOn(roles)
      ],
      result: 'Проверенный расчёт эффекта и TCO на 36 месяцев, подписанное решение о следующем этапе и согласованный порядок отката.',
      gate: `${decision} Казначейство, ИТ и финансовая команда согласовали решение.`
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
  const {assessment} = projectDiscovery(idea,demo);
  const {baseline, primary, criteria, requirement, approver, decision, observation, stop, fallback} = assessment;
  const indicator = primary.name;
  const safeguards = criteria.filter(metric => metric.kind === 'guardrail');
  const outcomes = criteria.filter(metric => metric.kind !== 'guardrail');
  const outcomeNames = outcomes.map(({name}) => `«${name}»`).join(', ');
  const plannedOutcomes = outcomes.filter(({target}) => target).map(({name,target}) => `«${name}» — ${pilotTargetText(target)}`).join(', ');
  const checks = safeguards.map(({name, measure, target}) => {
    const planned = target ? ` Плановый ориентир — ${pilotTargetText(target)}. ${sentence(target.basis)}` : '';
    return `«${name}». ${sentence(measure)}${planned}`;
  }).join(' ');
  const qaCase = technical?.tests?.find(test => test.id === 'AT-06');
  const proposals = idea.id === 'treasury-market-briefing' ? treasuryPlan(r, assessment) : [
    {
      actions: [
        action(r.owner, `Описать текущий процесс и согласовать, когда нужен выход ${outputDescription}.`),
        action(r.analyst, `Согласовать способ замера и исходное значение для показателя «${indicator}». ${sentence(primary.measure)} ${sentence(baseline)}`),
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
        action(r.annotator, `Подготовить эталон по исходникам и разобрать неоднозначные случаи. ${sentence(sampleException || idea.risks?.[0])}`),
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
        action(r.owner, `Проверить прототип и базовый метод на одной и той же выборке. ${sentence(baseline)}`)
      ],
      inputs: [
        source(r.data, inputDescription),
        source(r.ml, artifactDescription(buildArtifact) || sentence(idea.solution || 'Спецификация проверяемого решения'))
      ],
      result: `Ограниченный MVP с версионированными входом и выходом ${outputDescription}, протоколом сравнения и ручным маршрутом.`,
      gate: slots[2]?.gate
    },
    {
      actions: [
        action(r.quality, `${assessment.test || p.test} ${qaCase ? `Контрольный случай: ${sentence(qaCase.input)} Ожидаемая реакция: ${sentence(qaCase.expected)}` : sentence(sampleException)}`),
        action(r.reviewer, `Проверить ограничения на отложенных данных. ${checks}`),
        action(r.security, 'Проверить права на вход и результат. Включить контроли чужого объекта, таймаута и повтора запроса.')
      ],
      inputs: [
        source(r.owner, checkDescription),
        source(r.quality, safeguards.map(({source}) => sentence(source)).join(' '))
      ],
      result: `Протокол испытаний для ${outputDescription}. В нём есть расхождения с эталоном и результаты негативных проверок.`,
      gate: [sentence(requirement), sentence(slots[3]?.gate)].filter(Boolean).join(' ')
    },
    {
      actions: [
        action(r.owner, assessment.pilotAction || `Организовать параллельную проверку результата ${outputDescription} и назначить сотрудника для его подтверждения, исправления или отклонения.`),
        action(r.reviewer, `Собрать замеры по показателям ${outcomeNames}. ${sentence(observation)} ${sentence(technical?.dataPolicy?.logs)}`.trim()),
        action(r.rollback, `Проверить маршрут возврата при отказе. ${fallback || p.manual}${r.platformSupport}`)
      ],
      inputs: [
        source(r.quality, checkDescription),
        source(r.reviewer, outcomes.map(({source}) => sentence(source)).join(' ')),
        source(r.owner, artifactDescription(pilotArtifact) || 'Форма подтверждения результата и ручной регламент')
      ],
      result: `Журнал пилота по выходу ${outputDescription}. Есть согласования сотрудников, замер основной метрики и протокол ручного возврата.`,
      gate: [sentence(slots[4]?.gate), 'Ручной маршрут испытан.', sentence(assessment.pilotAction && stop)].filter(Boolean).join(' ')
    },
    {
      actions: [
        action(approver, `Сопоставить ${outcomeNames} в пилоте и контрольном процессе. ${plannedOutcomes ? `Плановые ориентиры — ${plannedOutcomes}. ` : ''}Утвердить решение по итогам сравнения и проверки ограничений.`),
        action(r.finance, 'Обновить расчёт TCO на 36 месяцев по фактическим трудозатратам и подтверждённым расходам. Оценивать денежный эффект отдельно от высвобождённого времени.'),
        action(r.technology, `Зафиксировать решение о следующем этапе в ADR и согласовать порядок возврата. ${sentence(fallback || idea.adr?.rollback || p.manual)}`)
      ],
      inputs: [
        source(r.reviewer, `Параллельные прогоны, протокол ручного возврата и замеры по показателям ${outcomeNames}.`),
        source(r.finance, 'Согласованные расходы на подготовку, контур и сопровождение, объём ручных проверок и стоимость ошибок.'),
        ...followOn(r)
      ],
      result: `Сравнение с базовым методом для ${outputDescription}, модель TCO и подписанное решение о продолжении, ограничении или остановке.`,
      gate: `${sentence(decision)} Обновлены оценка эффекта и стоимость эксплуатации.`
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
