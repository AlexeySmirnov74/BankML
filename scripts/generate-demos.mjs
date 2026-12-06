import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {core} from './demo-core.mjs';import {major} from './demo-banks-major.mjs';import {other} from './demo-banks-other.mjs';
import {refine} from './demo-refinements.mjs';import {technicalFor} from './demo-technical.mjs';import {diagramSVG} from './demo-diagram.mjs';
import {artifactSchema} from '../assets/demo.js';
import {enrichIdeas}from'./bank-profiles.mjs';
const ideas=JSON.parse(await readFile('data/ideas.json','utf8')),demos=[...core,...major,...other];
if(demos.length!==100||new Set(demos.map(d=>d.id)).size!==100)throw Error('100 unique demos required');
refine(demos);
await mkdir('assets/processes',{recursive:true});
for(const idea of ideas){
 const d=demos.find(d=>d.id===idea.id);if(!d)throw Error('Missing '+idea.id);
 d.technical=technicalFor(idea,d);
 d.technical.schemas={input:artifactSchema(d.artifacts.find(a=>a.id===d.technical.inputContract)),output:artifactSchema(d.artifacts.find(a=>a.id===d.technical.outputContract))};
 d.diagram={desktop:`assets/processes/${d.id}.svg`,mobile:`assets/processes/${d.id}-mobile.svg`,alt:d.stages.map(s=>s.title).join(' → ')};
 if(/undefined|NaN/.test(JSON.stringify(d)))throw Error('Invalid example '+d.id);
 idea.architecture=d.stages.map(s=>s.description);
 await writeFile(d.diagram.desktop,diagramSVG(d));await writeFile(d.diagram.mobile,diagramSVG(d,true));
}
await writeFile('data/demos.json',JSON.stringify(demos,null,2)+'\n');
enrichIdeas(ideas,demos);
await writeFile('data/ideas.json',JSON.stringify(ideas,null,2)+'\n');
console.log(`100 синтетических проектов; ${demos.reduce((s,d)=>s+d.stages.length,0)} этапов; 200 SVG; ${demos.reduce((s,d)=>s+d.artifacts.length,0)} наборов данных.`);
