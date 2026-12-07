import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

const catalog = JSON.parse(readFileSync(new URL('../../dist/data/catalog.json', import.meta.url), 'utf8'));
const byId = new Map(catalog.map(idea => [idea.id, idea]));

test('Подбор на CPU учитывает тип данных, а возврат из карточки сохраняет результаты', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/start/');
  await page.locator('body[data-ready=true]').waitFor();
  await page.getByRole('link', { name: 'Подобрать сценарий', exact: true }).click();
  await expect(page).toHaveURL('/scenarios/?pick=1');

  const wizard = page.locator('#wizard-form');
  const task = wizard.getByLabel('Задача');
  const data = wizard.getByLabel('Доступные данные');
  const resources = wizard.getByLabel('Ресурсы');
  const run = wizard.getByRole('button', { name: 'Подобрать сценарии' });
  const results = page.locator('#wizard-results');

  await task.selectOption('Понять обращения');
  await data.selectOption('Аудио');
  await resources.selectOption('cpu');
  await run.click();
  await expect(results).toContainText('Для этих условий сценарии не найдены');
  await expect(results).toBeFocused();

  await task.selectOption('Разобрать документы');
  await data.selectOption('Документы');
  await run.click();
  const links = results.locator('.wizard-result a[data-project]');
  await expect(links).toHaveCount(12);
  const more = results.getByRole('button', { name: 'Показать ещё' });
  await more.click();
  await expect(links).toHaveCount(24);
  await expect(links.nth(12)).toBeFocused();
  await expect(resources).toHaveValue('cpu');
  const ids = await links.evaluateAll(elements => elements.map(link => link.dataset.project));
  for (const id of ids) {
    const idea = byId.get(id);
    expect(idea.guide.task).toBe('Разобрать документы');
    expect(idea.guide.dataKinds).toContain('Документы');
    expect(idea.workload.kind).not.toBe('audio');
    expect(idea.workload.llmShare).toBe(0);
  }
  await expect(results).toContainText('Расчётный минимум покрыт');
  await expect(results).toContainText('без GPU');
  await expect(wizard.locator('#wizard-resource-hint')).not.toContainText('RTX');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);

  const added = links.nth(12);
  const path = await added.getAttribute('href');
  await added.click();
  await expect(page).toHaveURL(url => url.pathname === path);
  await expect(page.locator('#workspace h1')).toHaveText(byId.get(ids[12]).title);
  await page.goBack();
  await expect(page).toHaveURL('/scenarios/?pick=1');
  await expect(task).toHaveValue('Разобрать документы');
  await expect(data).toHaveValue('Документы');
  await expect(resources).toHaveValue('cpu');
  await expect(links).toHaveCount(ids.length);
  await run.click();
  await expect(links).toHaveCount(12);
});

test('Похожие сценарии доступны в статической карточке и ведут к другим проектам', async ({ page }) => {
  const path = '/projects/employee-knowledge/';
  const response = await page.request.get(path);
  expect(response.ok()).toBe(true);
  const html = await response.text();
  expect(html).toContain('id="related-projects-heading"');
  expect(html).toContain('Входные данные');

  await page.goto(path);
  await page.locator('body[data-ready=true]').waitFor();
  const related = page.getByRole('region', { name: 'Похожие сценарии' });
  const first = related.getByRole('link').first();
  await expect(first).toBeVisible();
  const destination = await first.getAttribute('href');
  expect(destination).not.toBe(path);
  await first.click();
  await expect(page).toHaveURL(url => url.pathname === destination);
  await expect(page.locator('#workspace h1')).toBeVisible();
});
