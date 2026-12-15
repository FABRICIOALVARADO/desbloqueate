import http from 'node:http';
import fs from 'node:fs/promises';
const backend=process.env.COMANDA_API || 'https://oyfaauqnpnbycyjucfau.supabase.co/functions/v1/comanda';
const files={'/':['index.html','text/html'],'/app.js':['app.js','text/javascript'],'/style.css':['style.css','text/css']};
const assets=new Map(await Promise.all(Object.entries(files).map(async([p,[file,type]])=>[p,{type,body:await fs.readFile(new URL('./src/'+file,import.meta.url))}])));
const server=http.createServer(async(req,res)=>{try{
 const url=new URL(req.url,'http://localhost');const asset=assets.get(url.pathname);
 if(req.method==='GET'&&asset){res.writeHead(200,{'Content-Type':asset.type+'; charset=utf-8','X-Content-Type-Options':'nosniff','Cache-Control':'no-cache'});return res.end(asset.body)}
 if(url.pathname==='/healthz'){res.writeHead(200);return res.end('ok')}
 if(!/^\/api\/(login|me|menu|orders|status|product|logout)$/.test(url.pathname)||!['GET','POST'].includes(req.method)){res.writeHead(404);return res.end()}
 if(req.method==='POST'&&req.headers.origin&&new URL(req.headers.origin).host!==req.headers.host){res.writeHead(403);return res.end()}
 const parts=[];let n=0;for await(const part of req){n+=part.length;if(n>50000){res.writeHead(413);return res.end()}parts.push(part)}
 const headers={'Content-Type':'application/json',Cookie:req.headers.cookie||''};
 const response=await fetch(backend+url.pathname+url.search,{method:req.method,headers,redirect:'error',body:parts.length?Buffer.concat(parts):undefined,signal:AbortSignal.timeout(22000)});
 const out={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'};const cookie=response.headers.get('set-cookie');if(cookie)out['Set-Cookie']=cookie;
 res.writeHead(response.status,out);res.end(await response.text());
 }catch(e){console.error(e.message);res.writeHead(503,{'Content-Type':'application/json'});res.end(JSON.stringify({error:'Se interrumpió la conexión. Intenta de nuevo.'}))}});
server.listen(Number(process.env.PORT)||3137,'0.0.0.0');
