import { expect, test } from '@playwright/test';

test('Разбор кредитных документов показывает схему с короткими ключами полей', async ({ page }) => {
  await page.goto('/projects/credit-document-extraction/?tab=data');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');

  const files = page.locator('.demo-artifact[data-artifact=files]').first();
  await files.locator('.schema-details > summary').click();
  await expect(files.locator('tr[data-field]')).toHaveCount(6);
  await expect(files.locator('tr[data-field=case_id] th code')).toHaveText('case_id');
  await expect(files.locator('tr[data-field=document_id] th code')).toHaveText('document_id');
  await expect(page.locator('.tab-content')).not.toContainText(/(?:CASE|DOC)-FINANSOVYY-OTCHET-\d+|учебный пример/iu);
});

test('Длинный ключ поля переносится на телефоне и копируется целиком', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/projects/ru-gazprombank-genai-report-analysis/?tab=data');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');

  const key = 'current_period_revenue_thousand_rub';
  const schema = page.locator('.schema-details').filter({ has: page.locator(`tr[data-field=${key}]`) }).first();
  await schema.locator('summary').click();
  const field = schema.locator(`tr[data-field=${key}] th code`);
  await expect(field).toBeVisible();
  await expect(field.locator('wbr')).toHaveCount(4);
  const { selected, wrapsWithoutOverflow } = await field.evaluate(code => {
    const range = document.createRange();
    range.selectNodeContents(code);
    const textRects = Array.from(range.getClientRects());
    const cell = code.closest('th').getBoundingClientRect();
    const lines = new Set(textRects.map(rect => rect.top));
    return {
      selected: range.toString(),
      wrapsWithoutOverflow: lines.size > 1 && textRects.every(rect => rect.right <= cell.right + 1),
    };
  });
  expect(selected).toBe(key);
  expect(wrapsWithoutOverflow).toBe(true);
});

test('На телефоне таблица кредитных документов прокручивается внутри карточки и сохраняет компактные строки', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/projects/credit-document-extraction/?tab=data');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');

  const files = page.locator('.demo-artifact[data-artifact=files]').first();
  const scroll = files.locator('.artifact-record-scroll');
  await expect(scroll.locator('tbody tr')).toHaveCount(5);
  const layout = await scroll.evaluate(region => ({
    localScroll: region.scrollWidth > region.clientWidth,
    pageScroll: document.documentElement.scrollWidth > innerWidth,
    tallestRow: Math.max(...[...region.querySelectorAll('tbody tr')].map(row => row.getBoundingClientRect().height)),
  }));
  expect(layout.localScroll).toBe(true);
  expect(layout.pageScroll).toBe(false);
  expect(layout.tallestRow).toBeLessThan(80);
});
