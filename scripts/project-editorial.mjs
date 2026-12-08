const oldExample = /учебн|демонстрац|вымышлен|демостенд|synthetic|\bDEMO\b|синтетическ|красивого демо|\b[A-Z]{2,}(?:-[A-Z]{2,})?-\d{2,}\b|\d\s*(?:₽|(?:тыс\.|млн|млрд)?\s*руб)|\b20\d{2}-\d{2}-\d{2}\b|\b\d{2}\.\d{2}\.20\d{2}\b/iu;
const sampleCount = /(?<![\p{L}\d])\d+(?:[   ]\d{3})*(?:[–-]\d+)?\s+(?=(?:контрольн|эталонн|закрыт|размеченн|проверенн|отложенн|провер|обращени|вопрос|диалог|звонк|досье|пакет|исключени|заяв|случа|кейс|изменени|график|предложени|комбинаци|документ|изображени|поручени|сценари|резюме|конспект|профил|комплект|реплик|новост|пол[ея]|отч[её]т|сводок|пример|версионн|карточк|тест|протокол|повторн|поврежд[её]нн|записок))/giu;
const plannedVolume = 'Объём согласовать по типам входов, критичным сегментам и ожидаемой частоте ошибок.';

const caseEdits = {
  'ru-atb-loan-face-match': {
    problem: 'При подаче кредитной заявки в мобильном приложении нужно сопоставить лицо клиента с портретом из его паспорта.',
    input: 'Селфи клиента и портрет из его паспорта.',
    acceptance: [
      'Проверить пригодность обоих изображений до сопоставления портретов.',
      'Измерить доли ложных совпадений и ложных отказов на независимой разметке по условиям съёмки.',
      'Проверить, что неуверенный результат направляется на повторный снимок или ручную проверку.'
    ]
  },
  'ru-centrinvest-credit-scoring': {
    summary: 'Банк использует машинное обучение при оценке кредитных заявок.'
  }
};

function sentence(text) {
  const clean = text.trim();
  return /[.?!]$/.test(clean) ? clean : `${clean}.`;
}

function removeExampleOptions(text) {
  return text.replace(/(?: или синтетически[хеё]|синтетически[хеё] или )/giu, '');
}

function cleanList(values, fallback) {
  return [...new Set(values.map(value => oldExample.test(value) ? fallback : value))];
}

function withoutExampleEvidence(implementation) {
  if (!implementation) return {};
  return {
    implementation: {
      ...implementation,
      evidence: implementation.evidence.replace(/\s*Числа ниже относятся к учебной записи\.$/u, '')
    }
  };
}

const pluralSubjects = {
  вопросов: 'вопросы', сценариев: 'сценарии', просьб: 'просьбы', комбинаций: 'комбинации',
  документов: 'документы', отчётов: 'отчёты', примеров: 'примеры', попыток: 'попытки',
  связей: 'связи', решений: 'решения'
};
const sampleStatuses = {
  контрольных: 'контрольные', неоднозначных: 'неоднозначные', тестовых: 'тестовые',
  'неподдерживаемых или повреждённых': 'неподдерживаемые или повреждённые'
};
const approvedSharePredicates = {
  'полностью подтверждены': 'полностью подтверждённых',
  'подтверждены': 'подтверждённых',
  'полностью подтверждаются': 'полностью подтверждаемых',
  'подтверждаются': 'подтверждаемых',
  'имеют': 'с',
  'дают': 'с',
  'совпадают': 'совпадающих',
  'извлечены верно либо переданы': 'извлечённых верно либо переданных',
  'восстановлены': 'восстановленных',
  'сохранены': 'сохранённых',
  'распознаны': 'распознанных'
};
const approvalShare = new RegExp(
  `не менее \\d+(?:[,.]\\d+)?\\s*%\\s+(?:из )?(.+?)\\s+(${Object.keys(approvedSharePredicates).join('|')})(?=\\s|[.!?])`, 'giu'
);

function acceptanceCriteria(values, fallback) {
  return cleanList(values, fallback).map(value => sentence(value
    .replace(/^(?:[Пп]лановый критерий|[Пп]редлагаемый критерий|[Нн]аш ориентир|[Оо]риентир)\s*:\s*/u, '')
    .replace(/([Вв]се) \d+ (?:(контрольных|неоднозначных|тестовых|неподдерживаемых или повреждённых) )?(вопросов|сценариев|просьб|комбинаций|документов|отчётов|примеров|попыток|связей|решений)(?=\s)/gu,
      (_, all, status, item) => [all, status && sampleStatuses[status], pluralSubjects[item]].filter(Boolean).join(' '))
    .replace(/^\d+ попыток/u, 'Попытки')
    .replace(sampleCount, '')
    .replace(/не менее чем в \d+(?:[,.]\d+)?\s*% случаев/giu, 'в согласованной доле случаев')
    .replace(/не ниже \d+(?:[,.]\d+)?(?:\s*%)?/giu, 'соответствует согласованному порогу')
    .replace(approvalShare, (_, subject, predicate) => {
      const relation = approvedSharePredicates[predicate.toLocaleLowerCase('ru')];
      return `согласовать порог доли ${subject}${relation === 'с' ? '' : ','} ${relation}`;
    })
    .replace(/(с верный таймкод|с верный результат)/giu, (_, term) => term.replace('верный', 'верным').replace('таймкод', 'таймкодом').replace('результат', 'результатом'))
    .replace(/^([Вв]) контрольных заявок/u, '$1 контрольных заявках')
    .replace(/^([Нн]а) отложенных полей/u, '$1 отложенных полях')
    .replace(/^([Вв]) новостей/u, '$1 корпусе новостей')
    .replace(/согласованного порога \d+\s*мс/giu, 'согласованного порога задержки')
    .replace(/планового порога \d+ компаний/giu, 'согласованного минимального размера')
    .replace(/^(\p{Ll})/u, initial => initial.toLocaleUpperCase('ru'))
  ));
}

function stopCondition(factor) {
  if (factor.code === 'VOLUME') return {
    ...factor,
    condition: 'Потока недостаточно для обоснования пилота и нет подтверждённого эффекта на потери или SLA.',
    reason: 'Используйте фактический объём и оцените стоимость альтернативного процесса.'
  };
  if (factor.code === 'EVIDENCE') return {
    ...factor,
    condition: 'Контрольной выборки недостаточно для проверки качества по целевым сегментам.',
    reason: 'Согласуйте размер выборки с учётом частоты ошибок и зрелости меток.'
  };
  if (factor.code === 'INPUT' && /\d\s*%/.test(factor.condition)) return {
    ...factor,
    condition: 'Доля нечитаемых входов выше согласованного порога при отсутствии повторного получения данных.',
    reason: 'Замерьте читаемость по источникам и проверьте маршрут повторного запроса.'
  };
  return factor;
}

export function projectEditorial(idea, contract) {
  const edit = caseEdits[idea.id] || {};
  const summary = edit.summary || idea.summary;
  const problem = edit.problem || edit.summary || (idea.implementation ? contract.context : idea.problem);
  const title = oldExample.test(contract.title) ? idea.title : contract.title;
  const input = contract.artifacts.find(artifact => artifact.id === contract.technical.inputContract);
  const check = contract.stages.find(stage => stage.inputs.includes(contract.technical.outputContract))?.check ||
    contract.stages.find(stage => /провер|свер|при[её]м/i.test(stage.title))?.check ||
    'Сверить результат с согласованным эталоном и зафиксировать отклонения.';
  const actionPlan = idea.action_plan_6w.map(week => ({
    ...week,
    deliverables: cleanList(week.deliverables, `Паспорт процесса «${title}» и ответственный.`)
      .map(value => /^\d+[–-]\d+ закрытых кейсов/i.test(value)
        ? 'Независимая выборка закрытых дел. Её объём определяют по сегментам, целевым метрикам и риску ошибки.' : value)
  }));

  return {
    ...idea,
    ...withoutExampleEvidence(idea.implementation),
    summary,
    problem,
    solution: edit.summary || idea.solution,
    architecture: contract.stages.map(stage => stage.description),
    inputs: idea.inputs.map((source, index) => {
      const detail = removeExampleOptions(source.detail);
      const minVolume = removeExampleOptions(source.minVolume);
      const defaultDetail = index === 0 ? sentence(input.title) : check;
      return {
        ...source,
        detail: (index === 0 && edit.input) || (oldExample.test(detail) ? defaultDetail : detail),
        minVolume: oldExample.test(minVolume) || /\d/.test(minVolume) ? plannedVolume : minVolume
      };
    }),
    readiness: cleanList(idea.readiness, check),
    acceptance: edit.acceptance || acceptanceCriteria(idea.acceptance, check),
    risks: cleanList(idea.risks, 'Ошибочное решение при неполных или неподтверждённых данных.'),
    architecture_ru: { ...idea.architecture_ru, pattern: `${contract.family} · ${title}` },
    action_plan_6w: actionPlan,
    pilot: actionPlan.map(week => `${week.title}. ${week.deliverables.map(sentence).join(' ')} ${week.gate}`),
    discovery_nogo: {
      ...idea.discovery_nogo,
      stop_factors: idea.discovery_nogo.stop_factors.map(stopCondition)
    },
    adr: {
      ...idea.adr,
      context: problem,
      decision: oldExample.test(idea.adr.decision)
        ? `Проверить процесс «${title}» в согласованном контуре.` : idea.adr.decision,
      consequences: idea.adr.consequences.map(value => {
        if (/^Результат[:.]/u.test(value)) return `Результат. ${sentence(contract.outcome)}`;
        if (oldExample.test(value)) return 'Решение о масштабировании принимают по результатам независимой оценки.';
        return value;
      }),
      open_questions: cleanList(
        idea.adr.open_questions.map(value => /^Согласовать объ[её]м пилота:/u.test(value)
          ? 'Согласовать объём пилота по сегментам и критичным ошибкам.' : value),
        'Согласовать состав контрольных данных, размер выборки и критичные ошибки.'
      )
    },
    economics: {
      ...idea.economics,
      time_sla: {
        ...idea.economics.time_sla,
        basis: 'Плановое время до и после изменения процесса, включая проверку сотрудником. Значения уточняют хронометражом.'
      },
      money_impact: {
        ...idea.economics.money_impact,
        monthly_baseline_rub: 0,
        reduction_rate: 0,
        attribution_rate: 0,
        default_enabled: false,
        basis: 'Для расчёта эффекта нужны подтверждённые расходы или потери, ожидаемая доля снижения и вклад проекта.'
      }
    }
  };
}
