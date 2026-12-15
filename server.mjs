import http from 'node:http';
import {networkInterfaces} from 'node:os';
import app from './dist/server/index.js';
import {HostedDatabase} from './src/database.mjs';
const remote=process.env.SUPABASE_URL;
if(process.env.RENDER&&(!remote||!process.env.DB_ACCESS||!process.env.DB_KEY))throw Error('Falta la configuración de base de datos de Render');
const DB=remote?new HostedDatabase(remote,process.env.DB_KEY,process.env.DB_ACCESS):new (await import('./src/local.mjs')).LocalDatabase(process.env.DATA_FILE||'data/comanda.sqlite');
const port=Number(process.env.PORT)||3137;
const server=http.createServer(async(req,res)=>{try{
 const url=new URL(req.url,(process.env.RENDER?'https://':'http://')+req.headers.host);
 if(url.pathname==='/healthz'){const reply=await DB.products();res.writeHead(Array.isArray(reply.results)?200:503);return res.end('ok')}
 const chunks=[];let size=0;for await(const chunk of req){size+=chunk.length;if(size>50000){res.writeHead(413);return res.end()}chunks.push(chunk)}
 const request=new Request(url,{method:req.method,headers:req.headers,body:chunks.length?Buffer.concat(chunks):undefined});
 const out=await app.fetch(request,{DB});res.writeHead(out.status,Object.fromEntries(out.headers));res.end(Buffer.from(await out.arrayBuffer()));
 }catch(e){console.error(e.message);res.writeHead(503);res.end('Servicio temporalmente no disponible.')}});
server.listen(port,'0.0.0.0',()=>{console.log('Comanda King escuchando en puerto '+port);if(!remote){console.log('En esta PC: http://localhost:'+port);for(const rows of Object.values(networkInterfaces()))for(const r of rows||[])if(r.family==='IPv4'&&!r.internal)console.log('En tu Wi-Fi: http://'+r.address+':'+port)}});
