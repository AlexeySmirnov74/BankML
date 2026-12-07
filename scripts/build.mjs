import{mkdir,cp,writeFile,readFile,rm,readdir}from'node:fs/promises';import{resolve,dirname,basename}from'node:path';import{fileURLToPath}from'node:url';import{createHash}from'node:crypto';
import{validateContent}from'./validate-content.mjs';import{ensureSocialPreviews}from'./social-previews.mjs';import{guideFor,searchEntry}from'./guide-content.mjs';
import{catalogView,methodView}from'../assets/views.js';import{homeView,changesView}from'../assets/handbook.js';import{estimate}from'../assets/model.js';import{safe}from'../assets/demo.js';
import{directoryView,banksView,startView,pageTitles,siteFooter}from'../assets/pages.js';import{glossaryView}from'../assets/glossary.js';import{hardwareView}from'../assets/hardware.js';
const read=async p=>JSON.parse(await readFile(p,'utf8'));
const sourceIdeas=await read('data/ideas.json'),demos=await read('data/demos.json'),salary=await read('data/salaries.json');
if(sourceIdeas.filter(i=>i.implementation?.status==='production').length!==70)throw Error('Need 70 bank publications');const report=await validateContent();
const thumbnailDirectory='assets/projects-thumbnails';
const thumbnailFiles=new Set(await readdir(thumbnailDirectory).catch(error=>{
 if(error.code==='ENOENT')return [];
 throw error;
}));
const thumbnailDescriptions=await read('data/project-thumbnails.json').catch(error=>{
 if(error.code==='ENOENT')return {};
 throw error;
});
const thumbnails=new Map();
for(const idea of sourceIdeas){
 const filename=idea.id+'.webp';
 if(!thumbnailFiles.has(filename))continue;
 const image=await readFile(thumbnailDirectory+'/'+filename);
 const version=createHash('sha256').update(image).digest('hex').slice(0,12);
 const description=typeof thumbnailDescriptions[idea.id]==='string'?thumbnailDescriptions[idea.id]:'';
 thumbnails.set(idea.id,{version,description});
}
let health={};try{health=await read('.local/source-health.json')}catch{}
const ideas=sourceIdeas.map(i=>({...i,guide:guideFor(i,demos.find(d=>d.id===i.id)),thumbnail:thumbnails.get(i.id),...(health.results?.find(s=>s.url===i.implementation?.sourceUrl)?{sourceHealth:health.results.find(s=>s.url===i.implementation.sourceUrl)}:{})}));
const root=resolve(fileURLToPath(new URL('../',import.meta.url))),dist=resolve(root,'dist');if(dirname(dist)!==root||basename(dist)!=='dist')throw Error('Unsafe output');
// dist is the only publishable output. Source files are never mutated by a build.
await rm(dist,{recursive:true,force:true});await mkdir('dist/data/demos',{recursive:true});
await cp('assets','dist/assets',{recursive:true,filter:path=>basename(path)!=='social'});
await cp('hosting/.htaccess','dist/.htaccess');await mkdir('dist/api',{recursive:true});await cp('server/health.php','dist/api/health.php');
for(const name of['salaries.json','ideas.schema.json'])await cp('data/'+name,'dist/data/'+name);
for(const d of demos)await writeFile(`dist/data/demos/${d.id}.json`,JSON.stringify({...d,project:ideas.find(i=>i.id===d.id)})+'\n');
const catalog=ideas.map(i=>({id:i.id,title:i.title,summary:i.summary,category:i.category,teamProfile:i.teamProfile,guide:i.guide,workload:i.workload,thumbnail:i.thumbnail,departments:i.departments.map(d=>({name:d.name})),...(i.implementation?{implementation:i.implementation}:{})}));
await writeFile('dist/data/catalog.json',JSON.stringify(catalog)+'\n');
await writeFile('dist/data/search-index.json',JSON.stringify(ideas.map(i=>searchEntry(i,demos.find(d=>d.id===i.id),i.guide)))+'\n');
await writeFile('dist/data/source-health.json',JSON.stringify(health)+'\n');
await ensureSocialPreviews(ideas,'dist');
const template=await readFile('templates/index.html','utf8'),origin='https://bankml.ru';
const links=ideas.map(i=>`<a class="seo-project-link" href="/projects/${i.id}/">${safe(i.title)}</a>`).join('');
const publicNames=Object.keys(pageTitles).filter(page=>page!=='home');
const publicBody={
 home:()=>homeView(catalog,{limit:24}),
 scenarios:()=>directoryView(catalog),
 banks:()=>banksView(catalog),
 glossary:()=>glossaryView(),
 hardware:()=>hardwareView(catalog),
 start:()=>startView(),
 method:()=>methodView(salary),
 changes:()=>changesView()
};
function htmlFor(i,page='home'){
 const home=!i,d=i&&demos.find(d=>d.id===i.id),title=home?(pageTitles[page]+(page==='home'?'':' · BankML')):i.title+' · BankML',description=home?'Практический справочник банковских ИИ-проектов: 100 сценариев, примеры данных, подбор по GPU, команда и стоимость.':i.summary.slice(0,190),url=home?origin+(page==='home'?'/':'/'+page+'/'):`${origin}/projects/${i.id}/`,image=`${origin}/assets/social/${i?.id||ideas[0].id}.png`;
 let html=template.replace(/<title>[\s\S]*?<\/title>/,`<title>${safe(title)}</title>`).replace(/<meta name="description"[^>]*>/,`<meta name="description" content="${safe(description)}">`).replace(/<link rel="canonical"[^>]*>/,`<link rel="canonical" href="${url}">`);
 html=html.replace(/\s*<meta (?:property="og:[^"]+"|name="twitter:[^"]+")[^>]*>/g,'').replace(/\s*<base [^>]+>/g,'');
 html=html.replace('<head>','<head>\n<base href="/">').replace('</head>',`<meta property="og:type" content="website"><meta property="og:locale" content="ru_RU"><meta property="og:title" content="${safe(title)}"><meta property="og:description" content="${safe(description)}"><meta property="og:url" content="${url}"><meta property="og:image" content="${image}"><meta property="og:image:type" content="image/png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="${safe(title)}"><meta name="twitter:card" content="summary_large_image">\n</head>`);
 if(home)html=html.replace('<body>','<body class="home-mode">');
 const body=home?publicBody[page]():catalogView(i,estimate(i,salary),{compare:[],tab:'overview',salary},d);
 html=html.replace(/<main id="workspace"[^>]*>[\s\S]*?<\/main>/,`<main id="workspace" class="workspace" tabindex="-1">${body}${siteFooter()}</main>`);
 html=html.replace(/<div id="catalog-tree"[^>]*>[\s\S]*?<\/div>/,`<div id="catalog-tree" class="catalog-tree">${links}</div>`);
 return html;
}
for(const i of ideas){await mkdir(`dist/projects/${i.id}`,{recursive:true});await writeFile(`dist/projects/${i.id}/index.html`,htmlFor(i))}
await writeFile('dist/index.html',htmlFor());
for(const page of publicNames){await mkdir(`dist/${page}`,{recursive:true});await writeFile(`dist/${page}/index.html`,htmlFor(null,page));}
await writeFile('dist/404.html',htmlFor().replace('<title>','<title>Страница не найдена · '));
await writeFile('dist/sitemap.xml','<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>'+origin+'/</loc></url>'+publicNames.map(page=>`<url><loc>${origin}/${page}/</loc></url>`).join('')+ideas.map(i=>`<url><loc>${origin}/projects/${i.id}/</loc></url>`).join('')+'</urlset>\n');
await writeFile('dist/robots.txt',`User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n`);
const hash=createHash('sha256');hash.update(JSON.stringify(ideas));hash.update(JSON.stringify(demos));hash.update(template);
for(const file of(await readdir('assets')).filter(f=>/\.(js|css)$/.test(f)).sort())hash.update(await readFile('assets/'+file));
await writeFile('dist/data/build-info.json',JSON.stringify({brand:'BankML',release:'2.0.0',contentVersion:hash.digest('hex').slice(0,16),projects:report.projects,bankCases:70,source:'REG.RU / Apache + PHP / dist',schemaVersion:1})+'\n');
console.log(`Built dist only: ${report.projects} static guides, 100 project chunks, lazy full-text index and PNG previews.`);
