import {mkdir,cp,writeFile,readFile} from 'node:fs/promises';
const ideas=JSON.parse(await readFile('data/ideas.json','utf8'));
if(ideas.length!==100||new Set(ideas.map(x=>x.id)).size!==100)throw new Error('Нужно ровно 100 уникальных карточек');
if(ideas.filter(x=>x.implementation?.status==='production').length!==70)throw new Error('Нужно 70 подтверждённых банковских кейсов');
await mkdir('dist',{recursive:true});
for(const file of ['index.html','CNAME','.nojekyll','assets','data'])await cp(file,`dist/${file}`,{recursive:true});
await writeFile('dist/404.html',await readFile('index.html'));
console.log(`Собран статический сайт: 100 сценариев, 70 банковских кейсов, dist/`);
