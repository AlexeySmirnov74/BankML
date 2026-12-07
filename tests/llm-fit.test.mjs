import assert from 'node:assert/strict';
import test from 'node:test';
import { llmFit, normalizeLlmOptions } from '../assets/llm-fit.js';

const GiB=2**30;
const sourceUrl='https://huggingface.co/example/model';
const weights=(bytes,id='q4-k-m',engines=['llamacpp'])=>({id,label:id,bits:id==='fp16'?16:4,bytes,engines,sourceUrl});
const model=(gib=5)=>({
  key:'dense-7b', name:'Пример', architecture:'gqa', contextTokens:32768,
  paramsB:7, layers:32, attentionHeads:32, kvHeads:4, headDim:128,
  variants:[weights(gib*GiB)], url:sourceUrl
});
const inventory={gpu:'rtx3090',perHost:1,hosts:1,ram:32};
const speed={
  modelKey:'dense-7b', variantId:'q4-k-m', artifactUrl:sourceUrl,
  gpuId:'rtx3090', engine:'llamacpp', layout:'single', devices:1,
  context:0, parallel:1, prompt:900, decode:90, promptTokens:512, generatedTokens:128,
  sourceUrl:'https://example.test/benchmark', conditions:'CUDA, pp512 и tg128 на одной карте.'
};

test('Настройки справочника наследуют контекст, параллельность и число GPU из оборудования',()=>{
  assert.deepEqual(normalizeLlmOptions({}, {...inventory,tp:2,parallel:3,context:4096}),{
    engine:'auto',quant:'auto',layout:'auto',devices:2,context:4096,parallel:3,offload:false
  });
  const options=normalizeLlmOptions({context:'-1',parallel:'x',devices:'',quant:'Q4_0',offload:'on'},inventory);
  assert.equal(options.context,256);
  assert.equal(options.parallel,1);
  assert.equal(options.devices,0);
  assert.equal(options.quant,'q4-0');
  assert.equal(options.offload,true);
});

test('Точный размер GGUF складывается с архитектурным KV и отдельным резервом на одной карте',()=>{
  const fit=llmFit(model(),inventory,{context:4096,parallel:2});
  assert.equal(fit.status,'fits');
  assert.equal(fit.memory.weightsGiB,5);
  assert.equal(fit.memory.kvGiB,32*4*128*4*4096*2/GiB);
  assert.equal(fit.memory.requiredGiB,fit.memory.weightsGiB+fit.memory.kvGiB+fit.memory.runtimeGiB);
  assert.equal(fit.memory.availableGiB,24*.9);
  assert.equal(fit.replicas,1);
});

test('Отдельные серверы не увеличивают память экземпляра, а GPU внутри одного сервера можно разделить по слоям',()=>{
  const wide=model(30),opts={context:4096};
  const separate=llmFit(wide,{...inventory,hosts:2},opts);
  assert.equal(separate.status,'insufficient');
  assert.equal(llmFit(wide,{...inventory,hosts:2},{...opts,devices:2}).status,'insufficient');
  const same=llmFit(wide,{...inventory,perHost:2,hosts:3},opts);
  assert.equal(same.status,'fits');
  assert.equal(same.layout,'layer');
  assert.equal(same.devices,2);
  assert.equal(same.replicas,3);
  assert.ok(same.memory.weightsPerGpuGiB>same.memory.weightsGiB/2);
});

test('Для vLLM проверяются делимость головок и репликация KV при числе GPU больше числа KV-головок',()=>{
  const fp={...model(12),kvHeads:2,variants:[weights(12*GiB,'fp16',['vllm'])]};
  const tp=llmFit(fp,{...inventory,perHost:4},{context:4096,devices:4,layout:'tp'});
  assert.equal(tp.status,'fits');
  assert.equal(tp.memory.kvPerGpuGiB,tp.memory.kvGiB/2);
  assert.equal(llmFit(fp,{...inventory,perHost:4},{context:4096,devices:3,layout:'tp'}).status,'unsupported');
  assert.equal(llmFit({...fp,attentionHeads:30},{...inventory,perHost:4},{devices:4}).status,'unsupported');
});

test('Гибридный KV без подтверждённого движка и квант с неизвестным артефактом не дают мнимой совместимости',()=>{
  const hybrid={...model(),architecture:'hybrid',kvBytesPerToken:262144,kvEngines:['vllm']};
  assert.equal(llmFit(hybrid,inventory).status,'unknown');
  assert.equal(llmFit(model(),inventory,{quant:'q8-0'}).status,'unknown');
  assert.equal(llmFit(model(),inventory,{context:65536}).status,'unsupported');
  const native={...hybrid,variants:[...hybrid.variants,weights(5*GiB,'native',['vllm'])]};
  const fit=llmFit(native,inventory);
  assert.equal(fit.engine,'vllm');
  assert.equal(fit.status,'fits');
});

test('Необратимо квантованный релиз не получает синтетический BF16 по количеству параметров',()=>{
  const native={...model(),variants:[],nativePrecision:'mxfp4'};
  assert.equal(llmFit(native,inventory,{quant:'fp16'}).status,'unknown');
  const bf16=llmFit({...native,nativePrecision:'bf16'},inventory,{quant:'fp16'});
  assert.equal(bf16.status,'fits');
  assert.equal(bf16.variant.bytes,2e9*native.paramsB);
  assert.equal(bf16.variant.estimated,true);
});

test('CPU offload оценивается по RAM одного сервера и не выводит токены в секунду',()=>{
  const wide=model(30);
  const fit=llmFit(wide,inventory,{offload:true,context:4096},[speed]);
  assert.equal(fit.status,'offload');
  assert.equal(fit.memory.kvPerGpuGiB,0);
  assert.ok(fit.memory.ramRequiredGiB>0&&fit.memory.ramRequiredGiB<=32);
  assert.equal(fit.performance.status,'unavailable');
  assert.equal(llmFit(wide,{...inventory,ram:null},{offload:true}).status,'unknown');
  assert.equal(llmFit(wide,{...inventory,hosts:8,ram:4},{offload:true}).status,'insufficient');
  const cpu=llmFit(model(),{...inventory,perHost:0});
  assert.equal(cpu.status,'fits');
  assert.equal(cpu.layout,'cpu');
  assert.equal(cpu.devices,0);
  assert.equal(cpu.memory.card,null);
});

test('Замер требует ту же карту, модель и сборку весов; выбирается ближайшая подходящая глубина',()=>{
  const deeper={...speed,context:4096,decode:70};
  const fit=llmFit(model(),inventory,{context:8192},[speed,deeper,{...speed,context:16384,decode:50}]);
  assert.equal(fit.performance.status,'measured');
  assert.equal(fit.performance.decode,70);
  const short=llmFit(model(),inventory,{context:4096},[deeper,speed]);
  assert.equal(short.performance.decode,90);
  for(const entry of [{...speed,gpuId:'rtx4090'},{...speed,parallel:2},{...speed,artifactUrl:'https://example.test/other'},{...speed,referenceOnly:true}]) {
    assert.equal(llmFit(model(),inventory,{context:8192},[entry]).performance.status,'unavailable');
  }
  const hybrid={...model(),architecture:'hybrid'};
  const incomplete=llmFit(hybrid,inventory,{context:8192},[speed]);
  assert.equal(incomplete.status,'unknown');
  assert.equal(incomplete.performance.status,'measured');
  assert.equal(incomplete.memory.requiredGiB,null);
});

test('Оценка генерации ограничена сопоставимым dense GGUF на одной карте и не оценивает промпт',()=>{
  const anchor={...speed,modelKey:'anchor',referenceWeightsGiB:4};
  const fitted=llmFit(model(),inventory,{context:8192},[anchor]).performance;
  assert.equal(fitted.status,'estimated');
  assert.equal(fitted.decodeMin,Math.floor(90*4/5*.45));
  assert.equal(fitted.decodeMax,Math.ceil(90*4/5*1.35));
  assert.equal(fitted.prompt,null);
  assert.equal(fitted.decode,null);
  assert.equal(llmFit({...model(),activeParamsB:2},inventory,{context:8192},[anchor]).performance.status,'unavailable');
  assert.equal(llmFit({...model(),activeParamsB:7},inventory,{context:8192},[anchor]).performance.status,'estimated');
  assert.equal(llmFit(model(),inventory,{context:16384},[anchor]).performance.status,'unavailable');
  const textMistral={...model(13.34),textOnlyEstimate:true,name:'Текстовый режим на модели с изображениями'};
  assert.equal(llmFit(textMistral,inventory,{context:8192}).performance.status,'estimated');
});
