import{normalizePalette,applyPalette}from'./appearance.js';
import{glossaryView,annotateTerms,openTerm,closeTerm,positionTerm,terms}from'./glossary.js';import{hardwareView,initialHardware,normalizeHardware,hardwareFit,activeCatalogModel,workloadContext}from'./hardware.js';import{directoryView,banksView,bankView,ideasView,startView,pageTitles,siteFooter,catalogStats,quantityForm}from'./pages.js';
import{bankFromSlug}from'./bank-directory.js';
import{estimate,normalizeSettings,createBrief}from'./model.js';
import{esc,icon,catalogView,projectTab,methodView,tabs}from'./views.js';
import{projectWorkflow}from'./workflow-graph.js';
import{workflowSvg}from'./workflow-svg.js';
import{compareLimit,compareUrl,compareView,readCompareIds}from'./compare.js';
import{demoBrief,csvFor,sampleCsvFor,pilotDataPackage}from'./demo.js';import{bankBrief}from'./bank-views.js';
import{updateEconomy}from'./economic-controller.js';import{createDemoLoader,dataUrl}from'./loader.js';
import{estimateQuickEconomics,quickEconomicsProjectId}from'./quick-economics-model.js';
import{quickEconomicsErrors,quickEconomicsChanges}from'./quick-economics-feedback.js';
import{pilotBudgetFeedback,pilotBudgetSettings}from'./pilot-budget-form.js';
import{homeView,changesView,printView}from'./handbook.js';import{searchCatalog}from'./search.js';
import{directoryFilters,directoryPageInPath,directoryPageNumber,directoryPath}from'./catalog-pagination.js';
import{scenarioFor,validateScenario,encodeScenario,decodeScenario,parseScenario,migrateLegacyProjectSettings}from'./scenario.js';
import{llmView}from'./llm-view.js';
import{catalogBenchmarkProfile,llmFit,normalizeLlmOptions}from'./llm-fit.js';
import{buildPilotPreparation}from'./pilot-preparation.js';
import{bankPageMetadata,projectPageMetadata,publicPageMetadata,socialMetadata,structuredPageData}from'./page-metadata.js';
import{trackMetrikaPage}from'./metrika.js';
import{buildFinancialModelXlsx,financialModelFilename}from'./financial-export.js';
import{XLSX_MIME}from'./xlsx.js';
import{buildPortfolioXlsx,portfolioRows,portfolioView,PORTFOLIO_LIMIT,PORTFOLIO_NOTE_LIMIT}from'./portfolio.js';
import{wizardView}from'./wizard.js';
const $=s=>document.querySelector(s),root=new URL('/',location.href);
const version=$('meta[name=bankml-version]')?.content;
const loader=createDemoLoader(root,fetch,version);
let saved={};try{saved=JSON.parse(localStorage.getItem('bankml-v1')||localStorage.getItem('specai-v1')||'{}')}catch{}
if(!saved||typeof saved!=='object'||Array.isArray(saved))saved={};
const savedSettings=saved.settings&&typeof saved.settings==='object'?saved.settings:{};
if(Object.hasOwn(savedSettings,quickEconomicsProjectId)){
 savedSettings[quickEconomicsProjectId]=migrateLegacyProjectSettings(quickEconomicsProjectId,savedSettings[quickEconomicsProjectId]);
}
const state={ideas:[],salary:null,id:null,tab:'overview',view:'home',settings:savedSettings,compare:Array.isArray(saved.compare)?saved.compare.slice(0,3):[],theme:saved.theme==='dark'?'dark':'light',open:new Set(),search:'',type:'all',bank:'all',task:'all',data:'all',technology:'all',topic:'all',limit:24,demoError:'',selection:0,scenarioError:'',printFull:false,glossaryQuery:'',glossaryCategory:'all',hardware:initialHardware(saved.hardware),hardwareResult:null,hardwareQuery:'',hardwareFilter:'all',hardwareLimit:24,reveal:false,palette:normalizePalette(saved.palette)};
state.portfolio=Array.isArray(saved.portfolio)?[...new Set(saved.portfolio)].filter(id=>typeof id==='string'&&/^[a-z0-9-]+$/.test(id)).slice(0,PORTFOLIO_LIMIT):[];
state.portfolioNotes=Object.fromEntries(state.portfolio
 .filter(id=>typeof saved.portfolioNotes?.[id]==='string')
 .map(id=>[id,saved.portfolioNotes[id].slice(0,PORTFOLIO_NOTE_LIMIT)]));
state.selectedBank=null;
state.wizard=null;
const listedProjectLoads=new Map();
const llm={catalog:null,loading:false,error:'',options:saved.llmOptions||{},filters:{},project:null,selected:'',linked:''};
const llmFilterValues={focus:['all','general','reasoning','code','ru','vision'],status:['all','fits','offload','insufficient','unknown','unsupported']};
let hardwareChosen=Boolean(saved.hardware),transferredBenchmark=activeCatalogModel(saved.transferredBenchmark,state.hardware);
let hardwareProject=null,hardwareResultModel=null;
if(!transferredBenchmark&&(saved.transferredBenchmark||state.hardware.model==='catalog')){
 state.hardware=normalizeHardware({...state.hardware,model:'',prefill:0,decode:0});
}
const categories=['Клиенты','Операции','Риски','Корпоративный банк','Внутренние сервисы'];
let searchIndex=[],indexPromise,searchTimer;
const canonicalTab=t=>t==='team'?'economics':t==='controls'?'quality':tabs.some(([id])=>id===t)?t:'overview';
const publicPages=Object.keys(pageTitles);
const filterKeys=[...directoryFilters,'directoryPage','limit'];
function rememberLocation(){history.replaceState({...history.state,filters:Object.fromEntries(filterKeys.map(k=>[k,state[k]])),workspaceScroll:$('#workspace').scrollTop,windowY:window.scrollY},'');}
function directoryURL(){
 const url=new URL(directoryPath(state,state.directoryPage),root);
 history.replaceState(null,'',url);
 const directoryPage=directoryPageInPath(url.pathname);
 const metadata=publicPageMetadata('scenarios',version,directoryPage);
 if($('link[rel=canonical]')?.href!==metadata.url)setMetadata(metadata,{page:'scenarios',ideas:state.ideas,directoryPage});
}
function modelFilter(key,value){return llmFilterValues[key].includes(value)?value:'all'}
function modelSpeed(value){return Math.max(0,Math.min(100000,Math.floor(Number(value)||0)))}
function modelSlug(value){return /^[a-z0-9][a-z0-9-]{0,99}$/.test(value||'')?value:''}
function projectFromQuery(params){
 const id=params.get('project');
 return state.ideas.find(idea=>idea.id===id)||null;
}
function projectHardwareSettings(project){
 return project?normalizeSettings(state.settings[project.id]||{},project):undefined;
}
function modelProjectScope(project){
 if(!project)return null;
 const {monthly,pages}=projectHardwareSettings(project);
 return {...project,monthly,contextTokens:workloadContext(project.workload,pages)};
}
function modelsURL(){
 const url=new URL(location.href);
 for(const [name,value] of Object.entries({q:llm.filters.query,focus:llm.filters.focus,status:llm.filters.status,minSpeed:llm.filters.minSpeed,model:llm.selected})){
  if(value&&value!=='all')url.searchParams.set(name,value);else url.searchParams.delete(name);
 }
 history.replaceState(history.state,'',url);
}
async function ensureModelCatalog(){
 if(llm.catalog||llm.loading)return;
 llm.loading=true;llm.error='';
 try{
  const response=await fetch(dataUrl('llm-catalog.json',root,version),{signal:AbortSignal.timeout(15000)});
  if(!response.ok)throw Error('Справочник моделей недоступен');
  const catalog=await response.json();
  if(!Array.isArray(catalog.models)||!catalog.models.length||!Array.isArray(catalog.benchmarks))throw Error('Справочник моделей недоступен');
  llm.catalog=catalog;
 }catch{
  llm.error='Не удалось загрузить список моделей.';
 }finally{
  llm.loading=false;
  if(state.view==='models'||state.view==='hardware'&&llm.linked)render();
 }
}
function setMetadata(metadata, content) {
 document.title=metadata.title;
 $('link[rel="canonical"]')?.setAttribute('href',metadata.url);
 $('meta[name="description"]')?.setAttribute('content',metadata.description);
 const {graph,twitter}=socialMetadata(metadata);
 for(const [attribute,tags] of [['property',graph],['name',twitter]]) {
  for(const [key,value] of Object.entries(tags)) $(`meta[${attribute}="${key}"]`)?.setAttribute('content',value);
 }
 const schema=$('script[type="application/ld+json"]');
 if(schema)schema.textContent=structuredPageData(metadata,content);
 trackMetrikaPage();
}
function showPage(page,url=new URL(page==='home'?'':page+'/',root),push=true){
 const destination=new URL(url,root),params=destination.searchParams;
 if(push&&page==='start'&&state.view==='catalog'&&!params.has('project'))params.set('project',state.id);
 if(push){rememberLocation();history.pushState(null,'',destination);}
 if(page==='start')state.startProject=state.ideas.find(idea=>idea.id===params.get('project'));
 const slug=page==='banks'?/^\/banks\/([a-z0-9-]+)\/?$/.exec(destination.pathname)?.[1]:null;
 state.selectedBank=slug?bankFromSlug(slug):null;
 ++state.selection;
 state.view=state.selectedBank?'bank':page;
 if(page==='scenarios'&&params.get('pick')==='1')state.view='wizard';
 if(page==='home'&&params.get('view')==='portfolio')state.view='portfolio';
 if(page==='home'&&params.get('view')==='compare'){
  state.view='compare';
  const ids=readCompareIds(params,state.ideas);
  if(ids)state.compare=ids;
 }
 state.id=null;state.scenarioError='';state.reveal=false;
 if(page==='scenarios'){
  const bank=params.get('bank')||'all';
  Object.assign(state,{
   search:params.get('q')?.slice(0,160)||'',type:['idea','production','conference','video'].includes(params.get('type'))?params.get('type'):'all',
   bank:bank==='Банк Уралсиб'?'Уралсиб':bank,status:['production','pilot'].includes(params.get('status'))?params.get('status'):'all',
   measure:params.get('measure')==='published'?'published':'all',task:params.get('task')||'all',
   data:params.get('data')||'all',technology:params.get('technology')||'all',topic:params.get('topic')||'all',
   directoryPage:directoryPageNumber(params.get('page')||directoryPageInPath(destination.pathname)),limit:24
  });
 }else{
  state.status='all';
  state.measure='all';
 }
 if(page==='glossary'){state.glossaryQuery=params.get('q')?.slice(0,160)||'';state.glossaryCategory=params.get('category')||'all';}
 if(page==='hardware'){
  state.hardwareQuery=params.get('q')?.slice(0,160)||'';
  hardwareProject=projectFromQuery(params);
  llm.linked=modelSlug(params.get('model'));
  if(llm.linked)ensureModelCatalog();
 }
 if(page==='models'){
  llm.filters={query:params.get('q')?.slice(0,120)||'',focus:modelFilter('focus',params.get('focus')),status:modelFilter('status',params.get('status')),minSpeed:modelSpeed(params.get('minSpeed'))};
  llm.project=modelProjectScope(projectFromQuery(params));
  llm.selected=modelSlug(params.get('model'));
  ensureModelCatalog();
 }
 if(state.view==='portfolio')state.portfolio.forEach(loadListedProject);
 if(state.view==='compare')state.compare.forEach(loadListedProject);
 const directoryPage=directoryPageInPath(destination.pathname)||1;
 const metadata=state.selectedBank?bankPageMetadata(state.selectedBank,version):publicPageMetadata(page,version,directoryPage);
 setMetadata(metadata,{page:state.selectedBank?'bank':page,bank:state.selectedBank,ideas:state.ideas,directoryPage});
 tree();render();$('#workspace').scrollTop=0;window.scrollTo(0,0);$('#sidebar').classList.remove('mobile-open');$('#menu-toggle').setAttribute('aria-expanded','false');document.body.dataset.ready='true';if(state.view==='scenarios'&&state.search)ensureIndex();
 const anchor=destination.hash.slice(1);
 if(anchor.startsWith('term-')||anchor==='use-materials')document.getElementById(anchor)?.scrollIntoView({block:'start'});
}
const current=()=>loader.cache.get(state.id)?.project||state.ideas.find(x=>x.id===state.id)||state.ideas[0];
const demo=()=>loader.cache.get(state.id);
const result=(idea=current())=>estimate(loader.cache.get(idea.id)?.project||idea,state.salary,state.settings[idea.id]||{});
const projectURL=id=>new URL(`projects/${id}/`,root).href;
function save(){try{localStorage.setItem('bankml-v1',JSON.stringify({settings:state.settings,compare:state.compare,portfolio:state.portfolio,portfolioNotes:state.portfolioNotes,theme:state.theme,...(hardwareChosen?{hardware:state.hardware}:{}),palette:state.palette,llmOptions:llm.options,transferredBenchmark}))}catch{}}
function loadListedProject(id){
 if(loader.cache.has(id)||listedProjectLoads.get(id)==='loading')return;
 listedProjectLoads.set(id,'loading');
 void loader.load(id).then(()=>listedProjectLoads.delete(id),()=>listedProjectLoads.set(id,'error')).finally(()=>{
  if(state.view==='portfolio'&&state.portfolio.includes(id)||state.view==='compare'&&state.compare.includes(id))render();
 });
}
function currentPortfolio(){
 const ideas=state.portfolio.map(id=>loader.cache.get(id)?.project||state.ideas.find(idea=>idea.id===id)).filter(Boolean);
 return portfolioRows(ideas,{
  estimateFor:idea=>loader.cache.has(idea.id)?result(idea):null,
  noteFor:id=>state.portfolioNotes[id],
  statusFor:id=>listedProjectLoads.get(id)
 });
}
function currentComparison(){
 return state.compare.map(id=>{
  const contract=loader.cache.get(id);
  const idea=contract?.project||state.ideas.find(entry=>entry.id===id);
  return {idea,contract,estimate:contract?result(idea):null,status:listedProjectLoads.get(id),inPortfolio:state.portfolio.includes(id)};
 });
}
function removeFromPortfolio(id){
 state.portfolio=state.portfolio.filter(entry=>entry!==id);
 delete state.portfolioNotes[id];
 save();
}
function togglePortfolio(id){
 if(state.portfolio.includes(id)){
  removeFromPortfolio(id);toast('Проект убран из портфеля');
 }else{
  if(state.portfolio.length>=PORTFOLIO_LIMIT){toast(`Можно сохранить до ${PORTFOLIO_LIMIT} проектов`);return;}
  state.portfolio.push(id);save();toast('Проект добавлен в портфель');
 }
 render();
}
function toast(text){$('#toast').textContent=text;$('#toast').classList.add('visible');setTimeout(()=>$('#toast').classList.remove('visible'),4200)}
function theme(){document.documentElement.dataset.theme=state.theme;$('#theme-toggle').textContent=state.theme==='dark'?'☀':'☾';$('#theme-toggle').setAttribute('aria-label',state.theme==='dark'?'Включить светлую тему':'Включить тёмную тему')}
function filtered(){return searchCatalog(state.ideas,state.search,state,searchIndex)}
function tree(){
 const rows=filtered().map(r=>r.idea),query=state.search.trim();$('#idea-count').textContent=`${rows.length} / ${state.ideas.length}`;
 $('#implementation-filter').value=state.type;
 $('#bank-filter').value=state.bank;
 $('#bank-filter').disabled=state.type==='idea';
 $('#catalog-tree').innerHTML=categories.map((category,index)=>{
  const ideas=rows.filter(x=>x.category===category);if(!ideas.length)return '';
  const open=state.open.has(category)||query.length>0||state.type!=='all'||state.bank!=='all'||state.status&&state.status!=='all'||state.measure&&state.measure!=='all';
  return `<section class="tree-group color-${index}"><button class="group-toggle" data-category="${esc(category)}" aria-expanded="${open}"><span class="chevron ${open?'open':''}">›</span>${icon('folder')}<span>${esc(category)}</span><span class="group-count">${ideas.length}</span></button><div class="tree-items" ${open?'':'hidden'}>${open?ideas.map(x=>`<button class="idea-link ${x.id===state.id?'selected':''}" data-idea="${x.id}" ${x.id===state.id?'aria-current="true"':''}>${icon('file',15)}<span class="idea-link-main">${esc(x.title)}<small class="idea-bank">${esc(x.implementation?.bank||'Проектная идея')}</small></span>${state.compare.includes(x.id)?'<span class="compare-mark" aria-label="В сравнении">+</span>':''}</button>`).join(''):''}</div></section>`;
 }).join('')||'<p class="empty-state">Ничего не найдено.</p>';
 $('#compare-badge').textContent=state.compare.length;
}
function expandedDetailClasses(container){
 return [...container.querySelectorAll('details[open]')].map(detail=>[...detail.classList].map(CSS.escape).join('.')).filter(Boolean);
}
function restoreExpandedDetails(container,classes){
 for(const name of classes){const detail=container.querySelector(`details.${name}`);if(detail)detail.open=true;}
}
function render(){
 if(!state.ideas.length)return;
 const workspace=$('#workspace');
 // Keep the pre-rendered project visible until its specification is ready.
 if(state.view==='catalog'&&!demo()&&!state.demoError&&workspace.querySelector('.project-heading')?.dataset.projectId===state.id)return;
 const scroll=workspace.scrollTop,focus=document.activeElement?.id,selection=document.activeElement?.selectionStart,open=expandedDetailClasses(workspace);
 closeTerm(false);document.body.classList.toggle('home-mode',[...publicPages,'bank','portfolio','wizard','print'].includes(state.view));
 document.querySelectorAll('.topnav [data-page],.topnav [data-view]').forEach(x=>{const active=x.dataset.page===state.view||x.dataset.page==='home'&&state.view==='catalog'||x.dataset.view===state.view;x.classList.toggle('active',active);if(active)x.setAttribute('aria-current','page');else x.removeAttribute('aria-current');});
 if(state.view==='home')workspace.innerHTML=homeView(state.ideas,state,searchIndex,version);
 else if(state.view==='scenarios')workspace.innerHTML=directoryView(state.ideas,state,searchIndex);
 else if(state.view==='banks')workspace.innerHTML=banksView(state.ideas);
 else if(state.view==='ideas')workspace.innerHTML=ideasView(state.ideas);
 else if(state.view==='bank')workspace.innerHTML=bankView(state.ideas,state.selectedBank,state);
 else if(state.view==='wizard')workspace.innerHTML=wizardView(state.ideas,state.wizard,state.hardware,{hardwareChosen});
 else if(state.view==='portfolio')workspace.innerHTML=portfolioView(currentPortfolio());
 else if(state.view==='start')workspace.innerHTML=startView(state.startProject);
 else if(state.view==='glossary')workspace.innerHTML=glossaryView({query:state.glossaryQuery,category:state.glossaryCategory});
 else if(state.view==='hardware')workspace.innerHTML=hardwareView(state.ideas,state.hardware,{
  result:state.hardwareResult,query:state.hardwareQuery,filter:state.hardwareFilter,limit:state.hardwareLimit,
  linkedModel:llm.catalog?.models.find(model=>model.key===llm.linked),catalogModel:transferredBenchmark,resultCatalogModel:hardwareResultModel,
  project:hardwareProject,projectSettings:projectHardwareSettings(hardwareProject)
 });
 else if(state.view==='models')workspace.innerHTML=llmView(state.hardware,{...llm.catalog,settings:projectModelOptions(),filters:llm.filters,project:llm.project,selected:llm.selected,loading:llm.loading,error:llm.error,example:!hardwareChosen});
 else if(state.view==='catalog')workspace.innerHTML=demo()?catalogView(current(),result(),state,demo()):`<div class="workspace-heading"><h1>${esc(current().title)}</h1></div><div class="empty-state large"><h2>${state.demoError?'Не удалось загрузить спецификацию':'Загружаем данные проекта'}</h2><p>${esc(state.demoError||'Загружается только выбранная карточка.')}</p>${state.demoError?'<button class="button primary" data-retry-demo>Повторить загрузку проекта</button>':''}</div>`;
 else if(state.view==='compare')workspace.innerHTML=compareView(currentComparison());
 else if(state.view==='changes')workspace.innerHTML=changesView(state.ideas);
 else if(state.view==='print'&&demo())workspace.innerHTML=printView(current(),demo(),result(),state,state.printFull);
 else workspace.innerHTML=methodView(state.salary);
 if(state.view!=='print')workspace.insertAdjacentHTML('beforeend',siteFooter());
 if(state.scenarioError)workspace.insertAdjacentHTML('afterbegin',`<p class="calculation-warning" role="alert">${esc(state.scenarioError)}</p>`);
 annotateTerms(workspace);workspace.scrollTop=scroll;restoreExpandedDetails(workspace,open);
 if(state.reveal){const target=workspace.querySelector('.quality-controls');if(target){target.open=true;state.reveal=false;}}
 if(focus){const input=document.getElementById(focus);if(input){input.focus({preventScroll:true});if(typeof selection==='number')try{input.setSelectionRange(selection,selection)}catch{}}}
}
function switchProjectTab(trigger){
 if(state.view!=='catalog')return;
 const next=canonicalTab(trigger.dataset.tab),changed=state.tab!==next;
 state.tab=next;
 state.reveal=trigger.dataset.tab==='controls';
 const url=new URL(location.href);
 if(next==='overview'&&!url.hash.startsWith('#s='))url.searchParams.delete('tab');else url.searchParams.set('tab',next);
 history.replaceState(history.state,'',url);

 const workspace=$('#workspace'),tabs=workspace.querySelector('.content-tabs'),panel=workspace.querySelector('.tab-content');
 if(demo()&&tabs&&panel){
  const fromTabs=tabs.contains(trigger),tabTop=tabs.getBoundingClientRect().top,tabLeft=tabs.scrollLeft;
  const scroller=getComputedStyle(workspace).overflowY==='visible'?document.scrollingElement:workspace;
  closeTerm(false);
  if(changed){
   const open=expandedDetailClasses(panel);
   panel.innerHTML=projectTab(current(),result(),state,demo());
   restoreExpandedDetails(panel,open);
   annotateTerms(panel);
   const related=workspace.querySelector('.project-related');
   if(related)related.hidden=next!=='overview';
   for(const button of tabs.querySelectorAll('[data-tab]')){
    const active=button.dataset.tab===next;
    button.classList.toggle('active',active);
    if(active)button.setAttribute('aria-current','page');else button.removeAttribute('aria-current');
   }
  }
  const controls=state.reveal?panel.querySelector('.quality-controls'):null;
  if(controls)controls.open=true;
  state.reveal=false;

  let target=tabs,desiredTop=tabTop;
  if(!fromTabs){
   const requested=trigger.dataset.tabTarget&&document.getElementById(trigger.dataset.tabTarget);
   target=controls?.querySelector('summary')||(requested&&panel.contains(requested)?requested:panel);
   if(target===requested&&!target.hasAttribute('tabindex'))target.tabIndex=-1;
   target.focus({preventScroll:true});
   const scrollportTop=scroller===workspace?workspace.getBoundingClientRect().top:0;
   desiredTop=Math.max(0,scrollportTop,$('.topbar').getBoundingClientRect().bottom)+12;
  }
  const offset=target.getBoundingClientRect().top-desiredTop;
  if(Math.abs(offset)>=1)scroller.scrollTo({top:scroller.scrollTop+offset,behavior:'instant'});
  if(tabs.scrollLeft!==tabLeft)tabs.scrollTo({left:tabLeft,behavior:'instant'});
 }
 trackMetrikaPage();
}
function showQuickFeedback(action,state,html,buttonPosition){
 const workspace=$('#workspace'),pageScroll=getComputedStyle(workspace).overflowY==='visible';
 const scroller=pageScroll?document.scrollingElement:workspace;
 const feedback=document.getElementById(`quick-feedback-${action}`);
 for(const section of workspace.querySelectorAll('[data-quick-feedback]')){
  if(section!==feedback){section.hidden=true;section.replaceChildren();}
 }
 feedback.dataset.state=state;
 feedback.hidden=false;
 feedback.innerHTML=html;
 if(buttonPosition){
  const button=document.getElementById(buttonPosition.id);
  if(button)scroller.scrollTop+=button.getBoundingClientRect().top-buttonPosition.top;
 }
 const bottom=pageScroll?window.innerHeight:workspace.getBoundingClientRect().bottom;
 const heading=feedback.querySelector('h4');
 const excess=heading.getBoundingClientRect().bottom+12-bottom;
 if(excess>0)scroller.scrollTop+=excess;
}
function submitQuickEconomics(form,submitter){
 if(state.id!==quickEconomicsProjectId||!demo())return;
 const idea=current(),previous=result(),settings={...previous.settings},raw=Object.fromEntries(new FormData(form));
 const action=submitter?.dataset.quickAction||'main';
 const buttonPosition=submitter?.id?{id:submitter.id,top:submitter.getBoundingClientRect().top}:null;
 const errors={};
 raw.effectMode=raw.effectMode||'capacity';
 for(const field of form.elements){
  if(!field.hasAttribute('data-quick-setting'))continue;
  if(!field.validity.valid){errors[field.name]=field.validationMessage;continue;}
  if(field.type==='checkbox')settings[field.name]=field.checked;
  else if(field.value!=='')settings[field.name]=Number(field.value)/(field.hasAttribute('data-quick-percent')?100:1);
 }
 const next=estimateQuickEconomics(idea,state.salary,settings,raw);
 Object.assign(errors,next.errors);
 const status=$('#quick-economics-status');
 for(const output of document.querySelectorAll('[data-quick-error]')){
  const name=output.dataset.quickError,message=errors[name]||'';
  output.textContent=message;
  const field=form.elements.namedItem(name);
  if(message)field?.setAttribute('aria-invalid','true');else field?.removeAttribute('aria-invalid');
 }
 if(Object.keys(errors).length){
  status.textContent='Вводные пока не применены.';
  showQuickFeedback(action,'error',quickEconomicsErrors(form,errors),buttonPosition);
  return;
 }
 const changes=quickEconomicsChanges(form,idea,previous,next.estimate);
 state.settings[state.id]=next.estimate.settings;
 save();
 render();
 if(action!=='main')$('#quick-economics-status').textContent='Расчёт обновлён.';
 showQuickFeedback(action,'success',changes,buttonPosition);
}
function home(push=true){showPage('home',root.href,push)}
async function select(id,historyMode='push',tab='overview'){
 if(!state.ideas.some(x=>x.id===id))return;const sequence=++state.selection;state.id=id;state.view='catalog';state.tab=canonicalTab(tab);state.reveal=tab==='controls';state.demoError='';state.scenarioError='';state.open.add(current().category);
 if(historyMode!=='none'){if(historyMode==='push')rememberLocation();const url=new URL(projectURL(id));if(state.tab!=='overview')url.searchParams.set('tab',state.tab);history[historyMode==='replace'?'replaceState':'pushState'](null,'',url);}
 const project=current();
 setMetadata(projectPageMetadata(project,version),{project});tree();render();$('#workspace').scrollTo({top:0,behavior:'instant'});window.scrollTo({top:0,behavior:'instant'});$('#sidebar').classList.remove('mobile-open');$('#menu-toggle').setAttribute('aria-expanded','false');
 try{await loader.load(id);if(sequence!==state.selection)return;render();document.body.dataset.ready='true'}catch(e){if(sequence!==state.selection)return;state.demoError=e.message;render();document.body.dataset.ready='true'}
}
async function route(){
 const snapshot=history.state,params=new URL(location.href).searchParams;const page=location.pathname.replace(root.pathname,'').replace(/\/$/,'');
 const scenarioPage=directoryPageInPath(location.pathname);
 if(publicPages.includes(page)||scenarioPage||page.startsWith('banks/')||page===''&&['portfolio','compare'].includes(params.get('view'))&&!location.hash.startsWith('#s=')){
  showPage(scenarioPage?'scenarios':page.startsWith('banks/')?'banks':page||'home',location.href,false);
  if(snapshot?.filters&&state.view==='scenarios'){Object.assign(state,snapshot.filters);tree();render();}
  if(snapshot){$('#workspace').scrollTop=snapshot.workspaceScroll||0;window.scrollTo(0,snapshot.windowY||0);}
  return;
 }
 const path=location.pathname.match(/\/projects\/([a-z0-9-]+)\/?$/)?.[1];let legacy;try{legacy=decodeURIComponent(location.hash.slice(1))}catch{}
 if(location.hash.startsWith('#s=')){
  try{const value=decodeScenario(location.hash.slice(3));if(path&&path!==value.id)throw Error('Ссылка и сценарий относятся к разным проектам.');await importScenario(value,false,params.get('tab')||'economics');return}catch(e){state.scenarioError=e.message;if(path&&state.ideas.some(i=>i.id===path)){await select(path,'none',params.get('tab')||'overview');state.scenarioError=e.message;render()}else{home(false);state.scenarioError=e.message;render()}return}
 }
 const id=state.ideas.some(i=>i.id===legacy)?legacy:path;if(state.ideas.some(i=>i.id===id))await select(id,legacy===id?'replace':'none',params.get('tab')||'overview');else {home(false);if(snapshot?.filters){Object.assign(state,snapshot.filters);tree();render();}if(snapshot){$('#workspace').scrollTop=snapshot.workspaceScroll||0;window.scrollTo(0,snapshot.windowY||0);}}
}
async function ensureIndex(){
 if(searchIndex.length)return;
 if(!indexPromise)indexPromise=loadSearchIndex().then(data=>{searchIndex=data;tree();if(['home','scenarios'].includes(state.view))render()}).catch(e=>{indexPromise=null;toast(e.message)});
 await indexPromise;
}
async function loadSearchIndex(){
 const load=file=>fetch(dataUrl(file,root,version),{signal:AbortSignal.timeout(20000)});
 if(typeof DecompressionStream==='function'){
  try{
   const response=await load('search-index.gz.bin');
   if(response.ok&&response.body){
    return await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).json();
   }
  }catch{
   // Older builds and hosts can serve the same index as plain JSON.
  }
 }
 const response=await load('search-index.json');
 if(!response.ok)throw Error('Индекс поиска недоступен');
 return response.json();
}
function compare(id){
 if(state.compare.includes(id))state.compare=state.compare.filter(ideaId=>ideaId!==id);
 else if(state.compare.length<compareLimit)state.compare.push(id);
 else{toast('Можно сравнить до трёх проектов');return;}
 if(state.view==='compare'){
  history.replaceState(history.state,'',compareUrl(root,state.compare));
  state.compare.forEach(loadListedProject);
 }
 save();tree();render();
 if(state.view==='compare')$('#workspace').focus({preventScroll:true});
}
function openBrief(){if(!demo())return;$('#project-name').value=current().title;$('#project-context').value='';$('#project-goal').value='';$('#brief-dialog').showModal()}
function brief(){const r=result(),idea=current(),d=demo();return createBrief(idea,r,{title:$('#project-name').value||idea.title,context:$('#project-context').value,goal:$('#project-goal').value,preparation:buildPilotPreparation(idea,d)})+demoBrief(d)+bankBrief(idea,r,d)}
function download(data,type,filename){const blob=new Blob([data],{type}),url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=filename;link.click();setTimeout(()=>URL.revokeObjectURL(url),2000)}
function scenario(){return scenarioFor(current(),result().settings)}
async function importScenario(value,push=true,tab='economics'){
 if(!state.ideas.some(i=>i.id===value.id))throw Error('Этого проекта нет в текущем каталоге.');
 const data=await loader.load(value.id),valid=validateScenario(value,data.project);state.settings[value.id]=valid.settings;save();await select(value.id,push?'push':'none',tab);toast('Параметры сценария применены. Проверьте вводные расчёта.');
}
document.addEventListener('click',async event=>{
 const diagramLink=event.target.closest('a[data-workflow-node]');
 if(diagramLink){
  event.preventDefault();
  const detail=document.getElementById(diagramLink.getAttribute('data-workflow-node'));
  if(detail?.matches('details')){
   diagramLink.closest('svg')?.querySelector('[aria-current=true]')?.removeAttribute('aria-current');
   diagramLink.setAttribute('aria-current','true');
   detail.open=true;
   detail.querySelector('summary')?.focus({preventScroll:true});
   detail.scrollIntoView({block:'start'});
  }
  return;
 }
 const quickFix=event.target.closest('a[data-quick-fix]');
 if(quickFix){
  event.preventDefault();
  const field=document.getElementById(quickFix.hash.slice(1));
  for(let detail=field?.closest('details');detail;detail=detail.parentElement.closest('details'))detail.open=true;
  field?.focus({preventScroll:true});
  field?.scrollIntoView({block:'center',behavior:'instant'});
  return;
 }
 if(event.target.closest('.skip-link')&&!event.ctrlKey&&!event.metaKey&&!event.shiftKey&&!event.altKey){
  event.preventDefault();
  $('#workspace').focus();
  return;
 }
 const pageLink=event.target.closest('a[data-page],a[data-term-page],a[data-bank-page],a[data-view="portfolio"]');
 if(pageLink&&!event.ctrlKey&&!event.metaKey&&!event.shiftKey&&!event.altKey&&event.button===0){
  event.preventDefault();closeTerm(false);
  const page=pageLink.dataset.bankPage?'banks':pageLink.dataset.view==='portfolio'?'home':pageLink.dataset.page||'glossary';
  showPage(page,new URL(pageLink.href));
  if(pageLink.hasAttribute('data-directory-page'))$('#directory-heading')?.focus({preventScroll:true});
  if(state.view==='bank'||state.view==='wizard'||state.view==='portfolio')$('#workspace').focus({preventScroll:true});
  return;
 }
 const link=event.target.closest('a[data-project]');if(link&&!event.ctrlKey&&!event.metaKey&&!event.shiftKey&&event.button===0){event.preventDefault();await select(link.dataset.project,'push',link.dataset.openTab||new URL(link.href).searchParams.get('tab')||'overview');return}
 const brand=event.target.closest('.brand');if(brand){event.preventDefault();home();return}
 const b=event.target.closest('button');if(!b||!state.ideas.length)return;
 if(b.hasAttribute('data-wizard-more')&&state.view==='wizard'&&state.wizard){
  const shown=$('#wizard-result-list').children.length;
  state.wizard.page+=1;
  render();
  const next=$('#wizard-result-list').children[shown]?.querySelector('a');
  next?.focus({preventScroll:true});
  next?.scrollIntoView({block:'nearest'});
  return;
 }
 if(b.dataset.term){
  event.preventDefault();
  let context='';
  if(b.dataset.term==='fte'&&state.view==='catalog'&&demo()){
   const r=result(),text=b.parentElement.textContent;
   if(b.closest('[data-time-estimate]')||/Потенциал|высвобожд/i.test(text)){
    const fte=r.economics.releasedFte;
    context=`${fte<0?'Дополнительное время':'Потенциал времени'} по вашему расчёту — ${Math.abs(fte).toFixed(2)} FTE. Денежный эффект подтверждается отдельно.`;
   }
   else if(!b.closest('[data-staffing]'))context=`В пилоте ${r.staffing.pilot.dedicatedPeople} выделенных участников и ${r.staffing.pilot.sharedPeople} подключаемых. Общая занятость — ${r.staffing.pilot.fte.toFixed(2)} FTE.`;
  }
  openTerm(b.dataset.term,b,context);
  return;
 }
 if(b.hasAttribute('data-close-term')){closeTerm();return;}
 if(b.hasAttribute('data-llm-retry')){ensureModelCatalog();render();return;}
 if(b.hasAttribute('data-llm-reset')){llm.filters={query:'',focus:'all',status:'all'};llm.selected='';modelsURL();render();return;}
 if(b.hasAttribute('data-llm-more')){llm.filters.limit=(llm.filters.limit||18)+18;render();return;}
 if(b.dataset.llmBenchmark){
  const model=llm.catalog?.models.find(item=>item.key===b.dataset.llmBenchmark);
  if(!model)return;
  const profile=catalogBenchmarkProfile(llmFit(model,state.hardware,projectModelOptions(),llm.catalog.benchmarks),state.hardware.gpu);
  if(!profile)return;
  state.hardware=normalizeHardware({...state.hardware,model:'catalog',bits:profile.bits,context:profile.context,parallel:1,
   prefill:profile.prompt,decode:profile.decode,tp:1});
  state.hardwareResult=null;
  hardwareResultModel=null;
  hardwareChosen=true;
  transferredBenchmark=profile;
  const url=new URL('hardware/',root);
  url.searchParams.set('model',model.key);
  if(llm.project)url.searchParams.set('project',llm.project.id);
  save();showPage('hardware',url);
  toast('Замер подставлен в скорость модели. Нажмите «Рассчитать», чтобы обновить список проектов.');
  return;
 }
 if(b.dataset.paletteChoice){state.palette=applyPalette(b.dataset.paletteChoice);save();$('#palette-panel').hidePopover();return;}
 if(b.dataset.category){const c=b.dataset.category;state.open.has(c)?state.open.delete(c):state.open.add(c);tree()}
 if(b.dataset.idea)await select(b.dataset.idea);
 if(b.dataset.compare){compare(b.dataset.compare);return;}
 if(b.dataset.portfolioToggle&&(demo()||state.view==='compare'&&state.compare.includes(b.dataset.portfolioToggle))){togglePortfolio(b.dataset.portfolioToggle);return;}
 if(b.dataset.portfolioRemove){
  removeFromPortfolio(b.dataset.portfolioRemove);render();$('#workspace').focus({preventScroll:true});return;
 }
 if(b.dataset.portfolioRetry){
  loadListedProject(b.dataset.portfolioRetry);render();return;
 }
 if(b.dataset.compareRetry&&state.view==='compare'){
  loadListedProject(b.dataset.compareRetry);render();return;
 }
 if(b.hasAttribute('data-share-compare')&&state.view==='compare'){
  const url=compareUrl(root,state.compare).href;
  try{await navigator.clipboard.writeText(url);toast('Ссылка на сравнение скопирована.');}
  catch{download(url,'text/plain;charset=utf-8','bankml-comparison-link.txt');toast('Ссылка сохранена в файл.');}
  return;
 }
 if(b.hasAttribute('data-portfolio-xlsx')){
  download(buildPortfolioXlsx(currentPortfolio()),XLSX_MIME,'bankml-portfolio.xlsx');return;
 }
 if(b.dataset.view==='compare'){showPage('home',compareUrl(root,state.compare));$('#workspace').focus({preventScroll:true});return;}
 if(b.dataset.view){if(b.dataset.view==='home'||b.dataset.view==='catalog'){home();return}if(b.dataset.view==='portfolio'){showPage('home',new URL('?view=portfolio',root));$('#workspace').focus({preventScroll:true});return}state.view=b.dataset.view;render();$('#workspace').scrollTop=0;window.scrollTo(0,0);$('#workspace').focus({preventScroll:true})}
 if(b.dataset.tab){switchProjectTab(b);return;}
 if(b.hasAttribute('data-retry-demo'))await select(state.id,'none');
 if(b.dataset.volume){state.settings[state.id]={...result().settings,monthly:Number(b.dataset.volume)};save();render()}
 if(b.hasAttribute('data-brief'))openBrief();
 if(b.hasAttribute('data-financial-xlsx')&&demo()){
  download(buildFinancialModelXlsx(current(),result()),XLSX_MIME,financialModelFilename(state.id));return;
 }
 if(b.hasAttribute('data-demo-json')&&demo())download(JSON.stringify(demo(),null,2),'application/json;charset=utf-8',`bankml-${state.id}-specification.json`);
 if(b.hasAttribute('data-workflow-download')&&demo()){
  const idea=current();
  const graph=projectWorkflow(idea,demo(),result());
  download(workflowSvg(graph,idea.title,{standalone:true}),'image/svg+xml;charset=utf-8',`bankml-${idea.id}-workflow.svg`);
  return;
 }
 if(b.hasAttribute('data-pilot-data-json')&&demo()){
  const pack=pilotDataPackage(demo());
  if(pack)download(JSON.stringify(pack,null,2),'application/json;charset=utf-8',`bankml-${state.id}-pilot-data.json`);
 }
 if(b.hasAttribute('data-csv')&&demo()){const a=demo().artifacts.find(a=>a.id===b.dataset.csv);if(a?.kind==='table')download(csvFor(a),'text/csv;charset=utf-8',`bankml-${state.id}-${a.id}-fields.csv`)}
 if(b.hasAttribute('data-example-csv')&&demo()){
  const specification=demo(),artifact=specification.artifacts.find(item=>item.id===b.dataset.exampleCsv);
  const records=artifact&&specification.examples?.[artifact.id];
  if(records)download(sampleCsvFor(artifact,records),'text/csv;charset=utf-8',`bankml-${state.id}-${artifact.id}-examples.csv`);
 }
 if(b.hasAttribute('data-share')){const url=projectURL(state.id)+'#s='+encodeScenario(scenario());try{await navigator.clipboard.writeText(url);toast('Ссылка с вашими настройками скопирована. Передавайте её только вместе с разрешёнными вводными.')}catch{download(url,'text/plain;charset=utf-8',`bankml-${state.id}-link.txt`);toast('Ссылка с настройками сохранена в файл.')}}
 if(b.hasAttribute('data-scenario-export'))download(JSON.stringify(scenario(),null,2),'application/json;charset=utf-8',`bankml-${state.id}-scenario.json`);
 if(b.hasAttribute('data-scenario-import'))$('#scenario-file').click();
 if(b.dataset.print){state.printFull=b.dataset.print==='full';state.view='print';render();$('#workspace').scrollTop=0;window.scrollTo(0,0);$('#workspace').focus({preventScroll:true})}
 if(b.hasAttribute('data-browser-print'))window.print();
 if(b.hasAttribute('data-return-project')){state.view='catalog';render();$('#workspace').scrollTop=0;window.scrollTo(0,0);$('#workspace').focus({preventScroll:true})}
 if(b.dataset.scroll){
  const target=document.getElementById(b.dataset.scroll);
  target?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'});
  if(target?.hasAttribute('tabindex'))target.focus({preventScroll:true});
 }
 if(b.dataset.task){state.task=state.task===b.dataset.task?'all':b.dataset.task;state.limit=24;render();document.getElementById('scenario-catalog')?.scrollIntoView({block:'start'})}
 if(b.hasAttribute('data-reset-filters')){Object.assign(state,{search:'',task:'all',data:'all',technology:'all',topic:'all',type:'all',bank:'all',status:'all',measure:'all',directoryPage:1,limit:24});$('#search').value='';$('#implementation-filter').value='all';$('#bank-filter').value='all';if(state.view==='scenarios')directoryURL();tree();render()}
 if(b.hasAttribute('data-more')){state.limit+=24;render()}
 if(b.dataset.hardwareFilter){state.hardwareFilter=b.dataset.hardwareFilter;state.hardwareLimit=24;render()}
 if(b.hasAttribute('data-hardware-more')){state.hardwareLimit+=24;render()}
 if(b.hasAttribute('data-hardware-export')&&state.hardwareResult){
  const inventory=state.hardwareResult;
  const projectSettings=projectHardwareSettings(hardwareProject);
  const catalogModel=hardwareResultModel;
  const results=(hardwareProject?[hardwareProject]:state.ideas).map(idea=>hardwareFit(idea,inventory,{projectSettings,catalogModel}));
  download(JSON.stringify({type:'BankML-hardware',version:2,inventory,catalogModel,scope:'Предварительная оценка каждого проекта по отдельности',results:results.map(r=>({id:r.id,monthly:r.monthly,status:r.status,reason:r.reason,prototype:r.prototype,pilot:r.pilot,production:r.production,minGpu:r.minGpu,minCpu:r.minCpu,minRam:r.minRam,recommendedHosts:r.recommendedHosts,blockers:r.blockers}))},null,2),'application/json;charset=utf-8','bankml-hardware.json');
 }
});
function hardwareDraft(form){
 return normalizeHardware(Object.fromEntries(new FormData(form)));
}
function projectModelOptions(){
 const plannedContext=llm.project?.contextTokens||0;
 const context=llm.options.context??state.hardware.context??Math.max(8192,Math.ceil(plannedContext/512)*512);
 return normalizeLlmOptions({...llm.options,context},state.hardware);
}
function storeHardware(form){
 const next=hardwareDraft(form);
 if(transferredBenchmark&&!activeCatalogModel(transferredBenchmark,next)){
  const speedEdited=next.prefill!==transferredBenchmark.prompt||next.decode!==transferredBenchmark.decode;
  if(!speedEdited){
   next.prefill=0;next.decode=0;
   form.elements.namedItem('prefill').value='0';
   form.elements.namedItem('decode').value='0';
  }
  if(next.model==='catalog')next.model='';
  form.elements.namedItem('model').querySelector('[value="catalog"]')?.remove();
  form.elements.namedItem('model').value=next.model;
  transferredBenchmark=null;
 }
 state.hardware=next;
 hardwareChosen=true;
 save();
}
document.addEventListener('submit',event=>{
 if(event.target.id==='pilot-budget-form'){
  event.preventDefault();
  const idea=current(),before=result();
  const values=pilotBudgetSettings(idea,new FormData(event.target));
  state.settings[idea.id]=normalizeSettings({...before.settings,...values},idea);
  const after=result();
  save();render();
  $('#pilot-budget-status').textContent=pilotBudgetFeedback(idea,before,after);
  return;
 }
 if(event.target.id==='quick-economics-form'){
  event.preventDefault();
  submitQuickEconomics(event.target,event.submitter);
  return;
 }
 if(event.target.id==='wizard-form'){
  event.preventDefault();
  state.wizard={...Object.fromEntries(new FormData(event.target)),page:1};
  render();
  const results=$('#wizard-results');
  results?.focus({preventScroll:true});
  results?.scrollIntoView({block:'start'});
  return;
 }
 if(event.target.id!=='hardware-form')return;
 event.preventDefault();
 storeHardware(event.target);
 state.hardwareResult=state.hardware;
 hardwareResultModel=transferredBenchmark;
 Object.assign(state,{hardwareFilter:'all',hardwareLimit:24});
 save();render();
 const results=$('#hardware-results');
 results?.focus({preventScroll:true});
 results?.scrollIntoView({block:'start'});
});
document.addEventListener('input',event=>{
 if(event.target.form?.id==='pilot-budget-form'){
  event.target.form.dataset.dirty='true';
  $('#pilot-budget-status').textContent='Вводные изменены. Нажмите «Рассчитать», чтобы обновить итог.';
  return;
 }
 if(event.target.form?.id==='quick-economics-form'){
  const field=event.target;
  if(field.name==='effectMode')$('#quick-cash-fields').disabled=!field.checked;
  field.removeAttribute('aria-invalid');
  const error=document.getElementById(`quick-error-${field.name}`);
  if(error)error.textContent='';
  $('#quick-economics-status').textContent='Есть изменения. Примените вводные, чтобы обновить итог.';
  return;
 }
 if(event.target.dataset.portfolioNote&&state.portfolio.includes(event.target.dataset.portfolioNote)){
  state.portfolioNotes[event.target.dataset.portfolioNote]=event.target.value.slice(0,PORTFOLIO_NOTE_LIMIT);
  save();return;
 }
 if(event.target.id==='llm-search'){llm.filters.query=event.target.value.slice(0,120);llm.filters.limit=18;llm.selected='';modelsURL();render();return;}
 if(event.target.dataset.hardware&&state.hardwareResult){
  const hint=$('#hardware-dirty');
  if(hint)hint.hidden=JSON.stringify(hardwareDraft(event.target.form))===JSON.stringify(state.hardwareResult);
 }
 if(['glossary-search','hardware-search','directory-search'].includes(event.target.id)){const id=event.target.id;if(id==='glossary-search')state.glossaryQuery=event.target.value.slice(0,160);else if(id==='hardware-search'){state.hardwareQuery=event.target.value.slice(0,160);state.hardwareLimit=24;}else{state.search=event.target.value.slice(0,160);state.directoryPage=1;directoryURL();}clearTimeout(searchTimer);searchTimer=setTimeout(()=>{if(id==='directory-search'){tree();if(state.search.trim())ensureIndex();}render();},160);return;}
 if(event.target.id==='home-search'){state.search=event.target.value.slice(0,160);state.limit=24;$('#search').value=state.search;clearTimeout(searchTimer);searchTimer=setTimeout(()=>{tree();render();ensureIndex()},160);return}
 if(state.id&&updateEconomy(event,current(),result(),settings=>{state.settings[state.id]=settings;save();return result()})){
  const shortForm=$('#pilot-budget-form'),key=event.target.dataset.econ;
  const sharedField=shortForm?.elements.namedItem(key);
  if(sharedField&&!shortForm.dataset.dirty)sharedField.value=state.settings[state.id][key];
  annotateTerms($('.economic-results'));
  const staffing=$('[data-staffing]');
  if(staffing)annotateTerms(staffing);
 }
});
document.addEventListener('change',event=>{
 const field=event.target,key=field.dataset.param;if(key&&state.id){state.settings[state.id]=normalizeSettings({...result().settings,[key]:field.value},current());save();render()}
 if(field.dataset.llmFilter){
  const key=field.dataset.llmFilter;
  if(Object.hasOwn(llmFilterValues,key))llm.filters[key]=modelFilter(key,field.value);
  if(key==='minSpeed')llm.filters.minSpeed=modelSpeed(field.value);
  llm.filters.limit=18;modelsURL();render();return;
 }
 if(field.dataset.llmSetting){
  const id=field.id,key=field.dataset.llmSetting;
  llm.options=normalizeLlmOptions({...llm.options,[key]:field.type==='checkbox'?field.checked:field.value},state.hardware);
  save();render();
  if(id)document.getElementById(id)?.focus({preventScroll:true});
  return;
 }
 if(field.dataset.filter){state[field.dataset.filter]=field.value;state.limit=24;state.directoryPage=1;if(state.view==='scenarios')directoryURL();tree();render()}
 if(field.dataset.hardware){
  storeHardware(field.form);
  const note=$('[data-model-benchmark-note]');
  if(note)note.hidden=!transferredBenchmark||state.hardware.prefill!==transferredBenchmark.prompt||state.hardware.decode!==transferredBenchmark.decode;
 }
 if(field.id==='glossary-category'){state.glossaryCategory=field.value;render()}
});
$('#scenario-file').onchange=async event=>{const file=event.target.files?.[0];event.target.value='';if(!file)return;try{if(file.size>24000)throw Error('Файл сценария слишком большой. Нужен экспорт настроек, а не данные проекта.');await importScenario(parseScenario(await file.text()))}catch(e){state.scenarioError=e.message;render();toast(e.message)}};
$('#implementation-filter').onchange=event=>{state.type=event.target.value;state.limit=24;state.directoryPage=1;if(state.type==='idea')state.bank='all';if(state.view==='scenarios')directoryURL();tree();if(['home','scenarios'].includes(state.view))render()};
$('#bank-filter').onchange=event=>{state.bank=event.target.value;state.limit=24;state.directoryPage=1;if(state.view==='scenarios')directoryURL();tree();if(['home','scenarios'].includes(state.view))render()};
$('#search').oninput=event=>{state.search=event.target.value.slice(0,160);state.limit=24;state.directoryPage=1;if(state.view==='scenarios')directoryURL();if(!['home','scenarios','catalog'].includes(state.view)){showPage('scenarios',new URL('scenarios/?q='+encodeURIComponent(state.search),root));return;}tree();if(['home','scenarios'].includes(state.view))render();if(state.search.trim())ensureIndex()};
$('#theme-toggle').onclick=()=>{state.theme=state.theme==='light'?'dark':'light';save();theme()};
$('#menu-toggle').onclick=()=>{const open=$('#sidebar').classList.toggle('mobile-open');$('#menu-toggle').setAttribute('aria-expanded',String(open))};
$('#close-brief').onclick=()=>$('#brief-dialog').close();
$('#download-brief').onclick=()=>{download(brief(),'text/markdown;charset=utf-8',`bankml-${state.id}.md`);toast('Brief сохранён')};
$('#copy-brief').onclick=async()=>{try{await navigator.clipboard.writeText(brief());toast('Brief скопирован')}catch{toast('Скачайте документ: копирование недоступно')}};
document.addEventListener('keydown',event=>{
 if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='k'){
  event.preventDefault();
  if(state.view==='home')$('#home-search')?.focus();
  else if($('#search').getClientRects().length)$('#search').focus();
  else if(state.ideas.length){
   if(state.view!=='scenarios')showPage('scenarios');
   $('#directory-search')?.focus();
  }
 }
 if(event.key==='Escape'){
  closeTerm();
  const sidebar=$('#sidebar'),menu=$('#menu-toggle');
  const returnFocus=sidebar.classList.contains('mobile-open')&&sidebar.contains(document.activeElement);
  sidebar.classList.remove('mobile-open');
  if(returnFocus)menu.focus();
  menu.setAttribute('aria-expanded','false');
 }
});
window.addEventListener('hashchange',()=>{if(state.ideas.length)route()});window.addEventListener('popstate',()=>{if(state.ideas.length)route()});
$('#term-popover').addEventListener('toggle',event=>{if(event.newState==='closed')closeTerm(false)});$('#workspace').addEventListener('scroll',positionTerm);window.addEventListener('scroll',positionTerm);window.addEventListener('resize',positionTerm);
 applyPalette(state.palette);theme();new ResizeObserver(([e])=>document.documentElement.style.setProperty('--header-height',e.target.getBoundingClientRect().height+'px')).observe($('.topbar'));
try{
 const signal=AbortSignal.timeout(20000),responses=await Promise.all([fetch(dataUrl('catalog.json',root,version),{signal}),fetch(dataUrl('salaries.json',root,version),{signal})]);if(responses.some(r=>!r.ok))throw Error('Не удалось загрузить каталог');[state.ideas,state.salary]=await Promise.all(responses.map(r=>r.json()));
 const {banks,caseCount}=catalogStats(state.ideas);
 state.portfolio=state.portfolio.filter(id=>state.ideas.some(idea=>idea.id===id));
 state.portfolioNotes=Object.fromEntries(Object.entries(state.portfolioNotes).filter(([id])=>state.portfolio.includes(id)));
 state.compare=state.compare.filter(id=>state.ideas.some(x=>x.id===id));$('#bank-filter').innerHTML='<option value="all">Все банки</option>'+banks.map(bank=>`<option value="${esc(bank)}">${esc(bank)}</option>`).join('');
 const total=state.ideas.length;
 $('.sidebar-intro').textContent=`${total} ${quantityForm(total,'сценарий','сценария','сценариев')}: данные, ресурсы и стоимость. ${caseCount} — по статьям и докладам.`;await route();
}catch(e){$('#workspace').innerHTML=`<div class="empty-state large"><h1>Не удалось открыть каталог</h1><p>${esc(e.message)}</p><button class="button primary" id="retry-load">Повторить</button></div>`;$('#retry-load').onclick=()=>location.reload();document.body.dataset.ready='true';console.error(e)}
