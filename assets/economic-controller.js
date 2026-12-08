import{normalizeSettings,num}from'./model.js';import{economicResults}from'./bank-views.js';
import{staffingView,staffingStrip}from'./views.js';
import{updateProjectBudgetPreview}from'./project-budget-view.js';
export function updateEconomy(event,idea,currentResult,apply){
 const field=event.target;if(!field.matches('[data-econ]'))return false;
 const key=field.dataset.econ;let value=field.type==='checkbox'?field.checked:field.value;
 if(field.hasAttribute('data-percent'))value=Number(value)/100;
 const raw={...currentResult.settings,[key]:value};if(key==='effectMode'&&value==='cash'&&raw.realizationRate===0)raw.realizationRate=.5;
 const settings=normalizeSettings(raw,idea),r=apply(settings),out=document.querySelector('.economic-results');
 if(out){
  const open=[...out.querySelectorAll('details')].map(detail=>detail.open);
  out.innerHTML=economicResults(idea,r);
  out.querySelectorAll('details').forEach((detail,index)=>{detail.open=open[index]??detail.open;});
 }
 const staffing=document.querySelector('[data-staffing]');
 if(staffing){
  const open=[...staffing.querySelectorAll('details')].map(detail=>detail.open);
  staffing.outerHTML=staffingView(r);
  document.querySelectorAll('[data-staffing] details').forEach((detail,index)=>{detail.open=open[index]??detail.open;});
 }
 document.querySelectorAll('[data-econ]').forEach(x=>{if(x===field)return;const v=r.settings[x.dataset.econ];if(x.type==='checkbox')x.checked=v;else{if(x.type==='range'&&Number(v)>Number(x.max))x.max=Number(v)*2;x.value=x.hasAttribute('data-percent')?v*100:v}});
 updateProjectBudgetPreview(document.querySelector('.project-budget-preview'),idea,r);
 const values=document.querySelectorAll('.estimate-strip strong');if(values.length===4){const staffing=staffingStrip(r);values[0].textContent=num(r.settings.monthly)+' / мес.';values[1].textContent=r.resources.min.gpu?r.resources.min.gpu+' шт.':'Без GPU';values[2].textContent=staffing.team;values[3].textContent=staffing.gross}
 return true;
}
