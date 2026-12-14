import http from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import path from 'node:path';
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.svg':'image/svg+xml','.txt':'text/plain; charset=utf-8','.hocon':'text/plain; charset=utf-8','.wasm':'application/wasm'};
const servers=[];
for(const [id,host,port,url] of [['repairlink','127.0.0.1',8080,'http://127.0.0.1:8080'],['fixworks','127.0.0.1',8081,'http://localhost:8081'],['partsloop','::1',8082,'http://[::1]:8082']]){
 const root=path.resolve('dist',id);
 const server=http.createServer(async(req,res)=>{
  res.setHeader('Access-Control-Allow-Origin','*');
  res.setHeader('Access-Control-Allow-Methods','GET, HEAD, OPTIONS');
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('Cache-Control','no-store');
  if(req.method==='OPTIONS'){res.writeHead(204);res.end();return;}
  if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);res.end('Method not allowed');return;}
  try{
   const pathname=decodeURIComponent(new URL(req.url,url).pathname);
   let file=path.resolve(root,'.'+pathname);
   if(!file.startsWith(root+path.sep)&&file!==root){res.writeHead(403);res.end('Forbidden');return;}
   if((await stat(file)).isDirectory())file=path.join(file,'index.html');
   const body=await readFile(file);res.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream');res.writeHead(200);res.end(req.method==='HEAD'?undefined:body);
  }catch(error){res.writeHead(error.code==='ENOENT'?404:400);res.end('File unavailable');}
 });
 server.on('error',error=>{console.error(id+': '+error.message);for(const s of servers)s.close();process.exitCode=1;});
 server.listen(port,host,()=>console.log(names(id)+' → '+url));
 servers.push(server);
}
function names(id){return {repairlink:'RepairLink',fixworks:'FixWorks',partsloop:'PartsLoop'}[id];}
function stop(){for(const s of servers)s.close();}
process.on('SIGINT',stop);process.on('SIGTERM',stop);
