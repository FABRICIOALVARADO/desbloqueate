const money = n => 'S/ '+(Number(n)/100).toFixed(2);
const area = {todo:'Salón y menús',salon:'Salón',menus:'Menús'};
const pdfText = s => '<'+Array.from(String(s).replace(/[–—]/g,'-').replace(/[^\u0020-\u00ff]/g,' '),c=>c.charCodeAt(0).toString(16).padStart(2,'0')).join('')+'>';
function wrap(text,width){
  const lines=[];
  for(let rest=String(text);rest.length;){
    let n=rest.length<=width?rest.length:rest.lastIndexOf(' ',width);
    if(n<1)n=width;
    lines.push(rest.slice(0,n));rest=rest.slice(n).trimStart();
  }
  return lines;
}
export function dailyPdf(report){
  const pages=[];let page=[],y=0;
  function text(x,height,content,size=11,bold=false){page.push('BT /F'+(bold?'2':'1')+' '+size+' Tf 1 0 0 1 '+x+' '+height+' Tm '+pdfText(content)+' Tj ET')}
  function start(){page=[];pages.push(page);text(40,800,'PUERKING',24,true);text(40,779,'Reporte diario de ventas  /  '+report.date+'  /  '+area[report.scope],11);page.push('40 765 m 555 765 l S');y=740}
  function line(s,size=11,bold=false){for(const part of wrap(s,86)){if(y<65)start();text(40,y,part,size,bold);y-=17}}
  start();line('Total registrado   '+money(report.total),16,true);line(report.count+' operaciones');
  if(report.scope!=='menus')line('Salón entregado   '+money(report.salon));
  if(report.scope!=='salon')line('Venta de menús   '+money(report.menus));
  y-=9;
  for(const e of report.entries){if(y<105)start();
    const time=new Date(e.time).toLocaleTimeString('es-PE',{timeZone:'America/Lima',hour:'2-digit',minute:'2-digit',hour12:false});
    line(time+'   '+e.label+'   '+money(e.cents),12,true);
    for(const i of e.items)line('    '+i.qty+' × '+i.name+(i.variant?' · '+i.variant:'')+'   '+money(i.cents)+' c/u');
    y-=7;
  }
  if(!report.entries.length)line('Sin ventas registradas en esta fecha.');
  const objs=['','', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'];
  const ids=[];
  pages.forEach((p,i)=>{page=p;text(40,35,'Puerking   /   '+report.date+'     ·     Página '+(i+1)+' de '+pages.length,9);const stream=p.join('\n');const id=objs.length+1;ids.push(id+' 0 R');
    objs.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents '+(id+1)+' 0 R >>','<< /Length '+stream.length+' >>\nstream\n'+stream+'\nendstream')});
  objs[0]='<< /Type /Catalog /Pages 2 0 R >>';objs[1]='<< /Type /Pages /Kids ['+ids.join(' ')+'] /Count '+pages.length+' >>';
  let out='%PDF-1.4\n',offsets=[0];objs.forEach((s,i)=>{offsets.push(out.length);out+=(i+1)+' 0 obj\n'+s+'\nendobj\n'});
  const xref=out.length;out+='xref\n0 '+offsets.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(x=>String(x).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n';
  return new TextEncoder().encode(out);
}

