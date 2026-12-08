import { expect, test } from '@playwright/test';

const project = 'ru-absolut-risk-model-factory';

async function checkSchemas(page, artifacts, { preview = false } = {}) {
  const schemas = await page.locator('#workspace .demo-artifact:visible .artifact-table').evaluateAll(tables =>
    tables.map(table => ({
      id: table.closest('[data-artifact]').dataset.artifact,
      fields: [...table.querySelectorAll('tr[data-field]')].map(row => row.dataset.field)
    }))
  );
  expect(schemas.length).toBeGreaterThan(0);
  for (const { id, fields } of schemas) {
    const expected = artifacts.find(artifact => artifact.id === id).columns.map(column => column.key);
    expect(fields.length, id).toBeGreaterThan(0);
    expect(fields, id).toEqual(preview ? expected.slice(0, fields.length) : expected);
  }
}

test('Карточка Абсолют Банка сохраняет поля и этапы в интерфейсе и выгрузке', async ({ page, request }) => {
  const response = await request.get(`/data/projects/${project}.json`);
  expect(response.ok()).toBe(true);
  const { artifacts } = await response.json();
  expect(artifacts.find(artifact => artifact.id === 'source-data').columns.map(column => column.key)).toContain('application_id');

  await page.goto(`/projects/${project}/`);
  await page.locator('body[data-ready=true]').waitFor();
  await checkSchemas(page, artifacts, { preview: true });
  const preparation = page.locator('#pilot-preparation');
  await expect(preparation).toContainText('Заморозить более поздний период');
  await expect(preparation).toContainText('feature_available_at');
  await expect(preparation).toContainText('bad_90d_6m');

  await page.locator('.content-tabs [data-tab=data]').click();
  for (const summary of await page.locator('.stage-input > summary').all()) await summary.click();
  await checkSchemas(page, artifacts);
  for (const artifact of artifacts) {
    const section = page.locator(`.demo-artifact[data-artifact=${artifact.id}]:visible`).first();
    await section.locator('.schema-details summary').click();
    const control = section.locator('[data-csv]');
    const [download] = await Promise.all([page.waitForEvent('download', { timeout: 5000 }), control.click()]);
    expect(download.suggestedFilename()).toBe(`bankml-${project}-${artifact.id}-fields.csv`);
    const chunks = [];
    for await (const chunk of await download.createReadStream()) chunks.push(chunk);
    const [header, ...rows] = Buffer.concat(chunks).toString('utf8').trim().split(/\r?\n/);
    expect(header).toBe('"Поле";"Название";"Формат";"Назначение"');
    expect(rows.map(row => row.split(';')[0]), artifact.id).toEqual(artifact.columns.map(column => `"${column.key}"`));
  }

  await page.locator('.content-tabs [data-tab=quality]').click();
  await page.locator('.quality-controls > summary').click();
  await checkSchemas(page, artifacts);
  await expect(page.locator('.acceptance-plan')).toBeVisible();
});
