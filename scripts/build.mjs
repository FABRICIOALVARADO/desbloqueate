import fs from 'node:fs/promises';
const read=f=>fs.readFile(new URL('../'+f,import.meta.url),'utf8');
const assets={};for(const [path,file,type] of [['/','index.html','text/html'],['/app.js','app.js','text/javascript'],['/style.css','style.css','text/css']])assets[path]=[type+'; charset=utf-8',await read('src/'+file)];
const accounts=JSON.parse(process.env.ACCOUNT_HASHES||await read('src/accounts.json'));
const source='const ASSETS='+JSON.stringify(assets)+';\nconst SEED='+await read('src/catalog.json')+';\nconst ACCOUNTS='+JSON.stringify(accounts)+';\n'+await read('src/api.js');
await fs.mkdir('dist/server',{recursive:true});await fs.writeFile('dist/server/index.js',source);
