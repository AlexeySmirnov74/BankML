import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { compactMoney, estimate, num } from '../../assets/model.js';
import { scenarioFor } from '../../assets/scenario.js';
import { ideas } from './catalog-fixture.js';

const prototypeUrl = '/projects/client-knowledge-assistant/?tab=economics';
const overviewUrl = '/projects/client-knowledge-assistant/';

async function openPrototype(page) {
  await page.goto(prototypeUrl);
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  const panel = page.locator('.quick-economics');
  await expect(panel).toBeVisible();
  return {
    panel,
    form: panel.locator('#quick-economics-form'),
    results: panel.locator('#quick-economics-results'),
    calculate: panel.getByRole('button', { name: 'Рассчитать', exact: true })
  };
}

test('Оценка в шапке доступна на всех вкладках, обновляется и открывает калькулятор', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(overviewUrl);
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  const preview = page.locator('.project-budget-preview');
  const amount = key => preview.locator(`[data-project-budget-metric=${key}]`);
  const context = preview.locator('[data-project-budget-context]');
  await expect(preview).toBeInViewport();
  await expect(page.locator('.project-lead .project-thumbnail')).toHaveCount(0);
  await expect(context).toHaveText(/Свой контур с GPU · 100\s*000 сообщений\/мес\./u);
  await expect(amount('pilot')).toHaveText('1,11 млн ₽');
  await expect(amount('launch')).toHaveText('11,64 млн ₽');
  await expect(amount('operations')).toHaveText('518 тыс. ₽');
  await expect(amount('tco')).toHaveText('30,15 млн ₽');
  const desktop = await preview.boundingBox();
  const title = await page.locator('.project-lead h1').boundingBox();
  expect(desktop.x).toBeGreaterThan(title.x + title.width);

  const tabs = page.locator('.content-tabs');
  for (const tab of ['data', 'resources', 'economics', 'quality', 'requirements', 'overview']) {
    const control = tabs.locator(`[data-tab=${tab}]`);
    await control.click();
    await expect(control).toHaveAttribute('aria-current', 'page');
    await expect(preview).toBeInViewport();
    await expect(amount('tco')).toHaveText('30,15 млн ₽');
  }

  await preview.getByRole('button', { name: 'К расчёту' }).click();
  await expect(page).toHaveURL(prototypeUrl);
  await expect(preview).toBeVisible();
  await expect(page.locator('#budget-calculator')).toBeFocused();
  await page.locator('#quick-monthlyInquiries').fill('20000');
  await page.locator('#quick-environment').selectOption('cloud');
  await page.locator('#quick-economics-submit').click();
  const adjusted = {};
  for (const key of ['pilot', 'operations', 'tco']) {
    adjusted[key] = await page.locator(`[data-quick-metric=${key}]`).innerText();
  }
  await expect(context).toHaveText(/Корпоративное облако · 40\s*000 сообщений\/мес\./u);
  for (const [key, value] of Object.entries(adjusted)) await expect(amount(key)).toHaveText(value);
  await expect(preview.getByText('Переход в эксплуатацию', { exact: true })).toBeVisible();
  await expect(amount('launch')).toHaveText('1,14 млн ₽');
  await preview.getByRole('button', { name: 'К расчёту' }).click();
  await expect(page.locator('#budget-calculator')).toBeFocused();

  await page.setViewportSize({ width: 320, height: 800 });
  await page.reload();
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  await expect(amount('tco')).toHaveText(adjusted.tco);
  const mobile = await preview.boundingBox();
  const intro = await page.locator('.project-lead .idea-summary').boundingBox();
  expect(mobile.y).toBeGreaterThanOrEqual(intro.y + intro.height);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);

  await page.goto(`${overviewUrl}?tab=resources`);
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  await expect(tabs.locator('[data-tab=resources]')).toHaveAttribute('aria-current', 'page');
  await expect(amount('tco')).toHaveText(adjusted.tco);
  await page.locator('.calculation-settings > summary').click();
  await page.locator('#param-monthly').fill('62000');
  await page.locator('#param-monthly').press('Tab');
  await expect(context).toHaveText(/Корпоративное облако · 62\s*000 сообщений\/мес\./u);
  await expect(amount('tco')).not.toHaveText(adjusted.tco);

  await page.goto('/projects/employee-knowledge/');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  await expect(preview).toBeVisible();
  await expect(page.locator('.project-lead .project-thumbnail')).toHaveCount(0);
});

const budgetCases = [
  ['employee-knowledge', 'data'],
  ['call-summary-quality', 'resources'],
  ['credit-document-extraction', 'resources'],
  ['transaction-fraud-scoring', 'quality'],
  ['treasury-market-briefing', 'requirements'],
  ['aml-investigation-copilot', 'overview'],
  ['ru-atb-loan-face-match', 'data'],
  ['ru-psb-payment-scan', 'resources'],
  ['ru-otp-collections-call-summary', 'economics'],
  ['ru-gazprombank-aml-payment-ner', 'quality'],
  ['ru-vtb-real-estate-project-geoautoml', 'overview'],
  ['ru-sber-oros-construction-project-control', 'requirements'],
  ['ru-bspb-passport-ocr', 'data']
];

for (const [id, tab] of budgetCases) {
  test(`Шапка загружается с расчётом проекта ${id} на вкладке ${tab}`, async ({ page }) => {
    const narrow = ['call-summary-quality', 'ru-bspb-passport-ocr'].includes(id);
    await page.setViewportSize({ width: narrow ? 320 : 1440, height: 900 });
    const idea = ideas.find(item => item.id === id);
    await page.goto(`/projects/${id}/${tab === 'overview' ? '' : `?tab=${tab}`}`);
    await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
    await expect(page.locator(`.content-tabs [data-tab=${tab}]`)).toHaveAttribute('aria-current', 'page');
    const preview = page.locator('.project-budget-preview');
    await expect(preview).toBeInViewport();
    await expect(preview.locator('[data-project-budget-context]'))
      .toContainText(`${num(idea.workload.defaultMonthly)} ${idea.workload.unit}/мес.`);
    await expect(preview.locator('[data-project-budget-metric]')).toHaveCount(4);
    await expect(preview.locator('.project-budget-note')).toHaveCount(idea.implementation ? 1 : 0);
    if (idea.implementation) await expect(preview.locator('.project-budget-note')).toHaveText('Оценка BankML для аналогичного запуска.');
    await expect(page.locator('.project-lead .project-thumbnail')).toHaveCount(0);
    if (id === 'transaction-fraud-scoring') await expect(preview).toContainText('Свой контур без GPU');
    if (narrow) expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  });
}

test('Обычный калькулятор обновляет шапку без потери фокуса, включая сохранение и импорт', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const projectUrl = '/projects/employee-knowledge/';
  await page.goto(projectUrl);
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  const preview = page.locator('.project-budget-preview');
  const context = preview.locator('[data-project-budget-context]');
  const total = preview.locator('[data-project-budget-metric=tco]');

  await preview.getByRole('button', { name: 'К расчёту' }).click();
  await expect(page).toHaveURL(`${projectUrl}?tab=economics`);
  const calculator = page.locator('#budget-calculator');
  await expect(calculator).toBeFocused();
  await calculator.locator('.economic-full > summary').click();
  await calculator.locator('[data-econ=environment]').selectOption('cloud');
  await expect(context).toContainText('Корпоративное облако');
  await expect(preview.getByText('Переход в эксплуатацию', { exact: true })).toBeVisible();

  const volume = calculator.locator('input[type=number][data-econ=monthly]');
  await volume.scrollIntoViewIfNeeded();
  await volume.focus();
  const position = await volume.evaluate(el => el.getBoundingClientRect().top);
  await volume.fill('13579');
  await expect(volume).toBeFocused();
  expect(Math.abs(await volume.evaluate(el => el.getBoundingClientRect().top) - position)).toBeLessThan(2);
  await expect(context).toHaveText(/Корпоративное облако · 13\s*579 запросов\/мес\./u);
  const savedTotal = await total.innerText();
  await expect(calculator.locator('.economic-results').getByText(`TCO за 36 месяцев · ${savedTotal}`, { exact: true })).toBeVisible();
  await page.locator('.content-tabs [data-tab=quality]').click();
  await expect(total).toHaveText(savedTotal);
  await page.reload();
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  await expect(total).toHaveText(savedTotal);

  const idea = ideas.find(item => item.id === 'employee-knowledge');
  const salaries = JSON.parse(readFileSync(new URL('../../data/salaries.json', import.meta.url), 'utf8'));
  const scenario = scenarioFor(idea, { monthly: 22000, environment: 'cpu' });
  await page.locator('#scenario-file').setInputFiles({
    name: 'scenario.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(scenario))
  });
  await expect(calculator.locator('[data-econ=environment]')).toHaveValue('cpu');
  await expect(context).toHaveText(/Свой контур на CPU · 22\s*000 запросов\/мес\./u);
  await expect(total).toHaveText(compactMoney(estimate(idea, salaries, scenario.settings).economics.tco36));
});

test('Быстрый расчёт виден сразу, подробный состав команды раскрывается по запросу', async ({ page }) => {
  const { panel, form, results, calculate } = await openPrototype(page);
  const team = page.locator('.quick-economics-team');
  await expect(team).toContainText(/пилот/i);
  await expect(team).toContainText(/эксплуатаци/i);
  const details = team.locator('.quick-economics-team-details');
  await expect(details).not.toHaveAttribute('open', '');
  await details.locator(':scope > summary').click();
  await expect(details).toHaveAttribute('open', '');
  await expect(details.locator('[data-staffing-role]').first()).toBeVisible();

  const core = form.locator('.quick-economics-fields').first();
  await expect(core.getByRole('spinbutton')).toHaveCount(3);
  await expect(core.getByRole('combobox')).toHaveCount(1);
  await expect(core.locator('[name=monthlyInquiries]')).toHaveValue('50000');
  await expect(core.locator('[name=beforeMinutes]')).toHaveValue('6');
  await expect(core.locator('[name=afterMinutes]')).toHaveValue('2');
  await expect(core.locator('[name=environment]')).toHaveValue('onprem');
  await expect(calculate).toBeVisible();
  await expect(results.locator('[data-quick-metric=hours]')).toContainText(/2\s*333[,.]3/u);
  for (const metric of ['pilot', 'operations', 'tco']) {
    await expect(results.locator(`[data-quick-metric=${metric}]`)).toContainText(/\d.*₽/u);
  }
  await expect(results.locator('[data-quick-cost-chart]').getByRole('img', {
    name: /Команда пилота.*Промышленный переход.*Закупка.*Эксплуатация/u
  })).toBeVisible();
  const inquiries = results.locator('[data-quick-flow=inquiries]');
  const messages = results.locator('[data-quick-flow=messages]');
  await expect(inquiries).toHaveText(/50\s*000 обращений/u);
  await expect(messages).toHaveText(/100\s*000 сообщений/u);
  const assumptions = panel.locator('details.quick-economics-assumptions');
  await assumptions.locator(':scope > summary').click();
  const ratio = assumptions.locator('[name=messagesPerInquiry]');
  await expect(ratio).toHaveAccessibleName(/сообщени.+обращени/iu);
  await expect(ratio).toHaveValue('2');
  await ratio.fill('3');
  await expect(messages).toHaveText(/100\s*000 сообщений/u);
  await assumptions.getByRole('button', { name: 'Применить вводные' }).click();
  await expect(messages).toHaveText(/150\s*000 сообщений/u);
  await expect(inquiries).toHaveText(/50\s*000 обращений/u);
  await expect(results.locator('[data-quick-metric=hours]')).toContainText(/2\s*333[,.]3/u);
  const feedback = assumptions.locator('#quick-feedback-advanced');
  await expect(feedback).toHaveAttribute('data-state', 'success');
  const costChange = feedback.locator('[data-quick-delta=tco]');
  await expect(costChange).toContainText(/стоимость за три года/iu);
  const costBefore = costChange.locator('[data-quick-before]');
  const costAfter = costChange.locator('[data-quick-after]');
  await expect(costBefore).toContainText(/\d.*₽/u);
  await expect(costAfter).toContainText(/\d.*₽/u);
  await expect(costAfter).not.toHaveText(await costBefore.innerText());
  const messageChange = feedback.locator('[data-quick-delta=messages]');
  await expect(messageChange.locator('[data-quick-before]')).toHaveText(/100\s*000/u);
  await expect(messageChange.locator('[data-quick-after]')).toHaveText(/150\s*000/u);
  const inputs = feedback.locator('details.quick-feedback-inputs');
  await inputs.locator(':scope > summary').click();
  const ratioChange = inputs.locator('[data-quick-input-change=messagesPerInquiry]');
  await expect(ratioChange).toBeVisible();
  await expect(ratioChange).toContainText(/сообщений на обращение/iu);
  await expect(ratioChange.locator('[data-quick-before]')).toHaveText('2');
  await expect(ratioChange.locator('[data-quick-after]')).toHaveText('3');
});

test('Изменения нагрузки, времени и контура применяются по кнопке', async ({ page }) => {
  const { form, results, calculate } = await openPrototype(page);
  const monthly = form.locator('[name=monthlyInquiries]');
  const before = form.locator('[name=beforeMinutes]');
  const after = form.locator('[name=afterMinutes]');
  const environment = form.locator('[name=environment]');
  const status = form.locator('#quick-economics-status');
  const hours = results.locator('[data-quick-metric=hours]');
  const tco = results.locator('[data-quick-metric=tco]');

  await after.fill('3');
  await expect(status).toContainText('Есть изменения');
  await expect(hours).toContainText(/2\s*333[,.]3/u);
  await calculate.click();
  await expect(hours).toContainText(/1\s*750/u);
  const feedback = form.locator('#quick-feedback-main');
  await expect(feedback).toBeVisible();
  await expect(feedback).toHaveAttribute('data-state', 'success');
  await expect(feedback).toContainText('Расчёт обновлён');
  const hoursChange = feedback.locator('[data-quick-delta=hours]');
  await expect(hoursChange.locator('[data-quick-before]')).toContainText(/2\s*333[,.]3/u);
  await expect(hoursChange.locator('[data-quick-after]')).toContainText(/1\s*750/u);

  const appliedTco = await tco.innerText();
  await monthly.fill('54321');
  await before.fill('9');
  await environment.selectOption('cloud');
  await expect(hours).toContainText(/1\s*750/u);
  await expect(tco).toHaveText(appliedTco);
  await calculate.click();
  await expect(hours).not.toContainText(/1\s*750/u);
  await expect(tco).not.toHaveText(appliedTco);
  await expect(environment).toHaveValue('cloud');
  await expect(results.locator('[data-quick-cost-chart]')).toBeVisible();
  const savedHours = await hours.innerText();
  await page.reload();
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  await expect(monthly).toHaveValue('54321');
  await expect(environment).toHaveValue('cloud');
  await expect(hours).toHaveText(savedHours);
});

test('Ошибки в дополнительных вводных сохраняют расчёт, черновик и место на странице', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const { panel, results } = await openPrototype(page);
  const initial = await results.innerText();
  const assumptions = panel.locator('details.quick-economics-assumptions');
  await assumptions.locator(':scope > summary').click();

  const invalidFields = ['messagesPerInquiry', 'salaryFactor', 'buildMonths'];
  const fields = [...invalidFields, 'employees'];
  for (const name of fields) await assumptions.locator(`[name=${name}]`).fill('0');
  const apply = assumptions.getByRole('button', { name: 'Применить вводные' });
  await apply.evaluate(button => button.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await apply.click();

  const feedback = assumptions.locator('#quick-feedback-advanced');
  await expect(feedback).toHaveAttribute('role', 'status');
  await expect(feedback).toHaveAttribute('data-state', 'error');
  await expect(feedback).toContainText('Расчёт не изменился');
  await expect(feedback).toContainText(/\b3\b/u);
  await expect(feedback.getByRole('link')).toHaveCount(3);
  const ratioLink = feedback.locator('a[data-quick-fix=messagesPerInquiry]');
  await expect(ratioLink).toBeVisible();
  await expect(ratioLink).toHaveAccessibleName(/сообщений на обращение/iu);
  await expect(feedback.getByRole('link', { name: /множитель окладов/iu })).toBeVisible();
  await expect(feedback.getByRole('link', { name: /длительность пилота/iu })).toBeVisible();
  await expect(results).toHaveText(initial, { useInnerText: true });
  for (const name of fields) await expect(assumptions.locator(`[name=${name}]`)).toHaveValue('0');
  for (const name of invalidFields) {
    const field = assumptions.locator(`[name=${name}]`);
    await expect(field).toHaveAttribute('aria-invalid', 'true');
    await expect(field).not.toBeFocused();
  }
  await expect(assumptions.locator('[name=employees]')).not.toHaveAttribute('aria-invalid', 'true');
  await expect(apply).toBeInViewport();
  await expect(feedback).toBeInViewport();

  const ratio = assumptions.locator('[name=messagesPerInquiry]');
  await ratioLink.click();
  await expect(ratio).toBeFocused();
  await expect(ratio).toBeInViewport();
});

test('Цена облака в собственном контуре сохраняется с сообщением о прежних показателях', async ({ page }) => {
  const { panel, form, results } = await openPrototype(page);
  await expect(form.locator('[name=environment]')).toHaveValue('onprem');
  const initial = await results.innerText();
  const assumptions = panel.locator('details.quick-economics-assumptions');
  await assumptions.locator(':scope > summary').click();
  const cloudBase = assumptions.locator('[name=cloudBase]');
  await expect(cloudBase).toHaveValue('150000');
  await cloudBase.fill('250000');
  await assumptions.getByRole('button', { name: 'Применить вводные' }).click();

  const feedback = assumptions.locator('#quick-feedback-advanced');
  await expect(feedback).toBeVisible();
  await expect(feedback).toHaveAttribute('data-state', 'success');
  await expect(feedback).toContainText('Итоговые показатели остались прежними');
  await expect(feedback).toContainText(/учитываются при выборе корпоративного облака/iu);
  await expect(feedback.locator('[data-quick-delta]')).toHaveCount(0);
  const inputs = feedback.locator('details.quick-feedback-inputs');
  await inputs.locator(':scope > summary').click();
  const cloudChange = inputs.locator('[data-quick-input-change=cloudBase]');
  await expect(cloudChange).toBeVisible();
  await expect(cloudChange).toContainText(/фиксированная плата за облако/iu);
  await expect(cloudChange.locator('[data-quick-before]')).toHaveText(/150\s*000/u);
  await expect(cloudChange.locator('[data-quick-after]')).toHaveText(/250\s*000/u);
  await expect(results).toHaveText(initial, { useInnerText: true });
  await expect(cloudBase).toHaveValue('250000');
});

test('Для эффекта учитывается ручной поток в пределах текущей команды и доли внедрения', async ({ page }) => {
  const { panel, results } = await openPrototype(page);
  const tco = results.locator('[data-quick-metric=tco]');
  const initialTco = await tco.textContent();
  const assumptions = panel.locator('details.quick-economics-assumptions');
  await assumptions.locator(':scope > summary').click();
  await assumptions.locator('[name=eligibleShare]').fill('50');
  await assumptions.locator('[name=employees]').fill('1');
  await assumptions.locator('[name=adoption]').fill('25');
  await assumptions.getByRole('button', { name: 'Применить вводные' }).click();

  const coverage = results.locator('[data-quick-manual-flow]');
  await expect(coverage).toHaveText(/Ручной этап требуется для 25\s*000 обращений\. Команда покрывает 1\s*600, из них 400 входят в расчёт эффекта\./u);
  await expect(results.locator('[data-quick-metric=hours]')).toHaveText('26,7 ч/мес.');
  await expect(results.locator('[data-quick-flow=messages]')).toHaveText(/100\s*000 сообщений/u);
  await expect(tco).toHaveText(initialTco);
});

test('Денежный график появляется после расчёта с явно заданной долей', async ({ page }) => {
  const { panel, results } = await openPrototype(page);
  const cashFlow = results.locator('[data-quick-cashflow]');
  const cash = results.locator('[data-quick-metric=cash]');
  const initialCash = await cash.innerText();
  await expect(cashFlow).toBeHidden();

  const money = panel.locator('details.quick-economics-money');
  await money.locator(':scope > summary').click();
  const realization = money.locator('[name=realizationRatePct]');
  const basis = money.locator('[name=cashBasis]');
  const calculateCash = money.getByRole('button', { name: 'Рассчитать денежный эффект', exact: true });
  const feedback = money.locator('#quick-feedback-money');
  await expect(realization).toBeDisabled();
  await money.locator('[name=effectMode][value=cash]').check();
  await expect(realization).toBeVisible();
  await expect(realization).toBeEnabled();
  await expect(realization).toHaveValue('');
  await basis.selectOption('overtime');
  await calculateCash.click();
  await expect(money.locator('[data-quick-error=realizationRatePct]')).toBeVisible();
  await expect(feedback).toBeVisible();
  await expect(feedback).toHaveAttribute('data-state', 'error');
  await expect(feedback).toContainText('Расчёт не изменился');
  await expect(cash).toHaveText(initialCash);
  await expect(cashFlow).toBeHidden();
  await expect(results.locator('[data-quick-cost-chart]')).toBeVisible();

  await realization.fill('25');
  await expect(cashFlow).toBeHidden();
  await basis.selectOption('');
  await calculateCash.click();
  await expect(money.locator('[data-quick-error=cashBasis]')).toBeVisible();
  await expect(cashFlow).toBeHidden();

  await basis.selectOption('overtime');
  await calculateCash.click();
  await expect(feedback).toBeVisible();
  await expect(feedback).toHaveAttribute('data-state', 'success');
  await expect(cashFlow.getByRole('img', { name: /денежный поток в рублях/iu })).toBeVisible();
  await expect(cash).toHaveText('10,24 млн ₽ / год');
  await expect(results.locator('[data-quick-cash-period]')).toHaveText('За полный год после выхода на плановый охват, до расходов эксплуатации.');
  await expect(cashFlow).toContainText('Окупаемость от старта пилота · 45 мес.');
  await expect(cashFlow).toContainText('−4,95 млн ₽');
  const cashChange = feedback.locator('[data-quick-delta=cash]');
  await expect(cashChange.locator('[data-quick-before]')).toHaveText(initialCash);
  await expect(cashChange.locator('[data-quick-after]')).toHaveText(/10\s*237\s*500\s*₽ \/ год/u);
  await expect(feedback.locator('[data-quick-delta=payback] [data-quick-after]')).toHaveText('45 мес.');
  await expect(feedback.locator('[data-quick-delta=npv] [data-quick-after]')).toHaveText(/[−-]4\s*948\s*786\s*₽/u);
  await expect(results.locator('[data-quick-cost-chart]')).toBeVisible();
});

for (const width of [320, 390]) {
  test(`На телефоне ${width} px результат идёт ниже кнопки и помещается по ширине`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    const { panel, form, results, calculate } = await openPrototype(page);
    await form.locator('[name=monthlyInquiries]').fill('20000');
    await calculate.click();
    const action = await calculate.boundingBox();
    const output = await results.boundingBox();
    expect(output.y).toBeGreaterThanOrEqual(action.y + action.height);
    expect(output.x).toBeGreaterThanOrEqual(0);
    expect(output.x + output.width).toBeLessThanOrEqual(width);
    expect(await panel.evaluate(element => ({
      panelFits: element.scrollWidth <= element.clientWidth,
      pageFits: document.documentElement.scrollWidth <= innerWidth
    }))).toEqual({ panelFits: true, pageFits: true });
    await expect(results.locator('[data-quick-cost-chart]')).toBeVisible();
  });
}

test('Остальные проекты сохраняют подробный калькулятор с пересчётом при вводе', async ({ page }) => {
  await page.goto('/projects/employee-knowledge/?tab=economics');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  await expect(page.locator('.quick-economics')).toHaveCount(0);
  const results = page.locator('.economic-results');
  await expect(results).toContainText('TCO за 36 месяцев');
  const time = results.locator('[data-time-estimate] strong').first();
  const initial = await time.innerText();
  await page.locator('.economic-full > summary').click();
  await page.locator('[data-econ=beforeMinutes]').fill('10');
  await expect(time).not.toHaveText(initial);
});
