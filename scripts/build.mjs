import{mkdir,cp,writeFile,readFile,rm,readdir}from'node:fs/promises';import{resolve,dirname,basename}from'node:path';import{fileURLToPath}from'node:url';import{createHash}from'node:crypto';
import{gzipSync}from'node:zlib';
import{projectEditorial}from'./project-editorial.mjs';
import{validateRelease}from'./release-projects.mjs';
import{projectExamples}from'./project-examples.mjs';
import{validateProjectExamples}from'./project-example-validation.mjs';
import{validateContent}from'./validate-content.mjs';import{ensureSocialPreviews}from'./social-previews.mjs';import{guideFor,searchEntry}from'./guide-content.mjs';
import{catalogView,methodView}from'../assets/views.js';import{homeView,changesView}from'../assets/handbook.js';import{estimate}from'../assets/model.js';
import{directoryView,banksView,bankView,ideasView,startView,pageTitles,siteFooter,catalogStats}from'../assets/pages.js';import{glossaryView}from'../assets/glossary.js';import{hardwareView,initialHardware}from'../assets/hardware.js';
import{bankPagePath,validateBankDirectory}from'../assets/bank-directory.js';
import{directoryPageCount,directoryPath}from'../assets/catalog-pagination.js';
import{projectPictograms}from'./project-pictograms.mjs';
import{llmView}from'../assets/llm-view.js';
import{bankPageMetadata,notFoundMetadata,projectPageMetadata,publicPageMetadata}from'../assets/page-metadata.js';
import{renderPageHead,sitemapXml}from'./site-seo.mjs';
const read=async p=>JSON.parse(await readFile(p,'utf8'));
const sourceIdeas=await read('data/ideas.json'),contracts=await read('data/project-contracts.json'),salary=await read('data/salaries.json');
const llmCatalog=await read('data/llm-catalog.json');
const {caseCount:bankCases,conferenceCount:conferenceCases,videoCount:videoCases,banks}=catalogStats(sourceIdeas);
validateBankDirectory(banks);
const report=await validateContent(sourceIdeas,contracts);
const seeds=await read('data/project-example-seeds.json');
const specifications=Object.fromEntries(sourceIdeas.map(({id})=>{
 const contract=contracts[id],examples=projectExamples(contract,seeds[id]);
 validateProjectExamples(contract,examples);
 return [id,{...contract,examples}];
}));
const {sprite,version:spriteVersion,thumbnails,files:thumbnailFiles}=projectPictograms(sourceIdeas,await read('data/project-thumbnails.json'));
let health={};try{health=await read('.local/source-health.json')}catch{}
const sourceHealth=new Map((health.results||[]).map(result=>[result.url,result]));
const ideas=sourceIdeas.map(source=>{
 const contract=contracts[source.id],idea=projectEditorial(source,contract);
 const health=sourceHealth.get(idea.implementation?.sourceUrl);
 return {...idea,guide:guideFor(idea,contract),thumbnail:thumbnails.get(idea.id),...(health?{sourceHealth:health}:{})};
});
const searchIndex=ideas.map(idea=>searchEntry(idea,contracts[idea.id],idea.guide));
const sourceTemplate=(await readFile('templates/index.html','utf8')).replace(/\r\n?/g,'\n');
const metrikaScript=sourceTemplate.match(/<!-- Yandex\.Metrika counter -->\s*<script type="text\/javascript">([\s\S]*?)<\/script>/)?.[1];
if(!metrikaScript)throw new Error('Missing inline Yandex.Metrika counter');
const metrikaHash=`'sha256-${createHash('sha256').update(metrikaScript).digest('base64')}'`;
const publicIcons=['favicon.svg','favicon.ico','apple-touch-icon.png'];
const frontendFiles=(await readdir('assets')).filter(f=>/\.(js|css|svg)$/.test(f)&&!publicIcons.includes(f)).sort();
const fontFiles=(await readdir('assets/fonts')).sort().map(f=>'fonts/'+f);
const hash=createHash('sha256');hash.update(JSON.stringify([ideas,specifications,salary,searchIndex,sourceTemplate,llmCatalog]));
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
await rm(dist,{recursive:true,force:true});await mkdir('dist/data/projects',{recursive:true});
// One versioned directory keeps the complete ES module graph and styles in sync.
await mkdir('dist/'+releasePath,{recursive:true});
for(const file of frontendFiles)await cp('assets/'+file,'dist/'+releasePath+'/'+file);
for(const file of publicIcons)await cp('assets/'+file,'dist/'+file);
await cp('assets/fonts','dist/'+releasePath+'/fonts',{recursive:true});
await mkdir('dist/assets/projects-thumbnails',{recursive:true});
await mkdir('dist/assets/pictograms',{recursive:true});
await writeFile(`dist/assets/pictograms/${spriteVersion}.svg`,sprite);
for(const [id,svg] of thumbnailFiles)await writeFile(`dist/assets/projects-thumbnails/${id}.svg`,svg);
const apacheConfig=await readFile('hosting/.htaccess','utf8');
await writeFile('dist/.htaccess',apacheConfig.replace('__METRIKA_SCRIPT_HASH__',metrikaHash));
for (const name of ['robots.txt', 'yandex_f6809faba84c401e.html']) await cp(`hosting/${name}`, `dist/${name}`);
for(const name of['salaries.json','ideas.schema.json','llm-catalog.json'])await cp('data/'+name,'dist/data/'+name);
for(const idea of ideas)await writeFile(`dist/data/projects/${idea.id}.json`,JSON.stringify({...specifications[idea.id],project:idea})+'\n');
const catalog=ideas.map(i=>({id:i.id,title:i.title,summary:i.summary,category:i.category,teamProfile:i.teamProfile,guide:i.guide,workload:i.workload,thumbnail:i.thumbnail,departments:i.departments.map(d=>({name:d.name})),...(i.implementation?{implementation:i.implementation}:{})}));
await writeFile('dist/data/catalog.json',JSON.stringify(catalog)+'\n');
const searchIndexBody=JSON.stringify(searchIndex)+'\n';
await writeFile('dist/data/search-index.json',searchIndexBody);
await writeFile('dist/data/search-index.gz.bin',gzipSync(searchIndexBody,{level:9}));
await writeFile('dist/data/source-health.json',JSON.stringify(health)+'\n');
await ensureSocialPreviews(ideas,'dist',{version:contentVersion,pageTitles});
const publicNames=Object.keys(pageTitles);
const publicBody={
 home:()=>homeView(catalog,{limit:24},[],contentVersion),
 scenarios:directoryPage=>directoryView(catalog,{directoryPage}),
 banks:()=>banksView(catalog),
 ideas:()=>ideasView(catalog),
 glossary:()=>glossaryView(),
 hardware:()=>hardwareView(catalog),
 models:()=>llmView(initialHardware(),{...llmCatalog,example:true}),
 start:()=>startView(),
 method:()=>methodView(salary),
 changes:()=>changesView(catalog),
 notFound:()=>'<section class="reading-page"><div class="workspace-heading"><h1>Страница не найдена</h1><p class="idea-summary">Откройте каталог и найдите актуальную карточку по названию процесса.</p><a class="button primary" href="/scenarios/">Открыть все сценарии</a></div></section>'
};
function htmlFor(i,page=i?'project':'home',bank,directoryPage=1){
 const unavailable=page==='notFound';
 let metadata;
 if(i)metadata=projectPageMetadata(i,contentVersion);
 else if(unavailable)metadata=notFoundMetadata;
 else if(bank)metadata=bankPageMetadata(bank,contentVersion);
 else metadata=publicPageMetadata(page,contentVersion,directoryPage);
 const navSection=i?'home':bank?'banks':page;
 let html=renderPageHead(template,metadata,{page,project:i,bank,ideas,directoryPage})
  .replaceAll(/<!-- app-only -->([\s\S]*?)<!-- \/app-only -->/g,(_,controls)=>unavailable?'':controls)
  .replaceAll(/<a class="nav-button" ([^>]*data-page="([^"]+)")>/g,(_,attrs,navPage)=>
   navPage===navSection?`<a class="nav-button active" aria-current="page" ${attrs}>`:`<a class="nav-button" ${attrs}>`);
 if(!i)html=html.replace('<body>','<body class="home-mode">');
 const body=i?catalogView(i,estimate(i,salary),{compare:[],tab:'overview',salary,ideas:catalog},specifications[i.id]):bank?bankView(catalog,bank):publicBody[page](directoryPage);
 html=html.replace(/<main id="workspace"[^>]*>[\s\S]*?<\/main>/,()=>`<main id="workspace" class="workspace" tabindex="-1">${body}${siteFooter({interactive:!unavailable})}</main>`);
 html=html.replace(/(<span id="idea-count" class="micro">)\d*(<\/span>)/,(_,start,end)=>start+catalog.length+end);
 return html;
}
for(const i of ideas){await mkdir(`dist/projects/${i.id}`,{recursive:true});await writeFile(`dist/projects/${i.id}/index.html`,htmlFor(i))}
await writeFile('dist/index.html',htmlFor());
for(const page of publicNames.filter(page=>page!=='home')){await mkdir(`dist/${page}`,{recursive:true});await writeFile(`dist/${page}/index.html`,htmlFor(null,page));}
for(let directoryPage=2;directoryPage<=directoryPageCount(catalog.length);directoryPage++){
 const path='dist'+directoryPath({},directoryPage);
 await mkdir(path,{recursive:true});
 await writeFile(path+'index.html',htmlFor(null,'scenarios',undefined,directoryPage));
}
for(const bank of banks){
 const path='dist'+bankPagePath(bank);
 await mkdir(path,{recursive:true});
 await writeFile(path+'index.html',htmlFor(null,'bank',bank));
}
await writeFile('dist/404.html',htmlFor(null,'notFound'));
await writeFile('dist/sitemap.xml',sitemapXml(publicNames,ideas,banks));
await writeFile('dist/data/build-info.json',JSON.stringify({brand:'BankML',release:'2.0.0',contentVersion,projects:report.projects,bankCases,conferenceCases,videoCases,source:'REG.RU / Apache / dist',schemaVersion:1})+'\n');
await validateRelease(dist, sourceIdeas);
console.log(`Built dist only: ${report.projects} static guides and project chunks, ${bankCases} bank cases (${conferenceCases} from conferences, ${videoCases} with recordings), lazy full-text index and PNG previews.`);
