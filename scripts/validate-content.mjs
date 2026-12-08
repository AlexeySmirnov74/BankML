import{readFile}from'node:fs/promises';
import{validateProjectContracts}from'./project-contracts.mjs';
import{validateDiscoveryComparisons}from'./validate-discovery-comparisons.mjs';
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

export async function validateContent(inputIdeas, inputContracts){
 const read=async file=>JSON.parse(await readFile(file,'utf8'));
 const ideas=inputIdeas??await read('data/ideas.json');
 const contracts=inputContracts??await read('data/project-contracts.json');
 await validateIdeasSchema(ideas);
 const bankCases=ideas.filter(i=>i.implementation).length;
 require(ideas.length-bankCases===30&&bankCases>=70,'Missing original catalogue entries');
 validateProjectContracts(ideas,contracts);
 validateDiscoveryComparisons(ideas,contracts);
 const projects=Object.values(contracts);
 return {projects:projects.length,stages:projects.reduce((sum,d)=>sum+d.stages.length,0),
  datasets:projects.reduce((sum,d)=>sum+d.artifacts.length,0)};
}
