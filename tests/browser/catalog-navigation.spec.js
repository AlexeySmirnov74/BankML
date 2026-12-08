import { expect, test } from '@playwright/test';
import { directoryPageCount, directoryPageSize } from '../../assets/catalog-pagination.js';
import { scenarioCount } from './catalog-fixture.js';

const open = async (page, path) => {
  await page.goto(path);
  await page.locator('body[data-ready=true]').waitFor();
};

test('Каталог открывает следующую страницу по ссылке, сохраняет её при возврате и перезагрузке', async ({ page }) => {
  await open(page, '/scenarios/');
  const projects = page.locator('.scenario-row h2 a');
  const first = await projects.first().getAttribute('href');
  await expect(projects).toHaveCount(directoryPageSize);
  await page.getByRole('navigation', { name: 'Страницы каталога' }).getByRole('link', { name: 'Дальше' }).click();
  await expect(page).toHaveURL('/scenarios/page/2/');
  await expect(page.locator('#directory-heading')).toBeFocused();
  await expect(page.getByText(`Страница 2 из ${directoryPageCount(scenarioCount)}`)).toBeVisible();
  const second = await projects.first().getAttribute('href');
  expect(second).not.toBe(first);
  await page.reload();
  await page.locator('body[data-ready=true]').waitFor();
  await expect(projects.first()).toHaveAttribute('href', second);
  await projects.first().click();
  await page.goBack();
  await expect(page).toHaveURL('/scenarios/page/2/');
  await expect(projects.first()).toHaveAttribute('href', second);
  await page.locator('#directory-status').selectOption('pilot');
  await expect(page).toHaveURL('/scenarios/?status=pilot');
  await expect(page.locator('.scenario-row-meta').first()).toContainText('Проведённый пилот');
  await page.locator('.directory-pagination a[rel=next]').click();
  await expect(page).toHaveURL('/scenarios/?status=pilot&page=2');
  await expect(page.locator('#directory-status')).toHaveValue('pilot');
  await expect(page.locator('.scenario-row-meta').first()).toContainText('Проведённый пилот');
});

test('Измеренные результаты фильтруются отдельно от статуса внедрения', async ({ page }) => {
  await open(page, '/scenarios/');
  await page.locator('#directory-measure').selectOption('published');
  await expect(page).toHaveURL('/scenarios/?measure=published');
  await expect(page.locator('.scenario-row h2 [data-project=ru-gazprombank-aml-payment-ner]')).toBeVisible();
  await expect(page.locator('.scenario-row h2 [data-project=employee-knowledge]')).toHaveCount(0);
  const rows = page.locator('.scenario-row');
  const count = await rows.count();
  expect(count).toBeGreaterThan(0);
  await expect(rows.locator('.directory-measure')).toHaveCount(count);
  await page.locator('#directory-status').selectOption('production');
  await expect(page).toHaveURL('/scenarios/?status=production&measure=published');
  await page.reload();
  await page.locator('body[data-ready=true]').waitFor();
  await expect(page.locator('#directory-measure')).toHaveValue('published');
  await expect(page.locator('#directory-status')).toHaveValue('production');
  await expect(rows.filter({ hasText: 'Внедрено' })).toHaveCount(await rows.count());
});
