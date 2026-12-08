import test from'node:test';import assert from'node:assert/strict';import fs from'node:fs';
import{estimate,compactMoney,num}from'../assets/model.js';import{safe}from'../assets/demo.js';
import{projectBudgetPreview}from'../assets/project-budget-view.js';
import{guideFor,searchEntry}from'../scripts/guide-content.mjs';import{searchCatalog}from'../assets/search.js';import{scenarioFor,validateScenario,encodeScenario,decodeScenario,parseScenario,migrateLegacyProjectSettings}from'../assets/scenario.js';import{inspectSource}from'../scripts/check-sources.mjs';
const read=p=>JSON.parse(fs.readFileSync(new URL('../'+p,import.meta.url)));const ideas=read('data/ideas.json'),contracts=read('data/project-contracts.json'),salary=read('data/salaries.json'),full=ideas.map(i=>({...i,guide:guideFor(i,contracts[i.id])}));

function assertBudgetPreview(html,idea,result) {
 const {economics:e,settings:s,resources}=result;
 const context=`${idea.id} (${s.environment})`;
 const previews=[...html.matchAll(/<section class="project-budget-preview"[^>]*>[\s\S]*?<\/section>/g)];
 assert.equal(previews.length,1,context);
 const preview=previews[0][0];
 const amounts=Object.fromEntries([...preview.matchAll(/data-project-budget-metric="([^"]+)">([^<]+)<\/dd>/g)].map(([,key,value])=>[key,value]));
 const expected={pilot:e.buildCost,launch:e.transitionCost+e.infraCapex,operations:e.opex,tco:e.tco36};
 const moneyLabel=value=>value<.01&&value>0?'&lt; 0,01 ₽':value<1000?`${num(value,2)} ₽`:compactMoney(value);
 for(const value of Object.values(expected))assert.ok(Number.isFinite(value)&&value>=0,context);
 assert.deepEqual(amounts,Object.fromEntries(Object.entries(expected).map(([key,value])=>[key,moneyLabel(value)])),context);

 const contour=s.environment==='cloud'?'Корпоративное облако':
  s.environment==='cpu'?'Свой контур на CPU':resources.recommended.gpu?'Свой контур с GPU':'Свой контур без GPU';
 assert.ok(preview.includes(`${contour} · ${num(s.monthly)} ${safe(idea.workload.unit)}/мес.`),context);
 assert.ok(preview.includes(e.infraCapex>0?'Переход и закупка':'Переход в эксплуатацию'),context);
 assert.equal(preview.includes('Оценка BankML для аналогичного запуска.'),Boolean(idea.implementation),context);
 assert.ok(preview.includes('data-tab="economics" data-tab-target="budget-calculator"'),context);
}

test('У каждого сценария есть пиктограмма для каталога и расчёт в шапке проекта',()=>{
 const catalog=read('dist/data/catalog.json');
 const ideasById=new Map(full.map(idea=>[idea.id,idea]));
 const spriteVersion=catalog[0].thumbnail.version;
 const sprite=fs.readFileSync(new URL('../dist/assets/pictograms/'+spriteVersion+'.svg',import.meta.url),'utf8');
 const symbols=new Map([...sprite.matchAll(/<symbol id="([^"]+)" viewBox="0 0 64 64">([\s\S]*?)<\/symbol>/g)].map(([,id,art])=>[id,art]));
 const versions=new Set();
 for(const {id,thumbnail} of catalog){
  assert.ok(thumbnail?.description?.trim(),id);
  assert.match(thumbnail.version,/^[0-9a-f]{12}$/);
  versions.add(thumbnail.version);
  const image=fs.readFileSync(new URL('../dist/assets/projects-thumbnails/'+id+'.svg',import.meta.url),'utf8');
  assert.match(image,/<svg[^>]*width="150" height="150" viewBox="0 0 64 64"/,id);
  assert.ok(symbols.has(id),id);
  assert.ok(image.includes(symbols.get(id)),id);
  const html=fs.readFileSync(new URL('../dist/projects/'+id+'/index.html',import.meta.url),'utf8');
  const header=html.match(/<div class="project-lead"[^>]*>[\s\S]*?(?=<nav class="content-tabs")/)?.[0];
  assert.ok(header,id);
  assert.ok(!header.includes('class="project-thumbnail"'),id);
  const idea=ideasById.get(id);
  assertBudgetPreview(header,idea,estimate(idea,salary));
 }
 assert.equal(versions.size,1);
 assert.equal(symbols.size,ideas.length);
 assert.equal(new Set(symbols.values()).size,ideas.length);
 assert.ok(!fs.readdirSync(new URL('../dist/assets/projects-thumbnails',import.meta.url)).some(name=>name.endsWith('.webp')));
});

test('Шапки всех проектов берут суммы и нагрузку из расчёта в трёх контурах',()=>{
 for(const idea of full) for(const environment of ['onprem','cpu','cloud']){
  const result=estimate(idea,salary,{environment});
  if(environment==='cloud')assert.equal(result.economics.infraCapex,0,idea.id);
  assertBudgetPreview(projectBudgetPreview(idea,result),idea,result);
 }
});
test('Руководства имеют данные, первый шаг и разные сроки MVP по семейству',()=>{
 const ranges=new Set();for(const i of full){assert.ok(i.guide.task);assert.ok(i.guide.inputTitle);assert.ok(i.guide.blocker);assert.equal(i.guide.readiness.length,6);assert.ok(i.guide.pilotWeeks[0]<=i.guide.pilotWeeks[1]);ranges.add(i.guide.pilotWeeks.join('-'));const r=estimate(i,salary);assert.ok(r.settings.buildMonths>0);assert.equal(r.economics.buildGross,r.staffing.pilot.monthlyGross*r.settings.buildMonths)}assert.ok(ranges.size>=5);
});
test('Полнотекстовый поиск находит поля и источники, поддерживает фильтры и исключает старые записи',()=>{
 const index=full.map(i=>searchEntry(i,contracts[i.id],i.guide));
 const employee=searchCatalog(full,'chunk_id',{},index).find(r=>r.idea.id==='employee-knowledge');
 assert.equal(employee?.match.label,'Поля и источники данных');
 assert.equal(employee?.match.tab,'data');
 assert.ok(searchCatalog(full,'Smart Engines',{bank:'Азиатско-Тихоокеанский Банк'},index).some(r=>r.idea.id==='ru-atb-loan-face-match'));
 for(const query of ['Q-26-42','SELF-26-031','вообще-не-существующий-запрос'])assert.equal(searchCatalog(full,query,{},index).length,0,query);
 const matched=searchCatalog(full,'',{type:'production',bank:'ПСБ',data:'Документы'},index);
 assert.ok(matched.length>0);
 assert.ok(matched.every(r=>r.idea.implementation.bank==='ПСБ'&&r.idea.guide.dataKinds.includes('Документы')));
});
test('Цена ошибки учитывает остаточные потери, долю внедрения и не дублирует прямой эффект',()=>{
 const settings={monthly:1000,employees:100,eligibleShare:1,adoption:1,errorEnabled:true,baselineFP:10,baselineFN:20,modelFP:20,modelFN:10,costFP:100,costFN:1000,caughtFP:.5,caughtFN:.5,impactEnabled:true,baselineLoss:1000000,lossReduction:.1,impactAttribution:1};const e=estimate(full[0],salary,settings).economics;assert.equal(e.baselineErrorLoss,21000);assert.equal(e.modelErrorLoss,6000);assert.equal(e.riskBenefit,15000);assert.equal(e.direct,0);assert.equal(e.overlapBlocked,true);assert.equal(e.monthlyBenefit,15000);assert.equal(estimate(full[0],salary,{...settings,independentImpact:true}).economics.direct,100000);assert.equal(estimate(full[0],salary,{...settings,adoption:0}).economics.riskBenefit,0);
});
test('Некорректные частоты не создают ROI; ухудшение качества даёт убыток',()=>{
 const r=estimate(full[0],salary,{errorEnabled:true,modelFP:900,modelFN:900}).economics;assert.equal(r.valid,false);assert.equal(r.roi36,null);assert.equal(r.npv36,null);assert.equal(r.paybackMonths,null);const bad=estimate(full[0],salary,{errorEnabled:true,monthly:1000,employees:100,adoption:1,modelFN:10,costFN:1000}).economics;assert.equal(bad.riskBenefit,-10000);assert.ok(bad.scenarios[0].npv36<bad.scenarios[1].npv36);assert.ok(bad.scenarios[1].npv36<bad.scenarios[2].npv36);
});
test('NPV воспроизводится из помесячных потоков; нулевой дисконт равен номинальному результату',()=>{
 const r=estimate(full[0],salary,{impactEnabled:true,baselineLoss:20000000,lossReduction:.5,impactAttribution:1,discountRate:.18}),e=r.economics;const npv=-e.investment+e.months.reduce((sum,m)=>sum+m.net/(1+.18)**(m.month/12),0);assert.ok(Math.abs(npv-e.npv36)<.01);const zero=estimate(full[0],salary,{...r.settings,discountRate:0}).economics;assert.ok(Math.abs(zero.npv36-(zero.benefit36-zero.tco36))<.01);assert.ok(e.scenarios[0].tco36>e.tco36);assert.ok(e.scenarios[2].tco36<e.tco36);
});
test('Сценарий проходит Unicode URL/JSON roundtrip и отклоняет неизвестные поля, версии и диапазоны',()=>{
 const i=full[0],s=scenarioFor(i,{monthly:12345,environment:'cpu'},['yes','no','unknown']);assert.deepEqual(validateScenario(decodeScenario(encodeScenario(s)),i),s);assert.deepEqual(validateScenario(parseScenario(JSON.stringify(s)),i),s);
 for(const mutate of[v=>{v.version=999},v=>{v.id='other-project'},v=>{v.settings.unknown=1},v=>{v.settings.monthly=-1},v=>{v.settings.monthly='500'},v=>{v.settings.environment='public-api'},v=>{v.readiness=['approved']}]){const bad=structuredClone(s);mutate(bad);assert.throws(()=>validateScenario(bad,i));}assert.throws(()=>validateScenario(JSON.parse('{"type":"BankML-scenario","version":1,"id":"employee-knowledge","settings":{"__proto__":{}}}'),i));assert.throws(()=>decodeScenario('a'.repeat(24001)));
});
test('Прежние вводные контакт-центра сохраняют время на сообщение при импорте и восстановлении',()=>{
 const idea=full.find(project=>project.id==='client-knowledge-assistant');
 const settings={monthly:52_501,beforeMinutes:7,afterMinutes:3,employees:63,adoption:.75};
 const legacy={type:'BankML-scenario',version:1,id:idea.id,settings};
 const restored=validateScenario(parseScenario(JSON.stringify(legacy)),idea);
 assert.deepEqual(validateScenario(decodeScenario(encodeScenario(legacy)),idea),restored);
 assert.equal(restored.settings.messagesPerInquiry,1);
 assert.equal(restored.settings.monthly,settings.monthly);
 assert.equal(restored.settings.beforeMinutes,settings.beforeMinutes);
 assert.equal(restored.settings.afterMinutes,settings.afterMinutes);
 const economics=estimate(idea,salary,restored.settings).economics;
 assert.equal(economics.eligible,settings.monthly);
 assert.ok(Math.abs(economics.releasedHours-2_625.05)<1e-8);
 assert.deepEqual(migrateLegacyProjectSettings(idea.id,settings),{...settings,messagesPerInquiry:1});
 assert.equal(Object.hasOwn(settings,'messagesPerInquiry'),false);
 assert.equal(migrateLegacyProjectSettings(idea.id,undefined),undefined);
 assert.equal(migrateLegacyProjectSettings('employee-knowledge',settings),settings);
 assert.equal(scenarioFor(idea,{}).settings.messagesPerInquiry,2);
 const current=scenarioFor(idea,{...settings,messagesPerInquiry:2.5});
 assert.equal(migrateLegacyProjectSettings(idea.id,current.settings),current.settings);
 assert.deepEqual(validateScenario(current,idea),current);
});
test('Проверка ссылки различает отсутствие страницы, ограничения и HEAD-fallback',async()=>{
 const methods=[],restricted=await inspectSource('https://example.test/a',async(url,options)=>{methods.push(options.method);return{status:options.method==='HEAD'?403:200,url,body:{cancel:async()=>{}}}});assert.equal(restricted.status,'available');assert.deepEqual(methods,['HEAD','GET']);assert.equal((await inspectSource('https://example.test/a',async()=>({status:404}))).status,'broken');assert.equal((await inspectSource('https://example.test/a',async()=>({status:403}))).status,'restricted');assert.equal((await inspectSource('javascript:alert(1)')).status,'invalid-url');assert.equal((await inspectSource('https://example.test/a',async()=>{throw Error('Network')})).status,'unreachable');
 const hiddenFromHead=await inspectSource('https://example.test/b',async(url,{method})=>({url,status:method==='HEAD'?404:200}));
 assert.equal(hiddenFromHead.status,'available');
});
test('Публикуется dist без общих исходных JSON и с отдельным ленивым индексом',()=>{
 for(const path of ['data/ideas.json','data/demos.json','data/demos','data/project-contracts.json','assets/processes','assets/banks'])assert.ok(!fs.existsSync(new URL('../dist/'+path,import.meta.url)),path);
 const home=fs.readFileSync(new URL('../dist/index.html',import.meta.url),'utf8');
 assert.ok(home.includes('ИИ в банковских'));assert.ok(home.includes('class="site-footer"'));
 assert.deepEqual(read('dist/data/search-index.json').map(record=>record.id),ideas.map(idea=>idea.id));
 assert.deepEqual(read('dist/data/catalog.json').map(record=>record.id),ideas.map(idea=>idea.id));
});
