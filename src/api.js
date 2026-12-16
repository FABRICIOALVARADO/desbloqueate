const enc = new TextEncoder();
const hex = buffer => [...new Uint8Array(buffer)].map(n=>n.toString(16).padStart(2,'0')).join('');
const digest = async str => hex(await crypto.subtle.digest('SHA-256',enc.encode(str)));
const now = () => new Date().toISOString();
const fail = (status,msg) => {throw Object.assign(new Error(msg),{status})};
const json = (data,status=200,extra={}) => new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',...extra}});
function str(value,max,required=false){
  if(typeof value!=='string'||value.length>max||(required&&!value.trim()))fail(400,'Revisa los campos del formulario.');
  return value.trim();
}
function whole(n,min,max){if(!Number.isInteger(n)||n<min||n>max)fail(400,'Revisa el precio y la cantidad.');return n}
async function verify(user,pwd,db){
  const ACCOUNTS=await db.accounts();
  const record=Object.hasOwn(ACCOUNTS,user)?ACCOUNTS[user]:ACCOUNTS.mozo;
  const key=await crypto.subtle.importKey('raw',enc.encode(pwd),'PBKDF2',false,['deriveBits']);
  const hash=hex(await crypto.subtle.deriveBits({name:'PBKDF2',salt:enc.encode(record.s),iterations:100000,hash:'SHA-256'},key,256));
  let diff=0;for(let i=0;i<hash.length;i++)diff|=hash.charCodeAt(i)^record.h.charCodeAt(i);
  return !diff && Object.hasOwn(ACCOUNTS,user);
}
async function menu(db){
  const products=new Map(SEED.map(x=>[x.id,x]));
  for(const r of (await db.products()).results){const item=JSON.parse(r.data);products.set(item.id,{...item,version:r.version})}
  return [...products.values()];
}
async function api(req,env,url){
  const p=url.pathname, db=env.DB, post=req.method==='POST', get=req.method==='GET';
  if(post && req.headers.get('origin') && req.headers.get('origin')!==url.origin)fail(403,'Origen no permitido.');
  let b={};if(post){if(!req.headers.get('content-type')?.includes('application/json'))fail(415,'Formato incorrecto.');const raw=await req.text();if(raw.length>40000)fail(413,'Pedido demasiado grande.');try{b=JSON.parse(raw)}catch{fail(400,'Datos inválidos.')}if(!b||typeof b!=='object')fail(400,'Datos inválidos.')}
  const cookie=(req.headers.get('Cookie')||'').match(/(?:^|;\s*)king_session=([a-f0-9]{64})(?:;|$)/)?.[1];
  const ck=(val,age)=>'king_session='+val+'; Path=/; HttpOnly; SameSite=Lax; Max-Age='+age+(url.protocol==='https:'?'; Secure':'');
  if(p==='/api/login'&&post){
    const u=str(b.user,32,true).toLowerCase(),pw=str(b.password,180,true);
    if(!['mozo','cocinero','menus'].includes(u)||!await verify(u,pw,db))fail(401,'Usuario o contraseña incorrectos.');
    const token=hex(crypto.getRandomValues(new Uint8Array(32)));
    await db.login(await digest(token),u,Date.now()+86400000);
    return json({role:u},200,{'Set-Cookie':ck(token,86400),'X-Comanda-Session':token});
  }
  const session=cookie && await db.session(await digest(cookie));
  if(!session||!['mozo','cocinero','menus'].includes(session.role))fail(401,'Inicia sesión para continuar.');
  const role=session.role, waiter=()=>{if(role!=='mozo')fail(403,'Función reservada al mozo.')};
  if(p==='/api/me'&&get)return json({role});
  if(p==='/api/logout'&&post){await db.logout(await digest(cookie));return json({},200,{'Set-Cookie':ck('',0)})}
  if(get && (p==='/api/calendar'||p==='/api/report')){
    if(role==='cocinero')fail(403,'El calendario de ventas está disponible en salón y menús.');
    const date=url.searchParams.get('date'), scope=url.searchParams.get('scope')||(role==='menus'?'menus':'todo');
    if(!/^\d{4}-\d{2}-\d{2}$/.test(date||'')||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date)fail(400,'Fecha inválida.');
    if(!['todo','salon','menus'].includes(scope)||(role==='menus'&&scope!=='menus'))fail(403,'Consulta fuera de tu área.');
    return json(await db.salesReport(p==='/api/calendar',date,scope));
  }
  if(p==='/api/daily-menu'||p==='/api/daily-dish'||p==='/api/daily-sale'){
    if(role!=='menus')fail(403,'Función reservada a Venta de menús.');
    const today=new Date(Date.now()-5*3600000).toISOString().slice(0,10);
    if(p==='/api/daily-menu' && get){
      const date=url.searchParams.get('date')||today;
      if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date)fail(400,'Revisa la fecha.');
      return json(await db.menuDay(date));
    }
    if(!post || b.date!==today)fail(409,'Selecciona la fecha de hoy para registrar cambios.');
    const uuid=x=>typeof x==='string' && /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(x);
    if(!uuid(b.id))fail(400,'Plato inválido.');
    const revision=whole(b.revision,0,2147483646);
    if(p==='/api/daily-dish'){
      const name=str(b.name,80,true),cents=whole(b.cents,1,1000000);
      if(typeof b.available!=='boolean')fail(400,'Disponibilidad inválida.');
      if(!await db.saveDish({id:b.id,service_day:today,name,cents,available:b.available},revision))fail(409,'El plato cambió. Actualiza y vuelve a intentar.');
      return json({ok:true});
    }
    if(p==='/api/daily-sale'){
      if(!uuid(b.request))fail(400,'Identificador de venta inválido.');
      const qty=whole(b.qty,1,99);
      if(!await db.sellDish(b.request,b.id,revision,qty))fail(409,'El plato o su precio cambió. Actualiza antes de vender.');
      return json({ok:true});
    }
    fail(405,'Método no permitido.');
  }
  if(role==='menus')fail(403,'Esta cuenta es para la venta de menús.');
  if(p==='/api/menu'&&get){waiter();return json(await menu(db))}
  if(p==='/api/product'&&post){
    waiter();const id=str(b.id,50,true);if(!/^(p[0-9]+|x[a-f0-9-]{36})$/.test(id))fail(400,'Producto inválido.');
    const x={id,group:str(b.group,40,true),name:str(b.name,70,true),variant:str(b.variant,40),cents:whole(b.cents,0,1000000),available:whole(b.available,0,1)};
    const v=whole(b.version,0,999999);
    const result= await db.saveProduct(id,JSON.stringify(x),v);
    if(!result.meta.changes)fail(409,'La carta cambió en otro equipo. Actualiza y vuelve a intentar.');return json({ok:true});
  }
  if(p==='/api/orders'&&get){
    const history=url.searchParams.has('date');if(history)waiter();
    const cursor=Number(url.searchParams.get('before')||Number.MAX_SAFE_INTEGER);
    let rows;if(history){
      const date=url.searchParams.get('date');if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isSafeInteger(cursor))fail(400,'Fecha inválida.');
      rows=await db.history(date,cursor);
    }else{rows=await db.board()}
    const more=history&&rows.length>100;
    return json({more,orders:(more?rows.slice(0,100):rows).map(({request_id,...r})=>({...r,lines:JSON.parse(r.lines)}))});
  }
  if(p==='/api/orders'&&post){
    waiter();const request=str(b.request,60,true);if(!/^[a-zA-Z0-9-]{16,60}$/.test(request))fail(400,'Identificador inválido.');
    let prior=await db.prior(request);if(prior)return json(prior);
    const place=str(b.place,60,true),note=str(b.note,400);
    if(!Array.isArray(b.lines)||!b.lines.length||b.lines.length>100)fail(400,'Agrega productos al pedido.');
    const catalog=new Map((await menu(db)).map(x=>[x.id,x]));
    const lines=b.lines.map(l=>{const item=catalog.get(l.id);if(!item?.available)fail(409,(item?.name||'Producto')+' está agotado. Retíralo del pedido.');
      if(item.cents!==l.cents||item.name!==l.name||item.variant!==l.variant)fail(409,'La carta cambió. Retira y agrega de nuevo '+item.name+'.');
      return {id:item.id,name:item.name,variant:item.variant,cents:item.cents,qty:whole(l.qty,1,99)}});
    const total=lines.reduce((n,l)=>n+l.cents*l.qty,0),t=now();
    await db.insertOrder({request_id:request,place,note,lines:JSON.stringify(lines),total,apart:0,status:'Pendiente',created:t,updated:t});
    return json(await db.prior(request),201);
  }
  if(p==='/api/status'&&post){
    const transitions=role==='cocinero'?{'En preparación':'Pendiente','Listo':'En preparación'}:{'Entregado':'Listo','Anulado':'Pendiente'};
    if(!Object.hasOwn(transitions,b.next))fail(403,'Cambio de estado no permitido.');
    const res=await db.changeStatus(whole(b.id,1,Number.MAX_SAFE_INTEGER),transitions[b.next],b.next);
    if(!res.meta.changes)fail(409,'El pedido ya cambió de estado.');return json({ok:true});
  }
  fail(404,'Ruta no encontrada.');
}
export default {async fetch(req,env){const url=new URL(req.url);try{
  if(url.pathname.startsWith('/api/'))return await api(req,env,url);
  const asset=ASSETS[url.pathname];if(!Array.isArray(asset)||req.method!=='GET')return new Response('No encontrado',{status:404});
  return new Response(asset[1],{headers:{'Content-Type':asset[0], 'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff','Referrer-Policy':'same-origin'}});
}catch(e){if(!e.status)console.error(e.message);return json({error:e.status?e.message:'No se pudo guardar o consultar. Vuelve a intentar.'},e.status||500)}}};


