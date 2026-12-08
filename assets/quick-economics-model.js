import { estimate, normalizeSettings } from './model.js';
import { quickEconomicsCashBases, quickEconomicsMessageRatio, quickEconomicsProjectId } from './economics.js';

export { quickEconomicsProjectId };

export function quickEconomicsHasCash({ economics: e, settings: s }) {
  return e.valid && ((s.effectMode === 'cash' && s.quickCashBasis && s.realizationRate > 0) || e.direct !== 0 || e.riskBenefit !== 0);
}

const maxMonthlyMessages = 1_000_000_000;
const environments = ['onprem', 'cpu', 'cloud'];
const effectModes = ['capacity', 'cash'];

function readNumber(value) {
  if (typeof value === 'number') return value;
  if (typeof value !== 'string' || value.trim() === '') return null;
  const decimal = value.trim().replace(',', '.');
  return /^(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(decimal) ? Number(decimal) : NaN;
}

const within = (value, min, max) => Number.isFinite(value) && value >= min && value <= max;

export function createQuickEconomicsDraft(idea, settings = {}) {
  const s = normalizeSettings(settings, idea);
  return {
    monthlyInquiries: Math.round(s.monthly / s.messagesPerInquiry),
    messagesPerInquiry: s.messagesPerInquiry,
    beforeMinutes: s.beforeMinutes,
    afterMinutes: s.afterMinutes,
    environment: s.environment,
    effectMode: s.effectMode,
    realizationRatePct: s.quickCashBasis && s.realizationRate > 0 ? Number((s.realizationRate * 100).toPrecision(12)) : '',
    cashBasis: s.quickCashBasis
  };
}

export function validateQuickEconomicsDraft(raw) {
  const monthlyInquiries = readNumber(raw.monthlyInquiries);
  const messagesPerInquiry = readNumber(raw.messagesPerInquiry);
  const beforeMinutes = readNumber(raw.beforeMinutes);
  const afterMinutes = readNumber(raw.afterMinutes);
  const realizationRatePct = readNumber(raw.realizationRatePct);
  const cashBasis = quickEconomicsCashBases.includes(raw.cashBasis) ? raw.cashBasis : '';
  const { environment, effectMode } = raw;
  const errors = {};

  if (!Number.isInteger(monthlyInquiries) || !within(monthlyInquiries, 0, maxMonthlyMessages)) {
    errors.monthlyInquiries = 'Введите целое число обращений от 0 до 1 млрд в месяц.';
  }
  if (!within(messagesPerInquiry, quickEconomicsMessageRatio.min, quickEconomicsMessageRatio.max)) {
    errors.messagesPerInquiry = 'Введите среднее число сообщений от 1 до 100 на обращение.';
  }
  const messageVolume = monthlyInquiries * messagesPerInquiry;
  if (!errors.monthlyInquiries && !errors.messagesPerInquiry && messageVolume > maxMonthlyMessages) {
    errors.monthlyInquiries = 'При таком числе сообщений на обращение объём превышает 1 млрд сообщений в месяц.';
  }
  if (!within(beforeMinutes, 0.001, 10_000)) {
    errors.beforeMinutes = 'Введите время текущего процесса от 0,001 до 10 000 минут на обращение.';
  }
  if (!within(afterMinutes, 0, 10_000)) {
    errors.afterMinutes = 'Введите время с ИИ от 0 до 10 000 минут на обращение.';
  }
  if (!environments.includes(environment)) errors.environment = 'Выберите вариант инфраструктуры.';
  if (!effectModes.includes(effectMode)) errors.effectMode = 'Выберите способ учёта времени.';

  const validRate = within(realizationRatePct, 0, 100) && realizationRatePct > 0;
  if (effectMode === 'cash') {
    if (!validRate) errors.realizationRatePct = 'Введите положительную долю от изменения времени до 100% включительно.';
    if (!cashBasis) errors.cashBasis = 'Укажите, какие расходы изменятся.';
  }

  return {
    fields: {
      monthlyInquiries, messagesPerInquiry,
      monthlyMessages: errors.monthlyInquiries || errors.messagesPerInquiry ? null : Math.round(messageVolume),
      beforeMinutes, afterMinutes, environment, effectMode,
      realizationRatePct: validRate ? realizationRatePct : null,
      cashBasis
    },
    errors
  };
}

export function estimateQuickEconomics(idea, salaries, baseSettings, raw) {
  if (idea.id !== quickEconomicsProjectId) throw new RangeError('Калькулятор обращений доступен в проекте «Ответы клиентам по продуктам и тарифам».');

  const { fields, errors } = validateQuickEconomicsDraft(raw);
  if (Object.keys(errors).length) return { fields, errors, estimate: null, laborHoursBefore: null, laborHoursAfter: null };

  const currentEstimate = estimate(idea, salaries, {
    ...baseSettings,
    monthly: fields.monthlyMessages,
    messagesPerInquiry: fields.messagesPerInquiry,
    beforeMinutes: fields.beforeMinutes,
    afterMinutes: fields.afterMinutes,
    environment: fields.environment,
    effectMode: fields.effectMode,
    realizationRate: (fields.realizationRatePct ?? 0) / 100,
    quickCashBasis: fields.cashBasis
  });
  const laborHoursBefore = currentEstimate.economics.covered * currentEstimate.settings.beforeMinutes / 60;
  const laborHoursAfter = laborHoursBefore - currentEstimate.economics.releasedHours;

  return { fields, errors, estimate: currentEstimate, laborHoursBefore, laborHoursAfter };
}
