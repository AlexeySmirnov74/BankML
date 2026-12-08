import { gpuCards, normalizeHardware } from './hardware.js';

const GiB = 2 ** 30;
const runtimeGiB = 2;
const ramReserveGiB = 4;
const quantNames = ['auto', 'q4-k-m', 'q4-0', 'mxfp4-gguf', 'gptq-int4', 'native', 'fp8', 'q8-0', 'fp16'];
const engines = ['auto', 'llamacpp', 'vllm'];
const layouts = ['auto', 'single', 'layer', 'tp'];
const ambiguousCardIds = new Set(['a10040','a10080','h10080','h200']);
const none = Object.freeze({status:'unavailable',label:'Нет сопоставимого замера',prompt:null,decode:null});
const positiveInt = n => Number.isSafeInteger(n) && n > 0;
const rate = n => Number.isFinite(n) && n > 0;
const isSource = value => typeof value === 'string' && value.startsWith('https://');
const quantKey = name => String(name || '').toLowerCase().replaceAll('_','-');
const isMoe = model => model.moe === true || model.experts > 1 || (rate(model.activeParamsB) && model.activeParamsB < model.paramsB*.99);

function integer(value, fallback, min, max) {
  if (value == null || String(value).trim() === '' || !Number.isFinite(Number(value))) return fallback;
  return Math.max(min, Math.min(max, Math.round(Number(value))));
}

export function normalizeLlmOptions(raw = {}, inventory = {}) {
  const hardware = normalizeHardware(inventory);
  const quant = quantKey(raw.quant);
  return {
    engine: engines.includes(raw.engine) ? raw.engine : 'auto',
    quant: quantNames.includes(quant) ? quant : 'auto',
    layout: hardware.perHost && layouts.includes(raw.layout) ? raw.layout : 'auto',
    devices: hardware.perHost ? integer(raw.devices, hardware.tp > 1 ? hardware.tp : 0, 0, 8) : 0,
    context: integer(raw.context, hardware.context ?? 8192, 256, 1048576),
    parallel: integer(raw.parallel, hardware.parallel, 1, 128),
    offload: raw.offload === true || raw.offload === 'true' || raw.offload === 'on'
  };
}

export function catalogBenchmarkProfile(fit, gpu) {
  const { model, options, variant, devices, engine, status, performance, memory } = fit;
  if (status !== 'fits' || devices !== 1 || options.parallel !== 1 || performance.status !== 'measured' ||
      ![performance.prompt, performance.decode, memory.weightsGiB, memory.kvGiB, memory.runtimeGiB].every(rate) ||
      ![4, 8, 16].includes(variant?.bits)) return null;
  return {
    key: model.key, modelName: model.name, gpu, engine, quant: variant.label, bits: variant.bits, context: options.context,
    weights: memory.weightsGiB, kv: memory.kvGiB, runtime: memory.runtimeGiB,
    prompt: performance.prompt, decode: performance.decode, conditions: performance.conditions, sourceUrl: performance.sourceUrl
  };
}

function modelVariant(model, options, engine) {
  const variants = (Array.isArray(model.variants) ? model.variants : []).filter(variant => rate(variant.bytes)
    && isSource(variant.sourceUrl) && Array.isArray(variant.engines));
  if (!variants.some(variant => quantKey(variant.id) === 'fp16') &&
      ['fp16','bf16'].includes(model.nativePrecision) && rate(model.paramsB) && isSource(model.url)) {
    variants.push({
      id:'fp16', label:model.nativePrecision.toUpperCase(), bits:16,
      bytes:Math.ceil(model.paramsB * 2e9), engines:['vllm'], sourceUrl:model.url, estimated:true
    });
  }
  const order = options.quant === 'auto' ? quantNames.slice(1) : [options.quant];
  const candidates = order.flatMap(id=>variants.filter(value=>quantKey(value.id)===id).flatMap(value=>
    value.engines.filter(name=>name === engine || (engine === 'auto' && engines.includes(name) && name !== 'auto'))
      .map(name=>({variant:{...value,id},engine:name}))
  ));
  return candidates.find(candidate=>kvBytes(model,candidate.engine)!==null) ?? candidates[0] ?? null;
}

function kvBytes(model, engine) {
  if (rate(model.kvBytesPerToken) && model.kvEngines?.includes(engine)) return model.kvBytesPerToken;
  if (model.architecture !== 'gqa' || ![model.layers,model.kvHeads,model.headDim].every(positiveInt)) return null;
  return 2 * model.layers * model.kvHeads * model.headDim * 2;
}

function layoutIssue(model, engine, layout, devices) {
  if (layout === 'single') return devices > 1 ? 'Для одной GPU выберите одну карту.' : '';
  if (layout === 'layer') {
    if (engine !== 'llamacpp') return 'В этом справочнике разбивка по слоям оценивается только для llama.cpp.';
    if (model.architecture !== 'gqa' || !positiveInt(model.layers) || devices > model.layers) {
      return 'Для этой архитектуры нет надёжной оценки разбивки слоёв.';
    }
    return '';
  }
  if (engine !== 'vllm') return 'Тензорный параллелизм оценивается для vLLM с поддерживаемым форматом весов.';
  if (model.architecture !== 'gqa' || ![model.attentionHeads,model.kvHeads].every(positiveInt)) {
    return 'Для этой архитектуры или её конфигурации не подтверждена разбивка головок внимания.';
  }
  if (model.attentionHeads % devices || Math.max(devices,model.kvHeads) % Math.min(devices,model.kvHeads)) {
    return 'Число карт несовместимо с головками внимания или KV. Выберите другое число карт.';
  }
  return '';
}

function memoryOnGpu(model, memory, layout, devices) {
  const layerShare = layout === 'layer' ? Math.ceil(model.layers / devices) / model.layers : 1 / devices;
  const kvShare = layout === 'tp' ? 1 / Math.min(devices,model.kvHeads) : layerShare;
  // When splitting weights, allow for tensors which may be replicated or occupy a larger shard.
  const sharedWeights = layout === 'single' ? 0 : .1 * memory.weightsGiB;
  const weightsPerGpuGiB = sharedWeights+(memory.weightsGiB-sharedWeights)*layerShare;
  const kvPerGpuGiB = memory.kvGiB*kvShare;
  return {
    ...memory, weightsPerGpuGiB, kvPerGpuGiB, runtimeGiB,
    requiredGiB:weightsPerGpuGiB+kvPerGpuGiB+runtimeGiB
  };
}

// LocalLLMAdvisor, CC BY 4.0, October 2026. Single CUDA device, llama.cpp b11658, Mistral Small 3.2 24B Q4_K_M.
const reference = {
  rtx3090:51.07, rtx4090:58.74, rtx5090:96.2
};
const referenceSource='https://huggingface.co/datasets/LocalLLMAdvisor/local-llm-advisor-benchmarks/blob/5344bd2/own_measurements.csv';

function measuredPerformance(model, variant, hardware, options, engine, layout, devices, benchmarks) {
  // These inventory options do not distinguish PCIe and SXM, whose performance differs.
  if (ambiguousCardIds.has(hardware.gpu)) return null;
  const matches = benchmarks.filter(b => !b.referenceOnly && b.modelKey === model.key && quantKey(b.variantId) === variant.id
    && b.artifactUrl === variant.sourceUrl && b.gpuId === hardware.gpu && b.engine === engine
    && b.layout === layout && b.devices === devices && b.parallel === options.parallel
    && Number.isSafeInteger(b.context) && b.context >= 0
    && (!rate(b.prompt) || positiveInt(b.promptTokens)) && (!rate(b.decode) || positiveInt(b.generatedTokens))
    && b.context+Math.max(b.promptTokens??0,b.generatedTokens??0)<=options.context
    && isSource(b.sourceUrl) && typeof b.conditions === 'string' && b.conditions.trim() && (rate(b.prompt) || rate(b.decode)));
  const b = matches.sort((a,b)=>b.context-a.context)[0];
  if (!b) return null;
  return {
    status:'measured', label:'Опубликованный замер', sourceUrl:b.sourceUrl, conditions:b.conditions,
    prompt:rate(b.prompt) ? b.prompt : null, decode:rate(b.decode) ? b.decode : null
  };
}

function estimatedPerformance(model, variant, hardware, options, engine, layout, memory, benchmarks) {
  if (ambiguousCardIds.has(hardware.gpu) || engine !== 'llamacpp' || layout !== 'single' || options.parallel !== 1 || options.context > 8192 ||
    model.architecture !== 'gqa' || isMoe(model) ||
    !['q4-k-m','q4-0'].includes(variant.id) || memory.kvGiB > memory.weightsGiB*.4) return none;
  const anchors = benchmarks.filter(b=>b.gpuId===hardware.gpu && b.engine===engine && b.layout==='single'
    && b.devices===1 && b.parallel===1 && rate(b.referenceWeightsGiB) && rate(b.decode) && isSource(b.sourceUrl)
    && typeof b.conditions==='string' && b.conditions.trim() && Number.isSafeInteger(b.context) && b.context>=0
    && positiveInt(b.generatedTokens) && b.context+b.generatedTokens<=options.context);
  if (reference[hardware.gpu] && options.context>=4096) anchors.push({
    referenceWeightsGiB:13.34,decode:reference[hardware.gpu],sourceUrl:referenceSource,
    conditions:'LocalLLMAdvisor (CC BY 4.0), llama.cpp b11658, CUDA, Mistral Small 3.2 24B Q4_K_M, 4096 токенов в кеше, генерация 128 токенов.'
  });
  const suitable=anchors.map(b=>({...b,sizeRatio:memory.weightsGiB/b.referenceWeightsGiB}))
    .filter(b=>b.sizeRatio>=.65&&b.sizeRatio<=1.55)
    .sort((a,b)=>Math.abs(Math.log(a.sizeRatio))-Math.abs(Math.log(b.sizeRatio)));
  const anchor=suitable[0];
  if (!anchor) return none;
  const center=anchor.decode/anchor.sizeRatio;
  return {
    ...none, status:'estimated', label:'Оценка генерации', sourceUrl:anchor.sourceUrl,
    decodeMin:Math.floor(center*.45), decodeMax:Math.ceil(center*1.35),
    conditions:`Опорный замер на той же GPU — ${anchor.conditions} Скорость масштабируется по обратному отношению размеров весов. Диапазон 45–135% от расчётной середины отражает неопределённость, включая влияние контекста и CUDA kernels.`
  };
}

function ramOffload(model, hardware, memory, placement) {
  // llama.cpp can keep the complete KV cache on the CPU. Move whole estimated layers only.
  const useGpu = placement && model.architecture === 'gqa' && positiveInt(model.layers);
  const devices = useGpu ? placement.devices : 0;
  const layerWeights = useGpu ? memory.weightsGiB / model.layers : 0;
  const layersPerGpu = useGpu ? Math.min(Math.floor((memory.availableGiB-runtimeGiB)/layerWeights),Math.floor(model.layers/devices)) : 0;
  const gpuWeights = Math.max(0,layersPerGpu)*layerWeights;
  const usedDevices = gpuWeights > 0 ? devices : 0;
  const ramRequiredGiB = memory.weightsGiB-gpuWeights*usedDevices+memory.kvGiB+ramReserveGiB;
  return {
    devices:usedDevices, layout:usedDevices ? placement.layout : 'cpu',
    memory:{
      ...memory, weightsPerGpuGiB:gpuWeights, kvPerGpuGiB:0,
      requiredGiB:gpuWeights+(usedDevices ? runtimeGiB : 0),
      runtimeGiB:usedDevices ? runtimeGiB : 0, ramRequiredGiB
    },
    status:hardware.ram === null ? 'unknown' : hardware.ram < ramRequiredGiB ? 'insufficient' : usedDevices ? 'offload' : 'fits'
  };
}

export function llmFit(model, inventory = {}, raw = {}, benchmarks = []) {
  const hardware=normalizeHardware(inventory),options=normalizeLlmOptions(raw,hardware);
  const card=hardware.perHost ? gpuCards.find(g=>g.id===hardware.gpu) : null;
  const requestedEngine=options.engine === 'auto'
    ? ({layer:'llamacpp',tp:'vllm'}[options.layout] || (hardware.perHost ? 'auto' : 'llamacpp'))
    : options.engine;
  const selected=modelVariant(model,options,requestedEngine);
  const variant=selected?.variant ?? null,engine=selected?.engine ?? requestedEngine;
  const physicalGiB=card?.vram ?? 0;
  const memory={
    card, physicalGiB, availableGiB:physicalGiB*(1-hardware.reserve),
    weightsGiB:variant ? variant.bytes/GiB : null, kvGiB:null, requiredGiB:null,
    weightsPerGpuGiB:null, kvPerGpuGiB:null, runtimeGiB:null,
    ramAvailableGiB:hardware.ram, ramRequiredGiB:null
  };
  const notes=(Array.isArray(model.notes) ? model.notes : []).filter(note=>typeof note === 'string' && note.trim());
  if (model.kvNote) notes.push(model.kvNote);
  if (model.textOnlyEstimate) notes.push('Расчёт для текстовых запросов. Изображения и видео требуют отдельной проверки.');
  if (isMoe(model)) notes.push('При расчёте памяти учитываются все веса модели, включая экспертов, которые не активны одновременно.');
  if (variant?.estimated) notes.push('Вес оценён для полной точности по числу параметров.');
  const result={model,options,variant,engine,layout:hardware.perHost ? options.layout : 'cpu',devices:options.devices,replicas:0,memory,notes,performance:none};
  const end=(status,reason,fit={})=>({...result,...fit,status,reason});
  if (!positiveInt(model.contextTokens)) return end('unknown','Предел контекста для этой версии не подтверждён.');
  if (options.context > model.contextTokens) return end('unsupported','Запрошенный контекст превышает заявленный предел модели.');
  if (!variant) return end('unknown','Для этого квантования и движка нет подтверждённого размера весов.');
  const split = options.layout === 'auto' || options.layout === 'single'
    ? (engine==='llamacpp' ? 'layer' : 'tp') : options.layout;
  const limit = options.layout === 'single' ? Math.min(1,hardware.perHost) : hardware.perHost;
  const deviceChoices = options.devices ? [options.devices] : Array.from({length:limit},(_,index)=>index+1);
  if (options.layout === 'single' && options.devices > 1) return end('unsupported',layoutIssue(model,engine,'single',options.devices));
  if (options.devices > hardware.perHost) return end('insufficient','Указанное число карт должно находиться в одном сервере. Память разных серверов не суммируется.');
  const bytesPerToken=kvBytes(model,engine);
  if (bytesPerToken === null) {
    const weightsLimit=memory.availableGiB*(options.devices||limit);
    if(card&&!options.offload&&memory.weightsGiB>weightsLimit){
      return end('insufficient','На выбранных картах одного сервера не помещаются даже веса. KV-кеш требует дополнительной памяти.');
    }
    const reason='Размер KV-кеша для этой архитектуры и движка требует проверки.';
    for (const devices of deviceChoices) {
      const layout=devices===1 ? 'single' : split;
      const performance=measuredPerformance(model,variant,hardware,options,engine,layout,devices,benchmarks);
      if (performance) {
        notes.push('Замер подтверждает запуск на указанной истории запроса. Для выбранного полного контекста память нужно проверить отдельно.');
        return end('unknown',reason,{devices,layout,performance});
      }
    }
    return end('unknown',reason);
  }
  const block = engine === 'llamacpp' ? 256 : 16;
  memory.kvGiB=bytesPerToken*Math.ceil(options.context/block)*block*options.parallel/GiB;
  notes.push('KV рассчитан в FP16/BF16 для всех параллельных запросов на один экземпляр.');
  let best=null, issue='';
  for (const devices of deviceChoices) {
    const layout=devices === 1 ? 'single' : split;
    issue=layoutIssue(model,engine,layout,devices);
    if (issue) continue;
    const placed=memoryOnGpu(model,memory,layout,devices);
    const placement={devices,layout,memory:placed};
    if (placed.requiredGiB <= placed.availableGiB) {
      notes.push('Сверьте поддержку формата весов и архитектуры GPU с вашей версией движка и драйвера.');
      if (devices>1) notes.push('Раскладка по картам расчётная. Проверьте драйвер, межсоединение и самый крупный сегмент при загрузке.');
      if (layout==='tp' && devices>model.kvHeads) notes.push('Часть головок KV дублируется между картами.');
      const performance=measuredPerformance(model,variant,hardware,options,engine,layout,devices,benchmarks)
        ?? estimatedPerformance(model,variant,hardware,options,engine,layout,placed,benchmarks);
      return end('fits','По расчёту веса и KV-кеш помещаются с запасом на каждой используемой карте.',{
        ...placement, replicas:hardware.hosts*Math.floor(hardware.perHost/devices), performance
      });
    }
    if (!best || placed.requiredGiB<best.memory.requiredGiB) best=placement;
  }
  if (engine === 'llamacpp' && options.layout !== 'tp' && (!hardware.perHost || (options.offload && best))) {
    const offload=ramOffload(model,hardware,memory,best);
    notes.push('Оценка для llama.cpp с KV-кешем в RAM. Скорость зависит от процессора, памяти и PCIe; тест на сервере обязателен.');
    const reason={
      fits:'По расчёту веса и KV-кеш помещаются в RAM одного CPU-сервера.',
      offload:'Часть памяти можно перенести в RAM одного сервера по расчётной схеме.',
      unknown:'Укажите объём RAM одного сервера для оценки выгрузки.',
      insufficient:'На одном сервере недостаточно RAM для расчётной выгрузки.'
    }[offload.status];
    return end(offload.status,reason,offload);
  }
  if (!best && issue) return end('unsupported',issue);
  return end('insufficient',hardware.perHost
    ? 'На одной карте не хватает памяти для её части весов, KV-кеша и рабочего резерва.'
    : 'В конфигурации нет GPU. Оценка запуска через RAM доступна для подходящих форматов llama.cpp.',best??{});
}
