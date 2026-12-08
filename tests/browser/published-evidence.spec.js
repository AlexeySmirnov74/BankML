import { expect, test } from '@playwright/test';

test('Карточка АТБ показывает поля входа и первоисточник внедрения', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/projects/ru-atb-loan-face-match/?tab=data');
  await page.locator('body[data-ready=true]').waitFor();

  const source = page.locator('.implementation-card .source-button');
  await expect(source).toHaveAttribute('href', /^https:\/\/smartengines\.ru\/news\//);
  const input = page.locator('.demo-artifact[data-artifact=source-data]').first();
  await expect(input).toContainText('Селфи клиента и портрет из его паспорта');
  await expect(input.locator('tr[data-field=селфи]')).toBeVisible();
  await expect(input).not.toContainText(/SELF-26|ATB-APP/);
  await expect(page.locator('.published-evidence')).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test('Агрегаты по извлечению платёжных сущностей привязаны к публикации', async ({ page }) => {
  await page.goto('/projects/ru-gazprombank-aml-payment-ner/?tab=data');
  await page.locator('body[data-ready=true]').waitFor();
  const evidence = page.locator('.published-evidence');
  await expect(evidence.getByRole('heading', { name: 'Показатели из публикации' })).toBeVisible();
  await expect(evidence.locator('tbody tr')).toHaveCount(4);
  const extraction = evidence.getByRole('row', { name: /Корректный разбор моделью/ });
  await expect(extraction).toContainText('90');
  await expect(extraction).toContainText('% сущностей');
  await expect(evidence.getByRole('link')).toHaveAttribute('href', 'https://www.gazprombank.tech/blog/1217/');
});

test('Проектные идеи доступны на отдельной странице с постоянным адресом', async ({ page }) => {
  await page.goto('/scenarios/');
  await page.locator('body[data-ready=true]').waitFor();
  await page.locator('main a[data-page=ideas]').first().click();
  await expect(page).toHaveURL('/ideas/');
  await expect(page.getByRole('heading', { name: 'Проектные идеи', exact: true })).toBeVisible();
  await expect(page.locator('.ideas-view .scenario-row')).toHaveCount(30);
  await expect(page.locator('.ideas-view .publication-link')).toHaveCount(0);
  await page.reload();
  await expect(page.locator('.ideas-view .scenario-row')).toHaveCount(30);
});
