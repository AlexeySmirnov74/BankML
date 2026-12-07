import { grossSalary } from './economics.js';

const pilotProfiles = {
  knowledge: [['ml', 1], ['data', .1, true]],
  documents: [['backend', 1], ['data', .5], ['annotator', .2, true]],
  voice: [['ml', 1], ['data', .5], ['annotator', .25, true]],
  agents: [['ml', 1], ['backend', .75]],
  risk: [['scientist', 1], ['data', .75]],
  analytics: [['scientist', 1], ['data', .5]]
};

const transitionMonths = {
  knowledge: 1,
  documents: 1.5,
  voice: 2,
  agents: 2,
  risk: 2,
  analytics: 1.5
};

const commonPilot = [['product', .15, true], ['domain', .2, true], ['security', .05, true]];
const commonTransition = [
  ['product', .25, true], ['data', .3, true], ['devops', .5],
  ['qa', .5], ['domain', .2, true], ['security', .15, true]
];

const pilotWork = {
  product: 'Согласовать границы пилота, доступы, время участников и критерии приёмки.',
  domain: 'Выбрать контрольные примеры, проверить черновики и подтвердить результат пилота.',
  security: 'Согласовать тестовый контур, состав данных и права пилотной группы.',
  data: 'Подготовить разрешённые выборки, проверить версии, полноту и формат входных данных.',
  ml: 'Реализовать прототип, сравнить варианты на размеченных примерах и выложить в тестовый контур.',
  backend: 'Собрать входы и выходы, подключить согласованные интерфейсы и обработку отказов.',
  annotator: 'Разметить контрольную выборку и вернуть неоднозначные примеры на уточнение.',
  scientist: 'Воспроизвести базовый метод, подготовить независимую проверку и измерить качество решения.'
};

const transitionWork = {
  product: 'Согласовать промышленный выпуск, критерии отката и ответственность за сопровождение.',
  data: 'Настроить обновление и наблюдаемость источников, версионирование и правила качества.',
  devops: 'Развернуть промышленный контур, настроить мониторинг, резервное восстановление и откат.',
  qa: 'Проверить интеграции, пиковую нагрузку, ошибки источников и резервный маршрут.',
  domain: 'Принять проверочные кейсы с бизнесом и согласовать порядок ручного контроля.',
  security: 'Проверить итоговые права, журналирование и готовность контура к выпуску.',
  ml: 'Закрепить версии модели, показателей качества и проверок для выпуска.',
  backend: 'Довести API и интеграции до промышленных требований по отказам и повторам.',
  scientist: 'Зафиксировать версию модели, контрольные срезы и пороги наблюдаемости.'
};

const operationsWork = {
  product: 'Собирать обращения, принимать решение об изменениях и согласовывать приоритеты выпуска.',
  domain: 'Проверять контрольную выборку, подтверждать спорные результаты и принимать изменения.',
  data: 'Следить за свежестью источников, разбирать пропуски и изменения структуры данных.',
  ml: 'Следить за качеством модели и поиска, проверять обновления и причины деградации.',
  devops: 'Следить за доступностью сервиса, разбирать инциденты и восстанавливать работу.',
  annotator: 'Готовить контрольные примеры для плановой оценки и регрессии.',
  scientist: 'Проверять качество и смещение данных, калибровать модель при изменении процесса.',
  backend: 'Сопровождать интеграции, устранять отказы интерфейсов и очередей.'
};

function priceTeam(allocations, work, salaries, settings, assumptions) {
  const rows = allocations.map(([id, fte, shared = false]) => {
    const salary = salaries.roles.find(role => role.id === id);
    if (!salary) throw new Error(`Нет зарплатной модели роли ${id}`);
    const monthlyRate = Math.round(grossSalary(salary, salaries) * settings.salaryFactor);
    return {
      id, name: salary.name, department: salary.department, fte, monthlyRate,
      monthlyGross: fte * monthlyRate, shared, work: work[id]
    };
  });
  const monthlyGross = rows.reduce((sum, role) => sum + role.monthlyGross, 0);
  const people = shared => rows.filter(role => role.shared === shared)
    .reduce((sum, role) => sum + Math.ceil(role.fte), 0);
  return {
    rows,
    fte: rows.reduce((sum, role) => sum + role.fte, 0),
    dedicatedPeople: people(false),
    sharedPeople: people(true),
    monthlyGross,
    monthlyEmployer: monthlyGross * settings.employerFactor,
    assumptions
  };
}

function forPeriod(team, months, employerFactor) {
  const gross = team.monthlyGross * months;
  return { ...team, months, gross, budget: gross * employerFactor };
}

export function estimateStaffing(idea, salaries, settings) {
  const profile = idea.teamProfile;
  const classic = profile === 'risk' || profile === 'analytics';
  const hasLlm = idea.workload.llmShare > 0;
  const technicalLead = classic ? 'scientist' : profile === 'knowledge' && !hasLlm ? 'backend' : 'ml';
  const pilotCore = pilotProfiles[profile] ?? pilotProfiles.knowledge;
  const pilotAllocations = [...pilotCore, ...commonPilot];
  if ((!hasLlm && profile === 'knowledge') || (hasLlm && profile === 'documents')) {
    pilotAllocations[0] = [hasLlm ? 'ml' : 'backend', 1];
  }
  if (hasLlm && profile === 'analytics') pilotAllocations.push(['ml', .5]);

  const transitionAllocations = [...commonTransition, [technicalLead, .5]];
  if (profile === 'agents' || profile === 'documents') transitionAllocations.push(['backend', .5]);
  if (hasLlm && classic) transitionAllocations.push(['ml', .25, true]);

  const runRates = new Map([
    ['domain', .15],
    ['product', .1]
  ]);
  const runRoles = idea.economics?.run_cost.roles ?? [
    { role_id: technicalLead, fte: .25 },
    { role_id: 'devops', fte: .15 },
    { role_id: 'data', fte: .1 }
  ];
  for (const { role_id: role, fte } of runRoles) {
    runRates.set(role, Math.max(runRates.get(role) ?? 0, fte));
  }
  if (profile === 'agents' && !runRates.has('backend')) runRates.set('backend', .15);
  if (hasLlm && classic && !runRates.has('ml')) runRates.set('ml', .15);
  const scale = Math.min(3, Math.sqrt(Math.max(1, settings.monthly / Math.max(1, idea.workload.defaultMonthly))));
  const runAllocations = [...runRates].map(([role, planned]) => {
    const fte = Math.round(planned * scale * 100) / 100;
    return [role, fte, fte < 1];
  }).filter(([, fte]) => fte > 0);

  return {
    pilot: forPeriod(priceTeam(pilotAllocations, pilotWork, salaries, settings,
      'Ограниченный пилот на готовой платформе при согласованном доступе к данным. Выделенная команда выполняет разработку, проверку и тестовую выкладку. Участие специалистов банка включено по долям занятости.'),
    settings.buildMonths, settings.employerFactor),
    transition: forPeriod(priceTeam(transitionAllocations, transitionWork, salaries, settings,
      'Плановый срок доведения по типу решения. Включает интеграцию, проверки и промышленный выпуск. Срок закупки и согласований уточняется отдельно.'),
    transitionMonths[profile] ?? transitionMonths.knowledge, settings.employerFactor),
    operations: priceTeam(runAllocations, operationsWork, salaries, settings,
      'Добавочная занятость сопровождения и предметной проверки после запуска. Доли растут с потоком в пределах от одной до трёх базовых загрузок. Дежурство 24×7 предполагает действующую службу эксплуатации.')
  };
}
