import {mkdir,cp,writeFile,readFile} from 'node:fs/promises';
const ideas=JSON.parse(await readFile('data/ideas.json','utf8'));
if(ideas.length!==30||new Set(ideas.map(x=>x.id)).size!==30)throw new Error('Нужно ровно 30 уникальных сценариев');
await mkdir('dist',{recursive:true});
for(const file of ['index.html','CNAME','.nojekyll','assets','data'])await cp(file,`dist/${file}`,{recursive:true});
await writeFile('dist/404.html',await readFile('index.html'));
console.log(`Собран статический сайт: 30 сценариев, dist/`);
