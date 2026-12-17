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
let nextId = 90000;
window.fetch = async (url, opts={}) => {
  const s = String(url);
  if (s.includes("/auth/v1/")) return resp(200, { access_token:"demo", refresh_token:"demo", user:{ email:"demo@ejemplo.com" } });
  const m = s.match(/\/rest\/v1\/(\w+)/); if (!m) return real(url, opts);
  const u = new URL(s); const tabla = m[1]; const method = (opts.method||"GET").toUpperCase();
  if (!db[tabla]) db[tabla] = [];
  let rows = db[tabla].filter(r => { for (const [k,v] of u.searchParams) { if (["select","order","limit","offset"].includes(k)) continue; if (k==="or") { if(!orMatch(r,v)) return false; continue; } if (!match(r,k,v)) return false; } return true; });
  if (method==="POST") { const b=JSON.parse(opts.body||"{}"); const arr=(Array.isArray(b)?b:[b]).map(x=>({ id:uid(nextId++), created_at:new Date().toISOString(), ...x })); db[tabla].push(...arr); return resp(201, arr); }
  if (method==="PATCH") { const b=JSON.parse(opts.body||"{}"); rows.forEach(r=>Object.assign(r,b)); return resp(200, rows); }
  if (method==="DELETE") { db[tabla]=db[tabla].filter(r=>!rows.includes(r)); return resp(200, rows); }
  const ord = u.searchParams.get("order"); if (ord) { const [c,dir]=ord.split("."); rows=rows.slice().sort((a,b)=>String(a[c]??"").localeCompare(String(b[c]??""),"es",{numeric:true})*(dir==="desc"?-1:1)); }
  const total = rows.length; const off=+(u.searchParams.get("offset")||0); const lim=+(u.searchParams.get("limit")||1000);
  return resp(200, method==="HEAD" ? null : rows.slice(off, off+lim), total);
};
try { if (!localStorage.getItem("sb_token") && !sessionStorage.getItem("sb_token")) { localStorage.setItem("sb_token","demo"); sessionStorage.setItem("sb_token","demo"); } } catch {}
