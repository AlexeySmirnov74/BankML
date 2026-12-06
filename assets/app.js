import{estimate,normalizeSettings,createBrief}from'./model.js';
import{esc,icon,catalogView,compareView,methodView}from'./views.js';
import{demoBrief,csvFor}from'./demo.js';import{bankBrief}from'./bank-views.js';import{updateEconomy}from'./economic-controller.js';import{createDemoLoader}from'./loader.js';
const $=s=>document.querySelector(s),root=new URL('../',import.meta.url),loader=createDemoLoader(root);
let saved={};try{saved=JSON.parse(localStorage.getItem('specai-v1')||'{}')}catch{}
const state={ideas:[],salary:null,id:null,tab:'overview',view:'catalog',settings:saved.settings&&typeof saved.settings==='object'?saved.settings:{},compare:Array.isArray(saved.compare)?saved.compare.slice(0,3):[],theme:saved.theme==='dark'?'dark':'light',open:new Set(),search:'',type:'all',bank:'all',demoError:'',selection:0};
const categories=['Клиенты','Операции','Риски','Корпоративный банк','Внутренние сервисы'];
const current=()=>loader.cache.get(state.id)?.project||state.ideas.find(x=>x.id===state.id)||state.ideas[0],demo=()=>loader.cache.get(state.id),result=(idea=current())=>estimate(loader.cache.get(idea.id)?.project||idea,state.salary,state.settings[idea.id]||{});
const projectURL=id=>new URL(`projects/${id}/`,root).href;
function save(){try{localStorage.setItem('specai-v1',JSON.stringify({settings:state.settings,compare:state.compare,theme:state.theme}))}catch{}}
function toast(text){$('#toast').textContent=text;$('#toast').classList.add('visible');setTimeout(()=>$('#toast').classList.remove('visible'),2800)}
function theme(){document.documentElement.dataset.theme=state.theme;$('#theme-toggle').textContent=state.theme==='dark'?'☀':'☾';$('#theme-toggle').setAttribute('aria-label',state.theme==='dark'?'Включить светлую тему':'Включить тёмную тему')}
function routeId(){let hash='';try{hash=decodeURIComponent(location.hash.slice(1))}catch{}const path=location.pathname.match(/\/projects\/([a-z0-9-]+)\/?$/)?.[1];return state.ideas.some(i=>i.id===hash)?hash:state.ideas.some(i=>i.id===path)?path:state.ideas[0].id}
function tree(){
 const query=state.search.toLocaleLowerCase('ru');const filtered=state.ideas.filter(x=>{const text=[x.title,x.summary,x.category,x.implementation?.bank||'',...x.departments.map(d=>d.name)].join(' ').toLocaleLowerCase('ru');return query.split(/\s+/).every(word=>text.includes(word))&&(state.type==='all'||(state.type==='production'?!!x.implementation:!x.implementation))&&(state.bank==='all'||x.implementation?.bank===state.bank)});
 $('#idea-count').textContent=`${filtered.length} / ${state.ideas.length}`;
 $('#catalog-tree').innerHTML=categories.map((category,index)=>{const ideas=filtered.filter(x=>x.category===category);if(!ideas.length)return '';const open=state.open.has(category)||query.length>0||state.type!=='all'||state.bank!=='all';return `<section class="tree-group color-${index}"><button class="group-toggle" data-category="${esc(category)}" aria-expanded="${open}"><span class="chevron ${open?'open':''}">›</span>${icon('folder')}<span>${esc(category)}</span><span class="group-count">${ideas.length}</span></button><div class="tree-items" ${open?'':'hidden'}>${ideas.map(x=>`<button class="idea-link ${x.id===state.id?'selected':''}" data-idea="${x.id}" ${x.id===state.id?'aria-current="true"':''}>${icon('file',15)}<span class="idea-link-main">${esc(x.title)}<small class="idea-bank">${esc(x.implementation?.bank||'Проектная идея')}</small></span>${state.compare.includes(x.id)?'<span class="compare-mark" aria-label="В сравнении">+</span>':''}</button>`).join('')}</div></section>`}).join('')||'<p class="empty-state">Ничего не найдено.</p>';
 $('#compare-badge').textContent=state.compare.length;
}
function render(){
 if(!state.ideas.length)return;const workspace=$('#workspace'),scroll=workspace.scrollTop,open=[...workspace.querySelectorAll('details[open]')].map(x=>x.className).filter(Boolean);
 document.querySelectorAll('.topnav [data-view]').forEach(x=>x.classList.toggle('active',x.dataset.view===state.view));
 if(state.view==='catalog')workspace.innerHTML=demo()?catalogView(current(),result(),state,demo()):`<div class="workspace-heading"><h1>${esc(current().title)}</h1></div><div class="empty-state large"><h2>${state.demoError?'Не удалось загрузить пример':'Загружаем данные проекта'}</h2><p>${esc(state.demoError||'Загружается только выбранная карточка.')}</p>${state.demoError?'<button class="button primary" data-retry-demo>Повторить загрузку проекта</button>':''}</div>`;
 else if(state.view==='compare')workspace.innerHTML=compareView(state.compare.map(id=>state.ideas.find(x=>x.id===id)).filter(Boolean),result);
 else workspace.innerHTML=methodView(state.salary);
 workspace.scrollTop=scroll;for(const cls of open){const d=workspace.querySelector(`details.${cls}`);if(d)d.open=true}
}
async function select(id,historyMode='push'){
 if(!state.ideas.some(x=>x.id===id))return;const sequence=++state.selection;state.id=id;state.view='catalog';state.demoError='';state.open.add(current().category);
 if(historyMode!=='none')history[historyMode==='replace'?'replaceState':'pushState'](null,'',projectURL(id));
 if(location.pathname.includes('/projects/')){document.title=current().title+' · SpecAI';document.querySelector('link[rel=canonical]')?.setAttribute('href',projectURL(id));for(const[key,value]of Object.entries({'og:title':document.title,'og:description':current().summary.slice(0,190),'og:url':projectURL(id),'og:image':new URL(`assets/social/${id}.png`,root).href}))document.querySelector(`meta[property="${key}"]`)?.setAttribute('content',value)}
 tree();render();$('#workspace').scrollTop=0;$('#sidebar').classList.remove('mobile-open');$('#menu-toggle').setAttribute('aria-expanded','false');
 try{await loader.load(id);if(sequence!==state.selection)return;render();document.body.dataset.ready='true'}catch(e){if(sequence!==state.selection)return;state.demoError=e.message;render();document.body.dataset.ready='true'}
}
function compare(id){if(state.compare.includes(id))state.compare=state.compare.filter(x=>x!==id);else if(state.compare.length<3)state.compare.push(id);else{toast('Можно сравнить до трёх идей');return}save();tree();render()}
function openBrief(){if(!demo())return;$('#project-name').value=current().title;$('#project-context').value='';$('#project-goal').value='';$('#brief-dialog').showModal()}
function brief(){return createBrief(current(),result(),{title:$('#project-name').value||current().title,context:$('#project-context').value,goal:$('#project-goal').value})+demoBrief(demo())+bankBrief(current(),result())}
function download(data,type,filename){const blob=new Blob([data],{type}),url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=filename;link.click();setTimeout(()=>URL.revokeObjectURL(url),2000)}
document.addEventListener('click',async event=>{
 const b=event.target.closest('button');if(!b||!state.ideas.length)return;
 if(b.dataset.category){const c=b.dataset.category;state.open.has(c)?state.open.delete(c):state.open.add(c);tree()}
 if(b.dataset.idea)await select(b.dataset.idea);
 if(b.dataset.compare)compare(b.dataset.compare);
 if(b.dataset.view){state.view=b.dataset.view;render();$('#workspace').scrollTop=0}
 if(b.dataset.tab){state.tab=b.dataset.tab;render();$('#workspace').scrollTop=0}
 if(b.hasAttribute('data-retry-demo'))await select(state.id,'none');
 if(b.dataset.volume){state.settings[state.id]={...result().settings,monthly:Number(b.dataset.volume)};save();render()}
 if(b.hasAttribute('data-brief'))openBrief();
 if(b.hasAttribute('data-demo-json')&&demo())download(JSON.stringify(demo(),null,2),'application/json;charset=utf-8',`specai-${state.id}-demo.json`);
 if(b.hasAttribute('data-csv')&&demo()){const a=demo().artifacts.find(a=>a.id===b.dataset.csv);if(a?.kind==='table')download(csvFor(a),'text/csv;charset=utf-8',`specai-${state.id}-${a.id}.csv`)}
 if(b.hasAttribute('data-share')){try{await navigator.clipboard.writeText(projectURL(state.id));toast('Ссылка на проект скопирована')}catch{toast('Ссылка на проект: '+projectURL(state.id))}}
});
document.addEventListener('input',event=>{if(state.id)updateEconomy(event,current(),result(),settings=>{state.settings[state.id]=settings;save();return result()})});
document.addEventListener('change',event=>{const key=event.target.dataset.param;if(key&&state.id){state.settings[state.id]=normalizeSettings({...result().settings,[key]:event.target.value},current());save();render()}});
$('#implementation-filter').onchange=event=>{state.type=event.target.value;if(state.type==='idea'){state.bank='all';$('#bank-filter').value='all'}$('#bank-filter').disabled=state.type==='idea';tree()};$('#bank-filter').onchange=event=>{state.bank=event.target.value;tree()};$('#search').oninput=event=>{state.search=event.target.value;tree()};
$('#theme-toggle').onclick=()=>{state.theme=state.theme==='light'?'dark':'light';save();theme()};$('#menu-toggle').onclick=()=>{const open=$('#sidebar').classList.toggle('mobile-open');$('#menu-toggle').setAttribute('aria-expanded',String(open))};
$('#close-brief').onclick=()=>$('#brief-dialog').close();$('#download-brief').onclick=()=>{download(brief(),'text/markdown;charset=utf-8',`specai-${state.id}.md`);toast('Brief сохранён')};$('#copy-brief').onclick=async()=>{try{await navigator.clipboard.writeText(brief());toast('Brief скопирован')}catch{toast('Скачайте документ: копирование недоступно')}};
document.addEventListener('keydown',event=>{if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='k'){event.preventDefault();$('#search').focus();$('#sidebar').classList.add('mobile-open');$('#menu-toggle').setAttribute('aria-expanded','true')}if(event.key==='Escape'){$('#sidebar').classList.remove('mobile-open');$('#menu-toggle').setAttribute('aria-expanded','false')}});
window.addEventListener('hashchange',()=>{if(state.ideas.length)select(routeId(),'replace')});window.addEventListener('popstate',()=>{if(state.ideas.length)select(routeId(),'none')});
theme();new ResizeObserver(([e])=>document.documentElement.style.setProperty('--header-height',e.target.getBoundingClientRect().height+'px')).observe($('.topbar'));
try{
 const signal=AbortSignal.timeout(20000),responses=await Promise.all([fetch(new URL('data/catalog.json',root),{signal}),fetch(new URL('data/salaries.json',root),{signal})]);if(responses.some(r=>!r.ok))throw Error('Не удалось загрузить каталог');[state.ideas,state.salary]=await Promise.all(responses.map(r=>r.json()));
 state.compare=state.compare.filter(id=>state.ideas.some(x=>x.id===id));$('#bank-filter').innerHTML='<option value="all">Все банки</option>'+[...new Set(state.ideas.map(x=>x.implementation?.bank).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ru')).map(bank=>`<option value="${esc(bank)}">${esc(bank)}</option>`).join('');
 $('.sidebar-intro').textContent=`${state.ideas.length} банковских Business Case; ${state.ideas.filter(x=>x.implementation).length} опубликованных кейсов.`;await select(routeId(),location.hash?'replace':'none');
}catch(e){$('#workspace').innerHTML=`<div class="empty-state large"><h1>Не удалось открыть каталог</h1><p>${esc(e.message)}</p><button class="button primary" id="retry-load">Повторить</button></div>`;$('#retry-load').onclick=()=>location.reload();document.body.dataset.ready='true';console.error(e)}
