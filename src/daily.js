'use strict';

async function openDaily(pageStamp) {
  const host = $('#body');
  const today = day();
  host.innerHTML = '<div class="daily-toolbar"><label class="field">Fecha del menú<input type="date" id="daily-date"></label><button id="daily-refresh" class="light">Actualizar</button></div><div id="day-detail" aria-live="polite"></div>';
  const picker = $('#daily-date');
  const detail = $('#day-detail');
  picker.value = today;
  let version = 0;
  let report;
  const current = () => stamp === pageStamp && host.isConnected;
  const isToday = () => picker.value === day();
  const button = (action, label, style='light') => '<button type="button" class="'+style+'" data-action="'+action+'">'+label+'</button>';

  function openForm(title, fields, submit, onSave) {
    dialog.innerHTML = '<form><h2>'+esc(title)+'</h2>'+fields+'<p class="error" role="alert"></p><div class="row">'+button('close','Cancelar')+'<button class="primary" type="submit">'+esc(submit)+'</button></div></form>';
    const form = dialog.querySelector('form');
    const close = form.querySelector('[data-action=close]');
    close.onclick = () => dialog.close();
    form.onsubmit = async e => {
      e.preventDefault();
      if(form.dataset.saving)return;
      const saveButton=form.querySelector('[type=submit]');
      saveButton.disabled=close.disabled=true;
      form.dataset.saving='yes';
      try { await onSave(form); dialog.close(); await refresh(); }
      catch (error) { form.querySelector('.error').textContent=error.message; }
      finally { delete form.dataset.saving; saveButton.disabled=close.disabled=false; }
    };
    dialog.showModal();
    return form;
  }

  function editDish(dish) {
    const row = dish || {id:uuid(),name:'',cents:800,available:true,revision:0};
    const date = picker.value;
    const fields = '<label class="field">Nombre del plato<input name="dish" placeholder="Ej. Ají de gallina" maxlength="80" required value="'+esc(row.name)+'"></label>'+
      '<label class="field">Precio por menú (S/)<input name="price" type="number" min=".01" max="10000" step=".01" required value="'+row.cents/100+'"></label>'+
      '<div class="price-picks">'+button('eight','S/ 8')+button('ten','S/ 10')+'</div>'+
      '<label class="switch"><input type="checkbox" name="available" '+(row.available?'checked':'')+'>Disponible para vender</label>';
    const form=openForm(dish?'Editar plato':'Agregar plato del día',fields,'Guardar plato',async f=>{
      const values=new FormData(f);
      await api('daily-dish',{id:row.id,date,name:values.get('dish'),revision:row.revision,cents:Math.round(Number(values.get('price'))*100),available:values.has('available')});
      toast('Plato guardado');
    });
    form.querySelector('[data-action=eight]').onclick=()=>form.elements.price.value=8;
    form.querySelector('[data-action=ten]').onclick=()=>form.elements.price.value=10;
  }

  function sell(dish) {
    const request=uuid(), date=picker.value;
    const fields='<p class="sale-name">'+esc(dish.name)+'</p><p class="muted">'+sol(dish.cents)+' por menú</p>'+
      '<label class="field">Cantidad</label><div class="daily-stepper">'+button('less','−')+'<input aria-label="Cantidad de menús" name="qty" type="number" min="1" max="99" step="1" value="1" required>'+button('plus','+')+'</div>'+
      '<div class="total"><span>Total a cobrar</span><strong id="sale-amount"></strong></div>';
    const form=openForm('Registrar venta',fields,'Confirmar venta',async f=>{
      await api('daily-sale',{request,id:dish.id,revision:dish.revision,date,qty:Number(f.elements.qty.value)});
      toast('Venta registrada');
    });
    const qty=form.elements.qty;
    function showTotal(){form.querySelector('#sale-amount').textContent=sol(dish.cents*(Number(qty.value)||0))}
    for(const [selector,delta] of [['less',-1],['plus',1]])form.querySelector('[data-action='+selector+']').onclick=()=>{qty.value=Math.max(1,Math.min(99,(Number(qty.value)||1)+delta));showTotal()};
    qty.oninput=showTotal;showTotal();
  }

  function render() {
    const live=isToday();
    const list=report.dishes.map(d=>'<article class="dish-row"><div class="dish-info"><strong>'+esc(d.name)+'</strong><small>'+sol(d.cents)+(d.available?'':' · Agotado')+'</small></div>'+(live?'<button class="edit-dish" data-edit="'+esc(d.id)+'" aria-label="Editar '+esc(d.name)+'">Editar</button><button class="primary" data-sell="'+esc(d.id)+'" '+(d.available?'':'disabled')+'>Vender</button>':'')+'</article>').join('');
    const summary=report.groups.map(g=>'<div class="ledger-row"><div><strong>'+esc(g.name)+'</strong><small>'+g.qty+' × '+sol(g.unit_cents)+'</small></div><b>'+sol(g.total)+'</b></div>').join('');
    const sales=report.sales.map(s=>'<div class="ledger-row"><div><strong>'+esc(s.name)+'</strong><small>'+hour(s.sold_at)+' · '+s.qty+' × '+sol(s.unit_cents)+'</small></div><b>'+sol(s.qty*s.unit_cents)+'</b></div>').join('');
    detail.innerHTML='<div class="daily-stats"><div><span>Importe vendido</span><strong>'+sol(report.total)+'</strong></div><div><span>Menús vendidos</span><strong>'+report.qty+'</strong></div></div>'+
      '<div class="daily-layout"><section class="panel"><div class="daily-title"><h2>Platos del día</h2>'+(live?button('new','+ Agregar plato','primary'):'')+'</div>'+
      (list||'<p class="empty">'+(live?'Agrega el primer plato de hoy para empezar a vender.':'Sin platos guardados para esta fecha.')+'</p>')+'</section>'+
      '<section class="panel"><h2>Ventas por plato</h2>'+(summary||'<p class="empty">Aún no hay ventas en esta fecha.</p>')+
      (sales?'<details class="lower"><summary>Últimas ventas ('+report.sales.length+')</summary>'+sales+'</details>':'')+'</section></div>';
    if(live){
      detail.querySelector('[data-action=new]').onclick=()=>editDish();
      detail.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>editDish(report.dishes.find(d=>d.id===b.dataset.edit)));
      detail.querySelectorAll('[data-sell]').forEach(b=>b.onclick=()=>sell(report.dishes.find(d=>d.id===b.dataset.sell)));
    }
  }
  async function refresh(){
    const selected=picker.value,n=++version;
    if(!selected)return;
    detail.textContent='Consultando el día…';
    try {const result=await api('daily-menu?date='+encodeURIComponent(selected));if(!current()||n!==version)return;report=result;render()}
    catch(error){if(current()&&n===version)detail.textContent=error.message}
  }
  picker.onchange=refresh;
  $('#daily-refresh').onclick=refresh;
  await refresh();
}

