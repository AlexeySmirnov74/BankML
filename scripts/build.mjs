import{mkdir,cp,writeFile,readFile,rm}from'node:fs/promises';import{resolve,dirname,basename}from'node:path';import{fileURLToPath}from'node:url';
import{validateContent}from'./validate-content.mjs';import{ensureSocialPreviews}from'./social-previews.mjs';import{catalogView}from'../assets/views.js';import{estimate}from'../assets/model.js';import{safe}from'../assets/demo.js';
const ideas=JSON.parse(await readFile('data/ideas.json','utf8')),demos=JSON.parse(await readFile('data/demos.json','utf8')),salary=JSON.parse(await readFile('data/salaries.json','utf8'));
if(ideas.filter(i=>i.implementation?.status==='production').length!==70)throw Error('Need 70 bank publications');const report=await validateContent();
await ensureSocialPreviews(ideas);
const root=resolve(fileURLToPath(new URL('../',import.meta.url))),dist=resolve(root,'dist');if(dirname(dist)!==root||basename(dist)!=='dist')throw Error('Unsafe output');
// Generated root files keep branch-based GitHub Pages working; dist is a portable mirror.
await mkdir('data/demos',{recursive:true});for(const d of demos)await writeFile(`data/demos/${d.id}.json`,JSON.stringify({...d,project:ideas.find(i=>i.id===d.id)})+'\n');
const catalog=ideas.map(i=>({id:i.id,title:i.title,summary:i.summary,category:i.category,teamProfile:i.teamProfile,workload:i.workload,departments:i.departments.map(d=>({name:d.name})),...(i.implementation?{implementation:{bank:i.implementation.bank,status:i.implementation.status}}:{})}));
await writeFile('data/catalog.json',JSON.stringify(catalog)+'\n');
const template=await readFile('templates/index.html','utf8'),origin='https://specai.alexeysmirnov.ru';
const links=ideas.map(i=>`<a class="seo-project-link" href="/projects/${i.id}/">${safe(i.title)}</a>`).join('');
function htmlFor(i,home=false){
 const d=demos.find(d=>d.id===i.id),title=home?'SpecAI — банковские Business Case и ADR':i.title+' · SpecAI',description=home?'100 банковских проектов: экономика, данные, архитектура РФ, риски, Discovery и план MVP.':i.summary.slice(0,190),url=home?origin+'/':`${origin}/projects/${i.id}/`,image=`${origin}/assets/social/${i.id}.png`;
 let html=template.replace(/<title>[\s\S]*?<\/title>/,`<title>${safe(title)}</title>`).replace(/<meta name="description"[^>]*>/,`<meta name="description" content="${safe(description)}">`).replace(/<link rel="canonical"[^>]*>/,`<link rel="canonical" href="${url}">`);
 html=html.replace(/\s*<meta (?:property="og:[^"]+"|name="twitter:[^"]+")[^>]*>/g,'').replace(/\s*<base [^>]+>/g,'');
 html=html.replace('<head>','<head>\n<base href="/">').replace('</head>',`<meta property="og:type" content="website"><meta property="og:locale" content="ru_RU"><meta property="og:title" content="${safe(title)}"><meta property="og:description" content="${safe(description)}"><meta property="og:url" content="${url}"><meta property="og:image" content="${image}"><meta property="og:image:type" content="image/png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="${safe(i.title)}"><meta name="twitter:card" content="summary_large_image">\n</head>`);
 html=html.replace(/<main id="workspace"[^>]*>[\s\S]*?<\/main>/,`<main id="workspace" class="workspace" tabindex="-1">${catalogView(i,estimate(i,salary),{compare:[],tab:'overview'},d)}</main>`);
 html=html.replace(/<div id="catalog-tree"[^>]*>[\s\S]*?<\/div>/,`<div id="catalog-tree" class="catalog-tree">${links}</div>`);
 return html;
}
for(const i of ideas){await mkdir(`projects/${i.id}`,{recursive:true});await writeFile(`projects/${i.id}/index.html`,htmlFor(i))}
await writeFile('index.html',htmlFor(ideas[0],true));
await writeFile('sitemap.xml','<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>'+origin+'/</loc></url>'+ideas.map(i=>`<url><loc>${origin}/projects/${i.id}/</loc></url>`).join('')+'</urlset>\n');
await writeFile('robots.txt',`User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n`);
await rm(dist,{recursive:true,force:true});await mkdir(dist,{recursive:true});for(const file of ['index.html','CNAME','.nojekyll','assets','data','projects','robots.txt','sitemap.xml'])await cp(file,`dist/${file}`,{recursive:true,filter:path=>basename(path)!=='demos.json'});
await writeFile('dist/404.html',await readFile('index.html'));
console.log(`Шаг 4: ${report.projects} статичных страниц, ${demos.length} отдельных демо, 100 PNG-превью. dist/ без общего demos.json.`);
