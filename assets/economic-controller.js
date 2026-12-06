import{normalizeSettings,num,compactMoney}from'./model.js';import{economicResults}from'./bank-views.js';
export function updateEconomy(event,idea,currentResult,apply){
 const field=event.target;if(!field.matches('[data-econ]'))return false;
 const key=field.dataset.econ;let value=field.type==='checkbox'?field.checked:field.value;
 if(field.hasAttribute('data-percent'))value=Number(value)/100;
 const raw={...currentResult.settings,[key]:value};if(key==='effectMode'&&value==='cash'&&raw.realizationRate===0)raw.realizationRate=.5;
 const settings=normalizeSettings(raw,idea),r=apply(settings),out=document.querySelector('.economic-results');if(out)out.innerHTML=economicResults(idea,r);
 document.querySelectorAll('[data-econ]').forEach(x=>{if(x===field)return;const v=r.settings[x.dataset.econ];if(x.type==='checkbox')x.checked=v;else{if(x.type==='range'&&Number(v)>Number(x.max))x.max=Number(v)*2;x.value=x.hasAttribute('data-percent')?v*100:v}});
 const values=document.querySelectorAll('.estimate-strip strong');if(values.length===4){values[0].textContent=num(r.settings.monthly)+' / мес.';values[1].textContent=r.resources.min.gpu?r.resources.min.gpu+' шт.':'Без GPU';values[2].textContent=num(r.team.min.fte,2)+' FTE';values[3].textContent=compactMoney(r.team.min.monthly)+' / мес.'}
 return true;
}
