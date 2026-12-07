import { T } from './demo-families.mjs';
import { bankDocumentFixtures } from './demo-document-bank-fixtures.mjs';

const rub = value => new Intl.NumberFormat('ru-RU').format(value) + ' ₽';
const number = value => new Intl.NumberFormat('ru-RU').format(value);
const date = value => value.split('-').reverse().join('.');
const present = (value, label) => value ? label + ' приложен.' : label + ' отсутствует.';
const localFixtures = {
  'kyc-onboarding-dossier': {
    type: 'Анкета юридического лица', file: 'anketa-organizatsii',
    keys: ['organization_id', 'director_id', 'registry_date', 'beneficiary_form_present'],
    rows: [
      ['ORG-221', 'PERSON-301', '2026-11-18', true],
      ['ORG-224', 'PERSON-316', '2026-11-20', true],
      ['ORG-230', 'PERSON-320', '2026-11-22', true],
      ['ORG-235', 'PERSON-326', '2026-11-23', true],
      ['ORG-242', 'PERSON-331', '2026-11-25', false],
    ],
    reviewField: 'registry_date',
    text: r => `Анкета ${r.organization_id}. Руководитель: ${r.director_id}. Выписка от ${date(r.registry_date)}. ${present(r.beneficiary_form_present, 'Лист сведений о бенефициарах')}`,
    check: r => `Выписка от ${date(r.registry_date)} и анкета относятся к ${r.organization_id}. Сведения о бенефициарах проверяются по отдельному листу.`,
    invalid: r => !r.beneficiary_form_present ? 'Лист сведений о бенефициарах отсутствует. Запросить у клиента.' : '',
  },
  'kyc-periodic-review': {
    type: 'Лист сверки досье с выпиской', file: 'sverka-dose',
    keys: ['organization_id', 'old_address', 'new_address', 'director_changed'],
    rows: [
      ['ORG-112', 'Учебный квартал А, 1', 'Учебный квартал А, 7', false],
      ['ORG-114', 'Учебный квартал Б, 3', 'Учебный квартал Б, 3', true],
      ['ORG-116', 'Учебный квартал В, 4', 'Учебный квартал В, 15', false],
      ['ORG-118', 'Учебный квартал Г, 2', 'Учебный квартал Д, 9', true],
      ['ORG-120', 'Учебный квартал Е, 5', 'Учебный квартал Е, 5', false],
    ],
    reviewField: 'new_address',
    text: r => `Сверка досье ${r.organization_id}. Адрес в карточке: «${r.old_address}». Адрес из выписки: «${r.new_address}». Руководитель ${r.director_changed ? 'сменился' : 'не менялся'}.`,
    check: r => `Реквизиты сверены по одному ID. Адрес ${r.old_address === r.new_address ? 'совпал' : 'изменился'}, руководитель ${r.director_changed ? 'сменился' : 'не менялся'}.`,
  },
  'credit-document-extraction': {
    type: 'Отчёт о финансовых результатах', file: 'finansovyy-otchet',
    keys: ['organization_id', 'period', 'unit', 'revenue', 'expenses', 'profit'],
    rows: [
      ['ORG-501', 2025, 'тыс. ₽', 125000, 100000, 25000],
      ['ORG-502', 2025, 'тыс. ₽', 146500, 139700, 6800],
      ['ORG-503', 2024, 'тыс. ₽', 93000, 101200, -8200],
      ['ORG-504', 2025, 'млн ₽', 180, 143, 37],
      ['ORG-505', 2025, 'тыс. ₽', 66000, 63700, 4200],
    ],
    reviewField: 'revenue',
    text: r => `Отчёт ${r.organization_id} за ${r.period} год. Единица: ${r.unit}. Выручка: ${number(r.revenue)}. Расходы: ${number(r.expenses)}. Прибыль (убыток) в отчёте: ${number(r.profit)}.`,
    check: r => `Выручка за вычетом расходов: ${number(r.revenue - r.expenses)} ${r.unit}. В исходном отчёте: ${number(r.profit)} ${r.unit}.`,
    invalid: r => r.revenue - r.expenses !== r.profit ? 'Контрольное равенство не выполняется. Запросить подтверждённую редакцию отчёта.' : '',
  },
  'collateral-document-review': {
    type: 'Комплект документов залога', file: 'komplekt-zaloga',
    keys: ['property_id', 'valuation_rub', 'valuation_date', 'rights_extract_present', 'pledge_signed'],
    rows: [
      ['PROP-601', 8500000, '2026-11-10', true, true],
      ['PROP-602', 7950000, '2026-11-12', true, true],
      ['PROP-603', 11030000, '2026-11-14', true, true],
      ['PROP-604', 12490000, '2026-11-14', true, true],
      ['PROP-605', 7175000, '2026-11-17', false, true],
    ],
    reviewField: 'valuation_rub',
    text: r => `Объект ${r.property_id}. Отчёт оценки от ${date(r.valuation_date)}: ${rub(r.valuation_rub)}. Выписка о правах ${r.rights_extract_present ? 'приложена' : 'отсутствует'}. Договор залога ${r.pledge_signed ? 'подписан' : 'не подписан'}.`,
    check: r => `Проверить, что оценка ${rub(r.valuation_rub)} и комплект документов относятся к ${r.property_id}.`,
    invalid: r => !r.rights_extract_present ? 'Выписка о правах отсутствует. Передать на дозапрос.' : '',
  },
  'regulatory-change-mapping': {
    type: 'Сравнение версий учебного правила', file: 'versii-pravila',
    keys: ['rule_id', 'old_version', 'new_version', 'added_field', 'affected_process'],
    rows: [
      ['RULE-417', 1, 2, 'Автор изменения', 'Согласование операций'],
      ['RULE-432', 3, 4, 'Дата повторной проверки', 'Обновление анкет'],
      ['RULE-447', 2, 3, 'Номер корректировки', 'Проверка отчётности'],
      ['RULE-450', 5, 6, 'Источник подтверждения', 'Разбор спорного списания'],
      ['RULE-462', 1, 2, 'Основание передачи на проверку', 'Регистрация входящих документов'],
    ],
    reviewField: 'added_field',
    text: r => `Учебное правило ${r.rule_id}, процесс «${r.affected_process}». Редакция ${r.old_version}: прежний состав журнала. Редакция ${r.new_version}: добавить поле «${r.added_field}».`,
    check: r => `Поле «${r.added_field}» появилось в редакции ${r.new_version} правила ${r.rule_id}; изменение относится к процессу «${r.affected_process}».`,
  },
  'corporate-credit-memo': {
    type: 'Финансовая записка по заявке', file: 'zayavka-s-finansami',
    keys: ['organization_id', 'revenue_mln_rub', 'ebitda_mln_rub', 'debt_mln_rub', 'debt_ebitda', 'requested_limit_mln_rub'],
    rows: [
      ['ORG-711', 120, 24, 48, 2, 10],
      ['ORG-712', 210, 35, 91, 2.6, 25],
      ['ORG-713', 98, 14, 42, 3, 8],
      ['ORG-714', 162, 36, 54, 1.5, 14],
      ['ORG-715', 84, 0, 27, null, 5],
    ],
    reviewField: 'requested_limit_mln_rub',
    text: r => `Компания ${r.organization_id}. Выручка за 2025 год — ${r.revenue_mln_rub} млн ₽, EBITDA — ${r.ebitda_mln_rub} млн ₽, долг — ${r.debt_mln_rub} млн ₽. Просимый лимит — ${r.requested_limit_mln_rub} млн ₽.`,
    check: r => r.debt_ebitda === null ? 'При нулевой EBITDA отношение долга к EBITDA не рассчитывается.' : `Отношение долга к EBITDA: ${r.debt_mln_rub} / ${r.ebitda_mln_rub} = ${number(r.debt_ebitda)}. Просимый лимит передаётся аналитику, решение по кредиту отдельно.`,
  },
  'trade-finance-document-check': {
    type: 'Комплект внешнеторговой поставки', file: 'sverka-postavki',
    keys: ['invoice_id', 'invoice_quantity', 'waybill_quantity', 'amount', 'currency'],
    rows: [
      ['INV-810', 100, 100, 50000, 'EUR'],
      ['INV-811', 28, 28, 19600, 'CNY'],
      ['INV-812', 150, 150, 58500, 'EUR'],
      ['INV-813', 48, 48, 9600, 'CNY'],
      ['INV-814', 75, 70, 31500, 'EUR'],
    ],
    reviewField: 'waybill_quantity',
    text: r => `Счёт ${r.invoice_id}: ${r.invoice_quantity} единиц, ${number(r.amount)} ${r.currency}. Накладная к этому счёту: ${r.waybill_quantity} единиц. Валюта контракта: ${r.currency}.`,
    check: r => `В счёте ${r.invoice_quantity} ед., в накладной ${r.waybill_quantity} ед. Валюта ${r.currency} совпадает с контрактом.`,
    invalid: r => r.invoice_quantity !== r.waybill_quantity ? 'Количество по счёту и накладной различается. Запросить документ на недостающий объём.' : '',
  },
  'legal-contract-review': {
    type: 'Выписка из договора и шаблона', file: 'srok-uvedomleniya',
    keys: ['contract_id', 'template_notice_days', 'contract_notice_days', 'difference_days'],
    rows: [
      ['CTR-551', 10, 3, -7],
      ['CTR-552', 7, 7, 0],
      ['CTR-553', 10, 14, 4],
      ['CTR-554', 5, 3, -2],
      ['CTR-555', 15, 10, -5],
    ],
    reviewField: 'contract_notice_days',
    text: r => `Типовая форма: уведомление за ${r.template_notice_days} раб. дн. Договор ${r.contract_id}: уведомление за ${r.contract_notice_days} раб. дн. Оба пункта относятся к одному основанию уведомления.`,
    check: r => `Отклонение: ${r.contract_notice_days} − ${r.template_notice_days} = ${r.difference_days} раб. дн. При отклонении согласование остаётся за юристом.`,
  },
  'ru-sber-legal-capacity': {
    type: 'Выписка и основание полномочий', file: 'polnomochiya-podpisanta',
    keys: ['organization_id', 'director_id', 'signer_id', 'power_of_attorney', 'valid_until'],
    rows: [
      ['ORG-851', 'PERSON-901', 'PERSON-911', 'POA-831', '2026-12-31'],
      ['ORG-852', 'PERSON-902', 'PERSON-912', 'POA-832', '2027-03-01'],
      ['ORG-853', 'PERSON-903', 'PERSON-913', 'POA-833', '2027-02-28'],
      ['ORG-854', 'PERSON-904', 'PERSON-914', 'POA-834', '2027-06-30'],
      ['ORG-855', 'PERSON-905', 'PERSON-915', 'POA-835', '2026-10-31'],
    ],
    reviewField: 'valid_until',
    text: r => `Организация ${r.organization_id}. Руководитель по выписке: ${r.director_id}. Подписант: ${r.signer_id}. Предъявлена доверенность ${r.power_of_attorney}, срок до ${date(r.valid_until)}. Дата подписания: 20.11.2026.`,
    check: r => `Сопоставить подписанта ${r.signer_id} с доверенностью ${r.power_of_attorney}; срок ${date(r.valid_until)} проверить на дату 20.11.2026.`,
    invalid: r => r.valid_until < '2026-11-20' ? 'На дату подписания срок доверенности истёк. Дело передано на проверку полномочий.' : '',
  },
  'ru-vtb-mobile-identity-ocr': {
    type: 'Паспорт гражданина РФ', file: 'mobile-id', extension: 'jpg',
    documentTypes: {2: 'Свидетельство о рождении', 4: 'Свидетельство о рождении'},
    keys: ['person_id', 'birth_date', 'issue_date'],
    rows: [
      ['PERSON-671', '1990-01-01', '2020-02-10'],
      ['PERSON-672', '1987-04-16', '2022-05-04'],
      ['PERSON-673', '2014-07-29', '2014-08-19'],
      ['PERSON-674', '1983-10-12', '2019-12-06'],
      ['PERSON-675', '2012-02-23', '2021-08-25'],
    ],
    reviewField: 'issue_date',
    text: r => `${r.sourceType.toUpperCase()}\nКод записи: ${r.document_id}\nКод владельца: ${r.person_id}\nДата рождения: ${date(r.birth_date)}\nДата выдачи: ${date(r.issue_date)}`,
    check: r => `Проверить даты в исходном кадре: рождение ${date(r.birth_date)}, выдача ${date(r.issue_date)}. Обе даты относятся к ${r.person_id}.`,
    blur: 'В строке даты выдачи есть блик. Запросить новое фото лицевой стороны целиком.',
    correction: 'Оператор сверил дату выдачи с видимой строкой исходного снимка и внёс исправление.',
  },
  'ru-vtb-payment-ocr': {
    type: 'Фото счёта на оплату', file: 'foto-scheta', extension: 'jpg',
    keys: ['invoice_id', 'recipient_id', 'amount_rub', 'purpose'],
    rows: [
      ['INV-611', 'ORG-651', 15400, 'Канцелярские принадлежности'],
      ['INV-612', 'ORG-652', 38950, 'Комплектующие по спецификации'],
      ['INV-613', 'ORG-653', 7200, 'Доставка материалов'],
      ['INV-614', 'ORG-654', 67500, 'Техническое обслуживание'],
      ['INV-615', 'ORG-655', 22175, 'Аренда оборудования'],
    ],
    reviewField: 'amount_rub',
    text: r => `Счёт ${r.invoice_id}. Получатель: ${r.recipient_id}. К оплате: ${rub(r.amount_rub)}. Назначение: «${r.purpose}».`,
    check: r => `Сумма ${rub(r.amount_rub)} и назначение перенесены из одного счёта ${r.invoice_id}. Реквизиты получателя проверяются отдельно до отправки платежа.`,
  },
  'ru-tbank-document-ocr': {
    type: 'Акт оказанных услуг', file: 'akt-uslug',
    keys: ['act_id', 'contract_id', 'amount_rub', 'service'],
    rows: [
      ['ACT-711', 'CTR-771', 85000, 'Сопровождение'],
      ['ACT-712', 'CTR-772', 64400, 'Настройка оборудования'],
      ['ACT-713', 'CTR-773', 19250, 'Консультация'],
      ['ACT-714', 'CTR-774', 124000, 'Обслуживание рабочих мест'],
      ['ACT-715', 'CTR-775', 56000, 'Подготовка печатных материалов'],
    ],
    reviewField: 'amount_rub',
    text: r => `Акт ${r.act_id} к договору ${r.contract_id}. Услуга: ${r.service}. Принято на сумму ${rub(r.amount_rub)}.`,
    check: r => `Акт ${r.act_id} привязан к договору ${r.contract_id}; вид услуг и сумма сверены с актом, факт подписания проверяется отдельно.`,
  },
  'ru-alfa-corporate-credit-analysis': {
    type: 'Финансовая сводка компании', file: 'finansovyy-profil',
    keys: ['company', 'revenue_mln_rub', 'ebitda_mln_rub', 'net_debt_mln_rub', 'net_debt_ebitda'],
    rows: [
      ['ORG-771', 300, 50, 80, 1.6],
      ['ORG-772', 180, 30, 66, 2.2],
      ['ORG-773', 480, 60, 90, 1.5],
      ['ORG-774', 260, 20, 54, 2.7],
      ['ORG-775', 140, 25, -5, -0.2],
    ],
    reviewField: 'ebitda_mln_rub',
    text: r => `Компания ${r.company}. Выручка ${r.revenue_mln_rub} млн ₽, EBITDA ${r.ebitda_mln_rub} млн ₽, валовой долг ${r.net_debt_mln_rub + 20} млн ₽, денежные средства 20 млн ₽.`,
    check: r => `Чистый долг ${r.net_debt_mln_rub} млн ₽ после вычета денежных средств. Чистый долг / EBITDA = ${number(r.net_debt_ebitda)}.`,
  },
  'ru-alfa-foreign-trade-document-import': {
    type: 'Подписанная версия внешнеторгового договора', file: 'vneshtorgovyy-dogovor',
    keys: ['contract_id', 'currency', 'amount', 'delivery_date', 'counterparty'],
    rows: [
      ['FX-118', 'EUR', 75000, '2026-12-15', 'COMPANY-803'],
      ['FX-119', 'CNY', 148700, '2027-01-27', 'COMPANY-804'],
      ['FX-120', 'AED', 95000, '2027-02-10', 'COMPANY-805'],
      ['FX-121', 'CNY', 31500, '2027-03-03', 'COMPANY-806'],
      ['FX-122', 'EUR', 27450, '2027-02-18', 'COMPANY-807'],
    ],
    reviewField: 'delivery_date',
    text: r => `Контракт ${r.contract_id}. Контрагент ${r.counterparty}. Валюта: ${r.currency}. Сумма: ${number(r.amount)}. Срок поставки: ${date(r.delivery_date)}.`,
    check: r => `В одной подписанной редакции ${r.contract_id} сверить цену ${number(r.amount)} ${r.currency} и срок ${date(r.delivery_date)}.`,
  },
  'ru-mkb-client-document-ocr': {
    type: 'Клиентская анкета', file: 'anketa-klienta',
    keys: ['person_id', 'birth_date', 'city'],
    rows: [
      ['PERSON-311', '1991-03-02', 'Учебный округ А'],
      ['PERSON-312', '1988-09-11', 'Учебный округ Б'],
      ['PERSON-313', '1992-10-08', 'Учебный округ В'],
      ['PERSON-314', '1984-05-17', 'Учебный округ Г'],
      ['PERSON-315', '1999-02-13', 'Учебный округ Д'],
    ],
    reviewField: 'birth_date',
    text: r => `Анкета ${r.person_id}. Код документа: ${r.document_id}. Дата рождения: ${date(r.birth_date)}. Населённый пункт: ${r.city}.`,
    check: r => `Дата рождения и населённый пункт относятся к ${r.person_id} и сверены по анкете ${r.document_id}.`,
  },
  'ru-rosbank-document-ocr': {
    type: 'Платёжное поручение', file: 'platezhnoe-poruchenie',
    keys: ['order_id', 'amount_rub', 'payer', 'recipient', 'date'],
    rows: [
      ['PP-467', 56000, 'ORG-461', 'ORG-491', '2026-11-20'],
      ['PP-468', 17280, 'ORG-462', 'ORG-492', '2026-11-21'],
      ['PP-469', 39950, 'ORG-463', 'ORG-493', '2026-11-22'],
      ['PP-470', 92400, 'ORG-464', 'ORG-494', '2026-11-23'],
      ['PP-471', 12900, 'ORG-465', 'ORG-495', '2026-11-24'],
    ],
    reviewField: 'amount_rub',
    text: r => `Поручение ${r.order_id} от ${date(r.date)}. Плательщик ${r.payer}; получатель ${r.recipient}. Сумма: ${rub(r.amount_rub)}.`,
    check: r => `Плательщик ${r.payer} и получатель ${r.recipient} разнесены по разным колонкам, сумма проверена по поручению.`,
  },
  'ru-sinara-handwritten-onboarding': {
    type: 'Анкета с рукописной отметкой', file: 'anketa-so-shtampom', extension: 'png',
    keys: ['stamp_date', 'employee_id', 'stamp_type'],
    rows: [
      ['2026-11-20', 'EMP-141', 'Проверено'],
      ['2026-11-22', 'EMP-142', 'Принято'],
      ['2026-11-23', 'EMP-143', 'Проверено'],
      ['2026-11-24', 'EMP-144', 'Уточнено'],
      ['2026-11-25', 'EMP-145', 'Принято'],
    ],
    reviewField: 'stamp_date',
    text: r => `Рукописная пометка в анкете: «${r.stamp_type} ${date(r.stamp_date)}, сотрудник ${r.employee_id}».`,
    check: r => `Сверить расшифровку рукописной записи ${date(r.stamp_date)} и учётный код ${r.employee_id} с оригиналом.`,
  },
  'ru-bspb-passport-ocr': {
    type: 'Паспорт гражданина РФ', file: 'office-id',
    keys: ['person_id', 'birth_date', 'synthetic'],
    rows: [
      ['PERSON-151', '1988-04-12', true],
      ['PERSON-152', '1991-07-08', true],
      ['PERSON-153', '1986-02-06', true],
      ['PERSON-154', '1994-09-18', true],
      ['PERSON-155', '1996-12-23', true],
    ],
    reviewField: 'birth_date',
    text: r => `ПАСПОРТ ГРАЖДАНИНА РФ\nКод записи: ${r.document_id}\nКод владельца: ${r.person_id}\nДата рождения: ${date(r.birth_date)}`,
    check: r => `Сверить дату рождения по документу ${r.document_id} и связь с карточкой ${r.person_id}.`,
  },
};

const fixtures = { ...localFixtures, ...bankDocumentFixtures };

const columnLabels = {
  case_id: 'Дело', document_id: 'Документ', file_name: 'Файл', document_type: 'Тип документа',
  captured_at: 'Время получения', pages: 'Страниц', page: 'Страница', block: 'Блок оригинала',
  person_id: 'Код лица', birth_date: 'Дата рождения', issue_date: 'Дата выдачи',
  verification: 'Результат проверки', reviewed_at: 'Время проверки', sync_status: 'Статус передачи',
  needs_review: 'Нужна сверка', checked_field: 'Поле на контроле', checked_value: 'Значение после сверки',
  organization_id: 'Организация', registry_date: 'Дата выписки', new_address: 'Адрес из выписки',
  revenue: 'Выручка', valuation_rub: 'Оценка, ₽', added_field: 'Новое поле',
  requested_limit_mln_rub: 'Запрошенный лимит, млн ₽', waybill_quantity: 'Количество по накладной',
  contract_notice_days: 'Срок по договору, раб. дн.', valid_until: 'Доверенность действительна до',
  ebitda_mln_rub: 'EBITDA, млн ₽', delivery_date: 'Дата поставки', requested_rub: 'Запрошено, ₽',
  contract_id: 'Договор', invoice_rub: 'Сумма счёта, ₽', completion_date: 'Срок завершения',
  area_sqm: 'Площадь, м²', stamp_date: 'Дата штампа',
  amount: 'Сумма в валюте', article: 'Статья бюджета', attachment_present: 'Есть приложение',
  beneficiary_form_present: 'Есть сведения о бенефициарах', budget_rub: 'Лимит, ₽',
  building_id: 'Дом', company: 'Компания', contractor: 'Подрядчик', counterparty: 'Контрагент',
  debt_ebitda: 'Долг / EBITDA', debt_mln_rub: 'Долг, млн ₽', difference_days: 'Отклонение, раб. дн.',
  director_changed: 'Руководитель сменился', director_id: 'Код руководителя', employee_id: 'Код сотрудника',
  expenses: 'Расходы', floor: 'Этаж', invoice_id: 'Счёт', invoice_quantity: 'Количество по счёту',
  letter_id: 'Письмо', net_debt_ebitda: 'Чистый долг / EBITDA', net_debt_mln_rub: 'Чистый долг, млн ₽',
  new_version: 'Новая редакция', old_address: 'Адрес в карточке', old_version: 'Прежняя редакция',
  order_id: 'Платёжное поручение', paid_rub: 'Оплачено, ₽', payer: 'Плательщик', pledge_signed: 'Залог подписан',
  power_of_attorney: 'Доверенность', price_rub: 'Цена, ₽', profit: 'Прибыль или убыток', project_id: 'Проект',
  property_id: 'Объект', purpose: 'Назначение', recipient: 'Получатель', recipient_id: 'Код получателя',
  remaining_after_rub: 'Остаток после оплаты, ₽', remaining_rub: 'Остаток по строке, ₽',
  revenue_mln_rub: 'Выручка, млн ₽', rights_extract_present: 'Есть выписка о правах',
  rule_id: 'Учебное правило', sender: 'Отправитель', service: 'Услуга', signer_id: 'Код подписанта',
  stamp_type: 'Тип штампа', supplier_id: 'Код поставщика', synthetic: 'Учебный макет',
  template_notice_days: 'Срок по шаблону, раб. дн.', valuation_date: 'Дата оценки',
  act_id: 'Акт', affected_process: 'Затронутый процесс', city: 'Населённый пункт',
};

const artifactTitles = {
  original: 'Фрагменты исходных документов',
  ocr: 'Распознанный текст по блокам',
  fields: 'Извлечённые поля и расчёты до проверки',
};

const calculatedFields = {
  'legal-contract-review': ['difference_days'],
  'ru-alfa-corporate-credit-analysis': ['net_debt_ebitda'],
  'ru-alfa-government-contract-payment-check': ['remaining_after_rub'],
  'ru-domrf-project-finance-payment-control': ['remaining_rub'],
};

const missing = '[неразборчиво]';
const missed = '[не распознано]';

function obscureValue(text, value, placeholder) {
  const formatted = [
    typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? date(value) : undefined,
    typeof value === 'number' ? number(value) : undefined,
    String(value),
  ].find(candidate => candidate && text.includes(candidate));
  if (!formatted) throw new Error(`The source does not contain review value ${value}: ${text}`);
  const start = text.lastIndexOf(formatted);
  return text.slice(0, start) + placeholder + text.slice(start + formatted.length);
}

function makeDocumentRows(demo, fixture, values, index) {
  const key = String(index + 1).padStart(2, '0');
  const prefix = fixture.file.toUpperCase();
  const ids = {case_id: `CASE-${prefix}-${key}`, document_id: `DOC-${prefix}-${key}`};
  const domain = Object.fromEntries(fixture.keys.map((field, position) => [field, values[position]]));
  const sourceType = fixture.documentTypes?.[index] || fixture.type;
  const record = {...ids, ...domain, sourceType};
  const original = fixture.text(record);
  const correction = index === 1;
  const retake = index === 2;
  const retry = index === 3;
  const issue = retake ? '' : fixture.invalid?.(record) || '';
  const raw = retake ? obscureValue(original, record[fixture.reviewField], missing) : original;
  const recognized = correction ? obscureValue(raw, record[fixture.reviewField], missed) : raw;
  const beforeReview = {...domain};
  if (correction || retake) {
    beforeReview[fixture.reviewField] = null;
    for (const field of calculatedFields[demo.id] || []) beforeReview[field] = null;
  }

  const source = `${ids.document_id} / стр. 1 / B-01`;
  const hours = ['09:12', '09:48', '10:25', '11:06', '12:40'];
  const reviewHours = ['09:18', '09:56', null, '11:13', '12:47'];
  const timestamp = time => time && `2026-11-27T${time}:00+03:00`;
  const label = columnLabels[fixture.reviewField] || fixture.reviewField;
  const unreadable = fixture.blur || `Поле «${label}» не читается. Запросить новую копию страницы.`;
  const verification = retake ? 'Ожидает повторного получения' : issue ? 'Расхождение подтверждено' : 'Подтверждено сотрудником';
  const syncStatus = retake || issue ? 'Остановлена' : retry ? 'Ожидает повтора' : 'Передано';
  const checkResult = retake ? unreadable : correction ? `Поле «${label}» пропущено при распознавании. Сверить с оригиналом.` : issue || 'Основные проверки пройдены';
  const reviewAction = retake ? unreadable : correction
    ? fixture.correction || `Поле «${label}» заполнено после сверки с оригиналом. Повторный контроль пройден.`
    : issue || 'Реквизиты сверены по исходному документу.';

  return {
    files: {
      ...ids,
      file_name: `${fixture.file}-${key}.${fixture.extension || 'pdf'}`,
      document_type: sourceType,
      captured_at: timestamp(hours[index]),
      pages: 1,
    },
    original: {...ids, page: 1, block: 'B-01', text: raw},
    ocr: {...ids, page: 1, block: 'B-01', text: recognized},
    fields: {...ids, ...beforeReview, source, needs_review: correction || retake},
    checks: {
      ...ids,
      check: correction || retake ? `Читаемость и наличие поля «${label}»` : fixture.check(record),
      result: checkResult,
      action: retake ? 'Запросить новую копию' : correction ? 'Сверить вручную' : issue ? 'Передать в профильную очередь' : 'Передать на подтверждение',
    },
    review: {
      ...ids,
      checked_field: label,
      checked_value: retake ? null : record[fixture.reviewField],
      action: reviewAction,
      owner: 'Ответственный оператор',
      reviewed_at: timestamp(reviewHours[index]),
    },
    result: {
      ...ids,
      ...Object.fromEntries(fixture.keys.map(field => [field, retake ? null : domain[field]])),
      verification,
      reviewed_at: timestamp(reviewHours[index]),
      source,
      sync_status: syncStatus,
    },
  };
}

export function expandDocumentRecords(demo) {
  const fixture = fixtures[demo.id];
  if (demo.analogApproach || demo.family !== 'Документы и проверки' || !fixture) return;

  const rows = fixture.rows.map((values, index) => makeDocumentRows(demo, fixture, values, index));
  demo.artifacts = demo.artifacts.map(artifact => {
    if (!Object.hasOwn(rows[0], artifact.id)) return artifact;
    const note = artifact.id === 'result'
      ? 'К отправке принимаются только подтверждённые дела. Если передача недоступна, повтор использует тот же идентификатор дела и документа.'
      : artifact.note || '';
    const updated = T(artifact.id, artifactTitles[artifact.id] || artifact.title, rows.map(row => row[artifact.id]), note);
    for (const column of updated.columns) {
      if (columnLabels[column.key]) column.description = column.label = columnLabels[column.key];
    }
    return updated;
  });

  demo.stages[2].check = 'Проверяем связность реквизитов и предметные правила по каждой строке «Проверки до передачи результата».';
  demo.stages[3].check = 'При пропуске распознавания оператор сверяет значение с оригиналом. Неразборчивый оригинал требует новой копии.';
  demo.stages[4].description = 'Сохраняем результат проверки. Подтверждённое дело передаём с исходным идентификатором, неподтверждённое оставляем в очереди.';
  demo.stages[4].check = 'Система назначения приняла ту же версию документа. Непереданные дела остаются в очереди с причиной или статусом повтора.';
  demo.outcome = `${demo.artifacts.find(artifact => artifact.id === demo.result).title}. Можно сопоставить исходные данные, решение проверяющего и статус передачи по пяти делам.`;
  demo.validation = 'Пять дел показывают работу процесса. Метрики иллюстрируют отдельный тестовый отчёт по 100 критичным полям и 10 дефектам. Для пилота нужно подготовить независимую выборку по клиентам и шаблонам. Плановый объём указан в исходных данных идеи.';
}
