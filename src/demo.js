// SOLO PARA LA VERSIÓN DE PRUEBA VISUAL. Datos inventados, no se publica en la app del estudio.
const empresas = ["Clínica Los Álamos SRL","Sanatorio del Parque SA","Geriátrico Rayito de Sol","Centro Médico Norte SRL","Laboratorio Andes SA","Residencia Las Glicinas","Policlínico San Jorge SA","Hogar Dulce Hogar SRL","Instituto Médico Sur SA","Consultorios Belgrano SRL","Óptica Mirada Clara","Kinesiología Movimiento SRL","Farmacia El Puente SCS","Centro de Día Arcoíris","Clínica Odontológica Sonrisa SA","Sanatorio Esperanza SRL"];
const deptos = ["Quilmes","CABA","Lomas","San Martin","San Isidro","LA MATANZA","Lanus","Morón"];
const estados = ["Inicio","Prueba","Sentencia","Liquidación","Embargo","Acuerdo","Vista de Causa"];
const iso = d => d.toISOString().slice(0,10);
const hoy = new Date();
const dias = n => { const x = new Date(hoy); x.setDate(x.getDate()+n); return iso(x); };
const uid = i => "00000000-0000-4000-8000-" + String(i).padStart(12,"0");
const db = { contribuyentes:[], expedientes:[], acuerdos:[], cuotas:[], recordatorios:[], reclamos:[] };
empresas.forEach((n,i) => db.contribuyentes.push({ id:uid(100+i), nombre:n, cuit:`30-${70000000+i*1234567}-${i%10}`, domicilio:`Calle Inventada ${100+i*37}, ${deptos[i%8]}`, telefono:`11 5${i}00-00${String(i).padStart(2,"0")}`, email:`administracion${i}@ejemplo.com`, notas:null, created_at:dias(-300+i) }));
for (let i=0;i<34;i++) { const e=empresas[i%empresas.length]; db.expedientes.push({ id:uid(500+i), numero:`${1200+i*37}/${16+(i%9)}`, contribuyente_id:uid(100+(i%empresas.length)), empresa:e, depto:deptos[i%8], juzgado:`Fed ${1+i%4}, Sec ${2+i%8}`, tipo:i%3?"OSPSA":"FATSA", monto_reclamado:15000+i*8731.5, monto_historico:null, fecha_inicio:dias(-2000+i*40), notas:i%2?"Historial de prueba:\n- 10/3/26 se pidió oficio\n- 2/5/26 contestó el banco\n- 20/8/26 se libró embargo":null, created_at:dias(-200+i), estado:estados[i%7], periodos:"01/2020 a 12/2021", ultima_fecha:dias(-i) }); }
for (let i=0;i<14;i++) { const e=empresas[i]; const n=3+(i%6); const total=60000+i*12500; db.acuerdos.push({ id:uid(900+i), numero_convenio:`CV-${2400+i}`, contribuyente_id:uid(100+i), contribuyente_nombre:e, expediente_id:i%2?uid(500+i):null, expediente_numero:i%2?db.expedientes[i].numero:null, tipo:i%2?"judicial":"extrajudicial", periodos:"Enero a Junio 2024", monto_total:total, cantidad_cuotas:n, notas:null, created_at:dias(-120+i), archivado:false });
  for (let k=1;k<=n;k++){ const v=dias(-100+i*3+k*30); db.cuotas.push({ id:uid(2000+i*20+k), acuerdo_id:uid(900+i), numero:k, monto:(total/n).toFixed(2), vencimiento:v, pagado: v < dias(-20) && (i+k)%3!==0, fecha_pago:null, created_at:dias(-120) }); } }
["Presentar liquidación","Pedir oficio al banco","Vencimiento de traslado","Llamar al contribuyente","Revisar embargo"].forEach((d,i)=>db.recordatorios.push({ id:uid(3000+i), expediente_id:uid(500+i), expediente_numero:db.expedientes[i].numero, descripcion:d, fecha:dias(i-2), visto:false, created_at:dias(-5) }));

let nextId = 90000;
// Modelo en memoria de las funciones de pagos de la base (mismo comportamiento que el SQL)
const r2 = n => Math.round((Number(n)||0)*100)/100;
function instalarPagos(db, nuevoId) {
  db.pagos = db.pagos || []; db.imputaciones = db.imputaciones || []; db.pagos_cambios = db.pagos_cambios || [];
  db.cuotas.forEach(c => { if (c.monto_pagado == null) c.monto_pagado = 0; });
  const ac = id => db.acuerdos.find(a => String(a.id) === String(id));
  const cu = id => db.cuotas.find(c => String(c.id) === String(id));
  function recalc(cid) {
    const c = cu(cid); if (!c) return;
    const imps = db.imputaciones.filter(i => String(i.cuota_id) === String(cid));
    const ap = r2(imps.reduce((t,i)=>t+i.monto,0));
    const ult = imps.map(i => db.pagos.find(p=>p.id===i.pago_id)?.fecha).sort().pop() || null;
    c.monto_pagado = ap; c.pagado = ap >= parseFloat(c.monto) - 0.01; c.fecha_pago = c.pagado ? ult : null;
  }
  function aplicar(pid, items) {
    const p = db.pagos.find(x=>x.id===pid); let tot = 0;
    for (const it of items||[]) {
      const m = r2(it.monto); if (!(m>0)) continue;
      const c = cu(it.cuota_id); if (!c) throw "Una de las cuotas ya no existe";
      const a = ac(c.acuerdo_id);
      if (a.contribuyente_nombre !== p.contribuyente_nombre) throw `La cuota ${c.numero} del convenio ${a.numero_convenio} es de otra empresa`;
      const otros = db.imputaciones.filter(i=>String(i.cuota_id)===String(c.id) && i.pago_id!==pid).reduce((t,i)=>t+i.monto,0);
      if (m > parseFloat(c.monto) - otros + 0.01) throw `La cuota ${c.numero} del convenio ${a.numero_convenio} quedaría pagada de más`;
      db.imputaciones.push({ id:nuevoId(), pago_id:pid, cuota_id:c.id, monto:m }); recalc(c.id); tot += m;
    }
    if (tot > p.monto + 0.01) throw "Se aplica más de lo que se pagó";
  }
  const det = pid => db.imputaciones.filter(i=>i.pago_id===pid).map(i=>{ const c=cu(i.cuota_id); return `Conv. ${ac(c.acuerdo_id).numero_convenio} cuota ${c.numero} $${i.monto}`; }).join("; ") || "sin cuotas";
  const snapshot = () => JSON.stringify([db.pagos, db.imputaciones, db.cuotas, db.pagos_cambios]);
  function restaurar(sn) { const [a,b,c,d] = JSON.parse(sn); db.pagos.splice(0,1e9,...a); db.imputaciones.splice(0,1e9,...b); db.cuotas.splice(0,1e9,...c); db.pagos_cambios.splice(0,1e9,...d); }
  function registrar(p, items) {
    const id = nuevoId();
    db.pagos.push({ id, contribuyente_nombre:p.contribuyente_nombre, fecha:p.fecha, monto:r2(p.monto), cuenta:p.cuenta||null, nota:p.nota||null, origen:p.origen||"registro", created_at:new Date().toISOString() });
    aplicar(id, items); return id;
  }
  const fns = {
    registrar_pago: a => registrar(a.p_pago, a.p_items),
    reimputar_pago: a => {
      if (!String(a.p_motivo||"").trim()) throw "Falta el motivo";
      const p = db.pagos.find(x=>x.id===a.p_pago); const antes = det(p.id);
      if (a.p_datos) { if (a.p_datos.fecha) p.fecha=a.p_datos.fecha; if (a.p_datos.monto) p.monto=r2(a.p_datos.monto); if ("cuenta" in a.p_datos) p.cuenta=a.p_datos.cuenta||null; if ("nota" in a.p_datos) p.nota=a.p_datos.nota||null; }
      const viejas = db.imputaciones.filter(i=>i.pago_id===p.id); db.imputaciones = db.imputaciones.filter(i=>i.pago_id!==p.id); viejas.forEach(i=>recalc(i.cuota_id));
      aplicar(p.id, a.p_items);
      db.pagos_cambios.push({ id:nuevoId(), pago_id:p.id, contribuyente_nombre:p.contribuyente_nombre, tipo:"reimputacion", motivo:a.p_motivo.trim(), detalle:`Antes: ${antes}. Ahora: ${det(p.id)}.`, created_at:new Date().toISOString() });
      return null;
    },
    borrar_pago: a => {
      const p = db.pagos.find(x=>x.id===a.p_pago); if (!p) return null;
      db.pagos_cambios.push({ id:nuevoId(), pago_id:p.id, contribuyente_nombre:p.contribuyente_nombre, tipo:"borrado", motivo:a.p_motivo, detalle:det(p.id), created_at:new Date().toISOString() });
      const viejas = db.imputaciones.filter(i=>i.pago_id===p.id); db.imputaciones = db.imputaciones.filter(i=>i.pago_id!==p.id); viejas.forEach(i=>recalc(i.cuota_id));
      db.pagos.splice(db.pagos.indexOf(p),1); return null;
    },
    marcar_cuota_pagada: a => {
      const c = cu(a.p_cuota); const x = ac(c.acuerdo_id); const falta = r2(parseFloat(c.monto) - (c.monto_pagado||0));
      if (falta <= 0.01) return null;
      return registrar({ contribuyente_nombre:x.contribuyente_nombre, fecha:a.p_fecha, monto:falta, cuenta:x.obra_social, origen:"cuota", nota:"Marcada como pagada en el convenio" }, [{ cuota_id:c.id, monto:falta }]);
    },
    desmarcar_cuota: a => {
      const imps = db.imputaciones.filter(i=>String(i.cuota_id)===String(a.p_cuota));
      imps.forEach(i => { const p=db.pagos.find(x=>x.id===i.pago_id); db.pagos_cambios.push({ id:nuevoId(), pago_id:p.id, contribuyente_nombre:p.contribuyente_nombre, tipo:"desmarcada", motivo:a.p_motivo||null, detalle:"cuota quitada", created_at:new Date().toISOString() }); });
      db.imputaciones = db.imputaciones.filter(i=>!imps.includes(i)); recalc(a.p_cuota);
      db.pagos = db.pagos.filter(p => !(["cuota","anterior"].includes(p.origen) && !db.imputaciones.some(i=>i.pago_id===p.id)));
      return null;
    },
  };
  return {
    rpc(fn, args) {
      if (!fns[fn]) return { status:404, body:{ message:`Could not find the function public.${fn}` } };
      const sn = snapshot();
      try { return { status:200, body: fns[fn](args) ?? null }; }
      catch (e) { restaurar(sn); return { status:400, body:{ message:String(e) } }; }
    },
    vista() {
      return db.pagos.map(p => { const ap = r2(db.imputaciones.filter(i=>i.pago_id===p.id).reduce((t,i)=>t+i.monto,0)); return { ...p, aplicado:ap, libre:r2(p.monto-ap), cantidad_cuotas: db.imputaciones.filter(i=>i.pago_id===p.id).length }; });
    },
  };
}

// Cuenta de cada convenio inventado y pagos de ejemplo
db.acuerdos.forEach((a,i) => { a.obra_social = ["OSPSA","FATSA","Solidaridad",null][i%4]; });
db.cuotas.forEach(c => { c.monto = parseFloat(c.monto); if (c.pagado) c.fecha_pago = c.vencimiento; });
const pagosDemo = instalarPagos(db, () => uid(nextId++));
db.cuotas.filter(c => c.pagado).forEach(c => { c.pagado = false; const a = db.acuerdos.find(x=>x.id===c.acuerdo_id); pagosDemo.rpc("registrar_pago", { p_pago:{ contribuyente_nombre:a.contribuyente_nombre, fecha:c.fecha_pago||c.vencimiento, monto:c.monto, cuenta:a.obra_social, origen:"anterior", nota:"Cuota marcada como pagada antes del registro de pagos" }, p_items:[{ cuota_id:c.id, monto:c.monto }] }); });
// un pago parcial, uno con saldo a favor y uno a la cuenta equivocada
{ const a = db.acuerdos[0]; const imp = db.cuotas.filter(c=>c.acuerdo_id===a.id && !c.pagado);
  if (imp[0]) pagosDemo.rpc("registrar_pago", { p_pago:{ contribuyente_nombre:a.contribuyente_nombre, fecha:dias(-3), monto:r2(imp[0].monto/2), cuenta:"FATSA", nota:"Transferencia, pagó a FATSA lo de OSPSA" }, p_items:[{ cuota_id:imp[0].id, monto:r2(imp[0].monto/2) }] }); }
{ const a = db.acuerdos[2]; const imp = db.cuotas.filter(c=>c.acuerdo_id===a.id && !c.pagado);
  if (imp[0]) pagosDemo.rpc("registrar_pago", { p_pago:{ contribuyente_nombre:a.contribuyente_nombre, fecha:dias(-1), monto:r2(imp[0].monto + 15000), cuenta:a.obra_social, nota:"Echeq" }, p_items:[{ cuota_id:imp[0].id, monto:imp[0].monto }] }); }

const val = v => { v = decodeURIComponent(v); return v.startsWith('"') ? v.slice(1,-1).replace(/\\"/g,'"') : v; };
function splitIn(s){ const out=[]; let cur="",q=false; for(let i=0;i<s.length;i++){const ch=s[i]; if(ch==='\\'){cur+=ch+s[++i];continue;} if(ch==='"'){q=!q;cur+=ch;continue;} if(ch===','&&!q){out.push(cur);cur="";continue;} cur+=ch;} if(cur)out.push(cur); return out.map(val); }
function match(r,k,v){ const [op,...rest]=v.split("."); const x=rest.join("."); const f=r[k];
  if(op==="eq") return String(f)===val(x); if(op==="neq") return String(f)!==val(x);
  if(op==="lt") return f!=null&&f<x; if(op==="lte") return f!=null&&f<=x; if(op==="gt") return f!=null&&f>x; if(op==="gte") return f!=null&&f>=x;
  if(op==="is") return x==="null"? f==null : String(f)===x;
  if(op==="ilike"||op==="like"){ const p=val(x).replace(/[*%]/g,"").toLowerCase(); return String(f??"").toLowerCase().includes(p); }
  if(op==="in") return splitIn(x.slice(1,-1)).map(String).includes(String(f));
  return true; }
function orMatch(r, expr){ const inner = decodeURIComponent(expr).replace(/^\(|\)$/g,""); return inner.split(",").some(part => { const [k,...rest]=part.split("."); return match(r,k,rest.join(".")); }); }
const resp = (status, body, total) => new Response(body===null?null:JSON.stringify(body), { status, headers:{ "content-type":"application/json", "content-range":`0-0/${total??0}` } });
const real = window.fetch.bind(window);
window.fetch = async (url, opts={}) => {
  const s = String(url);
  if (s.includes("/auth/v1/")) return resp(200, { access_token:"demo", refresh_token:"demo", user:{ email:"demo@ejemplo.com" } });
  const m = s.match(/\/rest\/v1\/(\w+)/); if (!m) return real(url, opts);
  const u = new URL(s); const tabla = m[1]; const method = (opts.method||"GET").toUpperCase();
  if (tabla === "rpc") { const r = pagosDemo.rpc(u.pathname.split("/").pop(), JSON.parse(opts.body||"{}")); return resp(r.status, r.body); }
  if (tabla === "pagos_estado") db.pagos_estado = pagosDemo.vista();
  if (!db[tabla]) db[tabla] = [];
  let rows = db[tabla].filter(r => { for (const [k,v] of u.searchParams) { if (["select","order","limit","offset"].includes(k)) continue; if (k==="or") { if(!orMatch(r,v)) return false; continue; } if (!match(r,k,v)) return false; } return true; });
  if (method==="POST") { const b=JSON.parse(opts.body||"{}"); const arr=(Array.isArray(b)?b:[b]).map(x=>({ id:uid(nextId++), created_at:new Date().toISOString(), ...x })); db[tabla].push(...arr); return resp(201, arr); }
  if (method==="PATCH") { const b=JSON.parse(opts.body||"{}"); rows.forEach(r=>Object.assign(r,b)); return resp(200, rows); }
  if (method==="DELETE") { db[tabla]=db[tabla].filter(r=>!rows.includes(r)); return resp(200, rows); }
  const ord = u.searchParams.get("order"); if (ord) { const [c,dir]=ord.split(",")[0].split("."); rows=rows.slice().sort((a,b)=>String(a[c]??"").localeCompare(String(b[c]??""),"es",{numeric:true})*(dir==="desc"?-1:1)); }
  const total = rows.length; const off=+(u.searchParams.get("offset")||0); const lim=+(u.searchParams.get("limit")||1000);
  return resp(200, method==="HEAD" ? null : rows.slice(off, off+lim), total);
};
try { if (!localStorage.getItem("sb_token") && !sessionStorage.getItem("sb_token")) { localStorage.setItem("sb_token","demo"); sessionStorage.setItem("sb_token","demo"); } } catch {}
