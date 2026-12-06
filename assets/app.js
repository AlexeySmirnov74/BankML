import{estimate,normalizeSettings,createBrief}from'./model.js';
import{esc,icon,catalogView,compareView,methodView}from'./views.js';
import{demoBrief,csvFor}from'./demo.js';import{bankBrief}from'./bank-views.js';
import{updateEconomy}from'./economic-controller.js';import{createDemoLoader}from'./loader.js';
import{homeView,changesView,printView}from'./handbook.js';import{searchCatalog}from'./search.js';
import{scenarioFor,validateScenario,encodeScenario,decodeScenario,parseScenario}from'./scenario.js';
const $=s=>document.querySelector(s),root=new URL('../',import.meta.url),loader=createDemoLoader(root);
let saved={};try{saved=JSON.parse(localStorage.getItem('specai-v1')||'{}')}catch{}
const state={ideas:[],salary:null,id:null,tab:'overview',view:'home',settings:saved.settings&&typeof saved.settings==='object'?saved.settings:{},readiness:saved.readiness&&typeof saved.readiness==='object'?saved.readiness:{},compare:Array.isArray(saved.compare)?saved.compare.slice(0,3):[],theme:saved.theme==='dark'?'dark':'light',open:new Set(),search:'',type:'all',bank:'all',task:'all',data:'all',technology:'all',topic:'all',limit:24,demoError:'',selection:0,scenarioError:'',printFull:false};
const categories=['Клиенты','Операции','Риски','Корпоративный банк','Внутренние сервисы'];
let searchIndex=[],indexPromise,searchTimer;
const current=()=>loader.cache.get(state.id)?.project||state.ideas.find(x=>x.id===state.id)||state.ideas[0];
const demo=()=>loader.cache.get(state.id);
const result=(idea=current())=>estimate(loader.cache.get(idea.id)?.project||idea,state.salary,state.settings[idea.id]||{});
const projectURL=id=>new URL(`projects/${id}/`,root).href;
function save(){try{localStorage.setItem('specai-v1',JSON.stringify({settings:state.settings,readiness:state.readiness,compare:state.compare,theme:state.theme}))}catch{}}
function toast(text){$('#toast').textContent=text;$('#toast').classList.add('visible');setTimeout(()=>$('#toast').classList.remove('visible'),4200)}
function theme(){document.documentElement.dataset.theme=state.theme;$('#theme-toggle').textContent=state.theme==='dark'?'☀':'☾';$('#theme-toggle').setAttribute('aria-label',state.theme==='dark'?'Включить светлую тему':'Включить тёмную тему')}
function meta(i){const title=i?i.title+' · SpecAI':'SpecAI — от идеи с ИИ к понятному проекту',url=i?projectURL(i.id):root.href;document.title=title;document.querySelector('link[rel=canonical]')?.setAttribute('href',url);for(const[k,v]of Object.entries({'og:title':title,'og:url':url,'og:description':i?.summary||'Практический справочник банковских ИИ-проектов: данные, ресурсы, команда и стоимость.'}))document.querySelector(`meta[property="${k}"]`)?.setAttribute('content',v);if(i)document.querySelector('meta[property="og:image"]')?.setAttribute('content',new URL(`assets/social/${i.id}.png`,root).href)}
function filtered(){return searchCatalog(state.ideas,state.search,state,searchIndex)}
function tree(){
 const rows=filtered().map(r=>r.idea),query=state.search.trim();$('#idea-count').textContent=`${rows.length} / ${state.ideas.length}`;
 $('#catalog-tree').innerHTML=categories.map((category,index)=>{
  const ideas=rows.filter(x=>x.category===category);if(!ideas.length)return '';
  const open=state.open.has(category)||query.length>0||state.type!=='all'||state.bank!=='all';
  return `<section class="tree-group color-${index}"><button class="group-toggle" data-category="${esc(category)}" aria-expanded="${open}"><span class="chevron ${open?'open':''}">›</span>${icon('folder')}<span>${esc(category)}</span><span class="group-count">${ideas.length}</span></button><div class="tree-items" ${open?'':'hidden'}>${ideas.map(x=>`<button class="idea-link ${x.id===state.id?'selected':''}" data-idea="${x.id}" ${x.id===state.id?'aria-current="true"':''}>${icon('file',15)}<span class="idea-link-main">${esc(x.title)}<small class="idea-bank">${esc(x.implementation?.bank||'Проектная идея')}</small></span>${state.compare.includes(x.id)?'<span class="compare-mark" aria-label="В сравнении">+</span>':''}</button>`).join('')}</div></section>`;
 }).join('')||'<p class="empty-state">Ничего не найдено.</p>';
 $('#compare-badge').textContent=state.compare.length;
}
function render(){
 if(!state.ideas.length)return;const workspace=$('#workspace'),scroll=workspace.scrollTop,focus=document.activeElement?.id,selection=document.activeElement?.selectionStart,open=[...workspace.querySelectorAll('details[open]')].map(x=>x.className).filter(Boolean);
 document.body.classList.toggle('home-mode',['home','changes','print','method'].includes(state.view));
 document.querySelectorAll('.topnav [data-view]').forEach(x=>x.classList.toggle('active',x.dataset.view===state.view||x.dataset.view==='home'&&state.view==='catalog'));
 if(state.view==='home')workspace.innerHTML=homeView(state.ideas,state,searchIndex);
 else if(state.view==='catalog')workspace.innerHTML=demo()?catalogView(current(),result(),state,demo()):`<div class="workspace-heading"><h1>${esc(current().title)}</h1></div><div class="empty-state large"><h2>${state.demoError?'Не удалось загрузить пример':'Загружаем данные проекта'}</h2><p>${esc(state.demoError||'Загружается только выбранная карточка.')}</p>${state.demoError?'<button class="button primary" data-retry-demo>Повторить загрузку проекта</button>':''}</div>`;
 else if(state.view==='compare')workspace.innerHTML=compareView(state.compare.map(id=>loader.cache.get(id)?.project||state.ideas.find(x=>x.id===id)).filter(Boolean),result);
 else if(state.view==='changes')workspace.innerHTML=changesView();
 else if(state.view==='print'&&demo())workspace.innerHTML=printView(current(),demo(),result(),state,state.printFull);
 else workspace.innerHTML=methodView(state.salary);
 if(state.scenarioError)workspace.insertAdjacentHTML('afterbegin',`<p class="calculation-warning" role="alert">${esc(state.scenarioError)}</p>`);
 workspace.scrollTop=scroll;for(const cls of open){const d=workspace.querySelector(`details.${cls}`);if(d)d.open=true}
 if(focus){const input=document.getElementById(focus);if(input){input.focus({preventScroll:true});if(typeof selection==='number')try{input.setSelectionRange(selection,selection)}catch{}}}
}
function home(push=true){++state.selection;state.view='home';state.id=null;state.tab='overview';if(push)history.pushState(null,'',root.href);meta();tree();render();$('#workspace').scrollTop=0;document.body.dataset.ready='true'}
async function select(id,historyMode='push'){
 if(!state.ideas.some(x=>x.id===id))return;const sequence=++state.selection;state.id=id;state.view='catalog';state.tab='overview';state.demoError='';state.scenarioError='';state.open.add(current().category);
 if(historyMode!=='none')history[historyMode==='replace'?'replaceState':'pushState'](null,'',projectURL(id));meta(current());tree();render();$('#workspace').scrollTop=0;$('#sidebar').classList.remove('mobile-open');$('#menu-toggle').setAttribute('aria-expanded','false');
 try{await loader.load(id);if(sequence!==state.selection)return;render();document.body.dataset.ready='true'}catch(e){if(sequence!==state.selection)return;state.demoError=e.message;render();document.body.dataset.ready='true'}
}
async function route(){
 const path=location.pathname.match(/\/projects\/([a-z0-9-]+)\/?$/)?.[1];let legacy;try{legacy=decodeURIComponent(location.hash.slice(1))}catch{}
 if(location.hash.startsWith('#s=')){
  try{const value=decodeScenario(location.hash.slice(3));if(path&&path!==value.id)throw Error('Ссылка и сценарий относятся к разным проектам.');await importScenario(value,false);return}catch(e){state.scenarioError=e.message;if(path&&state.ideas.some(i=>i.id===path)){await select(path,'none');state.scenarioError=e.message;render()}else{home(false);state.scenarioError=e.message;render()}return}
 }
 const id=state.ideas.some(i=>i.id===legacy)?legacy:path;if(state.ideas.some(i=>i.id===id))await select(id,legacy===id?'replace':'none');else home(false);
}
async function ensureIndex(){
 if(searchIndex.length)return;if(!indexPromise)indexPromise=fetch(new URL('data/search-index.json',root),{signal:AbortSignal.timeout(20000)}).then(r=>{if(!r.ok)throw Error('Индекс поиска недоступен');return r.json()}).then(data=>{searchIndex=data;tree();if(state.view==='home')render()}).catch(e=>{indexPromise=null;toast(e.message)});await indexPromise;
}
async function compare(id){if(state.compare.includes(id))state.compare=state.compare.filter(x=>x!==id);else if(state.compare.length<3)state.compare.push(id);else{toast('Можно сравнить до трёх идей');return}save();tree();render()}
function openBrief(){if(!demo())return;$('#project-name').value=current().title;$('#project-context').value='';$('#project-goal').value='';$('#brief-dialog').showModal()}
function brief(){return createBrief(current(),result(),{title:$('#project-name').value||current().title,context:$('#project-context').value,goal:$('#project-goal').value})+demoBrief(demo())+bankBrief(current(),result())}
function download(data,type,filename){const blob=new Blob([data],{type}),url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=filename;link.click();setTimeout(()=>URL.revokeObjectURL(url),2000)}
function scenario(){return scenarioFor(current(),result().settings,state.readiness[state.id]||[])}
async function importScenario(value,push=true){
 if(!state.ideas.some(i=>i.id===value.id))throw Error('Этого проекта нет в текущем каталоге.');
 const data=await loader.load(value.id),valid=validateScenario(value,data.project);state.settings[value.id]=valid.settings;state.readiness[value.id]=valid.readiness;save();await select(value.id,push?'push':'none');state.tab='economics';render();toast('Параметры сценария применены. Проверьте вводные расчёта.');
}
document.addEventListener('click',async event=>{
 const link=event.target.closest('a[data-project]');if(link&&!event.ctrlKey&&!event.metaKey&&!event.shiftKey&&event.button===0){event.preventDefault();await select(link.dataset.project);return}
 const brand=event.target.closest('.brand');if(brand){event.preventDefault();home();return}
 const b=event.target.closest('button');if(!b||!state.ideas.length)return;
 if(b.dataset.category){const c=b.dataset.category;state.open.has(c)?state.open.delete(c):state.open.add(c);tree()}
 if(b.dataset.idea)await select(b.dataset.idea);
 if(b.dataset.compare)await compare(b.dataset.compare);
 if(b.dataset.view){if(b.dataset.view==='home'||b.dataset.view==='catalog'){home();return}state.view=b.dataset.view;if(state.view==='compare')await Promise.all(state.compare.map(id=>loader.load(id).catch(e=>toast(e.message))));render();$('#workspace').scrollTop=0}
 if(b.dataset.tab){state.tab=b.dataset.tab;render();$('#workspace').scrollTop=0}
 if(b.hasAttribute('data-retry-demo'))await select(state.id,'none');
 if(b.dataset.volume){state.settings[state.id]={...result().settings,monthly:Number(b.dataset.volume)};save();render()}
 if(b.hasAttribute('data-brief'))openBrief();
 if(b.hasAttribute('data-demo-json')&&demo())download(JSON.stringify(demo(),null,2),'application/json;charset=utf-8',`specai-${state.id}-demo.json`);
 if(b.hasAttribute('data-csv')&&demo()){const a=demo().artifacts.find(a=>a.id===b.dataset.csv);if(a?.kind==='table')download(csvFor(a),'text/csv;charset=utf-8',`specai-${state.id}-${a.id}.csv`)}
 if(b.hasAttribute('data-share')){const url=projectURL(state.id)+'#s='+encodeScenario(scenario());try{await navigator.clipboard.writeText(url);toast('Ссылка с вашими настройками скопирована. Передавайте её только вместе с разрешёнными вводными.')}catch{download(url,'text/plain;charset=utf-8',`specai-${state.id}-link.txt`);toast('Ссылка с настройками сохранена в файл.')}}
 if(b.hasAttribute('data-scenario-export'))download(JSON.stringify(scenario(),null,2),'application/json;charset=utf-8',`specai-${state.id}-scenario.json`);
 if(b.hasAttribute('data-scenario-import'))$('#scenario-file').click();
 if(b.dataset.print){state.printFull=b.dataset.print==='full';state.view='print';render();$('#workspace').scrollTop=0}
 if(b.hasAttribute('data-browser-print'))window.print();
 if(b.hasAttribute('data-return-project')){state.view='catalog';render();$('#workspace').scrollTop=0}
 if(b.dataset.scroll)document.getElementById(b.dataset.scroll)?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'});
 if(b.dataset.task){state.task=state.task===b.dataset.task?'all':b.dataset.task;state.limit=24;render();document.getElementById('scenario-catalog')?.scrollIntoView({block:'start'})}
 if(b.hasAttribute('data-reset-filters')){Object.assign(state,{search:'',task:'all',data:'all',technology:'all',topic:'all',type:'all',bank:'all',limit:24});$('#search').value='';$('#implementation-filter').value='all';$('#bank-filter').value='all';tree();render()}
 if(b.hasAttribute('data-more')){state.limit+=24;render()}
});
document.addEventListener('input',event=>{
 if(event.target.id==='home-search'){state.search=event.target.value.slice(0,160);state.limit=24;$('#search').value=state.search;clearTimeout(searchTimer);searchTimer=setTimeout(()=>{tree();render();ensureIndex()},160);return}
 if(state.id)updateEconomy(event,current(),result(),settings=>{state.settings[state.id]=settings;save();return result()});
});
document.addEventListener('change',event=>{
 const field=event.target,key=field.dataset.param;if(key&&state.id){state.settings[state.id]=normalizeSettings({...result().settings,[key]:field.value},current());save();render()}
 if(field.dataset.filter){state[field.dataset.filter]=field.value;state.limit=24;tree();render()}
 if(field.hasAttribute('data-readiness')&&state.id){const rows=state.readiness[state.id]||Array(6).fill('unknown');rows[Number(field.dataset.readiness)]=field.value;state.readiness[state.id]=rows;save()}
});
$('#scenario-file').onchange=async event=>{const file=event.target.files?.[0];event.target.value='';if(!file)return;try{if(file.size>24000)throw Error('Файл сценария слишком большой. Нужен экспорт настроек, а не данные проекта.');await importScenario(parseScenario(await file.text()))}catch(e){state.scenarioError=e.message;render();toast(e.message)}};
$('#implementation-filter').onchange=event=>{state.type=event.target.value;if(state.type==='idea'){state.bank='all';$('#bank-filter').value='all'}$('#bank-filter').disabled=state.type==='idea';tree();if(state.view==='home')render()};
$('#bank-filter').onchange=event=>{state.bank=event.target.value;tree();if(state.view==='home')render()};
$('#search').oninput=event=>{state.search=event.target.value.slice(0,160);state.limit=24;tree();if(state.view==='home')render();ensureIndex()};
$('#theme-toggle').onclick=()=>{state.theme=state.theme==='light'?'dark':'light';save();theme()};
$('#menu-toggle').onclick=()=>{const open=$('#sidebar').classList.toggle('mobile-open');$('#menu-toggle').setAttribute('aria-expanded',String(open))};
$('#close-brief').onclick=()=>$('#brief-dialog').close();
$('#download-brief').onclick=()=>{download(brief(),'text/markdown;charset=utf-8',`specai-${state.id}.md`);toast('Brief сохранён')};
$('#copy-brief').onclick=async()=>{try{await navigator.clipboard.writeText(brief());toast('Brief скопирован')}catch{toast('Скачайте документ: копирование недоступно')}};
document.addEventListener('keydown',event=>{if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='k'){event.preventDefault();if(state.view==='home')$('#home-search').focus();else{$('#search').focus();$('#sidebar').classList.add('mobile-open');$('#menu-toggle').setAttribute('aria-expanded','true')}}if(event.key==='Escape'){$('#sidebar').classList.remove('mobile-open');$('#menu-toggle').setAttribute('aria-expanded','false')}});
window.addEventListener('hashchange',()=>{if(state.ideas.length)route()});window.addEventListener('popstate',()=>{if(state.ideas.length)route()});
theme();new ResizeObserver(([e])=>document.documentElement.style.setProperty('--header-height',e.target.getBoundingClientRect().height+'px')).observe($('.topbar'));
try{
 const signal=AbortSignal.timeout(20000),responses=await Promise.all([fetch(new URL('data/catalog.json',root),{signal}),fetch(new URL('data/salaries.json',root),{signal})]);if(responses.some(r=>!r.ok))throw Error('Не удалось загрузить каталог');[state.ideas,state.salary]=await Promise.all(responses.map(r=>r.json()));
 state.compare=state.compare.filter(id=>state.ideas.some(x=>x.id===id));$('#bank-filter').innerHTML='<option value="all">Все банки</option>'+[...new Set(state.ideas.map(x=>x.implementation?.bank).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ru')).map(bank=>`<option value="${esc(bank)}">${esc(bank)}</option>`).join('');
 $('.sidebar-intro').textContent=`100 сценариев: данные, ресурсы и стоимость. 70 — по публикациям банков.`;await route();
}catch(e){$('#workspace').innerHTML=`<div class="empty-state large"><h1>Не удалось открыть каталог</h1><p>${esc(e.message)}</p><button class="button primary" id="retry-load">Повторить</button></div>`;$('#retry-load').onclick=()=>location.reload();document.body.dataset.ready='true';console.error(e)}
