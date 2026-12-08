import { expect, test } from '@playwright/test';
import { estimate, money } from '../../assets/model.js';

const firstId = 'employee-knowledge';
const secondId = 'ru-vtb-mobile-identity-ocr';
const blockedSpecification = /\/data\/projects\/ru-vtb-mobile-identity-ocr\.json(?:\?|$)/;

async function addProject(page, id) {
  await page.goto(`/projects/${id}/`);
  await page.locator('body[data-ready=true]').waitFor();
  const action = page.locator(`button[data-portfolio-toggle="${id}"]`);
  await action.click();
  await expect(action).toHaveAttribute('aria-pressed', 'true');
}

test('Портфель восстанавливает заметки и полные оценки после ошибки загрузки', async ({page, request}) => {
  await page.setViewportSize({width: 390, height: 844});
  const salaries = await (await request.get('/data/salaries.json')).json();
  const findTco = async id => {
    const {project} = await (await request.get(`/data/projects/${id}.json`)).json();
    return Math.round(estimate(project, salaries).economics.tco36);
  };
  const [firstTco, secondTco] = await Promise.all([findTco(firstId), findTco(secondId)]);
  const total = firstTco + secondTco;
  const noteText = 'Уточнить объём обращений';

  await addProject(page, firstId);
  await addProject(page, secondId);
  await page.getByRole('link', {name: 'Открыть портфель', exact: true}).click();
  await expect(page.getByRole('heading', {name: 'Портфель проектов'})).toBeVisible();
  await expect(page).toHaveURL(/\?view=portfolio$/);
  const tco = page.locator('.portfolio-totals > div').filter({hasText: 'Стоимость за 36 месяцев'});
  const note = page.locator(`#portfolio-note-${firstId}`);
  await expect(tco).toContainText(money(total));
  await note.fill(noteText);

  await page.route(blockedSpecification, route => route.abort());
  await page.reload();
  const second = page.locator('.portfolio-project').filter({has: page.locator(`#portfolio-note-${secondId}`)});
  await expect(second.getByRole('status')).toContainText('Не удалось загрузить оценку');
  await expect(second.locator('.portfolio-project-costs')).toHaveCount(0);
  await expect(tco).toContainText(money(firstTco));
  await expect(tco).toContainText('Оценено 1 из 2');
  await expect(note).toHaveValue(noteText);

  await page.unroute(blockedSpecification);
  await second.getByRole('button', {name: 'Повторить загрузку'}).click();
  await expect(second.locator('.portfolio-project-costs')).toContainText(money(secondTco));
  await expect(tco).toContainText(money(total));
  await expect(tco).not.toContainText('Оценено');

  await page.reload();
  await expect(tco).toContainText(money(total));
  await expect(note).toHaveValue(noteText);
  expect(await page.evaluate(() => document.body.scrollWidth <= innerWidth)).toBe(true);

  const ready = page.waitForEvent('download');
  await page.getByRole('button', {name: 'Скачать Excel'}).click();
  const download = await ready;
  expect(download.suggestedFilename()).toBe('bankml-portfolio.xlsx');
  const stream = await download.createReadStream();
  const chunks = [];
  for await (const chunk of stream) chunks.push(chunk);
  const xlsx = Buffer.concat(chunks).toString('utf8');
  expect(xlsx).toContain(`<v>${total}</v>`);
  expect(xlsx).toContain(noteText);
});
