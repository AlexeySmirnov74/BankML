import{test,expect}from'@playwright/test';
import{scenarioCount,caseCount,bankCount}from'./catalog-fixture.js';
import{directoryPageSize}from'../../assets/catalog-pagination.js';
async function open(page,path='/'){await page.goto(path);await page.locator('body[data-ready=true]').waitFor()}
async function textDownload(d){let body='';for await(const chunk of await d.createReadStream())body+=chunk.toString();return body}
test('На главной заголовок каталога, ссылка и счётчик помещаются при ширине 320 px',async({page})=>{
 await page.setViewportSize({width:320,height:900});
 await open(page);
 const section=page.locator('#scenario-catalog .section-title');
 await expect(section.locator('h2')).toBeVisible();
 await expect(section.locator('a[href="/ideas/"]')).toBeVisible();
 await expect(section.locator('.catalog-total')).toHaveText(`${scenarioCount} из ${scenarioCount}`);
 await page.evaluate(()=>document.fonts.ready);
 const {width,body,sectionRight,childRight}=await section.evaluate(el=>({
  width:innerWidth,
  body:document.documentElement.scrollWidth,
  sectionRight:el.getBoundingClientRect().right,
  childRight:Math.max(...Array.from(el.children,child=>child.getBoundingClientRect().right))
 }));
 expect(body).toBeLessThanOrEqual(width);
 expect(childRight).toBeLessThanOrEqual(sectionRight + 1);
});
test('На узком экране подписи выбранных фильтров каталога и моделей помещаются целиком',async({page})=>{
 await page.setViewportSize({width:320,height:900});
 for(const [path,selectors] of [
  ['/scenarios/?type=conference&status=pilot&measure=published',['#directory-type','#directory-status','#directory-measure']],
  ['/models/',['#llm-filter-status']]
 ]){
  await open(page,path);
  await page.evaluate(()=>document.fonts.ready);
  for(const selector of selectors){
   const select=page.locator(selector);
   await expect(select).toBeVisible();
   const {labelWidth,available}=await select.evaluate(el=>{
    const style=getComputedStyle(el);
    const context=document.createElement('canvas').getContext('2d');
    context.font=`${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    return {
     labelWidth:context.measureText(el.selectedOptions[0].textContent).width,
     available:el.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight)-12
    };
   });
   expect(available,selector).toBeGreaterThan(labelWidth);
  }
 }
});
test('Пиктограмма сценария загружается на телефоне и принимает цвета темы',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 const sprite=page.waitForResponse(response=>/^\/assets\/pictograms\/[0-9a-f]{12}\.svg$/.test(new URL(response.url()).pathname));
 await open(page,'/scenarios/');
 expect((await sprite).ok()).toBe(true);
 await expect(page.locator('.scenario-row svg.project-thumbnail')).toHaveCount(Math.min(directoryPageSize,scenarioCount));
 const row=page.locator('.scenario-row').filter({has:page.locator('h2 [data-project=employee-knowledge]')});
 const preview=row.locator('svg.project-thumbnail');
 await expect(preview).toHaveAttribute('aria-hidden','true');
 expect(await preview.evaluate(svg=>svg.getBoundingClientRect().width)).toBe(66);
 const symbol=preview.locator('use');
 await expect(symbol).toHaveAttribute('href',/\/assets\/pictograms\/[0-9a-f]{12}\.svg#employee-knowledge$/);
 await expect.poll(()=>symbol.evaluate(use=>use.getBBox().width)).toBeGreaterThan(0);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 const colors=()=>preview.evaluate(svg=>{
  const styles=getComputedStyle(svg);
  return [styles.color,styles.backgroundColor,styles.getPropertyValue('--pictogram-accent')];
 });
 const original=await colors();
 await page.locator('#palette-toggle').click();
 await page.locator('[data-palette-choice=indigo]').click();
 expect(await colors()).not.toEqual(original);
 const light=await colors();
 await page.locator('#theme-toggle').click();
 expect(await colors()).not.toEqual(light);
 await page.setViewportSize({width:1280,height:844});
 expect(await preview.evaluate(svg=>svg.getBoundingClientRect().width)).toBe(96);
 await row.locator('h2 [data-project=employee-knowledge]').click();
 await expect(page.locator('.project-lead svg.project-thumbnail')).toHaveCount(0);
 await expect(page.locator('.project-lead .project-budget-preview')).toBeInViewport();
});
test('После публикации вся страница использует файлы актуальной сборки',async({page,request})=>{
 const {contentVersion}=await (await request.get('/data/build-info.json')).json();
 const resources=[];
 page.on('request',req=>resources.push(new URL(req.url())));
 await open(page);
 await expect(page.locator('.hero-facts a strong')).toHaveText([scenarioCount,caseCount,bankCount].map(String));
 const index=page.waitForResponse(response=>new URL(response.url()).pathname==='/data/search-index.gz.bin');
 await page.locator('#home-search').fill('document_key');
 expect((await index).ok()).toBe(true);
 await page.locator('.case-card h3 a[data-project=employee-knowledge]').click();
 await expect(page.locator('h1')).toHaveText('База знаний для сотрудников');
 await expect(page.locator('.process-sequence')).toBeVisible();
 expect(resources.some(({pathname})=>pathname.startsWith('/assets/processes/'))).toBe(false);
 await expect(page.locator('.project-lead .project-budget-preview')).toBeVisible();

 const assets=resources.filter(({pathname})=>/\.(?:js|css|woff2)$/.test(pathname));
 expect(assets.map(({pathname})=>pathname.split('/').pop())).toContain('handbook.js');
 for(const {pathname} of assets)expect(pathname).toContain(`/assets/releases/${contentVersion}/`);
 const data=resources.filter(({pathname})=>pathname.startsWith('/data/'));
 expect(data.map(({pathname})=>pathname).sort()).toEqual([
  '/data/catalog.json','/data/projects/employee-knowledge.json','/data/salaries.json','/data/search-index.gz.bin'
 ]);
 for(const {searchParams} of data)expect(searchParams.get('v')).toBe(contentVersion);
 expect(resources.some(({pathname})=>pathname.endsWith('.webp'))).toBe(false);
});
test('Главная загружает спецификацию по выбору проекта и поддерживает поиск по полям',async({page})=>{
 const specifications=[];
 page.on('request',request=>{
  if(new URL(request.url()).pathname.startsWith('/data/projects/'))specifications.push(request.url());
 });
 await open(page);
 await expect(page.locator('.home-hero')).toBeVisible();
 await expect(page.locator('.task-card')).toHaveCount(6);
 expect(specifications).toEqual([]);
 await page.locator('[data-task="Найти знания"]').click();
 await expect(page.locator('[data-filter=task]')).toHaveValue('Найти знания');
 await expect(page.locator('.case-card')).not.toHaveCount(0);
 await page.locator('[data-reset-filters]').click();
 const search=page.locator('#home-search');
 await search.fill('document_key');
 const project=page.locator('.case-card:has(a[data-project=employee-knowledge])');
 await expect(project.locator('.search-match')).toContainText('Поля и источники данных');
 await search.fill('Q-26-42');
 await expect(page.locator('.case-card')).toHaveCount(0);
 await search.fill('document_key');
 await project.locator('h3 a[data-project=employee-knowledge]').click();
 await expect(page.locator('.demo-intro')).toBeVisible();
 expect(specifications).toHaveLength(1);
});
test('Старый сценарий с чек-листом передаёт настройки в новый браузер',async({page,browser})=>{
 await open(page,'/projects/employee-knowledge/');await page.locator('.content-tabs [data-tab=economics]').click();await page.locator('.economic-full > summary').click();await page.locator('input[type=number][data-econ=monthly]').fill('12345');await page.locator('[data-econ=environment]').selectOption('cpu');const pending=page.waitForEvent('download');await page.locator('.export-menu>summary').click();await page.locator('[data-scenario-export]').click();const data=JSON.parse(await textDownload(await pending));expect(data.version).toBe(1);expect(data.settings.monthly).toBe(12345);expect(data).not.toHaveProperty('readiness');
 const encoded=Buffer.from(JSON.stringify({...data,readiness:['yes','no','unknown']})).toString('base64url'),context=await browser.newContext(),p=await context.newPage();await open(p,`/projects/employee-knowledge/#s=${encoded}`);await expect(p.locator('[data-econ=environment]')).toHaveValue('cpu');await expect(p.locator('input[type=number][data-econ=monthly]')).toHaveValue('12345');await p.locator('.content-tabs [data-tab=overview]').click();await expect(p.locator('#pilot-preparation')).toBeVisible();await expect(p.locator('[data-readiness]')).toHaveCount(0);await context.close();
});
test('Импорт настроек проверяет формат и не исполняет произвольные поля',async({page})=>{
 await open(page,'/projects/employee-knowledge/');
 const importer=page.getByRole('button',{name:'Открыть сохранённый расчёт',includeHidden:true});
 await expect(importer).toBeHidden();
 await expect(page.locator('.project-toolbar a[data-page=glossary]')).toHaveCount(0);
 await expect(page.locator('.project-heading .idea-labels')).toHaveCount(0);
 await page.locator('.export-menu>summary').click();
 const chooser=page.waitForEvent('filechooser');
 await importer.click();
 await (await chooser).setFiles({name:'invalid.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({type:'BankML-scenario',version:999,id:'employee-knowledge',settings:{monthly:123}}))});
 await expect(page.getByRole('alert')).toContainText('версия');
 await expect(page.locator('.demo-intro')).toBeVisible();
});
test('Цена ошибки, диапазон и NPV пересчитываются без потери фокуса',async({page})=>{
 await open(page,'/projects/transaction-fraud-scoring/');await page.locator('.content-tabs [data-tab=economics]').click();await page.locator('.economic-full > summary').click();await page.locator('.economic-assumptions').last().locator('summary').click();await page.locator('[data-econ=errorEnabled]').check();const field=page.locator('[data-econ=modelFN]');await field.fill('10');await page.locator('[data-econ=costFN]').fill('1000');await expect(page.locator('.risk-costs')).toContainText('Потери с моделью');await expect(page.locator('.scenario-card')).toHaveCount(3);await expect(page.locator('.scenario-base')).toContainText('NPV');await field.fill('999');await page.locator('[data-econ=modelFP]').fill('10');await expect(page.locator('.economic-results [role=alert]')).toContainText('не может превышать');
});
test('Краткая записка помещается на A4, полная версия сохраняет детали',async({page})=>{
 await open(page,'/projects/ru-psb-payment-scan/');
 const print=async mode=>{
  await page.locator('.export-menu>summary').click();
  await page.locator(`.project-toolbar [data-print=${mode}]`).click();
  return page.locator('.print-document');
 };
 const brief=await print('brief');
 for(const label of ['Решение для согласования','Сохранённые параметры расчёта','Критерий приёмки','Условие остановки']){
  await expect(brief).toContainText(label);
 }
 await expect(brief.getByRole('link',{name:/ПСБ внедрил/})).toHaveAttribute('href','https://www.psbank.ru/bank/press/news/2025/08/22-01');
 await page.emulateMedia({media:'print'});
 const pdf=await page.pdf({format:'A4',printBackground:true});
 expect(pdf.subarray(0,4).toString()).toBe('%PDF');
 expect(pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)).toHaveLength(1);
 await page.emulateMedia({media:'screen'});
 await page.locator('[data-return-project]').click();
 const full=await print('full');
 await expect(page.locator('.demo-stage')).not.toHaveCount(0);
 await expect(full).toContainText('Полная экономика');
 await expect(full.locator('.print-settings')).toContainText('Множитель бюджета работодателя');
});
test('Кнопка PDF сохраняет контраст при наведении и фокусе во всех палитрах',async({page})=>{
 await open(page,'/projects/treasury-market-briefing/');
 const pdf=page.locator('.guide-export [data-print=brief]');
 const contrast=()=>pdf.evaluate(button=>{
  const luminance=color=>{
   const channels=color.match(/\d+/g).slice(0,3).map(Number).map(value=>value/255)
    .map(value=>value<=0.04045?value/12.92:((value+0.055)/1.055)**2.4);
   return channels[0]*0.2126+channels[1]*0.7152+channels[2]*0.0722;
  };
  const {color,backgroundColor}=getComputedStyle(button);
  const levels=[luminance(color),luminance(backgroundColor)].sort((a,b)=>a-b);
  return (levels[1]+0.05)/(levels[0]+0.05);
 });
 for(const theme of ['light','dark']){
  if(theme==='dark')await page.locator('#theme-toggle').click();
  for(const palette of ['blue','emerald','indigo','graphite']){
   await page.locator('#palette-toggle').click();
   await page.locator(`[data-palette-choice=${palette}]`).click();
   await pdf.hover();
   expect(await contrast(),`${theme}/${palette} hover`).toBeGreaterThanOrEqual(4.5);
   const prepare=page.locator('.guide-export [data-brief]');
   await prepare.hover();
   await prepare.focus();
   await page.keyboard.press('Tab');
   await expect(pdf).toBeFocused();
   expect(await contrast(),`${theme}/${palette} focus`).toBeGreaterThanOrEqual(4.5);
   await expect(pdf).toHaveCSS('outline-style','solid');
  }
 }
});
test('Главная и проект читаются на телефоне без горизонтального переполнения',async({page})=>{
 await page.setViewportSize({width:390,height:844});await open(page);expect(await page.evaluate(()=>document.body.scrollWidth<=innerWidth)).toBe(true);await page.locator('.hero-actions [data-page=scenarios]').click();await page.locator('.scenario-row h2 a').first().click();expect(await page.evaluate(()=>document.body.scrollWidth<=innerWidth)).toBe(true);await expect(page.locator('.process-sequence')).toBeVisible();
});

test('Кейс ВТБ показывает техническую подготовку и маршрут данных',async({page,request})=>{
 const path='/projects/ru-vtb-mobile-identity-ocr/';
 const html=await (await request.get(path)).text();
 expect(html).toContain('class="process-sequence"');
 expect(html).not.toContain('assets/processes/');
 expect(html).toContain('id="pilot-preparation"');
 await page.setViewportSize({width:320,height:780});
 await open(page,path);
 await expect(page.locator('.process-step')).toHaveCount(5);
 const inputs=page.locator('.example-pair [data-artifact=files]');
 const results=page.locator('.example-pair [data-artifact=result]');
 for(const artifact of [inputs,results]){
  await expect(artifact.locator('.artifact-records tbody tr')).toHaveCount(5);
  await expect(artifact.getByRole('columnheader',{name:'Дело',exact:true})).toHaveCount(1);
 }
 await expect(page.locator('.example-pair')).not.toContainText(/\bdemo\b/i);
 const preparation=page.locator('#pilot-preparation');
 await expect(preparation).toContainText('синхронизац');
 await expect(preparation.locator('.pilot-preparation-fields').nth(0).locator('code')).toContainText(['case_id','file_name','document_type','captured_at']);
 await expect(preparation.locator('.pilot-preparation-fields').nth(1).locator('code')).toContainText(['case_id','birth_date','issue_date','reviewed_at','sync_status']);
 expect(await preparation.evaluate(section=>section.scrollWidth<=section.clientWidth)).toBe(true);
 expect(await page.locator('.process-sequence').evaluate(list=>list.scrollWidth<=list.clientWidth)).toBe(true);
 await page.locator('.guide-section button[data-tab=data]').first().click();
 await expect(page.locator('.stage-exception').nth(2)).toContainText('Блик на идентификаторе');
});
