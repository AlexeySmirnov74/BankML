import{test,expect}from'@playwright/test';
import{scenarioCount}from'./catalog-fixture.js';
import{discoveryExamples}from'../../assets/discovery-examples.js';
async function open(page,path='/projects/employee-knowledge/'){await page.goto(path);await page.locator('body[data-ready=true]').waitFor()}
test('Калькулятор: ползунок, денежный эффект и CPU-only меняют результаты без потери фокуса',async({page})=>{
 await open(page);await page.locator('.content-tabs [data-tab=economics]').click();await expect(page.locator('.economic-results')).toContainText('TCO за 36 месяцев');
 await page.locator('.economic-full > summary').click();
 const field=page.locator('input[type=number][data-econ=employees]');await field.fill('2');await expect(field).toBeFocused();await page.locator('[data-econ=effectMode]').selectOption('cash');await expect(page.locator('[data-econ=realizationRate]')).toHaveValue('50');
 const before=await page.locator('.economic-results').innerText();await page.locator('input[type=range][data-econ=employees]').evaluate(el=>{el.value='30';el.dispatchEvent(new Event('input',{bubbles:true}))});await expect(page.locator('.economic-results')).not.toHaveText(before);await expect(field).toHaveValue('30');
 const purchase=page.locator('.economic-kpis article').filter({hasText:'Закупка для эксплуатации'});
 await page.locator('[data-econ=environment]').selectOption('cpu');
 await expect(purchase).toContainText('CPU-only');
 await expect(purchase).toContainText(/своих GPU\s*:?\s*0\s+шт\./);
 await expect(page.locator('.estimate-strip')).toContainText('Без GPU');
 await page.locator('[data-econ=environment]').selectOption('cloud');
 await expect(purchase).toContainText('Корпоративное облако РФ');
 await expect(purchase).toContainText(/своих GPU\s*:?\s*0\s+шт\./);
 await page.reload();await page.locator('body[data-ready=true]').waitFor();await page.locator('.content-tabs [data-tab=economics]').click();await expect(page.locator('[data-econ=environment]')).toHaveValue('cloud');
});
test('Сценарное время доступно с клавиатуры, обновляет оценку и сохраняется',async({page})=>{
 await open(page);
 await page.locator('.content-tabs [data-tab=economics]').click();
 await page.locator('.economic-full > summary').click();
 const before=page.getByRole('spinbutton',{name:'В текущем процессе, мин'});
 const after=page.getByRole('spinbutton',{name:'С ИИ и проверкой сотрудником, мин'});
 const released=page.locator('.economic-kpis article').filter({hasText:'Высвобождаемое время'}).locator('strong');
 await expect(before).toBeVisible();
 await expect(after).toBeVisible();
 await expect(before).toHaveAccessibleDescription(/Сценарное допущение.*Замерить до пилота/);
 const initialHours=await released.innerText();
 await before.focus();
 await page.keyboard.press('ControlOrMeta+a');
 await page.keyboard.type('8.125');
 await expect(before).toBeFocused();
 await page.keyboard.press('Tab');
 await expect(after).toBeFocused();
 await after.fill('2.25');
 await expect(released).not.toHaveText(initialHours);

 const method=page.getByText('Как посчитать стоимость принятого результата',{exact:true});
 await method.press('Enter');
 const formula=page.getByText(/Стоимость принятого результата = .*число принятых результатов за тот же период/);
 await expect(formula).toBeVisible();
 await page.locator('input[type=number][data-econ=monthly]').fill('12345');
 await expect(formula).toBeVisible();

 await page.reload();
 await page.locator('body[data-ready=true]').waitFor();
 await page.locator('.content-tabs [data-tab=economics]').click();
 await page.locator('.economic-full > summary').click();
 await expect(before).toHaveValue('8.125');
 await expect(after).toHaveValue('2.25');
});
test('Первый визит загружает одну спецификацию, повторное открытие использует кеш',async({page})=>{
 const requests=[],json=[];
 page.on('request',request=>{
  const path=new URL(request.url()).pathname;
  if(path.endsWith('.json'))json.push(path);
  if(path.startsWith('/data/projects/'))requests.push(path);
 });
 await open(page);
 expect(requests).toEqual(['/data/projects/employee-knowledge.json']);
 expect(json.sort()).toEqual(['/data/catalog.json','/data/projects/employee-knowledge.json','/data/salaries.json']);
 await page.evaluate(()=>{location.hash='transaction-fraud-scoring'});
 await expect(page.locator('.demo-intro')).toContainText(discoveryExamples['transaction-fraud-scoring'].heading);
 await page.evaluate(()=>{location.hash='employee-knowledge'});
 await expect(page.locator('.demo-intro')).toContainText('Поиск инструкции сотрудником');
 expect(requests).toEqual(['/data/projects/employee-knowledge.json','/data/projects/transaction-fraud-scoring.json']);
});
test('Поздний ответ предыдущей карточки не заменяет выбранный проект',async({page})=>{
 await open(page);let release;const gate=new Promise(r=>{release=r});const specification=/\/data\/projects\/transaction-fraud-scoring\.json\?v=/;await page.route(specification,async route=>{await gate;await route.continue()});const pending=page.waitForRequest(specification),response=page.waitForResponse(specification);await page.evaluate(()=>{location.hash='transaction-fraud-scoring'});await pending;await page.evaluate(()=>{location.hash='employee-knowledge'});await expect(page.locator('.demo-intro')).toContainText('Поиск инструкции сотрудником');release();await(await response).finished();await page.evaluate(()=>new Promise(requestAnimationFrame));await expect(page.locator('h1')).toHaveText('База знаний для сотрудников');
});
test('Ошибка загрузки спецификации исправляется повтором без перезагрузки каталога',async({page})=>{
 const specification=/\/data\/projects\/employee-knowledge\.json\?v=/;await page.route(specification,r=>r.abort());await open(page);await expect(page.getByRole('heading',{name:'Не удалось загрузить спецификацию'})).toBeVisible();await page.unroute(specification);await page.locator('[data-retry-demo]').click();await expect(page.locator('.demo-intro')).toBeVisible();await expect(page.locator('#idea-count')).toHaveText(`${scenarioCount} / ${scenarioCount}`);
});
test('Страница проекта работает без JS и содержит собственное PNG-превью',async({browser,request})=>{
 const context=await browser.newContext({javaScriptEnabled:false}),p=await context.newPage();await p.goto('/projects/ru-domrf-project-finance-payment-control/');await expect(p.locator('h1')).toHaveText('Банк ДОМ.РФ: контроль платежей застройщиков');await expect(p.locator('meta[property="og:title"]')).toHaveAttribute('content',/контроль платежей застройщиков/);await expect(p.locator('meta[property="og:image"]')).toHaveAttribute('content',/ru-domrf-project-finance-payment-control\.png$/);await expect(p.locator('link[rel=canonical]')).toHaveAttribute('href','https://bankml.ru/projects/ru-domrf-project-finance-payment-control/');expect((await request.get('/assets/social/ru-domrf-project-finance-payment-control.png')).headers()['content-type']).toContain('image/png');await context.close();
});
test('Банковские разделы и понятные единицы GPU на телефоне',async({page})=>{
 await page.setViewportSize({width:390,height:844});await open(page,'/projects/ru-psb-payment-scan/');await page.locator('.content-tabs [data-tab=economics]').click();expect(await page.evaluate(()=>document.body.scrollWidth<=innerWidth)).toBe(true);await page.locator('[data-tab=resources]').click();await expect(page.locator('.hardware-presets>article')).toHaveCount(3);await expect(page.locator('#workspace')).not.toContainText('репл.');expect(await page.evaluate(()=>document.body.scrollWidth<=innerWidth)).toBe(true);
 await page.locator('[data-tab=requirements]').click();
 const stages=page.locator('.launch-steps > li .launch-step');
 await expect(stages).toHaveCount(6);
 await expect(stages.first().locator('.launch-actions')).toBeVisible();
 await stages.last().locator('summary').click();
 await expect(stages.last().locator('.launch-gate')).toBeVisible();
 await page.locator('[data-tab=quality]').click();await page.locator('.quality-controls>summary').click();await expect(page.locator('#workspace')).toContainText('УЗ-1/УЗ-2 не назначаются автоматически');
});
