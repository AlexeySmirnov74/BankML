const visitOcrCases = [
  {
    number: 241, capturedAt: '2026-11-18T07:42:16Z', birthDate: '1991-03-24', issueDate: '2019-06-12',
    needsReview: false, check: 'Полнота полей и порядок дат', checkResult: 'Обе даты распознаны, порядок верный',
    checkAction: 'Передать сотруднику на сверку', reviewedField: 'Дата выдачи', reviewedValue: '2019-06-12',
    reviewAction: 'Сверил обе даты с оригинальным снимком', verification: 'Подтверждено сотрудником', syncStatus: 'Передано'
  },
  {
    number: 242, capturedAt: '2026-11-18T07:55:29Z', birthDate: '1986-11-18', issueDate: null,
    needsReview: true, check: 'Наличие даты выдачи', checkResult: 'Поле пустое, на снимке блик',
    checkAction: 'Запросить повторный снимок', reviewedField: 'Дата выдачи', reviewedValue: null,
    reviewAction: 'Проверил снимок и запросил повторную съёмку', verification: 'Ожидает повторной съёмки', syncStatus: 'Не передано'
  },
  {
    number: 243, capturedAt: '2026-11-18T08:13:52Z', birthDate: '2003-04-06', issueDate: '2022-10-12', ocrIssueDate: '2002-10-12',
    needsReview: true, check: 'Дата рождения раньше выдачи', checkResult: 'Распознанная дата выдачи раньше рождения',
    checkAction: 'Передать даты на ручную сверку', reviewedField: 'Дата выдачи', reviewedValue: '2022-10-12',
    reviewAction: 'Исправил 2002 на 2022 по оригиналу', verification: 'Исправлено и подтверждено', syncStatus: 'Передано'
  },
  {
    number: 244, capturedAt: '2026-11-18T08:28:11Z', birthDate: '1978-07-29', issueDate: '2023-08-03',
    needsReview: false, check: 'Даты и локальная версия анкеты', checkResult: 'Поля полные, пакет сохранён на устройстве',
    checkAction: 'Подтвердить локально, передать при восстановлении связи', reviewedField: 'Дата выдачи', reviewedValue: '2023-08-03',
    reviewAction: 'Подтвердил поля в офлайн-режиме', verification: 'Подтверждено сотрудником', syncStatus: 'В очереди синхронизации'
  },
  {
    number: 245, capturedAt: '2026-11-18T08:47:04Z', birthDate: '1994-09-11', issueDate: '2014-10-02',
    needsReview: false, check: 'Повторная доставка версии документа', checkResult: 'Номер дела и версия совпали с уже принятой записью',
    checkAction: 'Вернуть ранее сохранённый результат', reviewedField: 'Дата выдачи', reviewedValue: '2014-10-02',
    reviewAction: 'Сверил дату при первичном оформлении', verification: 'Подтверждено ранее', syncStatus: 'Вернули прежнюю запись'
  }
];

const faceMatchCases = [
  {
    number: 481, capturedAt: '2026-11-18T08:05:07Z',
    sharpness: 'Селфи и портрет резкие', sourceState: 'Оба изображения получены',
    match: 'Портреты согласуются', route: 'Продолжить оформление',
    check: 'Резкость и принадлежность пары одной заявке', result: 'Оба кадра пригодны, версия совпадает', passed: true,
    decision: 'Подтвердил сверку пары изображений', handoff: 'Передано'
  },
  {
    number: 482, capturedAt: '2026-11-18T08:16:23Z',
    sharpness: 'Селфи смазано при движении', sourceState: 'Оба изображения получены',
    match: 'Сравнение не выполнялось', route: 'Повторная съёмка селфи',
    check: 'Резкость селфи', result: 'Контур лица размыт', passed: false,
    decision: 'Запросил новый кадр', handoff: 'Ожидает повторного снимка'
  },
  {
    number: 483, capturedAt: '2026-11-18T08:35:58Z',
    sharpness: 'Оба кадра пригодны для сравнения', sourceState: 'Оба изображения получены',
    match: 'Совпадение не подтверждено', route: 'Ручная проверка личности',
    check: 'Согласованность результата сравнения с фотографиями', result: 'Автоматическое сравнение не подтверждает совпадение', passed: false,
    decision: 'Передал заявку на ручную проверку', handoff: 'Подтверждение заявки приостановлено'
  },
  {
    number: 484, capturedAt: '2026-11-18T08:51:09Z', selfieVersion: 2, portraitVersion: 1,
    sharpness: 'Оба кадра резкие', sourceState: 'Изображения из разных версий пакета',
    match: 'Сравнение не выполнялось', route: 'Загрузить фото действующей версии',
    check: 'Совпадение версий источника', result: 'Портрет относится к предыдущей версии заявки', passed: false,
    decision: 'Запросил фото из текущей версии пакета', handoff: 'Ожидает обновления пакета'
  },
  {
    number: 485, capturedAt: '2026-11-18T09:08:34Z',
    sharpness: 'Оба кадра резкие', sourceState: 'Повторно получена та же версия',
    match: 'Портреты согласуются', route: 'Повторить отправку той же версии',
    check: 'Качество пары и версия пакета', result: 'Проверки пройдены, результат связан с текущей версией', passed: true,
    decision: 'Подтвердил сверку и разрешил повтор передачи', handoff: 'В очереди повторной отправки'
  }
];

const after = (date, seconds) => new Date(Date.parse(date) + seconds * 1000).toISOString().replace('.000Z', 'Z');
const documentDate = date => date.split('-').reverse().join('.');
const visitKeys = ({number}) => ({case_id: `VIS-${number}`, document_id: `SCAN-${number}-V1`});
const faceKeys = ({number}) => ({trace_id: `MATCH-${number}`, application_id: `APP-${number}`});
const faceSnapshot = ({number, selfieVersion = 1}) => `SNAP-${number}-V${selfieVersion}`;

const visitOcrArtifacts = {
  files: record => ({
    ...visitKeys(record), file_name: `scan-${record.number}-v1.pdf`, document_type: 'Паспорт РФ',
    captured_at: record.capturedAt, pages: 2
  }),
  original: record => ({
    ...visitKeys(record), page: 2, block: 'Даты документа',
    text: `Дата рождения: ${documentDate(record.birthDate)}. Дата выдачи: ${record.issueDate ? documentDate(record.issueDate) : 'перекрыта бликом'}.`
  }),
  ocr: record => ({
    ...visitKeys(record), page: 2, block: 'Даты документа',
    text: `Дата рождения: ${documentDate(record.birthDate)}. Выдан: ${record.issueDate ? documentDate(record.ocrIssueDate ?? record.issueDate) : '[не прочитано]'}.`
  }),
  fields: record => ({
    ...visitKeys(record), person_id: `SUB-${record.number}`, birth_date: record.birthDate,
    issue_date: record.ocrIssueDate ?? record.issueDate, source: `${visitKeys(record).document_id} · страница 2`,
    needs_review: record.needsReview
  }),
  checks: record => ({
    ...visitKeys(record), check: record.check, result: record.checkResult, action: record.checkAction
  }),
  review: record => ({
    ...visitKeys(record), checked_field: record.reviewedField, checked_value: record.reviewedValue,
    action: record.reviewAction, owner: 'Сотрудник выездного сервиса', reviewed_at: after(record.capturedAt, 86)
  }),
  result: record => ({
    ...visitKeys(record), person_id: record.issueDate ? `SUB-${record.number}` : null,
    birth_date: record.issueDate ? record.birthDate : null, issue_date: record.issueDate,
    verification: record.verification, reviewed_at: after(record.capturedAt, 86),
    source: `${visitKeys(record).document_id} · страница 2`, sync_status: record.syncStatus
  })
};

function faceInput(record) {
  const {number, selfieVersion = 1, portraitVersion = 1} = record;
  return {
    ...faceKeys(record), selfie_ref: `https://media.example.invalid/face/${number}/selfie-v${selfieVersion}.jpg`,
    passport_photo_ref: `https://media.example.invalid/face/${number}/portrait-v${portraitVersion}.jpg`,
    image_sharpness: record.sharpness, snapshot_ref: faceSnapshot(record), source_state: record.sourceState
  };
}

const faceMatchArtifacts = {
  'source-data': record => ({
    ...faceInput(record), received_at: record.capturedAt, ingest_method: 'Мобильное приложение'
  }),
  prepared: record => ({
    ...faceInput(record), input_ref: faceKeys(record).trace_id, prepared_at: after(record.capturedAt, 2)
  }),
  draft: record => ({
    ...faceKeys(record), draft_id: `DRAFT-${record.number}-V1`, face_match_result: record.match, next_route: record.route,
    snapshot_ref: faceSnapshot(record), generated_at: after(record.capturedAt, 4)
  }),
  controls: record => ({
    trace_id: faceKeys(record).trace_id, control_id: `CHECK-${record.number}`, draft_id: `DRAFT-${record.number}-V1`,
    check: record.check, evidence_ref: faceSnapshot(record), result: record.result, passed: record.passed,
    exception_route: record.passed ? null : record.route, checked_at: after(record.capturedAt, 5)
  }),
  approval: record => ({
    trace_id: faceKeys(record).trace_id, approval_id: `DEC-${record.number}`, control_id: `CHECK-${record.number}`,
    decision: record.decision, approved: record.passed, decision_at: after(record.capturedAt, 75)
  }),
  result: record => ({
    ...faceKeys(record), face_match_result: record.match, next_route: record.route, approval_id: `DEC-${record.number}`,
    handoff_status: record.handoff, handoff_ref: record.handoff === 'Передано' ? `OUT-${record.number}` : null,
    recorded_at: after(record.capturedAt, 78)
  })
};

const profiles = {
  'ru-vtb-mobile-identity-ocr': {cases: visitOcrCases, artifacts: visitOcrArtifacts},
  'ru-atb-loan-face-match': {cases: faceMatchCases, artifacts: faceMatchArtifacts}
};

export function identityRows(projectId, artifactId) {
  if (!Object.hasOwn(profiles, projectId)) return undefined;
  const {cases, artifacts} = profiles[projectId];
  return Object.hasOwn(artifacts, artifactId) ? cases.map(artifacts[artifactId]) : undefined;
}
