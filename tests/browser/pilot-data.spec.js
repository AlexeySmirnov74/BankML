import {readFile} from 'node:fs/promises';
import {test, expect} from '@playwright/test';

const cases = [
  ['ru-alfa-operator-ai-coaching', 'проверка наставником', 'системы обучения'],
  ['ru-vtb-mobile-identity-ocr', 'синхронизация подтверждённой анкеты', 'страницы в минуту'],
  ['client-knowledge-assistant', 'ответ со ссылкой', 'группа доступа']
];

for (const [id, path, detail] of cases) {
  test(`Ресурсы ${id} показывают предметную схему пилота`, async ({page}) => {
    await page.goto(`/projects/${id}/?tab=resources`);
    await page.locator('body[data-ready=true]').waitFor();
    const pilot = page.locator('section.content-card').filter({has: page.getByRole('heading', {name:'Как собрать пилот'})});
    await expect(pilot).toContainText(path);
    await expect(pilot).toContainText(detail);
    await expect(pilot.getByText('Действия при отказе')).toBeVisible();
  });
}

test('Вкладка данных ВТБ скачивает схемы, строки и правила связи пилота', async ({page}) => {
  const id = 'ru-vtb-mobile-identity-ocr';
  await page.goto(`/projects/${id}/?tab=data`);
  await page.locator('body[data-ready=true]').waitFor();
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', {name:'Скачать пакет данных пилота (JSON)'}).click()
  ]);
  expect(file.suggestedFilename()).toBe(`bankml-${id}-pilot-data.json`);
  const pack = JSON.parse(await readFile(await file.path(), 'utf8'));
  expect(pack.artifacts[pack.inputContract].schema.properties.captured_at.format).toBe('date-time');
  expect(pack.artifacts[pack.outputContract].schema.properties.sync_status.enum).toContain('Не передано');
  expect(pack.artifacts[pack.outputContract].rows).toHaveLength(5);
  expect(pack.links).toContainEqual({
    from:'result', to:'review', fields:{case_id:'case_id', document_id:'document_id'}, nullable:[]
  });
  expect(pack.rejectedExample.row).not.toHaveProperty(pack.rejectedExample.missingField);
});
