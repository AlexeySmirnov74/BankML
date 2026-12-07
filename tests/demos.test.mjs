import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {artifactSchema,demoOverview,demoData,demoQuality,demoControls,demoBrief,csvFor} from '../assets/demo.js';
const read=p=>JSON.parse(fs.readFileSync(new URL('../'+p,import.meta.url)));
const ideas=read('data/ideas.json'),demos=read('data/demos.json');
test('У каждого проекта свой связный сценарий с данными каждого этапа',()=>{
 assert.equal(demos.length,ideas.length);assert.equal(new Set(demos.map(d=>d.id)).size,ideas.length);assert.equal(new Set(demos.map(d=>d.context)).size,ideas.length);
 for(const i of ideas){const d=demos.find(d=>d.id===i.id);assert.ok(d);assert.equal(d.provenance,'synthetic');assert.ok(d.stages.length>=4);assert.deepEqual(i.architecture,d.stages.map(s=>s.description));const ids=d.artifacts.map(a=>a.id);assert.equal(new Set(ids).size,ids.length);assert.ok(ids.includes(d.result));assert.ok(d.outcome.length>30);for(const s of d.stages){assert.ok(s.title&&s.description&&s.actor&&s.check&&s.exception);assert.ok(ids.includes(s.output));assert.ok(s.inputs.every(id=>ids.includes(id)));assert.ok(s.inputs.length)}assert.ok(!i.architecture.some(s=>/Планируемая схема аналогичного|опубликованный факт/.test(s)))}
});
test('Схемы таблиц покрывают реальные типы строк и запрещают лишние поля',()=>{
 for(const d of demos)for(const a of d.artifacts.filter(a=>a.kind==='table')){const schema=artifactSchema(a);assert.equal(schema.additionalProperties,false);assert.ok(a.rows.length);for(const r of a.rows){for(const [key,value]of Object.entries(r)){assert.ok(schema.properties[key],`${d.id}/${a.id}/${key}`);const types=[schema.properties[key].type].flat();assert.ok(types.includes(value===null?'null':typeof value),`${d.id}/${a.id}/${key}: ${typeof value} vs ${types}`)}for(const key of schema.required)assert.ok(Object.hasOwn(r,key))}}
});
test('Во всех проектах есть пять различных входных и выходных примеров без старых меток',()=>{
 for(const d of demos){
  const input=d.artifacts.find(a=>a.id===d.technical.inputContract);
  const output=d.artifacts.find(a=>a.id===d.result);
  for(const a of [input,output]){
   assert.ok(a.rows.length>=5,`${d.id}/${a.id}`);
   assert.equal(new Set(a.rows.slice(0,5).map(row=>JSON.stringify(row))).size,5,`${d.id}/${a.id}`);
  }
  for(const a of d.artifacts){
   assert.doesNotMatch(JSON.stringify(a),/\bdemo\b|ДЕМО-/iu,`${d.id}/${a.id}`);
   if(a.kind==='table')assert.doesNotMatch(csvFor(a),/\bdemo\b|ДЕМО-/iu,`${d.id}/${a.id}/CSV`);
  }
  if(input.rows[0].trace_id){
   const ids=input.rows.map(r=>r.trace_id);
   for(const a of d.artifacts)assert.deepEqual(a.rows.map(r=>r.trace_id),ids,`${d.id}/${a.id}`);
   assert.equal(d.metrics[0].numerator,output.rows.filter(r=>r.handoff_ref).length,d.id);
  }
 }
});
test('Оборванный звонок остаётся на ручной проверке',()=>{
 const demo=demos.find(d=>d.id==='ru-mkb-call-quality-analytics');
 const rows=id=>demo.artifacts.find(a=>a.id===id).rows;
 const {trace_id}=rows('draft').find(row=>row.assessment==='Неопределённо из-за обрыва');
 const control=rows('controls').find(row=>row.trace_id===trace_id);
 const approval=rows('approval').find(row=>row.trace_id===trace_id);
 const result=rows('result').find(row=>row.trace_id===trace_id);
 assert.match(control.exception_route,/00:17/);
 assert.equal(control.passed,false);
 assert.equal(approval.approved,false);
 assert.equal(result.handoff_ref,null);
});
test('ML-метрики считаются из тех же учебных меток, а баллы не объявлены вероятностями',()=>{
 for(const d of demos.filter(d=>d.family==='ML-модель'||d.family==='ML-классификация')){const rows=d.artifacts.find(a=>a.id==='holdout').rows,c=d.artifacts.find(a=>a.id==='confusion').rows;const tp=rows.filter(r=>r.label===1&&r.prediction===1).length,fp=rows.filter(r=>r.label===0&&r.prediction===1).length,fn=rows.filter(r=>r.label===1&&r.prediction===0).length,tn=rows.filter(r=>r.label===0&&r.prediction===0).length;assert.deepEqual(c.map(x=>x.result),[tp,fp,fn,tn]);assert.equal(d.metrics[0].value,Math.round(tp/(tp+fn)*1000)/10);assert.equal(d.metrics[1].value,Math.round(tp/(tp+fp)*1000)/10);assert.match(d.artifacts.find(a=>a.id==='model').rows[0].score_meaning,/не.*вероятност/);assert.ok(d.technical.controls.some(c=>c.id==='C-09'))}
});
test('Прогноз и оценка объектов имеют воспроизводимую абсолютную ошибку',()=>{
 for(const d of demos.filter(d=>['Прогноз и аналитика','ML-регрессия'].includes(d.family))){const rows=d.artifacts.find(a=>['backtest','holdout'].includes(a.id)).rows;for(const r of rows)assert.ok(Math.abs(r.absolute_error-Math.abs(r.actual-(r.forecast??r.prediction)))<1e-8);const mae=rows.reduce((s,r)=>s+r.absolute_error,0)/rows.length;assert.equal(d.metrics[0].value,+mae.toFixed(2));if(d.family==='ML-регрессия'){const target=d.artifacts.find(a=>a.id==='model').rows[0].target;assert.ok(!d.artifacts.find(a=>a.id==='features').columns.some(c=>c.key===target));assert.ok(!d.artifacts.find(a=>a.id==='model').rows[0].features.split(', ').includes('id'))}}
 const valuation=demos.find(d=>d.id==='ru-raiffeisen-collateral-valuation');assert.equal(valuation.family,'ML-регрессия');assert.ok(valuation.artifacts[0].rows[0].area_sqm);
});
test('Ранжирование резюме использует NDCG и релевантность, не матрицу бинарного риска',()=>{
 for(const d of demos.filter(d=>d.family==='ML-ранжирование')){const rows=d.artifacts.find(a=>a.id==='holdout').rows;const reports=d.artifacts.find(a=>a.id==='confusion').rows;assert.equal(rows.length,20);const dcg=a=>a.reduce((s,r,i)=>s+(2**r.label-1)/Math.log2(i+2),0);for(const r of reports){const a=rows.filter(x=>x.query_id===r.query_id);const ranked=[...a].sort((a,b)=>b.score-a.score);assert.equal(r.ndcg_at_3,+(dcg(ranked.slice(0,3))/dcg([...a].sort((a,b)=>b.label-a.label).slice(0,3))).toFixed(4))}assert.equal(d.metrics[0].value,+(reports.reduce((s,r)=>s+r.ndcg_at_3,0)/5).toFixed(3));assert.deepEqual(d.artifacts.find(a=>a.id==='result').rows.map(r=>r.rank),[1,2,3,4,5])}
});
test('Каждый технический проект имеет запреты, обработку отказов, владельцев и испытания',()=>{
 for(const d of demos){const t=d.technical;assert.ok(t.controls.length>=7);assert.ok(t.tests.length>=6);assert.ok(t.risks.length>=2);assert.equal(t.launch.length,4);assert.equal(t.acceptanceMatrix.length,4);for(const r of t.risks)assert.ok(r.owner&&r.detection&&r.response);assert.ok(t.tests.some(t=>t.id==='AT-03'));assert.ok(t.tests.some(t=>t.id==='AT-05'));assert.match(t.assurance,/не доказывают абсолютную/);assert.ok(t.openDecisions.length>=5)}
});
test('Обе схемы каждого проекта содержат этапы и предметный пример',()=>{
 for(const d of demos)for(const p of [d.diagram.desktop,d.diagram.mobile]){const svg=fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');assert.match(svg,/<svg /);assert.match(svg,/Пример:/);assert.ok(svg.includes(d.title.replaceAll('&','&amp;')));assert.doesNotMatch(svg,/<script|<animate|onload=/i);for(const s of d.stages)assert.ok(svg.includes(s.title.replaceAll('&','&amp;')))}
});
test('HTML и выгрузка данных экранируют контент, CSV не исполняет формулы',()=>{
 const d=structuredClone(demos[0]),bad='<img src=x onerror=alert(1)>';d.title=bad;d.context=bad;d.artifacts[0].rows[0].question=bad;const html=demoOverview(ideas[0],d)+demoData(d);assert.ok(!html.includes(bad));assert.ok(html.includes('&lt;img'));const a={columns:[{key:'text'}],rows:[{text:'=HYPERLINK("bad")'}]};assert.ok(csvFor(a).includes("'=HYPERLINK"));
});
test('Все разделы и brief всех проектов содержат данные без следов старой анимации',()=>{
 for(const d of demos){const i=ideas.find(i=>i.id===d.id);const html=demoOverview(i,d)+demoData(d)+demoQuality(i,d)+demoControls(i,d);assert.doesNotMatch(html,/undefined|NaN|data-play|data-step|animateMotion/);assert.match(html,/Демонстрационные данные/);assert.ok(demoBrief(d).includes(d.outcome));assert.match(demoBrief(d),/Испытания до запуска/);for(const m of d.metrics){assert.equal(m.kind,'illustrative');assert.ok(Number.isFinite(m.value));if(m.denominator)assert.equal(m.value,Math.round(m.numerator/m.denominator*1000)/10)}}
});
