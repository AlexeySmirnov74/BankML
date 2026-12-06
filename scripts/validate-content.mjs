import{readFile,access}from'node:fs/promises';import{artifactSchema}from'../assets/demo.js';
const require=(value,message)=>{if(!value)throw Error(message)};
export async function validateContent(){
 const ideas=JSON.parse(await readFile('data/ideas.json','utf8')),demos=JSON.parse(await readFile('data/demos.json','utf8'));
 require(ideas.length===100&&demos.length===100,'Expected 100 projects');require(new Set(demos.map(d=>d.id)).size===100,'Duplicate demo');
 for(const i of ideas){const d=demos.find(d=>d.id===i.id);require(d,'Missing '+i.id);require(d.provenance==='synthetic','Missing provenance '+i.id);require(JSON.stringify(i.architecture)===JSON.stringify(d.stages.map(s=>s.description)),'Architecture mismatch '+i.id);
  const ids=d.artifacts.map(a=>a.id);require(new Set(ids).size===ids.length,'Duplicate dataset '+i.id);
  for(const s of d.stages){require(ids.includes(s.output)&&s.inputs.length&&s.inputs.every(id=>ids.includes(id)),'Broken stage '+i.id);require(!s.inputs.includes(s.output),'Stage does not transform data '+i.id);require(s.check&&s.exception&&s.actor,'Missing checks '+i.id)}
  for(const a of d.artifacts.filter(a=>a.kind==='table')){const schema=artifactSchema(a);require(a.rows.length&&a.columns.length,'Empty dataset '+i.id);for(const r of a.rows)for(const[k,v]of Object.entries(r)){const p=schema.properties[k],type=v===null?'null':typeof v;require(p&&[p.type].flat().includes(type),'Invalid type '+i.id+'/'+a.id+'/'+k);if(p.enum)require(p.enum.includes(v),'Invalid enum '+i.id+'/'+a.id);if(typeof v==='number'){require(Number.isFinite(v),'Nonfinite number');if(p.minimum!==undefined)require(v>=p.minimum,'Below bound');if(p.maximum!==undefined)require(v<=p.maximum,'Above bound')}if(typeof v==='string'&&p.maxLength)require(v.length<=p.maxLength,'Text too long')}}
  require(ids.includes(d.result)&&d.technical.tests.length>=6&&d.technical.controls.length>=7,'Incomplete design '+i.id);
  for(const key of ['input','output'])require(d.technical.schemas[key].additionalProperties===false,'Open contract '+i.id);
  for(const m of d.metrics)require(Number.isFinite(m.value)&&m.kind==='illustrative'&&m.formula&&m.method,'Unmarked metric '+i.id);
  if(d.family==='ML-регрессия'){const target=d.artifacts.find(a=>a.id==='model').rows[0].target;require(!d.artifacts.find(a=>a.id==='features').columns.some(c=>c.key===target),'Target leaks into features '+i.id)}
  await Promise.all([access(d.diagram.desktop),access(d.diagram.mobile)]);
 }
 return {projects:demos.length,stages:demos.reduce((s,d)=>s+d.stages.length,0),datasets:demos.reduce((s,d)=>s+d.artifacts.length,0),diagrams:demos.length*2};
}
