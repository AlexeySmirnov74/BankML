import{estimate,compactMoney,num,money}from'./model.js';
import{safe,artifactView,processSequence,demoData,demoQuality}from'./demo.js';
import{economicResults,discoveryPlanView}from'./bank-views.js';
import{searchCatalog}from'./search.js';
import{projectThumbnail}from'./project-thumbnails.js';
import{bankCasesLink,bankQuantityForm,catalogStats,quantityForm}from'./pages.js';
import{launchPlanSummary}from'./launch-views.js';
import{staffingPrint}from'./staffing-export.js';
import{buildPilotPreparation}from'./pilot-preparation.js';
import{projectDiscovery}from'./discovery.js';
import{discoveryOverview,discoveryQuality}from'./discovery-view.js';
const section=(n,title,body,id)=>`<section class="content-card guide-section" ${id?`id="${id}"`:''}><div class="guide-section-heading"><span class="guide-number">${n}</span><h2>${title}</h2></div>${body}</section>`;
const taskIcons={
 'Найти знания':'<circle cx="10" cy="10" r="6"/><path d="m15 15 6 6M7 10h6M10 7v6"/>',
 'Разобрать документы':'<rect x="5" y="2" width="15" height="20" rx="3"/><path d="M9 7h7M9 11h7M9 15h4M2 7v12"/>',
 'Понять обращения':'<path d="M5 15v-3a7 7 0 0 1 14 0v3M5 12H2v6h3M19 12h3v6h-3M19 18c0 3-4 3-7 3"/>',
 'Поддержать решение':'<path d="m3 17 5-5 5 3 8-11M15 4h6v6M4 22h17"/>',
 'Провести операцию':'<rect x="2" y="2" width="7" height="7" rx="2"/><rect x="15" y="15" width="7" height="7" rx="2"/><path d="M9 5h8v10M5 9v9h10"/>',
 'Спланировать работу':'<rect x="3" y="5" width="18" height="17" rx="3"/><path d="M8 2v6M16 2v6M3 11h18M8 15h3M14 15h3M8 18h3"/>'};
export function taskIcon(task){return `<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${taskIcons[task]||taskIcons['Разобрать документы']}</svg>`;}
const options=(all,selected,label)=>`<option value="all">${label}</option>`+all.map(v=>`<option value="${safe(v)}" ${selected===v?'selected':''}>${safe(v)}</option>`).join('');
function heroImage(version){
 const assets=version?'/assets/releases/'+safe(version):'/assets';
 return `<img class="hero-illustration" src="${assets}/hero-illustration.svg" width="920" height="810" alt="Открытый справочник со зданием банка и символом нейросети" decoding="async" fetchpriority="high">`;
}
export function homeView(ideas,state={},index=[],version){
 const tasks=[...new Set(ideas.map(i=>i.guide?.task).filter(Boolean))],{banks,ideaCount,caseCount}=catalogStats(ideas);
 const rows=searchCatalog(ideas,state.search||'',state,index),limit=state.limit||24,chosen=rows.slice(0,limit),remaining=Math.min(24,rows.length-limit),facets=(field)=>[...new Set(ideas.flatMap(i=>i.guide?.[field]||[]))].sort((a,b)=>a.localeCompare(b,'ru'));
 return `<div class="home-page"><div class="home-provenance"><span>Банковские кейсы опираются на открытые публикации. BankML описывает структуры данных, план запуска и допущения для расчёта.</span><a href="/method/" data-page="method">Как устроены оценки</a></div><section class="home-hero"><div class="hero-copy"><span class="eyebrow">ПРАКТИЧЕСКИЙ СПРАВОЧНИК ДЛЯ БАНКОВ</span><h1>ИИ в банковских <em>процессах</em></h1><p>Посмотрите, какие данные нужны для проекта, сколько займёт разработка и какие ресурсы потребуются для запуска.</p><div class="hero-actions"><a class="button primary" href="/scenarios/" data-page="scenarios">Подобрать сценарий</a><a class="button secondary" href="/hardware/" data-page="hardware">Начать с моих ресурсов</a></div><div class="hero-facts" aria-label="Открыть списки справочника"><a href="/scenarios/" data-page="scenarios"><strong>${ideas.length}</strong><span>${quantityForm(ideas.length,'разобранный сценарий','разобранных сценария','разобранных сценариев')}</span><small>Смотреть список</small></a><a href="/scenarios/?type=production" data-page="scenarios"><strong>${caseCount}</strong><span>${quantityForm(caseCount,'кейс','кейса','кейсов')} из статей и докладов</span><small>Смотреть кейсы</small></a><a href="/banks/" data-page="banks"><strong>${banks.length}</strong><span>${bankQuantityForm(banks.length)}</span><small>Выбрать банк</small></a></div></div>${heroImage(version)}</section><section class="task-section"><div class="section-title"><h2>Что вы хотите изменить?</h2></div><div class="task-grid">${tasks.map((task,n)=>{const count=ideas.filter(i=>i.guide?.task===task).length;return `<button class="task-card task-${n} ${state.task===task?'selected':''}" data-task="${safe(task)}"><span class="task-icon">${taskIcon(task)}</span><strong>${safe(task)}</strong><span>${count} ${quantityForm(count,'сценарий','сценария','сценариев')}</span></button>`;}).join('')}</div></section><section class="catalog-section" id="scenario-catalog"><div class="section-title"><h2>Каталог проектов</h2><a href="/ideas/" data-page="ideas">Проектные идеи</a><span class="catalog-total" aria-live="polite">${rows.length} из ${ideas.length}</span></div><div class="catalog-search"><label for="home-search">Поиск по задачам, данным, этапам и рискам</label><input id="home-search" type="search" value="${safe(state.search||'')}" placeholder="Например: транскрибация, поручительство, ложная блокировка" autocomplete="off"></div><div class="home-filters"><label>Задача<select data-filter="task">${options(tasks,state.task,'Все задачи')}</select></label><label>Данные<select data-filter="data">${options(facets('dataKinds'),state.data,'Любые данные')}</select></label><label>Технология<select data-filter="technology">${options(facets('technologies'),state.technology,'Любой подход')}</select></label><label>Область контроля<select data-filter="topic">${options(facets('topics'),state.topic,'Все области')}</select></label><label>Тип сценария<select id="home-type" data-filter="type"><option value="all">Все сценарии</option><option value="idea" ${state.type==='idea'?'selected':''}>${ideaCount} ${quantityForm(ideaCount,'проектная идея','проектные идеи','проектных идей')}</option><option value="production" ${state.type==='production'?'selected':''}>${caseCount} ${quantityForm(caseCount,'опубликованный кейс','опубликованных кейса','опубликованных кейсов')}</option><option value="conference" ${state.type==='conference'?'selected':''}>Конференции и форумы</option><option value="video" ${state.type==='video'?'selected':''}>Видеодоклады</option></select></label><label>Банк<select data-filter="bank">${options(banks,state.bank,'Все банки')}</select></label></div><div class="catalog-toolbar"><p>Поиск учитывает поля данных, этапы и первичные публикации. ${state.search&&!index.length?'Загружаем полный индекс…':''}</p><button class="text-button" data-reset-filters>Сбросить фильтры</button></div><div class="case-grid">${chosen.map(({idea:i,match})=>`<article class="case-card"><div class="case-card-heading">${projectThumbnail(i)}<div><div class="case-card-top"><span class="case-family">${safe(i.guide?.task||i.category)}</span>${i.thumbnail?'':taskIcon(i.guide?.task)}</div><h3><a href="/projects/${i.id}/" data-project="${i.id}">${safe(i.title)}</a></h3></div></div><p>${safe(i.summary)}</p>${match?`<div class="search-match"><b>${safe(match.label)}</b><span>${safe(match.text)}</span><a href="/projects/${i.id}/?tab=${match.tab}" data-project="${i.id}" data-open-tab="${match.tab}">Открыть найденный раздел</a></div>`:''}<div class="case-tags">${(i.guide?.technologies||[]).slice(0,3).map(t=>`<span>${safe(t)}</span>`).join('')}</div><div class="case-card-bottom"><span>${i.implementation?.bank?bankCasesLink(i.implementation.bank):'Проектная идея'}</span><span>${i.guide?.pilotWeeks?.join('–')||'4–12'} нед. MVP</span></div></article>`).join('')||'<div class="empty-state"><h3>По этим условиям ничего не найдено</h3><p>Попробуйте убрать один фильтр или уточнить поисковый запрос.</p></div>'}</div>${remaining>0?`<button class="button secondary show-more" data-more>Показать ещё ${remaining} ${quantityForm(remaining,'сценарий','сценария','сценариев')}</button>`:''}</section><section class="next-step"><h2>С чего начать</h2><p>Пять шагов от выбора процесса до подготовки требований. Каждый шаг ведёт к примеру или расчёту.</p><a href="/start/" data-page="start">Открыть пошаговый маршрут</a></section></div>`;
}
export function resourceReasoning(i,d,e){const w=i.workload,r=e.resources,s=e.settings;
 return `<div class="resource-drivers"><article><span>01 · ИСХОДНЫЙ ПОТОК</span><strong>${num(s.monthly)} ${safe(w.unit)}/мес.</strong><p>${w.kind==='audio'?'Аудио измеряется в минутах. Время разговоров не равно числу обращений.':w.kind==='documents'?`${num(s.pages)} стр. на документ. OCR нужен для ${num(w.ocrShare*100)}% страниц.`:'Пропускная способность и пик важнее числа сотрудников.'}</p></article><article><span>02 · ВЫЧИСЛЕНИЯ</span><strong>${w.kind==='audio'?'Распознавание речи':w.llmShare>0?num(w.llmShare*100)+'% потока через LLM':'CPU: правила и ML'}</strong><p>${w.llmShare>0?`${num(r.inputTokens)} входных и ${num(r.outputTokens)} выходных токенов в месяц. Сумма вызовов внутри одной задачи.`:w.kind==='audio'?'ASR считается отдельно от последующей классификации. Обучение — отдельная оценка.':'GPU не добавляется только потому, что проект относится к ИИ.'}</p></article><article><span>03 · КОНТУР</span><strong>${num(r.min.cpu)} vCPU · ${num(r.min.ram)} GB</strong><p>${r.min.gpu?`${r.min.gpu} GPU: LLM ${r.min.llmGpu}, ASR ${r.min.asrGpu}.`:'Собственные GPU не требуются.'} Хранилище: ${num(r.logicalGb)} GB логически.</p></article></div><p class="artifact-note">Указана оценка общей нагрузки выбранного проекта. Этапы могут использовать общий модельный сервис: GPU по этапам не суммируются повторно. Скорости и память необходимо измерить.</p>`;
}
export function environmentComparison(i,salary,settings){return `<div class="table-scroll"><table class="environment-comparison"><thead><tr><th>Вариант</th><th>CPU / RAM</th><th>Свои GPU</th><th>Закупка</th><th>OpEx / мес.</th><th>TCO36</th></tr></thead><tbody>${[['cpu','CPU'],['onprem','Свой контур'],['cloud','Корпоративное облако']].map(([environment,title])=>{const r=estimate(i,salary,{...settings,environment});return `<tr><th>${title}</th><td>${num(r.resources.recommended.cpu)} / ${num(r.resources.recommended.ram)} GB</td><td>${r.resources.recommended.gpu} шт.</td><td>${compactMoney(r.economics.infraCapex)}</td><td>${compactMoney(r.economics.opex)}</td><td>${compactMoney(r.economics.tco36)}</td></tr>`;}).join('')}</tbody></table></div><p class="artifact-note">Одинаковый поток, разные контуры. Закупка и расходы рассчитаны по конфигурации с резервом. Для CPU сроки и нагрузку подтверждают замером. Облако включает договорную услугу; её SLA, обработку данных и тариф проверяют отдельно. Расходы приведены по допущениям калькулятора BankML.</p>`;}
function preparationView(idea,demo){
 const {summary,sections}=buildPilotPreparation(idea,demo);
 return `<p class="pilot-preparation-intro">${safe(summary)}</p>
 <div class="pilot-preparation-grid">
  ${sections.map(({title,items,fieldGroups=[]})=>`<section class="pilot-preparation-card">
   <h3>${safe(title)}</h3>
   <dl>${items.map(({label,text})=>`<div><dt>${safe(label)}</dt><dd>${safe(text)}</dd></div>`).join('')}</dl>
   ${fieldGroups.map(({title,fields})=>`<div class="pilot-preparation-fields">
    <h4>${safe(title)}</h4><ul role="list">${fields.map(({key,label,type})=>`<li title="${safe(label)}"><code>${safe(key)}</code> <span>${safe(type)}</span></li>`).join('')}</ul>
   </div>`).join('')}
  </section>`).join('')}
 </div>`;
}
export function guideOverview(i,d,e,state={}){
 const g=i.guide||{},s=e.settings,input=d.artifacts.find(a=>a.id===d.technical.inputContract)||d.artifacts[0],output=d.artifacts.find(a=>a.id===d.result),weeks=g.pilotWeeks||[4,12];
 const budgetAction='<button class="button primary" type="button" data-tab="economics" data-tab-target="budget-calculator">Проверить на своих вводных</button>';
 const scenarioCosts=e.economics.scenarios.map(scenario=>scenario.tco36);
 const scales=state.salary?[Math.max(1,Math.round(s.monthly/10)),s.monthly,Math.min(1e9,s.monthly*5)].map((monthly,n)=>{const r=estimate(i,state.salary,{...s,monthly});return `<article><span class="eyebrow">${['ПРОВЕРКА НА МАЛОМ ПОТОКЕ','ВАШ СЦЕНАРИЙ','РОСТ НАГРУЗКИ'][n]}</span><strong>${num(monthly)} / мес.</strong><p>${num(r.resources.min.cpu)} vCPU · ${num(r.resources.min.ram)} GB RAM<br>${r.resources.min.gpu} GPU · ${num(r.resources.logicalGb)} GB данных</p><small>Пик ×${s.peak}, загрузка ${num(s.utilization*100)}%</small></article>`;}).join(''):'';
 const discovery=projectDiscovery(i,d);
 return `${section('01','Что меняем в процессе',discoveryOverview(i,d,discovery,e),'project-change')}
 ${section('02','Нужен ли здесь ИИ',`<p>${safe(i.discovery_nogo.why_ai_needed)}</p>${g.aiRole?`<div class="ai-role"><h3>${safe(g.aiRole.component)}</h3><p>${safe(g.aiRole.action)}</p><dl><div><dt>Получает</dt><dd>${safe(g.aiRole.input)}</dd></div><div><dt>Выдаёт</dt><dd>${safe(g.aiRole.output)}</dd></div><div><dt>Правила и базовый метод</dt><dd>${safe(g.aiRole.deterministic)}</dd></div></dl><p>${safe(g.aiRole.human)}</p><p class="artifact-note">${safe(g.aiRole.boundary)}</p></div>`:''}<div class="baseline-box"><b>С чем сравнить в первую очередь</b><p>${safe(discovery.baseline)}</p></div><p><b>Главное препятствие:</b> ${safe(g.blocker)}</p><button class="text-button" data-tab="requirements">Критерии остановки и план проверки</button>`)}
 ${section('03','Как устроен процесс',processSequence(d)+`<h3 class="process-example-heading" id="project-data-example" tabindex="-1">${d.examples?'Пример заполнения':'Структура входных и выходных данных'}</h3><div class="example-pair"><div><span class="eyebrow">Вход</span>${artifactView(d,input)}</div><div><span class="eyebrow">Результат</span>${artifactView(d,output)}</div></div><button class="button secondary" data-tab="data">Разобрать все ${d.stages.length} этапов и данные</button>`)}
 ${section('04','Что подготовить до старта',preparationView(i,d),'pilot-preparation')}
 ${section('05','На что расходуются мощности',resourceReasoning(i,d,e)+(scales?`<div class="scale-cards">${scales}</div>`:'')+`<button class="text-button" data-tab="resources">Формулы нагрузки и варианты инфраструктуры</button>`)}
 ${section('06','Сколько стоит этот сценарий',`<p>Поток в сценарии: ${num(s.monthly)} ${safe(i.workload.unit)}/мес. Пилот занимает ${num(s.buildMonths,2)} мес. по плановому расчёту. Переход к эксплуатации — через ${num(e.economics.productionStartMonths,2)} мес. от начала проекта.</p><div class="overview-costs"><div><span>Пилот</span><strong>${compactMoney(e.economics.buildCost)}</strong></div><div><span>Доведение и закупка</span><strong>${compactMoney(e.economics.transitionCost+e.economics.infraCapex)}</strong></div><div><span>Эксплуатация / мес.</span><strong>${compactMoney(e.economics.opex)}</strong></div></div><p class="discovery-note">Диапазон TCO за 36 месяцев по сценарным допущениям — ${compactMoney(Math.min(...scenarioCosts))}–${compactMoney(Math.max(...scenarioCosts))}.</p>${budgetAction}${state.salary?`<details class="environment-details"><summary>Сравнить CPU, собственный контур и облако</summary>${environmentComparison(i,state.salary,s)}</details>`:''}`)}
 ${section('07','Как начать и где остановиться',`<div class="pilot-range"><strong>${weeks.join('–')} недель</strong><p>Ориентир для ограниченного MVP. ${safe(g.rangeBasis)}</p></div>${launchPlanSummary(i,d,e.staffing)}<div class="stop-callout"><b>Повод остановиться</b><p>${safe(g.blocker)} ${safe(i.discovery_nogo.stop_factors.find(x=>x.code==='OWNER_SECURITY')?.condition||i.discovery_nogo.stop_factors.at(-1).condition)}</p></div><button class="text-button" data-tab="requirements">Открыть подробный план запуска</button>`)}
 ${section('08','Какие ошибки критичны',`<div class="guide-risk-grid">${d.technical.risks.slice(0,2).map(r=>`<article><h3>${safe(r.risk)}</h3><p>${safe(r.response)}</p><small>Ответственный · ${safe(r.owner)}</small></article>`).join('')}</div><div class="demo-navigation"><button class="button secondary" data-tab="quality">Метрики и план проверки</button><button class="button secondary" data-tab="controls">Риски и контроль</button></div>`)}
 <div class="guide-export"><div><h2>Сохраните основу проекта</h2><p>Ваши параметры, структура данных и вопросы для команды.</p></div><div><button class="button primary" data-brief>Собрать черновик требований</button><button class="button secondary" data-print="brief">Краткая записка / PDF</button></div></div>`;
}
export function changesView(ideas){const {ideaCount,caseCount}=catalogStats(ideas);return `<div class="reading-page"><h1>Что изменилось</h1>
 <article class="content-card">
  <time datetime="2026-12-08">8 декабря 2026</time>
  <h2>Плановая оценка и сравнение результатов</h2>
  <ul class="detail-list">
   <li>Оценка бюджета видна в шапке каждой карточки на всех вкладках. Суммы обновляются при пересчёте, а «К расчёту» открывает калькулятор.</li>
   <li>В банковских кейсах публикация показана рядом с плановой оценкой. Числа из источников сопровождаются единицами, периодом и ссылкой.</li>
   <li>В обзоре показаны сравнение показателей и способ замера. Сравнение включено в Markdown, который можно получить через «Сохранить материалы» или в конце обзора.</li>
   <li>В каждой таблице примера есть пять связанных записей. Из обзора можно перейти к входным данным и результату.</li>
   <li>В денежном потоке эффект нарастает линейно в первые три месяца эксплуатации.</li>
  </ul>
 </article><article class="content-card"><time datetime="2026-12-07">7 декабря 2026</time><h2>Подбор по оборудованию и ссылки на опыт банков</h2><ul class="detail-list"><li>В подборе появился явный расчёт по выбранной конфигурации и объяснение результата по каждому проекту.</li><li>Публикации вынесены в начало карточек банковских кейсов.</li><li>Внизу страниц появились ссылки на основные разделы. Банки представлены текстовым указателем.</li></ul></article><article class="content-card"><time datetime="2026-12-06">6 декабря 2026</time><h2>От каталога к практическому руководству</h2><ul class="detail-list"><li>Главная с подбором по задаче, данным и технологиям; поиск по данным и технологиям.</li><li>Последовательный разбор проекта: от исходных данных до бюджета и критериев остановки.</li><li>Сроки MVP по типам задач, цена ошибок, три сценария и NPV.</li><li>Сохранение и передача параметров, печать краткой и полной версии.</li><li>Автоматическая проверка материалов и публикация статической сборки.</li></ul></article><article class="content-card"><h2>Как читать числа и источники</h2><p>${caseCount} ${quantityForm(caseCount,'карточка ссылается','карточки ссылаются','карточек ссылаются')} на первичные публикации о применении в банках. ${ideaCount} ${quantityForm(ideaCount,'карточка содержит','карточки содержат','карточек содержат')} проектные идеи. Для каждого сценария подготовлены структура данных, план проверки и плановая модель бюджета.</p><p>HTTP-проверка ссылки показывает доступность страницы, а не подтверждает факты. Дату публикации и границы доказательства смотрите в самом кейсе. Если ссылка перестала открываться или вы нашли ошибку, напишите нам.</p><a href="mailto:mail@bankml.ru">Сообщить о неточности</a></article></div>`;}
export const parameterNames={messagesPerInquiry:'Сообщений на обращение',quickCashBasis:'Основание изменения ФОТ',monthly:'Поток в месяц',pages:'Страниц на документ',corpusDocs:'Документов в корпусе',hours:'Рабочих часов в день',prefill:'GPU: входных токенов в секунду',decode:'GPU: выходных токенов в секунду',utilization:'Полезная загрузка, доля',retention:'Хранение, месяцев',peak:'Множитель пика',salaryFactor:'Множитель gross-окладов',employerFactor:'Множитель бюджета работодателя',environment:'Контур',employees:'Сотрудников процесса',effectMode:'Способ учёта эффекта',realizationRate:'Доля времени с денежной экономией',adoption:'Доля внедрения',eligibleShare:'Доля ручного этапа',beforeMinutes:'AS-IS, минут на единицу',afterMinutes:'TO-BE с проверкой, минут',processSalaryGross:'Оклад процесса gross (0 — модель)',impactEnabled:'Прямой эффект включён',baselineLoss:'База прямого эффекта, ₽/мес.',lossReduction:'Доля снижения потерь',impactAttribution:'Доля атрибуции',cpuServerPrice:'Цена CPU-сервера, ₽',gpuPrice:'Цена GPU, ₽',cloudBase:'Облако: фиксировано, ₽/мес.',cloudUnit:'Облако: ₽/ед.',cpuPrefill:'CPU: входных токенов в секунду',cpuDecode:'CPU: выходных токенов в секунду',cpuAsrRealtime:'CPU ASR: коэффициент реального времени',buildMonths:'Срок пилота, месяцев',discountRate:'Годовой дисконт, доля',errorEnabled:'Цена ошибки включена',independentImpact:'Источники эффекта независимы',baselineFP:'Сейчас: FP на 1 000',baselineFN:'Сейчас: FN на 1 000',modelFP:'С моделью: FP на 1 000',modelFN:'С моделью: FN на 1 000',costFP:'Цена одного FP, ₽',costFN:'Цена одного FN, ₽',caughtFP:'Доля FP, предотвращённых проверкой',caughtFN:'Доля FN, предотвращённых проверкой'};
const parameterValue=(key,v)=>typeof v==='boolean'?(v?'Да':'Нет'):typeof v==='number'?num(v,4):({cpu:'CPU',onprem:'Собственный контур',cloud:'Корпоративное облако',capacity:'Пропускная способность',cash:'Денежный эффект'}[v]||v);
const printTools='<div class="print-tools"><button class="button secondary" data-return-project>Вернуться к проекту</button><button class="button primary" data-browser-print>Печать / Сохранить PDF</button></div>';

function printBrief(idea, demo, result) {
 const {economics,settings,staffing:{pilot},resources:{recommended}}=result;
 const {guide,implementation,discovery_nogo}=idea;
 const source=implementation&&new URL(implementation.sourceUrl);
 const event=implementation?.conference;
 const publicationDate=implementation?.publishedAt;
 const sourceDetails=[
  implementation?.status==='pilot'?'Проведённый пилот':'Опыт банка',
  event&&`${event.name}, ${event.year}`,
  source?.hostname,
  publicationDate&&new Intl.DateTimeFormat('ru-RU',{dateStyle:'long',timeZone:'UTC'}).format(new Date(publicationDate+'T00:00:00Z'))
 ].filter(Boolean).join(' · ');
 const input=idea.inputs[0];
 const owner=idea.departments[0]?.name||'Владелец процесса';
 const stop=discovery_nogo.stop_factors.find(factor=>factor.code==='INPUT')?.condition||guide?.blocker;
 const projectUrl=`https://bankml.ru/projects/${idea.id}/`;
 const budgetItems=[
  ['Бюджет пилота',compactMoney(economics.buildCost)],
  ['OpEx в месяц',compactMoney(economics.opex)],
  ['TCO за 36 месяцев',compactMoney(economics.tco36)]
 ];

 return `<article class="print-document print-brief">
  ${printTools}
  <header><span class="eyebrow">BankML · КРАТКАЯ ЗАПИСКА</span><h1>${safe(idea.title)}</h1><p>${safe(idea.summary)}</p></header>
  <section class="brief-decision">
   <h2>Решение для согласования</h2>
   <p>Согласовать ограниченный пилот${implementation?' проекта-аналога':''} на ${num(pilot.months,2)} мес. после подготовки данных и назначения ответственного.</p>
   <p><strong>Результат пилота.</strong> ${safe(demo.outcome)}</p>
  </section>
  <section>
   <h2>Бюджет и ресурсы</h2>
   <dl class="brief-metrics">${budgetItems.map(([label,value])=>`<div><dt>${label}</dt><dd>${value}</dd></div>`).join('')}</dl>
   <p><strong>Команда пилота.</strong> ${num(pilot.fte,2)} FTE. Начисленный ФОТ ${compactMoney(pilot.gross)} за пилот.</p>
   <p><strong>Сохранённые параметры расчёта.</strong> ${num(settings.monthly)} ${safe(idea.workload.unit)} в месяц, ${safe(parameterValue('environment',settings.environment))}. Для эксплуатации с резервом предусмотрено ${num(recommended.cpu)} vCPU, ${num(recommended.ram)} GB RAM и ${num(recommended.gpu)} GPU.</p>
  </section>
  <section class="brief-conditions">
   <h2>Запуск и проверка</h2>
   <dl>
    ${input?`<div><dt>Что подготовить</dt><dd>${safe(input.detail||input.name)}</dd></div>`:''}
    <div><dt>Кто принимает результат</dt><dd>${safe(owner)}. Согласовать доступы и ручной маршрут до старта.</dd></div>
    <div><dt>Первый шаг</dt><dd>${safe(guide?.firstStep||'Согласовать выборку и порядок проверки с владельцем процесса.')}</dd></div>
    <div><dt>Критерий приёмки</dt><dd>${safe(idea.acceptance[0])}</dd></div>
    ${stop?`<div><dt>Условие остановки</dt><dd>${safe(stop)}</dd></div>`:''}
   </dl>
  </section>
  <footer>
   ${source?`<p><strong>${safe(sourceDetails)}.</strong> <a href="${safe(source.href)}">${safe(implementation.sourceTitle)}</a></p>`:''}
   <p>Суммы основаны на плановых допущениях BankML. <a href="${safe(projectUrl)}">${safe(projectUrl)}</a></p>
  </footer>
 </article>`;
}

export function printView(i,d,e,state,full=false) {
 if(!full)return printBrief(i,d,e);
 const budget=e.economics,resources=e.resources.recommended;
 return `<div class="print-document">
  ${printTools}
  <header><span class="eyebrow">BankML · МАТЕРИАЛ ДЛЯ ОБСУЖДЕНИЯ</span><h1>${safe(i.title)}</h1><p>${safe(i.summary)}</p></header>
  <p>Структура данных, план запуска и бюджет для обсуждения проекта.</p>
  <div class="print-summary">
   <h2>Решение для обсуждения</h2>
   <p>${safe(i.problem)}</p>
   <p><b>Результат</b> — ${safe(d.outcome)}</p>
   <p><b>Первый шаг</b> — ${safe(i.guide?.firstStep)}</p>
   <p><b>Ориентир пилота</b> — ${i.guide?.pilotWeeks?.join('–')||'4–12'} недель при готовых доступах.</p>
   <p><b>Что может остановить проект</b> — ${safe(i.guide?.blocker)}</p>
   <dl>
    <div><dt>Поток / мес.</dt><dd>${num(e.settings.monthly)} ${safe(i.workload.unit)}</dd></div>
    <div><dt>Бюджет пилота</dt><dd>${compactMoney(budget.buildCost)}</dd></div>
    <div><dt>Доведение до запуска</dt><dd>${compactMoney(budget.transitionCost)}</dd></div>
    <div><dt>Закупка</dt><dd>${compactMoney(budget.infraCapex)}</dd></div>
    <div><dt>OpEx / TCO36</dt><dd>${compactMoney(budget.opex)} / ${compactMoney(budget.tco36)}</dd></div>
    <div><dt>Ресурсы эксплуатации</dt><dd>${num(resources.cpu)} vCPU, ${num(resources.ram)} GB RAM, ${resources.gpu} GPU</dd></div>
   </dl>
   <p><b>Проверка перед приёмкой</b> — ${safe(i.acceptance[0])}</p>
  </div>
  ${staffingPrint(e.staffing,true)}
  ${guideOverview(i,d,e,state)+demoData(d)+discoveryQuality(projectDiscovery(i,d))+demoQuality(i,d)+
   `<section><h2>Полная экономика</h2>${economicResults(i,e)}</section>`+discoveryPlanView(i,d,e.staffing,true)}
  <section class="print-parameters">
   <h2>Сохранённые параметры расчёта</h2><p>Все числовые допущения текущего сценария. Коэффициент работодателя указан отдельно от начисленного ФОТ.</p>
   <dl class="print-settings">${Object.entries(e.settings).map(([k,v])=>`<div><dt>${safe(parameterNames[k]||k)}</dt><dd>${safe(parameterValue(k,v))}</dd></div>`).join('')}</dl>
  </section>
  <footer>
   <h2>Источники и границы</h2>
   ${i.implementation?`<p>${i.implementation.status==='pilot'?'Проведённый пилот · ':''}${safe(i.implementation.bank)}. ${safe(i.implementation.evidence)}</p>
   ${i.implementation.conference?`<p>${safe(i.implementation.conference.name)} ${i.implementation.conference.year}</p>`:''}
   <p>${safe(i.implementation.sourceUrl)}</p>
   ${i.implementation.conference?.url&&i.implementation.conference.url!==i.implementation.sourceUrl?`<p>${safe(i.implementation.conference.url)}</p>`:''}`:'<p>Проектная идея.</p>'}
   <p>${safe(i.attribution.disclaimer)}</p><p>https://bankml.ru/projects/${i.id}/</p>
  </footer>
 </div>`;
}
