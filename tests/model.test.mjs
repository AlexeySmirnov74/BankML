import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {capacity,estimate,normalizeSettings,createBrief} from '../assets/model.js';
import {core} from '../scripts/demo-core.mjs';
import {major} from '../scripts/demo-banks-major.mjs';
import {other} from '../scripts/demo-banks-other.mjs';
const ideas=JSON.parse(fs.readFileSync(new URL('../data/ideas.json',import.meta.url)));
const salaries=JSON.parse(fs.readFileSync(new URL('../data/salaries.json',import.meta.url)));
test('Каталог сохраняет исходные карточки и проверяет каждый сценарий',()=>{
 const byId=new Map(ideas.map(idea=>[idea.id,idea]));
 assert.equal(byId.size,ideas.length);
 for(const {id} of core)assert.ok(byId.has(id)&&!byId.get(id).implementation,id);
 for(const {id} of [...major,...other])assert.equal(byId.get(id)?.implementation?.status,'production',id);
 for(const i of ideas){for(const key of ['title','summary','problem','solution'])assert.ok(i[key]?.length>15,`${i.id}:${key}`);for(const [key,min] of Object.entries({inputs:2,departments:3,architecture:3,readiness:2,acceptance:2,risks:2,pilot:3}))assert.ok(i[key].length>=min,`${i.id}:${key}`);assert.ok(i.workload.llmShare>=0&&i.workload.llmShare<=1);assert.ok(i.workload.ocrShare>=0&&i.workload.ocrShare<=1);assert.ok(i.workload.defaultMonthly>0)}
 assert.doesNotMatch(JSON.stringify(ideas),/github\.com|"author"/i);
});
test('Опубликованные кейсы подтверждают применение или проведённый пилот',()=>{
 const cases=ideas.filter(i=>i.implementation);assert.ok(cases.length>=major.length+other.length);assert.equal(ideas.length-cases.length,core.length);
 assert.ok(new Set(cases.map(i=>i.implementation.bank)).size>=15);
 for(const i of cases){
  const p=i.implementation;
  assert.ok(['production','pilot'].includes(p.status));assert.ok(p.bank.length>1);assert.ok(p.evidence.length>35);
  assert.ok(p.sourceTitle.length>8);assert.ok(p.sourcePublisher?.length>1);
  const url=new URL(p.sourceUrl);
  assert.equal(url.protocol,'https:');assert.ok(!url.username&&!url.password);assert.ok(!url.hostname.includes('github'));
  assert.equal(i.attribution.public_source.url,p.sourceUrl);
  assert.equal(i.attribution.public_source.title,p.sourceTitle);
  assert.match(p.checkedAt,/^\d{4}-\d{2}-\d{2}$/);
  if(p.publishedAt){assert.match(p.publishedAt,/^\d{4}-\d{2}-\d{2}$/);assert.ok(p.publishedAt<=p.checkedAt);assert.ok(!Number.isNaN(new Date(p.publishedAt).valueOf()))}
  if(p.conference){
   assert.ok(p.conference.name.trim().length>1);
   assert.ok(Number.isInteger(p.conference.year)&&p.conference.year<=Number(p.checkedAt.slice(0,4)));
   if(p.conference.url)assert.equal(new URL(p.conference.url).protocol,'https:');
  }
 }
});
test('Оба кейса Уралсиба находятся в одной группе банка',()=>{
 const ids=['ru-uralsib-meeting-secretary','ru-uralsib-business-contact-time'];
 assert.deepEqual(ids.map(id=>ideas.find(idea=>idea.id===id)?.implementation?.bank),['Уралсиб','Уралсиб']);
});
test('Brief кейса сохраняет источник и отделяет оценку аналога от факта внедрения',()=>{
 const i=ideas.find(i=>i.id==='ru-vtb-contact-center-copilot');
 const text=createBrief(i,estimate(i,salaries));
 assert.ok(text.includes(i.implementation.bank));
 assert.ok(text.includes(i.implementation.sourceUrl));
 assert.ok(text.includes(i.implementation.sourcePublisher));
 assert.ok(text.includes('20.05.2026'));
 assert.match(text,/проект-аналог/);
 assert.match(text,/расчёты подготовлены BankML/);
});
test('Все профили имеют конечный бюджет, покрытые роли и запас не меньше нагрузки',()=>{
 for(const idea of ideas){const r=estimate(idea,salaries);assert.ok(Number.isFinite(r.team.min.monthly)&&r.team.min.monthly>0);assert.ok(r.team.recommended.monthly>=r.team.min.monthly);assert.ok(r.resources.recommended.gpu>=r.resources.min.gpu);assert.ok(r.team.min.people>=r.team.min.fte);for(const row of r.team.rows)assert.ok(row.low<=row.base&&row.base<=row.high)}
});
test('Классический ML не получает LLM GPU и ложный резерв GPU',()=>{
 const classical=ideas.filter(i=>i.workload.llmShare===0);assert.ok(classical.length>=5);
 for(const i of classical){const r=capacity(i,{monthly:100000000});assert.equal(r.min.llmGpu,0);assert.equal(r.recommended.llmGpu,0);assert.equal(r.inputTokens,0);assert.equal(r.outputTokens,0);if(i.workload.kind!=='audio')assert.equal(r.recommended.gpu,0)}
});
test('Пиковая нагрузка, страницы и снижение скорости увеличивают соответствующий ресурс',()=>{
 const idea=ideas.find(i=>i.workload.kind==='documents'&&i.workload.ocrShare>0);
 const low=capacity(idea,{monthly:10000,pages:3,peak:1}),high=capacity(idea,{monthly:100000,pages:6,peak:6});
 assert.ok(high.min.gpu>=low.min.gpu);assert.ok(high.ocrPages>low.ocrPages);assert.ok(high.logicalGb>=low.logicalGb);
 const same=capacity(idea,{monthly:10000,pages:6,peak:1});assert.equal(same.inputTokens,low.inputTokens*2);assert.equal(same.ocrPages,low.ocrPages*2);
 const slower=capacity(idea,{monthly:100000,decode:10,prefill:100});assert.ok(slower.min.gpu>capacity(idea,{monthly:100000}).min.gpu);
});
test('RAG-корпус влияет на хранение, а не умножает число пользовательских запросов',()=>{
 const i=ideas[0],small=capacity(i,{monthly:1000,corpusDocs:1000}),big=capacity(i,{monthly:1000,corpusDocs:1000000});
 assert.ok(big.logicalGb>small.logicalGb);assert.equal(big.inputTokens,small.inputTokens);assert.equal(big.outputTokens,small.outputTokens);
});
test('Узлы GPU имеют CPU и RAM; резерв размещается в отдельном домене отказа',()=>{
 const r=capacity(ideas[0],{monthly:100000});assert.equal(r.min.gpuHosts,r.min.gpu);assert.ok(r.min.cpu>=r.min.gpu*8);assert.ok(r.min.ram>=r.min.gpu*32);assert.equal(r.recommended.gpuHosts,r.recommended.gpu);assert.ok(r.recommended.cpu>=r.min.cpu);assert.ok(r.recommended.ram>=r.min.ram);
});
test('Аудио независимо загружает ASR и не трактуется как документы',()=>{
 const i=ideas.find(i=>i.workload.kind==='audio'),r=capacity(i,{monthly:1000000});assert.equal(i.workload.unit,'минут аудио');assert.ok(r.min.asrGpu>0);assert.equal(r.ocrPages,0);assert.equal(r.recommended.asrGpu,r.min.asrGpu+1);
});
test('ФОТ считается из gross и FTE; множитель работодателя не меняет начисленный ФОТ',()=>{
 const a=estimate(ideas[0],salaries,{employerFactor:1}),b=estimate(ideas[0],salaries,{employerFactor:1.5});
 assert.equal(a.team.min.monthly,a.team.rows.reduce((sum,r)=>sum+r.min*r.base,0));assert.equal(a.team.min.monthly,b.team.min.monthly);assert.equal(b.employerMonthly.min,a.team.min.monthly*1.5);
 const doubled=estimate(ideas[0],salaries,{salaryFactor:2});assert.equal(doubled.team.min.monthly,a.team.min.monthly*2);
});
test('Повреждённые параметры нормализуются и не дают бесконечного бюджета',()=>{
 const settings=normalizeSettings({monthly:'oops',pages:-10,peak:Infinity,salaryFactor:999,decode:0,hours:0,utilization:5},ideas[0]);
 assert.ok(settings.monthly>0);assert.equal(settings.pages,1);assert.equal(settings.salaryFactor,2.5);assert.equal(settings.decode,5);assert.equal(settings.hours,1);assert.equal(settings.utilization,.9);assert.ok(Number.isFinite(estimate(ideas[0],salaries,settings).resources.min.gpu));
});
test('Brief содержит пользовательский контекст, реальные параметры и допущения',()=>{
 const i=ideas[0],r=estimate(i,salaries,{monthly:12300,hours:12,prefill:3456});const text=createBrief(i,r,{title:'Наш проект',context:'Проверяемый контекст',goal:'Уменьшить время поиска'});
 assert.match(text,/# Наш проект/);assert.match(text,/Проверяемый контекст/);assert.match(text,/Уменьшить время поиска/);assert.match(text,/3456 ток/);assert.match(text,/12 часов/);assert.match(text,/FR-001/);assert.doesNotMatch(text,/undefined|NaN|github\.com/);
});
