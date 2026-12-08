import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

test('Excel скачивается из карточки с текущей нагрузкой и первоисточником', async ({ page }) => {
  const project = 'ru-vtb-mobile-identity-ocr';
  await page.goto(`/projects/${project}/?tab=resources`);
  await page.locator('body[data-ready=true]').waitFor();
  const source = await page.locator('.implementation-card .source-button').getAttribute('href');
  await page.locator('.calculation-settings > summary').click();
  const monthly = page.locator('#param-monthly');
  await monthly.fill('73001');
  await monthly.press('Tab');
  await expect(page.locator('#param-monthly')).toHaveValue('73001');
  await page.locator('.export-menu > summary').click();
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Расчёт бюджета · Excel' }).click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe(`bankml-${project}-finmodel.xlsx`);
  const workbook = await readFile(await download.path());
  expect(workbook.readUInt32LE(0)).toBe(0x04034b50);
  const packageText = workbook.toString('utf8');
  expect(packageText).toContain('<v>73001</v>');
  expect(packageText).toContain(new URL(source).href.replaceAll('&', '&amp;'));
});

test('Карточка сообщает о подтверждённом недоступном источнике отдельно от даты публикации', async ({ page }) => {
  const id = 'ru-psb-payment-scan';
  await page.route(/\/data\/projects\/ru-psb-payment-scan\.json\?/, async route => {
    const response = await route.fetch();
    const data = await response.json();
    data.project.sourceHealth = { status: 'broken', httpStatus: 410, checkedAt: '2026-12-07T08:30:00Z' };
    await route.fulfill({ response, json: data });
  });
  await page.goto(`/projects/${id}/`);
  await page.locator('body[data-ready=true]').waitFor();
  const card = page.locator('.implementation-card');
  await expect(card.locator('time')).toHaveAttribute('datetime', '2025-08-22');
  await expect(card.locator('.source-health-note')).toContainText('7 декабря 2026');
});
