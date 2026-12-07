import{mkdir,cp,writeFile,readFile,rm,readdir}from'node:fs/promises';import{resolve,dirname,basename}from'node:path';import{fileURLToPath}from'node:url';import{createHash}from'node:crypto';
import{validateContent}from'./validate-content.mjs';import{ensureSocialPreviews}from'./social-previews.mjs';import{guideFor,searchEntry}from'./guide-content.mjs';
import{catalogView,methodView}from'../assets/views.js';import{homeView,changesView}from'../assets/handbook.js';import{estimate}from'../assets/model.js';
import{directoryView,banksView,bankView,startView,pageTitles,siteFooter,catalogStats}from'../assets/pages.js';import{glossaryView}from'../assets/glossary.js';import{hardwareView,initialHardware}from'../assets/hardware.js';
import{bankPagePath,validateBankDirectory}from'../assets/bank-directory.js';
import{projectPictograms}from'./project-pictograms.mjs';
import{llmView}from'../assets/llm-view.js';
import{bankPageMetadata,notFoundMetadata,projectPageMetadata,publicPageMetadata}from'../assets/page-metadata.js';
import{renderPageHead,sitemapXml}from'./site-seo.mjs';
const read=async p=>JSON.parse(await readFile(p,'utf8'));
const sourceIdeas=await read('data/ideas.json'),sourceDemos=await read('data/demos.json'),salary=await read('data/salaries.json');
const llmCatalog=await read('data/llm-catalog.json');
const {caseCount:bankCases,conferenceCount:conferenceCases,videoCount:videoCases,banks}=catalogStats(sourceIdeas);
validateBankDirectory(banks);
const report=await validateContent();
const {sprite,version:spriteVersion,thumbnails,files:thumbnailFiles}=projectPictograms(sourceIdeas,await read('data/project-thumbnails.json'));
const demos=[];
for(const demo of sourceDemos){
 const {desktop,mobile}=demo.diagram;
 const files=await Promise.all([readFile(desktop),readFile(mobile)]);
 const version=createHash('sha256').update(files[0]).update(files[1]).digest('hex').slice(0,12);
 demos.push({...demo,diagram:{...demo.diagram,version}});
}
let health={};try{health=await read('.local/source-health.json')}catch{}
const ideas=sourceIdeas.map(i=>({...i,guide:guideFor(i,demos.find(d=>d.id===i.id)),thumbnail:thumbnails.get(i.id),...(health.results?.find(s=>s.url===i.implementation?.sourceUrl)?{sourceHealth:health.results.find(s=>s.url===i.implementation.sourceUrl)}:{})}));
const searchIndex=ideas.map(i=>searchEntry(i,demos.find(d=>d.id===i.id),i.guide));
const sourceTemplate=(await readFile('templates/index.html','utf8')).replace(/\r\n?/g,'\n');
const metrikaScript=sourceTemplate.match(/<!-- Yandex\.Metrika counter -->\s*<script type="text\/javascript">([\s\S]*?)<\/script>/)?.[1];
if(!metrikaScript)throw new Error('Missing inline Yandex.Metrika counter');
const metrikaHash=`'sha256-${createHash('sha256').update(metrikaScript).digest('base64')}'`;
const publicIcons=['favicon.svg','favicon.ico','apple-touch-icon.png'];
const frontendFiles=(await readdir('assets')).filter(f=>/\.(js|css|svg)$/.test(f)&&!publicIcons.includes(f)).sort();
const fontFiles=(await readdir('assets/fonts')).sort().map(f=>'fonts/'+f);
const hash=createHash('sha256');hash.update(JSON.stringify([ideas,demos,salary,searchIndex,sourceTemplate,llmCatalog]));
for(const file of new Set([...frontendFiles,...fontFiles,...publicIcons])){
 hash.update(file);
 hash.update(await readFile('assets/'+file));
}
hash.update(await readFile('scripts/social-previews.mjs'));
const contentVersion=hash.digest('hex').slice(0,16);
const releasePath=`assets/releases/${contentVersion}`;
const template=sourceTemplate
 .replaceAll(/((?:src|href)=")\/assets\//g,(_,attribute)=>attribute+`/${releasePath}/`)
 .replace('<head>',`<head>\n<meta name="bankml-version" content="${contentVersion}">`);
const root=resolve(fileURLToPath(new URL('../',import.meta.url))),dist=resolve(root,'dist');if(dirname(dist)!==root||basename(dist)!=='dist')throw Error('Unsafe output');
// dist is the only publishable output. Source files are never mutated by a build.
await rm(dist,{recursive:true,force:true});await mkdir('dist/data/demos',{recursive:true});
// One versioned directory keeps the complete ES module graph and styles in sync.
await mkdir('dist/'+releasePath,{recursive:true});
for(const file of frontendFiles)await cp('assets/'+file,'dist/'+releasePath+'/'+file);
for(const file of publicIcons)await cp('assets/'+file,'dist/'+file);
await cp('assets/fonts','dist/'+releasePath+'/fonts',{recursive:true});
await cp('assets/processes','dist/assets/processes',{recursive:true});
await mkdir('dist/assets/projects-thumbnails',{recursive:true});
await mkdir('dist/assets/pictograms',{recursive:true});
await writeFile(`dist/assets/pictograms/${spriteVersion}.svg`,sprite);
for(const [id,svg] of thumbnailFiles)await writeFile(`dist/assets/projects-thumbnails/${id}.svg`,svg);
const apacheConfig=await readFile('hosting/.htaccess','utf8');
await writeFile('dist/.htaccess',apacheConfig.replace('__METRIKA_SCRIPT_HASH__',metrikaHash));
for (const name of ['robots.txt', 'yandex_f6809faba84c401e.html']) await cp(`hosting/${name}`, `dist/${name}`);
for(const name of['salaries.json','ideas.schema.json','llm-catalog.json'])await cp('data/'+name,'dist/data/'+name);
for(const d of demos)await writeFile(`dist/data/demos/${d.id}.json`,JSON.stringify({...d,project:ideas.find(i=>i.id===d.id)})+'\n');
const catalog=ideas.map(i=>({id:i.id,title:i.title,summary:i.summary,category:i.category,teamProfile:i.teamProfile,guide:i.guide,workload:i.workload,thumbnail:i.thumbnail,departments:i.departments.map(d=>({name:d.name})),...(i.implementation?{implementation:i.implementation}:{})}));
await writeFile('dist/data/catalog.json',JSON.stringify(catalog)+'\n');
await writeFile('dist/data/search-index.json',JSON.stringify(searchIndex)+'\n');
await writeFile('dist/data/source-health.json',JSON.stringify(health)+'\n');
await ensureSocialPreviews(ideas,'dist',{version:contentVersion,pageTitles});
const publicNames=Object.keys(pageTitles);
const publicBody={
 home:()=>homeView(catalog,{limit:24},[],contentVersion),
 scenarios:()=>directoryView(catalog),
 banks:()=>banksView(catalog),
 glossary:()=>glossaryView(),
 hardware:()=>hardwareView(catalog),
 models:()=>llmView(initialHardware(),{...llmCatalog,example:true}),
 start:()=>startView(),
 method:()=>methodView(salary),
 changes:()=>changesView(catalog),
 notFound:()=>'<section class="reading-page"><div class="workspace-heading"><h1>Страница не найдена</h1><p class="idea-summary">Откройте каталог и найдите актуальную карточку по названию процесса.</p><a class="button primary" href="/scenarios/">Открыть все сценарии</a></div></section>'
};
function htmlFor(i,page=i?'project':'home',bank){
 const unavailable=page==='notFound';
 let metadata;
 if(i)metadata=projectPageMetadata(i,contentVersion);
 else if(unavailable)metadata=notFoundMetadata;
 else if(bank)metadata=bankPageMetadata(bank,contentVersion);
 else metadata=publicPageMetadata(page,contentVersion);
 const navSection=i?'home':bank?'banks':page;
 let html=renderPageHead(template,metadata,{page,project:i,bank,ideas})
  .replaceAll(/<!-- app-only -->([\s\S]*?)<!-- \/app-only -->/g,(_,controls)=>unavailable?'':controls)
  .replaceAll(/<a class="nav-button" ([^>]*data-page="([^"]+)")>/g,(_,attrs,navPage)=>
   navPage===navSection?`<a class="nav-button active" aria-current="page" ${attrs}>`:`<a class="nav-button" ${attrs}>`);
 if(!i)html=html.replace('<body>','<body class="home-mode">');
 const demo=i&&demos.find(d=>d.id===i.id);
 const body=i?catalogView(i,estimate(i,salary),{compare:[],tab:'overview',salary,ideas:catalog},demo):bank?bankView(catalog,bank):publicBody[page]();
 html=html.replace(/<main id="workspace"[^>]*>[\s\S]*?<\/main>/,()=>`<main id="workspace" class="workspace" tabindex="-1">${body}${siteFooter({interactive:!unavailable})}</main>`);
 html=html.replace(/(<span id="idea-count" class="micro">)\d*(<\/span>)/,(_,start,end)=>start+catalog.length+end);
 return html;
}
for(const i of ideas){await mkdir(`dist/projects/${i.id}`,{recursive:true});await writeFile(`dist/projects/${i.id}/index.html`,htmlFor(i))}
await writeFile('dist/index.html',htmlFor());
for(const page of publicNames.filter(page=>page!=='home')){await mkdir(`dist/${page}`,{recursive:true});await writeFile(`dist/${page}/index.html`,htmlFor(null,page));}
for(const bank of banks){
 const path='dist'+bankPagePath(bank);
 await mkdir(path,{recursive:true});
 await writeFile(path+'index.html',htmlFor(null,'bank',bank));
}
await writeFile('dist/404.html',htmlFor(null,'notFound'));
await writeFile('dist/sitemap.xml',sitemapXml(publicNames,ideas,banks));
await writeFile('dist/data/build-info.json',JSON.stringify({brand:'BankML',release:'2.0.0',contentVersion,projects:report.projects,bankCases,conferenceCases,videoCases,source:'REG.RU / Apache / dist',schemaVersion:1})+'\n');
console.log(`Built dist only: ${report.projects} static guides and project chunks, ${bankCases} bank cases (${conferenceCases} from conferences, ${videoCases} with recordings), lazy full-text index and PNG previews.`);
