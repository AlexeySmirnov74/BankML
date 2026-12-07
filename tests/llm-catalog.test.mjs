import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {gpuCards,initialHardware} from '../assets/hardware.js';
import {llmFit} from '../assets/llm-fit.js';

const catalog=JSON.parse(readFileSync(new URL('../data/llm-catalog.json',import.meta.url),'utf8'));
const models=new Map(catalog.models.map(model=>[model.key,model]));
const isHttps=url=>new URL(url).protocol==='https:';

test('У моделей, файлов весов и опубликованных замеров есть точные источники',()=>{
 assert.equal(models.size,catalog.models.length);
 const gpus=new Set(gpuCards.map(card=>card.id));
 for(const model of models.values()){
  assert.ok(model.name&&model.license&&model.paramsB>0&&model.contextTokens>0,model.key);
  assert.ok([model.url,model.configUrl,model.licenseUrl].every(isHttps),model.key);
  assert.ok(model.variants.length&&new Set(model.variants.map(item=>item.id)).size===model.variants.length,model.key);
  for(const variant of model.variants)assert.ok(Number.isSafeInteger(variant.bytes)&&variant.bytes>0&&isHttps(variant.sourceUrl),model.key);
 }
 for(const item of catalog.benchmarks){
  assert.ok(gpus.has(item.gpuId)&&item.board&&item.prompt>0&&item.decode>0&&isHttps(item.sourceUrl),item.modelName);
  if(item.referenceOnly)continue;
  assert.equal(models.get(item.modelKey)?.variants.find(variant=>variant.id===item.variantId)?.sourceUrl,item.artifactUrl,item.modelKey);
 }
});

test('Точный замер на RTX 3090 воспроизводится без переноса на длинный контекст или CPU',()=>{
 const model=models.get('mistral-small-3-2-24b-instruct-2506');
 const fit=llmFit(model,initialHardware(),{},catalog.benchmarks);
 assert.equal(fit.status,'fits');
 assert.equal(fit.performance.status,'measured');
 assert.equal(fit.performance.decode,53.15);
 const cpu=llmFit(model,{...initialHardware(),perHost:0,ram:64},{layout:'tp',devices:2},catalog.benchmarks);
 assert.equal(cpu.layout,'cpu');
 assert.equal(cpu.performance.status,'unavailable');
 const wide=llmFit({...model,architecture:'hybrid',variants:[{...model.variants[1],bytes:200e9}]},
  {...initialHardware(),perHost:2,hosts:4},{quant:'q4-k-m'},catalog.benchmarks);
 assert.equal(wide.status,'insufficient');
 assert.match(wide.reason,/даже веса/);
});
