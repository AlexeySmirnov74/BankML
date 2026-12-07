import{readFile,access}from'node:fs/promises';import{artifactSchema}from'../assets/demo.js';
import Ajv2020 from'ajv/dist/2020.js';
import {isVideoSource} from '../assets/source-video.js';
const require=(value,message)=>{if(!value)throw Error(message)};

function isDate(value){
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
 const date=new Date(value+'T00:00:00Z');
 return Number.isFinite(date.valueOf())&&date.toISOString().slice(0,10)===value;
}

function isSourceLink(value){
 const url=URL.canParse(value)?new URL(value):null;
 return url?.protocol==='https:'&&!url.username&&!url.password&&!url.hostname.includes('github')?url:null;
}

function validatePublication({id,implementation,attribution}){
 const {bank,sourceTitle,sourcePublisher,sourceUrl,evidence,checkedAt,publishedAt,conference,videoUrl}=implementation;
 require(bank.trim().length>1&&evidence.trim().length>35,'Missing evidence of use '+id);
 require(sourceTitle?.trim().length>8&&sourcePublisher?.trim().length>1,'Missing publication metadata '+id);
 const url=isSourceLink(sourceUrl);
 require(url&&(url.pathname!=='/'||url.search||url.hash),'Missing exact HTTPS publication '+id);
 require(isDate(checkedAt),'Missing verification date '+id);
 if(publishedAt!=null)require(isDate(publishedAt)&&publishedAt<=checkedAt,'Invalid publication date '+id);
 if(conference)require(conference.name.trim().length>1&&conference.year<=Number(checkedAt.slice(0,4)),'Invalid conference details '+id);
 if(conference?.url)require(isSourceLink(conference.url),'Invalid HTTPS conference link '+id);
 if(videoUrl)require(isVideoSource(videoUrl),'Invalid recording link '+id);
 require(attribution.public_source.url===sourceUrl&&attribution.public_source.title===sourceTitle&&
  attribution.public_source.kind==='bank-publication','Publication attribution changed '+id);
}

export async function validateIdeasSchema(ideas){
 const schema=JSON.parse(await readFile('data/ideas.schema.json','utf8'));
 const ajv=new Ajv2020({allErrors:true,strict:false}),check=ajv.compile(schema);
 if(!check(ideas))throw Error('ideas.schema.json: '+ajv.errorsText(check.errors,{separator:'; '}));
 for(const i of ideas){
  const presets=i.architecture_ru.hardware_presets;
  require(new Set(i.action_plan_6w.map(w=>w.week)).size===6,'Missing launch week '+i.id);
  require(new Set(presets.map(p=>p.id)).size===3,'Missing hardware level '+i.id);
  require(presets.every(p=>p.gpu_min<=p.gpu_max),'Invalid GPU range '+i.id);
  require(presets.find(p=>p.id==='minimal').gpu_max===0,'CPU-only preset has GPU '+i.id);
  if(i.implementation)validatePublication(i);
 }
 return true;
}

export async function validateContent(){
 const ideas=JSON.parse(await readFile('data/ideas.json','utf8')),demos=JSON.parse(await readFile('data/demos.json','utf8'));
 await validateIdeasSchema(ideas);
 const demoById=new Map(demos.map(d=>[d.id,d]));
 const bankCases=ideas.filter(i=>i.implementation).length;
 require(ideas.length-bankCases===30&&bankCases>=70,'Missing original catalogue entries');
 require(ideas.length===demos.length,'Expected one demo per project');
 require(new Set(ideas.map(i=>i.id)).size===ideas.length,'Duplicate project');
 require(demoById.size===demos.length,'Duplicate demo');
 for(const i of ideas){const d=demoById.get(i.id);require(d,'Missing '+i.id);require(d.provenance==='synthetic','Missing provenance '+i.id);require(JSON.stringify(i.architecture)===JSON.stringify(d.stages.map(s=>s.description)),'Architecture mismatch '+i.id);
  const ids=d.artifacts.map(a=>a.id);require(new Set(ids).size===ids.length,'Duplicate dataset '+i.id);
  for(const s of d.stages){require(ids.includes(s.output)&&s.inputs.length&&s.inputs.every(id=>ids.includes(id)),'Broken stage '+i.id);require(!s.inputs.includes(s.output),'Stage does not transform data '+i.id);require(s.check&&s.exception&&s.actor,'Missing checks '+i.id)}
  for(const a of d.artifacts.filter(a=>a.kind==='table')){const schema=artifactSchema(a);require(a.rows.length&&a.columns.length,'Empty dataset '+i.id);for(const r of a.rows)for(const[k,v]of Object.entries(r)){const p=schema.properties[k],type=v===null?'null':typeof v;require(p&&[p.type].flat().includes(type),'Invalid type '+i.id+'/'+a.id+'/'+k);if(p.enum)require(p.enum.includes(v),'Invalid enum '+i.id+'/'+a.id);if(typeof v==='number'){require(Number.isFinite(v),'Nonfinite number');if(p.minimum!==undefined)require(v>=p.minimum,'Below bound');if(p.maximum!==undefined)require(v<=p.maximum,'Above bound')}if(typeof v==='string'&&p.maxLength)require(v.length<=p.maxLength,'Text too long')}}
  require(ids.includes(d.result)&&d.technical.tests.length>=6&&d.technical.controls.length>=7,'Incomplete design '+i.id);
  for(const key of ['input','output'])require(d.technical.schemas[key].additionalProperties===false,'Open contract '+i.id);
  for(const m of d.metrics)require(Number.isFinite(m.value)&&m.kind==='illustrative'&&m.formula&&m.method,'Unmarked metric '+i.id);
  if(d.family==='ML-регрессия'){const target=d.artifacts.find(a=>a.id==='model').rows[0].target;require(!d.artifacts.find(a=>a.id==='features').columns.some(c=>c.key===target),'Target leaks into features '+i.id)}
  const diagramPath=`assets/processes/${i.id}`;
  require(d.diagram.desktop===diagramPath+'.svg'&&d.diagram.mobile===diagramPath+'-mobile.svg','Invalid diagram paths '+i.id);
  await Promise.all([access(d.diagram.desktop),access(d.diagram.mobile)]);
 }
 return {projects:demos.length,stages:demos.reduce((s,d)=>s+d.stages.length,0),datasets:demos.reduce((s,d)=>s+d.artifacts.length,0),diagrams:demos.length*2};
}
