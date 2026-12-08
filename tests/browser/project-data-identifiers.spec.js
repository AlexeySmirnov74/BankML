import { expect, test } from '@playwright/test';

test('Разбор кредитных документов показывает схему с короткими ключами полей', async ({ page }) => {
  await page.goto('/projects/credit-document-extraction/?tab=data');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');

  const files = page.locator('.demo-artifact[data-artifact=files]').first();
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
  const field = page.locator(`tr[data-field=${key}] th code`).first();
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
