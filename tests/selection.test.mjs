import test from'node:test';import assert from'node:assert/strict';import fs from'node:fs';
import{russianStem}from'../assets/morphology.js';import{searchCatalog}from'../assets/search.js';import{terms,findTerms}from'../assets/glossary.js';import{normalizeHardware,modelMemory,hardwareFit,canPlace,gpuCards}from'../assets/hardware.js';import{guideFor,searchEntry}from'../scripts/guide-content.mjs';
const read=p=>JSON.parse(fs.readFileSync(new URL('../'+p,import.meta.url)));const source=read('data/ideas.json'),contracts=read('data/project-contracts.json'),ideas=source.map(i=>({...i,guide:guideFor(i,contracts[i.id])}));
test('Русские окончания совпадают, разные слова и идентификаторы не смешиваются',()=>{
 for(const words of[['транскрибация','транскрибацию','транскрибации','транскрибацией'],['документ','документы','документами'],['операция','операции','операцию'],['банки','банка','банком']])assert.equal(new Set(words.map(russianStem)).size,1);assert.notEqual(russianStem('операция'),russianStem('оператор'));assert.equal(russianStem('Q-26-42'),'q-26-42');
 const index=ideas.map(i=>searchEntry(i,contracts[i.id],i.guide));const sets=['транскрибация','транскрибацию','транскрибации'].map(q=>searchCatalog(ideas,q,{},index).map(r=>r.idea.id).sort());assert.deepEqual(sets[0],sets[1]);assert.deepEqual(sets[1],sets[2]);assert.ok(sets[0].includes('call-summary-quality'));assert.ok(searchCatalog(ideas,'chunk_id',{},index).some(r=>r.idea.id==='employee-knowledge'));
});
test('Словарь охватывает финансы, инфраструктуру и метрики, распознаёт CapEx/apex и TCO36',()=>{
 assert.ok(terms.length>=60);assert.equal(new Set(terms.map(t=>t.id)).size,terms.length);for(const id of['fte','fot','capex','opex','tco','npv','vram','kv','asr','precision','recall','ndcg'])assert.ok(terms.find(t=>t.id===id)?.example);assert.ok(findTerms('apex').some(t=>t.id==='capex'));assert.ok(findTerms('TCO36').some(t=>t.id==='tco'));assert.ok(findTerms('транскрибацию').some(t=>t.id==='asr'));
});
test('GPU имеют отдельные варианты памяти; больше карт не объединяет память автоматически',()=>{
 assert.equal(gpuCards.find(g=>g.id==='rtx3090').vram,24);assert.equal(gpuCards.find(g=>g.id==='rtx5090').vram,32);assert.equal(gpuCards.find(g=>g.id==='a10040').vram,40);assert.equal(gpuCards.find(g=>g.id==='a10080').vram,80);assert.equal(gpuCards.find(g=>g.id==='h200').vram,141);
 const raw={gpu:'rtx3090',model:'72b',tp:1,perHost:8};assert.equal(modelMemory(raw).fits,false);assert.equal(modelMemory({...raw,tp:4}).fits,true);assert.equal(modelMemory({...raw,tp:4,perHost:1}).layout,false);
});
test('Длина контекста и конкуренция увеличивают KV-cache; INT4 не квантует KV-cache автоматически',()=>{
 const a=modelMemory({model:'14b',context:4096,parallel:1,bits:4}),b=modelMemory({model:'14b',context:8192,parallel:2,bits:4}),c=modelMemory({model:'14b',context:4096,parallel:1,bits:16});assert.equal(b.kv,a.kv*4);assert.equal(c.kv,a.kv);assert.equal(c.weights,a.weights*4);assert.ok(b.perGpu>a.perGpu);
});
test('TP размещается внутри узла; две карты одного узла не дают запас на отказ сервера',()=>{
 assert.equal(canPlace(2,1,1,0,2),false);assert.equal(canPlace(1,2,1,0,2),true);
 const i=ideas.find(i=>i.id==='employee-knowledge');
 const inventory={mode:'production',model:'7b',cpu:32,ram:128,prefill:100000,decode:10000};
 const one=hardwareFit(i,{...inventory,perHost:2,hosts:1});
 const two=hardwareFit(i,{...inventory,perHost:1,hosts:2});
 assert.equal(one.status,'insufficient');
 assert.equal(two.status,'ready');
 assert.equal(two.recommendedHosts,2);
 const fragmented=hardwareFit(i,{...inventory,mode:'pilot',perHost:3,hosts:2,tp:2,prefill:300,decode:30});
 assert.equal(fragmented.minGpu,6);
 assert.match(fragmented.reason,/Не хватает групп по 2 GPU/);
});
test('Без замеров поток остаётся неподтверждённым; CPU-сценарии обходятся без GPU',()=>{
 const i=ideas.find(i=>i.id==='employee-knowledge');
 const r=hardwareFit(i,{mode:'pilot'});
 assert.equal(r.measured,false);
 assert.equal(r.status,'conditional');
 assert.match(r.reason,/Пробный профиль 7B INT4.+замерьте скорость/);
 assert.match(hardwareFit(i).reason,/Можно рассмотреть для прототипа.+Уточните vCPU и RAM/);
 assert.equal(hardwareFit(i,{mode:'pilot',context:32768,parallel:128}).status,'unknown');
 assert.equal(hardwareFit(i,{perHost:0}).status,'insufficient');
 const fraud=ideas.find(i=>i.id==='transaction-fraud-scoring');
 const cpu=hardwareFit(fraud,{model:'72b',bits:16,perHost:0,cpu:16,ram:32});
 assert.equal(cpu.status,'ready');
 assert.equal(cpu.usesGpu,false);
 assert.equal(cpu.minGpu,0);
 assert.equal(cpu.prototype.gpu,0);
 assert.equal(hardwareFit(fraud).status,'unknown');
});
test('ASR и LLM делят карту последовательно только в прототипе; в минимальном контуре считаются отдельно',()=>{
 const i=ideas.find(i=>i.id==='call-summary-quality'),r=hardwareFit(i,{perHost:1,hosts:1});assert.equal(r.llm,true);assert.equal(r.asr,true);assert.equal(r.prototype.gpu,1);assert.equal(r.minGpu,2);assert.equal(r.pilot.ok,false);
});
test('Для отдельного ASR доступен CPU-сценарий с проверкой скорости на своих записях',()=>{
 const idea=ideas.find(i=>i.id==='ru-alfa-ivr-voice-routing');
 const fit=hardwareFit(idea,{mode:'pilot',perHost:0,cpu:128,ram:256},{projectSettings:{monthly:100}});
 assert.equal(fit.status,'conditional');
 assert.equal(fit.minGpu,0);
 assert.ok(fit.minCpu>=32);
 assert.match(fit.reason,/Распознавание речи на CPU/);
});
test('Перенесённый замер меняет расчёт потока и сохраняет запас памяти конкретной модели',()=>{
 const idea=ideas.find(i=>i.id==='employee-knowledge');
 const catalogModel={key:'mistral-small-3-2-24b-instruct-2506',modelName:'Mistral Small 3.2 24B',gpu:'rtx3090',bits:4,context:8192,
  weights:13.35,kv:1.75,runtime:2,prompt:1897.06,decode:53.15,conditions:'Замер на одной карте'};
 const inventory={mode:'pilot',model:'catalog',context:catalogModel.context,perHost:4,hosts:12,cpu:128,ram:1024,
  prefill:catalogModel.prompt,decode:catalogModel.decode};
 const projectSettings={monthly:240000};
 const reference=hardwareFit(idea,inventory,{projectSettings});
 const fit=hardwareFit(idea,inventory,{projectSettings,catalogModel});
 assert.equal(fit.monthly,240000);
 assert.equal(fit.mem.weights,13.35);
 assert.equal(fit.publishedRate,true);
 assert.equal(fit.measured,false);
 assert.ok(fit.minGpu>reference.minGpu);
 assert.match(fit.reason,/Mistral Small 3.2 24B.+Проверьте скорость/);
 assert.notEqual(hardwareFit(idea,{...inventory,gpu:'rtx4090'},{projectSettings,catalogModel}).publishedRate,true);
});
test('Оценки на каждой GPU конечны, а роль ИИ указана для каждого проекта',()=>{
 for(const i of ideas){assert.ok(i.guide.aiRole.component&&i.guide.aiRole.input&&i.guide.aiRole.output);for(const g of gpuCards){const r=hardwareFit(i,{gpu:g.id});for(const n of[r.minGpu,r.minCpu,r.minRam,r.mem.perGpu])assert.ok(Number.isFinite(n)&&n>=0);assert.ok(!r.production.ok||r.recommendedHosts>=2);}}
 const h=normalizeHardware({perHost:-2,hosts:1e9,ram:'bad',model:'unknown'});
 assert.equal(h.perHost,0);
 assert.equal(h.hosts,16);
 assert.equal(h.model,'');
 assert.equal(h.cpu,null);
 assert.equal(h.ram,null);
});
