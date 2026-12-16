async function openCalendar(seq){
 const host=$('#body');let selected=day(),scope=role==='menus'?'menus':'todo',rev=0;
 const area={todo:'Salón y menús',salon:'Salón',menus:'Menús'};
 const friendly=d=>new Date(d+'T12:00:00Z').toLocaleDateString('es-PE',{day:'numeric',month:'long',year:'numeric',timeZone:'America/Lima'});
 const btn=(id,title)=>'<button class="light" id="'+id+'">'+title+'</button>';
 host.innerHTML='<div class="sales-layout"><section class="panel month-panel"><div class="row"><h2 id="cal-month"></h2><div>'+btn('prev-month','‹')+btn('next-month','›')+'</div></div><div class="cal-grid" id="dates"></div><div class="cal-tools"><label class="field">Ir a fecha<input type="date" id="pick-day"></label>'+btn('today','Hoy')+'</div></section><section id="statement" class="panel"></section></div>';
 const picker=$('#pick-day');
 function shiftMonth(offset){const date=new Date(selected.slice(0,7)+'-01T12:00:00Z');date.setUTCMonth(date.getUTCMonth()+offset);select(date.toISOString().slice(0,10))}
 function select(value){if(value){selected=value;refresh()}}
 $('#prev-month').ariaLabel='Mes anterior';$('#next-month').ariaLabel='Mes siguiente';
 $('#prev-month').onclick=()=>shiftMonth(-1);$('#next-month').onclick=()=>shiftMonth(1);$('#today').onclick=()=>select(day());picker.onchange=()=>select(picker.value);
 async function refresh(){
   const n=++rev, date=selected; picker.value=date;
   const month=date.slice(0,7), first=new Date(month+'-01T12:00:00Z');
   $('#cal-month').textContent=first.toLocaleDateString('es-PE',{month:'long',year:'numeric',timeZone:'UTC'});
   $('#statement').innerHTML='<p>Consultando ventas…</p>';$('#dates').replaceChildren();
   try{
    const args='?date='+date+'&scope='+scope;
    const [days,r]=await Promise.all([api('calendar'+args),api('report'+args)]);
    if(seq!==stamp||n!==rev)return;
    const map=new Map(days.map(d=>[d.day,d]));const length=new Date(Date.UTC(first.getUTCFullYear(),first.getUTCMonth()+1,0)).getUTCDate();
    let grid=['Lu','Ma','Mi','Ju','Vi','Sá','Do'].map(x=>'<small>'+x+'</small>').join('')+'<i></i>'.repeat((first.getUTCDay()+6)%7);
    for(let i=1;i<=length;i++){const target=month+'-'+String(i).padStart(2,'0'),entry=map.get(target);grid+='<button data-date="'+target+'" aria-label="'+esc(friendly(target)+(entry?', '+sol(entry.cents):''))+'" aria-pressed="'+(target===date)+'" class="'+(entry?'has-sales ':'')+(target===date?'picked':'')+'">'+i+'</button>'}
    $('#dates').innerHTML=grid;$('#dates').querySelectorAll('button').forEach(b=>b.onclick=()=>select(b.dataset.date));
    const filters=role==='mozo'?'<div class="report-filters">'+Object.entries(area).map(([v,k])=>'<button data-scope="'+v+'" aria-pressed="'+(v===scope)+'">'+k+'</button>').join('')+'</div>':'';
    $('#statement').innerHTML=filters+'<article id="print-report"><div class="eyebrow">Puerking · '+area[scope]+'</div><h2>'+esc(friendly(date))+'</h2><div class="report-total"><span>Ventas del día</span><strong>'+sol(r.total)+'</strong></div><p>'+r.count+' operaciones</p>'+
     (scope!=='menus'?'<div class="ledger-row"><span>Comandas entregadas</span><b>'+sol(r.salon)+'</b></div>':'')+(scope!=='salon'?'<div class="ledger-row"><span>Venta de menús</span><b>'+sol(r.menus)+'</b></div>':'')+
     '<h3 class="lower">Detalle de ventas</h3>'+r.entries.map(e=>'<section class="report-entry"><div class="row"><strong>'+esc(e.label)+'</strong><b>'+sol(e.cents)+'</b></div><small>'+esc(hour(e.time))+' · '+esc(e.source)+'</small>'+e.items.map(i=>'<div>'+i.qty+' × '+esc(i.name)+(i.variant?' · '+esc(i.variant):'')+' · '+sol(i.cents)+' c/u</div>').join('')+'</section>').join('')+(r.entries.length?'':'<p class="muted">Sin ventas en esta fecha.</p>')+'</article><div class="print-actions">'+btn('print-day','Imprimir')+'<button class="primary" id="pdf-day">Guardar PDF</button></div>';
    $('#statement').querySelectorAll('[data-scope]').forEach(b=>b.onclick=()=>{scope=b.dataset.scope;refresh()});
    $('#print-day').onclick=()=>window.print();
    $('#pdf-day').onclick=async()=>{try{const {dailyPdf}=await import('/reporte-pdf.mjs');const url=URL.createObjectURL(new Blob([dailyPdf(r)],{type:'application/pdf'}));const a=document.createElement('a');a.href=url;a.download='Puerking-'+r.date+'-'+r.scope+'.pdf';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000)}catch(e){toast('No se pudo generar el PDF. Intenta de nuevo.')}};
   }catch(e){if(seq===stamp&&n===rev){$('#statement').textContent=e.message;const retry=document.createElement('button');retry.textContent='Actualizar';retry.className='light';retry.onclick=refresh;$('#statement').append(retry)}}
 }
 await refresh();
}

