import{guideOverview,resourceReasoning,environmentComparison}from'./handbook.js';
import{projectDiscovery}from'./discovery.js';
import{discoveryPublished}from'./discovery-published.js';
import{publishedEvidence}from'./published-evidence.js';
import{discoveryQuality,publishedMetricView}from'./discovery-view.js';
import{businessIntro,economicsView,discoveryPlanView,architectureBankView,complianceBankView}from'./bank-views.js';
import {demoData,demoQuality,demoControls} from './demo.js';
import {money,compactMoney,num,ASSUMPTIONS} from './model.js';
import {projectThumbnail} from './project-thumbnails.js';
import {bankCasesLink} from './pages.js';
import {additionalVideoUrl} from './source-video.js';
import {sourceHealthNotice} from './source-health.js';
import {relatedProjectsView} from './wizard.js';
import {buildPilotPreparation} from './pilot-preparation.js';
import {quickEconomicsProjectId} from './quick-economics-model.js';
import {quickBudgetPreview,quickEconomicsTab} from './quick-economics-view.js';
export const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const pill=(text,cls='')=>`<span class="pill ${cls}">${esc(text)}</span>`;
export const list=items=>`<ul class="detail-list">${items.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`;
export const card=(title,content,cls='')=>`<section class="content-card ${cls}"><h2>${title}</h2>${content}</section>`;
export const tabs=[['overview','Обзор проекта'],['data','Данные и этапы'],['resources','Ресурсы'],['economics','Бюджет и команда'],['quality','Качество и риски'],['requirements','План запуска']];
export function icon(name,size=18){const shapes={folder:'<path d="M2 5h7l2 3h11v13H2zM2 9h20"/>',database:'<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 4 16 4 16 0V5M4 12c0 4 16 4 16 0"/>',file:'<path d="M5 2h10l4 4v16H5zM14 2v5h5M8 12h8M8 16h8"/>',cpu:'<rect x="5" y="5" width="14" height="14" rx="3"/><path d="M9 1v4m6-4v4M9 19v4m6-4v4M1 9h4m-4 6h4m14-6h4m-4 6h4"/>',users:'<circle cx="9" cy="8" r="3"/><path d="M2 21v-3c0-6 14-6 14 0v3M16 5c6 0 6 6 1 7m2 3c3 0 3 3 3 6"/>',check:'<path d="m4 12 5 5L21 5"/>'};return `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true">${shapes[name]||shapes.file}</svg>`}

function publishedEvidenceView(idea){
 const source=publishedEvidence[idea.id];
 if(!source||!idea.implementation)return '';
 return card('Показатели из публикации',`<p>${esc(source.scope)}</p>
  <div class="table-scroll" tabindex="0" role="region" aria-label="Таблица показателей из публикации"><table><thead><tr><th>Показатель</th><th>Значение</th><th>Единица</th><th>Период</th></tr></thead>
  <tbody>${source.rows.map(row=>`<tr><th scope="row">${esc(row.name)}</th><td>${esc(row.value)}</td><td>${esc(row.unit)}</td><td>${esc(row.period)}</td></tr>`).join('')}</tbody></table></div>
  <p><a href="${esc(source.url)}" target="_blank" rel="noopener noreferrer">${esc(source.label)}</a></p>`,'published-evidence');
}

function dataView(idea,demo){
 const {sections}=buildPilotPreparation(idea,demo);
 const gates=[
  ['Контрольная выборка',sections.find(section=>section.id==='evaluation')?.items[0]?.text],
  ['Доступ и ответственные',sections.find(section=>section.id==='integration')?.items[0]?.text],
  ['Условие старта',sections.find(section=>section.id==='fallback')?.items.at(-1)?.text]
 ];
 const inputs=idea.inputs.map(input=>`<article><div class="input-icon">${icon('database',22)}</div>
  <h3>${esc(input.name)}</h3><p>${esc(input.detail)}</p><div class="data-minimum">${esc(input.minVolume)}</div>
 </article>`).join('');
 const departments=idea.departments.map(role=>`<article><h3>${esc(role.name)}</h3><p>${esc(role.why)}</p></article>`).join('');
 return publishedEvidenceView(idea)+demoData(demo)+card('Что собрать для пилота',`<div class="input-cards">${inputs}</div>
  <dl class="pilot-gates">${gates.filter(([,description])=>description).map(([label,description])=>
   `<div><dt>${esc(label)}</dt><dd>${esc(description)}</dd></div>`).join('')}</dl>
  <button class="text-button" data-tab="requirements">Ответственные по этапам и критерии остановки</button>`)+
  card('Кого подключить',`<div class="departments">${departments}</div>`);
}
function resourceView(idea,r){const a=r.min,b=r.recommended;return card('Минимум под нагрузку и контур с резервом',`<p class="section-description">Выделенные ресурсы под заданный поток. Пилот допускает один экземпляр; рекомендация резервирует отказ одного узла LLM и ASR.</p><div class="table-scroll"><table><thead><tr><th>Ресурс</th><th>Минимум</th><th>Рекомендуется</th></tr></thead><tbody><tr><td>CPU сервисов, данных и GPU-узлов</td><td>${num(a.cpu)} vCPU</td><td>${num(b.cpu)} vCPU</td></tr><tr><td>Оперативная память</td><td>${num(a.ram)} GB</td><td>${num(b.ram)} GB</td></tr><tr><td>GPU для LLM</td><td>${a.llmGpu?`${a.llmGpu} × от 24 GB VRAM`:'Не требуются'}</td><td>${b.llmGpu?`${b.llmGpu} GPU`:'Не требуются'}</td></tr><tr><td>GPU для ASR</td><td>${a.asrGpu?`${a.asrGpu} отдельных экземпляров`:'Не требуются'}</td><td>${b.asrGpu?`${b.asrGpu} с резервом`:'Не требуются'}</td></tr><tr><td>Данные и индексы</td><td>${num(a.storageGb)} GB логически</td><td>${num(b.storageGb)} GB с копиями</td></tr><tr><td>CPU OCR workers</td><td>${a.ocrWorkers}</td><td>${a.ocrWorkers?`${a.ocrWorkers} + очередь повторов`:'Не требуются'}</td></tr></tbody></table></div>`)+card('Из чего состоит контур',`<div class="infra-blocks">${[['Приём и интеграции','API, коннекторы к источникам и очередь задач. Повторы и контроль доступа.'],['Данные','Объектное хранилище, SQL для состояния, поисковый или векторный индекс при необходимости.'],[idea.workload.llmShare>0?'Модельный сервис':'ML-сервис',idea.workload.llmShare>0?'Кандидат для пилота: 7–14B INT4 с ограничением контекста и конкуренции. Проверить качество и VRAM.':'CPU inference и подготовка признаков. Обучение и backfill рассчитываются отдельно.'],['Эксплуатация','SSO, секреты, журналы, мониторинг качества и задержек, резервные копии, восстановление.']].map(([t,d])=>`<article>${icon('cpu',22)}<h3>${t}</h3><p>${d}</p></article>`).join('')}</div>`)+card('Расчётная нагрузка',`<p class="small-copy">Исходные допущения на единицу: ${num(idea.workload.inputTokens)} input и ${num(idea.workload.outputTokens)} output токенов; LLM обрабатывает ${num(idea.workload.llmShare*100)}% потока, OCR — ${num(idea.workload.ocrShare*100)}% страниц. Токены суммируют вызовы внутри одной задачи; при изменении страниц вход документов масштабируется.</p><div class="mini-metrics"><div><strong>${num(r.itemsSec,2)}</strong><span>единиц/с в пике</span></div><div><strong>${num(r.inputTokens)}</strong><span>input токенов/мес.</span></div><div><strong>${num(r.outputTokens)}</strong><span>output токенов/мес.</span></div><div><strong>${num(r.ocrPages)}</strong><span>OCR-страниц/мес.</span></div></div><p class="small-copy">Возможное узкое место: ${esc(r.bottleneck)}. Обучение, переиндексация, сеть и KV-cache требуют отдельной проверки. Две карты 24 GB не равны одной 48 GB.</p>`)}
function staffingCounts(stage){
 return `<dl class="staffing-counts">
  <div><dt>Выделены на этап</dt><dd>${stage.dedicatedPeople}</dd></div>
  <div><dt>Подключаются частично</dt><dd>${stage.sharedPeople}</dd></div>
  <div><dt>Общая занятость</dt><dd>${num(stage.fte,2)} FTE</dd></div>
 </dl>`;
}

function staffingRoles(stage){
 const groups=[['dedicated','Выделены на этап'],['shared','Подключаются частично']];
 return groups.map(([kind,heading])=>{
  const rows=stage.rows.filter(row=>row.shared===(kind==='shared'));
  if(!rows.length)return '';
  return `<div class="staffing-role-group" data-staffing-group="${kind}">
   <h4>${heading}</h4>
   <ul class="staffing-role-list">${rows.map(row=>`<li data-staffing-role="${esc(row.id)}">
    <strong>${esc(row.name)}</strong>
    ${row.department?`<span class="staffing-department">${esc(row.department)}</span>`:''}
    <p>${esc(row.work)}</p>
    <dl class="staffing-role-metrics">
     <div><dt>Занятость</dt><dd>${num(row.fte*100,1)}%</dd></div>
     <div><dt>Полная ставка / мес.</dt><dd>${money(row.monthlyRate)}</dd></div>
     <div><dt>ФОТ роли / мес.</dt><dd>${money(row.monthlyGross)}</dd></div>
    </dl>
   </li>`).join('')}</ul>
  </div>`;
 }).join('');
}

function staffingStage(kind,stage){
 const pilot=kind==='pilot';
 return `<article class="staffing-stage" data-staffing-phase="${kind}">
  <header class="staffing-stage-head">
   <h3>${pilot?'Минимальный пилот':'Промышленная эксплуатация'}</h3>
   <p>${pilot?`Длительность ${num(stage.months,2)} мес.`:'Сопровождение после перехода в пром'}</p>
   <dl class="staffing-money">
    <div><dt>${pilot?'ФОТ за пилот':'ФОТ в месяц'}</dt><dd data-staffing-gross>${money(pilot?stage.gross:stage.monthlyGross)}</dd></div>
    <div><dt>${pilot?'Бюджет работодателя':'Бюджет работодателя / мес.'}</dt><dd>${money(pilot?stage.budget:stage.monthlyEmployer)}</dd></div>
   </dl>
  </header>
  <div class="staffing-stage-body">
   ${staffingCounts(stage)}
   <p class="staffing-assumption">${esc(stage.assumptions)}</p>
   ${staffingRoles(stage)}
  </div>
 </article>`;
}

export function staffingView(e){
 const {pilot,transition,operations}=e.staffing;
 return `<section class="content-card budget-team staffing-summary" data-staffing aria-labelledby="staffing-heading">
  <div class="staffing-section-head">
   <h2 id="staffing-heading">Команда по этапам</h2>
   <button class="text-button" type="button" data-scroll="budget-calculator">К расчёту бюджета</button>
  </div>
  <p class="section-description">Плановые ставки gross указаны за полную занятость до НДФЛ. ФОТ учитывает занятость всех участников, в том числе подключаемых частично. Бюджет работодателя учитывает выбранный коэффициент начислений.</p>
  <div class="staffing-stage-grid">
   ${staffingStage('pilot',pilot)}
   ${staffingStage('operations',operations)}
  </div>
  <details class="staffing-transition" data-staffing-phase="transition">
   <summary><strong>Переход в промышленную эксплуатацию</strong>
    <span class="staffing-transition-caption">${num(transition.months,2)} мес. · ФОТ <strong data-staffing-gross>${money(transition.gross)}</strong></span>
   </summary>
   <div class="staffing-stage-body">
    <p class="staffing-transition-cost">Разовый бюджет работодателя <strong>${money(transition.budget)}</strong></p>
    ${staffingCounts(transition)}
    <p class="staffing-assumption">${esc(transition.assumptions)}</p>
    ${staffingRoles(transition)}
   </div>
  </details>
 </section>`;
}

export function staffingStrip(e){
 const {pilot}=e.staffing;
 return {team:num(pilot.fte,2)+' FTE',gross:compactMoney(pilot.gross)};
}
function requirementsView(idea){return card('Стартовые требования',`<p class="section-description">Начало обсуждения. Пороги качества и ограничения подтвердите на своих данных.</p><div class="requirement-list">${idea.acceptance.map((x,i)=>`<article><span class="requirement-id">FR-${String(i+1).padStart(3,'0')}</span><p>${esc(x)}</p></article>`).join('')}</div>`)+card('Первый пилот',`<ol class="pilot-list">${idea.pilot.map((x,i)=>`<li><span>${i+1}</span><p>${esc(x)}</p></li>`).join('')}</ol>`)+card('Что обсудить до запуска',list(idea.risks),'tint-violet')+`<button class="button primary wide" data-brief>Сформировать проектный brief</button>`}
export function catalogView(idea,e,state,demo){
 const compared=state.compare.includes(idea.id);
 const inPortfolio=state.portfolio?.includes(idea.id)??false;
 const overviewFirst=idea.id===quickEconomicsProjectId;
 const staffing=staffingStrip(e);
 const toolbar=`<div class="project-toolbar${overviewFirst?' project-toolbar-quiet':''}">
     <div class="project-actions">${overviewFirst?'':'<button class="button primary" data-brief>Подготовить требования</button>'}
       <button class="button secondary" data-compare="${idea.id}" aria-pressed="${compared}">${compared?'В сравнении':'Сравнить'}</button>
       <button class="button secondary" id="project-portfolio-toggle" data-portfolio-toggle="${idea.id}" aria-pressed="${inPortfolio}">${inPortfolio?'В портфеле':'В портфель'}</button>
       ${inPortfolio?'<a class="text-button" href="/?view=portfolio" data-view="portfolio">Открыть портфель</a>':''}
     </div>
     <details class="export-menu">
       <summary>Сохранить материалы</summary>
       <div class="export-options">
         <button data-brief>Основа требований · Markdown</button>
         <button data-print="brief">Краткая записка · PDF</button>
         <button data-print="full">Полная версия · PDF</button>
         <button data-financial-xlsx>Расчёт бюджета · Excel</button>
         <button data-scenario-export>Скачать расчёт · JSON</button>
         <button data-share>Скопировать ссылку с расчётом</button>
         <p class="export-note">Файл и ссылка содержат введённые параметры расчёта.</p>
         <button class="import-scenario" data-scenario-import>Открыть сохранённый расчёт</button>
       </div>
     </details>
   </div>`;
 return `<div class="workspace-heading project-heading" data-project-id="${esc(idea.id)}">
   <a class="project-back" href="/scenarios/" data-page="scenarios">Все сценарии</a>
   <div class="project-lead">
     <h1>${esc(idea.title)}</h1>
     ${overviewFirst?'':projectThumbnail(idea,true)}
     <p class="idea-summary">${esc(idea.summary)}</p>
     ${overviewFirst?quickBudgetPreview(e,state.tab==='overview')+toolbar:''}
   </div>
   ${implementationView(idea.implementation,idea.sourceHealth,discoveryPublished[idea.id])}
   ${overviewFirst?'':toolbar}
 </div>
 <nav class="content-tabs" aria-label="Разделы сценария">${tabs.map(([id,label])=>`<button data-tab="${id}" ${state.tab===id?'aria-current="page"':''} class="${state.tab===id?'active':''}">${label}</button>`).join('')}</nav>
 <div class="tab-content" tabindex="-1">${projectTab(idea,e,state,demo)}</div>
 <p class="demo-estimate-heading">Плановая оценка при текущих настройках</p>
 <div class="estimate-strip">
   <div>${icon('database')}<span>ПОТОК<strong>${num(e.settings.monthly)} / мес.</strong></span></div>
   <div>${icon('cpu')}<span>СВОИ GPU, МИНИМУМ<strong>${e.resources.min.gpu||'Без GPU'}${e.resources.min.gpu?' шт.':''}</strong></span></div>
   <div>${icon('users')}<span>КОМАНДА ПИЛОТА<strong>${staffing.team}</strong></span></div>
   <div><span class="ruble-icon">₽</span><span>ФОТ ЗА ПИЛОТ<strong>${staffing.gross}</strong></span></div>
 </div>
 ${idea.implementation?.bank?`<nav class="project-bank-footer" aria-label="Кейсы банка">${bankCasesLink(idea.implementation.bank,`Все кейсы · ${idea.implementation.bank}`)}</nav>`:''}
 ${state.ideas?.length?`<div class="project-related"${state.tab==='overview'?'':' hidden'}>${relatedProjectsView(state.ideas,idea)}</div>`:''}`;
}

export function projectTab(idea,e,state,demo){
 switch(state.tab){
  case 'overview': return guideOverview(idea,demo,e,state);
  case 'economics': return idea.id===quickEconomicsProjectId?quickEconomicsTab(idea,e,staffingView(e)):staffingView(e)+economicsView(idea,e)+calculationSettings(idea,e);
  case 'data': return dataView(idea,demo);
  case 'quality': return discoveryQuality(projectDiscovery(idea,demo))+demoQuality(idea,demo)+`<details class="quality-controls content-card"><summary>Контроль, риски, контракты и ИБ</summary>${complianceBankView(idea)}${demoControls(idea,demo)}</details>`;
  case 'controls': return complianceBankView(idea)+demoControls(idea,demo);
  case 'resources': return `<div class="resource-entry content-card"><h2>Проверить своё оборудование</h2><p>Для подбора достаточно указать видеокарты и их количество.</p><div class="resource-entry-links"><a href="/hardware/?q=${encodeURIComponent(idea.title)}" data-page="hardware">Проверить этот проект на моих ресурсах</a>${idea.workload.llmShare>0?`<a href="/models/?project=${encodeURIComponent(idea.id)}" data-page="models">Посмотреть модели для этого проекта</a>`:''}</div></div>`+resourceReasoning(idea,demo,e)+(state.salary?card('Сравнение контуров при одинаковом потоке',environmentComparison(idea,state.salary,e.settings)):'')+architectureBankView(idea,e)+calculationSettings(idea,e)+resourceView(idea,e.resources);
  case 'team': return staffingView(e)+economicsView(idea,e)+calculationSettings(idea,e);
  default: return discoveryPlanView(idea,demo,e.staffing)+requirementsView(idea);
 }
}

export function plannerView(idea,e){const s=e.settings,r=e.resources,{pilot,operations}=e.staffing;
 const label=idea.workload.kind==='audio'?'Минут аудио в месяц':idea.workload.kind==='transactions'?'Транзакций / строк в месяц':idea.workload.kind==='documents'?'Документов в месяц':'Обращений / задач в месяц';
 const field=(id,label,value,min,max,step=1)=>`<label class="parameter-label" for="param-${id}">${label}<input type="number" id="param-${id}" data-param="${id}" value="${value}" min="${min}" max="${max}" step="${step}" inputmode="decimal"></label>`;
 return `<section class="planner-card"><div class="panel-kicker"><span>ВАШ МАСШТАБ</span>${pill('Плановая модель','green')}</div><h2>Оценка реализации</h2><p class="small-copy">Меняйте объём для расчёта мощностей; оклады и загрузка определяют ФОТ.</p><div class="parameters">${field('monthly',label,s.monthly,100,1000000000,100)}${idea.teamProfile==='knowledge'?field('corpusDocs','Документов в базе знаний',s.corpusDocs,0,100000000,1000):''}${idea.workload.kind==='documents'||idea.teamProfile==='knowledge'?field('pages','Страниц в одном документе',s.pages,1,1000):''}<div class="parameter-pair">${field('retention','Хранение, мес.',s.retention,1,120)}${field('peak','Пиковый множитель',s.peak,1,30,.5)}</div><div class="volume-presets"><button data-volume="1000">1 тыс.</button><button data-volume="10000">10 тыс.</button><button data-volume="100000">100 тыс.</button><button data-volume="1000000">1 млн</button></div></div><div class="planner-result"><div><span>ФОТ за пилот</span><strong>${compactMoney(pilot.gross)}</strong></div><div><span>ФОТ эксплуатации</span><strong>${compactMoney(operations.monthlyGross)}<small> / мес.</small></strong></div><div class="planner-resource-line"><span>${r.min.cpu} vCPU · ${r.min.ram} GB RAM</span><span>${r.min.gpu?r.min.gpu+' GPU':'CPU-контур'}</span></div></div><details class="performance-settings"><summary>Настроить производительность</summary>${field('prefill','Prefill, input токенов/с на GPU',s.prefill,50,100000,100)}${field('decode','Decode, output токенов/с на GPU',s.decode,5,10000,5)}${field('hours','Рабочих часов в день',s.hours,1,24)}${field('utilization','Полезная загрузка, доля',s.utilization,.1,.9,.05)}<p class="small-copy">Условный 7B INT4 с batching. Параметры заменяются замерами. Часы увеличивайте только при допустимом переносе задач в очередь.</p></details><details class="cost-settings"><summary>Настроить зарплаты и бюджет</summary>${field('salaryFactor','Множитель окладов',s.salaryFactor,.5,2.5,.05)}${field('employerFactor','Множитель бюджета работодателя',s.employerFactor,1,2.5,.05)}<p class="small-copy">Допущение для взносов, бонусов и прочих расходов. Не установленная налоговая ставка.</p><div class="cost-line"><span>Бюджет работодателя за пилот</span><strong>${compactMoney(pilot.budget)}</strong></div></details><button class="button primary wide" data-brief>Подготовить требования</button><button class="text-button wide" data-share>Скопировать ссылку на идею</button><p class="planner-footnote">ФОТ складывается из начисленных окладов за долю занятости. Инфраструктура и сопровождение учтены в полном расчёте бюджета.</p></section><section class="planner-card compact"><span class="eyebrow">ПЕРЕД ПИЛОТОМ</span><div class="readiness-list">${idea.readiness.map(x=>`<p>${icon('check',16)}<span>${esc(x)}</span></p>`).join('')}</div></section>`;
}
export function compareView(ideas,estimateFor){return '<div class="workspace-heading"><span class="eyebrow">ВЫБОР СТАРТОВОГО ПРОЕКТА</span><h1>Сравните варианты</h1><p class="idea-summary">До трёх сценариев: данные, сложность, риски и стоимость при сохранённых параметрах.</p></div>'+(!ideas.length?'<div class="empty-state large"><h2>Какие процессы сравним?</h2><p>Откройте проект и нажмите «Сравнить».</p><button class="button primary" data-view="home">Открыть каталог</button></div>':'<div class="compare-grid">'+ideas.map(i=>{const e=estimateFor(i),{pilot}=e.staffing;return '<article class="content-card compare-card"><span class="eyebrow">'+esc(i.guide?.task||i.category)+'</span><h2>'+esc(i.title)+'</h2><p>'+esc(i.summary)+'</p><dl>'+[
 ['Исходные данные',i.guide?.inputTitle||'Посмотреть в карточке'],['Результат',i.guide?.resultTitle||'Посмотреть в карточке'],['Длительность пилота',num(pilot.months,2)+' мес.'],['Главное препятствие',i.guide?.blocker||'Требуются данные и владелец'],['Области контроля',(i.guide?.topics||[]).join(', ')||'Применимость уточняется'],['Поток / мес.',num(e.settings.monthly)],['Выделены / частично на пилоте',pilot.dedicatedPeople+' / '+pilot.sharedPeople],['Занятость команды пилота',num(pilot.fte,2)+' FTE'],['TCO за 36 месяцев',e.economics?compactMoney(e.economics.tco36):'Откройте проект'],['OpEx в месяц эксплуатации',e.economics?compactMoney(e.economics.opex):'Откройте проект'],['Денежный эффект / год',e.economics?compactMoney(e.economics.annualBenefit):'Требуется расчёт']
 ].map(([k,v])=>'<div><dt>'+esc(k)+'</dt><dd>'+esc(v)+'</dd></div>').join('')+'</dl><button class="button primary" data-idea="'+i.id+'">Открыть проект</button><button class="text-button" data-compare="'+i.id+'">Убрать из сравнения</button></article>'}).join('')+'</div>')}

export function methodView(salary){const a=ASSUMPTIONS;return `<div class="reading-page"><div class="workspace-heading"><h1>Как устроены оценки</h1><p class="idea-summary">Используйте расчёты для обсуждения бюджета и ресурсов. Перед запуском подставьте свои объёмы и результаты замеров.</p></div>${card('Откуда взяты сведения','<p>BankML — независимый справочник. Ссылку и краткое содержание публикации можно найти в начале каждой банковской карточки. Публикация описывает применение решения на момент выхода материала.</p><p>BankML описывает нужные поля, подготовку пилота и плановый бюджет аналогичного проекта. Измеренные показатели приводятся с первоисточником и областью измерения. Для расчёта бюджета можно ввести свои объёмы и результаты замеров.</p>')}${card('От месячного потока к мощностям',`<div class="formula-box">H = ${a.days} × ${a.hours} × 3600 секунд<br>Пик = объём / H × пиковый множитель<br>LLM GPU = ceil((Tin / ${a.prefillTokensSec} + Tout / ${a.decodeTokensSec}) × K / H / u)<br>OCR workers = ceil(страницы × K / H / ${a.ocrPagesSec} / u)</div><p>K — пиковый множитель, Tin/Tout — месячные токены. ${a.prefillTokensSec} input и ${a.decodeTokensSec} output токенов/с на одну GPU — условные параметры, а не опубликованный бенчмарк карты. В карточках для первого расчёта используем модель 7B INT4 с пакетной обработкой, загрузку u=${a.utilization} и запас на повторы 15%. Подбор «Мои ресурсы» проверяет память отдельно и считает скорость языковой модели по вашим замерам. Скорости описывают эквивалентные отдельные фазы. После пилота используйте замер смеси запросов, чтобы не учитывать занятость дважды. При изменении страниц пропорционально меняются входные токены документов.</p><p>Если LLM не используется, LLM GPU равны нулю. Аудио считается в минутах с отдельным ASR, документы — в страницах с долей OCR. Для ASR выбран условный коэффициент ×${a.transcriptionRealtime} реального времени. Обучение и переобучение в online-контур не входят.</p><p>CPU: по 8 vCPU для базовых API и данных; каждые 8 ед./с в пике (80 для транзакций) добавляют API-узел, каждые 250 тысяч ед./мес. (5 млн транзакций) — узел данных. RAM: 16 GB для API, 32 GB для слоя данных, по 8 GB на OCR-worker (4 vCPU). Для каждой GPU добавлены отдельный узел с 8 vCPU и 32 GB RAM. Резервные экземпляры размещаются на отдельных узлах. Это плановая эвристика, требующая нагрузочного теста.</p>`)}${card('Пилот и промышленный контур','<p>Минимум — выделенный контур без гарантии отказоустойчивости. Рекомендация удваивает CPU/RAM и добавляет по резервной GPU активных LLM и ASR на другом узле. Это запас на один отказ, а не гарантия SLA.</p><p>От 24 GB VRAM — кандидат для пилота 7–14B INT4 при ограниченном контексте. Веса, KV-cache и параллельность проверяются отдельно. ASR-память зависит от модели. Для 70B, обучения и длинного контекста нужен другой sizing.</p><p>Хранилище: документы 0,35 MB/страницу, аудио 1 MB/минуту, транзакции 2 KB/запись, обращения 15 KB. Исходный корпус знаний считается отдельно от запросов. Коэффициент 1,6 — производные данные и индексы, минимум 100 GB. Рекомендация — три копии логического объёма. RPO/RTO, сеть, embeddings, reranker и восстановление уточняются отдельно.</p>')}${card('Оклады, ФОТ и люди',`<p>${esc(salary.basis)}</p><div class="formula-box">ФОТ = Σ(оклад gross × FTE)<br>Бюджет работодателя = ФОТ × выбранный множитель<br>TCO за 36 месяцев = бюджет пилота + бюджет перехода + CapEx + OpEx × месяцы эксплуатации</div><p>В составе команды отдельно показаны выделенные и частично подключаемые люди. Занятость одного человека ограничена 1 FTE. Для пилота и перехода ФОТ рассчитывается за этап. Команда и инфраструктура эксплуатации входят в ежемесячный OpEx. В расчёте TCO месяцы эксплуатации начинаются после пилота и перехода.</p><p>${esc(salary.disclaimer)}</p><p>Выделенный frontend не включён: предполагается существующий интерфейс или простой внутренний UI. Для нового приложения добавьте frontend. Линейные операторы, общебанковская поддержка 24×7, новые закупки и расширение DWH оцениваются отдельно.</p>`)}${card('Материалы для проверки допущений',`<ul class="source-list">${salary.sources.filter(x=>['antal-2025-26','habr-h1-2026'].includes(x.id)).map(x=>`<li><a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${esc(x.title)}</a><span>${esc(x.period)}</span></li>`).join('')}<li><a href="https://cbr.ru/content/document/file/185193/consultation_paper_20112025.pdf" target="_blank" rel="noopener noreferrer">Практики применения ИИ на финансовом рынке</a><span>Отраслевой обзор 2025 года; не рейтинг каталога</span></li><li><a href="https://qwen.readthedocs.io/en/v2.5/benchmark/speed_benchmark.html" target="_blank" rel="noopener noreferrer">Память моделей: условия измерений</a><span>Технический ориентир; не бенчмарк калькулятора</span></li><li><a href="https://docs.vllm.ai/en/stable/configuration/engine_args/" target="_blank" rel="noopener noreferrer">Контекст и KV-cache модельного сервиса</a><span>Проверка памяти и конкурентности</span></li><li><a href="https://www.paddleocr.ai/main/en/version3.x/pipeline_usage/OCR.html" target="_blank" rel="noopener noreferrer">OCR: состав и режимы распознавания</a><span>Выбор CPU/GPU и состав конвейера</span></li></ul>`)}<section class="content-card" id="use-materials"><h2>Использование материалов</h2><p>При подготовке требований ссылайтесь на BankML для спецификаций и расчётов, а при описании опыта банка — на статью из карточки. Для прямой цитаты укажите автора, если он указан, и ссылку на публикацию.</p><p>Вводные обрабатываются в браузере. Экспорт сохраняет файлы на ваше устройство. Ссылка на сохранённый расчёт содержит введённые параметры.</p></section></div>`}

const publicationDate=new Intl.DateTimeFormat('ru-RU',{dateStyle:'long',timeZone:'UTC'});
function implementationView(publication,health,metric){
 if(!publication)return '';
 const {bank,sourceTitle,sourceUrl,sourcePublisher,publishedAt,evidence,conference,status}=publication;
 const publisher=sourcePublisher||new URL(sourceUrl).hostname.replace(/^www\./,'');
 const date=publishedAt
  ? `<time datetime="${esc(publishedAt)}">${publicationDate.format(new Date(publishedAt+'T00:00:00Z'))}</time>`
  : conference?'':'Дата публикации не указана';
 const metadata=[conference&&`${esc(conference.name)} ${conference.year}`,esc(publisher),date].filter(Boolean).join(' · ');
 const programUrl=conference?.url!==sourceUrl?conference?.url:null;
 const videoUrl=additionalVideoUrl(publication);
 const relatedLinks=[
  [programUrl,'Программа / запись'],[videoUrl,'Запись доклада']
 ].filter(([url])=>url).map(([url,label])=>` · <a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${label}</a>`).join('');
 const heading=status==='pilot'?'Проведённый пилот':'Публичный пример';
 return `<section class="implementation-card" aria-labelledby="publication-heading">
   <h2 id="publication-heading">${heading} · ${esc(bank)}</h2>
   <a class="source-button" href="${esc(sourceUrl)}" target="_blank" rel="noopener noreferrer">${esc(sourceTitle)}</a>
   <p class="publication-meta">${metadata}${relatedLinks}</p>
   ${sourceHealthNotice(health)}
   <p><strong>Что сообщается в публикации.</strong> ${esc(metric?.publicationSummary||evidence)}</p>
   ${publishedMetricView(metric,sourceUrl)}
   <p class="evidence-boundary"><strong>Разбор BankML.</strong> Структуру данных, план внедрения и расчёты BankML подготовил для аналогичного проекта.</p>
 </section>`;
}

function calculationSettings(idea,e){return '<details class="calculation-settings"><summary>Изменить нагрузку, производительность и бюджет</summary><aside id="planner" class="inline-planner" aria-label="Параметры расчёта">'+plannerView(idea,e)+'</aside></details>'}
