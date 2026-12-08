import { expect, test } from '@playwright/test';

const slug = 'ru-atb-loan-face-match';
const projectUrl = `/projects/${slug}/`;

test('Пять примеров сопоставления лица связаны от входа до передачи решения', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(projectUrl);
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  await expect(page.getByRole('heading', { name: 'Пример заполнения', exact: true })).toHaveCount(1);

  const input = page.locator('.example-pair [data-artifact=source-data]');
  const output = page.locator('.example-pair [data-artifact=result]');
  const ids = await input.locator('.artifact-records tbody td:first-child').allTextContents();
  expect(ids).toHaveLength(5);
  expect(new Set(ids).size).toBe(5);
  await expect(output.locator('.artifact-records tbody td:first-child')).toHaveText(ids);
  await expect(output.locator('.artifact-null').first()).toHaveText('NULL');
  await expect(input.locator('.artifact-table')).toBeHidden();
  await input.locator('.schema-details > summary').click();
  await expect(input.locator('tr[data-field=selfie_ref] code').first()).toHaveText('selfie_ref');
  await input.locator('.schema-details > summary').click();

  const bounds = await input.locator('.artifact-record-scroll').evaluate(region => ({
    hasTableOverflow: region.scrollWidth > region.clientWidth,
    fitsScreen: region.getBoundingClientRect().right <= innerWidth,
    pageHasOverflow: document.documentElement.scrollWidth > innerWidth
  }));
  expect(bounds).toEqual({ hasTableOverflow: true, fitsScreen: true, pageHasOverflow: false });

  await page.locator('.guide-section button[data-tab=data]').click();
  await expect(page.locator('.artifact-examples-label')).toHaveText('Пример заполнения');
  for (const stage of await page.locator('.demo-stage').all()) {
    await expect(stage.locator('.stage-output .artifact-records tbody td:first-child')).toHaveText(ids);
  }
});

test('CSV записей содержит пять строк и технические имена столбцов', async ({ page }) => {
  await page.goto(`${projectUrl}?tab=data`);
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  const input = page.locator('.demo-artifact[data-artifact=source-data]').first();
  const keys = await input.locator('.artifact-records th[data-column]').evaluateAll(headers =>
    headers.map(header => header.dataset.column)
  );
  expect(keys).toContain('selfie_ref');
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    input.getByRole('button', { name: 'Скачать записи (CSV)' }).click()
  ]);
  expect(download.suggestedFilename()).toBe(`bankml-${slug}-source-data-examples.csv`);
  const chunks = [];
  for await (const chunk of await download.createReadStream()) chunks.push(chunk);
  const [header, ...records] = Buffer.concat(chunks).toString('utf8').trim().split(/\r?\n/u);
  expect(header).toBe(keys.map(key => `"${key}"`).join(';'));
  expect(records).toHaveLength(5);
  const ids = await input.locator('.artifact-records tbody td:first-child').allTextContents();
  expect(records.map(row => row.split(';')[0])).toEqual(ids.map(id => `"${id}"`));
});
