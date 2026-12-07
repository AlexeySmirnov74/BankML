import http from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import {resolve,relative,extname,sep} from 'node:path';
const base=resolve(process.argv.includes('--dist')?'dist':'.');
const port=Number(process.env.PORT||4173);
const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json; charset=utf-8','.svg':'image/svg+xml','.ico':'image/x-icon','.png':'image/png','.webp':'image/webp','.xml':'application/xml; charset=utf-8','.txt':'text/plain; charset=utf-8','.woff2':'font/woff2','.md':'text/plain; charset=utf-8'};
const server=http.createServer(async(req,res)=>{
  try{
    const url=new URL(req.url,'http://localhost');
    const path=resolve(base,`.${decodeURIComponent(url.pathname.endsWith('/')?url.pathname+'index.html':url.pathname)}`);
    const rel=relative(base,path);
    if(rel==='..'||rel.startsWith(`..${sep}`)||rel.split(sep).some(x=>x.startsWith('.'))){res.writeHead(403);res.end();return;}
    if(!(await stat(path)).isFile())throw new Error('not file');
    const extension=extname(path);
    const content=extension==='.html'
      ? (await readFile(path,'utf8')).replace(/<!-- Yandex\.Metrika counter -->[\s\S]*?<!-- \/Yandex\.Metrika counter -->/,'')
      : await readFile(path);
    res.writeHead(200,{'Content-Type':types[extension]||'application/octet-stream','Cache-Control':'no-cache'});res.end(content);
  }catch{res.writeHead(404);res.end('Not found');}
});
server.listen(port,'127.0.0.1',()=>console.log(`BankML: http://127.0.0.1:${port}`));
