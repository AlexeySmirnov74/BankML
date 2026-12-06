export const fold=s=>String(s??'').toLocaleLowerCase('ru').replaceAll('ё','е');
const stop=new Set(['и','в','на','для','по','с','из','к','как','что','это']);
export function searchCatalog(ideas,query='',filters={},index=[]){
 const terms=fold(query).trim().split(/\s+/).filter(t=>t&&!stop.has(t)).slice(0,12),byId=new Map(index.map(e=>[e.id,e]));
 return ideas.flatMap(i=>{
  if(filters.type==='production'&&!i.implementation||filters.type==='idea'&&i.implementation||filters.bank&&filters.bank!=='all'&&i.implementation?.bank!==filters.bank)return[];
  for(const [key,field]of[['task','task'],['data','dataKinds'],['technology','technologies'],['topic','topics']]){const v=filters[key];if(v&&v!=='all'&&!(Array.isArray(i.guide?.[field])?i.guide[field].includes(v):i.guide?.[field]===v))return[];}
  const sections=byId.get(i.id)?.sections||[{label:'Название и задача',weight:8,text:[i.title,i.summary,i.category,i.implementation?.bank,...(i.departments||[]).map(d=>d.name)].join(' ')}];
  if(!terms.length)return[{idea:i,score:0,match:null}];
  const texts=sections.map(s=>fold(s.text));if(!terms.every(t=>texts.some(s=>s.includes(t))))return[];
  const scored=sections.map((s,n)=>({...s,score:terms.filter(t=>texts[n].includes(t)).length*s.weight})).sort((a,b)=>b.score-a.score);
  const best=scored[0],at=Math.max(0,terms.map(t=>fold(best.text).indexOf(t)).filter(n=>n>=0).sort((a,b)=>a-b)[0]-60);
  return[{idea:i,score:scored.reduce((n,s)=>n+s.score,0),match:{label:best.label,text:(at?'…':'')+best.text.slice(at,at+190)+(best.text.length>at+190?'…':'')}}];
 }).sort((a,b)=>b.score-a.score);
}
