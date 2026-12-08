import test from'node:test';import assert from'node:assert/strict';import fs from'node:fs';
import{estimate}from'../assets/model.js';import{annualIncomeTax,grossFromNet}from'../assets/economics.js';import{validateIdeasSchema}from'../scripts/validate-content.mjs';import{enrichIdeas}from'../scripts/bank-profiles.mjs';import{createDemoLoader}from'../assets/loader.js';
const read=p=>JSON.parse(fs.readFileSync(new URL('../'+p,import.meta.url)));const readContracts=read('data/project-contracts.json');const ideas=read('data/ideas.json'),salary=read('data/salaries.json'),demos=ideas.map(idea=>readContracts[idea.id]);
test('Схема принимает расширение каталога и проверяет обязательные блоки',async()=>{
 await validateIdeasSchema(ideas);
 await validateIdeasSchema([...ideas,{...ideas.at(-1),id:'expansion-schema-test'}]);
 for(const field of['attribution','economics','discovery_nogo','architecture_ru','compliance_bank_ru','action_plan_6w','adr']){const bad=structuredClone(ideas);delete bad[0][field];await assert.rejects(validateIdeasSchema(bad),/ideas.schema/)}const bad=structuredClone(ideas);bad[0].action_plan_6w.pop();await assert.rejects(validateIdeasSchema(bad));const gpu=structuredClone(ideas);gpu[0].architecture_ru.hardware_presets[0].gpu_max=1;await assert.rejects(validateIdeasSchema(gpu),/CPU-only/);
});
test('Миграция идемпотентна и сохраняет каждый банковский источник',()=>{
 const a=structuredClone(ideas),sources=a.map(i=>i.implementation);enrichIdeas(a,demos);const once=JSON.stringify(a);enrichIdeas(a,demos);assert.equal(JSON.stringify(a),once);assert.deepEqual(a.map(i=>i.implementation),sources);for(const i of a){assert.equal(i.adr.status,'proposed');assert.equal(i.action_plan_6w.length,6);assert.ok(i.discovery_nogo.stop_factors.length>=3);assert.ok(i.attribution.maturity.basis.includes('не аудит'))}
});
test('Net → Gross: прогрессивная годовая шкала; готовые gross-оклады не конвертируются повторно',()=>{
 assert.equal(annualIncomeTax(2400000),312000);assert.equal(annualIncomeTax(5000000),702000);assert.equal(annualIncomeTax(20000000),3402000);assert.equal(annualIncomeTax(50000000),9402000);for(const net of[0,100000,250000,500000,2000000]){const gross=grossFromNet(net);assert.ok(Math.abs((gross*12-annualIncomeTax(gross*12))/12-net)<.001)}const r=estimate(ideas[0],salary);const row=r.team.rows.find(x=>x.id==='ml');assert.equal(row.base,salary.roles.find(x=>x.id==='ml').base);
});
test('TCO и NPV включают пилот, разовый переход и сопровождение после запуска',()=>{
 const r=estimate(ideas[0],salary,{buildMonths:1.5,employerFactor:1.3,effectMode:'cash',realizationRate:.5});
 const {economics:e,staffing:{pilot,transition,operations}}=r;
 assert.equal(e.buildGross,pilot.monthlyGross*1.5);
 assert.equal(e.buildCost,e.buildGross*1.3);
 assert.equal(e.transitionCost,transition.gross*1.3);
 assert.equal(e.supportGross,operations.monthlyGross);
 assert.equal(e.supportMonthly,operations.monthlyGross*1.3);
 assert.equal(e.investment,e.buildCost+e.transitionCost+e.infraCapex);
 assert.equal(e.productionStartMonths,1.5+transition.months);
 assert.equal(e.tco36,e.investment+(36-e.productionStartMonths)*e.opex);
 assert.ok(Math.abs(e.tco36-e.investment-e.months.reduce((s,m)=>s+m.opex,0))<.01);
 assert.equal(e.benefit36,e.months.reduce((s,m)=>s+m.benefit,0));
 assert.equal(e.roi36,(e.benefit36-e.tco36)/e.tco36);
 for (const month of e.months.slice(0,Math.floor(e.productionStartMonths))) {
  assert.equal(month.benefit,0);
  assert.equal(month.opex,0);
 }
 const startMonth=e.months[Math.floor(e.productionStartMonths)];
 assert.equal(startMonth.opex,e.opex*(Math.ceil(e.productionStartMonths)-e.productionStartMonths));
 assert.ok(startMonth.benefit<e.monthlyBenefit);
 const long=estimate(ideas[0],salary,{buildMonths:36}).economics;
 assert.equal(long.operationMonths36,0);
 assert.equal(long.tco36,long.investment);
});
test('В ограниченном пилоте казначейства один инженер, а предметная приёмка включена в оба этапа',()=>{
 const idea=ideas.find(i=>i.id==='treasury-market-briefing');
 const r=estimate(idea,salary);
 const {pilot,transition,operations}=r.staffing;
 assert.equal(pilot.dedicatedPeople,1);
 assert.deepEqual(pilot.rows.filter(role=>!role.shared).map(role=>role.id),['ml']);
 for(const team of [pilot,transition,operations]){
  assert.equal(team.monthlyGross,team.rows.reduce((sum,role)=>sum+role.fte*role.monthlyRate,0));
  assert.equal(new Set(team.rows.map(role=>role.id)).size,team.rows.length);
  assert.ok(team.rows.some(role=>role.id==='domain'));
  assert.ok(team.rows.every(role=>role.work?.trim()));
 }
 const scaled=estimate(idea,salary,{monthly:idea.workload.defaultMonthly*4}).staffing;
 assert.equal(scaled.pilot.gross,pilot.gross);
 assert.ok(scaled.operations.monthlyGross>operations.monthlyGross);
});
test('Высвобождение FTE не объявляется денежной экономией и не превышает ёмкость команды',()=>{
 const r=estimate(ideas[0],salary,{employees:2,monthly:1e9}),e=r.economics;assert.ok(e.releasedFte<=2);assert.equal(e.realizedPeople,0);assert.equal(e.annualBenefit,0);assert.equal(e.paybackMonths,null);assert.ok(e.roi36<0);const worse=estimate(ideas[0],salary,{effectMode:'cash',realizationRate:1,beforeMinutes:1,afterMinutes:10}).economics;assert.ok(worse.annualBenefit<0);assert.equal(worse.paybackMonths,null);
});
test('Включённый прямой эффект атрибутируется отдельно; нулевая команда не создаёт FTE',()=>{
 const e=estimate(ideas[0],salary,{employees:0,impactEnabled:true,baselineLoss:1000000,lossReduction:.1,impactAttribution:.5}).economics;assert.equal(e.releasedFte,0);assert.equal(e.direct,50000);assert.equal(e.annualBenefit,600000);
});
test('Прямой постоянный эффект может покрыть постоянный OpEx при нулевом объёме',()=>{
 const {economics:e}=estimate(ideas[0],salary,{environment:'cloud',effectMode:'capacity',employees:0,impactEnabled:true,baselineLoss:10e6,lossReduction:1,impactAttribution:1});
 assert.equal(e.realizedPeople,0);assert.equal(e.breakEvenVolume,0);
});
test('Три контура каждого проекта дают конечные суммы и корректный расчёт GPU',()=>{
 for(const i of ideas)for(const environment of['onprem','cpu','cloud']){const r=estimate(i,salary,{environment}),e=r.economics;for(const value of[e.tco36,e.opex,e.annualBenefit,e.buildCost,e.infraCapex])assert.ok(Number.isFinite(value));assert.ok(e.tco36>0);assert.ok(e.servers>=r.resources.recommended.gpuHosts);if(environment!=='onprem')assert.equal(r.resources.min.gpu,0);if(environment==='cloud')assert.equal(e.infraCapex,0);else assert.equal(e.infraCapex,e.servers*r.settings.cpuServerPrice+r.resources.recommended.gpu*r.settings.gpuPrice);if(i.workload.llmShare===0&&i.workload.kind!=='audio')assert.equal(r.resources.min.gpu,0)}
});
test('Lazy-loader загружает только выбранный slug, кеширует и объединяет параллельные запросы',async()=>{
 const requests=[],d={...demos[0],project:ideas[0]},loader=createDemoLoader(new URL('https://example.invalid/'),async url=>{requests.push(url.pathname);return{ok:true,json:async()=>d}});const[a,b]=await Promise.all([loader.load(d.id),loader.load(d.id)]);assert.equal(a,b);await loader.load(d.id);assert.deepEqual(requests,[`/data/projects/${d.id}.json`]);await assert.rejects(loader.load('../secret'));
});
test('Lazy-loader позволяет повтор после сбоя и отклоняет ответ другого проекта',async()=>{
 let attempts=0;const d={...demos[0],project:ideas[0]},loader=createDemoLoader(new URL('https://example.invalid/'),async()=>({ok:++attempts>1,json:async()=>d}));await assert.rejects(loader.load(d.id));assert.equal((await loader.load(d.id)).id,d.id);assert.equal(attempts,2);const wrong=createDemoLoader(new URL('https://example.invalid/'),async()=>({ok:true,json:async()=>demos[1]}));await assert.rejects(wrong.load(d.id),/повреждена/);
});
test('Статичные страницы всех проектов имеют уникальные OG, реальный HTML и PNG 1200×630',()=>{
 const {contentVersion}=JSON.parse(fs.readFileSync(new URL('../dist/data/build-info.json',import.meta.url),'utf8'));
 const titles=new Set();for(const i of ideas){const html=fs.readFileSync(new URL(`../dist/projects/${i.id}/index.html`,import.meta.url),'utf8');assert.ok(html.includes(i.title));assert.ok(html.includes(`https://bankml.ru/projects/${i.id}/`));assert.ok(html.includes(`assets/social/${contentVersion}/${i.id}.png`));assert.ok(html.includes('property="og:title"'));assert.ok(html.includes('property="og:description"'));assert.ok(html.includes('class="process-sequence"'));assert.ok(html.includes('id="pilot-preparation"'));const title=html.match(/<title>(.*?)<\/title>/)[1];assert.ok(!titles.has(title));titles.add(title);const png=fs.readFileSync(new URL(`../dist/assets/social/${contentVersion}/${i.id}.png`,import.meta.url));assert.equal(png.readUInt32BE(16),1200);assert.equal(png.readUInt32BE(20),630);assert.ok(fs.existsSync(new URL(`../dist/data/projects/${i.id}.json`,import.meta.url)))}assert.ok(!fs.existsSync(new URL('../dist/data/demos.json',import.meta.url)));
});
