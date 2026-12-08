import { expect, test } from '@playwright/test';

const id = 'employee-knowledge';
const path = `/projects/${id}/`;
const scenario = { type: 'BankML-scenario', version: 1, id, settings: { monthly: 22000, environment: 'cpu' } };
const encoded = Buffer.from(JSON.stringify(scenario)).toString('base64url');

async function expectActiveTab(page, tab) {
  await expect(page.locator(`.content-tabs [data-tab=${tab}]`)).toHaveAttribute('aria-current', 'page');
}

test('Ссылка с расчётом сохраняет выбранную вкладку при перезагрузке', async ({ page }) => {
  await page.goto(`${path}?tab=workflow#s=${encoded}`);
  await page.locator('body[data-ready=true]').waitFor();
  await expectActiveTab(page, 'workflow');
  await expect(page.locator('.workflow-svg')).toBeVisible();
  await expect(page.locator('[data-project-budget-context]')).toContainText(/22\s*000/u);

  await page.locator('.content-tabs [data-tab=overview]').click();
  await expect(page).toHaveURL(`${path}?tab=overview#s=${encoded}`);
  await page.reload();
  await page.locator('body[data-ready=true]').waitFor();
  await expectActiveTab(page, 'overview');
});

test('Импорт файла сохраняет вкладку расчёта и вводные после перезагрузки', async ({ page }) => {
  await page.goto(`${path}?tab=workflow`);
  await page.locator('body[data-ready=true]').waitFor();
  await page.locator('#scenario-file').setInputFiles({
    name: 'scenario.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(scenario))
  });
  await expect(page).toHaveURL(`${path}?tab=economics`);
  await expectActiveTab(page, 'economics');
  await page.reload();
  await page.locator('body[data-ready=true]').waitFor();
  await expectActiveTab(page, 'economics');
  await expect(page.locator('#pilot-budget-form [name=monthly]')).toHaveValue('22000');
  await expect(page.locator('#pilot-budget-form [name=environment]')).toHaveValue('cpu');
});
