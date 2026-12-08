import{test,expect}from'@playwright/test';
import{scenarioCount,caseCount,ideaCount,casesForBank}from'./catalog-fixture.js';
async function open(page,path='/projects/employee-knowledge/'){await page.goto(path);await page.locator('body[data-ready=true]').waitFor()}
async function downloadText(download){const stream=await download.createReadStream();let body='';for await(const chunk of stream)body+=chunk.toString();return body}
async function openRequirements(page){
 await page.locator('.export-menu > summary').click();
 await page.locator('.export-options [data-brief]').click();
}
test('Поиск и CPU-сценарий',async({page})=>{
 await open(page);await expect(page.locator('#idea-count')).toHaveText(`${scenarioCount} / ${scenarioCount}`);await page.locator('#search').fill('антифрод');await page.locator('#catalog-tree [data-idea=transaction-fraud-scoring]').click();await page.locator('.content-tabs [data-tab=resources]').click();await expect(page.locator('.tab-content')).toContainText('Не требуются');await expect(page.locator('.estimate-strip')).toContainText('Без GPU');
});
test('Нагрузка, производительность, оклады и сохранение открытых настроек',async({page})=>{
 await open(page);await page.locator('.content-tabs [data-tab=resources]').click();await page.locator('.calculation-settings>summary').click();const original=await page.locator('.estimate-strip').innerText();await page.locator('#param-monthly').fill('1000000');await page.locator('#param-monthly').press('Tab');await expect(page.locator('.estimate-strip')).not.toHaveText(original);await expect(page.locator('.calculation-settings')).toHaveAttribute('open','');
 await page.locator('.performance-settings summary').click();await page.locator('#param-decode').fill('10');await page.locator('#param-decode').press('Tab');await expect(page.locator('.performance-settings')).toHaveAttribute('open','');await page.locator('.cost-settings summary').click();const cost=await page.locator('.planner-result').innerText();await page.locator('#param-salaryFactor').fill('1.5');await page.locator('#param-salaryFactor').press('Tab');await expect(page.locator('.planner-result')).not.toHaveText(cost);
 await page.reload();await page.locator('body[data-ready=true]').waitFor();await page.locator('.content-tabs [data-tab=resources]').click();await page.locator('.calculation-settings>summary').click();await expect(page.locator('#param-monthly')).toHaveValue('1000000');
});
test('Сравнение сохраняется после перезагрузки',async({page})=>{
 await open(page);await page.locator('.project-actions [data-compare]').click();await expect(page.locator('.project-actions [data-compare]')).toHaveAttribute('aria-pressed','true');await page.locator('#search').fill('KYC');await page.locator('#catalog-tree [data-idea=kyc-onboarding-dossier]').click();await page.locator('.project-actions [data-compare]').click();await page.locator('.topnav [data-view=compare]').click();await expect(page.locator('.compare-card')).toHaveCount(2);await page.reload();await page.locator('body[data-ready=true]').waitFor();await expect(page.locator('#compare-badge')).toHaveText('2');
});
test('Требования включают поля, контракты контроля и пользовательский контекст',async({page})=>{
 await open(page);await openRequirements(page);await page.locator('#project-name').fill('Пилот нашего банка');await page.locator('#project-context').fill('Нужно объединить инструкции');const pending=page.waitForEvent('download');await page.locator('#download-brief').click();const d=await pending,body=await downloadText(d);expect(d.suggestedFilename()).toBe('bankml-employee-knowledge.md');for(const text of ['Пилот нашего банка','Нужно объединить инструкции','FTE','document_key','Испытания до запуска','C-01'])expect(body).toContain(text);expect(body).not.toMatch(/undefined|Q-26-42/);
});
test('Методика открывается с первого экрана и по прямой ссылке',async({page})=>{
 await open(page,'/');
 await page.locator('.home-provenance [data-page=method]').click();
 await expect(page).toHaveURL(/\/method\/$/);
 await expect(page.locator('#workspace')).toContainText('BankML — независимый справочник');
 await expect(page.locator('#workspace')).toContainText(/спецификац|структур/i);
 await page.reload();
 await expect(page.getByRole('heading',{name:'Как устроены оценки',exact:true})).toBeVisible();
 await expect(page.locator('a[href*="github.com"]')).toHaveCount(0);
});
test('Две колонки и широкая область для проекта',async({page})=>{
 await page.setViewportSize({width:1600,height:1000});await open(page);await expect(page.locator('.demo-intro')).toBeVisible();expect(await page.locator('.app-layout').evaluate(x=>getComputedStyle(x).gridTemplateColumns.split(' ').length)).toBe(2);expect((await page.locator('#workspace').boundingBox()).width).toBeGreaterThan(1100);await expect(page.locator('.app-layout>#planner')).toHaveCount(0);
});
test('Мобильная схема, таблицы и форма не расширяют страницу',async({page})=>{
 await page.setViewportSize({width:390,height:844});await open(page);await expect(page.locator('h1')).toBeVisible();await expect(page.locator('.process-sequence')).toBeVisible();expect(await page.evaluate(()=>document.body.scrollWidth<=innerWidth)).toBe(true);await page.locator('.content-tabs [data-tab=data]').click();await expect(page.locator('.demo-stage')).toHaveCount(5);expect(await page.evaluate(()=>document.body.scrollWidth<=innerWidth)).toBe(true);await page.locator('#menu-toggle').click();await expect(page.locator('#sidebar')).toHaveClass(/mobile-open/);await page.locator('#catalog-tree [data-idea=employee-knowledge]').click();await expect(page.locator('#sidebar')).not.toHaveClass(/mobile-open/);await openRequirements(page);await expect(page.locator('#brief-dialog')).toBeVisible();expect(await page.evaluate(()=>document.body.scrollWidth<=innerWidth)).toBe(true);
});
test('Ошибка загрузки и повторная попытка',async({page})=>{
 const catalog=/\/data\/catalog\.json\?v=/;await page.route(catalog,r=>r.abort());await open(page);await expect(page.getByRole('heading',{name:'Не удалось открыть каталог'})).toBeVisible();await page.unroute(catalog);await page.locator('#retry-load').click();await expect(page.locator('.demo-intro')).toBeVisible();
});
test('Фильтры банка и типа выбирают кейсы из текущего каталога',async({page})=>{
 await open(page);
 await expect(page.locator('.project-heading .implementation-card')).toHaveCount(0);
 await page.locator('#implementation-filter').selectOption('production');
 await expect(page.locator('#idea-count')).toHaveText(`${caseCount} / ${scenarioCount}`);
 await page.locator('#bank-filter').selectOption('ПСБ');
 await expect(page.locator('#idea-count')).toHaveText(`${casesForBank('ПСБ')} / ${scenarioCount}`);
 await page.locator('[data-idea=ru-psb-payment-scan]').click();
 const publication=page.locator('.project-heading .implementation-card');
 await expect(publication.getByRole('heading')).toHaveText('Публичный пример · ПСБ');
 await expect(publication).toContainText('Что сообщается в публикации');
 await expect(publication).toContainText('расчёты BankML подготовил для аналогичного проекта');
 await expect(publication.getByRole('link')).toHaveText(/ПСБ внедрил российские технологии/);
 await expect(publication.getByRole('link')).toHaveAttribute('href',/psbank\.ru/);
 await expect(publication.locator('time')).toHaveAttribute('datetime','2025-08-22');
 await expect(page.locator('.tab-content .implementation-card')).toHaveCount(0);
 await page.locator('.content-tabs [data-tab=data]').click();
 await expect(publication).toBeVisible();
 await page.locator('#implementation-filter').selectOption('idea');
 await expect(page.locator('#idea-count')).toHaveText(`${ideaCount} / ${scenarioCount}`);
 await expect(page.locator('#bank-filter')).toBeDisabled();
});
test('Доклад находится по мероприятию, а проведённый пилот также попадает в общую подборку кейсов',async({page})=>{
 const id='ru-psb-payment-scan';
 const conference={name:'Инженерный Практикум',year:2025,url:'https://example.test/conference/program'};
 const withConference=project=>({...project,implementation:{...project.implementation,status:'pilot',conference}});
 await page.route(/\/data\/catalog\.json\?v=/,async route=>{
  const response=await route.fetch();
  const catalog=await response.json();
  await route.fulfill({response,json:catalog.map(project=>project.id===id?withConference(project):project)});
 });
 await page.route(/\/data\/projects\/ru-psb-payment-scan\.json\?v=/,async route=>{
  const response=await route.fetch();
  const demo=await response.json();
  await route.fulfill({response,json:{...demo,project:withConference(demo.project)}});
 });
 await page.route(/\/data\/search-index\.gz\.bin\?v=/,route=>route.abort());
 await page.route(/\/data\/search-index\.json\?v=/,async route=>{
  const response=await route.fetch();
  const index=await response.json();
  const entry=index.find(item=>item.id===id);
  entry.sections.push({label:'Материалы мероприятия',tab:'overview',weight:3,text:`${conference.name} ${conference.year}`});
  await route.fulfill({response,json:index});
 });
 await open(page,`/scenarios/?type=production&bank=${encodeURIComponent('ПСБ')}`);
 const caseRow=page.locator(`.scenario-row:has(h2 a[data-project=${id}])`);
 await expect(caseRow).toContainText('Проведённый пилот');
 await expect(page.locator('#idea-count')).toHaveText(`${casesForBank('ПСБ')} / ${scenarioCount}`);
 await page.locator('#directory-type').selectOption('conference');
 await expect(page).toHaveURL(url=>url.searchParams.get('type')==='conference'&&url.searchParams.get('bank')==='ПСБ');
 await page.locator('#directory-search').fill('инженерного практикума 2025');
 await expect(page.locator('.scenario-row')).toHaveCount(1);
 await page.reload();
 await expect(page.locator('#directory-type')).toHaveValue('conference');
 await expect(caseRow.locator('.publication-link')).toHaveAttribute('href','https://www.psbank.ru/bank/press/news/2025/08/22-01');
 await caseRow.locator('h2 a').click();
 const source=page.locator('.implementation-card');
 await expect(source.getByRole('heading')).toHaveText('Проведённый пилот · ПСБ');
 await expect(source).toContainText('Инженерный Практикум 2025');
 await expect(source.getByRole('link',{name:'Программа / запись'})).toHaveAttribute('href',conference.url);
 await page.goBack();
 await expect(page.locator('#directory-type')).toHaveValue('conference');
});
test('Видеодоклады фильтруются по адресу записи и не дублируют ссылку на неё',async({page})=>{
 const id='ru-psb-payment-scan';
 const videoUrl='https://youtu.be/Vi_xK_GaAlE?t=30';
 const watchUrl='https://www.youtube.com/watch?v=Vi_xK_GaAlE';
 let conferenceUrl='https://example.test/conference/program';
 const withVideo=project=>({...project,implementation:{...project.implementation,videoUrl,
  conference:{name:'Инженерный Практикум',year:2025,url:conferenceUrl}}});
 await page.route(/\/data\/catalog\.json\?v=/,async route=>{
  const response=await route.fetch();
  const catalog=await response.json();
  await route.fulfill({response,json:catalog.map(project=>project.id===id?withVideo(project):project)});
 });
 await page.route(/\/data\/projects\/ru-psb-payment-scan\.json\?v=/,async route=>{
  const response=await route.fetch();
  const demo=await response.json();
  await route.fulfill({response,json:{...demo,project:withVideo(demo.project)}});
 });
 await open(page,'/scenarios/');
 const type=page.locator('#directory-type');
 await type.focus();
 await type.selectOption('video');
 await expect(type).toBeFocused();
 await expect(page).toHaveURL(/\/scenarios\/\?type=video$/);
 await expect(page.getByRole('heading',{name:'Кейсы с видеодокладами'})).toBeVisible();
 await expect(page.locator('.scenario-row h2 a[data-project=ru-alfa-employee-course-tts]')).toBeVisible();
 await expect(page.locator('.scenario-row h2 a[data-project=ru-vtb-sme-request-automation]')).toBeVisible();
 await expect(page.locator('.scenario-row h2 a[data-project=employee-knowledge]')).toHaveCount(0);
 const caseLink=page.locator(`.scenario-row h2 a[data-project=${id}]`);
 await caseLink.click();
 const source=page.locator('.implementation-card');
 await expect(source.getByRole('link',{name:'Запись доклада'})).toHaveAttribute('href',videoUrl);
 await page.goBack();
 await expect(type).toHaveValue('video');
 conferenceUrl=watchUrl;
 await caseLink.click();
 await page.reload();
 await expect(source.getByRole('link',{name:'Программа / запись'})).toHaveAttribute('href',watchUrl);
 await expect(source.getByRole('link',{name:'Запись доклада'})).toHaveCount(0);
});
test('CSV содержит описание полей, JSON открывает этапы и техническую спецификацию',async({page})=>{
 const project='transaction-fraud-scoring';
 await open(page,`/projects/${project}/`);
 await page.locator('.content-tabs [data-tab=data]').click();
 await page.locator('.demo-stage').nth(3).locator('.stage-input > summary').click();
 const holdout=page.locator('.demo-artifact[data-artifact=holdout]:visible').first();
 await holdout.locator('.schema-details summary').click();
 const [fields]=await Promise.all([page.waitForEvent('download'),holdout.locator('[data-csv]').click()]);
 expect(fields.suggestedFilename()).toBe(`bankml-${project}-holdout-fields.csv`);
 const csv=await downloadText(fields);
 const [specification]=await Promise.all([page.waitForEvent('download'),page.locator('[data-demo-json]').click()]);
 expect(specification.suggestedFilename()).toBe(`bankml-${project}-specification.json`);
 const data=JSON.parse(await downloadText(specification));
 expect(data.id).toBe(project);
 expect(data.stages).toHaveLength(6);
 expect(data.technical.controls.map(c=>c.id)).toContain('C-09');
 for(const artifact of data.artifacts)expect(artifact).not.toHaveProperty('rows');
 const [header,...fieldRows]=csv.trim().split(/\r?\n/);
 expect(header).toBe('"Поле";"Название";"Формат";"Назначение"');
 expect(fieldRows.map(row=>row.split(';')[0])).toEqual(data.artifacts.find(artifact=>artifact.id==='holdout').columns.map(column=>`"${column.key}"`));
 expect(csv).not.toContain('TEST-26-20');
});
test('В процессе ASR предусмотрена ручная проверка суммы и связь с записью',async({page})=>{
 await open(page,'/projects/call-summary-quality/');
 await page.locator('.content-tabs [data-tab=data]').click();
 const stages=page.locator('.demo-stage');
 await expect(stages.nth(1).locator('.stage-exception')).toContainText('Неуверенную сумму');
 await expect(stages.nth(3).locator('.stage-check')).toContainText('Сотрудник может исправить сведения');
 const result=stages.last().locator('.stage-output');
 for(const field of ['recording_id','amount_rub','source'])await expect(result.locator(`.artifact-records th[data-column=${field}]`)).toBeVisible();
});
