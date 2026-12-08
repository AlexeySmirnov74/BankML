import { expect, test } from '@playwright/test';
import { discoveryExamples } from '../../assets/discovery-examples.js';

const comparisonHeading = 'Как может измениться результат';
const signedPercent = /[+−-]\d+(?:,\d+)?\s*%/u;

for (const [id, profile] of Object.entries(discoveryExamples)) {
  test(`Обзор и план проекта ${id} используют один критерий пилота`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const url = `/projects/${id}/`;
    const main = profile.metrics.find(metric => metric.kind === 'outcome');
    const html = await (await page.request.get(url)).text();
    expect(html).toContain(profile.heading);
    expect(html).not.toContain('class="before-after"');

    await page.goto(url);
    await page.locator('body[data-ready=true]').waitFor();
    const change = page.locator('#project-change');
    await expect(change.getByRole('heading', { name: profile.heading })).toBeVisible();
    await expect(change.locator('.discovery-verification')).toContainText(profile.verification);
    await expect(change.getByText('Учебный пример.', { exact: true })).toHaveCount(0);
    await expect(change.getByRole('table', { name: comparisonHeading })).toBeVisible();
    await expect(change.locator('.discovery-check')).toContainText(main.name);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);

    await change.getByRole('button', { name: 'Как измерить' }).click();
    await expect(page).toHaveURL(`${url}?tab=quality`);
    const measurement = page.locator('[data-metric-kind=outcome]');
    await expect(measurement).toHaveCount(1);
    await expect(measurement).toContainText(main.measure);
    await expect(measurement).toContainText(main.source);
    await expect(page.locator('details.quality-example')).toHaveCount(0);

    await page.getByRole('button', { name: 'План запуска', exact: true }).click();
    await expect(page.locator('.discovery-steps h3')).toHaveText(profile.steps.map(step => step.owner));
    await expect(page.locator('.discovery-decision')).toContainText(profile.decision);
    await expect(page.locator('.launch-steps > li')).toHaveCount(6);
  });
}

test('Опубликованный результат GeoAutoML указан рядом со ссылкой, а в пилоте есть свой план замера', async ({ page }) => {
  await page.goto('/projects/ru-vtb-real-estate-project-geoautoml/');
  await page.locator('body[data-ready=true]').waitFor();

  const header = page.locator('.project-heading');
  await expect(header.locator('.project-budget-note')).toHaveText('Оценка BankML для аналогичного запуска.');
  const result = header.locator('.implementation-card .discovery-published');
  await expect(result).toContainText('с месяца до 10 дней');
  await expect(result.getByRole('link')).toHaveAttribute('href', 'https://www.kommersant.ru/doc/6535819');
  await expect(page.locator('.implementation-card')).toContainText('Разбор BankML');

  const change = page.locator('#project-change');
  const overviewEvidence = change.locator('.discovery-comparison-evidence');
  await expect(overviewEvidence).toContainText('месяц');
  await expect(overviewEvidence).toContainText('10 дней');
  await expect(overviewEvidence).not.toContainText(signedPercent);
  await expect(overviewEvidence.getByRole('link')).toHaveAttribute('href', 'https://www.kommersant.ru/doc/6535819');

  await change.getByRole('button', { name: 'Как измерить' }).click();
  const quality = page.getByRole('region', { name: 'Метрики пилота' });
  await expect(quality).toContainText('Исходные значения, период проверки и пороги');
  await expect(quality).not.toContainText('с месяца до 10 дней');
  await expect(result.getByRole('link')).toHaveAttribute('href', 'https://www.kommersant.ru/doc/6535819');
});

test('ОТП показывает сравнимое время, а Газпромбанк сохраняет одиночное опубликованное значение', async ({ page }) => {
  const change = page.locator('#project-change');
  const evidence = change.locator('.discovery-comparison-evidence');

  await page.goto('/projects/ru-otp-collections-call-summary/');
  await page.locator('body[data-ready=true]').waitFor();
  await expect(evidence).toContainText(/7\s*мин|420\s*с/u);
  await expect(evidence).toContainText(/20\s*с/u);
  await expect(evidence).toContainText(/[−-]95,2\s*%/u);
  await expect(evidence.getByRole('link')).toHaveAttribute('href', 'https://www.naumen.ru/events/news/7686/');

  await page.goto('/projects/ru-gazprombank-aml-payment-ner/');
  await page.locator('body[data-ready=true]').waitFor();
  await expect(evidence).toContainText(/90\s*%/u);
  await expect(evidence).not.toContainText(signedPercent);
  await expect(evidence.getByRole('link')).toHaveAttribute('href', 'https://www.gazprombank.tech/blog/1217/');
});

test('Базовый замер метрик показывается на телефоне до и после загрузки спецификации', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  const specification = url => url.pathname === '/data/projects/employee-knowledge.json';
  const table = page.locator('#project-change').getByRole('table', { name: comparisonHeading });
  const unmeasured = table.locator('tbody tr[data-metric-origin="measurement"]')
    .filter({ hasText: 'Замерить до пилота' }).first();
  let release;
  const hold = new Promise(resolve => { release = resolve; });
  await page.route(specification, async route => {
    await hold;
    await route.continue();
  });

  let staticRows;
  try {
    await Promise.all([
      page.waitForRequest(request => specification(new URL(request.url()))),
      page.goto('/projects/employee-knowledge/', { waitUntil: 'commit' })
    ]);
    await expect(table).toBeVisible();
    await expect(unmeasured.getByRole('cell', { name: 'Замерить до пилота' })).toBeVisible();
    await expect(table.getByRole('columnheader', { name: 'Разница' })).toHaveCount(0);
    await expect(unmeasured.getByRole('cell')).toHaveCount(2);
    staticRows = await table.locator('tbody tr').allTextContents();
  } finally {
    release();
  }

  await page.locator('body[data-ready=true]').waitFor();
  await expect(table.locator('tbody tr')).toHaveText(staticRows);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  expect(await table.evaluate(element => element.scrollWidth)).toBeLessThanOrEqual(await table.evaluate(element => element.clientWidth));
});

test('Обзор использует предметные метрики выездной идентификации и антифрода', async ({ page }) => {
  const table = page.locator('#project-change').getByRole('table', { name: comparisonHeading });

  await page.goto('/projects/ru-vtb-mobile-identity-ocr/');
  await page.locator('body[data-ready=true]').waitFor();
  await expect(table.getByRole('rowheader', { name: /с первого предъявления/iu })).toBeVisible();
  await expect(table.getByRole('rowheader', { name: /критичных полях/iu })).toBeVisible();

  await page.goto('/projects/transaction-fraud-scoring/');
  await page.locator('body[data-ready=true]').waitFor();
  await expect(table.getByRole('rowheader', { name: /подтверждённый фрод/iu })).toBeVisible();
  await expect(table.getByRole('rowheader', { name: /охват известных подтверждённых случаев/iu })).toBeVisible();
});

test('Обзор помощника сравнивает качество, повторные обращения и время из калькулятора', async ({ page }) => {
  const url = '/projects/client-knowledge-assistant/';
  await page.setViewportSize({ width: 320, height: 800 });
  const html = await (await page.request.get(url)).text();
  expect(html).toContain('Как может измениться результат');

  await page.goto(url);
  await page.locator('body[data-ready=true]').waitFor();
  const change = page.locator('#project-change');
  const table = change.getByRole('table', { name: comparisonHeading });
  const answerQuality = table.getByRole('row', { name: /Полезные ответы с источником/u });
  await expect(answerQuality).toHaveAttribute('data-metric-origin', 'plan');
  await expect(answerQuality.getByRole('cell')).toHaveText(['80%', '90%', '+10 п. п.']);
  await expect(table.getByRole('row', { name: /Повтор по теме/u }).getByRole('cell')).toHaveText(['18%', '12%', '−6 п. п.']);
  const timeRow = table.getByRole('row', { name: /Время сотрудника/u });
  await expect(timeRow).toHaveAttribute('data-metric-origin', 'calculation');
  const time = timeRow.getByRole('cell');
  await expect(time).toHaveText(['6 мин', '2 мин', '−66,7%']);
  await expect(change.locator('.discovery-comparison-impact')).toContainText(/35\s*000 из 50\s*000 обращений.*2\s*333,3 ч в месяц/u);
  expect(await table.evaluate(element => element.scrollWidth)).toBeLessThanOrEqual(await table.evaluate(element => element.clientWidth));

  await page.locator('.content-tabs [data-tab=economics]').click();
  await page.locator('#quick-beforeMinutes').fill('10');
  await page.locator('#quick-afterMinutes').fill('5');
  await page.locator('#quick-economics-submit').click();
  await page.locator('.content-tabs [data-tab=overview]').click();
  await expect(time).toHaveText(['10 мин', '5 мин', '−50%']);
  await expect(change.locator('.discovery-comparison-impact')).toContainText(/2\s*916,7 ч в месяц/u);

  await change.getByRole('button', { name: 'Как измерить' }).click();
  const quality = page.getByRole('region', { name: 'Метрики пилота' });
  await expect(quality).toContainText('полным семидневным окном наблюдения');
  await expect(quality).toContainText('100 вопросов без доступного основания');
});

for (const [id, calculatorHeading] of [
  ['client-knowledge-assistant', 'Быстрая оценка затрат и эффекта'],
  ['ru-vtb-mobile-identity-ocr', 'Калькулятор затрат и эффекта']
]) {
  test(`В обзоре ${id} действия появляются рядом с нужным материалом`, async ({ page }) => {
    const url = `/projects/${id}/`;
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(url);
    await page.locator('body[data-ready=true]').waitFor();

    const toolbar = page.locator('.project-toolbar');
    await expect(page.locator('.project-lead .project-budget-preview')).toBeVisible();
    await expect(toolbar.locator('.project-actions [data-brief]')).toHaveCount(0);
    await expect(toolbar.getByRole('button', { name: 'Сравнить', exact: true })).toBeVisible();
    await expect(toolbar.getByRole('button', { name: 'В портфель', exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'Посмотреть вход и результат' }).click();
    const example = page.locator('#project-data-example');
    await expect(example).toBeFocused();
    await expect(example).toBeInViewport();
    await expect(page.locator('.example-pair .artifact-records tbody tr')).toHaveCount(10);
    await expect(page).toHaveURL(url);

    await page.getByRole('button', { name: 'Проверить на своих вводных' }).click();
    await expect(page).toHaveURL(`${url}?tab=economics`);
    const calculator = page.locator('#budget-calculator');
    await expect(calculator).toBeFocused();
    await expect(calculator.getByRole('heading', { name: calculatorHeading })).toBeInViewport();

    await page.locator('.content-tabs [data-tab=overview]').click();
    await page.locator('.guide-export').getByRole('button', { name: 'Собрать черновик требований' }).click();
    const dialog = page.getByRole('dialog', { name: 'Основа требований к проекту' });
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Закрыть' }).click();
    await toolbar.getByText('Сохранить материалы', { exact: true }).click();
    await toolbar.getByRole('button', { name: 'Основа требований · Markdown' }).click();
    await expect(dialog).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  });
}
