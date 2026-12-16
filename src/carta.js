function featureRail(){
 const groups=[['Combos','Combos',0],['Por peso','Carnes por peso',1],['Platos de fondo','Platos de fondo',2]].filter(([g])=>products.some(p=>p.group===g&&p.available));
 return '<div class="service-tools"><button class="service-choice" type="button" id="service-choice">'+esc(draft.place||'Mesa o para llevar')+'</button><button class="basket-link" type="button" id="basket-link">Ver comanda</button></div><div class="feature-rail">'+groups.map(([g,n,i])=>'<button class="feature" data-feature="'+esc(g)+'"><img alt="" src="/food/dish'+i+'.jpg"><span>'+esc(n)+'</span></button>').join('')+'</div>'
}
function openBasket(){
 const sheet=$('#basket'),ticket=$('#ticket');
 if(!ticket||sheet.open)return;
 const home=ticket.parentElement;
 sheet.replaceChildren(ticket);sheet.showModal();
 sheet.onclose=()=>{if(!home.isConnected){sheet.replaceChildren();return}home.insertBefore(ticket,home.querySelector('#jump'));};
}
function pickService(){
 const initial=draft.place.trim(), isPickup=initial.toLowerCase().startsWith('para llevar');
 dialog.innerHTML='<form class="sheet-body"><div class="sheet-header"><span>Servicio</span><button type="button" class="sheet-x" aria-label="Cerrar">×</button></div><h2>¿Dónde se entrega?</h2><div class="mode-tabs"><button type="button" data-mode="mesa">En mesa</button><button type="button" data-mode="llevar">Para llevar</button></div><label class="field" id="place-label"><span></span><input required maxlength="48"></label><button class="primary full">Guardar en comanda</button></form>';
 const input=dialog.querySelector('input');let mode;
 function setMode(v){mode=v;dialog.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.mode===mode));const pick=v==='llevar';dialog.querySelector('label span').textContent=pick?'Nombre o referencia (opcional)':'Número o nombre de mesa';input.required=!pick;input.placeholder=pick?'Ej. Fabricio':'Ej. 4';input.value=pick?(isPickup?initial.replace(/^para llevar\s*·?\s*/i,''):''):(!isPickup?initial.replace(/^mesa\s+/i,''):'')}
 dialog.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>setMode(b.dataset.mode));dialog.querySelector('.sheet-x').onclick=()=>dialog.close();setMode(isPickup?'llevar':'mesa');
 dialog.querySelector('form').onsubmit=e=>{e.preventDefault();const entry=input.value.trim();draft.place=mode==='llevar'?'Para llevar'+(entry?' · '+entry:''):'Mesa '+entry;save();$('#place').value=draft.place;$('#service-choice').textContent=draft.place;dialog.close()};
 dialog.showModal();
}
function choosePresentation(options){
 let item=options[0],qty=1;
 const label=item.group==='Por peso'?'Peso':(['Bebidas','Calientitos'].includes(item.group)?'Tamaño':'Presentación');
 dialog.innerHTML='<div class="sheet-body"><div class="sheet-header"><span>'+esc(item.group)+'</span><button class="sheet-x" aria-label="Cerrar">×</button></div><h2>'+esc(item.name)+'</h2><p class="sheet-label">'+label+'</p><div class="variant-options">'+options.map((p,i)=>'<button data-option="'+i+'"><strong>'+esc(p.variant||p.name)+'</strong><span>'+sol(p.cents)+'</span></button>').join('')+'</div><div class="sheet-amount"><b>Unidades</b><div class="qty"><button id="less-unit" aria-label="Restar una unidad">−</button><output id="selected-units">1</output><button id="more-unit" aria-label="Sumar una unidad">+</button></div></div><button class="primary full" id="apply-choice"></button></div>';
 const render=()=>{dialog.querySelectorAll('[data-option]').forEach(b=>b.setAttribute('aria-pressed',String(options[Number(b.dataset.option)]===item)));$('#selected-units').textContent=qty;$('#apply-choice').textContent='Agregar a comanda · '+sol(item.cents*qty);$('#less-unit').disabled=qty===1;$('#more-unit').disabled=qty>=99};
 dialog.querySelectorAll('[data-option]').forEach(b=>b.onclick=()=>{item=options[Number(b.dataset.option)];render()});
 $('#less-unit').onclick=()=>{qty=Math.max(1,qty-1);render()};$('#more-unit').onclick=()=>{qty=Math.min(99,qty+1);render()};
 dialog.querySelector('.sheet-x').onclick=()=>dialog.close();$('#apply-choice').onclick=()=>{if(addToDraft(item,qty))dialog.close()};render();dialog.showModal();
}

