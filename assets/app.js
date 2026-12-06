import {estimate,normalizeSettings,createBrief} from './model.js';
import {esc,icon,card,list,catalogView,plannerView,compareView,methodView} from './views.js';
import {demoBrief,csvFor} from './demo.js';
const $=s=>document.querySelector(s);
let saved={};try{saved=JSON.parse(localStorage.getItem('specai-v1')||'{}')}catch{}
const state={ideas:[],demos:[],salary:null,id:null,tab:'overview',view:'catalog',settings:saved.settings&&typeof saved.settings==='object'?saved.settings:{},compare:Array.isArray(saved.compare)?saved.compare.slice(0,3):[],theme:saved.theme==='dark'?'dark':'light',open:new Set(),search:'',type:'all',bank:'all'};
const categories=['Клиенты','Операции','Риски','Корпоративный банк','Внутренние сервисы'];
const current=()=>state.ideas.find(x=>x.id===state.id)||state.ideas[0];
const demo=()=>state.demos.find(d=>d.id===current().id);
const result=(idea=current())=>estimate(idea,state.salary,state.settings[idea.id]||{});
function save(){try{localStorage.setItem('specai-v1',JSON.stringify({settings:state.settings,compare:state.compare,theme:state.theme}))}catch{}}
function toast(text){$('#toast').textContent=text;$('#toast').classList.add('visible');setTimeout(()=>$('#toast').classList.remove('visible'),2800)}
function theme(){document.documentElement.dataset.theme=state.theme;$('#theme-toggle').textContent=state.theme==='dark'?'☀':'☾';$('#theme-toggle').setAttribute('aria-label',state.theme==='dark'?'Включить светлую тему':'Включить тёмную тему')}
function tree(){
 const query=state.search.toLocaleLowerCase('ru');
 const filtered=state.ideas.filter(x=>{
  const haystack=[x.title,x.summary,x.category,x.implementation?.bank||'',...x.departments.map(d=>d.name)].join(' ').toLocaleLowerCase('ru');
  return query.split(/\s+/).every(word=>haystack.includes(word))&&(state.type==='all'||(state.type==='production'?!!x.implementation:!x.implementation))&&(state.bank==='all'||x.implementation?.bank===state.bank);
 });
 $('#idea-count').textContent=`${filtered.length} / ${state.ideas.length}`;
 $('#catalog-tree').innerHTML=categories.map((category,index)=>{
  const ideas=filtered.filter(x=>x.category===category);if(!ideas.length)return '';
  const open=state.open.has(category)||query.length>0||state.type!=='all'||state.bank!=='all';
  return `<section class="tree-group color-${index}"><button class="group-toggle" data-category="${esc(category)}" aria-expanded="${open}"><span class="chevron ${open?'open':''}">›</span>${icon('folder')}<span>${esc(category)}</span><span class="group-count">${ideas.length}</span></button><div class="tree-items" ${open?'':'hidden'}>${ideas.map(x=>`<button class="idea-link ${x.id===state.id?'selected':''}" data-idea="${x.id}" ${x.id===state.id?'aria-current="true"':''}>${icon('file',15)}<span class="idea-link-main">${esc(x.title)}<small class="idea-bank">${esc(x.implementation?.bank||'Проектная идея')}</small></span>${state.compare.includes(x.id)?'<span class="compare-mark" aria-label="В сравнении">+</span>':''}</button>`).join('')}</div></section>`;
 }).join('')||'<p class="empty-state">Ничего не найдено. Попробуйте «документы», «риски» или «DWH».</p>';
 $('#compare-badge').textContent=state.compare.length;
}
function render(){
 if(!state.ideas.length)return;
 const scroll=$('#workspace').scrollTop;
 const openDetails=[...document.querySelectorAll('#workspace details[open]')].map(x=>x.className).filter(Boolean);
 document.querySelectorAll('.topnav [data-view]').forEach(x=>x.classList.toggle('active',x.dataset.view===state.view));
 if(state.view==='catalog')$('#workspace').innerHTML=catalogView(current(),result(),state,demo());
 else if(state.view==='compare')$('#workspace').innerHTML=compareView(state.compare.map(id=>state.ideas.find(x=>x.id===id)).filter(Boolean),result);
 else $('#workspace').innerHTML=methodView(state.salary);
 $('#workspace').scrollTop=scroll;
 for(const name of openDetails){const details=$(`#workspace details.${name}`);if(details)details.open=true}
}
function select(id){if(!state.ideas.some(x=>x.id===id))return;state.id=id;state.view='catalog';state.open.add(current().category);history.replaceState(null,'',`#${id}`);tree();render();$('#workspace').scrollTop=0;$('#sidebar').classList.remove('mobile-open');$('#menu-toggle').setAttribute('aria-expanded','false')}
function compare(id){if(state.compare.includes(id))state.compare=state.compare.filter(x=>x!==id);else if(state.compare.length<3)state.compare.push(id);else{toast('Можно сравнить до трёх идей');return}save();tree();render()}
function openBrief(){const idea=current();$('#project-name').value=idea.title;$('#project-context').value='';$('#project-goal').value='';$('#brief-dialog').showModal()}
function brief(){return createBrief(current(),result(),{title:$('#project-name').value||current().title,context:$('#project-context').value,goal:$('#project-goal').value})+demoBrief(demo())}
function download(data,type,filename){const blob=new Blob([data],{type}),url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=filename;link.click();setTimeout(()=>URL.revokeObjectURL(url),2000)}
document.addEventListener('click',async event=>{
 const button=event.target.closest('button');if(!button)return;
 if(button.dataset.category){const c=button.dataset.category;state.open.has(c)?state.open.delete(c):state.open.add(c);tree()}
 if(button.dataset.idea)select(button.dataset.idea);
 if(button.dataset.compare)compare(button.dataset.compare);
 if(button.dataset.view){state.view=button.dataset.view;render();$('#workspace').scrollTop=0}
 if(button.dataset.tab){state.tab=button.dataset.tab;render();$('#workspace').scrollTop=0}
 if(button.dataset.volume){state.settings[current().id]={...result().settings,monthly:Number(button.dataset.volume)};save();render()}
 if(button.hasAttribute('data-brief'))openBrief();
 if(button.hasAttribute('data-demo-json'))download(JSON.stringify(demo(),null,2),'application/json;charset=utf-8',`specai-${current().id}-demo.json`);
 if(button.hasAttribute('data-csv')){const a=demo().artifacts.find(a=>a.id===button.dataset.csv);if(a?.kind==='table')download(csvFor(a),'text/csv;charset=utf-8',`specai-${current().id}-${a.id}.csv`)}
 if(button.hasAttribute('data-share')){try{await navigator.clipboard.writeText(`${location.origin}${location.pathname}#${current().id}`);toast('Ссылка на идею скопирована')}catch{toast('Ссылка на идею доступна в адресной строке')}}
});
document.addEventListener('change',event=>{const key=event.target.dataset.param;if(key){state.settings[current().id]=normalizeSettings({...result().settings,[key]:event.target.value},current());save();render()}});
$('#implementation-filter').onchange=event=>{state.type=event.target.value;if(state.type==='idea'){state.bank='all';$('#bank-filter').value='all'}$('#bank-filter').disabled=state.type==='idea';tree()};
$('#bank-filter').onchange=event=>{state.bank=event.target.value;tree()};
$('#search').oninput=event=>{state.search=event.target.value;tree()};
$('#theme-toggle').onclick=()=>{state.theme=state.theme==='light'?'dark':'light';save();theme()};
$('#menu-toggle').onclick=()=>{const open=$('#sidebar').classList.toggle('mobile-open');$('#menu-toggle').setAttribute('aria-expanded',String(open))};
$('#close-brief').onclick=()=>$('#brief-dialog').close();
$('#download-brief').onclick=()=>{download(brief(),'text/markdown;charset=utf-8',`specai-${current().id}.md`);toast('Brief сохранён в Markdown')};
$('#copy-brief').onclick=async()=>{try{await navigator.clipboard.writeText(brief());toast('Brief скопирован')}catch{toast('Копирование недоступно. Скачайте документ.')}};
document.addEventListener('keydown',event=>{if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='k'){event.preventDefault();$('#search').focus();$('#sidebar').classList.add('mobile-open');$('#menu-toggle').setAttribute('aria-expanded','true')}if(event.key==='Escape'){$('#sidebar').classList.remove('mobile-open');$('#menu-toggle').setAttribute('aria-expanded','false')}});
window.addEventListener('hashchange',()=>{if(state.ideas.some(x=>x.id===location.hash.slice(1)))select(location.hash.slice(1))});
theme();
new ResizeObserver(([entry])=>document.documentElement.style.setProperty('--header-height',entry.target.getBoundingClientRect().height+'px')).observe($('.topbar'));
try{
 const signal=AbortSignal.timeout(20000);
 const responses=await Promise.all([fetch(new URL('../data/ideas.json',import.meta.url),{signal}),fetch(new URL('../data/salaries.json',import.meta.url),{signal}),fetch(new URL('../data/demos.json',import.meta.url),{signal})]);
 if(responses.some(r=>!r.ok))throw new Error('Не удалось загрузить данные');
 [state.ideas,state.salary,state.demos]=await Promise.all(responses.map(r=>r.json()));
 if(state.demos.length!==state.ideas.length||state.ideas.some(i=>!state.demos.some(d=>d.id===i.id)))throw new Error('Не все проекты имеют демонстрационные данные');
 state.compare=state.compare.filter(id=>state.ideas.some(x=>x.id===id));
 $('#bank-filter').innerHTML='<option value="all">Все банки</option>'+[...new Set(state.ideas.map(x=>x.implementation?.bank).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ru')).map(bank=>`<option value="${esc(bank)}">${esc(bank)}</option>`).join('');
 $('.sidebar-intro').textContent=`${state.ideas.length} проектов на примерах; ${state.ideas.filter(x=>x.implementation).length} опубликованных кейсов банков.`;
 state.id=state.ideas.some(x=>x.id===location.hash.slice(1))?location.hash.slice(1):state.ideas[0].id;
 state.open.add(current().category);tree();render();
}catch(error){$('#workspace').innerHTML=`<div class="empty-state large"><h1>Не удалось открыть каталог</h1><p>${esc(error.message)}. Обновите страницу или попробуйте позже.</p><button class="button primary" id="retry-load">Повторить</button></div>`;$('#retry-load').onclick=()=>location.reload();console.error(error)}
