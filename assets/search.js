import{fold,searchTerms,prepareText,termMatch}from'./morphology.js';export{fold};
import{hasVideoSource}from'./source-video.js';
import{discoveryPublished}from'./discovery-published.js';
const cache=new WeakMap();
export function hasPublishedMeasurement(idea){
 return Boolean(idea.implementation && discoveryPublished[idea.id]?.measurement);
}
function sectionsFor(i,index){
 const {implementation}=i;
 const source=index?.sections||[
  {label:'Название и задача',weight:8,text:[i.title,i.summary,i.category,implementation?.bank,...(i.departments||[]).map(d=>d.name),i.guide?.family,...(i.guide?.technologies||[]),i.workload?.kind==='audio'?'ASR транскрибация транскрипция распознавание речи расшифровка аудио':''].join(' ')},
  ...(implementation?.conference?[{label:'Материалы мероприятия',weight:3,text:[implementation.conference.name,implementation.conference.year,implementation.sourceTitle].join(' ')}]:[])
 ];
 const key=index||i;let prepared=cache.get(key);
 if(!prepared){prepared=source.map(s=>({...s,prepared:prepareText(s.text)}));cache.set(key,prepared);}
 return prepared;
}
export function searchCatalog(ideas,query='',filters={},index=[]){
 const terms=searchTerms(query),byId=new Map(index.map(e=>[e.id,e]));
 return ideas.flatMap(i=>{
  if(filters.type==='production'&&!i.implementation||filters.type==='idea'&&i.implementation||filters.bank&&filters.bank!=='all'&&i.implementation?.bank!==filters.bank)return[];
  if(filters.type==='conference'&&!i.implementation?.conference)return[];
  if(filters.type==='video'&&!hasVideoSource(i.implementation))return[];
  if((filters.status==='production'||filters.status==='pilot')&&i.implementation?.status!==filters.status)return[];
  if(filters.measure==='published'&&!hasPublishedMeasurement(i))return[];
  for(const [key,field]of[['task','task'],['data','dataKinds'],['technology','technologies'],['topic','topics']]){const v=filters[key];if(v&&v!=='all'&&!(Array.isArray(i.guide?.[field])?i.guide[field].includes(v):i.guide?.[field]===v))return[];}
  if(!terms.length)return[{idea:i,score:0,match:null}];const sections=sectionsFor(i,byId.get(i.id));if(!terms.every(t=>sections.some(s=>termMatch(t,s.prepared))))return[];
  const scored=sections.map(s=>({...s,score:terms.reduce((n,t)=>n+termMatch(t,s.prepared),0)*s.weight})).sort((a,b)=>b.score-a.score),best=scored[0];
  const exact=terms.map(t=>best.prepared.text.indexOf(t.word)).filter(n=>n>=0),stemAt=terms.map(t=>best.prepared.text.indexOf(t.stem)).filter(n=>n>=0),at=Math.max(0,Math.min(...(exact.length?exact:stemAt.length?stemAt:[0]))-60);
  return[{idea:i,score:scored.reduce((n,s)=>n+s.score,0),match:{label:best.label,tab:best.tab||'overview',text:(at?'…':'')+best.text.slice(at,at+190)+(best.text.length>at+190?'…':'')}}];
 }).sort((a,b)=>b.score-a.score);
}
