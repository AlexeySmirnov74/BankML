import{test,expect}from'@playwright/test';
import{scenarioCount,caseCount,bankCount,casesForBank}from'./catalog-fixture.js';
import{directoryPageSize}from'../../assets/catalog-pagination.js';
const open=async(p,path='/')=>{await p.goto(path);await p.locator('body[data-ready=true]').waitFor()};
test('Счётчики показывают текущий каталог и открывают соответствующие списки',async({page})=>{
 await open(page);
 const links=page.locator('.hero-facts a');
 await expect(links.locator('strong')).toHaveText([String(scenarioCount),String(caseCount),String(bankCount)]);
 await links.nth(0).click();
 await expect(page.locator('.scenario-row')).toHaveCount(Math.min(directoryPageSize,scenarioCount));
 await expect(page.locator('#directory-count')).toContainText(`Найдено ${scenarioCount} из ${scenarioCount}`);
 await page.goBack();await expect(page.locator('.home-hero')).toBeVisible();
 await links.nth(1).click();
 await expect(page.locator('.scenario-row')).toHaveCount(Math.min(directoryPageSize,caseCount));
 await expect(page.locator('.publication-link')).toHaveCount(Math.min(directoryPageSize,caseCount));
 await expect(page.locator('#directory-count')).toContainText(`Найдено ${caseCount} из ${scenarioCount}`);
 await page.goBack();
 await links.nth(2).click();
 await expect(page.locator('.bank-directory-card')).toHaveCount(bankCount);
 await page.locator('.bank-directory-card').filter({has:page.getByRole('heading',{name:'ПСБ',exact:true})}).locator('a[data-bank-page=psb]').click();
 await expect(page).toHaveURL(/\/banks\/psb\/$/);
 await expect(page.locator('.bank-profile h1')).toHaveText('ПСБ');
 await expect(page.locator('.scenario-row')).toHaveCount(casesForBank('ПСБ'));
 await open(page,page.url());
 await expect(page.locator('.scenario-row')).toHaveCount(casesForBank('ПСБ'));
 await page.locator('.bank-profile .catalog-toolbar [data-page=scenarios]').click();
 await expect(page.locator('.scenario-row')).toHaveCount(casesForBank('ПСБ'));
 await expect(page.locator('[data-filter=bank]')).toHaveValue('ПСБ');
});
test('Термин открывается по нажатию и клавиатуре; Escape возвращает фокус',async({page})=>{
 await open(page,'/projects/employee-knowledge/?tab=economics');const fte=page.locator('[data-time-estimate] [data-term=fte]');await fte.click();const box=page.locator('#term-popover');await expect(box).toBeVisible();await expect(box).toContainText('полной занятости');await expect(box).toContainText('Потенциал времени');await page.keyboard.press('Escape');await expect(box).not.toBeVisible();await expect(fte).toBeFocused();await page.keyboard.press('Enter');await expect(box).toBeVisible();await box.locator('[data-term-page]').click();await expect(page.locator('#term-fte')).toBeVisible();await expect(page).toHaveURL(/glossary\//);
});
test('Пояснения сохраняются после изменения экономики; словарь находит CapEx по apex',async({page})=>{
 await open(page,'/projects/employee-knowledge/?tab=economics');await page.locator('.economic-full > summary').click();await page.locator('input[type=number][data-econ=monthly]').fill('12345');await page.locator('.economic-results [data-term=tco]').first().click();await expect(page.locator('#term-popover')).toContainText('36 месяцев');await page.keyboard.press('Escape');await page.locator('.topnav [data-page=glossary]').click();await page.locator('#glossary-search').fill('apex');await expect(page.locator('#term-capex')).toBeVisible();await expect(page.locator('#term-capex')).toContainText('Капитальные');
});
test('Словоформы находят проекты, найденное поле открывает данные, возврат сохраняет фильтры',async({page})=>{
 await open(page,'/scenarios/');
 const search=page.locator('#directory-search');
 const callSummary=page.locator('.scenario-row h2 a[data-project=call-summary-quality]');
 for(const form of ['транскрибация','транскрибации','транскрибацию']){
  const previous=await page.locator('#directory-count').elementHandle();
  await search.fill(form);
  await expect.poll(()=>previous.evaluate(element=>element.isConnected)).toBe(false);
  await expect(callSummary).toBeVisible();
 }
 await search.fill('document_key');
 await page.locator('.scenario-row:has(h2 a[data-project=employee-knowledge]) a.search-match').click();
 await expect(page.locator('.content-tabs [data-tab=data]')).toHaveClass('active');
 await expect(page.locator('.artifact-records th[data-column=document_key]').first()).toBeVisible();
 await page.goBack();
 await expect(search).toHaveValue('document_key');
});
test('Маршрут старта ведёт к данным и подбору ресурсов',async({page})=>{
 await open(page);await page.locator('.topnav [data-page=start]').click();await expect(page.locator('.start-route>li')).toHaveCount(5);await page.locator('.start-route [data-open-tab=data]').click();await expect(page.locator('.demo-stage')).not.toHaveCount(0);await page.goBack();await page.locator('.start-route [data-page=hardware]').click();await expect(page.locator('.hardware-input-card')).toBeVisible();
});
test('Подбор запускается по кнопке, учитывает модель и сохраняет оборудование', async ({page}) => {
 await open(page, '/hardware/');
 const calculate = page.getByRole('button', {name:'Рассчитать', exact:true});
 const results = page.locator('#hardware-results');
 await expect(results).toHaveCount(0);
 await expect(page.locator('[data-hardware=cpu]')).toHaveValue('16');
 await page.locator('.hardware-advanced > summary').click();
 await expect(page.locator('[data-hardware=model]')).toHaveValue('');
 await page.locator('[data-hardware=model]').selectOption('72b');
 await calculate.click();
 await expect(results).toBeFocused();
 await expect(page.locator('[data-hardware-status=insufficient]')).toContainText('Выбранная модель требует');
 await page.locator('#hardware-filter-insufficient').click();
 await expect(page.locator('#hardware-filter-insufficient')).toHaveAttribute('aria-pressed','true');
 await expect(page.locator('.hardware-group')).toHaveCount(1);
 await page.locator('[data-hardware=perHost]').fill('4');
 await page.locator('[data-hardware=tp]').selectOption('4');
 await expect(page.locator('#hardware-dirty')).toBeVisible();
 await expect(results).toContainText('1 × RTX 3090');
 await page.locator('[data-hardware=hosts]').fill('2');
 await page.locator('[data-hardware=gpu]').selectOption('h200');
 await page.locator('[data-hardware=mode]').selectOption('production');
 await page.locator('[data-hardware=cpu]').fill('64');
 await page.locator('[data-hardware=ram]').fill('256');
 await page.locator('[data-hardware=ram]').press('Enter');
 await expect(page.locator('[data-hardware-status=conditional]')).toContainText('Нужен замер скорости');
 await expect(results).toContainText('8 × H200');
 await page.reload();
 await page.locator('body[data-ready=true]').waitFor();
 await expect(page.locator('[data-hardware=gpu]')).toHaveValue('h200');
 await expect(page.locator('[data-hardware=perHost]')).toHaveValue('4');
 await expect(results).toHaveCount(0);
});
test('Четыре палитры сохраняются вместе с тёмной темой',async({page})=>{
 await open(page);const colors=[];for(const palette of['blue','emerald','indigo','graphite']){await page.locator('#palette-toggle').click();await page.locator(`[data-palette-choice=${palette}]`).click();await expect(page.locator('html')).toHaveAttribute('data-palette',palette);colors.push(await page.locator('.hero-actions .primary').evaluate(x=>getComputedStyle(x).backgroundColor));}expect(new Set(colors).size).toBe(4);await page.locator('#theme-toggle').click();await page.reload();await page.locator('body[data-ready=true]').waitFor();await expect(page.locator('html')).toHaveAttribute('data-palette','graphite');await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
});
test('Сквозной футер ведёт к текстовому списку банков и разделам справочника',async({page})=>{
 await open(page,'/projects/employee-knowledge/');
 const footer=page.locator('.site-footer');
 await expect(footer.getByRole('link',{name:'Сообщить о неточности'})).toHaveAttribute('href','mailto:mail@bankml.ru');
 const compare=footer.getByRole('button',{name:'Сравнить проекты'});
 const link=footer.getByRole('link',{name:'Мои ресурсы'});
 const style=el=>{
  const {color,fontSize,fontWeight,borderTopWidth,backgroundColor,textDecorationLine}=getComputedStyle(el);
  return {color,fontSize,fontWeight,borderTopWidth,backgroundColor,textDecorationLine};
 };
 expect(await compare.evaluate(style)).toEqual(await link.evaluate(style));
 for(const item of await footer.getByRole('link').all())await expect(item).toHaveCSS('text-decoration-line','none');
 await compare.press('Enter');
 await expect(page.getByRole('heading',{name:'Сравните проекты'})).toBeVisible();
 await expect(footer.locator('a[data-page=hardware]')).toHaveAttribute('href','/hardware/');
 await footer.locator('a[href="/method/#use-materials"]').click();
 await expect(page).toHaveURL(/\/method\/#use-materials$/);
 await expect(page.locator('#use-materials')).toBeVisible();
 await footer.locator('[data-page=banks]').click();
 await expect(page.locator('.bank-directory-card')).toHaveCount(bankCount);
 await expect(page.locator('.bank-strip, img[src*="assets/banks/"]')).toHaveCount(0);
 await page.locator('.bank-directory-card').filter({has:page.getByRole('heading',{name:'ПСБ',exact:true})}).locator('[data-bank-page=psb]').click();
 await expect(page.locator('.scenario-row')).toHaveCount(casesForBank('ПСБ'));
});
test('Ссылки внизу банковских карточек открывают все кейсы банка',async({page})=>{
 const bank='ПСБ',id='ru-psb-payment-scan';
 const bankHref='/banks/psb/';
 const projectSelector=`[data-project=${id}]`;
 async function openBank(link){
  await expect(link).toHaveAttribute('href',bankHref);
  await link.click();
  await expect(page.locator('.bank-profile h1')).toHaveText(bank);
  await expect(page.locator('.scenario-row')).toHaveCount(casesForBank(bank));
 }
 await open(page,'/');
 await page.locator('.home-filters [data-filter=bank]').selectOption(bank);
 await openBank(page.locator('.case-card-bottom .bank-cases-link').first());

 await open(page,'/scenarios/?q=ПСБ');
 await openBank(page.locator('.scenario-row').filter({has:page.locator('h2 '+projectSelector)}).locator('.scenario-row-meta .bank-cases-link'));
 await page.locator('.scenario-row h2 '+projectSelector).click();
 await openBank(page.locator('.project-bank-footer .bank-cases-link'));

 const staticPage=await page.request.get(`/projects/${id}/`);
 expect(await staticPage.text()).toContain(`href="${bankHref}" data-bank-page="psb"`);
});
test('Заголовок проекта в каталоге и на главной читается без подчёркивания',async({page})=>{
 const title='a[data-project=treasury-market-briefing]';
 await open(page,'/scenarios/?q=казначейства');
 const catalogLink=page.locator('.scenario-row h2 '+title);
 await expect(catalogLink).toHaveCSS('text-decoration-line','none');
 await catalogLink.hover();
 await expect(catalogLink).toHaveCSS('text-decoration-line','none');
 await catalogLink.click();
 await expect(page.locator('h1')).toHaveText('Обзор событий для казначейства');
 for(const link of await page.locator('.project-path-links a').all())await expect(link).toHaveCSS('text-decoration-line','none');

 await open(page);
 await page.locator('#home-search').fill('казначейства');
 const homeLink=page.locator('.case-card h3 '+title);
 await expect(homeLink).toHaveCSS('text-decoration-line','none');
 await homeLink.hover();
 await expect(homeLink).toHaveCSS('text-decoration-line','none');
});
test('Страницы справочника читаются на телефоне',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});await page.setViewportSize({width:390,height:844});for(const path of['/','/hardware/','/glossary/?q=FTE','/banks/','/banks/psb/','/scenarios/','/start/','/method/','/changes/']){await open(page,path);expect(await page.evaluate(()=>document.body.scrollWidth<=innerWidth)).toBe(true);}await open(page,'/projects/employee-knowledge/');await page.locator('[data-term=fte]').first().click();await expect(page.locator('#term-popover')).toBeVisible();expect(await page.locator('#term-popover').evaluate(x=>x.getBoundingClientRect().right<=innerWidth)).toBe(true);
});
