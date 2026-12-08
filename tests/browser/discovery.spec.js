import { expect, test } from '@playwright/test';
import { discoveryExamples } from '../../assets/discovery-examples.js';

for (const [id, example] of Object.entries(discoveryExamples)) {
  test(`Обзор и план проекта ${id} используют один критерий пилота`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const url = `/projects/${id}/`;
    const main = example.metrics.find(metric => metric.kind === 'outcome');
    const html = await (await page.request.get(url)).text();
    expect(html).toContain(example.heading);
    expect(html).not.toContain('class="before-after"');

    await page.goto(url);
    await page.locator('body[data-ready=true]').waitFor();
    const change = page.locator('#project-change');
    await expect(change.getByRole('heading', { name: example.heading })).toBeVisible();
    await expect(change.locator('.discovery-example')).toContainText(example.example);
    await expect(change.locator('.discovery-check')).toContainText(main.name);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);

    await change.getByRole('button', { name: 'Как измерить' }).click();
    await expect(page).toHaveURL(`${url}?tab=quality`);
    const measurement = page.locator('[data-metric-kind=outcome]');
    await expect(measurement).toHaveCount(1);
    await expect(measurement).toContainText(main.measure);
    await expect(measurement).toContainText(main.source);
    const learning = page.locator('details.quality-example');
    await expect(learning.locator('.quality-metric').first()).toBeHidden();
    await learning.locator('summary').click();
    await expect(learning.locator('.quality-metric').first()).toBeVisible();

    await page.getByRole('button', { name: 'План запуска', exact: true }).click();
    await expect(page.locator('.discovery-steps h3')).toHaveText(example.steps.map(step => step.owner));
    await expect(page.locator('.discovery-decision')).toContainText(example.decision);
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
