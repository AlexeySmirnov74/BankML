import { expect, test } from '@playwright/test';

const project = 'ru-absolut-risk-model-factory';

async function checkTables(page, applications) {
  const tables = await page.locator('#workspace .sample-table:visible').evaluateAll(elements =>
    elements.map(table => ({
      rows: table.tBodies[0].rows.length,
      applications: [...table.querySelectorAll('td[data-field=application_id]')].map(cell => cell.textContent)
    }))
  );
  expect(tables.length).toBeGreaterThan(0);
  for (const table of tables) {
    expect(table.rows).toBe(5);
    expect(table.applications.sort()).toEqual(applications);
  }
  await expect(page.locator('#workspace')).not.toContainText('DEMO');
}

test('В карточке Абсолют Банка все представления и выгрузки содержат пять учебных заявок', async ({ page, request }) => {
  const response = await request.get(`/data/demos/${project}.json`);
  expect(response.ok()).toBe(true);
  const demo = await response.json();
  const applications = demo.artifacts.find(artifact => artifact.id === 'source-data').rows.map(row => row.application_id).sort();
  expect(new Set(applications).size).toBe(5);
  await page.goto(`/projects/${project}/`);
  await page.locator('body[data-ready=true]').waitFor();
  await expect(page.locator('.process-example-heading')).toHaveText('Учебный пример входа и результата');
  await checkTables(page, applications);
  const preparation = page.locator('#pilot-preparation');
  await expect(preparation).toContainText('Заморозить более поздний период');
  await expect(preparation).toContainText('feature_available_at');
  await expect(preparation).toContainText('bad_90d_6m');

  const base = await page.evaluate(() => document.baseURI);
  for (const path of [demo.diagram.desktop, demo.diagram.mobile]) {
    const diagram = await request.get(new URL(path, base).href);
    expect(diagram.ok()).toBe(true);
    const svg = await diagram.text();
    expect(svg).toContain('<svg');
    expect(svg).not.toContain('DEMO');
  }

  await page.locator('.content-tabs [data-tab=data]').click();
  await expect(page.locator('.demo-notice')).toContainText('Сценарий и числа вымышлены');
  for (const summary of await page.locator('.stage-input > summary').all()) await summary.click();
  await checkTables(page, applications);
  for (const artifact of demo.artifacts) {
    const control = page.locator(`[data-csv=${artifact.id}]:visible`).first();
    const [download] = await Promise.all([page.waitForEvent('download', { timeout: 5000 }), control.click()]);
    expect(download.suggestedFilename()).toBe(`bankml-${project}-${artifact.id}.csv`);
    const chunks = [];
    for await (const chunk of await download.createReadStream()) chunks.push(chunk);
    const csv = Buffer.concat(chunks).toString('utf8');
    expect(csv.split('\r\n'), artifact.id).toHaveLength(6);
    expect(csv, artifact.id).not.toContain('DEMO');
    for (const row of artifact.rows) expect(csv, artifact.id).toContain(`"${row.application_id}"`);
  }

  await page.locator('.content-tabs [data-tab=quality]').click();
  await page.locator('.quality-controls > summary').click();
  await checkTables(page, applications);
  await expect(page.locator('.quality-metric')).toHaveCount(demo.metrics.length);
});
