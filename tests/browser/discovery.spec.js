import { expect, test } from '@playwright/test';
import { discoveryExamples } from '../../assets/discovery-examples.js';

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

  const result = page.locator('.implementation-card .discovery-published');
  await expect(result).toContainText('с месяца до 10 дней');
  await expect(result.getByRole('link')).toHaveAttribute('href', 'https://www.kommersant.ru/doc/6535819');
  await expect(page.locator('.implementation-card')).toContainText('Разбор BankML');

  await page.locator('#project-change').getByRole('button', { name: 'Как измерить' }).click();
  const quality = page.getByRole('region', { name: 'Метрики пилота' });
  await expect(quality).toContainText('Исходные значения, период проверки и пороги');
  await expect(quality).not.toContainText('с месяца до 10 дней');
});

test('Обзор помощника сравнивает качество, повторные обращения и время из калькулятора', async ({ page }) => {
  const url = '/projects/client-knowledge-assistant/';
  await page.setViewportSize({ width: 320, height: 800 });
  const html = await (await page.request.get(url)).text();
  expect(html).toContain('Как может измениться результат');

  await page.goto(url);
  await page.locator('body[data-ready=true]').waitFor();
  const change = page.locator('#project-change');
  const table = change.getByRole('table', { name: 'Как может измениться результат' });
  await expect(table.getByRole('row', { name: /Полезные ответы с источником/u }).getByRole('cell')).toHaveText(['80%', '90%', '+10 п. п.']);
  await expect(table.getByRole('row', { name: /Повтор по теме/u }).getByRole('cell')).toHaveText(['18%', '12%', '−6 п. п.']);
  const time = table.getByRole('row', { name: /Время сотрудника/u }).getByRole('cell');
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

  await page.goto('/projects/employee-knowledge/');
  await page.locator('body[data-ready=true]').waitFor();
  await expect(table).toHaveCount(0);
});
