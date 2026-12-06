import {test,expect} from '@playwright/test';
test('Каталог, поиск и переключение на CPU-only сценарий',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('/');
 await expect(page.getByRole('heading',{name:'База знаний для сотрудников',exact:true})).toBeVisible();
 await expect(page.locator('#idea-count')).toHaveText('100 / 100');await page.locator('#search').fill('антифрод');
 await page.locator('#catalog-tree [data-idea="transaction-fraud-scoring"]').click();
 await page.getByRole('button',{name:'Мощности',exact:true}).click();await expect(page.locator('.tab-content')).toContainText('Не требуются');
 await expect(page.locator('.estimate-strip')).toContainText('Без GPU');expect(errors).toEqual([]);
});
test('Нагрузка, производительность и зарплаты меняют только соответствующие оценки',async({page})=>{
 await page.goto('/');await page.locator('[data-tab="resources"]').click();
 const original=await page.locator('.estimate-strip').innerText();await page.locator('#param-monthly').fill('1000000');await page.locator('#param-monthly').press('Tab');
 await expect(page.locator('.estimate-strip')).not.toHaveText(original);
 await page.locator('.performance-settings summary').click();await page.locator('#param-decode').fill('10');await page.locator('#param-decode').press('Tab');
 await expect(page.locator('.performance-settings')).toHaveAttribute('open','');
 await page.locator('.cost-settings summary').click();const cost=await page.locator('.planner-result').innerText();await page.locator('#param-salaryFactor').fill('1.5');await page.locator('#param-salaryFactor').press('Tab');
 await expect(page.locator('.planner-result')).not.toHaveText(cost);
});
test('Идеи сравниваются и параметры сохраняются после перезагрузки',async({page})=>{
 await page.goto('/');await page.locator('.title-line [data-compare]').click();await page.locator('#search').fill('KYC');
 await page.locator('#catalog-tree [data-idea="kyc-onboarding-dossier"]').click();await page.locator('.title-line [data-compare]').click();
 await page.locator('.topnav [data-view="compare"]').click();await expect(page.locator('.compare-card')).toHaveCount(2);await page.reload();
 await expect(page.locator('#compare-badge')).toHaveText('2');
});
test('Brief скачивается с введённым контекстом',async({page})=>{
 await page.goto('/');await page.locator('#planner [data-brief]').click();await expect(page.locator('#brief-dialog')).toBeVisible();
 await page.locator('#project-name').fill('Пилот нашего банка');await page.locator('#project-context').fill('Нужно объединить инструкции');
 const downloadPromise=page.waitForEvent('download');await page.locator('#download-brief').click();const download=await downloadPromise;
 expect(download.suggestedFilename()).toBe('specai-employee-knowledge.md');const stream=await download.createReadStream();let body='';for await(const chunk of stream)body+=chunk.toString();expect(body).toContain('Пилот нашего банка');expect(body).toContain('Нужно объединить инструкции');expect(body).toContain('FTE');expect(body).not.toContain('undefined');
});
test('Методика объясняет допущения, чужих GitHub и авторских подписей нет',async({page})=>{
 await page.goto('/');await page.locator('.topnav [data-view="method"]').click();await expect(page.getByRole('heading',{name:'Как устроены оценки'})).toBeVisible();await expect(page.locator('#workspace')).toContainText('не статистический рейтинг');
 await expect(page.locator('a[href*="github.com"]')).toHaveCount(0);expect(await page.locator('body').innerText()).not.toMatch(/author\s*[:@]/i);
});
test('Мобильный каталог, схема и форма без горизонтального переполнения',async({page})=>{
 await page.setViewportSize({width:390,height:844});await page.goto('/');await expect(page.locator('h1')).toBeVisible();
 expect(await page.evaluate(()=>document.body.scrollWidth<=innerWidth)).toBe(true);await expect(page.locator('.process-stage')).toHaveCount(6);
 await page.locator('#menu-toggle').click();await expect(page.locator('#sidebar')).toHaveClass(/mobile-open/);
 await page.locator('#catalog-tree [data-idea="employee-knowledge"]').click();await expect(page.locator('#sidebar')).not.toHaveClass(/mobile-open/);
 await page.locator('#planner [data-brief]').click();await expect(page.locator('#brief-dialog')).toBeVisible();expect(await page.evaluate(()=>document.body.scrollWidth<=innerWidth)).toBe(true);
});
test('Ошибка загрузки данных объясняется и повторная попытка восстанавливает каталог',async({page})=>{
 await page.route('**/data/ideas.json',route=>route.abort());await page.goto('/');
 await expect(page.getByRole('heading',{name:'Не удалось открыть каталог'})).toBeVisible();
 await page.unroute('**/data/ideas.json');await page.locator('#retry-load').click();
 await expect(page.getByRole('heading',{name:'База знаний для сотрудников',exact:true})).toBeVisible();
});
test('Реальные кейсы фильтруются по банку и показывают публикацию отдельно от расчётов',async({page})=>{
 await page.goto('/');await page.locator('#implementation-filter').selectOption('production');await expect(page.locator('#idea-count')).toHaveText('70 / 100');
 await page.locator('#bank-filter').selectOption('ПСБ');await expect(page.locator('#idea-count')).toHaveText('5 / 100');
 await page.locator('[data-idea="ru-psb-payment-scan"]').click();await expect(page.locator('.implementation-card')).toContainText('ПСБ');await expect(page.locator('.implementation-card')).toContainText('модель аналогичного проекта');
 await expect(page.locator('.implementation-card .source-button')).toHaveAttribute('href',/psbank\.ru/);
 await page.locator('#implementation-filter').selectOption('idea');await expect(page.locator('#idea-count')).toHaveText('30 / 100');await expect(page.locator('#bank-filter')).toBeDisabled();
});
test('Анимация проходит все этапы, позволяет паузу, шаги и изменение скорости',async({page})=>{
 await page.goto('/');await page.getByRole('button',{name:'Приостановить анимацию'}).click();await expect(page.locator('.process-progress')).toHaveText('Этап 1 из 6');
 await page.locator('[data-process-next]').click();await expect(page.locator('.process-progress')).toHaveText('Этап 2 из 6');await expect(page.locator('.process-stage.is-complete')).toHaveCount(1);
 await page.locator('[data-step="5"]').click();await expect(page.locator('.process-progress')).toHaveText('Этап 6 из 6');await expect(page.locator('[data-process-next]')).toBeDisabled();
 await page.locator('[data-process-reset]').click();await page.locator('[data-process-speed]').selectOption('2');await page.getByRole('button',{name:'Запустить анимацию'}).click();
 await expect(page.locator('.process-progress')).toHaveText('Этап 2 из 6',{timeout:4000});await page.getByRole('button',{name:'Приостановить анимацию'}).click();
 await expect(page.locator('.process-canvas')).toHaveClass(/is-paused/);
});
test('При уменьшении движения автозапуск выключен, ручные этапы доступны',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});await page.goto('/');await expect(page.locator('.process-canvas')).toHaveClass(/is-paused/);await expect(page.locator('.process-packet')).toHaveCount(0);
 await page.locator('[data-process-next]').click();await expect(page.locator('.process-progress')).toHaveText('Этап 2 из 6');
});
