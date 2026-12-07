export function dataUrl(name,base,version){
 const url=new URL('data/'+name,base);
 if(version)url.searchParams.set('v',version);
 return url;
}

export function createDemoLoader(base,fetcher=(...args)=>fetch(...args),version){
 const cache=new Map(),pending=new Map();
 return{cache,load(id){
  if(!/^[a-z0-9-]+$/.test(id))return Promise.reject(Error('Некорректный адрес проекта'));
  if(cache.has(id))return Promise.resolve(cache.get(id));if(pending.has(id))return pending.get(id);
  const task=(async()=>{const r=await fetcher(dataUrl(`demos/${id}.json`,base,version),{signal:AbortSignal.timeout(20000)});if(!r.ok)throw Error('Не удалось загрузить пример проекта');const d=await r.json();if(d.id!==id||!Array.isArray(d.stages)||!d.technical||!d.project||d.project.id!==id||!d.project.economics)throw Error('Данные примера повреждены');cache.set(id,d);return d})().finally(()=>pending.delete(id));pending.set(id,task);return task;
 }};
}
