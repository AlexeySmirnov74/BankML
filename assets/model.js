import { estimateStaffing } from './staffing.js';

export const ASSUMPTIONS = Object.freeze({days:22, hours:8, utilization:0.55, prefillTokensSec:2000, decodeTokensSec:100, ocrPagesSec:0.7, transcriptionRealtime:8, copies:3, storagePerPageMb:0.35, inputOutputOverhead:1.15});

// FTE is project allocation. Equal group names mean one person may combine those roles.
const baseTeam = [
  ['product',.25,.7,'lead'],['analyst',.5,1,'lead'],['architect',.2,.5,'architect'],
  ['data',.5,1,'data'],['ml',1,1.5,'ml'],['backend',.75,1.5,'backend'],
  ['devops',.25,.75,'devops'],['qa',.3,.75,'qa'],['domain',.2,.5,'domain'],['security',.1,.25,'security'],
];
const adjustments = {
  knowledge:{ml:[.75,1],data:[.35,.75],backend:[.5,1]},
  documents:{data:[.75,1.5],annotator:[.5,1,'annotator']},
  risk:{ml:[0,0],scientist:[1,2,'scientist'],data:[1,2],domain:[.5,1],security:[.2,.5]},
  analytics:{ml:[0,0],scientist:[1,1.5,'scientist'],data:[1,1.5],backend:[.5,1]},
  agents:{ml:[1,2],backend:[1,2],architect:[.3,.75],qa:[.5,1]},
  voice:{ml:[1,2],data:[.75,1.5],annotator:[.5,1,'annotator'],backend:[1,1.5]},
};

export function staffing(profile, salaries, salaryFactor=1) {
  const rows = new Map(baseTeam.map(([role,min,recommended,group])=>[role,{role,min,recommended,group}]));
  for(const [role,[min,recommended,group]] of Object.entries(adjustments[profile]??{})) {
    rows.set(role,{role,min,recommended,group:group??rows.get(role)?.group??role});
  }
  const list=[...rows.values()].filter(r=>r.min>0||r.recommended>0).map(r=>{
    const salary=salaries.roles.find(s=>s.id===r.role);
    if(!salary) throw new Error(`Нет зарплатной модели роли ${r.role}`);
    return {...r,...salary,base:Math.round(grossSalary(salary,salaries)*salaryFactor),low:Math.round(grossSalary(salary,salaries,'low')*salaryFactor),high:Math.round(grossSalary(salary,salaries,'high')*salaryFactor)};
  });
  function summary(mode) {
    const active=list.filter(r=>r[mode]>0);
    const groupLoads=new Map();
    for(const r of active) groupLoads.set(r.group,(groupLoads.get(r.group)??0)+r[mode]);
    // At most one FTE per physical person, even when roles are combined.
    return {fte:active.reduce((a,r)=>a+r[mode],0),people:[...groupLoads.values()].reduce((a,v)=>a+Math.ceil(v-1e-8),0),
      monthly:active.reduce((a,r)=>a+r[mode]*r.base,0),low:active.reduce((a,r)=>a+r[mode]*r.low,0),high:active.reduce((a,r)=>a+r[mode]*r.high,0)};
  }
  return {rows:list,min:summary('min'),recommended:summary('recommended')};
}

function number(value,fallback,min,max) {
  const parsed=Number(value);
  return Number.isFinite(parsed)?Math.max(min,Math.min(max,parsed)):fallback;
}
export function normalizeSettings(raw={},idea={workload:{defaultMonthly:10000,avgPages:3,retentionMonths:12,peakFactor:3}}) {
  const w=idea.workload;
  return {...normalizeEconomics(raw,idea),monthly:number(raw.monthly,w.defaultMonthly,0,1000000000),pages:number(raw.pages,w.avgPages||1,1,1000),
    corpusDocs:number(raw.corpusDocs,idea.teamProfile==='knowledge'?10000:0,0,100000000),
    hours:number(raw.hours,ASSUMPTIONS.hours,1,24),prefill:number(raw.prefill,ASSUMPTIONS.prefillTokensSec,50,100000),
    decode:number(raw.decode,ASSUMPTIONS.decodeTokensSec,5,10000),utilization:number(raw.utilization,ASSUMPTIONS.utilization,.1,.9),
    retention:number(raw.retention,w.retentionMonths||12,1,120),peak:number(raw.peak,w.peakFactor||3,1,30),
    salaryFactor:number(raw.salaryFactor,1,.5,2.5),employerFactor:number(raw.employerFactor,idea.economics?.build_cost.employer_factor??1.3,1,2.5)};
}

export function capacity(idea,settings) {
  const s=normalizeSettings(settings,idea),w=idea.workload,a=ASSUMPTIONS;
  const seconds=a.days*s.hours*3600;
  const itemsSec=s.monthly/seconds*s.peak;
  const pageFactor=w.kind==='documents'?s.pages/(w.avgPages||1):1;
  const inputTokens=s.monthly*w.llmShare*w.inputTokens*pageFactor*a.inputOutputOverhead;
  const outputTokens=s.monthly*w.llmShare*w.outputTokens*a.inputOutputOverhead;
  const llmLoad=(inputTokens/s.prefill+outputTokens/s.decode)*s.peak/(seconds*s.utilization);
  const equivalentLlmGpu=w.llmShare>0?Math.max(1,Math.ceil(llmLoad)):0;
  const llmGpu=s.environment==='onprem'?equivalentLlmGpu:0;
  const ocrPages=w.kind==='documents'?s.monthly*s.pages*w.ocrShare:0;
  const ocrWorkers=ocrPages>0?Math.max(1,Math.ceil(ocrPages*s.peak/(seconds*a.ocrPagesSec*s.utilization))):0;
  const equivalentAsrGpu=w.kind==='audio'?Math.max(1,Math.ceil(s.monthly*60*s.peak/(seconds*a.transcriptionRealtime*s.utilization))):0;
  const asrGpu=s.environment==='onprem'?equivalentAsrGpu:0;
  const cpuModelWorkers=s.environment==='cpu'&&w.llmShare>0?Math.max(1,Math.ceil((inputTokens/s.cpuPrefill+outputTokens/s.cpuDecode)*s.peak/(seconds*s.utilization))):0;
  const cpuAsrWorkers=s.environment==='cpu'&&w.kind==='audio'?Math.max(1,Math.ceil(s.monthly*60*s.peak/(seconds*s.cpuAsrRealtime*s.utilization))):0;
  const inferenceCpu=cpuModelWorkers*32+cpuAsrWorkers*16,inferenceRam=cpuModelWorkers*64+cpuAsrWorkers*32;
  const transactions=w.kind==='transactions';
  const appNodes=Math.max(1,Math.ceil(itemsSec/(transactions?80:8)));
  const dataNodes=Math.max(1,Math.ceil(s.monthly/(transactions?5000000:250000)));
  const cpu=8*appNodes+8*dataNodes+4*ocrWorkers;
  const ram=16*appNodes+32*dataNodes+8*ocrWorkers;
  // Source data + derived/index data. Audio at 1 MB/min, transactions at 2 KB/item.
  const itemMb=w.kind==='audio'?1:w.kind==='transactions'?.002:w.kind==='documents'?s.pages*a.storagePerPageMb:.015;
  const corpusGb=s.corpusDocs*s.pages*a.storagePerPageMb/1024;
  const rawGb=s.monthly*s.retention*itemMb/1024+corpusGb;
  const logicalGb=Math.max(100,Math.ceil(rawGb*1.6));
  const gpu=llmGpu+asrGpu;
  const productionGpu=gpu+(llmGpu?1:0)+(asrGpu?1:0);
  return {settings:s,itemsSec,inputTokens,outputTokens,ocrPages,rawGb,logicalGb,physicalGb:logicalGb*a.copies,
    managedGpuEstimate:s.environment==='cloud'?equivalentLlmGpu+equivalentAsrGpu:0,cpuModelWorkers,cpuAsrWorkers,
    min:{cpu:cpu+gpu*8+inferenceCpu,ram:ram+gpu*32+inferenceRam,gpu,gpuHosts:gpu,llmGpu,asrGpu,ocrWorkers,appNodes,storageGb:logicalGb},
    recommended:{cpu:cpu*2+productionGpu*8+inferenceCpu*2,ram:ram*2+productionGpu*32+inferenceRam*2,gpu:productionGpu,gpuHosts:productionGpu,llmGpu:llmGpu?llmGpu+1:0,asrGpu:asrGpu?asrGpu+1:0,storageGb:logicalGb*a.copies,appNodes:appNodes*2},
    bottleneck:llmLoad>1?'Генерация и пиковая нагрузка':ocrWorkers>1?'Распознавание страниц':transactions?'Доставка и качество признаков':w.kind==='audio'?'ASR и длительность записей':'Качество данных и доступ к источникам'};
}

export function estimate(idea,salaries,settings={}) {
  const normalized=normalizeSettings(settings,idea);
  const resources=capacity(idea,normalized);
  const team=staffing(idea.teamProfile,salaries,normalized.salaryFactor);
  const projectStaffing=estimateStaffing(idea,salaries,normalized);
  const economicsOptions=idea.id===quickEconomicsProjectId ? {
    laborMonthly:Math.round(normalized.monthly/normalized.messagesPerInquiry),
    technicalPerLaborUnit:normalized.messagesPerInquiry
  } : undefined;
  return {resources,team,staffing:projectStaffing,settings:normalized,economics:businessEconomics(idea,salaries,normalized,projectStaffing,resources,economicsOptions),employerMonthly:{min:team.min.monthly*normalized.employerFactor,recommended:team.recommended.monthly*normalized.employerFactor}};
}

export const money=value=>new Intl.NumberFormat('ru-RU',{style:'currency',currency:'RUB',maximumFractionDigits:0}).format(value);
export const compactMoney=value=>value>=1000000?`${new Intl.NumberFormat('ru-RU',{maximumFractionDigits:2}).format(value/1000000)} млн ₽`:`${new Intl.NumberFormat('ru-RU',{maximumFractionDigits:0}).format(value/1000)} тыс. ₽`;
export const num=(value,digits=0)=>new Intl.NumberFormat('ru-RU',{maximumFractionDigits:digits}).format(value);

export function createBrief(idea,result,{title=idea.title,context='',goal='',preparation}={}) {
  const {staffing:{pilot,transition,operations},resources:r,settings:s}=result;
  const source=idea.implementation;
  const publication=source&&[
    `[${source.sourceTitle}](${source.sourceUrl})`,
    source.conference&&(source.conference.url&&source.conference.url!==source.sourceUrl
      ? `[${source.conference.name} ${source.conference.year}](${source.conference.url})`
      : `${source.conference.name} ${source.conference.year}`),
    source.sourcePublisher||source.bank,
    source.publishedAt?.split('-').reverse().join('.')
  ].filter(Boolean).join(' · ');
  const preparationLines=preparation
    ? ['## Что подготовить до старта',preparation.summary,...preparation.sections.flatMap(({title,items,fieldGroups=[]})=>[
      '',`### ${title}`,...items.map(({label,text})=>`- **${label}** — ${text}`),
      ...fieldGroups.map(({title,fields})=>`- **${title}** — ${fields.map(({key,type})=>`\`${key}\` (${type})`).join(', ')}`)
    ])]
    : ['## Подготовка данных',...idea.readiness.map(x=>`- ${x}`)];
  const lines=[`# ${title}`, '', 'Проектный brief · BankML · расчётная модель на 06.12.2026', '',
    ...(source?[`## ${source.status==='pilot'?'Проведённый пилот':'Публичный пример'} · ${source.bank}`,publication,'',source.evidence,'','Дальше описан проект-аналог. Данные, архитектура и расчёты подготовлены BankML.','']:[]),
    '## Проблема и контекст', context||idea.problem,'','## Гипотеза решения',idea.solution,'','## Цель и измерение',
    goal||'Требуется определить исходное значение, целевое значение и период проверки.',...idea.outcomes.map(x=>`- ${x}`),'',
    '## Объём и данные',`- ${num(s.monthly)} ${idea.workload.unit}/месяц; пиковый коэффициент ${s.peak}; хранение ${s.retention} мес.; страниц на документ ${s.pages}.`,
    ...(s.corpusDocs?[`- Исходный корпус знаний: ${num(s.corpusDocs)} документов.`]:[]),
    ...idea.inputs.map(x=>`- ${x.name}: ${x.detail}. Минимум: ${x.minVolume}`),'','## Участники',
    ...idea.departments.map(x=>`- ${x.name}: ${x.why}`),'','## Минимальный контур',
    `- ${r.min.cpu} vCPU, ${r.min.ram} GB RAM, ${num(r.min.storageGb)} GB логического хранилища.`,
    `- GPU для LLM: ${r.min.llmGpu}; GPU для ASR: ${r.min.asrGpu}; класс карты — от 24 GB VRAM, пригодность проверяется нагрузочным тестом.`,
    '','## Рекомендуемый контур',`- ${r.recommended.cpu} vCPU, ${r.recommended.ram} GB RAM, ${num(r.physicalGb)} GB с индексами и тремя копиями.`,
    `- ${r.recommended.gpu} GPU, разнесение резервных экземпляров по узлам; сеть, HA БД, мониторинг, SSO и резервное копирование.`,
    '','## Команда и ФОТ',
    `- Пилот (${num(pilot.months,2)} мес.) — ${pilot.dedicatedPeople} выдел. и ${pilot.sharedPeople} подключаемых специалистов, ${num(pilot.fte,2)} FTE. За этап ${money(pilot.gross)} gross, бюджет работодателя ${money(pilot.budget)}.`,
    `- Переход к эксплуатации (${num(transition.months,2)} мес.) — ${money(transition.gross)} gross, бюджет работодателя ${money(transition.budget)} за этап.`,
    `- Промышленная эксплуатация — ${num(operations.fte,2)} FTE. В месяц ${money(operations.monthlyGross)} gross, бюджет работодателя ${money(operations.monthlyEmployer)}.`,
    '','## Первичные требования',...idea.acceptance.map((x,i)=>`- FR-${String(i+1).padStart(3,'0')}: ${x}`),
    '',...preparationLines,'','## План пилота',...idea.pilot.map(x=>`- ${x}`),
    '','## Ограничения и риски',...idea.risks.map(x=>`- ${x}`),'','## Допущения расчёта',
    `22 рабочих дня × ${s.hours} часов; утилизация ${num(s.utilization*100)}%; плановые prefill ${s.prefill} ток/с, decode ${s.decode} ток/с, OCR ${ASSUMPTIONS.ocrPagesSec} стр/с.`,
    'Мощности — предварительный sizing, а не бенчмарк. Контекст, KV-cache, модель, параллелизм, качество OCR и инфраструктуру нужно проверить на своей выборке.',
    'ФОТ — модельный ориентир gross для крупных банков РФ. Учтены доли занятости на пилоте, при переходе и при сопровождении. ФОТ линейного бизнес-процесса и оборудование оцениваются отдельно.',
    '','## Вопросы к обсуждению', '- Кто владелец процесса и результата?','- Доступны ли данные и разрешено ли их использование?','- Какое наблюдение заставит отказаться от выбранного подхода?',
    '- Какие решения остаются за человеком?','- Каковы реальные SLA, RTO/RPO и предел допустимой ошибки?','- Как выглядит один самостоятельный результат первой итерации?'];
  return lines.join('\n');
}
import{normalizeEconomics,businessEconomics,grossSalary,quickEconomicsProjectId}from'./economics.js';
