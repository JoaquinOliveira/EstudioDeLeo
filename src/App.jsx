import { useState, useEffect, useRef } from "react";
import { hoyLocal, diasDesde, fmtFecha, sumarMeses, ultimoHabil } from "./lib/fechas.js";
import { leerPlantilla, guardarPlantilla, restaurarPlantilla, datosReclamo, completar, linkGmail, linkMailto, linkWhatsapp, telWhatsapp, impagosCsv, impagosHtmlImprimir, ars } from "./lib/reclamos.js";
import { PagoModal, PagosTab } from "./Pagos.jsx";
import { CUENTAS, CUENTA_POR_TIPO, saldoCuota, esParcial, r2, mensajeError } from "./lib/pagos.js";
import { TIPOS_CONVENIO, FIRMANTES, parsePeriodos, fmtRango, fmtPeriodos, montoEnLetras, descargarBlob, MESES, periodosConvenio, montoConvenio, autosPorDefecto } from "./lib/convenio.js";

const SB_URL = import.meta.env.VITE_SB_URL;
const SB_KEY = import.meta.env.VITE_SB_KEY;
const PAGE = 50;

const H = (token) => ({
  "apikey": SB_KEY,
  "Authorization": `Bearer ${token || SB_KEY}`,
  "Content-Type": "application/json",
  "Prefer": "return=representation"
});

const DEPTO_COLORS = {
  "Quilmes":          { bg: "rgba(59,130,246,0.15)",  text: "#2563eb", dot: "#3b82f6" },
  "CABA":             { bg: "rgba(234,179,8,0.15)",   text: "#b45309", dot: "#eab308" },
  "Lomas":            { bg: "rgba(34,197,94,0.15)",   text: "#15803d", dot: "#22c55e" },
  "San Martin":       { bg: "rgba(168,85,247,0.15)",  text: "#7e22ce", dot: "#a855f7" },
  "San Isidro":       { bg: "rgba(249,115,22,0.15)",  text: "#c2410c", dot: "#f97316" },
  "LA MATANZA":       { bg: "rgba(236,72,153,0.15)",  text: "#be185d", dot: "#ec4899" },
  "Lanus":            { bg: "rgba(20,184,166,0.15)",  text: "#0f766e", dot: "#14b8a6" },
  "Morón":            { bg: "rgba(239,68,68,0.15)",   text: "#b91c1c", dot: "#ef4444" },
  "Moreno":           { bg: "rgba(251,191,36,0.15)",  text: "#92400e", dot: "#f59e0b" },
  "Escobar":          { bg: "rgba(99,102,241,0.15)",  text: "#4338ca", dot: "#6366f1" },
  "Mercedes":         { bg: "rgba(16,185,129,0.15)",  text: "#065f46", dot: "#10b981" },
  "AVELLANEDA/LANUS": { bg: "rgba(244,63,94,0.15)",   text: "#be123c", dot: "#f43f5e" },
};
const DEPTO_COLORS_DARK = {
  "Quilmes":          { bg: "rgba(59,130,246,0.15)",  text: "#93c5fd", dot: "#3b82f6" },
  "CABA":             { bg: "rgba(234,179,8,0.15)",   text: "#fde047", dot: "#eab308" },
  "Lomas":            { bg: "rgba(34,197,94,0.15)",   text: "#86efac", dot: "#22c55e" },
  "San Martin":       { bg: "rgba(168,85,247,0.15)",  text: "#d8b4fe", dot: "#a855f7" },
  "San Isidro":       { bg: "rgba(249,115,22,0.15)",  text: "#fdba74", dot: "#f97316" },
  "LA MATANZA":       { bg: "rgba(236,72,153,0.15)",  text: "#f9a8d4", dot: "#ec4899" },
  "Lanus":            { bg: "rgba(20,184,166,0.15)",  text: "#5eead4", dot: "#14b8a6" },
  "Morón":            { bg: "rgba(239,68,68,0.15)",   text: "#fca5a5", dot: "#ef4444" },
  "Moreno":           { bg: "rgba(251,191,36,0.15)",  text: "#fcd34d", dot: "#f59e0b" },
  "Escobar":          { bg: "rgba(99,102,241,0.15)",  text: "#a5b4fc", dot: "#6366f1" },
  "Mercedes":         { bg: "rgba(16,185,129,0.15)",  text: "#6ee7b7", dot: "#10b981" },
  "AVELLANEDA/LANUS": { bg: "rgba(244,63,94,0.15)",   text: "#fda4af", dot: "#f43f5e" },
};
const DC_LIGHT = { bg: "rgba(100,100,120,0.12)", text: "#6b7280", dot: "#9ca3af" };
const DC_DARK  = { bg: "rgba(100,100,120,0.2)",  text: "#a1a1b5", dot: "#666" };

const TIPO_COLORS_LIGHT  = { "FATSA": { bg: "rgba(239,68,68,0.12)",  text: "#b91c1c" }, "OSPSA": { bg: "rgba(59,130,246,0.12)", text: "#1d4ed8" } };
const TIPO_COLORS_DARK   = { "FATSA": { bg: "rgba(239,68,68,0.15)",  text: "#fca5a5" }, "OSPSA": { bg: "rgba(59,130,246,0.15)", text: "#93c5fd" } };

const ESTADO_COLORS_LIGHT = {
  "Inicio":        { bg: "rgba(100,100,120,0.12)", text: "#6b7280" },
  "Prueba":        { bg: "rgba(251,191,36,0.15)",  text: "#92400e" },
  "Sentencia":     { bg: "rgba(34,197,94,0.15)",   text: "#15803d" },
  "Liquidación":   { bg: "rgba(168,85,247,0.15)",  text: "#7e22ce" },
  "Embargo":       { bg: "rgba(249,115,22,0.15)",  text: "#c2410c" },
  "Acuerdo":       { bg: "rgba(16,185,129,0.15)",  text: "#065f46" },
  "Vista de Causa":{ bg: "rgba(99,102,241,0.15)",  text: "#4338ca" },
  "Concurso":      { bg: "rgba(234,179,8,0.15)",   text: "#b45309" },
  "Quiebra":       { bg: "rgba(239,68,68,0.15)",   text: "#b91c1c" },
  "Archivada":     { bg: "rgba(100,100,120,0.12)", text: "#9ca3af" },
"Desconoce Domicilio":{ bg: "rgba(99,102,241,0.15)",  text: "#4338ca" },
};
const ESTADO_COLORS_DARK = {
  "Inicio":        { bg: "rgba(100,100,120,0.2)",  text: "#a1a1b5" },
  "Prueba":        { bg: "rgba(251,191,36,0.15)",  text: "#fcd34d" },
  "Sentencia":     { bg: "rgba(34,197,94,0.15)",   text: "#86efac" },
  "Liquidación":   { bg: "rgba(168,85,247,0.15)",  text: "#d8b4fe" },
  "Embargo":       { bg: "rgba(249,115,22,0.15)",  text: "#fdba74" },
  "Acuerdo":       { bg: "rgba(16,185,129,0.15)",  text: "#6ee7b7" },
  "Vista de Causa":{ bg: "rgba(99,102,241,0.15)",  text: "#a5b4fc" },
  "Concurso":      { bg: "rgba(234,179,8,0.15)",   text: "#fde047" },
  "Quiebra":       { bg: "rgba(239,68,68,0.15)",   text: "#fca5a5" },
  "Archivada":     { bg: "rgba(100,100,120,0.15)", text: "#6b7280" },
"Desconoce Domicilio": { bg: "rgba(100,100,120,0.15)", text: "#6b7280" },
};

const DEPTOS  = ["Quilmes","CABA","San Martin","Lomas","San Isidro","LA MATANZA","Lanus","Morón","Moreno","Escobar","Mercedes","AVELLANEDA/LANUS"];
const TIPOS   = ["FATSA","OSPSA"];
const ESTADOS = ["Inicio","Prueba","Sentencia","Liquidación","Embargo","Acuerdo","Vista de Causa","Concurso","Quiebra","Archivada", "Desconoce Domicilio"];

// ── Helpers ───────────────────────────────────────────────────────────────
// Dispatcher para manejar 401 globalmente
let _onUnauth = null;
function setUnauthHandler(fn) { _onUnauth = fn; }
// Solo 401 (sesión vencida) cierra la sesión. Un 403 es "la base no permite esto" y antes
// sacaba a la persona de la app sin decir nada (por ejemplo al guardar un convenio).
function checkAuth(r) { if (r.status === 401) { _onUnauth?.(); return true; } return false; }

// La sesión queda guardada en el navegador (localStorage), así refrescar la página, abrir otra
// pestaña o reabrir la app instalada en el celu no pide entrar de nuevo. Se borra con Cerrar sesión.
const sesion = {
  get(k) {
    try {
      let v = localStorage.getItem(k);
      if (!v) { v = sessionStorage.getItem(k); if (v) { localStorage.setItem(k, v); sessionStorage.removeItem(k); } }
      return v;
    } catch { return null; }
  },
  set(k, v) { try { localStorage.setItem(k, v); } catch {} },
  borrar() { for (const k of ["sb_token","sb_refresh"]) { try { localStorage.removeItem(k); sessionStorage.removeItem(k); } catch {} } },
};

// La sesión de Supabase dura una hora. Antes, pasada la hora, la app sacaba a la persona en
// medio de lo que estuviera haciendo. Ahora renueva la sesión sola con el refresh token.
let _onNewToken = null;
function setNewTokenHandler(fn) { _onNewToken = fn; }
let _renovando = null;
async function renovarSesion() {
  const rt = sesion.get("sb_refresh");
  if (!rt) return null;
  if (!_renovando) {
    _renovando = fetch(`${SB_URL}/auth/v1/token?grant_type=refresh_token`, {
      method:"POST", headers:{ "apikey":SB_KEY, "Content-Type":"application/json" }, body: JSON.stringify({ refresh_token: rt })
    }).then(r => r.ok ? r.json() : null).catch(() => null).then(d => {
      _renovando = null;
      if (!d?.access_token) return null;
      sesion.set("sb_token", d.access_token);
      if (d.refresh_token) sesion.set("sb_refresh", d.refresh_token);
      _onNewToken?.(d.access_token);
      return d.access_token;
    });
  }
  return _renovando;
}
async function fetch(url, opts = {}) {
  let r = await globalThis.fetch(url, opts);
  if (r.status === 401 && String(url).includes("/rest/v1/")) {
    const nuevo = await renovarSesion();
    if (nuevo) r = await globalThis.fetch(url, { ...opts, headers: { ...(opts.headers||{}), "Authorization": `Bearer ${nuevo}` } });
  }
  return r;
}

async function sbGet(path, token) {
  const r = await fetch(`${SB_URL}/rest/v1/${path}`, { headers: H(token) });
  if (checkAuth(r)) return [];
  const data = await r.json();
  return Array.isArray(data) ? data : [];
}
async function sbCount(path, token) {
  const r = await fetch(`${SB_URL}/rest/v1/${path}`, { headers: { ...H(token), "Prefer":"count=exact", "Range":"0-0" } });
  if (checkAuth(r)) return 0;
  return parseInt(r.headers.get("Content-Range")?.split("/")[1] || 0);
}
async function sbPost(table, data, token) {
  const r = await fetch(`${SB_URL}/rest/v1/${table}`, { method:"POST", headers:H(token), body:JSON.stringify(data) });
  if (checkAuth(r)) return null;
  return r.json();
}
// Si la base no deja modificar la fila (permisos), PostgREST responde 200 con una lista vacía.
// Antes eso se tomaba como "guardado"; ahora cuenta como error, así no se pierde el cambio en silencio.
async function filasAfectadas(r) {
  if (!r.ok) return false;
  try { const d = await r.json(); return Array.isArray(d) ? d.length > 0 : true; } catch { return true; }
}
async function sbPatch(table, id, data, token) {
  const r = await fetch(`${SB_URL}/rest/v1/${table}?id=eq.${id}`, { method:"PATCH", headers:H(token), body:JSON.stringify(data) });
  if (checkAuth(r)) return false;
  return filasAfectadas(r);
}
async function sbDelete(table, id, token) {
  const r = await fetch(`${SB_URL}/rest/v1/${table}?id=eq.${id}`, { method:"DELETE", headers:H(token) });
  if (checkAuth(r)) return false;
  return filasAfectadas(r);
}
// Igual que sbPost pero devuelve null si la base rechazó el alta (tabla inexistente, permisos)
async function sbInsert(table, data, token) {
  const r = await fetch(`${SB_URL}/rest/v1/${table}`, { method:"POST", headers:H(token), body:JSON.stringify(data) });
  if (checkAuth(r) || !r.ok) return null;
  const d = await r.json().catch(()=>null);
  return Array.isArray(d) ? d[0] || null : d;
}

// Llama a una función de la base (registro de pagos). Devuelve { ok, data, error }
async function sbRpc(fn, args, token) {
  const r = await fetch(`${SB_URL}/rest/v1/rpc/${fn}`, { method:"POST", headers:H(token), body:JSON.stringify(args||{}) });
  if (checkAuth(r)) return { ok:false, error:{ message:"sesión vencida" } };
  const d = await r.json().catch(()=>null);
  return r.ok ? { ok:true, data:d } : { ok:false, error:d };
}

// Copia completa: baja todas las tablas de a 1000 filas (el tope de Supabase por pedido)
const TABLAS_PAGOS = ["pagos","imputaciones","pagos_cambios"]; // si la base todavía no las tiene, la copia sigue sin ellas
const TABLAS_COPIA = ["expedientes","contribuyentes","acuerdos","cuotas","recordatorios","seguimientos","reclamos",...TABLAS_PAGOS];
async function bajarTablaCompleta(tabla, token) {
  const filas = [];
  for (let desde = 0; ; desde += 1000) {
    const r = await fetch(`${SB_URL}/rest/v1/${tabla}?select=*&order=id.asc`, { headers: { ...H(token), "Range-Unit":"items", "Range":`${desde}-${desde + 999}` } });
    if (checkAuth(r)) throw new Error("sesión vencida");
    if (!r.ok) throw new Error(`no se pudo leer ${tabla}`);
    const parte = await r.json();
    if (!Array.isArray(parte)) throw new Error(`no se pudo leer ${tabla}`);
    filas.push(...parte);
    if (parte.length < 1000) return filas;
  }
}
async function armarCopiaCompleta(token) {
  const datos = {}, filas = {};
  for (const t of TABLAS_COPIA) {
    try { datos[t] = await bajarTablaCompleta(t, token); }
    catch (e) { if (TABLAS_PAGOS.includes(t) && !String(e.message).includes("sesión")) continue; throw e; }
    filas[t] = datos[t].length;
  }
  return { estudio:"Estudio Jurídico De Leo", creada:new Date().toISOString(), filas, datos };
}

// Cuota con pago parcial: para impagos y el resumen cuenta lo que falta
function conSaldo(c) {
  if (!((parseFloat(c.monto_pagado) || 0) > 0)) return c;
  return { ...c, monto_original: parseFloat(c.monto), monto: String(saldoCuota(c)), parcial: true };
}

// Lista de textos para filtros in.(...) de PostgREST, con comillas y escapes
function inLista(nombres) {
  return encodeURIComponent(nombres.map(n => `"${String(n).replace(/\\/g,"\\\\").replace(/"/g,'\\"')}"`).join(","));
}

// ── Sub-components ────────────────────────────────────────────────────────
function Badge({ label, colorMap }) {
  const c = colorMap?.[label] || { bg:"rgba(100,100,120,0.15)", text:"var(--text-muted)" };
  return <span style={{ background:c.bg, color:c.text, padding:"3px 9px", borderRadius:4, fontSize:11, fontFamily:"DM Mono,monospace", fontWeight:500, whiteSpace:"nowrap" }}>{label||"—"}</span>;
}

function DeptoTag({ depto, dark }) {
  if (!depto) return <span style={{ color:"var(--text-muted)" }}>—</span>;
  const MAP = dark ? DEPTO_COLORS_DARK : DEPTO_COLORS;
  const DC  = dark ? DC_DARK : DC_LIGHT;
  const c = MAP[depto] || DC;
  return (
    <span style={{ display:"inline-flex", alignItems:"center", gap:5, background:c.bg, color:c.text, padding:"3px 9px", borderRadius:4, fontSize:11, fontFamily:"DM Mono,monospace" }}>
      <span style={{ width:6, height:6, borderRadius:"50%", background:c.dot, flexShrink:0 }} />{depto}
    </span>
  );
}

function Fmonto({ n }) {
  if (!n) return <span style={{ color:"var(--text-muted)" }}>—</span>;
  return <span style={{ fontFamily:"DM Mono,monospace", fontSize:12, color:"var(--accent)" }}>{"ARS "+parseFloat(n).toLocaleString("es-AR",{minimumFractionDigits:0,maximumFractionDigits:0})}</span>;
}

function Toast({ msg, type, visible }) {
  return <div className="edl-toast" style={{ position:"fixed", bottom:28, right:28, background:type==="error"?"#dc2626":"#16a34a", color:"#fff", padding:"14px 20px", borderRadius:8, fontSize:13.5, fontWeight:500, zIndex:999, transform:visible?"translateY(0)":"translateY(80px)", opacity:visible?1:0, transition:"all 0.3s ease", pointerEvents:"none" }}>{msg}</div>;
}

// Ventanas abiertas, de la más vieja a la más nueva. Escape, el botón Atrás del celu o del
// navegador, y deslizar con el dedo cierran solo la de arriba.
const modalesAbiertos = [];
let tokModal = 0;
let ignorarPop = 0;
let alVolverAtras = null; // la app lo usa para seguir la dirección (#/expedientes, etc.)
const esCelular = () => typeof window !== "undefined" && !!window.matchMedia?.("(max-width: 760px)").matches;
if (typeof window !== "undefined") {
  window.addEventListener("keydown", e => {
    if (e.key !== "Escape" || !modalesAbiertos.length) return;
    e.preventDefault();
    modalesAbiertos[modalesAbiertos.length - 1].cerrar.current?.();
  });
  window.addEventListener("popstate", e => {
    if (ignorarPop > 0) { ignorarPop--; return; }
    const tok = e.state?.edlModal || 0;
    for (let i = modalesAbiertos.length - 1; i >= 0; i--) {
      const m = modalesAbiertos[i];
      if (m.tok > tok) { m.desdeAtras = true; m.cerrar.current?.(); } else break;
    }
    alVolverAtras?.();
  });
}

// ¿El dedo empezó sobre algo que se desplaza de costado (una tabla ancha)?
function enScrollHorizontal(el, tope) {
  for (let n = el; n && n !== tope && n !== document.body; n = n.parentElement) {
    if (n.scrollWidth > n.clientWidth + 2) {
      const ox = getComputedStyle(n).overflowX;
      if (ox === "auto" || ox === "scroll") return true;
    }
    if (n.tagName === "INPUT" || n.tagName === "TEXTAREA" || n.tagName === "SELECT") return true;
  }
  return false;
}

function Modal({ open, onClose, title, children, width=700 }) {
  const cerrar = useRef(onClose);
  cerrar.current = onClose;
  const caja = useRef(null);
  const dedo = useRef(null);
  useEffect(() => {
    if (!open) return;
    const entrada = { tok: ++tokModal, cerrar, desdeAtras: false };
    modalesAbiertos.push(entrada);
    try { history.pushState({ ...(history.state || {}), edlModal: entrada.tok }, ""); } catch {}
    document.body.style.overflow = "hidden";
    return () => {
      const i = modalesAbiertos.indexOf(entrada);
      if (i >= 0) modalesAbiertos.splice(i, 1);
      if (!modalesAbiertos.length) document.body.style.overflow = "";
      if (!entrada.desdeAtras) setTimeout(() => {
        if (history.state?.edlModal === entrada.tok) { ignorarPop++; history.back(); }
      }, 0);
    };
  }, [open]);

  // Deslizar con el dedo (celular): hacia la derecha cierra, o hacia abajo desde la parte de arriba
  function tocar(e) {
    if (!esCelular() || e.touches.length !== 1) { dedo.current = null; return; }
    const t = e.touches[0];
    const desdeCabeza = !!e.target.closest?.(".edl-modal-cabeza");
    const desdeBorde = t.clientX < 30;
    if (!desdeBorde && !desdeCabeza && enScrollHorizontal(e.target, caja.current)) { dedo.current = null; return; }
    dedo.current = { x: t.clientX, y: t.clientY, t: Date.now(), modo: null, desdeCabeza, dx: 0, dy: 0 };
  }
  function mover(e) {
    const d = dedo.current; if (!d || !caja.current) return;
    const t = e.touches[0]; d.dx = t.clientX - d.x; d.dy = t.clientY - d.y;
    if (!d.modo) {
      if (Math.abs(d.dx) > 12 && d.dx > 0 && Math.abs(d.dx) > Math.abs(d.dy) * 1.4) d.modo = "x";
      else if (d.desdeCabeza && d.dy > 12 && d.dy > Math.abs(d.dx) * 1.4) d.modo = "y";
      else if (Math.abs(d.dy) > 12 || Math.abs(d.dx) > 12) { dedo.current = null; return; }
      else return;
    }
    caja.current.style.transition = "none";
    caja.current.style.transform = d.modo === "x" ? `translateX(${Math.max(0, d.dx)}px)` : `translateY(${Math.max(0, d.dy)}px)`;
  }
  function soltar() {
    const d = dedo.current; dedo.current = null;
    const el = caja.current; if (!d || !d.modo || !el) return;
    const dist = d.modo === "x" ? d.dx : d.dy;
    const rapido = dist / Math.max(1, Date.now() - d.t) > 0.6;
    el.style.transition = "transform 0.2s ease";
    if (dist > 110 || (rapido && dist > 40)) {
      el.style.transform = d.modo === "x" ? "translateX(105%)" : "translateY(105%)";
      setTimeout(() => cerrar.current?.(), 170);
    } else {
      el.style.transform = "";
    }
  }

  if (!open) return null;
  return (
    <div className="edl-modal-fondo" onClick={onClose} style={{ position:"fixed", inset:0, background:"rgba(0,0,0,0.5)", zIndex:200, display:"flex", alignItems:"center", justifyContent:"center", backdropFilter:"blur(4px)" }}>
      <div ref={caja} className="edl-modal" role="dialog" aria-modal="true" onClick={e=>e.stopPropagation()} onTouchStart={tocar} onTouchMove={mover} onTouchEnd={soltar} onTouchCancel={soltar} style={{ background:"var(--bg-panel)", border:"1px solid var(--border)", borderRadius:14, width, maxWidth:"95vw", maxHeight:"90vh", display:"flex", flexDirection:"column", overflow:"hidden" }}>
        <div className="edl-modal-cabeza" style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", gap:12, padding:"26px 32px 18px", borderBottom:"1px solid var(--border)", flexShrink:0 }}>
          <div style={{ fontFamily:"Playfair Display,serif", fontSize:22, fontWeight:700, color:"var(--text-primary)", minWidth:0, overflowWrap:"anywhere" }}>{title}</div>
          <button className="edl-modal-cerrar" onClick={onClose} aria-label="Cerrar" title="Cerrar (Esc)" style={{ background:"var(--bg-elevated)", border:"1px solid var(--border)", borderRadius:8, color:"var(--text-secondary)", fontSize:22, cursor:"pointer", width:36, height:36, lineHeight:1, flexShrink:0, display:"flex", alignItems:"center", justifyContent:"center" }}>×</button>
        </div>
        <div className="edl-modal-cuerpo" style={{ overflowY:"auto", padding:"22px 32px 32px", flex:1, overscrollBehavior:"contain" }}>
          {children}
        </div>
      </div>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <div style={{ display:"flex", flexDirection:"column", gap:7 }}>
      <label style={{ fontFamily:"DM Mono,monospace", fontSize:10, letterSpacing:"0.12em", textTransform:"uppercase", color:"var(--text-muted)" }}>{label}</label>
      {children}
    </div>
  );
}

function Pagination({ page, total, pageSize, onChange }) {
  const pages = Math.ceil(total/pageSize);
  if (pages<=1) return null;
  return (
    <div style={{ display:"flex", gap:6, alignItems:"center", padding:"14px 20px", borderTop:"1px solid var(--border)" }}>
      <span style={{ fontSize:12, color:"var(--text-muted)", fontFamily:"DM Mono,monospace", marginRight:8 }}>{total.toLocaleString("es-AR")} registros</span>
      <button onClick={()=>onChange(page-1)} disabled={page===1} style={{ background:"var(--btn-ghost-bg)", color:"var(--btn-ghost-text)", border:"1px solid var(--btn-ghost-border)", borderRadius:7, padding:"4px 10px", fontSize:12, cursor:"pointer", opacity:page===1?0.4:1 }}>‹</button>
      {Array.from({length:Math.min(5,pages)},(_,i)=>{
        let p = page<=3 ? i+1 : page-2+i;
        if(p>pages) return null;
        return <button key={p} onClick={()=>onChange(p)} style={{ padding:"4px 10px", fontSize:12, cursor:"pointer", borderRadius:7, border:"1px solid", background:p===page?"var(--accent)":"var(--btn-ghost-bg)", color:p===page?"#000":"var(--btn-ghost-text)", borderColor:p===page?"var(--accent)":"var(--btn-ghost-border)" }}>{p}</button>;
      })}
      <button onClick={()=>onChange(page+1)} disabled={page===pages} style={{ background:"var(--btn-ghost-bg)", color:"var(--btn-ghost-text)", border:"1px solid var(--btn-ghost-border)", borderRadius:7, padding:"4px 10px", fontSize:12, cursor:"pointer", opacity:page===pages?0.4:1 }}>›</button>
    </div>
  );
}

// ── THEME TOGGLE ──────────────────────────────────────────────────────────
function ThemeToggle({ dark, onToggle }) {
  return (
    <button
      onClick={onToggle}
      title={dark ? "Cambiar a modo claro" : "Cambiar a modo oscuro"}
      style={{ display:"flex", alignItems:"center", justifyContent:"center", gap:7, background:"none", border:"1px solid var(--border)", borderRadius:8, padding:"7px 12px", cursor:"pointer", width:"100%", color:"var(--text-secondary)", fontSize:12, fontFamily:"DM Sans,sans-serif", lineHeight:1 }}
    >
      <span style={{ fontSize:14, lineHeight:1, display:"flex", alignItems:"center" }}>{dark ? "☀️" : "🌙"}</span>
      <span style={{ lineHeight:1 }}>{dark ? "Modo claro" : "Modo oscuro"}</span>
    </button>
  );
}

// ── LOGIN ─────────────────────────────────────────────────────────────────
function Login({ onLogin, dark }) {
  const [email, setEmail] = useState("");
  const [pass, setPass] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const inputS = { background:"var(--bg-input)", border:"1px solid var(--border)", borderRadius:7, padding:"10px 14px", color:"var(--text-primary)", fontFamily:"DM Sans,sans-serif", fontSize:13.5, outline:"none", width:"100%" };

  async function handleLogin(e) {
    e.preventDefault();
    setLoading(true); setError("");
    const r = await fetch(`${SB_URL}/auth/v1/token?grant_type=password`, {
      method:"POST",
      headers:{ "apikey":SB_KEY, "Content-Type":"application/json" },
      body: JSON.stringify({ email, password: pass })
    });
    const data = await r.json();
    if (data.access_token) { if (data.refresh_token) sesion.set("sb_refresh", data.refresh_token); onLogin(data.access_token, data.user); }
    else { setError("Email o contraseña incorrectos"); }
    setLoading(false);
  }

  return (
    <div style={{ minHeight:"100vh", background:"var(--bg-app)", display:"flex", alignItems:"center", justifyContent:"center" }}>
      <div style={{ width:380, maxWidth:"92vw", background:"var(--bg-panel)", border:"1px solid var(--border)", borderRadius:14, padding:"clamp(24px, 6vw, 40px)" }}>
        <div style={{ textAlign:"center", marginBottom:32 }}>
          <div style={{ fontFamily:"Playfair Display,serif", fontSize:24, fontWeight:700, color:"var(--accent)", marginBottom:6 }}>Estudio Jurídico De Leo</div>
          <div style={{ fontFamily:"DM Mono,monospace", fontSize:10, color:"var(--text-muted)", letterSpacing:"0.15em", textTransform:"uppercase" }}>Sistema de Gestión</div>
        </div>
        <form onSubmit={handleLogin}>
          <div style={{ marginBottom:16 }}>
            <Field label="Email">
              <input type="email" value={email} onChange={e=>setEmail(e.target.value)} style={inputS} placeholder="usuario@estudiodeleo.com" required />
            </Field>
          </div>
          <div style={{ marginBottom:24 }}>
            <Field label="Contraseña">
              <input type="password" value={pass} onChange={e=>setPass(e.target.value)} style={inputS} required />
            </Field>
          </div>
          {error && <div style={{ color:"#dc2626", fontSize:13, marginBottom:16, textAlign:"center" }}>{error}</div>}
          <button type="submit" disabled={loading} style={{ background:"var(--accent)", color:"#0d0d0f", border:"none", borderRadius:7, padding:"9px 18px", fontFamily:"DM Sans,sans-serif", fontSize:13, fontWeight:600, cursor:"pointer", width:"100%", opacity:loading?0.7:1 }}>
            {loading ? "Ingresando..." : "Ingresar"}
          </button>
        </form>
      </div>
    </div>
  );
}

// ── MAIN APP ──────────────────────────────────────────────────────────────
// Celular: pantalla angosta
const CONSULTA_CELULAR = "(max-width: 760px)";
function useEsCelular() {
  const [m, setM] = useState(() => typeof window !== "undefined" && !!window.matchMedia?.(CONSULTA_CELULAR).matches);
  useEffect(() => {
    const mq = window.matchMedia?.(CONSULTA_CELULAR);
    if (!mq) return;
    const f = () => setM(mq.matches);
    f();
    mq.addEventListener ? mq.addEventListener("change", f) : mq.addListener?.(f);
    return () => { mq.removeEventListener ? mq.removeEventListener("change", f) : mq.removeListener?.(f); };
  }, []);
  return m;
}

// Dirección de cada pantalla, así refrescar o compartir el link deja en el mismo lugar
const RUTA_DE = { dashboard:"inicio", expedientes:"expedientes", contribuyentes:"empresas", acuerdos:"acuerdos" };
const VISTA_DE = Object.fromEntries(Object.entries(RUTA_DE).map(([v,r]) => [r, v]));
const ORDEN_VISTAS = ["dashboard","expedientes","contribuyentes","acuerdos"];
function leerRuta() {
  const partes = (typeof location !== "undefined" ? location.hash : "").replace(/^#\/?/, "").split("/").filter(Boolean).map(decodeURIComponent);
  const r = { view: VISTA_DE[partes[0]] || null, tab: null, detalle: null };
  for (const p of partes.slice(1)) {
    if (p === "impagos" || p === "lista" || p === "pagos") r.tab = p;
    const m = p.match(/^(exp|emp|acu)-(.+)$/);
    if (m) r.detalle = { tipo: m[1], id: m[2] };
  }
  return r;
}
function guardado(k, def) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : def; } catch { return def; } }

// Resumen del día: lo primero que ve el estudio al entrar
function ResumenDelDia({ impagos, cuotasHoy, recordatorios, fmtARS, celular, onAcuerdo, onRecordatorio, onVerImpagos }) {
  const hoy = hoyLocal(), desde = ultimoHabil();
  const vencieron = impagos.filter(c => c.vencimiento >= desde && c.vencimiento < hoy).sort((a,b)=>(parseFloat(b.monto)||0)-(parseFloat(a.monto)||0));
  const vencenHoy = [...cuotasHoy].sort((a,b)=>(parseFloat(b.monto)||0)-(parseFloat(a.monto)||0));
  const recsHoy = recordatorios.filter(r => r.fecha === hoy);
  const atrasados = recordatorios.filter(r => r.fecha < hoy).length;
  const [d,m] = hoy.split("-").slice(1).reverse();
  const dias = ["domingo","lunes","martes","miércoles","jueves","viernes","sábado"];
  const [yy,mm,dd] = hoy.split("-").map(Number);
  const nombreDia = dias[new Date(Date.UTC(yy,mm-1,dd)).getUTCDay()];
  const [vd,vm] = desde.split("-").slice(1).reverse();
  const nada = !vencieron.length && !vencenHoy.length && !recsHoy.length;
  const tope = 6;
  const cuenta = (n, uno, varios) => `${n} ${n===1?uno:varios}`;
  const titulo = { fontFamily:"DM Mono,monospace", fontSize:10, color:"var(--text-muted)", textTransform:"uppercase", letterSpacing:"0.1em", marginBottom:6 };
  const fila = { display:"flex", justifyContent:"space-between", gap:12, fontSize:12.5, padding:"4px 0", color:"var(--text-secondary)", cursor:"pointer" };
  const Lista = ({ items, color }) => (
    <div>
      {items.slice(0,tope).map(c => (
        <div key={c.id} style={fila} onClick={()=>onAcuerdo(c)} title="Abrir el convenio">
          <span style={{ overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{c.acuerdo.contribuyente_nombre} <span style={{ color:"var(--text-muted)", fontSize:11 }}>conv. {c.acuerdo.numero_convenio} · cuota {c.numero}</span></span>
          <span style={{ fontFamily:"DM Mono,monospace", fontSize:11, color, whiteSpace:"nowrap" }}>{fmtARS(parseFloat(c.monto)||0)}</span>
        </div>
      ))}
      {items.length>tope && <div style={{ fontSize:11.5, color:"var(--text-muted)", paddingTop:2, cursor:"pointer" }} onClick={onVerImpagos}>y {items.length-tope} más</div>}
    </div>
  );
  return (
    <div className="edl-resumen" style={{ background:"var(--bg-panel)", border:"1px solid var(--border)", borderLeft:"3px solid var(--accent)", borderRadius:10, padding:celular?"14px 14px":"18px 22px", marginBottom:24 }}>
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"baseline", gap:10, flexWrap:"wrap", marginBottom: nada?0:14 }}>
        <span style={{ fontFamily:"Playfair Display,serif", fontSize:17, fontWeight:600, color:"var(--text-primary)" }}>Resumen del día</span>
        <span style={{ fontSize:12, color:"var(--text-muted)", textTransform:"capitalize" }}>{nombreDia} {d}/{m}</span>
      </div>
      {nada ? (
        <div style={{ fontSize:13, color:"var(--text-secondary)", marginTop:8 }}>Hoy no vence ninguna cuota y no hay recordatorios para hoy.{atrasados>0 && ` Quedan ${cuenta(atrasados,"recordatorio atrasado","recordatorios atrasados")} abajo.`}</div>
      ) : (
        <div style={{ display:"grid", gridTemplateColumns:celular?"1fr":"repeat(auto-fit,minmax(260px,1fr))", gap:celular?16:24 }}>
          {vencieron.length>0 && (
            <div>
              <div style={titulo}>Vencieron sin pagarse desde el {vd}/{vm} · {vencieron.length}</div>
              <Lista items={vencieron} color="#dc2626" />
            </div>
          )}
          {vencenHoy.length>0 && (
            <div>
              <div style={titulo}>Vencen hoy · {vencenHoy.length}</div>
              <Lista items={vencenHoy} color="var(--accent)" />
            </div>
          )}
          {(recsHoy.length>0 || atrasados>0) && (
            <div>
              <div style={titulo}>Recordatorios de hoy · {recsHoy.length}</div>
              {recsHoy.map(r => (
                <div key={r.id} style={{ ...fila, cursor:r.expediente_id?"pointer":"default", justifyContent:"flex-start" }} onClick={()=>onRecordatorio(r)}>
                  {r.expediente_numero && <span style={{ fontFamily:"DM Mono,monospace", fontSize:11, color:"var(--accent)", whiteSpace:"nowrap" }}>{r.expediente_numero}</span>}
                  <span style={{ overflow:"hidden", textOverflow:"ellipsis" }}>{r.descripcion}</span>
                </div>
              ))}
              {atrasados>0 && <div style={{ fontSize:11.5, color:"#dc2626", paddingTop:4 }}>{cuenta(atrasados,"recordatorio atrasado sin marcar","recordatorios atrasados sin marcar")}</div>}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function App() {
  const celular = useEsCelular();
  const [menuAbierto, setMenuAbierto] = useState(false);
  useEffect(() => {
    if (!menuAbierto) return;
    const f = e => { if (e.key === "Escape" && !modalesAbiertos.length) setMenuAbierto(false); };
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }, [menuAbierto]);
  const [dark, setDark] = useState(() => localStorage.getItem("edl_theme") === "dark");
  const [token, setToken] = useState(() => sesion.get("sb_token") || "");
  const [user, setUser] = useState(null);
  const rutaInicial = useRef(leerRuta());
  const [view, setView] = useState(() => rutaInicial.current.view || guardado("edl_vista", "dashboard"));
  const [anim, setAnim] = useState("");
  const [toast, setToast] = useState({ msg:"", type:"ok", visible:false });
  const [search, setSearch] = useState("");
  const [searchTimeout, setSearchTimeout] = useState(null);

  const [exps, setExps] = useState([]);
  const [expTotal, setExpTotal] = useState(0);
  const [expPage, setExpPage] = useState(1);
  const [expFilters, setExpFilters] = useState(() => guardado("edl_filtros_exp", { depto:"", tipo:"", estado:"" }));
  const [expSearch, setExpSearch] = useState("");
  const [expLoading, setExpLoading] = useState(false);
  const [selectedExp, setSelectedExp] = useState(null);
  const [editingExp, setEditingExp] = useState(false);
  const [expForm, setExpForm] = useState({});

  const [conts, setConts] = useState([]);
  const [contTotal, setContTotal] = useState(0);
  const [contPage, setContPage] = useState(1);
  const [contSearch, setContSearch] = useState("");
  const [contLoading, setContLoading] = useState(false);
  const [selectedCont, setSelectedCont] = useState(null);
  const [editingCont, setEditingCont] = useState(false);
  const [contForm, setContForm] = useState({});
  const [contExps, setContExps] = useState([]);
  const [contAcuerdos, setContAcuerdos] = useState([]);
  const [expAcuerdos, setExpAcuerdos] = useState([]);

  const [dash, setDash] = useState(null);
  const [showNewExp, setShowNewExp] = useState(false);
  const [showNewCont, setShowNewCont] = useState(false);
  const [newExpForm, setNewExpForm] = useState({});
  const [newContForm, setNewContForm] = useState({});
  const [contOptions, setContOptions] = useState([]);
  const [recordatorios, setRecordatorios] = useState([]);
  const [cuotasHoy, setCuotasHoy] = useState([]);
  const [expRecordatorios, setExpRecordatorios] = useState([]);
  const [acuerdos, setAcuerdos] = useState([]);
  const [acuerdoPage, setAcuerdoPage] = useState(1);
  const [acuerdoTotal, setAcuerdoTotal] = useState(0);
  const [selectedAcuerdo, setSelectedAcuerdo] = useState(null);
  const [editingAcuerdo, setEditingAcuerdo] = useState(false);
  const [acuerdoForm, setAcuerdoForm] = useState({});
  const [showArchivados, setShowArchivados] = useState(() => guardado("edl_archivados", false));
  const [acuerdoSearch, setAcuerdoSearch] = useState("");
  const [showNewAcuerdo, setShowNewAcuerdo] = useState(false);
  const [newAcuerdoForm, setNewAcuerdoForm] = useState({tipo:"extrajudicial", cantidad_cuotas:1});
  const [cuotas, setCuotas] = useState([]);
  const [cuotasForm, setCuotasForm] = useState([]);
  const [acuerdoExpOptions, setAcuerdoExpOptions] = useState([]);
  const [acuerdoTab, setAcuerdoTab] = useState(() => rutaInicial.current.tab || "lista");
  const [pagoModal, setPagoModal] = useState(null);
  const [pagosRecarga, setPagosRecarga] = useState(0);
  const [favorPorCont, setFavorPorCont] = useState({});
  const [cuotasEdit, setCuotasEdit] = useState([]);
  const [guardandoAcuerdo, setGuardandoAcuerdo] = useState(false);
  const [reclamosPorCont, setReclamosPorCont] = useState({});
  const [reclamoTablaOk, setReclamoTablaOk] = useState(true);
  const [reclamo, setReclamo] = useState(null);
  const [plantilla, setPlantilla] = useState(() => leerPlantilla());
  const [editandoPlantilla, setEditandoPlantilla] = useState(false);
  const [contDeuda, setContDeuda] = useState({ cuotas:[], reclamos:[], cargando:false });
  const [nuevoConv, setNuevoConv] = useState(null);
  const [impagos, setImpagos] = useState([]);
  const [impagosLoading, setImpagosLoading] = useState(false);
  const [impagosTipo, setImpagosTipo] = useState("");
  const menuRef = useRef(null);
  const [showNewRec, setShowNewRec] = useState(false);
  const [newRecForm, setNewRecForm] = useState({});

  // Auto-logout on 401
  useEffect(() => {
    setNewTokenHandler(t => setToken(t));
    setUnauthHandler(() => {
      sesion.borrar();
      setToken(""); setUser(null);
    });
  }, []);

  // Apply theme to document
  useEffect(() => {
    document.documentElement.setAttribute("data-theme", dark ? "dark" : "");
    localStorage.setItem("edl_theme", dark ? "dark" : "light");
  }, [dark]);

  // Derived color maps based on theme
  const TIPO_COLORS   = dark ? TIPO_COLORS_DARK   : TIPO_COLORS_LIGHT;
  const ESTADO_COLORS = dark ? ESTADO_COLORS_DARK  : ESTADO_COLORS_LIGHT;

  // Inline style shortcuts (theme-aware)
  const btnP = { background:"var(--accent)", color:"#0d0d0f", border:"none", borderRadius:7, padding:"9px 18px", fontFamily:"DM Sans,sans-serif", fontSize:13, fontWeight:600, cursor:"pointer" };
  const btnG = { background:"var(--btn-ghost-bg)", color:"var(--btn-ghost-text)", border:"1px solid var(--btn-ghost-border)", borderRadius:7, padding:"8px 14px", fontFamily:"DM Sans,sans-serif", fontSize:13, cursor:"pointer" };
  const btnD = { background:"rgba(224,85,85,0.12)", color:"#dc2626", border:"1px solid rgba(220,38,38,0.3)", borderRadius:7, padding:"8px 14px", fontFamily:"DM Sans,sans-serif", fontSize:13, cursor:"pointer" };
  const inputS = { background:"var(--bg-input)", border:"1px solid var(--border)", borderRadius:7, padding:"10px 14px", color:"var(--text-primary)", fontFamily:"DM Sans,sans-serif", fontSize:13.5, outline:"none", width:"100%" };
  const thStyle = { padding:"11px 16px", textAlign:"left", fontFamily:"DM Mono,monospace", fontSize:9, letterSpacing:"0.12em", textTransform:"uppercase", color:"var(--text-muted)", background:"var(--th-bg)", borderBottom:"1px solid var(--border)", whiteSpace:"nowrap" };

  function showToast(msg, type="ok") {
    setToast({ msg, type, visible:true });
    setTimeout(() => setToast(t=>({...t,visible:false})), 2500);
  }

  function handleLogin(t, u) {
    sesion.set("sb_token", t);
    setToken(t); setUser(u);
  }

  const [copiando, setCopiando] = useState(false);
  async function descargarCopiaCompleta() {
    if (copiando) return;
    setCopiando(true);
    try {
      const copia = await armarCopiaCompleta(token);
      const blob = new Blob([JSON.stringify(copia)], { type:"application/json" });
      descargarBlob(blob, `Copia completa De Leo ${hoyLocal()}.json`);
      const total = Object.values(copia.filas).reduce((a,b)=>a+b,0);
      showToast(`Copia descargada, ${total.toLocaleString("es-AR")} filas`);
    } catch (e) {
      showToast(`No se pudo armar la copia (${e.message})`, "error");
    } finally { setCopiando(false); }
  }

  function handleLogout() {
    sesion.borrar();
    setToken(""); setUser(null);
  }

  // ── DIRECCIÓN, MEMORIA Y GESTOS ──
  useEffect(() => { try { localStorage.setItem("edl_vista", JSON.stringify(view)); } catch {} }, [view]);
  useEffect(() => { try { localStorage.setItem("edl_filtros_exp", JSON.stringify(expFilters)); } catch {} }, [expFilters]);
  useEffect(() => { try { localStorage.setItem("edl_archivados", JSON.stringify(showArchivados)); } catch {} }, [showArchivados]);

  // La dirección sigue a la pantalla: #/expedientes, #/acuerdos/impagos, #/empresas/emp-<id>
  useEffect(() => {
    const base = "#/" + RUTA_DE[view] + (view === "acuerdos" && acuerdoTab !== "lista" ? "/" + acuerdoTab : "");
    let h = base;
    if (selectedAcuerdo?.id) h += "/acu-" + selectedAcuerdo.id;
    else if (selectedExp?.id) h += "/exp-" + selectedExp.id;
    else if (selectedCont?.id) h += "/emp-" + selectedCont.id;
    if (location.hash === h) return;
    const baseActual = location.hash.replace(/\/(exp|emp|acu)-[^/]+$/, "");
    try {
      if (baseActual && baseActual !== base) history.pushState({ edlModal: history.state?.edlModal }, "", h);
      else history.replaceState(history.state, "", h);
    } catch {}
  }, [view, acuerdoTab, selectedExp?.id, selectedCont?.id, selectedAcuerdo?.id]);

  // Atrás del navegador o del celu: vuelve a la pantalla anterior
  useEffect(() => {
    alVolverAtras = () => {
      const r = leerRuta();
      if (r.view) setView(r.view);
      if (r.view === "acuerdos") setAcuerdoTab(r.tab || "lista");
    };
    return () => { alVolverAtras = null; };
  }, []);

  // Si la dirección trae un expediente, empresa o acuerdo, se abre al entrar
  useEffect(() => {
    const d = rutaInicial.current.detalle;
    if (!token || !d) return;
    rutaInicial.current.detalle = null;
    const id = encodeURIComponent(d.id);
    (async () => {
      if (d.tipo === "exp") { const r = await sbGet(`expedientes?id=eq.${id}&select=*&limit=1`, token); if (r[0]) openExp(r[0]); }
      if (d.tipo === "emp") { const r = await sbGet(`contribuyentes?id=eq.${id}&select=*&limit=1`, token); if (r[0]) openCont(r[0]); }
      if (d.tipo === "acu") openAcuerdo({ id: d.id });
    })();
  }, [token]);

  function irA(v, dir) {
    setAnim(dir || ""); setView(v); setSearch(""); setExpSearch(""); setContSearch("");
    window.scrollTo(0, 0);
    if (dir) setTimeout(() => setAnim(""), 320);
  }

  // Gestos del celu: desde el borde izquierdo abre el menú, hacia la izquierda lo cierra,
  // y deslizar de costado sobre la pantalla pasa a la sección de al lado
  const viewRef = useRef(view); viewRef.current = view;
  const menuAbiertoRef = useRef(menuAbierto); menuAbiertoRef.current = menuAbierto;
  useEffect(() => {
    if (!celular) return;
    let d = null;
    const empieza = e => {
      d = null;
      if (e.touches.length !== 1 || modalesAbiertos.length) return;
      const t = e.touches[0];
      if (menuAbiertoRef.current) { d = { x:t.clientX, y:t.clientY, tipo:"cerrarMenu" }; return; }
      if (t.clientX < 26) { d = { x:t.clientX, y:t.clientY, tipo:"abrirMenu" }; return; }
      if (e.target.closest?.(".edl-barra") || enScrollHorizontal(e.target, null)) return;
      d = { x:t.clientX, y:t.clientY, tipo:"seccion" };
    };
    const termina = e => {
      if (!d) return;
      const t = e.changedTouches[0]; const dx = t.clientX - d.x, dy = t.clientY - d.y; const tipo = d.tipo; d = null;
      if (Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 1.8) return;
      if (tipo === "cerrarMenu") { if (dx < 0) setMenuAbierto(false); return; }
      if (tipo === "abrirMenu") { if (dx > 0) setMenuAbierto(true); return; }
      const i = ORDEN_VISTAS.indexOf(viewRef.current); const j = i + (dx < 0 ? 1 : -1);
      if (i >= 0 && j >= 0 && j < ORDEN_VISTAS.length) irA(ORDEN_VISTAS[j], dx < 0 ? "der" : "izq");
    };
    document.addEventListener("touchstart", empieza, { passive:true });
    document.addEventListener("touchend", termina, { passive:true });
    return () => { document.removeEventListener("touchstart", empieza); document.removeEventListener("touchend", termina); };
  }, [celular]);

  // ── DASHBOARD ──
  useEffect(() => { if (token && view==="dashboard") loadDash(); }, [view, token]);

  async function loadDash() {
    const [expCount, contCount, deptData, recent, recs] = await Promise.all([
      sbCount("expedientes", token),
      sbCount("contribuyentes", token),
      sbGet("expedientes?select=depto&limit=2000", token),
      sbGet("expedientes?select=id,numero,empresa,depto,tipo,estado&order=created_at.desc&limit=10", token),
      sbGet("recordatorios?visto=eq.false&order=fecha.asc&limit=50", token).catch(()=>[]),
    ]);
    const safeDept = Array.isArray(deptData) ? deptData : [];
    const safeRecent = Array.isArray(recent) ? recent : [];
    const safeRecs = Array.isArray(recs) ? recs : [];
    const dCount = {};
    safeDept.forEach(e => { if(e.depto) dCount[e.depto]=(dCount[e.depto]||0)+1; });
    setDash({ expCount, contCount, dCount, recent: safeRecent });
    setRecordatorios(safeRecs);
    loadCuotasHoy();
  }

  // Cuotas sin pagar que vencen hoy, de acuerdos activos (para el resumen del día)
  async function loadCuotasHoy() {
    const hoy = (await sbGet(`cuotas?pagado=eq.false&vencimiento=eq.${hoyLocal()}&select=*&limit=1000`, token)).map(conSaldo);
    const ids = [...new Set(hoy.map(c => c.acuerdo_id))];
    if (!ids.length) { setCuotasHoy([]); return; }
    const acs = await sbGet(`acuerdos?id=in.(${ids.join(",")})&select=id,numero_convenio,contribuyente_nombre,archivado`, token);
    const acMap = {}; acs.forEach(a => { acMap[a.id] = a; });
    setCuotasHoy(hoy.filter(c => acMap[c.acuerdo_id] && !acMap[c.acuerdo_id].archivado).map(c => ({ ...c, acuerdo: acMap[c.acuerdo_id] })));
  }

  // ── RECORDATORIOS ──
  async function loadRecordatorios() {
    const recs = await sbGet("recordatorios?visto=eq.false&order=fecha.asc&limit=50", token);
    setRecordatorios(Array.isArray(recs) ? recs : []);
  }

  async function createRec() {
    if (!newRecForm.descripcion||!newRecForm.fecha) { showToast("Completá descripción y fecha","error"); return; }
    const payload = {
      expediente_id: selectedExp?.id || null,
      expediente_numero: selectedExp?.numero || null,
      descripcion: newRecForm.descripcion,
      fecha: newRecForm.fecha,
      visto: false,
    };
    const res = await sbPost("recordatorios", payload, token);
    const created = Array.isArray(res) ? res[0] : res;
    if (created && created.id) {
      showToast("✓ Recordatorio creado");
      setShowNewRec(false); setNewRecForm({});
      setRecordatorios(prev => [...prev, created].sort((a,b)=>a.fecha.localeCompare(b.fecha)));
      if (created.expediente_id) {
        setExpRecordatorios(prev => [...prev, created].sort((a,b)=>a.fecha.localeCompare(b.fecha)));
      }
    } else showToast("Error al crear recordatorio","error");
  }

  async function marcarVisto(id) {
    await sbPatch("recordatorios", id, { visto: true }, token);
    setRecordatorios(r => r.filter(x => x.id !== id));
    setExpRecordatorios(r => r.map(x => x.id === id ? {...x, visto: true} : x));
  }

  async function deleteRec(id) {
    await sbDelete("recordatorios", id, token);
    setRecordatorios(r => r.filter(x => x.id !== id));
    setExpRecordatorios(r => r.filter(x => x.id !== id));
  }

  // ── EXPEDIENTES ──
  useEffect(() => { if (token && view==="expedientes") loadExps(); }, [view, expPage, expFilters, expSearch, token]);

  async function loadExps() {
    setExpLoading(true);
    const filters = [];
    if (expFilters.depto)  filters.push(`depto=eq.${encodeURIComponent(expFilters.depto)}`);
    if (expFilters.tipo)   filters.push(`tipo=eq.${expFilters.tipo}`);
    if (expFilters.estado) filters.push(`estado=eq.${encodeURIComponent(expFilters.estado)}`);
    if (expSearch) filters.push(`or=(numero.ilike.*${encodeURIComponent(expSearch)}*,empresa.ilike.*${encodeURIComponent(expSearch)}*)`);
    const qs = filters.length ? "&"+filters.join("&") : "";
    const offset = (expPage-1)*PAGE;
    const [total, data] = await Promise.all([
      sbCount(`expedientes?select=id${qs}`, token),
      sbGet(`expedientes?select=id,numero,empresa,depto,juzgado,tipo,estado,monto_reclamado,monto_historico,fecha_inicio,periodos,notas,ultima_fecha${qs}&order=created_at.desc&limit=${PAGE}&offset=${offset}`, token)
    ]);
    setExpTotal(total); setExps(data); setExpLoading(false);
  }

  async function openExp(exp) {
    setSelectedExp(exp); setExpForm({...exp}); setEditingExp(false);
    if (exp.id) {
      const [recs, acuerdosData] = await Promise.all([
        sbGet(`recordatorios?expediente_id=eq.${exp.id}&order=fecha.asc&limit=50`, token),
        sbGet(`acuerdos?expediente_id=eq.${exp.id}&select=id,numero_convenio,tipo,periodos,monto_total,cantidad_cuotas&order=created_at.desc&limit=50`, token),
      ]);
      setExpRecordatorios(Array.isArray(recs) ? recs : []);
      setExpAcuerdos(Array.isArray(acuerdosData) ? acuerdosData : []);
    } else {
      setExpRecordatorios([]);
      setExpAcuerdos([]);
    }
  }

  async function saveExp() {
    const ok = await sbPatch("expedientes", expForm.id, {
      numero:expForm.numero, empresa:expForm.empresa, depto:expForm.depto, juzgado:expForm.juzgado,
      tipo:expForm.tipo, estado:expForm.estado,
      monto_reclamado:expForm.monto_reclamado||null, monto_historico:expForm.monto_historico||null,
      fecha_inicio:expForm.fecha_inicio||null, periodos:expForm.periodos||null,
      notas:expForm.notas||null, ultima_fecha:expForm.ultima_fecha||null,
    }, token);
    if (ok) { showToast("✓ Expediente actualizado"); setSelectedExp(expForm); setEditingExp(false); loadExps(); }
    else showToast("Error al guardar", "error");
  }

  async function deleteExp() {
    if (!confirm("¿Eliminar este expediente?")) return;
    await sbDelete("expedientes", expForm.id, token);
    showToast("Expediente eliminado"); setSelectedExp(null); loadExps();
  }

  async function createExp() {
    if (!newExpForm.numero||!newExpForm.depto||!newExpForm.tipo||!newExpForm.empresa) { showToast("Completá los campos obligatorios","error"); return; }
    const res = await sbPost("expedientes", newExpForm, token);
    if (res&&!res.message) { showToast("✓ Expediente creado"); setShowNewExp(false); setNewExpForm({}); loadExps(); }
    else showToast("Error al crear","error");
  }

  // ── CONTRIBUYENTES ──
  useEffect(() => { if (token && view==="contribuyentes") loadConts(); }, [view, contPage, contSearch, token]);

  async function loadConts() {
    setContLoading(true);
    const qs = contSearch ? `&or=(nombre.ilike.*${encodeURIComponent(contSearch)}*,cuit.ilike.*${encodeURIComponent(contSearch)}*)` : "";
    const offset = (contPage-1)*PAGE;
    const [total, data] = await Promise.all([
      sbCount(`contribuyentes?select=id${qs}`, token),
      sbGet(`contribuyentes?select=id,nombre,cuit,domicilio,telefono,email${qs}&order=nombre.asc&limit=${PAGE}&offset=${offset}`, token)
    ]);
    setContTotal(total); setConts(data); setContLoading(false);
  }

  async function openCont(cont) {
    setSelectedCont(cont); setContForm({...cont}); setEditingCont(false);
    const [exps, acuerdosData] = await Promise.all([
      sbGet(`expedientes?empresa=eq.${encodeURIComponent(cont.nombre)}&select=id,numero,depto,tipo,estado,monto_reclamado&limit=100`, token),
      sbGet(`acuerdos?contribuyente_nombre=eq.${encodeURIComponent(cont.nombre)}&select=id,numero_convenio,tipo,periodos,monto_total,cantidad_cuotas,archivado,expediente_id,expediente_numero&order=created_at.desc&limit=100`, token),
    ]);
    setContExps(exps);
    setContAcuerdos(acuerdosData.filter(a=>!a.archivado));
    loadDeudaCont(cont, acuerdosData);
  }

  async function saveCont() {
    const ok = await sbPatch("contribuyentes", contForm.id, {
      nombre:contForm.nombre, cuit:contForm.cuit, domicilio:contForm.domicilio||null,
      telefono:contForm.telefono||null, email:contForm.email||null,
    }, token);
    if (ok) { showToast("✓ Contribuyente actualizado"); setSelectedCont(contForm); setEditingCont(false); loadConts(); }
    else showToast("Error al guardar","error");
  }

  async function deleteCont() {
    if (!confirm("¿Eliminar este contribuyente?")) return;
    await sbDelete("contribuyentes", contForm.id, token);
    showToast("Contribuyente eliminado"); setSelectedCont(null); loadConts();
  }

  async function createCont() {
    if (!newContForm.nombre||!newContForm.cuit) { showToast("Completá nombre y CUIT","error"); return; }
    const res = await sbPost("contribuyentes", newContForm, token);
    if (res&&!res.message) { showToast("✓ Contribuyente creado"); setShowNewCont(false); setNewContForm({}); loadConts(); }
    else showToast("Error al crear","error");
  }

  async function loadContOptions() {
    const data = await sbGet("contribuyentes?select=nombre&order=nombre.asc&limit=500", token);
    setContOptions(data.map(c=>c.nombre));
  }

  // ── ACUERDOS ──
  useEffect(() => { if (token && view==="acuerdos") loadAcuerdos(); }, [view, acuerdoPage, acuerdoSearch, showArchivados, token]);

  async function loadAcuerdos() {
    const offset = (acuerdoPage-1)*PAGE;
    const archFilter = showArchivados ? "&archivado=eq.true" : "&archivado=eq.false";
    const qs = acuerdoSearch ? `&or=(numero_convenio.ilike.*${encodeURIComponent(acuerdoSearch)}*,contribuyente_nombre.ilike.*${encodeURIComponent(acuerdoSearch)}*,expediente_numero.ilike.*${encodeURIComponent(acuerdoSearch)}*)` : "";
    const [total, data] = await Promise.all([
      sbCount(`acuerdos?select=id${archFilter}${qs}`, token),
      sbGet(`acuerdos?select=id,numero_convenio,contribuyente_nombre,expediente_numero,tipo,periodos,monto_total,cantidad_cuotas,archivado${archFilter}${qs}&order=created_at.desc&limit=${PAGE}&offset=${offset}`, token)
    ]);
    setAcuerdoTotal(total); setAcuerdos(data);
  }

  async function openAcuerdo(acuerdo) {
    setEditingAcuerdo(false);
    const [full, cuotasData] = await Promise.all([
      sbGet(`acuerdos?id=eq.${acuerdo.id}&select=id,numero_convenio,contribuyente_nombre,expediente_id,expediente_numero,tipo,periodos,monto_total,cantidad_cuotas,notas,archivado,obra_social&limit=1`, token),
      sbGet(`cuotas?acuerdo_id=eq.${acuerdo.id}&order=numero.asc`, token),
    ]);
    const a = full[0] || acuerdo;
    setSelectedAcuerdo(a); setAcuerdoForm({...a});
    setCuotas(cuotasData);
  }

  // Tocar una cuota: si está impaga se marca pagada (crea el pago por lo que falta);
  // si está pagada se desmarca (los pagos cargados en Pagos quedan como saldo a favor)
  async function toggleCuota(cuota) {
    let res;
    if (cuota.pagado) {
      if (!confirm(`¿Desmarcar la cuota ${cuota.numero}? Vuelve a quedar impaga. Si se pagó con un pago cargado en Pagos, ese monto queda a favor de la empresa.`)) return;
      res = await sbRpc("desmarcar_cuota", { p_cuota: cuota.id }, token);
    } else {
      if (esParcial(cuota) && !confirm(`La cuota ${cuota.numero} tiene pagado ${fmtARS(parseFloat(cuota.monto_pagado))}. ¿La marco pagada con un pago de hoy por lo que falta (${fmtARS(saldoCuota(cuota))})?`)) return;
      res = await sbRpc("marcar_cuota_pagada", { p_cuota: cuota.id, p_fecha: hoyLocal() }, token);
    }
    if (!res.ok) { showToast("No se pudo guardar el pago. " + mensajeError(res.error),"error"); return; }
    await recargarTrasPago();
  }

  async function recargarTrasPago() {
    if (selectedAcuerdo) {
      const cs = await sbGet(`cuotas?acuerdo_id=eq.${selectedAcuerdo.id}&order=numero.asc`, token);
      setCuotas(cs);
    }
    loadImpagos();
    loadCuotasHoy();
    setPagosRecarga(n => n + 1);
  }

  // ── IMPAGOS ── cuotas vencidas sin marcar como pagadas, de acuerdos activos
  useEffect(() => { if (token && (view==="dashboard" || view==="acuerdos")) loadImpagos(); }, [view, token]);

  async function loadImpagos() {
    setImpagosLoading(true);
    const vencidas = (await sbGet(`cuotas?pagado=eq.false&vencimiento=lt.${hoyLocal()}&select=*&order=vencimiento.asc&limit=2000`, token)).map(conSaldo);
    const ids = [...new Set(vencidas.map(c => c.acuerdo_id))];
    let acMap = {};
    if (ids.length) {
      const acs = await sbGet(`acuerdos?id=in.(${ids.join(",")})&select=id,numero_convenio,contribuyente_nombre,expediente_id,expediente_numero,tipo,periodos,cantidad_cuotas,archivado,obra_social`, token);
      acs.forEach(a => { acMap[a.id] = a; });
    }
    const lista = vencidas
      .filter(c => acMap[c.acuerdo_id] && !acMap[c.acuerdo_id].archivado)
      .map(c => ({ ...c, acuerdo: acMap[c.acuerdo_id] }));
    // datos de contacto para reclamar
    const nombres = [...new Set(lista.map(c => c.acuerdo.contribuyente_nombre).filter(Boolean))];
    let contMap = {};
    if (nombres.length) {
      const conts = await sbGet(`contribuyentes?nombre=in.(${inLista(nombres)})&select=id,nombre,cuit,domicilio,telefono,email`, token);
      conts.forEach(c => { contMap[c.nombre] = c; });
    }
    setImpagos(lista.map(c => ({ ...c, contacto: contMap[c.acuerdo.contribuyente_nombre] || null })));
    setImpagosLoading(false);
    // saldo a favor de cada empresa (pagos cargados que no se aplicaron a ninguna cuota)
    if (nombres.length) {
      const r = await fetch(`${SB_URL}/rest/v1/pagos_estado?contribuyente_nombre=in.(${inLista(nombres)})&libre=gt.0.01&select=contribuyente_nombre,libre&limit=1000`, { headers: H(token) });
      const fav = {};
      if (r.ok) (await r.json().catch(()=>[])).forEach(x => { fav[x.contribuyente_nombre] = r2((fav[x.contribuyente_nombre]||0) + (parseFloat(x.libre)||0)); });
      setFavorPorCont(fav);
    }
    loadReclamos(nombres);
  }

  // ── RECLAMOS ── registro de cada reclamo enviado (tabla reclamos)
  async function loadReclamos(nombres) {
    if (!nombres.length) return;
    const r = await fetch(`${SB_URL}/rest/v1/reclamos?contribuyente_nombre=in.(${inLista(nombres)})&select=id,contribuyente_nombre,canal,destinatario,total,created_at&order=created_at.desc&limit=1000`, { headers: H(token) });
    if (!r.ok) { setReclamoTablaOk(false); return; }
    setReclamoTablaOk(true);
    const data = await r.json();
    const map = {};
    (Array.isArray(data) ? data : []).forEach(x => { (map[x.contribuyente_nombre] = map[x.contribuyente_nombre] || []).push(x); });
    setReclamosPorCont(prev => ({ ...prev, ...Object.fromEntries(nombres.map(n => [n, map[n] || []])) }));
  }

  function abrirReclamo(grupo, canal) {
    const d = datosReclamo(grupo);
    setEditandoPlantilla(false);
    setReclamo({
      grupo, canal,
      to: grupo.contacto?.email || "",
      tel: grupo.contacto?.telefono || "",
      asunto: completar(plantilla.asunto, d),
      cuerpo: completar(plantilla.cuerpo, d),
      wa: completar(plantilla.whatsapp, d),
      abierto: false,
    });
  }

  function rearmarReclamo(p) {
    if (!reclamo) return;
    const d = datosReclamo(reclamo.grupo);
    setReclamo(r => ({ ...r, asunto: completar(p.asunto, d), cuerpo: completar(p.cuerpo, d), wa: completar(p.whatsapp, d) }));
  }

  async function registrarReclamo() {
    const g = reclamo.grupo;
    const fila = await sbInsert("reclamos", {
      contribuyente_nombre: g.nombre,
      canal: reclamo.canal,
      destinatario: reclamo.canal === "whatsapp" ? reclamo.tel : reclamo.to,
      total: Math.round(g.total*100)/100,
      cuotas: g.cuotas.map(c => ({ id:c.id, acuerdo_id:c.acuerdo_id, convenio:c.acuerdo.numero_convenio, numero:c.numero, monto:c.monto, vencimiento:c.vencimiento })),
    }, token);
    if (!fila) {
      setReclamoTablaOk(false);
      showToast("El reclamo no quedó registrado. Falta activar el registro de reclamos en la base.", "error");
      return;
    }
    setReclamosPorCont(prev => ({ ...prev, [g.nombre]: [fila, ...(prev[g.nombre] || [])] }));
    if (selectedCont?.nombre === g.nombre) setContDeuda(d => ({ ...d, reclamos: [fila, ...d.reclamos] }));
    showToast(`✓ Reclamo a ${g.nombre} registrado`);
    setReclamo(null);
  }

  async function abrirFicha(nombre) {
    const data = await sbGet(`contribuyentes?nombre=eq.${encodeURIComponent(nombre)}&select=id,nombre,cuit,domicilio,telefono,email&limit=1`, token);
    openCont(data[0] || { nombre });
  }

  // Cuotas vencidas sin pagar de un contribuyente, armadas igual que un grupo de Impagos
  function grupoDeuda(cont, cuotasDeuda) {
    return {
      nombre: cont.nombre,
      contacto: cont,
      cuotas: cuotasDeuda,
      total: cuotasDeuda.reduce((t,c)=>t+(parseFloat(c.monto)||0),0),
      maxDias: cuotasDeuda.reduce((m,c)=>Math.max(m, diasDesde(c.vencimiento)),0),
    };
  }

  async function loadDeudaCont(cont, acuerdosCont) {
    setContDeuda({ cuotas:[], reclamos:[], cargando:true });
    const activos = acuerdosCont.filter(a => !a.archivado);
    let cs = [];
    if (activos.length) {
      const acMap = Object.fromEntries(activos.map(a => [a.id, { ...a, contribuyente_nombre: cont.nombre }]));
      const data = await sbGet(`cuotas?acuerdo_id=in.(${activos.map(a=>a.id).join(",")})&pagado=eq.false&vencimiento=lt.${hoyLocal()}&select=id,acuerdo_id,numero,monto,vencimiento&order=vencimiento.asc`, token);
      cs = data.map(c => ({ ...c, acuerdo: acMap[c.acuerdo_id], contacto: cont }));
    }
    let recl = [];
    const r = await fetch(`${SB_URL}/rest/v1/reclamos?contribuyente_nombre=eq.${encodeURIComponent(cont.nombre)}&select=id,canal,destinatario,total,cuotas,created_at&order=created_at.desc&limit=100`, { headers: H(token) });
    if (r.ok) { recl = await r.json(); setReclamoTablaOk(true); } else setReclamoTablaOk(false);
    setContDeuda({ cuotas: cs, reclamos: Array.isArray(recl) ? recl : [], cargando:false });
  }

  // ── EXPORTAR ──
  function exportarCsv() {
    const blob = new Blob([impagosCsv(impagosFiltrados, diasDesde)], { type:"text/csv;charset=utf-8" });
    descargarBlob(blob, `Impagos De Leo ${hoyLocal()}.csv`);
  }
  function exportarPdf() {
    const w = window.open("", "_blank");
    if (!w) { showToast("El navegador bloqueó la ventana. Permití ventanas emergentes para esta página.", "error"); return; }
    w.document.write(impagosHtmlImprimir(impagosGrupos, impagosTotal, diasDesde, "Cuotas impagas para reclamar"));
    w.document.close();
  }

  // ── NUEVO CONVENIO ── refinanciar la deuda y armar el Word
  function abrirNuevoConvenio(grupo) {
    const acs = Object.values(grupo.cuotas.reduce((m,c)=>{ m[c.acuerdo_id]=c.acuerdo; return m; },{}));
    const candidatos = [];
    acs.forEach(a => parsePeriodos(a.periodos).forEach(r => {
      const etiqueta = fmtRango(r);
      if (!candidatos.some(x => fmtRango(x) === etiqueta)) candidatos.push({ ...r, sel:true, origen:a.numero_convenio });
    }));
    const base = acs[0] || {};
    const firmante = localStorage.getItem("edl_firmante") || "agus";
    const tipoConvenio = localStorage.getItem("edl_tipo_convenio") || TIPOS_CONVENIO[0].id;
    let repGuardado = {};
    try { repGuardado = JSON.parse(localStorage.getItem(`edl_rep_${grupo.nombre}`) || "{}"); } catch { repGuardado = {}; }
    setNuevoConv({
      grupo, acuerdosViejos: acs,
      tipoConvenio,
      firmante,
      trato: repGuardado.trato || "Sr.",
      apoderada: repGuardado.representante || "",
      cargo: repGuardado.cargo || "presidente",
      cuentaPago: localStorage.getItem(`edl_cuenta_${tipoConvenio}`) || "",
      juzgado: localStorage.getItem("edl_juzgado") || "",
      expedienteNumero: base.expediente_numero || "",
      autos: null,
      dniRepresentante: "",
      patrocinanteTrato: repGuardado.patrocinanteTrato || "Dr.",
      patrocinante: repGuardado.patrocinante || "",
      patrocinanteMatricula: repGuardado.patrocinanteMatricula || "",
      periodosIntereses: "",
      nombre: grupo.nombre,
      domicilio: grupo.contacto?.domicilio || "",
      cuitContribuyente: grupo.contacto?.cuit || "",
      monto: Math.round(grupo.total*100)/100,
      cantidadCuotas: 1,
      primerVencimiento: sumarMeses(hoyLocal(), 1),
      formaPago: localStorage.getItem("edl_forma_pago") || "",
      notas: "",
      fecha: hoyLocal(),
      rangos: candidatos,
      nuevoRango: { mi:1, ai:new Date().getFullYear(), mf:12, af:new Date().getFullYear() },
      numero_convenio: "",
      tipo: TIPOS_CONVENIO.find(t=>t.id===tipoConvenio)?.judicial ? "judicial" : (base.tipo || "extrajudicial"),
      expediente_id: base.expediente_id || null,
      expediente_numero: base.expediente_numero || null,
      crearEnApp: true,
      archivarViejos: false,
      generando: false,
    });
    // El juzgado del expediente, si el convenio viejo estaba atado a uno
    if (base.expediente_id) {
      sbGet(`expedientes?id=eq.${base.expediente_id}&select=juzgado,numero`, token).then(rows => {
        const e = Array.isArray(rows) ? rows[0] : null;
        if (!e) return;
        setNuevoConv(x => x && x.grupo === grupo ? { ...x, juzgado: e.juzgado || x.juzgado, expedienteNumero: x.expedienteNumero || e.numero || "" } : x);
      }).catch(() => {});
    }
  }

  function cuotasNuevoConvenio(f) {
    const n = Math.max(1, parseInt(f.cantidadCuotas)||1);
    const total = parseFloat(f.monto)||0;
    const base = Math.floor((total/n)*100)/100;
    return Array.from({length:n}, (_,i) => ({
      numero: i+1,
      monto: i===n-1 ? Math.round((total - base*(n-1))*100)/100 : base,
      vencimiento: sumarMeses(f.primerVencimiento || hoyLocal(), i),
    }));
  }

  async function generarNuevoConvenio() {
    const f = nuevoConv;
    const rangos = f.rangos.filter(r => r.sel);
    if (!f.nombre || !(parseFloat(f.monto) > 0)) { showToast("Completá contribuyente y monto","error"); return; }
    if (!rangos.length) { showToast("Elegí al menos un período","error"); return; }
    if (f.crearEnApp && !f.numero_convenio) { showToast("Poné el número del nuevo convenio, o destildá cargarlo en la app","error"); return; }
    const conModelo = TIPOS_CONVENIO.find(t => t.id === f.tipoConvenio)?.plantilla;
    if (conModelo && !f.apoderada.trim()) { showToast("Completá quién firma por la empresa","error"); return; }
    if (conModelo && !f.cuentaPago.trim()) { showToast("Completá la cuenta para el depósito","error"); return; }
    const esJudicial = TIPOS_CONVENIO.find(t => t.id === f.tipoConvenio)?.judicial;
    if (esJudicial && (!f.juzgado.trim() || !f.expedienteNumero.trim())) { showToast("Completá el juzgado y el número de expediente","error"); return; }
    setNuevoConv(x => ({ ...x, generando:true }));
    localStorage.setItem("edl_firmante", f.firmante);
    localStorage.setItem("edl_tipo_convenio", f.tipoConvenio);
    localStorage.setItem(`edl_rep_${f.nombre}`, JSON.stringify({ trato:f.trato, representante:f.apoderada, cargo:f.cargo, patrocinanteTrato:f.patrocinanteTrato, patrocinante:f.patrocinante, patrocinanteMatricula:f.patrocinanteMatricula }));
    if (esJudicial && f.juzgado) localStorage.setItem("edl_juzgado", f.juzgado);
    if (f.cuentaPago) localStorage.setItem(`edl_cuenta_${f.tipoConvenio}`, f.cuentaPago);
    if (f.formaPago) localStorage.setItem("edl_forma_pago", f.formaPago);
    const detalle = cuotasNuevoConvenio(f);
    try {
      const { generarConvenioWord } = await import("./lib/convenioWord.js");
      const { blob, plantilla: conPlantilla } = await generarConvenioWord({ ...f, autos: f.autos ?? "", rangos, detalleCuotas: detalle });
      descargarBlob(blob, `Convenio ${f.nombre} ${f.fecha}.docx`);
      const msgs = [conPlantilla ? "Word armado con la plantilla del estudio" : "Word armado con el modelo base"];
      if (f.crearEnApp) {
        const creado = await sbInsert("acuerdos", {
          numero_convenio: f.numero_convenio,
          contribuyente_nombre: f.nombre,
          expediente_id: f.tipo==="judicial" && (!f.expedienteNumero || f.expedienteNumero===f.expediente_numero) ? f.expediente_id : null,
          expediente_numero: f.tipo==="judicial" ? (f.expedienteNumero || f.expediente_numero || null) : null,
          tipo: f.tipo,
          periodos: fmtPeriodos(rangos),
          monto_total: parseFloat(f.monto),
          cantidad_cuotas: detalle.length,
          notas: [`Refinancia ${f.acuerdosViejos.map(a=>a.numero_convenio).join(", ")}.`, f.notas].filter(Boolean).join(" "),
          ...(CUENTA_POR_TIPO[f.tipoConvenio] ? { obra_social: CUENTA_POR_TIPO[f.tipoConvenio] } : {}),
        }, token);
        if (!creado?.id) msgs.push("no se pudo cargar el convenio en la app");
        else {
          let fallas = 0;
          for (const c of detalle) if (!(await sbInsert("cuotas", { acuerdo_id: creado.id, ...c, pagado:false }, token))) fallas++;
          msgs.push(fallas ? `convenio cargado pero faltaron ${fallas} cuotas` : "convenio cargado en la app");
          if (f.archivarViejos) {
            for (const a of f.acuerdosViejos) await sbPatch("acuerdos", a.id, { archivado:true }, token);
            msgs.push("convenios anteriores archivados");
          }
        }
        loadAcuerdos(); loadImpagos();
      }
      showToast("✓ " + msgs.join(", "), msgs.some(m=>m.startsWith("no se")||m.includes("faltaron")) ? "error" : "ok");
      setNuevoConv(null);
    } catch (e) {
      showToast("No se pudo armar el Word: " + (e?.message || "error"), "error");
      setNuevoConv(x => x && ({ ...x, generando:false }));
    }
  }

  async function marcarImpagaPagada(cuota) {
    const res = await sbRpc("marcar_cuota_pagada", { p_cuota: cuota.id, p_fecha: hoyLocal() }, token);
    if (!res.ok) { showToast("No se pudo guardar el pago. " + mensajeError(res.error),"error"); return; }
    setImpagos(prev => prev.filter(c => c.id !== cuota.id));
    setPagosRecarga(n => n + 1);
    showToast(`✓ Cuota ${cuota.numero} de ${cuota.acuerdo.contribuyente_nombre} marcada como pagada`);
  }

  async function deleteAcuerdo() {
    if (!confirm("¿Eliminar este acuerdo y todas sus cuotas?")) return;
    await sbDelete("acuerdos", selectedAcuerdo.id, token);
    setSelectedAcuerdo(null); setCuotas([]); loadAcuerdos();
    showToast("Acuerdo eliminado");
  }

  async function archivarAcuerdo() {
    const nuevoEstado = !selectedAcuerdo.archivado;
    await sbPatch("acuerdos", selectedAcuerdo.id, { archivado: nuevoEstado }, token);
    const updated = {...selectedAcuerdo, archivado: nuevoEstado};
    setSelectedAcuerdo(updated);
    loadAcuerdos();
    showToast(nuevoEstado ? "Acuerdo archivado" : "Acuerdo desarchivado");
  }

  async function startEditAcuerdo() {
    setAcuerdoForm({...selectedAcuerdo});
    setCuotasEdit(cuotas.map(c => ({...c, _orig: c})));
    setEditingAcuerdo(true);
    if (contOptions.length===0) loadContOptions();
    if (selectedAcuerdo.contribuyente_nombre) loadExpParaAcuerdo(selectedAcuerdo.contribuyente_nombre);
  }

  async function saveAcuerdo() {
    const f = acuerdoForm;
    if (!f.numero_convenio || !f.contribuyente_nombre) { showToast("Completá convenio y contribuyente","error"); return; }
    const vivas = cuotasEdit.filter(c => !c._borrar);
    if (vivas.some(c => c.monto==="" || c.monto==null || !c.vencimiento)) { showToast("Completá monto y vencimiento de cada cuota","error"); return; }
    setGuardandoAcuerdo(true);
    const errores = [];
    const judicial = f.tipo === "judicial";
    const ok = await sbPatch("acuerdos", f.id, {
      numero_convenio: f.numero_convenio,
      contribuyente_nombre: f.contribuyente_nombre,
      tipo: f.tipo,
      periodos: f.periodos || null,
      monto_total: f.monto_total === "" || f.monto_total == null ? null : f.monto_total,
      cantidad_cuotas: vivas.length,
      expediente_id: judicial ? (f.expediente_id || null) : null,
      expediente_numero: judicial ? (f.expediente_numero || null) : null,
      notas: f.notas || null,
      obra_social: f.obra_social || null,
    }, token);
    if (!ok) errores.push("los datos del convenio");
    // Cuotas: borrar las quitadas, actualizar las cambiadas, crear las nuevas
    const estado = [];
    for (const c of cuotasEdit) {
      if (c._borrar) {
        if (c.id && !(await sbDelete("cuotas", c.id, token))) { errores.push(`borrar la cuota ${c.numero}`); estado.push(c); }
        continue;
      }
      // El pago de cada cuota lo lleva el registro de pagos: acá solo se marca o desmarca
      const datos = { numero: c.numero, monto: parseFloat(c.monto), vencimiento: c.vencimiento };
      const quierePagada = !!c.pagado;
      if (!c.id) {
        const creada = await sbInsert("cuotas", { acuerdo_id: f.id, ...datos, pagado:false }, token);
        if (!creada) { errores.push(`crear la cuota ${c.numero}`); estado.push(c); continue; }
        if (quierePagada && !(await sbRpc("marcar_cuota_pagada", { p_cuota: creada.id, p_fecha: c.fecha_pago || hoyLocal() }, token)).ok) errores.push(`el pago de la cuota ${c.numero}`);
        estado.push({ ...creada, _orig: creada });
      } else {
        const o = c._orig || {};
        const cambio = o.numero!==datos.numero || parseFloat(o.monto)!==datos.monto || o.vencimiento!==datos.vencimiento;
        if (cambio && !(await sbPatch("cuotas", c.id, datos, token))) { errores.push(`la cuota ${c.numero}`); estado.push(c); continue; }
        if (quierePagada !== !!o.pagado) {
          const res = quierePagada
            ? await sbRpc("marcar_cuota_pagada", { p_cuota: c.id, p_fecha: hoyLocal() }, token)
            : await sbRpc("desmarcar_cuota", { p_cuota: c.id, p_motivo: "Desmarcada al editar el convenio" }, token);
          if (!res.ok) errores.push(`el pago de la cuota ${c.numero}`);
        }
        estado.push({ ...c, ...datos, _orig: { ...c, ...datos } });
      }
    }
    setCuotasEdit(estado);
    setGuardandoAcuerdo(false);
    if (errores.length) {
      showToast(`No se guardó ${errores.join(", ")}. La base no permitió el cambio.`, "error");
      return;
    }
    showToast("✓ Convenio actualizado");
    await openAcuerdo(f);
    loadAcuerdos(); loadImpagos(); setPagosRecarga(n => n + 1);
  }

  function agregarCuotaEdit() {
    setCuotasEdit(prev => {
      const vivas = prev.filter(c=>!c._borrar);
      const ult = vivas[vivas.length-1];
      return [...prev, { numero: (ult?.numero||0)+1, monto: ult?.monto||"", vencimiento: ult?.vencimiento ? sumarMeses(ult.vencimiento,1) : sumarMeses(hoyLocal(),1), pagado:false }];
    });
  }

  function buildCuotasForm(cantidad, monto_total) {
    const n = parseInt(cantidad) || 1;
    const montoBase = monto_total ? Math.round((parseFloat(monto_total)/n)*100)/100 : "";
    const hoy = hoyLocal();
    return Array.from({length: n}, (_, i) => ({ numero: i+1, monto: montoBase, vencimiento: sumarMeses(hoy, i+1) }));
  }

  async function createAcuerdo() {
    const f = newAcuerdoForm;
    if (!f.numero_convenio || !f.contribuyente_nombre) { showToast("Completá convenio y contribuyente","error"); return; }
    if (cuotasForm.some(c => !c.monto || !c.vencimiento)) { showToast("Completá monto y vencimiento de cada cuota","error"); return; }
    const res = await sbPost("acuerdos", {
      numero_convenio: f.numero_convenio,
      contribuyente_nombre: f.contribuyente_nombre,
      expediente_id: f.expediente_id || null,
      expediente_numero: f.expediente_numero || null,
      tipo: f.tipo || "extrajudicial",
      periodos: f.periodos || null,
      monto_total: f.monto_total || null,
      cantidad_cuotas: cuotasForm.length,
      notas: f.notas || null,
      ...(f.obra_social ? { obra_social: f.obra_social } : {}),
    }, token);
    const created = Array.isArray(res) ? res[0] : res;
    if (!created?.id) { showToast("Error al crear acuerdo","error"); return; }
    // Insert cuotas
    for (const c of cuotasForm) {
      await sbPost("cuotas", { acuerdo_id: created.id, numero: c.numero, monto: parseFloat(c.monto), vencimiento: c.vencimiento, pagado: false }, token);
    }
    showToast("✓ Acuerdo creado");
    setShowNewAcuerdo(false); setNewAcuerdoForm({tipo:"extrajudicial", cantidad_cuotas:1}); setCuotasForm([]);
    loadAcuerdos();
  }

  async function loadExpParaAcuerdo(nombreCont) {
    if (!nombreCont) { setAcuerdoExpOptions([]); return; }
    const data = await sbGet(`expedientes?empresa=eq.${encodeURIComponent(nombreCont)}&select=id,numero&order=numero.asc&limit=100`, token);
    setAcuerdoExpOptions(data);
  }

  function handleSearch(val) {
    setSearch(val);
    if (searchTimeout) clearTimeout(searchTimeout);
    setSearchTimeout(setTimeout(() => {
      if (view==="expedientes") { setExpSearch(val); setExpPage(1); }
      else if (view==="contribuyentes") { setContSearch(val); setContPage(1); }
      else if (view==="acuerdos") { setAcuerdoSearch(val); setAcuerdoPage(1); }
      else { setView("expedientes"); setExpSearch(val); setExpPage(1); }
    }, 350));
  }

  if (!token) return <Login onLogin={handleLogin} dark={dark} />;

  const impagosFiltrados = impagosTipo ? impagos.filter(c => c.acuerdo.tipo === impagosTipo) : impagos;
  const impagosTotal = impagosFiltrados.reduce((s,c) => s + (parseFloat(c.monto)||0), 0);
  const impagosGrupos = Object.values(impagosFiltrados.reduce((g,c) => {
    const k = c.acuerdo.contribuyente_nombre || "Sin contribuyente";
    if (!g[k]) g[k] = { nombre:k, contacto:c.contacto, cuotas:[], total:0, maxDias:0 };
    g[k].cuotas.push(c);
    g[k].total += parseFloat(c.monto)||0;
    g[k].maxDias = Math.max(g[k].maxDias, diasDesde(c.vencimiento));
    return g;
  }, {})).sort((a,b) => b.maxDias - a.maxDias);
  const fmtARS = n => "ARS " + n.toLocaleString("es-AR",{minimumFractionDigits:2, maximumFractionDigits:2});
  const api = {
    get: path => sbGet(path, token),
    raw: path => fetch(`${SB_URL}/rest/v1/${path}`, { headers: H(token) }),
    rpc: (fn, args) => sbRpc(fn, args, token),
  };

  return (
    <div className={celular ? "edl-m" : ""} style={{ display:"flex", minHeight:"100vh", background:"var(--bg-app)", color:"var(--text-primary)", fontFamily:"DM Sans,sans-serif" }}>

      {/* SIDEBAR (en el celular, menú que se abre desde el costado) */}
      {celular && menuAbierto && <div onClick={()=>setMenuAbierto(false)} style={{ position:"fixed", inset:0, background:"rgba(0,0,0,0.45)", zIndex:150 }} />}
      <aside ref={menuRef} className="edl-menu" style={{ width:celular?272:240, height:"100dvh", background:"var(--bg-panel)", borderRight:"1px solid var(--border)", display:"flex", flexDirection:"column", position:"fixed", top:0, left:0, zIndex:celular?160:100, overflow:"hidden", ...(celular ? { transform:menuAbierto?"translateX(0)":"translateX(-105%)", transition:"transform 0.22s ease", boxShadow:menuAbierto?"0 0 40px rgba(0,0,0,0.3)":"none", paddingTop:"env(safe-area-inset-top)" } : {}) }}>
        <div style={{ padding:"22px 24px 16px", borderBottom:"1px solid var(--border)", flexShrink:0 }}>
          <div style={{ fontFamily:"Playfair Display,serif", fontSize:15, fontWeight:700, color:"var(--accent)", lineHeight:1.3 }}>Estudio Jurídico<br/>De Leo</div>
          <div style={{ fontFamily:"DM Mono,monospace", fontSize:9, color:"var(--text-muted)", letterSpacing:"0.15em", textTransform:"uppercase", marginTop:4 }}>Sistema de Gestión</div>
        </div>
        <div className="edl-menu-medio" style={{ flex:1, minHeight:0, overflowY:"auto", overscrollBehavior:"contain" }}>
        <nav onClick={()=>celular && setMenuAbierto(false)} style={{ padding:"14px 12px 8px" }}>
          <div style={{ fontFamily:"DM Mono,monospace", fontSize:9, letterSpacing:"0.2em", textTransform:"uppercase", color:"var(--text-muted)", padding:"0 12px", marginBottom:8 }}>Principal</div>
          {[{id:"dashboard",icon:"⚖️",label:"Dashboard"},{id:"expedientes",icon:"📋",label:"Expedientes"},{id:"contribuyentes",icon:"🏢",label:"Contribuyentes"},{id:"acuerdos",icon:"🤝",label:"Acuerdos"}].map(item=>(
            <div key={item.id} onClick={()=>{ irA(item.id); setMenuAbierto(false); }} style={{ display:"flex", alignItems:"center", gap:10, padding:"9px 12px", borderRadius:6, cursor:"pointer", fontSize:13.5, color:view===item.id?"var(--accent)":"var(--text-secondary)", background:view===item.id?"var(--accent-dim)":"none", marginBottom:2 }}>
              <span style={{ fontSize:15, width:18, textAlign:"center" }}>{item.icon}</span>
              <span style={{ flex:1 }}>{item.label}</span>
              {item.id==="acuerdos" && impagos.length>0 && (
                <span title="Cuotas vencidas sin pagar" style={{ background:"#dc2626", color:"#fff", borderRadius:10, padding:"1px 7px", fontSize:10, fontWeight:700, lineHeight:"16px", minWidth:18, textAlign:"center" }}>
                  {impagos.length}
                </span>
              )}
              {item.id==="dashboard" && recordatorios.filter(r=>r.fecha<=hoyLocal()).length>0 && (
                <span style={{ background:"#dc2626", color:"#fff", borderRadius:10, padding:"1px 7px", fontSize:10, fontWeight:700, lineHeight:"16px", minWidth:18, textAlign:"center" }}>
                  {recordatorios.filter(r=>r.fecha<=hoyLocal()).length}
                </span>
              )}
            </div>
          ))}
          <div style={{ fontFamily:"DM Mono,monospace", fontSize:9, letterSpacing:"0.2em", textTransform:"uppercase", color:"var(--text-muted)", padding:"0 12px", margin:"16px 0 8px" }}>Cargar</div>
          <div onClick={()=>{ setShowNewExp(true); loadContOptions(); }} style={{ display:"flex", alignItems:"center", gap:10, padding:"9px 12px", borderRadius:6, cursor:"pointer", fontSize:13.5, color:"var(--text-secondary)" }}>
            <span style={{ fontSize:15, width:18, textAlign:"center" }}>➕</span> Nuevo Expediente
          </div>
          <div onClick={()=>setShowNewCont(true)} style={{ display:"flex", alignItems:"center", gap:10, padding:"9px 12px", borderRadius:6, cursor:"pointer", fontSize:13.5, color:"var(--text-secondary)" }}>
            <span style={{ fontSize:15, width:18, textAlign:"center" }}>➕</span> Nuevo Contribuyente
            </div>
            <div onClick={()=>{ setShowNewAcuerdo(true); setCuotasForm(buildCuotasForm(1,"")); loadContOptions(); }} style={{ display:"flex", alignItems:"center", gap:10, padding:"9px 12px", borderRadius:6, cursor:"pointer", fontSize:13.5, color:"var(--text-secondary)" }}>
              <span style={{ fontSize:15, width:18, textAlign:"center" }}>➕</span> Nuevo Acuerdo
          </div>
        </nav>
        <div style={{ padding:"12px 16px 16px", borderTop:"1px solid var(--border)" }}>
          <div style={{ fontFamily:"DM Mono,monospace", fontSize:9, letterSpacing:"0.15em", textTransform:"uppercase", color:"var(--text-muted)", marginBottom:8 }}>Jurisdicciones</div>
          {Object.entries(dark ? DEPTO_COLORS_DARK : DEPTO_COLORS).slice(0,8).map(([d,c])=>(
            <div key={d} onClick={()=>{ setView("expedientes"); setExpFilters(f=>({...f,depto:f.depto===d?"":d})); setExpPage(1); setMenuAbierto(false); }} style={{ display:"flex", alignItems:"center", gap:7, marginBottom:5, cursor:"pointer" }}>
              <span style={{ width:8, height:8, borderRadius:"50%", background:c.dot, flexShrink:0 }} />
              <span style={{ fontSize:11, color:expFilters.depto===d?c.text:"var(--text-muted)" }}>{d}</span>
            </div>
          ))}
        </div>
        </div>
        <div className="edl-menu-pie" style={{ flexShrink:0, padding:celular?"12px 16px calc(14px + env(safe-area-inset-bottom))":"12px 16px 14px", borderTop:"1px solid var(--border)", background:"var(--bg-panel)", display:"flex", flexDirection:"column", gap:8 }}>
          <ThemeToggle dark={dark} onToggle={()=>setDark(d=>!d)} />
          <button onClick={descargarCopiaCompleta} disabled={copiando} title="Baja todas las tablas del estudio en un archivo para guardar aparte" style={{ ...btnG, width:"100%", fontSize:12.5, display:"flex", alignItems:"center", justifyContent:"center", gap:6, opacity:copiando?0.6:1 }}>{copiando ? "Armando copia…" : "⬇ Copia completa"}</button>
          <button onClick={handleLogout} style={{ ...btnG, width:"100%", fontSize:12.5, display:"flex", alignItems:"center", justifyContent:"center", gap:6 }}>↩ Cerrar sesión</button>
        </div>
      </aside>

      {/* MAIN */}
      <main style={{ marginLeft:celular?0:240, flex:1, minWidth:0, display:"flex", flexDirection:"column" }}>
        <div className="edl-cabecera" style={{ padding:celular?"10px 14px":"18px 32px", paddingTop:celular?"calc(10px + env(safe-area-inset-top))":undefined, borderBottom:"1px solid var(--border)", display:"flex", alignItems:"center", justifyContent:"space-between", flexWrap:celular?"wrap":"nowrap", gap:celular?10:16, background:"var(--bg-panel)", position:"sticky", top:0, zIndex:50 }}>
          <div style={{ display:"flex", alignItems:"center", gap:10 }}>
            {celular && <button onClick={()=>setMenuAbierto(true)} aria-label="Abrir menú" style={{ background:"var(--bg-elevated)", border:"1px solid var(--border)", borderRadius:8, width:38, height:38, fontSize:18, color:"var(--text-secondary)", cursor:"pointer" }}>☰</button>}
            <div style={{ fontFamily:"Playfair Display,serif", fontSize:celular?19:21, fontWeight:600, color:"var(--text-primary)" }}>
              {{dashboard:"Dashboard",expedientes:"Expedientes",contribuyentes:"Contribuyentes",acuerdos:"Acuerdos"}[view]||view}
            </div>
          </div>
          <div style={{ display:"flex", alignItems:"center", gap:8, background:"var(--bg-elevated)", border:"1px solid var(--border)", borderRadius:8, padding:"8px 14px", width:celular?"100%":300 }}>
            <span style={{ color:"var(--text-muted)" }}>🔍</span>
            <input value={search} onChange={e=>handleSearch(e.target.value)} placeholder="Buscar expediente, empresa, acuerdo..." style={{ background:"none", border:"none", outline:"none", color:"var(--text-primary)", fontFamily:"DM Sans,sans-serif", fontSize:13, width:"100%" }} />
          </div>
        </div>

        <div key={view} className={"edl-contenido" + (anim ? " edl-entra-" + anim : "")} style={{ padding:celular?"14px 12px calc(84px + env(safe-area-inset-bottom))":32, flex:1, minWidth:0 }}>

          {/* DASHBOARD */}
          {view==="dashboard" && dash && (
            <div>
              <ResumenDelDia impagos={impagos} cuotasHoy={cuotasHoy} recordatorios={recordatorios} fmtARS={fmtARS} celular={celular}
                onAcuerdo={c=>openAcuerdo(c.acuerdo)}
                onRecordatorio={async r=>{
                  if (!r.expediente_id) return;
                  const data = await sbGet(`expedientes?id=eq.${r.expediente_id}&select=id,numero,empresa,depto,juzgado,tipo,estado,monto_reclamado,monto_historico,fecha_inicio,periodos,notas,ultima_fecha&limit=1`, token);
                  if (data && data[0]) openExp(data[0]);
                }}
                onVerImpagos={()=>{ setView("acuerdos"); setAcuerdoTab("impagos"); setImpagosTipo(""); }} />
              <div className="edl-kpis" style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:16, marginBottom:32 }}>
                {[
                  { label:"Expedientes", value:dash.expCount.toLocaleString("es-AR"), sub:"en gestión activa" },
                  { label:"Contribuyentes", value:dash.contCount.toLocaleString("es-AR"), sub:"empresas registradas" },
                  { label:"Jurisdicciones", value:Object.keys(dash.dCount).length, sub:"activas" },
                ].map(k=>(
                  <div key={k.label} style={{ background:"var(--bg-panel)", border:"1px solid var(--border)", borderRadius:10, padding:22, position:"relative", overflow:"hidden" }}>
                    <div style={{ position:"absolute", top:0, left:0, right:0, height:2, background:"var(--accent)", opacity:0.7 }} />
                    <div style={{ fontFamily:"DM Mono,monospace", fontSize:10, color:"var(--text-muted)", letterSpacing:"0.1em", textTransform:"uppercase", marginBottom:10 }}>{k.label}</div>
                    <div style={{ fontFamily:"Playfair Display,serif", fontSize:34, fontWeight:700, lineHeight:1, marginBottom:6, color:"var(--text-primary)" }}>{k.value}</div>
                    <div style={{ fontSize:12, color:"var(--text-muted)" }}>{k.sub}</div>
                  </div>
                ))}
              </div>
              <div style={{ display:"grid", gridTemplateColumns:"1.5fr 1fr", gap:20 }}>
                <div style={{ background:"var(--bg-panel)", border:"1px solid var(--border)", borderRadius:10, overflow:"hidden" }}>
                  <div style={{ padding:"18px 22px", borderBottom:"1px solid var(--border)", display:"flex", justifyContent:"space-between", alignItems:"center" }}>
                    <span style={{ fontFamily:"Playfair Display,serif", fontSize:15, fontWeight:600, color:"var(--text-primary)" }}>Últimos Expedientes</span>
                    <button onClick={()=>setView("expedientes")} style={{ ...btnG, padding:"5px 12px", fontSize:12 }}>Ver todos →</button>
                  </div>
                  <table className="edl-tabla" style={{ width:"100%", borderCollapse:"collapse", fontSize:13 }}>
                    <thead><tr>{["Nº","Empresa","Depto","Tipo","Estado"].map(h=><th key={h} style={thStyle}>{h}</th>)}</tr></thead>
                    <tbody>
                      {dash.recent.map(e=>(
                        <tr key={e.numero} onClick={()=>{ setView("expedientes"); openExp(e); }} style={{ borderBottom:"1px solid var(--border)", cursor:"pointer" }} onMouseEnter={ev=>ev.currentTarget.style.background="var(--bg-row-hover)"} onMouseLeave={ev=>ev.currentTarget.style.background="none"}>
                          <td style={{ padding:"11px 16px", fontFamily:"DM Mono,monospace", color:"var(--accent)", fontSize:12 }}>{e.numero}</td>
                          <td style={{ padding:"11px 16px", color:"var(--text-secondary)", maxWidth:160, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{e.empresa}</td>
                          <td style={{ padding:"11px 16px" }}><DeptoTag depto={e.depto} dark={dark} /></td>
                          <td style={{ padding:"11px 16px" }}><Badge label={e.tipo} colorMap={TIPO_COLORS} /></td>
                          <td style={{ padding:"11px 16px" }}><Badge label={e.estado} colorMap={ESTADO_COLORS} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div style={{ background:"var(--bg-panel)", border:"1px solid var(--border)", borderRadius:10, overflow:"hidden" }}>
                  <div style={{ padding:"18px 22px", borderBottom:"1px solid var(--border)" }}>
                    <span style={{ fontFamily:"Playfair Display,serif", fontSize:15, fontWeight:600, color:"var(--text-primary)" }}>Por Jurisdicción</span>
                  </div>
                  <div style={{ padding:20 }}>
                    {Object.entries(dash.dCount).sort((a,b)=>b[1]-a[1]).slice(0,10).map(([d,c])=>{
                      const MAP = dark ? DEPTO_COLORS_DARK : DEPTO_COLORS;
                      const col = MAP[d] || (dark ? DC_DARK : DC_LIGHT);
                      const max=Math.max(...Object.values(dash.dCount));
                      return (
                        <div key={d} style={{ marginBottom:12, cursor:"pointer" }} onClick={()=>{ setView("expedientes"); setExpFilters(f=>({...f,depto:d})); setExpPage(1); }}>
                          <div style={{ display:"flex", justifyContent:"space-between", marginBottom:5 }}>
                            <DeptoTag depto={d} dark={dark} />
                            <span style={{ fontFamily:"DM Mono,monospace", fontSize:12, color:"var(--text-secondary)" }}>{c}</span>
                          </div>
                          <div style={{ background:"var(--bg-elevated)", borderRadius:4, height:4 }}>
                            <div style={{ background:col.dot, height:"100%", width:`${Math.round(c/max*100)}%`, borderRadius:4 }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* IMPAGOS PANEL */}
              {impagos.length>0 && (
                <div style={{ marginTop:20, background:"var(--bg-panel)", border:"1px solid rgba(220,38,38,0.35)", borderRadius:10, overflow:"hidden" }}>
                  <div style={{ padding:"16px 22px", borderBottom:"1px solid var(--border)", display:"flex", justifyContent:"space-between", alignItems:"center" }}>
                    <div style={{ display:"flex", alignItems:"center", gap:10 }}>
                      <span style={{ fontFamily:"Playfair Display,serif", fontSize:15, fontWeight:600, color:"var(--text-primary)" }}>Cuotas impagas para reclamar</span>
                      <span style={{ background:"#dc2626", color:"#fff", borderRadius:10, padding:"2px 8px", fontSize:10, fontWeight:600 }}>{impagos.length} vencida{impagos.length!==1?"s":""}</span>
                    </div>
                    <button onClick={()=>{ setView("acuerdos"); setAcuerdoTab("impagos"); setImpagosTipo(""); }} style={{ ...btnG, padding:"5px 12px", fontSize:12 }}>Ver todas →</button>
                  </div>
                  <div style={{ padding:"14px 22px", display:"flex", gap:28, flexWrap:"wrap", alignItems:"center" }}>
                    <div>
                      <div style={{ fontFamily:"DM Mono,monospace", fontSize:10, color:"var(--text-muted)", textTransform:"uppercase", letterSpacing:"0.1em", marginBottom:4 }}>Total adeudado</div>
                      <div style={{ fontFamily:"Playfair Display,serif", fontSize:22, color:"#dc2626" }}>{fmtARS(impagos.reduce((s,c)=>s+(parseFloat(c.monto)||0),0))}</div>
                    </div>
                    <div style={{ flex:1, minWidth:260 }}>
                      {Object.values(impagos.reduce((g,c)=>{ const k=c.acuerdo.contribuyente_nombre||"Sin contribuyente"; g[k]=g[k]||{nombre:k,n:0,dias:0}; g[k].n++; g[k].dias=Math.max(g[k].dias,diasDesde(c.vencimiento)); return g; },{})).sort((a,b)=>b.dias-a.dias).slice(0,5).map(x=>(
                        <div key={x.nombre} style={{ display:"flex", justifyContent:"space-between", fontSize:12.5, padding:"3px 0", color:"var(--text-secondary)" }}>
                          <span style={{ overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap", marginRight:12 }}>{x.nombre}</span>
                          <span style={{ fontFamily:"DM Mono,monospace", fontSize:11, color:"#dc2626", whiteSpace:"nowrap" }}>{x.n} cuota{x.n!==1?"s":""} · {x.dias} días</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* RECORDATORIOS PANEL */}
              <div style={{ marginTop:20, background:"var(--bg-panel)", border:"1px solid var(--border)", borderRadius:10, overflow:"hidden" }}>
                <div style={{ padding:"16px 22px", borderBottom:"1px solid var(--border)", display:"flex", justifyContent:"space-between", alignItems:"center" }}>
                  <div style={{ display:"flex", alignItems:"center", gap:10 }}>
                    <span style={{ fontFamily:"Playfair Display,serif", fontSize:15, fontWeight:600, color:"var(--text-primary)" }}>Recordatorios</span>
                    {recordatorios.filter(r=>r.fecha<=hoyLocal()).length>0 && (
                      <span style={{ background:"#dc2626", color:"#fff", borderRadius:10, padding:"2px 8px", fontSize:10, fontWeight:600 }}>
                        {recordatorios.filter(r=>r.fecha<=hoyLocal()).length} vencidos
                      </span>
                    )}
                  </div>
                  <button onClick={()=>{ setShowNewRec(true); setNewRecForm({ fecha: hoyLocal() }); }} style={{ ...btnP, padding:"5px 12px", fontSize:12 }}>＋ Nuevo</button>
                </div>
                {recordatorios.length===0 ? (
                  <div style={{ padding:"24px", textAlign:"center", color:"var(--text-muted)", fontSize:13 }}>Sin recordatorios pendientes 🎉</div>
                ) : (
                  <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(280px,1fr))", gap:0 }}>
                    {recordatorios.map(r => {
                      const hoy = hoyLocal();
                      const vencido = r.fecha < hoy;
                      const esHoy = r.fecha === hoy;
                      const bgCard = vencido ? "rgba(220,38,38,0.06)" : esHoy ? "rgba(184,145,46,0.08)" : "transparent";
                      const borderLeft = vencido ? "3px solid #dc2626" : esHoy ? "3px solid var(--accent)" : "3px solid var(--border)";
                      return (
                        <div key={r.id} style={{ padding:"14px 18px", borderBottom:"1px solid var(--border)", background:bgCard, borderLeft, display:"flex", alignItems:"flex-start", gap:12 }}>
                          <div style={{ flex:1, minWidth:0, cursor: r.expediente_id ? "pointer" : "default" }} onClick={async()=>{
                            if (!r.expediente_id) return;
                            const data = await sbGet(`expedientes?id=eq.${r.expediente_id}&select=id,numero,empresa,depto,juzgado,tipo,estado,monto_reclamado,monto_historico,fecha_inicio,periodos,notas,ultima_fecha&limit=1`, token);
                            if (data && data[0]) { openExp(data[0]); }
                          }}>
                            <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:4 }}>
                              <span style={{ fontFamily:"DM Mono,monospace", fontSize:11, color: vencido?"#dc2626":esHoy?"var(--accent)":"var(--text-muted)", fontWeight:600 }}>
                                {vencido?"⚠ "+r.fecha:esHoy?"📅 HOY":"📅 "+r.fecha}
                              </span>
                              {r.expediente_numero && (
                                <span style={{ fontFamily:"DM Mono,monospace", fontSize:10, color:"var(--accent)", background:"var(--accent-dim)", padding:"2px 7px", borderRadius:4 }}>{r.expediente_numero}</span>
                              )}
                            </div>
                            <div style={{ fontSize:13, color:"var(--text-primary)", lineHeight:1.4 }}>{r.descripcion}</div>
                          </div>
                          <div style={{ display:"flex", flexDirection:"column", gap:5, flexShrink:0 }}>
                            <button onClick={()=>marcarVisto(r.id)} title="Marcar como visto" style={{ background:"rgba(34,197,94,0.12)", color:"#16a34a", border:"1px solid rgba(34,197,94,0.3)", borderRadius:6, padding:"4px 8px", fontSize:11, cursor:"pointer" }}>✓ Listo</button>
                            <button onClick={()=>deleteRec(r.id)} title="Eliminar" style={{ background:"rgba(220,38,38,0.08)", color:"#dc2626", border:"1px solid rgba(220,38,38,0.2)", borderRadius:6, padding:"4px 8px", fontSize:11, cursor:"pointer" }}>✕</button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

            </div>
          )}

          {/* EXPEDIENTES */}
          {view==="expedientes" && (
            <div>
              <div style={{ display:"flex", gap:10, marginBottom:20, flexWrap:"wrap", alignItems:"center" }}>
                <select value={expFilters.depto} onChange={e=>{ setExpFilters(f=>({...f,depto:e.target.value})); setExpPage(1); }} style={{ ...inputS, width:"auto", padding:"6px 12px", fontSize:12 }}>
                  <option value="">Todas las jurisdicciones</option>
                  {DEPTOS.map(d=><option key={d} value={d}>{d}</option>)}
                </select>
                <select value={expFilters.tipo} onChange={e=>{ setExpFilters(f=>({...f,tipo:e.target.value})); setExpPage(1); }} style={{ ...inputS, width:"auto", padding:"6px 12px", fontSize:12 }}>
                  <option value="">FATSA + OSPSA</option>
                  {TIPOS.map(t=><option key={t} value={t}>{t}</option>)}
                </select>
                <select value={expFilters.estado} onChange={e=>{ setExpFilters(f=>({...f,estado:e.target.value})); setExpPage(1); }} style={{ ...inputS, width:"auto", padding:"6px 12px", fontSize:12 }}>
                  <option value="">Todos los estados</option>
                  {ESTADOS.map(s=><option key={s} value={s}>{s}</option>)}
                </select>
                {(expFilters.depto||expFilters.tipo||expFilters.estado||expSearch) && (
                  <button onClick={()=>{ setExpFilters({depto:"",tipo:"",estado:""}); setExpSearch(""); setSearch(""); setExpPage(1); }} style={{ ...btnG, fontSize:12, padding:"6px 12px", color:"var(--accent)", borderColor:"var(--accent)" }}>✕ Limpiar</button>
                )}
                <span style={{ marginLeft:"auto", fontSize:12, color:"var(--text-muted)", fontFamily:"DM Mono,monospace" }}>{expTotal.toLocaleString("es-AR")} expedientes</span>
              </div>
              <div style={{ background:"var(--bg-panel)", border:"1px solid var(--border)", borderRadius:10, overflow:"hidden" }}>
                {expLoading ? <div style={{ padding:40, textAlign:"center", color:"var(--text-muted)" }}>Cargando...</div> : (
                  <div style={{ overflowX:"auto" }}>
                    <table className="edl-tabla" style={{ width:"100%", borderCollapse:"collapse", fontSize:13 }}>
                      <thead><tr>{["Nº Expediente","Empresa","Jurisdicción","Juzgado","Tipo","Estado","Monto Reclamado"].map(h=><th key={h} style={thStyle}>{h}</th>)}</tr></thead>
                      <tbody>
                        {exps.length===0 ? <tr><td colSpan={7} style={{ padding:40, textAlign:"center", color:"var(--text-muted)" }}>Sin resultados</td></tr> :
                        exps.map(e=>(
                          <tr key={e.id} onClick={()=>openExp(e)} style={{ borderBottom:"1px solid var(--border)", cursor:"pointer" }} onMouseEnter={ev=>ev.currentTarget.style.background="var(--bg-row-hover)"} onMouseLeave={ev=>ev.currentTarget.style.background="none"}>
                            <td style={{ padding:"12px 16px", fontFamily:"DM Mono,monospace", color:"var(--accent)", fontSize:12, whiteSpace:"nowrap" }}>{e.numero}</td>
                            <td style={{ padding:"12px 16px", color:"var(--text-primary)", maxWidth:200, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{e.empresa}</td>
                            <td style={{ padding:"12px 16px" }}><DeptoTag depto={e.depto} dark={dark} /></td>
                            <td style={{ padding:"12px 16px", color:"var(--text-secondary)", fontSize:12, whiteSpace:"nowrap", maxWidth:140, overflow:"hidden", textOverflow:"ellipsis" }}>{e.juzgado||"—"}</td>
                            <td style={{ padding:"12px 16px" }}><Badge label={e.tipo} colorMap={TIPO_COLORS} /></td>
                            <td style={{ padding:"12px 16px" }}><Badge label={e.estado} colorMap={ESTADO_COLORS} /></td>
                            <td style={{ padding:"12px 16px" }}><Fmonto n={e.monto_reclamado} /></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                <Pagination page={expPage} total={expTotal} pageSize={PAGE} onChange={p=>setExpPage(p)} />
              </div>
            </div>
          )}

          {/* ACUERDOS */}
          {view==="acuerdos" && (
            <div style={{ display:"flex", gap:6, marginBottom:18, borderBottom:"1px solid var(--border)" }}>
              {[["lista","Acuerdos"],["impagos","Impagos para reclamar"],["pagos","Pagos"]].map(([id,label])=>(
                <button key={id} onClick={()=>setAcuerdoTab(id)} style={{ background:"none", border:"none", borderBottom: acuerdoTab===id?"2px solid var(--accent)":"2px solid transparent", color: acuerdoTab===id?"var(--accent)":"var(--text-secondary)", padding:"8px 14px", fontSize:13.5, fontFamily:"DM Sans,sans-serif", fontWeight: acuerdoTab===id?600:400, cursor:"pointer", display:"flex", alignItems:"center", gap:8, marginBottom:-1 }}>
                  {label}
                  {id==="impagos" && impagos.length>0 && <span style={{ background:"#dc2626", color:"#fff", borderRadius:10, padding:"0 7px", fontSize:10, fontWeight:700, lineHeight:"16px" }}>{impagos.length}</span>}
                </button>
              ))}
            </div>
          )}

          {view==="acuerdos" && acuerdoTab==="impagos" && (
            <div>
              <div style={{ display:"flex", gap:10, marginBottom:16, alignItems:"center", flexWrap:"wrap" }}>
                <select value={impagosTipo} onChange={e=>setImpagosTipo(e.target.value)} style={{ ...inputS, width:"auto", padding:"6px 12px", fontSize:12 }}>
                  <option value="">Judiciales y extrajudiciales</option>
                  <option value="judicial">Solo judiciales</option>
                  <option value="extrajudicial">Solo extrajudiciales</option>
                </select>
                <span style={{ fontSize:12, color:"var(--text-muted)", flex:1, minWidth:200 }}>Cuotas con vencimiento anterior a hoy que no están marcadas como pagadas. No incluye acuerdos archivados.</span>
                <button onClick={exportarCsv} disabled={!impagosFiltrados.length} style={{ ...btnG, padding:"6px 12px", fontSize:12 }} title="Descargar para abrir en Excel">⬇ Excel</button>
                <button onClick={exportarPdf} disabled={!impagosFiltrados.length} style={{ ...btnG, padding:"6px 12px", fontSize:12 }} title="Abre la vista para imprimir o guardar como PDF">🖨 PDF</button>
              </div>
              <div className="edl-kpis edl-kpis-imp" style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:16, marginBottom:20 }}>
                {[
                  { label:"Cuotas vencidas", value: impagosFiltrados.length },
                  { label:"Total adeudado", value: fmtARS(impagosTotal), red:true },
                  { label:"Contribuyentes", value: impagosGrupos.length },
                ].map(k=>(
                  <div key={k.label} style={{ background:"var(--bg-panel)", border:"1px solid var(--border)", borderRadius:10, padding:18 }}>
                    <div style={{ fontFamily:"DM Mono,monospace", fontSize:10, color:"var(--text-muted)", letterSpacing:"0.1em", textTransform:"uppercase", marginBottom:8 }}>{k.label}</div>
                    <div style={{ fontFamily:"Playfair Display,serif", fontSize:k.red?22:30, fontWeight:700, color:k.red?"#dc2626":"var(--text-primary)" }}>{k.value}</div>
                  </div>
                ))}
              </div>
              {impagosLoading && impagos.length===0 ? (
                <div style={{ padding:40, textAlign:"center", color:"var(--text-muted)" }}>Cargando...</div>
              ) : impagosGrupos.length===0 ? (
                <div style={{ background:"var(--bg-panel)", border:"1px solid var(--border)", borderRadius:10, padding:40, textAlign:"center", color:"var(--text-muted)", fontSize:13 }}>No hay cuotas vencidas sin pagar 🎉</div>
              ) : impagosGrupos.map(g=>(
                <div key={g.nombre} style={{ background:"var(--bg-panel)", border:"1px solid var(--border)", borderLeft:"3px solid #dc2626", borderRadius:10, marginBottom:14, overflow:"hidden" }}>
                  <div style={{ padding:"14px 18px", borderBottom:"1px solid var(--border)", display:"flex", justifyContent:"space-between", alignItems:"flex-start", gap:16, flexWrap:"wrap" }}>
                    <div style={{ minWidth:0 }}>
                      <div style={{ fontSize:15, fontWeight:600, color:"var(--text-primary)", marginBottom:4 }}>{g.nombre}</div>
                      <div style={{ fontSize:12, color:"var(--text-muted)", display:"flex", gap:14, flexWrap:"wrap" }}>
                        {g.contacto?.cuit && <span>CUIT {g.contacto.cuit}</span>}
                        {g.contacto?.telefono && <span>📞 {g.contacto.telefono}</span>}
                        {g.contacto?.email && <span>✉️ {g.contacto.email}</span>}
                        {!g.contacto?.telefono && !g.contacto?.email && <span>Sin teléfono ni email cargados</span>}
                      </div>
                    </div>
                    <div style={{ textAlign:"right" }}>
                      <div style={{ fontFamily:"DM Mono,monospace", fontSize:14, fontWeight:600, color:"#dc2626" }}>{fmtARS(g.total)}</div>
                      <div style={{ fontSize:11, color:"var(--text-muted)" }}>{g.cuotas.length} cuota{g.cuotas.length!==1?"s":""} · la más vieja hace {g.maxDias} días</div>
                    </div>
                  </div>
                  <div style={{ padding:"8px 18px", borderBottom:"1px solid var(--border)", display:"flex", gap:8, alignItems:"center", flexWrap:"wrap", background:"var(--bg-elevated)" }}>
                    <button onClick={()=>abrirReclamo(g,"mail")} style={{ ...btnG, padding:"5px 11px", fontSize:12 }}>✉ Mail de reclamo</button>
                    <button onClick={()=>abrirReclamo(g,"whatsapp")} style={{ ...btnG, padding:"5px 11px", fontSize:12 }}>💬 WhatsApp</button>
                    <button onClick={()=>abrirNuevoConvenio(g)} style={{ ...btnG, padding:"5px 11px", fontSize:12 }}>📄 Nuevo convenio</button>
                    <button onClick={()=>abrirFicha(g.nombre)} style={{ ...btnG, padding:"5px 11px", fontSize:12 }}>Ficha de deuda</button>
                    <button onClick={()=>setPagoModal({ empresa:g.nombre })} style={{ ...btnG, padding:"5px 11px", fontSize:12 }}>💵 Registrar pago</button>
                    {favorPorCont[g.nombre] > 0 && <button onClick={()=>setAcuerdoTab("pagos")} title="Pagos cargados que no se aplicaron a ninguna cuota" style={{ background:"rgba(180,83,9,0.12)", color:"#b45309", border:"1px solid rgba(180,83,9,0.35)", borderRadius:6, padding:"4px 10px", fontSize:11.5, cursor:"pointer" }}>Tiene {fmtARS(favorPorCont[g.nombre])} a favor</button>}
                    <span style={{ fontSize:11, color:"var(--text-muted)", marginLeft:"auto" }}>
                      {(reclamosPorCont[g.nombre]||[]).length
                        ? `Último reclamo ${fmtFecha(reclamosPorCont[g.nombre][0].created_at)} por ${reclamosPorCont[g.nombre][0].canal==="whatsapp"?"WhatsApp":"mail"}${reclamosPorCont[g.nombre].length>1?` (${reclamosPorCont[g.nombre].length} en total)`:""}`
                        : "Sin reclamos registrados"}
                    </span>
                  </div>
                  <table className="edl-tabla" style={{ width:"100%", borderCollapse:"collapse", fontSize:13 }}>
                    <thead><tr>{["Convenio","Expediente","Cuota","Venció","Atraso","Monto",""].map(h=><th key={h} style={{ ...thStyle, padding:"8px 16px" }}>{h}</th>)}</tr></thead>
                    <tbody>
                      {g.cuotas.map(c=>{
                        const dias = diasDesde(c.vencimiento);
                        return (
                          <tr key={c.id} style={{ borderBottom:"1px solid var(--border)" }}>
                            <td style={{ padding:"10px 16px", fontFamily:"DM Mono,monospace", fontSize:12, color:"var(--accent)", cursor:"pointer" }} onClick={()=>openAcuerdo(c.acuerdo)} title="Abrir acuerdo">{c.acuerdo.numero_convenio}</td>
                            <td style={{ padding:"10px 16px", fontFamily:"DM Mono,monospace", fontSize:11, color:"var(--text-secondary)" }}>{c.acuerdo.expediente_numero||"Extrajudicial"}</td>
                            <td style={{ padding:"10px 16px", color:"var(--text-secondary)", fontSize:12 }}>{c.numero}{c.acuerdo.cantidad_cuotas?` de ${c.acuerdo.cantidad_cuotas}`:""}</td>
                            <td style={{ padding:"10px 16px", fontFamily:"DM Mono,monospace", fontSize:12, color:"var(--text-secondary)" }}>{fmtFecha(c.vencimiento)}</td>
                            <td style={{ padding:"10px 16px" }}><span style={{ background: dias>30?"rgba(220,38,38,0.15)":"rgba(249,115,22,0.15)", color: dias>30?"#dc2626":"#c2410c", padding:"2px 8px", borderRadius:4, fontSize:11, fontFamily:"DM Mono,monospace", whiteSpace:"nowrap" }}>{dias} día{dias!==1?"s":""}</span></td>
                            <td style={{ padding:"10px 16px", fontFamily:"DM Mono,monospace", fontSize:12, color:"var(--text-primary)", whiteSpace:"nowrap" }}>{fmtARS(parseFloat(c.monto)||0)}{c.parcial && <div style={{ fontFamily:"DM Sans,sans-serif", fontSize:10.5, color:"#b45309" }}>falta, de {fmtARS(c.monto_original)}</div>}</td>
                            <td style={{ padding:"10px 16px", textAlign:"right" }}>
                              <button onClick={()=>marcarImpagaPagada(c)} title="Marcar como pagada hoy" style={{ background:"rgba(34,197,94,0.12)", color:"#16a34a", border:"1px solid rgba(34,197,94,0.3)", borderRadius:6, padding:"4px 10px", fontSize:11, cursor:"pointer", whiteSpace:"nowrap" }}>✓ Pagó</button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ))}
            </div>
          )}

          {view==="acuerdos" && acuerdoTab==="pagos" && (
            <PagosTab api={api} ui={{ btnG, btnD, btnP, inputS }} fmtARS={fmtARS} showToast={showToast} recargar={pagosRecarga}
              onNuevo={()=>{ if (contOptions.length===0) loadContOptions(); setPagoModal({}); }}
              onReimputar={p=>setPagoModal({ pago:p })}
              onAbrirConvenio={a=>openAcuerdo(a)} />
          )}

          {view==="acuerdos" && acuerdoTab==="lista" && (
            <div>
              <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:16 }}>
                <div style={{ display:"flex", alignItems:"center", gap:10 }}>
                  <span style={{ fontSize:12, color:"var(--text-muted)", fontFamily:"DM Mono,monospace" }}>{acuerdoTotal.toLocaleString("es-AR")} acuerdos</span>
                  <button onClick={()=>setShowArchivados(s=>!s)} style={{ ...btnG, padding:"5px 12px", fontSize:11, color: showArchivados?"var(--accent)":"var(--text-secondary)", borderColor: showArchivados?"var(--accent)":"var(--btn-ghost-border)" }}>
                    {showArchivados ? "📂 Ver activos" : "🗄 Ver archivados"}
                  </button>
                </div>
                <button onClick={()=>{ setShowNewAcuerdo(true); setCuotasForm(buildCuotasForm(1,"")); }} style={{ ...btnP, padding:"7px 14px", fontSize:13 }}>＋ Nuevo acuerdo</button>
              </div>
              <div style={{ background:"var(--bg-panel)", border:"1px solid var(--border)", borderRadius:10, overflow:"hidden" }}>
                <table className="edl-tabla" style={{ width:"100%", borderCollapse:"collapse", fontSize:13 }}>
                  <thead><tr>{["Nº Convenio","Contribuyente","Expediente","Tipo","Períodos","Monto Total","Cuotas"].map(h=><th key={h} style={thStyle}>{h}</th>)}</tr></thead>
                  <tbody>
                    {acuerdos.length===0
                      ? <tr><td colSpan={7} style={{ padding:40, textAlign:"center", color:"var(--text-muted)" }}>Sin acuerdos registrados</td></tr>
                      : acuerdos.map(a=>(
                        <tr key={a.id} onClick={()=>openAcuerdo(a)} style={{ borderBottom:"1px solid var(--border)", cursor:"pointer" }} onMouseEnter={ev=>ev.currentTarget.style.background="var(--bg-row-hover)"} onMouseLeave={ev=>ev.currentTarget.style.background="none"}>
                          <td style={{ padding:"12px 16px", fontFamily:"DM Mono,monospace", color:"var(--accent)", fontSize:12 }}>{a.numero_convenio}</td>
                          <td style={{ padding:"12px 16px", color:"var(--text-primary)" }}>{a.contribuyente_nombre}</td>
                          <td style={{ padding:"12px 16px", fontFamily:"DM Mono,monospace", fontSize:11, color:"var(--text-secondary)" }}>{a.expediente_numero||"—"}</td>
                          <td style={{ padding:"12px 16px" }}><span style={{ background: a.tipo==="judicial"?"rgba(59,130,246,0.12)":"rgba(34,197,94,0.12)", color: a.tipo==="judicial"?"#2563eb":"#15803d", padding:"3px 9px", borderRadius:4, fontSize:11, fontWeight:500 }}>{a.tipo}</span></td>
                          <td style={{ padding:"12px 16px", color:"var(--text-secondary)", fontSize:12 }}>{a.periodos||"—"}</td>
                          <td style={{ padding:"12px 16px" }}><Fmonto n={a.monto_total} /></td>
                          <td style={{ padding:"12px 16px", fontFamily:"DM Mono,monospace", fontSize:12, color:"var(--text-secondary)" }}>{a.cantidad_cuotas} cuota{a.cantidad_cuotas!==1?"s":""}</td>
                        </tr>
                      ))
                    }
                  </tbody>
                </table>
                <Pagination page={acuerdoPage} total={acuerdoTotal} pageSize={PAGE} onChange={p=>setAcuerdoPage(p)} />
              </div>
            </div>
          )}

          {/* CONTRIBUYENTES */}
          {view==="contribuyentes" && (
            <div>
              <div style={{ display:"flex", justifyContent:"flex-end", marginBottom:16 }}>
                <span style={{ fontSize:12, color:"var(--text-muted)", fontFamily:"DM Mono,monospace" }}>{contTotal.toLocaleString("es-AR")} contribuyentes</span>
              </div>
              <div style={{ background:"var(--bg-panel)", border:"1px solid var(--border)", borderRadius:10, overflow:"hidden" }}>
                {contLoading ? <div style={{ padding:40, textAlign:"center", color:"var(--text-muted)" }}>Cargando...</div> : (
                  <table className="edl-tabla" style={{ width:"100%", borderCollapse:"collapse", fontSize:13 }}>
                    <thead><tr>{["Nombre / Empresa","CUIT","Domicilio"].map(h=><th key={h} style={thStyle}>{h}</th>)}</tr></thead>
                    <tbody>
                      {conts.map(c=>(
                        <tr key={c.id} onClick={()=>openCont(c)} style={{ borderBottom:"1px solid var(--border)", cursor:"pointer" }} onMouseEnter={ev=>ev.currentTarget.style.background="var(--bg-row-hover)"} onMouseLeave={ev=>ev.currentTarget.style.background="none"}>
                          <td style={{ padding:"12px 20px", color:"var(--text-primary)" }}>{c.nombre}</td>
                          <td style={{ padding:"12px 20px", fontFamily:"DM Mono,monospace", fontSize:12, color:"var(--text-secondary)" }}>{c.cuit||"—"}</td>
                          <td style={{ padding:"12px 20px", color:"var(--text-muted)" }}>{c.domicilio||"—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
                <Pagination page={contPage} total={contTotal} pageSize={PAGE} onChange={p=>setContPage(p)} />
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Barra de abajo en el celular */}
      {celular && (
        <nav className="edl-barra" style={{ position:"fixed", left:0, right:0, bottom:0, zIndex:120, background:"var(--bg-panel)", borderTop:"1px solid var(--border)", display:"flex", paddingBottom:"env(safe-area-inset-bottom)", boxShadow:"0 -4px 18px rgba(0,0,0,0.06)" }}>
          {[{id:"dashboard",icon:"⚖️",label:"Inicio"},{id:"expedientes",icon:"📋",label:"Expedientes"},{id:"contribuyentes",icon:"🏢",label:"Empresas"},{id:"acuerdos",icon:"🤝",label:"Acuerdos"}].map(item=>(
            <button key={item.id} onClick={()=>irA(item.id)} style={{ flex:1, background:"none", border:"none", padding:"8px 2px 7px", display:"flex", flexDirection:"column", alignItems:"center", gap:2, cursor:"pointer", color:view===item.id?"var(--accent)":"var(--text-muted)", position:"relative", fontFamily:"DM Sans,sans-serif" }}>
              <span style={{ fontSize:19, lineHeight:1, filter:view===item.id?"none":"grayscale(0.6)" }}>{item.icon}</span>
              <span style={{ fontSize:10.5, fontWeight:view===item.id?600:400 }}>{item.label}</span>
              {item.id==="acuerdos" && impagos.length>0 && <span style={{ position:"absolute", top:4, left:"calc(50% + 6px)", background:"#dc2626", color:"#fff", borderRadius:9, padding:"0 5px", fontSize:9.5, fontWeight:700, lineHeight:"15px" }}>{impagos.length}</span>}
            </button>
          ))}
          <button onClick={()=>setMenuAbierto(true)} style={{ flex:1, background:"none", border:"none", padding:"8px 2px 7px", display:"flex", flexDirection:"column", alignItems:"center", gap:2, cursor:"pointer", color:"var(--text-muted)", fontFamily:"DM Sans,sans-serif" }}>
            <span style={{ fontSize:19, lineHeight:1 }}>☰</span>
            <span style={{ fontSize:10.5 }}>Más</span>
          </button>
        </nav>
      )}

      {/* MODAL EXP DETALLE */}
      <Modal open={!!selectedExp} onClose={()=>{ setSelectedExp(null); setEditingExp(false); }} title={editingExp?"Editar Expediente":selectedExp?.numero} width={750}>
        {selectedExp && !editingExp && (
          <div>
            <div style={{ background:"var(--accent-dim)", border:"1px solid var(--accent-border)", borderRadius:8, padding:16, marginBottom:20 }}>
              <div style={{ fontSize:11, color:"var(--text-muted)", marginBottom:4, fontFamily:"DM Mono,monospace", letterSpacing:"0.1em", textTransform:"uppercase" }}>Monto Reclamado</div>
              <div style={{ fontFamily:"Playfair Display,serif", fontSize:26, color:"var(--accent)" }}>{selectedExp.monto_reclamado?"ARS "+parseFloat(selectedExp.monto_reclamado).toLocaleString("es-AR",{minimumFractionDigits:2}):"—"}</div>
            </div>
            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:16, marginBottom:20 }}>
              {[["Empresa",selectedExp.empresa],["Monto Histórico",selectedExp.monto_historico?"ARS "+parseFloat(selectedExp.monto_historico).toLocaleString("es-AR",{minimumFractionDigits:2}):"—"],["Fecha de Inicio",selectedExp.fecha_inicio||"—"],["Períodos",selectedExp.periodos||"—"],["Juzgado",selectedExp.juzgado||"—"],["Última Fecha",selectedExp.ultima_fecha||"—"]].map(([l,v])=>(
                <div key={l}><div style={{ fontFamily:"DM Mono,monospace", fontSize:10, color:"var(--text-muted)", letterSpacing:"0.12em", textTransform:"uppercase", marginBottom:4 }}>{l}</div><div style={{ fontSize:14, color:"var(--text-primary)" }}>{v}</div></div>
              ))}
              <div><div style={{ fontFamily:"DM Mono,monospace", fontSize:10, color:"var(--text-muted)", letterSpacing:"0.12em", textTransform:"uppercase", marginBottom:4 }}>Jurisdicción</div><DeptoTag depto={selectedExp.depto} dark={dark} /></div>
              <div><div style={{ fontFamily:"DM Mono,monospace", fontSize:10, color:"var(--text-muted)", letterSpacing:"0.12em", textTransform:"uppercase", marginBottom:4 }}>Estado</div><Badge label={selectedExp.estado} colorMap={ESTADO_COLORS} /></div>
              <div><div style={{ fontFamily:"DM Mono,monospace", fontSize:10, color:"var(--text-muted)", letterSpacing:"0.12em", textTransform:"uppercase", marginBottom:4 }}>Tipo</div><Badge label={selectedExp.tipo} colorMap={TIPO_COLORS} /></div>
            </div>
            <div style={{ marginBottom:20 }}>
              <div style={{ fontFamily:"DM Mono,monospace", fontSize:10, color:"var(--text-muted)", letterSpacing:"0.12em", textTransform:"uppercase", marginBottom:8 }}>Seguimiento</div>
              <div style={{ background:"var(--bg-elevated)", borderRadius:8, padding:14, fontSize:12.5, color:"var(--text-secondary)", lineHeight:1.7, whiteSpace:"pre-wrap", maxHeight:220, overflowY:"auto" }}>{selectedExp.notas||"Sin notas."}</div>
            </div>
            {/* ACUERDOS DEL EXPEDIENTE */}
            {expAcuerdos.length > 0 && (
              <div style={{ marginBottom:20 }}>
                <div style={{ fontFamily:"DM Mono,monospace", fontSize:10, color:"var(--text-muted)", letterSpacing:"0.12em", textTransform:"uppercase", marginBottom:10 }}>Acuerdos vinculados</div>
                <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
                  {expAcuerdos.map(a=>(
                    <div key={a.id} onClick={()=>openAcuerdo(a)} style={{ background:"var(--bg-elevated)", border:"1px solid var(--border)", borderRadius:7, padding:"11px 14px", cursor:"pointer" }} onMouseEnter={ev=>ev.currentTarget.style.borderColor="var(--accent)"} onMouseLeave={ev=>ev.currentTarget.style.borderColor="var(--border)"}>
                      <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:4 }}>
                        <span style={{ fontFamily:"DM Mono,monospace", fontSize:12, color:"var(--accent)" }}>{a.numero_convenio}</span>
                        <span style={{ background:"rgba(59,130,246,0.12)", color:"#2563eb", padding:"2px 8px", borderRadius:4, fontSize:10, fontWeight:500 }}>judicial</span>
                      </div>
                      <div style={{ display:"flex", gap:12, flexWrap:"wrap", alignItems:"center" }}>
                        {a.periodos && <span style={{ fontSize:11, color:"var(--text-muted)" }}>{a.periodos}</span>}
                        {a.monto_total && <Fmonto n={a.monto_total} />}
                        <span style={{ fontSize:11, color:"var(--text-muted)" }}>{a.cantidad_cuotas} cuota{a.cantidad_cuotas!==1?"s":""}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* RECORDATORIOS DEL EXPEDIENTE */}
            {(() => {
              const expRecs = expRecordatorios;
              const hoy = hoyLocal();
              return (
                <div style={{ marginBottom:20 }}>
                  <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:10 }}>
                    <div style={{ display:"flex", alignItems:"center", gap:8 }}>
                      <div style={{ fontFamily:"DM Mono,monospace", fontSize:10, color:"var(--text-muted)", letterSpacing:"0.12em", textTransform:"uppercase" }}>Recordatorios</div>
                      {expRecs.filter(r=>r.fecha<=hoy).length>0 && (
                        <span style={{ background:"#dc2626", color:"#fff", borderRadius:10, padding:"1px 7px", fontSize:10, fontWeight:700 }}>{expRecs.filter(r=>r.fecha<=hoy).length}</span>
                      )}
                    </div>
                    <button onClick={()=>{ setShowNewRec(true); setNewRecForm({ fecha: hoy }); }} style={{ ...btnG, padding:"4px 10px", fontSize:11 }}>🔔 + Recordatorio</button>
                  </div>
                  {expRecs.length===0 ? (
                    <div style={{ background:"var(--bg-elevated)", borderRadius:8, padding:"12px 14px", fontSize:12, color:"var(--text-muted)", textAlign:"center" }}>Sin recordatorios para esta causa</div>
                  ) : (
                    <div style={{ display:"flex", flexDirection:"column", gap:6 }}>
                      {expRecs.map(r => {
                        const vencido = !r.visto && r.fecha < hoy;
                        const esHoy = !r.visto && r.fecha === hoy;
                        const borderLeft = r.visto ? "3px solid var(--border)" : vencido ? "3px solid #dc2626" : esHoy ? "3px solid var(--accent)" : "3px solid var(--border)";
                        const bg = r.visto ? "transparent" : vencido ? "rgba(220,38,38,0.06)" : esHoy ? "var(--accent-dim)" : "var(--bg-elevated)";
                        return (
                          <div key={r.id} style={{ display:"flex", alignItems:"flex-start", gap:10, background:bg, borderRadius:8, padding:"10px 12px", borderLeft, opacity: r.visto ? 0.5 : 1 }}>
                            <div style={{ flex:1, minWidth:0 }}>
                              <div style={{ fontFamily:"DM Mono,monospace", fontSize:11, color: r.visto ? "var(--text-muted)" : vencido?"#dc2626":esHoy?"var(--accent)":"var(--text-muted)", fontWeight:600, marginBottom:3 }}>
                                {r.visto ? "✓ "+r.fecha : vencido?"⚠ "+r.fecha : esHoy?"📅 HOY" : "📅 "+r.fecha}
                              </div>
                              <div style={{ fontSize:12.5, color:"var(--text-primary)", lineHeight:1.4, textDecoration: r.visto ? "line-through" : "none" }}>{r.descripcion}</div>
                            </div>
                            <div style={{ display:"flex", gap:5, flexShrink:0 }}>
                              {!r.visto && <button onClick={()=>marcarVisto(r.id)} title="Listo" style={{ background:"rgba(34,197,94,0.12)", color:"#16a34a", border:"1px solid rgba(34,197,94,0.3)", borderRadius:6, padding:"3px 8px", fontSize:11, cursor:"pointer" }}>✓</button>}
                              <button onClick={()=>deleteRec(r.id)} title="Eliminar" style={{ background:"rgba(220,38,38,0.08)", color:"#dc2626", border:"1px solid rgba(220,38,38,0.2)", borderRadius:6, padding:"3px 8px", fontSize:11, cursor:"pointer" }}>✕</button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })()}
            <div style={{ display:"flex", gap:10, justifyContent:"flex-end" }}>
              <button onClick={deleteExp} style={btnD}>Eliminar</button>
              <button onClick={()=>setEditingExp(true)} style={btnP}>✏ Editar</button>
            </div>
          </div>
        )}
        {selectedExp && editingExp && (
          <div>
            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:14, marginBottom:14 }}>
              <Field label="Número *"><input value={expForm.numero||""} onChange={e=>setExpForm(f=>({...f,numero:e.target.value}))} style={inputS} /></Field>
              <Field label="Jurisdicción"><select value={expForm.depto||""} onChange={e=>setExpForm(f=>({...f,depto:e.target.value}))} style={inputS}><option value="">—</option>{DEPTOS.map(d=><option key={d}>{d}</option>)}</select></Field>
              <Field label="Juzgado"><input value={expForm.juzgado||""} onChange={e=>setExpForm(f=>({...f,juzgado:e.target.value}))} style={inputS} /></Field>
            </div>
            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:14, marginBottom:14 }}>
              <Field label="Tipo"><select value={expForm.tipo||""} onChange={e=>setExpForm(f=>({...f,tipo:e.target.value}))} style={inputS}><option value="">—</option>{TIPOS.map(t=><option key={t}>{t}</option>)}</select></Field>
              <Field label="Estado"><select value={expForm.estado||""} onChange={e=>setExpForm(f=>({...f,estado:e.target.value}))} style={inputS}><option value="">—</option>{ESTADOS.map(s=><option key={s}>{s}</option>)}</select></Field>
              <Field label="Monto Reclamado"><input type="number" value={expForm.monto_reclamado||""} onChange={e=>setExpForm(f=>({...f,monto_reclamado:e.target.value}))} style={inputS} /></Field>
              <Field label="Monto Histórico"><input type="number" value={expForm.monto_historico||""} onChange={e=>setExpForm(f=>({...f,monto_historico:e.target.value}))} style={inputS} /></Field>
              <Field label="Fecha de Inicio"><input type="date" value={expForm.fecha_inicio||""} onChange={e=>setExpForm(f=>({...f,fecha_inicio:e.target.value}))} style={inputS} /></Field>
              <Field label="Períodos"><input value={expForm.periodos||""} onChange={e=>setExpForm(f=>({...f,periodos:e.target.value}))} style={inputS} /></Field>
            </div>
            <Field label="Empresa Demandada">
              <select value={expForm.empresa||""} onChange={e=>setExpForm(f=>({...f,empresa:e.target.value}))} style={{ ...inputS, marginBottom:14 }}
                onClick={async()=>{ if(contOptions.length===0) await loadContOptions(); }}>
                <option value="">Seleccionar contribuyente...</option>
                {contOptions.length===0 && expForm.empresa && <option value={expForm.empresa}>{expForm.empresa}</option>}
                {contOptions.map(n=><option key={n} value={n}>{n}</option>)}
              </select>
            </Field>
            <Field label="Seguimiento / Notas"><textarea value={expForm.notas||""} onChange={e=>setExpForm(f=>({...f,notas:e.target.value}))} rows={6} style={{ ...inputS, resize:"vertical", marginBottom:14 }} /></Field>
            <div style={{ display:"flex", gap:10, justifyContent:"flex-end" }}>
              <button onClick={()=>setEditingExp(false)} style={btnG}>Cancelar</button>
              <button onClick={saveExp} style={btnP}>Guardar cambios</button>
            </div>
          </div>
        )}
      </Modal>

      {/* MODAL CONTRIBUYENTE */}
      <Modal open={!!selectedCont} onClose={()=>{ setSelectedCont(null); setEditingCont(false); setContDeuda({ cuotas:[], reclamos:[], cargando:false }); }} title={editingCont?"Editar Contribuyente":selectedCont?.nombre} width={720}>
        {selectedCont && !editingCont && (
          <div>
            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:16, marginBottom:20 }}>
              {[["CUIT",selectedCont.cuit],["Domicilio",selectedCont.domicilio],["Teléfono",selectedCont.telefono],["Email",selectedCont.email]].map(([l,v])=>(
                <div key={l}><div style={{ fontFamily:"DM Mono,monospace", fontSize:10, color:"var(--text-muted)", letterSpacing:"0.12em", textTransform:"uppercase", marginBottom:4 }}>{l}</div><div style={{ fontSize:14, color:"var(--text-primary)" }}>{v||"—"}</div></div>
              ))}
            </div>
            <div style={{ border:"1px solid var(--border)", borderLeft: contDeuda.cuotas.length ? "3px solid #dc2626" : "3px solid #16a34a", borderRadius:10, padding:"14px 16px", marginBottom:20 }}>
              <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", gap:10, flexWrap:"wrap", marginBottom: contDeuda.cuotas.length ? 10 : 0 }}>
                <div>
                  <div style={{ fontFamily:"DM Mono,monospace", fontSize:10, color:"var(--text-muted)", letterSpacing:"0.12em", textTransform:"uppercase", marginBottom:4 }}>Deuda vencida</div>
                  {contDeuda.cargando ? <div style={{ fontSize:13, color:"var(--text-muted)" }}>Cargando...</div>
                    : contDeuda.cuotas.length
                      ? <div style={{ fontFamily:"Playfair Display,serif", fontSize:22, fontWeight:700, color:"#dc2626" }}>{fmtARS(contDeuda.cuotas.reduce((t,c)=>t+(parseFloat(c.monto)||0),0))} <span style={{ fontFamily:"DM Sans,sans-serif", fontSize:12, fontWeight:400, color:"var(--text-muted)" }}>en {contDeuda.cuotas.length} cuota{contDeuda.cuotas.length!==1?"s":""}</span></div>
                      : <div style={{ fontSize:13, color:"#16a34a" }}>Al día, sin cuotas vencidas impagas</div>}
                </div>
                {contDeuda.cuotas.length>0 && (
                  <div style={{ display:"flex", gap:8, flexWrap:"wrap" }}>
                    <button onClick={()=>abrirReclamo(grupoDeuda(selectedCont, contDeuda.cuotas),"mail")} style={{ ...btnG, padding:"5px 11px", fontSize:12 }}>✉ Mail</button>
                    <button onClick={()=>abrirReclamo(grupoDeuda(selectedCont, contDeuda.cuotas),"whatsapp")} style={{ ...btnG, padding:"5px 11px", fontSize:12 }}>💬 WhatsApp</button>
                    <button onClick={()=>abrirNuevoConvenio(grupoDeuda(selectedCont, contDeuda.cuotas))} style={{ ...btnP, padding:"5px 11px", fontSize:12 }}>📄 Nuevo convenio</button>
                  </div>
                )}
              </div>
              {contDeuda.cuotas.length>0 && (
                <div style={{ display:"flex", flexDirection:"column", gap:4, maxHeight:160, overflowY:"auto", marginBottom:10 }}>
                  {contDeuda.cuotas.map(c=>(
                    <div key={c.id} style={{ display:"flex", justifyContent:"space-between", fontSize:12, color:"var(--text-secondary)", gap:10 }}>
                      <span><span style={{ fontFamily:"DM Mono,monospace", color:"var(--accent)", cursor:"pointer" }} onClick={()=>openAcuerdo(c.acuerdo)}>{c.acuerdo.numero_convenio}</span> · cuota {c.numero}{c.acuerdo.cantidad_cuotas?` de ${c.acuerdo.cantidad_cuotas}`:""} · venció {fmtFecha(c.vencimiento)} ({diasDesde(c.vencimiento)} días)</span>
                      <span style={{ fontFamily:"DM Mono,monospace", whiteSpace:"nowrap" }}>{fmtARS(parseFloat(c.monto)||0)}</span>
                    </div>
                  ))}
                </div>
              )}
              <div style={{ fontFamily:"DM Mono,monospace", fontSize:10, color:"var(--text-muted)", letterSpacing:"0.12em", textTransform:"uppercase", margin:"8px 0 6px" }}>Reclamos</div>
              {!reclamoTablaOk
                ? <div style={{ fontSize:12, color:"var(--text-muted)" }}>El historial de reclamos se activa cuando se agregue la tabla de reclamos en la base.</div>
                : contDeuda.reclamos.length===0
                  ? <div style={{ fontSize:12, color:"var(--text-muted)" }}>Sin reclamos registrados</div>
                  : <div style={{ display:"flex", flexDirection:"column", gap:3 }}>{contDeuda.reclamos.map(r=>(
                      <div key={r.id} style={{ fontSize:12, color:"var(--text-secondary)" }}>{fmtFecha(r.created_at)} · {r.canal==="whatsapp"?"WhatsApp":"Mail"}{r.destinatario?` a ${r.destinatario}`:""}{r.total!=null?` · ${fmtARS(parseFloat(r.total)||0)}`:""}</div>
                    ))}</div>}
            </div>
            <div>
              <div style={{ fontFamily:"DM Mono,monospace", fontSize:10, color:"var(--text-muted)", letterSpacing:"0.12em", textTransform:"uppercase", marginBottom:10 }}>Expedientes vinculados ({contExps.length})</div>
              <div style={{ display:"flex", flexDirection:"column", gap:8, maxHeight:300, overflowY:"auto" }}>
                {contExps.length===0 ? <div style={{ color:"var(--text-muted)", fontSize:13 }}>Sin expedientes</div> : contExps.map(e=>(
                  <div key={e.numero} onClick={()=>{ setSelectedCont(null); openExp(e); setView("expedientes"); }} style={{ background:"var(--bg-elevated)", border:"1px solid var(--border)", borderRadius:7, padding:"11px 14px", cursor:"pointer" }} onMouseEnter={ev=>ev.currentTarget.style.borderColor="var(--accent)"} onMouseLeave={ev=>ev.currentTarget.style.borderColor="var(--border)"}>
                    <div style={{ fontFamily:"DM Mono,monospace", fontSize:12, color:"var(--accent)", marginBottom:4 }}>{e.numero}</div>
                    <div style={{ display:"flex", gap:8, alignItems:"center", flexWrap:"wrap" }}><DeptoTag depto={e.depto} dark={dark} /><Badge label={e.tipo} colorMap={TIPO_COLORS} /><Badge label={e.estado} colorMap={ESTADO_COLORS} />{e.monto_reclamado&&<Fmonto n={e.monto_reclamado} />}</div>
                  </div>
                ))}
              </div>
            </div>
            <div style={{ marginTop:20 }}>
              <div style={{ fontFamily:"DM Mono,monospace", fontSize:10, color:"var(--text-muted)", letterSpacing:"0.12em", textTransform:"uppercase", marginBottom:10 }}>Acuerdos ({contAcuerdos.length})</div>
              <div style={{ display:"flex", flexDirection:"column", gap:8, maxHeight:200, overflowY:"auto" }}>
                {contAcuerdos.length===0
                  ? <div style={{ color:"var(--text-muted)", fontSize:13 }}>Sin acuerdos activos</div>
                  : contAcuerdos.map(a=>(
                  <div key={a.id} onClick={()=>{ openAcuerdo(a); }} style={{ background:"var(--bg-elevated)", border:"1px solid var(--border)", borderRadius:7, padding:"11px 14px", cursor:"pointer" }} onMouseEnter={ev=>ev.currentTarget.style.borderColor="var(--accent)"} onMouseLeave={ev=>ev.currentTarget.style.borderColor="var(--border)"}>
                    <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:4 }}>
                      <span style={{ fontFamily:"DM Mono,monospace", fontSize:12, color:"var(--accent)" }}>{a.numero_convenio}</span>
                      <span style={{ background: a.tipo==="judicial"?"rgba(59,130,246,0.12)":"rgba(34,197,94,0.12)", color: a.tipo==="judicial"?"#2563eb":"#15803d", padding:"2px 8px", borderRadius:4, fontSize:10, fontWeight:500 }}>{a.tipo}</span>
                    </div>
                    <div style={{ display:"flex", gap:12, flexWrap:"wrap", alignItems:"center" }}>
                      {a.periodos && <span style={{ fontSize:11, color:"var(--text-muted)" }}>{a.periodos}</span>}
                      {a.monto_total && <Fmonto n={a.monto_total} />}
                      <span style={{ fontSize:11, color:"var(--text-muted)" }}>{a.cantidad_cuotas} cuota{a.cantidad_cuotas!==1?"s":""}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div style={{ display:"flex", gap:10, justifyContent:"flex-end", marginTop:20 }}>
              <button onClick={deleteCont} style={btnD}>Eliminar</button>
              <button onClick={()=>setEditingCont(true)} style={btnP}>✏ Editar</button>
            </div>
          </div>
        )}
        {selectedCont && editingCont && (
          <div>
            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:14, marginBottom:14 }}>
              <Field label="Nombre *"><input value={contForm.nombre||""} onChange={e=>setContForm(f=>({...f,nombre:e.target.value}))} style={inputS} /></Field>
              <Field label="CUIT *"><input value={contForm.cuit||""} onChange={e=>setContForm(f=>({...f,cuit:e.target.value}))} style={inputS} /></Field>
            </div>
            <Field label="Domicilio"><input value={contForm.domicilio||""} onChange={e=>setContForm(f=>({...f,domicilio:e.target.value}))} style={{ ...inputS, marginBottom:14 }} /></Field>
            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:14, marginBottom:20 }}>
              <Field label="Teléfono"><input value={contForm.telefono||""} onChange={e=>setContForm(f=>({...f,telefono:e.target.value}))} style={inputS} /></Field>
              <Field label="Email"><input value={contForm.email||""} onChange={e=>setContForm(f=>({...f,email:e.target.value}))} style={inputS} /></Field>
            </div>
            <div style={{ display:"flex", gap:10, justifyContent:"flex-end" }}>
              <button onClick={()=>setEditingCont(false)} style={btnG}>Cancelar</button>
              <button onClick={saveCont} style={btnP}>Guardar cambios</button>
            </div>
          </div>
        )}
      </Modal>

      {/* MODAL NUEVO EXP */}
      <Modal open={showNewExp} onClose={()=>{ setShowNewExp(false); setNewExpForm({}); }} title="Nuevo Expediente" width={720}>
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:14, marginBottom:14 }}>
          <Field label="Número *"><input value={newExpForm.numero||""} onChange={e=>setNewExpForm(f=>({...f,numero:e.target.value}))} style={inputS} placeholder="Ej: 8917/26" /></Field>
          <Field label="Jurisdicción *"><select value={newExpForm.depto||""} onChange={e=>setNewExpForm(f=>({...f,depto:e.target.value}))} style={inputS}><option value="">Seleccionar...</option>{DEPTOS.map(d=><option key={d}>{d}</option>)}</select></Field>
          <Field label="Juzgado"><input value={newExpForm.juzgado||""} onChange={e=>setNewExpForm(f=>({...f,juzgado:e.target.value}))} style={inputS} /></Field>
        </div>
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:14, marginBottom:14 }}>
          <Field label="Tipo *"><select value={newExpForm.tipo||""} onChange={e=>setNewExpForm(f=>({...f,tipo:e.target.value}))} style={inputS}><option value="">—</option>{TIPOS.map(t=><option key={t}>{t}</option>)}</select></Field>
          <Field label="Estado"><select value={newExpForm.estado||""} onChange={e=>setNewExpForm(f=>({...f,estado:e.target.value}))} style={inputS}><option value="">—</option>{ESTADOS.map(s=><option key={s}>{s}</option>)}</select></Field>
        </div>
        <Field label="Empresa Demandada *">
          <select value={newExpForm.empresa||""} onChange={e=>setNewExpForm(f=>({...f,empresa:e.target.value}))} style={{ ...inputS, marginBottom:14 }}>
            <option value="">Seleccionar contribuyente...</option>
            {contOptions.map(n=><option key={n} value={n}>{n}</option>)}
          </select>
        </Field>
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:14, marginBottom:14 }}>
          <Field label="Monto Reclamado"><input type="number" value={newExpForm.monto_reclamado||""} onChange={e=>setNewExpForm(f=>({...f,monto_reclamado:e.target.value}))} style={inputS} /></Field>
          <Field label="Monto Histórico"><input type="number" value={newExpForm.monto_historico||""} onChange={e=>setNewExpForm(f=>({...f,monto_historico:e.target.value}))} style={inputS} /></Field>
          <Field label="Fecha Inicio"><input type="date" value={newExpForm.fecha_inicio||""} onChange={e=>setNewExpForm(f=>({...f,fecha_inicio:e.target.value}))} style={inputS} /></Field>
        </div>
        <Field label="Períodos"><input value={newExpForm.periodos||""} onChange={e=>setNewExpForm(f=>({...f,periodos:e.target.value}))} style={{ ...inputS, marginBottom:14 }} placeholder="Ej: 5/24 a 5/25" /></Field>
        <Field label="Seguimiento / Notas"><textarea value={newExpForm.notas||""} onChange={e=>setNewExpForm(f=>({...f,notas:e.target.value}))} rows={4} style={{ ...inputS, resize:"vertical", marginBottom:20 }} /></Field>
        <div style={{ display:"flex", gap:10, justifyContent:"flex-end" }}>
          <button onClick={()=>{ setShowNewExp(false); setNewExpForm({}); }} style={btnG}>Cancelar</button>
          <button onClick={createExp} style={btnP}>Crear Expediente</button>
        </div>
      </Modal>

      {/* MODAL NUEVO CONT */}
      <Modal open={showNewCont} onClose={()=>{ setShowNewCont(false); setNewContForm({}); }} title="Nuevo Contribuyente" width={580}>
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:14, marginBottom:14 }}>
          <Field label="Nombre *"><input value={newContForm.nombre||""} onChange={e=>setNewContForm(f=>({...f,nombre:e.target.value}))} style={inputS} /></Field>
          <Field label="CUIT *"><input value={newContForm.cuit||""} onChange={e=>setNewContForm(f=>({...f,cuit:e.target.value}))} style={inputS} placeholder="30-70795906-8" /></Field>
        </div>
        <Field label="Domicilio"><input value={newContForm.domicilio||""} onChange={e=>setNewContForm(f=>({...f,domicilio:e.target.value}))} style={{ ...inputS, marginBottom:14 }} /></Field>
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:14, marginBottom:20 }}>
          <Field label="Teléfono"><input value={newContForm.telefono||""} onChange={e=>setNewContForm(f=>({...f,telefono:e.target.value}))} style={inputS} /></Field>
          <Field label="Email"><input value={newContForm.email||""} onChange={e=>setNewContForm(f=>({...f,email:e.target.value}))} style={inputS} /></Field>
        </div>
        <div style={{ display:"flex", gap:10, justifyContent:"flex-end" }}>
          <button onClick={()=>{ setShowNewCont(false); setNewContForm({}); }} style={btnG}>Cancelar</button>
          <button onClick={createCont} style={btnP}>Crear Contribuyente</button>
        </div>
      </Modal>

      {/* MODAL NUEVO RECORDATORIO */}
      <Modal open={showNewRec} onClose={()=>{ setShowNewRec(false); setNewRecForm({}); }} title="Nuevo Recordatorio" width={480}>
        {selectedExp && (
          <div style={{ background:"var(--accent-dim)", border:"1px solid var(--accent-border)", borderRadius:7, padding:"10px 14px", marginBottom:16, fontFamily:"DM Mono,monospace", fontSize:12, color:"var(--accent)" }}>
            Expediente: {selectedExp.numero} — {selectedExp.empresa}
          </div>
        )}
        <div style={{ marginBottom:14 }}>
          <Field label="Fecha *">
            <input type="date" value={newRecForm.fecha||""} onChange={e=>setNewRecForm(f=>({...f,fecha:e.target.value}))} style={inputS} />
          </Field>
        </div>
        <div style={{ marginBottom:20 }}>
          <Field label="Descripción *">
            <textarea value={newRecForm.descripcion||""} onChange={e=>setNewRecForm(f=>({...f,descripcion:e.target.value}))} rows={3} placeholder="Ej: Presentar escrito de apelación, Audiencia de conciliación..." style={{ ...inputS, resize:"vertical" }} />
          </Field>
        </div>
        <div style={{ display:"flex", gap:10, justifyContent:"flex-end" }}>
          <button onClick={()=>{ setShowNewRec(false); setNewRecForm({}); }} style={btnG}>Cancelar</button>
          <button onClick={createRec} style={btnP}>Guardar recordatorio</button>
        </div>
      </Modal>

      {/* MODAL DETALLE ACUERDO */}
      <Modal open={!!selectedAcuerdo} onClose={()=>{ setSelectedAcuerdo(null); setCuotas([]); setEditingAcuerdo(false); }} title={editingAcuerdo ? "Editar Acuerdo" : (selectedAcuerdo?.numero_convenio||"Acuerdo")} width={720}>
        {selectedAcuerdo && !editingAcuerdo && (
          <div>
            {selectedAcuerdo.archivado && (
              <div style={{ background:"rgba(100,100,120,0.12)", border:"1px solid var(--border)", borderRadius:7, padding:"8px 14px", marginBottom:16, fontSize:12, color:"var(--text-muted)", display:"flex", alignItems:"center", gap:8 }}>
                🗄 Este acuerdo está archivado
              </div>
            )}
            <div style={{ display:"grid", gridTemplateColumns:"1.6fr 1fr 1fr 0.8fr", gap:14, marginBottom:20 }}>
              {[["Contribuyente",selectedAcuerdo.contribuyente_nombre],["Expediente",selectedAcuerdo.expediente_numero||"Extrajudicial"],["Períodos",selectedAcuerdo.periodos||"—"],["Cuenta",selectedAcuerdo.obra_social||"Sin cargar"]].map(([l,v])=>(
                <div key={l}><div style={{ fontFamily:"DM Mono,monospace", fontSize:10, color:"var(--text-muted)", letterSpacing:"0.12em", textTransform:"uppercase", marginBottom:4 }}>{l}</div><div style={{ fontSize:14, color:"var(--text-primary)" }}>{v}</div></div>
              ))}
            </div>
            <div style={{ background:"var(--accent-dim)", border:"1px solid var(--accent-border)", borderRadius:8, padding:"14px 18px", marginBottom:20, display:"flex", justifyContent:"space-between", alignItems:"center" }}>
              <div>
                <div style={{ fontFamily:"DM Mono,monospace", fontSize:10, color:"var(--text-muted)", textTransform:"uppercase", marginBottom:4 }}>Monto Total</div>
                <div style={{ fontFamily:"Playfair Display,serif", fontSize:24, color:"var(--accent)" }}>{selectedAcuerdo.monto_total?"ARS "+parseFloat(selectedAcuerdo.monto_total).toLocaleString("es-AR",{minimumFractionDigits:2}):"—"}</div>
              </div>
              <div style={{ textAlign:"right" }}>
                <div style={{ fontFamily:"DM Mono,monospace", fontSize:10, color:"var(--text-muted)", textTransform:"uppercase", marginBottom:4 }}>Progreso</div>
                <div style={{ fontSize:18, fontWeight:600, color:"var(--text-primary)" }}>{cuotas.filter(c=>c.pagado).length}/{cuotas.length} cuotas</div>
                <div style={{ background:"var(--bg-elevated)", borderRadius:4, height:6, marginTop:6, width:120 }}>
                  <div style={{ background:"var(--accent)", height:"100%", borderRadius:4, width: cuotas.length ? `${Math.round(cuotas.filter(c=>c.pagado).length/cuotas.length*100)}%` : "0%" }} />
                </div>
              </div>
            </div>
            {selectedAcuerdo.notas && (
              <div style={{ marginBottom:20 }}>
                <div style={{ fontFamily:"DM Mono,monospace", fontSize:10, color:"var(--text-muted)", letterSpacing:"0.12em", textTransform:"uppercase", marginBottom:8 }}>Notas</div>
                <div style={{ background:"var(--bg-elevated)", borderRadius:8, padding:14, fontSize:12.5, color:"var(--text-secondary)", lineHeight:1.7, whiteSpace:"pre-wrap" }}>{selectedAcuerdo.notas}</div>
              </div>
            )}
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:12, gap:8, flexWrap:"wrap" }}>
              <div style={{ fontFamily:"DM Mono,monospace", fontSize:10, color:"var(--text-muted)", letterSpacing:"0.12em", textTransform:"uppercase" }}>Cuotas</div>
              <button onClick={()=>setPagoModal({ empresa:selectedAcuerdo.contribuyente_nombre, cuotaId:(cuotas.find(c=>!c.pagado)||{}).id })} style={{ ...btnG, padding:"4px 10px", fontSize:12 }} title="Un pago que cubre una o varias cuotas, de este o de otros convenios">💵 Registrar pago</button>
            </div>
            <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill, minmax(200px,1fr))", gap:10, marginBottom:20 }}>
              {cuotas.map(c => {
                const hoy = hoyLocal();
                const vencida = !c.pagado && c.vencimiento < hoy;
                const esHoy = !c.pagado && c.vencimiento === hoy;
                const parcial = esParcial(c);
                const bg = c.pagado ? "rgba(34,197,94,0.08)" : parcial ? "rgba(180,83,9,0.08)" : vencida ? "rgba(220,38,38,0.08)" : esHoy ? "var(--accent-dim)" : "var(--bg-elevated)";
                const border = c.pagado ? "1.5px solid rgba(34,197,94,0.4)" : parcial ? "1.5px solid rgba(180,83,9,0.45)" : vencida ? "1.5px solid rgba(220,38,38,0.4)" : esHoy ? "1.5px solid var(--accent)" : "1px solid var(--border)";
                return (
                  <div key={c.id} onClick={()=>toggleCuota(c)} style={{ background:bg, border, borderRadius:8, padding:"12px 14px", cursor:"pointer", transition:"all 0.15s", userSelect:"none" }}
                    onMouseEnter={ev=>ev.currentTarget.style.opacity="0.8"} onMouseLeave={ev=>ev.currentTarget.style.opacity="1"}>
                    <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:6 }}>
                      <span style={{ fontFamily:"DM Mono,monospace", fontSize:11, fontWeight:600, color: c.pagado?"#16a34a":vencida?"#dc2626":esHoy?"var(--accent)":"var(--text-secondary)" }}>Cuota {c.numero}</span>
                      <span style={{ fontSize:16 }}>{c.pagado?"✅":parcial?"◐":vencida?"⚠️":esHoy?"📅":"⬜"}</span>
                    </div>
                    <div style={{ fontFamily:"DM Mono,monospace", fontSize:13, fontWeight:600, color:"var(--text-primary)", marginBottom:4 }}>
                      ARS {parseFloat(c.monto).toLocaleString("es-AR",{minimumFractionDigits:2})}
                    </div>
                    <div style={{ fontSize:11, color:"var(--text-muted)" }}>Vence: {c.vencimiento}</div>
                    {c.pagado && c.fecha_pago && <div style={{ fontSize:11, color:"#16a34a", marginTop:2 }}>Pagado: {c.fecha_pago}</div>}
                    {parcial && <div style={{ fontSize:11, color:"#b45309", marginTop:2 }}>Pagó {fmtARS(parseFloat(c.monto_pagado))}, falta {fmtARS(saldoCuota(c))}</div>}
                  </div>
                );
              })}
            </div>
            <div style={{ display:"flex", gap:10, justifyContent:"flex-end" }}>
              <button onClick={deleteAcuerdo} style={btnD}>Eliminar</button>
              <button onClick={archivarAcuerdo} style={{ ...btnG, color: selectedAcuerdo.archivado?"#16a34a":"var(--text-secondary)" }}>
                {selectedAcuerdo.archivado ? "📂 Desarchivar" : "🗄 Archivar"}
              </button>
              <button onClick={startEditAcuerdo} style={btnP}>✏ Editar</button>
            </div>
          </div>
        )}
        {selectedAcuerdo && editingAcuerdo && (
          <div>
            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr 1fr", gap:14, marginBottom:14 }}>
              <Field label="Nº Convenio *"><input value={acuerdoForm.numero_convenio||""} onChange={e=>setAcuerdoForm(f=>({...f,numero_convenio:e.target.value}))} style={inputS} /></Field>
              <Field label="Tipo">
                <select value={acuerdoForm.tipo||"extrajudicial"} onChange={e=>setAcuerdoForm(f=>({...f,tipo:e.target.value}))} style={inputS}>
                  <option value="extrajudicial">Extrajudicial</option>
                  <option value="judicial">Judicial</option>
                </select>
              </Field>
              <Field label="Períodos"><input value={acuerdoForm.periodos||""} onChange={e=>setAcuerdoForm(f=>({...f,periodos:e.target.value}))} style={inputS} placeholder="Ej: 01/2024 a 12/2025" /></Field>
              <Field label="Cuenta">
                <select value={acuerdoForm.obra_social||""} onChange={e=>setAcuerdoForm(f=>({...f,obra_social:e.target.value||null}))} style={inputS}>
                  <option value="">Sin cargar</option>
                  {CUENTAS.map(c=><option key={c} value={c}>{c}</option>)}
                </select>
              </Field>
            </div>
            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:14, marginBottom:14 }}>
              <Field label="Contribuyente *">
                <select value={acuerdoForm.contribuyente_nombre||""} onChange={async e=>{ const v=e.target.value; setAcuerdoForm(f=>({...f,contribuyente_nombre:v,expediente_id:null,expediente_numero:null})); await loadExpParaAcuerdo(v); }} style={inputS}>
                  <option value="">Seleccionar...</option>
                  {acuerdoForm.contribuyente_nombre && !contOptions.includes(acuerdoForm.contribuyente_nombre) && <option value={acuerdoForm.contribuyente_nombre}>{acuerdoForm.contribuyente_nombre}</option>}
                  {contOptions.map(n=><option key={n} value={n}>{n}</option>)}
                </select>
              </Field>
              <Field label="Monto Total">
                <div style={{ display:"flex", alignItems:"center", border:"1px solid var(--border)", borderRadius:7, overflow:"hidden", background:"var(--bg-input)" }}>
                  <span style={{ padding:"0 10px", color:"var(--text-muted)", fontFamily:"DM Mono,monospace", fontSize:13, borderRight:"1px solid var(--border)", background:"var(--bg-elevated)", alignSelf:"stretch", display:"flex", alignItems:"center" }}>$</span>
                  <input type="number" value={acuerdoForm.monto_total??""} onChange={e=>setAcuerdoForm(f=>({...f,monto_total:e.target.value}))} style={{ ...inputS, border:"none", borderRadius:0, flex:1 }} />
                </div>
              </Field>
            </div>
            {acuerdoForm.tipo==="judicial" && (
              <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:14, marginBottom:14 }}>
                <Field label="Expediente vinculado">
                  <select value={acuerdoForm.expediente_id||""} onChange={e=>{ const opt=acuerdoExpOptions.find(x=>String(x.id)===e.target.value); setAcuerdoForm(f=>({...f,expediente_id:e.target.value||null,expediente_numero:opt?.numero||f.expediente_numero||null})); }} style={inputS}>
                    <option value="">{acuerdoExpOptions.length ? "Seleccionar expediente..." : "Sin expedientes del contribuyente"}</option>
                    {acuerdoExpOptions.map(x=><option key={x.id} value={x.id}>{x.numero}</option>)}
                  </select>
                </Field>
                <Field label="Nº de expediente (texto)">
                  <input value={acuerdoForm.expediente_numero||""} onChange={e=>setAcuerdoForm(f=>({...f,expediente_numero:e.target.value}))} style={inputS} placeholder="Ej: 22134/2023" />
                </Field>
              </div>
            )}
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", margin:"6px 0 10px" }}>
              <div style={{ fontFamily:"DM Mono,monospace", fontSize:10, color:"var(--text-muted)", letterSpacing:"0.12em", textTransform:"uppercase" }}>Cuotas ({cuotasEdit.filter(c=>!c._borrar).length})</div>
              <div style={{ display:"flex", gap:8, alignItems:"center" }}>
                {(() => { const suma = cuotasEdit.filter(c=>!c._borrar).reduce((t,c)=>t+(parseFloat(c.monto)||0),0); const tot = parseFloat(acuerdoForm.monto_total)||0; return tot && Math.abs(suma-tot)>0.5 ? <span style={{ fontSize:11, color:"#c2410c" }}>Las cuotas suman {ars(suma)}</span> : null; })()}
                <button onClick={agregarCuotaEdit} style={{ ...btnG, padding:"4px 10px", fontSize:12 }}>＋ Agregar cuota</button>
              </div>
            </div>
            <div style={{ maxHeight:300, overflowY:"auto", display:"flex", flexDirection:"column", gap:6, marginBottom:14 }}>
              {cuotasEdit.map((c,i)=> c._borrar ? null : (
                <div key={c.id||"n"+i} style={{ display:"grid", gridTemplateColumns:"54px 1fr 1fr 118px 32px", gap:8, alignItems:"center", background:"var(--bg-elevated)", borderRadius:7, padding:"6px 10px" }}>
                  <input type="number" min="1" value={c.numero} onChange={e=>setCuotasEdit(p=>p.map((x,j)=>j===i?{...x,numero:parseInt(e.target.value)||1}:x))} style={{ ...inputS, padding:"5px 6px", fontSize:12 }} title="Número de cuota" />
                  <input type="number" value={c.monto??""} onChange={e=>setCuotasEdit(p=>p.map((x,j)=>j===i?{...x,monto:e.target.value}:x))} style={{ ...inputS, padding:"5px 8px", fontSize:12 }} placeholder="Monto" />
                  <input type="date" value={c.vencimiento||""} onChange={e=>setCuotasEdit(p=>p.map((x,j)=>j===i?{...x,vencimiento:e.target.value}:x))} style={{ ...inputS, padding:"5px 8px", fontSize:12 }} />
                  <label style={{ display:"flex", alignItems:"center", gap:6, fontSize:12, color: c.pagado?"#16a34a":"var(--text-secondary)", cursor:"pointer" }}>
                    <input type="checkbox" checked={!!c.pagado} onChange={e=>setCuotasEdit(p=>p.map((x,j)=>j===i?{...x,pagado:e.target.checked,fecha_pago:e.target.checked?(x.fecha_pago||hoyLocal()):null}:x))} /> Pagada
                  </label>
                  <button onClick={()=>{ if (!c.id || confirm(`¿Quitar la cuota ${c.numero}?`)) setCuotasEdit(p=>p.map((x,j)=>j===i?{...x,_borrar:true}:x)); }} title="Quitar cuota" style={{ background:"none", border:"none", color:"#dc2626", cursor:"pointer", fontSize:16 }}>✕</button>
                </div>
              ))}
            </div>
            <Field label="Notas"><textarea value={acuerdoForm.notas||""} onChange={e=>setAcuerdoForm(f=>({...f,notas:e.target.value}))} rows={3} style={{ ...inputS, resize:"vertical", marginBottom:20 }} /></Field>
            <div style={{ display:"flex", gap:10, justifyContent:"flex-end" }}>
              <button onClick={()=>setEditingAcuerdo(false)} style={btnG}>Cancelar</button>
              <button onClick={saveAcuerdo} disabled={guardandoAcuerdo} style={{ ...btnP, opacity:guardandoAcuerdo?0.6:1 }}>{guardandoAcuerdo ? "Guardando..." : "Guardar cambios"}</button>
            </div>
          </div>
        )}
      </Modal>

      <PagoModal abierto={pagoModal} onClose={()=>setPagoModal(null)} onGuardado={recargarTrasPago} api={api}
        ui={{ Modal, Field, btnP, btnG, inputS }} fmtARS={fmtARS} showToast={showToast} empresas={contOptions} />

      {/* MODAL NUEVO ACUERDO */}
      <Modal open={showNewAcuerdo} onClose={()=>{ setShowNewAcuerdo(false); setNewAcuerdoForm({tipo:"extrajudicial",cantidad_cuotas:1}); setCuotasForm([]); }} title="Nuevo Acuerdo" width={780}>
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr 1fr", gap:14, marginBottom:14 }}>
          <Field label="Nº Convenio *"><input value={newAcuerdoForm.numero_convenio||""} onChange={e=>setNewAcuerdoForm(f=>({...f,numero_convenio:e.target.value}))} style={inputS} placeholder="Ej: CONV-2026-001" /></Field>
          <Field label="Tipo">
            <select value={newAcuerdoForm.tipo||"extrajudicial"} onChange={e=>setNewAcuerdoForm(f=>({...f,tipo:e.target.value,expediente_id:null,expediente_numero:null}))} style={inputS}>
              <option value="extrajudicial">Extrajudicial</option>
              <option value="judicial">Judicial</option>
            </select>
          </Field>
          <Field label="Períodos"><input value={newAcuerdoForm.periodos||""} onChange={e=>setNewAcuerdoForm(f=>({...f,periodos:e.target.value}))} style={inputS} placeholder="Ej: 01/2024 a 12/2025" /></Field>
          <Field label="Cuenta">
            <select value={newAcuerdoForm.obra_social||""} onChange={e=>setNewAcuerdoForm(f=>({...f,obra_social:e.target.value}))} style={inputS}>
              <option value="">Sin cargar</option>
              {CUENTAS.map(c=><option key={c} value={c}>{c}</option>)}
            </select>
          </Field>
        </div>
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:14, marginBottom:14 }}>
          <Field label="Contribuyente *">
            <select value={newAcuerdoForm.contribuyente_nombre||""} onChange={async e=>{ const v=e.target.value; setNewAcuerdoForm(f=>({...f,contribuyente_nombre:v,expediente_id:null,expediente_numero:null})); await loadExpParaAcuerdo(v); }} style={inputS}
              onClick={async()=>{ if(contOptions.length===0) await loadContOptions(); }}>
              <option value="">Seleccionar...</option>
              {contOptions.map(n=><option key={n} value={n}>{n}</option>)}
            </select>
          </Field>
          {newAcuerdoForm.tipo==="judicial" && (
            <Field label="Expediente vinculado">
              <select value={newAcuerdoForm.expediente_id||""} onChange={e=>{ const opt=acuerdoExpOptions.find(x=>x.id===e.target.value); setNewAcuerdoForm(f=>({...f,expediente_id:e.target.value,expediente_numero:opt?.numero||null})); }} style={inputS}>
                <option value="">Seleccionar expediente...</option>
                {acuerdoExpOptions.map(e=><option key={e.id} value={e.id}>{e.numero}</option>)}
              </select>
            </Field>
          )}
        </div>
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:14, marginBottom:20 }}>
          <Field label="Monto total del acuerdo">
            <div style={{ display:"flex", alignItems:"center", border:"1px solid var(--border)", borderRadius:7, overflow:"hidden", background:"var(--bg-input)" }}>
              <span style={{ padding:"0 10px", color:"var(--text-muted)", fontFamily:"DM Mono,monospace", fontSize:13, borderRight:"1px solid var(--border)", background:"var(--bg-elevated)", alignSelf:"stretch", display:"flex", alignItems:"center" }}>$</span>
              <input type="number" value={newAcuerdoForm.monto_total||""} onChange={e=>{ setNewAcuerdoForm(f=>({...f,monto_total:e.target.value})); if(cuotasForm.length>0) setCuotasForm(prev=>buildCuotasForm(prev.length, e.target.value)); }} style={{ ...inputS, border:"none", borderRadius:0, flex:1 }} placeholder="0.00" />
            </div>
          </Field>
          <Field label="Cantidad de cuotas">
            <input type="number" min="1" max="120" value={newAcuerdoForm.cantidad_cuotas||1} onChange={e=>{ const n=parseInt(e.target.value)||1; setNewAcuerdoForm(f=>({...f,cantidad_cuotas:n})); setCuotasForm(buildCuotasForm(n, newAcuerdoForm.monto_total)); }} style={{ ...inputS, MozAppearance:"textfield", WebkitAppearance:"none" }} />
          </Field>
        </div>

        {cuotasForm.length > 0 && (
          <div style={{ marginBottom:20 }}>
            <div style={{ fontFamily:"DM Mono,monospace", fontSize:10, color:"var(--text-muted)", letterSpacing:"0.12em", textTransform:"uppercase", marginBottom:10 }}>Detalle de cuotas</div>
            <div style={{ maxHeight:280, overflowY:"auto", display:"flex", flexDirection:"column", gap:8 }}>
              {cuotasForm.map((c,i)=>(
                <div key={i} style={{ display:"grid", gridTemplateColumns:"60px 1fr 1fr", gap:10, alignItems:"end", background:"var(--bg-elevated)", borderRadius:7, padding:"10px 12px" }}>
                  <span style={{ fontFamily:"DM Mono,monospace", fontSize:12, color:"var(--text-muted)", fontWeight:600, paddingBottom:8 }}>C{c.numero}</span>
                  <Field label="Monto">
                    <div style={{ display:"flex", alignItems:"center", border:"1px solid var(--border)", borderRadius:7, overflow:"hidden", background:"var(--bg-input)" }}>
                      <span style={{ padding:"0 8px", color:"var(--text-muted)", fontFamily:"DM Mono,monospace", fontSize:12, borderRight:"1px solid var(--border)", background:"var(--bg-elevated)", alignSelf:"stretch", display:"flex", alignItems:"center" }}>$</span>
                      <input type="number" value={c.monto||""} onChange={e=>setCuotasForm(prev=>prev.map((x,j)=>j===i?{...x,monto:e.target.value}:x))} style={{ ...inputS, border:"none", borderRadius:0, padding:"6px 8px", fontSize:12, flex:1, MozAppearance:"textfield", WebkitAppearance:"none" }} placeholder="0.00" />
                    </div>
                  </Field>
                  <Field label="Vencimiento">
                    <input type="date" value={c.vencimiento||""} onChange={e=>setCuotasForm(prev=>prev.map((x,j)=>j===i?{...x,vencimiento:e.target.value}:x))} style={{ ...inputS, padding:"6px 10px", fontSize:12 }} />
                  </Field>
                </div>
              ))}
            </div>
          </div>
        )}

        <Field label="Notas"><textarea value={newAcuerdoForm.notas||""} onChange={e=>setNewAcuerdoForm(f=>({...f,notas:e.target.value}))} rows={2} style={{ ...inputS, resize:"vertical", marginBottom:20 }} /></Field>
        <div style={{ display:"flex", gap:10, justifyContent:"flex-end" }}>
          <button onClick={()=>{ setShowNewAcuerdo(false); setNewAcuerdoForm({tipo:"extrajudicial",cantidad_cuotas:1}); setCuotasForm([]); }} style={btnG}>Cancelar</button>
          <button onClick={createAcuerdo} style={btnP}>Crear Acuerdo</button>
        </div>
      </Modal>

      {/* MODAL RECLAMO (mail o WhatsApp) */}
      <Modal open={!!reclamo} onClose={()=>setReclamo(null)} title={reclamo ? `Reclamo a ${reclamo.grupo.nombre}` : ""} width={720}>
        {reclamo && !editandoPlantilla && (
          <div>
            <div style={{ display:"flex", gap:0, borderBottom:"1px solid var(--border)", marginBottom:16 }}>
              {[["mail","✉ Mail"],["whatsapp","💬 WhatsApp"]].map(([id,label])=>(
                <button key={id} onClick={()=>setReclamo(r=>({...r,canal:id,abierto:false}))} style={{ background:"none", border:"none", borderBottom: reclamo.canal===id?"2px solid var(--accent)":"2px solid transparent", color: reclamo.canal===id?"var(--accent)":"var(--text-secondary)", padding:"8px 14px", fontSize:13.5, fontWeight: reclamo.canal===id?600:400, cursor:"pointer", marginBottom:-1 }}>{label}</button>
              ))}
            </div>
            <div style={{ fontSize:12, color:"var(--text-muted)", marginBottom:14 }}>{reclamo.grupo.cuotas.length} cuota{reclamo.grupo.cuotas.length!==1?"s":""} vencida{reclamo.grupo.cuotas.length!==1?"s":""} por {fmtARS(reclamo.grupo.total)}. Revisá el texto, podés cambiarlo acá antes de mandarlo.</div>
            {reclamo.canal==="mail" ? (
              <>
                <Field label="Para"><input value={reclamo.to} onChange={e=>setReclamo(r=>({...r,to:e.target.value}))} style={{ ...inputS, marginBottom:12 }} placeholder="email del contribuyente" /></Field>
                <Field label="Asunto"><input value={reclamo.asunto} onChange={e=>setReclamo(r=>({...r,asunto:e.target.value}))} style={{ ...inputS, marginBottom:12 }} /></Field>
                <Field label="Texto"><textarea value={reclamo.cuerpo} onChange={e=>setReclamo(r=>({...r,cuerpo:e.target.value}))} rows={14} style={{ ...inputS, resize:"vertical", fontSize:12.5, lineHeight:1.6, marginBottom:14 }} /></Field>
                {!reclamo.to && <div style={{ fontSize:12, color:"#c2410c", marginBottom:10 }}>Este contribuyente no tiene email cargado. Podés escribirlo arriba, y conviene guardarlo después en su ficha.</div>}
                <div style={{ display:"flex", gap:8, flexWrap:"wrap", justifyContent:"flex-end" }}>
                  <button onClick={()=>setEditandoPlantilla(true)} style={{ ...btnG, marginRight:"auto" }}>Editar plantilla</button>
                  <button onClick={async()=>{ try { await navigator.clipboard.writeText(reclamo.cuerpo); showToast("✓ Texto copiado"); } catch { showToast("No se pudo copiar","error"); } setReclamo(r=>({...r,abierto:true})); }} style={btnG}>Copiar texto</button>
                  <a href={linkMailto(reclamo.to, reclamo.asunto, reclamo.cuerpo)} onClick={()=>setReclamo(r=>({...r,abierto:true}))} style={{ ...btnG, textDecoration:"none" }}>Abrir en mi programa de mail</a>
                  <a href={linkGmail(reclamo.to, reclamo.asunto, reclamo.cuerpo)} target="_blank" rel="noreferrer" onClick={()=>setReclamo(r=>({...r,abierto:true}))} style={{ ...btnP, textDecoration:"none" }}>Abrir en Gmail</a>
                </div>
              </>
            ) : (
              <>
                <Field label="Teléfono"><input value={reclamo.tel} onChange={e=>setReclamo(r=>({...r,tel:e.target.value}))} style={{ ...inputS, marginBottom:6 }} placeholder="Ej: 11 1234 5678" /></Field>
                <div style={{ fontSize:11, color:"var(--text-muted)", marginBottom:12 }}>{reclamo.tel ? `Se abre WhatsApp con el número +${telWhatsapp(reclamo.tel)}` : "Este contribuyente no tiene teléfono cargado."}</div>
                <Field label="Mensaje"><textarea value={reclamo.wa} onChange={e=>setReclamo(r=>({...r,wa:e.target.value}))} rows={11} style={{ ...inputS, resize:"vertical", fontSize:12.5, lineHeight:1.6, marginBottom:14 }} /></Field>
                <div style={{ display:"flex", gap:8, flexWrap:"wrap", justifyContent:"flex-end" }}>
                  <button onClick={()=>setEditandoPlantilla(true)} style={{ ...btnG, marginRight:"auto" }}>Editar plantilla</button>
                  <button onClick={async()=>{ try { await navigator.clipboard.writeText(reclamo.wa); showToast("✓ Mensaje copiado"); } catch { showToast("No se pudo copiar","error"); } setReclamo(r=>({...r,abierto:true})); }} style={btnG}>Copiar mensaje</button>
                  {reclamo.tel
                    ? <a href={linkWhatsapp(reclamo.tel, reclamo.wa)} target="_blank" rel="noreferrer" onClick={()=>setReclamo(r=>({...r,abierto:true}))} style={{ ...btnP, textDecoration:"none" }}>Abrir WhatsApp</a>
                    : <button disabled style={{ ...btnP, opacity:0.5 }}>Abrir WhatsApp</button>}
                </div>
              </>
            )}
            {reclamo.abierto && (
              <div style={{ marginTop:16, padding:"12px 14px", background:"var(--accent-dim)", border:"1px solid var(--accent-border)", borderRadius:8, display:"flex", justifyContent:"space-between", alignItems:"center", gap:12, flexWrap:"wrap" }}>
                <span style={{ fontSize:13 }}>¿Lo mandaste? Registralo así queda la fecha del reclamo.</span>
                <button onClick={registrarReclamo} style={{ ...btnP, padding:"6px 14px" }}>Sí, registrar reclamo</button>
              </div>
            )}
            {!reclamoTablaOk && <div style={{ marginTop:10, fontSize:11, color:"var(--text-muted)" }}>Todavía no está activado el registro de reclamos en la base. Podés reclamar igual, pero la fecha no va a quedar guardada.</div>}
          </div>
        )}
        {reclamo && editandoPlantilla && (
          <div>
            <div style={{ fontSize:12, color:"var(--text-muted)", marginBottom:12, lineHeight:1.6 }}>
              Es la plantilla que se usa en todos los reclamos desde esta computadora. Podés usar estos campos y se completan solos {"{contribuyente}"} {"{cuit}"} {"{convenios}"} {"{detalle}"} {"{total}"} {"{fecha}"}
            </div>
            <Field label="Asunto del mail"><input value={plantilla.asunto} onChange={e=>setPlantilla(p=>({...p,asunto:e.target.value}))} style={{ ...inputS, marginBottom:12 }} /></Field>
            <Field label="Texto del mail"><textarea value={plantilla.cuerpo} onChange={e=>setPlantilla(p=>({...p,cuerpo:e.target.value}))} rows={10} style={{ ...inputS, resize:"vertical", fontSize:12.5, marginBottom:12 }} /></Field>
            <Field label="Mensaje de WhatsApp"><textarea value={plantilla.whatsapp} onChange={e=>setPlantilla(p=>({...p,whatsapp:e.target.value}))} rows={6} style={{ ...inputS, resize:"vertical", fontSize:12.5, marginBottom:16 }} /></Field>
            <div style={{ display:"flex", gap:8, justifyContent:"flex-end" }}>
              <button onClick={()=>{ const p=restaurarPlantilla(); setPlantilla(p); rearmarReclamo(p); showToast("Plantilla original restaurada"); }} style={{ ...btnG, marginRight:"auto" }}>Volver a la original</button>
              <button onClick={()=>{ setPlantilla(leerPlantilla()); setEditandoPlantilla(false); }} style={btnG}>Cancelar</button>
              <button onClick={()=>{ guardarPlantilla(plantilla); rearmarReclamo(plantilla); setEditandoPlantilla(false); showToast("✓ Plantilla guardada"); }} style={btnP}>Guardar plantilla</button>
            </div>
          </div>
        )}
      </Modal>

      {/* MODAL NUEVO CONVENIO (Word) */}
      <Modal open={!!nuevoConv} onClose={()=>setNuevoConv(null)} title={nuevoConv ? `Nuevo convenio con ${nuevoConv.nombre}` : ""} width={800}>
        {nuevoConv && (() => {
          const f = nuevoConv;
          const set = (k,v) => setNuevoConv(x => ({ ...x, [k]: v }));
          const sel = f.rangos.filter(r=>r.sel);
          const detalle = cuotasNuevoConvenio(f);
          const anios = Array.from({length:15}, (_,i)=>new Date().getFullYear()-i);
          return (
            <div>
              <div style={{ fontSize:12, color:"var(--text-muted)", marginBottom:16 }}>Deuda vencida {fmtARS(f.grupo.total)} en {f.grupo.cuotas.length} cuota{f.grupo.cuotas.length!==1?"s":""} de {f.acuerdosViejos.map(a=>a.numero_convenio).join(", ")}.</div>
              <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:14, marginBottom:14 }}>
                <Field label="Tipo de convenio">
                  <select value={f.tipoConvenio} onChange={e=>{ const v=e.target.value; const jud = TIPOS_CONVENIO.find(t=>t.id===v)?.judicial; setNuevoConv(x=>({...x, tipoConvenio:v, cuentaPago: localStorage.getItem(`edl_cuenta_${v}`)||"", tipo: jud ? "judicial" : x.tipo })); }} style={inputS}>
                    {TIPOS_CONVENIO.map(t=><option key={t.id} value={t.id}>{t.label}</option>)}
                  </select>
                </Field>
                <Field label="Firma por el estudio">
                  <select value={f.firmante} onChange={e=>set("firmante",e.target.value)} style={inputS}>
                    {FIRMANTES.map(x=><option key={x.id} value={x.id}>{x.nom}</option>)}
                  </select>
                </Field>
              </div>
              <Field label="Domicilio de la empresa"><input value={f.domicilio} onChange={e=>set("domicilio",e.target.value)} style={{ ...inputS, marginBottom:14 }} placeholder="Ej: E. Costa 884, Acassuso, Provincia de Buenos Aires" /></Field>
              <div style={{ display:"grid", gridTemplateColumns:"90px 1fr 1fr", gap:14, marginBottom:14 }}>
                <Field label="Trato">
                  <select value={f.trato} onChange={e=>set("trato",e.target.value)} style={inputS}><option>Sr.</option><option>Sra.</option></select>
                </Field>
                <Field label="Firma por la empresa"><input value={f.apoderada} onChange={e=>set("apoderada",e.target.value)} style={inputS} placeholder="Nombre y apellido" /></Field>
                <Field label="Carácter"><input value={f.cargo} onChange={e=>set("cargo",e.target.value)} style={inputS} placeholder="presidente, socio gerente, apoderado" /></Field>
              </div>
              {TIPOS_CONVENIO.find(t=>t.id===f.tipoConvenio)?.judicial && (<>
                <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:14, marginBottom:14 }}>
                  <Field label="Juzgado y secretaría"><input value={f.juzgado} onChange={e=>set("juzgado",e.target.value)} style={inputS} placeholder="Ej: J.F.L.Z N° 3 Sec. 8" /></Field>
                  <Field label="Expediente"><input value={f.expedienteNumero} onChange={e=>set("expedienteNumero",e.target.value)} style={inputS} placeholder="Ej: 59716/17" /></Field>
                  <Field label="DNI de quien firma (opcional, no se guarda)"><input value={f.dniRepresentante} onChange={e=>set("dniRepresentante",e.target.value)} style={inputS} placeholder="Ej: 16.826.920" /></Field>
                </div>
                <Field label="Autos"><input value={f.autos ?? autosPorDefecto(TIPOS_CONVENIO.find(t=>t.id===f.tipoConvenio), f.nombre)} onChange={e=>set("autos",e.target.value)} style={{ ...inputS, marginBottom:14 }} /></Field>
                <div style={{ display:"grid", gridTemplateColumns:"90px 1fr 1fr", gap:14, marginBottom:14 }}>
                  <Field label="Patrocinio">
                    <select value={f.patrocinanteTrato} onChange={e=>set("patrocinanteTrato",e.target.value)} style={inputS}><option>Dr.</option><option>Dra.</option></select>
                  </Field>
                  <Field label="Abogado de la empresa (opcional)"><input value={f.patrocinante} onChange={e=>set("patrocinante",e.target.value)} style={inputS} placeholder="Nombre y apellido" /></Field>
                  <Field label="Su matrícula"><input value={f.patrocinanteMatricula} onChange={e=>set("patrocinanteMatricula",e.target.value)} style={inputS} placeholder="Ej: T° 18 F° 318 C.A.L.Z." /></Field>
                </div>
                <Field label="Intereses por pago fuera de término (opcional)"><input value={f.periodosIntereses} onChange={e=>set("periodosIntereses",e.target.value)} style={{ ...inputS, marginBottom:14 }} placeholder="Ej: Octubre 2015" /></Field>
              </>)}

              <div style={{ fontFamily:"DM Mono,monospace", fontSize:10, color:"var(--text-muted)", letterSpacing:"0.12em", textTransform:"uppercase", margin:"6px 0 8px" }}>Períodos del convenio</div>
              <div style={{ background:"var(--bg-elevated)", borderRadius:8, padding:"10px 12px", marginBottom:14 }}>
                {f.rangos.length===0 && <div style={{ fontSize:12, color:"var(--text-muted)", marginBottom:8 }}>Los convenios anteriores no tienen períodos cargados. Agregalos abajo.</div>}
                <div style={{ display:"flex", flexWrap:"wrap", gap:8, marginBottom:10 }}>
                  {f.rangos.map((r,i)=>(
                    <label key={i} style={{ display:"flex", alignItems:"center", gap:6, fontSize:12.5, background:"var(--bg-panel)", border:`1px solid ${r.sel?"var(--accent)":"var(--border)"}`, borderRadius:6, padding:"5px 10px", cursor:"pointer" }} title={r.origen?`De ${r.origen}`:"Agregado a mano"}>
                      <input type="checkbox" checked={r.sel} onChange={e=>setNuevoConv(x=>({...x, rangos:x.rangos.map((y,j)=>j===i?{...y,sel:e.target.checked}:y)}))} />
                      {fmtRango(r)}
                    </label>
                  ))}
                </div>
                <div style={{ display:"flex", gap:6, alignItems:"center", flexWrap:"wrap", fontSize:12 }}>
                  <span style={{ color:"var(--text-muted)" }}>Agregar</span>
                  <select value={f.nuevoRango.mi} onChange={e=>set("nuevoRango",{...f.nuevoRango,mi:+e.target.value})} style={{ ...inputS, width:"auto", padding:"4px 8px", fontSize:12 }}>{MESES.map((m,i)=><option key={m} value={i+1}>{m}</option>)}</select>
                  <select value={f.nuevoRango.ai} onChange={e=>set("nuevoRango",{...f.nuevoRango,ai:+e.target.value})} style={{ ...inputS, width:"auto", padding:"4px 8px", fontSize:12 }}>{anios.map(a=><option key={a} value={a}>{a}</option>)}</select>
                  <span>a</span>
                  <select value={f.nuevoRango.mf} onChange={e=>set("nuevoRango",{...f.nuevoRango,mf:+e.target.value})} style={{ ...inputS, width:"auto", padding:"4px 8px", fontSize:12 }}>{MESES.map((m,i)=><option key={m} value={i+1}>{m}</option>)}</select>
                  <select value={f.nuevoRango.af} onChange={e=>set("nuevoRango",{...f.nuevoRango,af:+e.target.value})} style={{ ...inputS, width:"auto", padding:"4px 8px", fontSize:12 }}>{anios.map(a=><option key={a} value={a}>{a}</option>)}</select>
                  <button onClick={()=>{ const r=f.nuevoRango; if (r.af*12+r.mf < r.ai*12+r.mi) { showToast("El período termina antes de empezar","error"); return; } setNuevoConv(x=>({...x, rangos:[...x.rangos, {...r, sel:true}]})); }} style={{ ...btnG, padding:"4px 10px", fontSize:12 }}>＋</button>
                </div>
                {sel.length>0 && <div style={{ fontSize:11.5, color:"var(--text-secondary)", marginTop:10 }}>En el Word va {TIPOS_CONVENIO.find(t=>t.id===f.tipoConvenio)?.plantilla ? periodosConvenio(sel) : fmtPeriodos(sel)}</div>}
              </div>

              <div style={{ display:"grid", gridTemplateColumns:"1fr 110px 1fr", gap:14, marginBottom:8 }}>
                <Field label="Monto a refinanciar">
                  <div style={{ display:"flex", alignItems:"center", border:"1px solid var(--border)", borderRadius:7, overflow:"hidden", background:"var(--bg-input)" }}>
                    <span style={{ padding:"0 10px", color:"var(--text-muted)", fontFamily:"DM Mono,monospace", fontSize:13, borderRight:"1px solid var(--border)", background:"var(--bg-elevated)", alignSelf:"stretch", display:"flex", alignItems:"center" }}>$</span>
                    <input type="number" value={f.monto} onChange={e=>set("monto",e.target.value)} style={{ ...inputS, border:"none", borderRadius:0, flex:1 }} />
                  </div>
                </Field>
                <Field label="Cuotas"><input type="number" min="1" max="120" value={f.cantidadCuotas} onChange={e=>set("cantidadCuotas",e.target.value)} style={inputS} /></Field>
                <Field label="Vence la primera"><input type="date" value={f.primerVencimiento} onChange={e=>set("primerVencimiento",e.target.value)} style={inputS} /></Field>
              </div>
              <div style={{ fontSize:11.5, color:"var(--text-muted)", marginBottom:14 }}>{TIPOS_CONVENIO.find(t=>t.id===f.tipoConvenio)?.plantilla ? montoConvenio(f.monto) : montoEnLetras(f.monto)}{detalle.length>1?`, en ${detalle.length} cuotas de ${ars(detalle[0].monto)}`:""}</div>
              {TIPOS_CONVENIO.find(t=>t.id===f.tipoConvenio)?.plantilla ? (
                <Field label="Cuenta para el depósito (se recuerda para este tipo de convenio)"><input value={f.cuentaPago} onChange={e=>set("cuentaPago",e.target.value)} style={{ ...inputS, marginBottom:14 }} placeholder="Ej: Banco Nación, Cuenta ..., CBU ..., CUIT: ..." /></Field>
              ) : (<>
                <Field label="Forma de pago (se recuerda para la próxima)"><input value={f.formaPago} onChange={e=>set("formaPago",e.target.value)} style={{ ...inputS, marginBottom:14 }} placeholder="Ej: mediante transferencia a la cuenta que indique LA ACREEDORA" /></Field>
                <Field label="Cláusula o nota adicional (opcional)"><textarea value={f.notas} onChange={e=>set("notas",e.target.value)} rows={2} style={{ ...inputS, resize:"vertical", marginBottom:14 }} /></Field>
              </>)}

              <div style={{ background:"var(--bg-elevated)", borderRadius:8, padding:"10px 12px", marginBottom:18, display:"flex", flexDirection:"column", gap:8 }}>
                <label style={{ display:"flex", alignItems:"center", gap:8, fontSize:13, cursor:"pointer" }}>
                  <input type="checkbox" checked={f.crearEnApp} onChange={e=>set("crearEnApp",e.target.checked)} /> Cargar también el nuevo convenio en la app, con sus cuotas
                </label>
                {f.crearEnApp && (
                  <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10, paddingLeft:24 }}>
                    <input value={f.numero_convenio} onChange={e=>set("numero_convenio",e.target.value)} style={{ ...inputS, padding:"6px 10px", fontSize:12.5 }} placeholder="Nº del nuevo convenio *" />
                    <select value={f.tipo} onChange={e=>set("tipo",e.target.value)} style={{ ...inputS, padding:"6px 10px", fontSize:12.5 }}>
                      <option value="extrajudicial">Extrajudicial</option>
                      <option value="judicial">Judicial{f.expediente_numero?` (exp. ${f.expediente_numero})`:""}</option>
                    </select>
                    <label style={{ display:"flex", alignItems:"center", gap:8, fontSize:12.5, cursor:"pointer", gridColumn:"1 / -1" }}>
                      <input type="checkbox" checked={f.archivarViejos} onChange={e=>set("archivarViejos",e.target.checked)} /> Archivar los convenios anteriores ({f.acuerdosViejos.map(a=>a.numero_convenio).join(", ")})
                    </label>
                  </div>
                )}
              </div>
              <div style={{ display:"flex", gap:10, justifyContent:"flex-end" }}>
                <button onClick={()=>setNuevoConv(null)} style={btnG}>Cancelar</button>
                <button onClick={generarNuevoConvenio} disabled={f.generando} style={{ ...btnP, opacity:f.generando?0.6:1 }}>{f.generando ? "Armando..." : "📄 Generar Word"}</button>
              </div>
            </div>
          );
        })()}
      </Modal>

      <Toast msg={toast.msg} type={toast.type} visible={toast.visible} />
    </div>
  );
}
