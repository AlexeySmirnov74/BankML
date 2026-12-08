import { expect, test } from '@playwright/test';

const prototypeUrl = '/projects/client-knowledge-assistant/?tab=economics';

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
    name: /Пилот.*Промышленный переход.*Закупка.*Эксплуатация/u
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
});

test('Изменения нагрузки, времени и контура применяются по кнопке', async ({ page }) => {
  const { form, results, calculate } = await openPrototype(page);
  const monthly = form.locator('[name=monthlyInquiries]');
  const before = form.locator('[name=beforeMinutes]');
  const after = form.locator('[name=afterMinutes]');
  const environment = form.locator('[name=environment]');
  const status = form.getByRole('status');
  const hours = results.locator('[data-quick-metric=hours]');
  const tco = results.locator('[data-quick-metric=tco]');

  await after.fill('3');
  await expect(status).toContainText('Есть изменения');
  await expect(hours).toContainText(/2\s*333[,.]3/u);
  await calculate.click();
  await expect(status).toContainText('Расчёт обновлён');
  await expect(hours).toContainText(/1\s*750/u);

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
  await expect(realization).toBeDisabled();
  await money.locator('[name=effectMode][value=cash]').check();
  await expect(realization).toBeVisible();
  await expect(realization).toBeEnabled();
  await expect(realization).toHaveValue('');
  await basis.selectOption('overtime');
  await calculateCash.click();
  await expect(money.locator('[data-quick-error=realizationRatePct]')).toBeVisible();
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
  await expect(cashFlow.getByRole('img', { name: /денежный поток в рублях/iu })).toBeVisible();
  await expect(cash).not.toHaveText(initialCash);
  await expect(cash).toContainText(/\d.*₽/u);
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
  await page.locator('[data-econ=beforeMinutes]').fill('10');
  await expect(time).not.toHaveText(initial);
});
