import { expect, test } from '@playwright/test';

const employee = 'employee-knowledge';
const gazprom = 'ru-gazprombank-aml-payment-ner';
const sourcePath = `/projects/${employee}/`;
const comparePath = `/?view=compare&project=${employee}&project=${gazprom}`;

function comparisonRow(table, name) {
  return table.getByRole('row').filter({ has: table.page().getByRole('rowheader', { name, exact: true }) });
}

test('Сравнение принимает настройки текущего браузера и передаёт список проектов по ссылке', async ({ browser, page }) => {
  await page.addInitScript(id => {
    if (!localStorage.getItem('bankml-v1')) localStorage.setItem('bankml-v1', JSON.stringify({
      settings: { [id]: { monthly: 12345, environment: 'cloud', impactEnabled: true, baselineLoss: 0 } }
    }));
  }, employee);
  await page.goto(comparePath);
  const table = page.getByRole('table', { name: 'Сравнение проектов' });
  await expect(table.getByRole('columnheader')).toHaveCount(3);
  await expect(comparisonRow(table, 'Нагрузка и контур')).toContainText(/12\s345.*Корпоративное облако/u);
  await expect(comparisonRow(table, 'Денежный эффект за год').getByRole('cell').first()).toContainText('0 ₽');
  await expect(comparisonRow(table, 'Денежный эффект за год').getByRole('cell').last()).toHaveText('Не оценён');
  await expect(comparisonRow(table, 'Команда пилота').getByRole('cell').first()).toContainText('ФОТ с начислениями');
  await expect(comparisonRow(table, 'Что проверим').getByRole('cell').first()).toContainText('≥90%');

  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.getByRole('button', { name: 'Скопировать ссылку на проекты' }).click();
  await expect(page.locator('#toast')).toContainText('Ссылка на сравнение скопирована');
  const sharedUrl = await page.evaluate(() => navigator.clipboard.readText());
  expect(new URL(sharedUrl).search).toBe(comparePath.slice(1));

  const fresh = await browser.newContext();
  try {
    const recipient = await fresh.newPage();
    await recipient.goto(sharedUrl);
    const theirTable = recipient.getByRole('table', { name: 'Сравнение проектов' });
    await expect(theirTable.getByRole('columnheader')).toHaveCount(3);
    await expect(comparisonRow(theirTable, 'Денежный эффект за год').getByRole('cell').first()).toHaveText('Не оценён');
    await expect(comparisonRow(theirTable, 'Нагрузка и контур').getByRole('cell').first()).not.toContainText('Корпоративное облако');
  } finally {
    await fresh.close();
  }

  await page.getByRole('button', { name: 'В портфель', exact: true }).first().click();
  await expect(page.getByRole('button', { name: 'В портфеле', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Убрать из сравнения: База знаний для сотрудников' }).click();
  await expect(table.getByRole('columnheader')).toHaveCount(2);
  expect(new URL(page.url()).searchParams.getAll('project')).toEqual([gazprom]);
});

test('Обычный переход в сравнение создаёт адрес, а кнопка назад открывает карточку', async ({ page }) => {
  await page.goto(sourcePath);
  await page.locator('body[data-ready=true]').waitFor();
  await page.locator('.project-actions [data-compare]').click();
  await page.locator('.topnav [data-view=compare]').click();
  await expect(page.getByRole('table', { name: 'Сравнение проектов' })).toBeVisible();
  expect(new URL(page.url()).searchParams.getAll('project')).toEqual([employee]);
  await page.goBack();
  await expect(page).toHaveURL(new RegExp(`${sourcePath}$`));
  await expect(page.locator('.project-actions [data-compare]')).toHaveAttribute('aria-pressed', 'true');
});

test('На узком экране прокручивается сама таблица, подписи строк остаются видимыми', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 780 });
  await page.goto(comparePath);
  const region = page.getByRole('region', { name: 'Таблица сравнения проектов' });
  await expect(region).toBeVisible();
  await expect(region.getByRole('link', { name: 'К расчёту' })).toHaveCount(2);
  const widths = await region.evaluate(element => {
    const before = element.querySelector('tbody th').getBoundingClientRect().left;
    element.scrollLeft = element.scrollWidth;
    const after = element.querySelector('tbody th').getBoundingClientRect().left;
    return { before, after, localScroll: element.scrollLeft, pageOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth };
  });
  expect(widths.localScroll).toBeGreaterThan(0);
  expect(widths.pageOverflow).toBeLessThanOrEqual(1);
  expect(Math.abs(widths.before - widths.after)).toBeLessThanOrEqual(1);
});
