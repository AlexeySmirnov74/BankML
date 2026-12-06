import {estimate,normalizeSettings,createBrief} from './model.js';
import {esc,icon,card,list,catalogView,plannerView,compareView,methodView} from './views.js';
const $=s=>document.querySelector(s);
let saved={};try{saved=JSON.parse(localStorage.getItem('specai-v1')||'{}')}catch{}
const state={ideas:[],salary:null,id:null,tab:'overview',view:'catalog',settings:saved.settings&&typeof saved.settings==='object'?saved.settings:{},compare:Array.isArray(saved.compare)?saved.compare.slice(0,3):[],theme:saved.theme==='dark'?'dark':'light',step:0,playing:false,open:new Set(),search:''};
const categories=['Клиенты','Операции','Риски','Корпоративный банк','Внутренние сервисы'];
let timer;
const current=()=>state.ideas.find(x=>x.id===state.id)||state.ideas[0];
const result=(idea=current())=>estimate(idea,state.salary,state.settings[idea.id]||{});
function save(){try{localStorage.setItem('specai-v1',JSON.stringify({settings:state.settings,compare:state.compare,theme:state.theme}))}catch{}}
function toast(text){$('#toast').textContent=text;$('#toast').classList.add('visible');setTimeout(()=>$('#toast').classList.remove('visible'),2800)}
function theme(){document.documentElement.dataset.theme=state.theme;$('#theme-toggle').textContent=state.theme==='dark'?'☀':'☾';$('#theme-toggle').setAttribute('aria-label',state.theme==='dark'?'Включить светлую тему':'Включить тёмную тему')}
function stop(){state.playing=false;clearInterval(timer)}
function tree(){
 const query=state.search.toLocaleLowerCase('ru');
 const filtered=state.ideas.filter(x=>[x.title,x.summary,x.category,...x.departments.map(d=>d.name)].join(' ').toLocaleLowerCase('ru').includes(query));
 $('#idea-count').textContent=`${filtered.length} / 30`;
 $('#catalog-tree').innerHTML=categories.map((category,index)=>{
  const ideas=filtered.filter(x=>x.category===category);if(!ideas.length)return '';
  const open=state.open.has(category)||query.length>0;
  return `<section class="tree-group color-${index}"><button class="group-toggle" data-category="${esc(category)}" aria-expanded="${open}"><span class="chevron ${open?'open':''}">›</span>${icon('folder')}<span>${esc(category)}</span><span class="group-count">${ideas.length}</span></button><div class="tree-items" ${open?'':'hidden'}>${ideas.map(x=>`<button class="idea-link ${x.id===state.id?'selected':''}" data-idea="${x.id}" ${x.id===state.id?'aria-current="true"':''}>${icon('file',15)}<span>${esc(x.title)}</span>${state.compare.includes(x.id)?'<span class="compare-mark" aria-label="В сравнении">+</span>':''}</button>`).join('')}</div></section>`;
 }).join('')||'<p class="empty-state">Ничего не найдено. Попробуйте «документы», «риски» или «DWH».</p>';
 $('#compare-badge').textContent=state.compare.length;
}
function render(){
 if(!state.ideas.length)return;
 const scroll=$('#workspace').scrollTop;
 const openDetails=[...document.querySelectorAll('#planner details[open]')].map(x=>x.className);
 document.querySelectorAll('.topnav [data-view]').forEach(x=>x.classList.toggle('active',x.dataset.view===state.view));
 if(state.view==='catalog'){const e=result();$('#workspace').innerHTML=catalogView(current(),e,state);$('#planner').innerHTML=plannerView(current(),e)}
 else if(state.view==='compare'){$('#workspace').innerHTML=compareView(state.compare.map(id=>state.ideas.find(x=>x.id===id)).filter(Boolean),result);$('#planner').innerHTML=card('Как выбрать первый проект',list(['Есть владелец и измеримая проблема.','Данные доступны и их можно использовать.','Результат проверяется на ограниченной выборке.','Ошибку можно заметить и исправить.']))}
 else{$('#workspace').innerHTML=methodView(state.salary);$('#planner').innerHTML=card('Как повысить точность',list(['Подготовить репрезентативную выборку.','Замерить длину документов и токенов.','Выбрать модель и целевое качество.','Провести нагрузочный тест.','Сверить оклады с грейдами банка.']),'tint-violet')}
 $('#workspace').scrollTop=scroll;
 for(const name of openDetails){const details=$(`#planner details.${name}`);if(details)details.open=true}
}
function select(id){if(!state.ideas.some(x=>x.id===id))return;state.id=id;state.view='catalog';state.step=0;stop();state.open.add(current().category);history.replaceState(null,'',`#${id}`);tree();render();$('#workspace').scrollTop=0;$('#sidebar').classList.remove('mobile-open');$('#menu-toggle').setAttribute('aria-expanded','false')}
function compare(id){if(state.compare.includes(id))state.compare=state.compare.filter(x=>x!==id);else if(state.compare.length<3)state.compare.push(id);else{toast('Можно сравнить до трёх идей');return}save();tree();render()}
function openBrief(){const idea=current();$('#project-name').value=idea.title;$('#project-context').value='';$('#project-goal').value='';$('#brief-dialog').showModal()}
function brief(){return createBrief(current(),result(),{title:$('#project-name').value||current().title,context:$('#project-context').value,goal:$('#project-goal').value})}

document.addEventListener('click',async event=>{
 const button=event.target.closest('button,[data-step]');if(!button)return;
 if(button.dataset.category){const c=button.dataset.category;state.open.has(c)?state.open.delete(c):state.open.add(c);tree()}
 if(button.dataset.idea)select(button.dataset.idea);
 if(button.dataset.compare)compare(button.dataset.compare);
 if(button.dataset.view){state.view=button.dataset.view;stop();render();$('#workspace').scrollTop=0}
 if(button.dataset.tab){state.tab=button.dataset.tab;stop();render()}
 if(button.hasAttribute('data-step')){state.step=Number(button.dataset.step);render()}
 if(button.hasAttribute('data-play')){if(state.playing)stop();else{state.playing=true;timer=setInterval(()=>{state.step=(state.step+1)%5;render()},4000)}render()}
 if(button.dataset.volume){state.settings[current().id]={...result().settings,monthly:Number(button.dataset.volume)};save();render()}
 if(button.hasAttribute('data-brief'))openBrief();
 if(button.hasAttribute('data-share')){try{await navigator.clipboard.writeText(`${location.origin}${location.pathname}#${current().id}`);toast('Ссылка на идею скопирована')}catch{toast('Ссылка на идею доступна в адресной строке')}}
});
document.addEventListener('change',event=>{const key=event.target.dataset.param;if(key){state.settings[current().id]=normalizeSettings({...result().settings,[key]:event.target.value},current());save();render()}});
$('#search').oninput=event=>{state.search=event.target.value;tree()};
$('#theme-toggle').onclick=()=>{state.theme=state.theme==='light'?'dark':'light';save();theme()};
$('#menu-toggle').onclick=()=>{const open=$('#sidebar').classList.toggle('mobile-open');$('#menu-toggle').setAttribute('aria-expanded',String(open))};
$('#close-brief').onclick=()=>$('#brief-dialog').close();
$('#download-brief').onclick=()=>{const blob=new Blob([brief()],{type:'text/markdown;charset=utf-8'}),url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=`specai-${current().id}.md`;link.click();setTimeout(()=>URL.revokeObjectURL(url),2000);toast('Brief сохранён в Markdown')};
$('#copy-brief').onclick=async()=>{try{await navigator.clipboard.writeText(brief());toast('Brief скопирован')}catch{toast('Копирование недоступно. Скачайте документ.')}};
document.addEventListener('keydown',event=>{if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='k'){event.preventDefault();$('#search').focus();$('#sidebar').classList.add('mobile-open');$('#menu-toggle').setAttribute('aria-expanded','true')}if(event.key==='Escape'){$('#sidebar').classList.remove('mobile-open');$('#menu-toggle').setAttribute('aria-expanded','false')}if(event.target.matches('g[data-step]')&&(event.key==='Enter'||event.key===' ')){event.preventDefault();event.target.dispatchEvent(new MouseEvent('click',{bubbles:true}))}});
window.addEventListener('hashchange',()=>{if(state.ideas.some(x=>x.id===location.hash.slice(1)))select(location.hash.slice(1))});
document.addEventListener('visibilitychange',()=>{if(document.hidden){stop();render()}});
theme();
try{
 const signal=AbortSignal.timeout(20000);
 const responses=await Promise.all([fetch(new URL('../data/ideas.json',import.meta.url),{signal}),fetch(new URL('../data/salaries.json',import.meta.url),{signal})]);
 if(responses.some(r=>!r.ok))throw new Error('Не удалось загрузить данные');
 [state.ideas,state.salary]=await Promise.all(responses.map(r=>r.json()));
 state.compare=state.compare.filter(id=>state.ideas.some(x=>x.id===id));
 state.id=state.ideas.some(x=>x.id===location.hash.slice(1))?location.hash.slice(1):state.ideas[0].id;
 state.open.add(current().category);tree();render();
}catch(error){$('#workspace').innerHTML=`<div class="empty-state large"><h1>Не удалось открыть каталог</h1><p>${esc(error.message)}. Обновите страницу или попробуйте позже.</p><button class="button primary" id="retry-load">Повторить</button></div>`;$('#retry-load').onclick=()=>location.reload();console.error(error)}
