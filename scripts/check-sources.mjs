import{readFile,writeFile,mkdir}from'node:fs/promises';
const ideas=JSON.parse(await readFile('data/ideas.json','utf8'));
const urls=[...new Set(ideas.flatMap(i=>[i.implementation?.sourceUrl,i.implementation?.conference?.url,i.implementation?.videoUrl]).filter(Boolean))];
const classify=status=>status>=200&&status<400?'available':status===404||status===410?'broken':status===401||status===403?'restricted':status===429?'rate-limited':status>=500?'temporary-failure':'needs-review';
export async function inspectSource(url,fetcher=fetch){
 if(!/^https:\/\//.test(url))return{url,status:'invalid-url',httpStatus:null};
 const request=method=>fetcher(url,{method,redirect:'follow',signal:AbortSignal.timeout(12000)});
 try{
  let response=await request('HEAD').catch(()=>null);
  if(!response||[401,403,404,405,410,429].includes(response.status)){
   response=await request('GET');
   await response.body?.cancel();
  }
  return{url,status:classify(response.status),httpStatus:response.status,finalUrl:response.url||url};
 }catch(e){
  const code=e.cause?.code||e.code||e.name;
  return{url,status:'unreachable',httpStatus:null,reason:/CERT|TLS|SSL/.test(String(code))?'Проверке мешает доверие сертификату в этой среде':/TIME|ABORT/i.test(String(code))?'Не получен ответ за время проверки':'Сетевое соединение из среды проверки не установлено'};
 }
}
export async function checkSources(list,concurrency=6,fetcher=fetch){const pending=[...list],results=[];await Promise.all(Array.from({length:Math.min(concurrency,list.length)},async()=>{while(pending.length){const url=pending.shift();results.push({...await inspectSource(url,fetcher),checkedAt:new Date().toISOString()});}}));return results.sort((a,b)=>a.url.localeCompare(b.url));}
if(process.argv[1]&&new URL(import.meta.url).pathname.endsWith(process.argv[1].replaceAll('\\','/').split('/').pop())){
 const results=await checkSources(urls),report={checkedAt:new Date().toISOString(),meaning:'HTTP availability only; not verification of the published facts',results};await mkdir('.local',{recursive:true});await writeFile('.local/source-health.json',JSON.stringify(report,null,2)+'\n');
 const counts={};for(const r of results)counts[r.status]=(counts[r.status]||0)+1;console.log(JSON.stringify({sources:urls.length,counts}));if(results.some(r=>r.status==='invalid-url'))process.exitCode=1;
}
