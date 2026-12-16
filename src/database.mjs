export class HostedDatabase {
  constructor(url,key){this.url=url+'/rest/v1/';this.headers={apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'}}
  async rows(table,params={},method='GET',body,prefer='return=representation'){
    const target=new URL(table,this.url);for(const [k,v] of Object.entries(params))target.searchParams.set(k,v);
    const response=await fetch(target,{method,headers:{...this.headers,Prefer:prefer},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(15000)});
    if(!response.ok){console.error('Database operation',table,method,response.status,(await response.json().catch(()=>({}))).code);throw Error('Database unavailable')}
    const text=await response.text();return text?JSON.parse(text):[]
  }
  async accounts(){const rows=await this.rows("staff_accounts",{select:"role,salt,verifier"});return Object.fromEntries(rows.map(r=>[r.role,{s:r.salt,h:r.verifier}]))}
  async salesReport(monthly,date,scope) {
    const name=monthly?'puerking_calendar':'puerking_sales_report';
    return this.rows('rpc/'+name,{},'POST',monthly?{p_start:date,p_scope:scope}:{p_day:date,p_scope:scope});
  }
  async menuDay(date){return this.rows('rpc/puerking_day',{},'POST',{p_day:date})}
  async saveDish(dish,revision){
    const rows=revision===0
      ?await this.rows('menu_dishes',{on_conflict:'id'},'POST',dish,'resolution=ignore-duplicates,return=representation')
      :await this.rows('menu_dishes',{id:'eq.'+dish.id,service_day:'eq.'+dish.service_day,revision:'eq.'+revision},'PATCH',{name:dish.name,cents:dish.cents,available:dish.available,revision:revision+1});
    return rows.length===1;
  }
  async sellDish(request,id,revision,qty){
    return this.rows('rpc/puerking_sell',{},'POST',{p_request:request,p_dish:id,p_revision:revision,p_qty:qty});
  }
  async products(){return {results:await this.rows('products',{select:'data,version'})}}
  async session(t){return (await this.rows('sessions',{select:'role',token:'eq.'+t,expires:'gt.'+Date.now(),limit:1}))[0]}
  async login(token,role,expires){await this.rows('sessions',{expires:'lte.'+Date.now()},'DELETE',undefined,'return=minimal');await this.rows('sessions',{},'POST',{token,role,expires},'return=minimal')}
  async logout(t){await this.rows('sessions',{token:'eq.'+t},'DELETE',undefined,'return=minimal')}
  async saveProduct(id,data,v){const rows=v?await this.rows('products',{id:'eq.'+id,version:'eq.'+v},'PATCH',{data,version:v+1}):await this.rows('products',{on_conflict:'id'},'POST',{id,data,version:1},'resolution=ignore-duplicates,return=representation');return {meta:{changes:rows.length}}}
  async history(date,before){const start=new Date(date+'T05:00:00Z');const end=new Date(start.getTime()+86400000);return this.rows('orders',{and:'(created.gte.'+start.toISOString()+',created.lt.'+end.toISOString()+')',id:'lt.'+Math.min(before,2147483647),order:'id.desc',limit:101})}
  async board(){const result=[];let after=0;while(true){const rows=await this.rows('orders',{status:'in.(Pendiente,"En preparación",Listo)',id:'gt.'+after,order:'id.asc',limit:500});result.push(...rows);if(rows.length<500)return result;after=rows.at(-1).id}}
  async prior(request){return (await this.rows('orders',{select:'id',request_id:'eq.'+request,limit:1}))[0]}
  async insertOrder(row){await this.rows('orders',{on_conflict:'request_id'},'POST',row,'resolution=ignore-duplicates,return=minimal')}
  async changeStatus(id,previous,next){const rows=await this.rows('orders',{id:'eq.'+id,status:'eq.'+previous},'PATCH',{status:next,updated:new Date().toISOString()});return {meta:{changes:rows.length}}}
}


