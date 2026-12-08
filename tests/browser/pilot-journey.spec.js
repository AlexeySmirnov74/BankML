import { expect, test } from '@playwright/test';

const pilots = [
  ['ru-alfa-operator-ai-coaching', 'Наставник для операторов'],
  ['ru-vtb-mobile-identity-ocr', 'Распознавание документов'],
  ['client-knowledge-assistant', 'Ответы клиентам по тарифам']
];

for (const [id, label] of pilots) {
  test(`Маршрут сохраняет выбранную карточку · ${label}`, async ({ page }) => {
    await page.goto('/start/');
    await page.locator('body[data-ready=true]').waitFor();
    await page.getByRole('navigation', { name: 'Примеры маршрутов пилота' }).getByRole('link', { name: label }).click();
    await expect(page).toHaveURL(`/start/?project=${id}`);
    const steps = page.locator('.start-route');
    await expect(steps.locator('a')).toHaveCount(5);
    for (const [tab, content] of [
      ['data', '.demo-stage'],
      ['resources', '.resource-entry'],
      ['economics', '#budget-calculator'],
      ['requirements', '.launch-plan']
    ]) {
      await steps.locator(`[data-open-tab=${tab}]`).click();
      await expect(page).toHaveURL(`/projects/${id}/?tab=${tab}`);
      await expect(page.locator(content).first()).toBeVisible();
      if (tab !== 'requirements') {
        await page.getByRole('link', { name: 'Маршрут пилота' }).click();
        await expect(page).toHaveURL(`/start/?project=${id}`);
      }
    }
    const projectTitle = await page.locator('.project-heading h1').innerText();
    await page.locator('.export-menu > summary').click();
    await page.getByRole('button', { name: 'Краткая записка · PDF' }).click();
    await expect(page.locator('.print-document')).toBeVisible();
    await expect(page.locator('.print-document h1')).toContainText(projectTitle);
  });
}

test('Короткий расчёт OCR ждёт подтверждения и сохраняет объём и число страниц', async ({ page }) => {
  await page.goto('/projects/ru-vtb-mobile-identity-ocr/?tab=economics');
  await page.locator('body[data-ready=true]').waitFor();
  const form = page.locator('#pilot-budget-form');
  const context = page.locator('[data-project-budget-context]');
  const before = await context.innerText();

  await expect(page.locator('.economic-full')).not.toHaveAttribute('open', '');
  await form.locator('[name=monthly]').fill('12345');
  await form.getByLabel('Страниц в документе').fill('12');
  await form.getByLabel('Контур').selectOption('cpu');
  await expect(context).toHaveText(before);
  await expect(form.getByRole('status')).toContainText('Вводные изменены');

  const calculate = form.getByRole('button', { name: 'Рассчитать' });
  await calculate.click();
  await expect(calculate).toBeFocused();
  await expect(form.getByRole('status')).toContainText('Расчёт обновлён');
  await expect(context).toContainText(/Свой контур на CPU · 12\s*345/u);
  await expect(page.locator('.economic-results article').filter({ hasText: 'Денежный эффект за год работы' })).toContainText('Не оценён');
  await page.reload();
  await page.locator('body[data-ready=true]').waitFor();
  await expect(form.locator('[name=monthly]')).toHaveValue('12345');
  await expect(form.locator('[name=pages]')).toHaveValue('12');
  await expect(form.locator('[name=environment]')).toHaveValue('cpu');
});
