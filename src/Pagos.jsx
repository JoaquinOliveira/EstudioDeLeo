import { useState, useEffect } from "react";
import { hoyLocal, fmtFecha } from "./lib/fechas.js";
import { CUENTAS, r2, repartir, sumaAsignada, cuentaDistinta, mensajeError } from "./lib/pagos.js";

const fmtCuando = ts => { const d = new Date(ts); return isNaN(d) ? fmtFecha(ts) : d.toLocaleDateString("es-AR", { day:"2-digit", month:"2-digit", year:"numeric" }); };
const ids = arr => arr.map(x => x).join(",");
const etiqueta = { fontFamily:"DM Mono,monospace", fontSize:10, color:"var(--text-muted)", letterSpacing:"0.12em", textTransform:"uppercase" };
const chipCuenta = { background:"rgba(220,38,38,0.12)", color:"#dc2626", borderRadius:4, padding:"1px 6px", fontSize:10.5, whiteSpace:"nowrap" };

// ── Cargar un pago o reimputar uno que ya está cargado ──
// abierto: { empresa, pago?, cuotaId? }
export function PagoModal({ abierto, onClose, onGuardado, api, ui, fmtARS, showToast, empresas = [] }) {
  const { Modal, Field, btnP, btnG, inputS } = ui;
  const reimputar = !!abierto?.pago;
  const [empresa, setEmpresa] = useState("");
  const [form, setForm] = useState({ fecha: hoyLocal(), monto: "", cuenta: "", nota: "" });
  const [filas, setFilas] = useState([]);
  const [asig, setAsig] = useState({});
  const [tocado, setTocado] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [cargando, setCargando] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [aFavor, setAFavor] = useState(0);

  useEffect(() => {
    if (!abierto) return;
    const p = abierto.pago;
    setEmpresa(abierto.empresa || p?.contribuyente_nombre || "");
    setForm(p ? { fecha: p.fecha, monto: String(p.monto), cuenta: p.cuenta || "", nota: p.nota || "" } : { fecha: hoyLocal(), monto: "", cuenta: "", nota: "" });
    setMotivo(""); setTocado(!!p); setAsig({}); setFilas([]);
  }, [abierto]);

  useEffect(() => { if (abierto && empresa) cargarCuotas(empresa); else setFilas([]); }, [empresa, abierto]);

  async function cargarCuotas(nombre) {
    setCargando(true);
    const acs = await api.get(`acuerdos?contribuyente_nombre=eq.${encodeURIComponent(nombre)}&select=id,numero_convenio,tipo,obra_social,archivado`);
    const acMap = Object.fromEntries(acs.map(a => [a.id, a]));
    const cuotas = acs.length ? await api.get(`cuotas?acuerdo_id=in.(${ids(acs.map(a => a.id))})&select=id,acuerdo_id,numero,monto,monto_pagado,vencimiento,pagado&order=vencimiento.asc&limit=2000`) : [];
    let propias = {};
    if (abierto?.pago) {
      const imps = await api.get(`imputaciones?pago_id=eq.${abierto.pago.id}&select=cuota_id,monto`);
      imps.forEach(i => { propias[i.cuota_id] = r2(i.monto); });
    }
    const libres = await api.get(`pagos_estado?contribuyente_nombre=eq.${encodeURIComponent(nombre)}&libre=gt.0.01&select=id,libre`);
    setAFavor(r2(libres.filter(x => x.id !== abierto?.pago?.id).reduce((t, x) => t + (parseFloat(x.libre) || 0), 0)));
    let lista = cuotas.map(c => {
      const propio = propias[c.id] || 0;
      const disponible = r2((parseFloat(c.monto) || 0) - (parseFloat(c.monto_pagado) || 0) + propio);
      return { ...c, acuerdo: acMap[c.acuerdo_id], disponible, propio };
    }).filter(c => c.acuerdo && (c.disponible > 0.005 || c.propio) && (!c.acuerdo.archivado || c.propio));
    // La cuota desde la que se abrió va primero
    if (abierto?.cuotaId) lista = [...lista.filter(c => c.id === abierto.cuotaId), ...lista.filter(c => c.id !== abierto.cuotaId)];
    setFilas(lista);
    setAsig(abierto?.pago ? Object.fromEntries(Object.entries(propias).map(([k, v]) => [k, String(v)])) : {});
    // Si todos los convenios de la empresa son de la misma cuenta, se propone esa
    const cuentasEmp = [...new Set(lista.map(c => c.acuerdo.obra_social).filter(Boolean))];
    if (!abierto?.pago && !abierto?.cuotaId && cuentasEmp.length === 1) setForm(f => ({ ...f, cuenta: f.cuenta || cuentasEmp[0] }));
    if (!abierto?.pago && abierto?.cuotaId) {
      const c = lista.find(x => x.id === abierto.cuotaId);
      if (c) setForm(f => ({ ...f, monto: f.monto || String(c.disponible), cuenta: f.cuenta || c.acuerdo.obra_social || "" }));
    }
    setCargando(false);
  }

  // Al cambiar el monto, se reparte solo mientras no se tocó el reparto a mano
  useEffect(() => {
    if (tocado || !filas.length) return;
    const m = parseFloat(form.monto) || 0;
    const rep = repartir(m, filas.map(f => ({ id: f.id, disponible: f.disponible })));
    setAsig(Object.fromEntries(Object.entries(rep).map(([k, v]) => [k, String(v)])));
  }, [form.monto, filas, tocado]);

  function repartirDeNuevo() {
    const m = parseFloat(form.monto) || 0;
    const rep = repartir(m, filas.map(f => ({ id: f.id, disponible: f.disponible })));
    setAsig(Object.fromEntries(Object.entries(rep).map(([k, v]) => [k, String(v)])));
    setTocado(true);
  }

  const monto = r2(parseFloat(form.monto) || 0);
  const asignado = sumaAsignada(asig);
  const libre = r2(monto - asignado);
  const pasada = filas.find(f => (parseFloat(asig[f.id]) || 0) > f.disponible + 0.005);

  async function guardar() {
    if (!empresa) { showToast("Elegí la empresa", "error"); return; }
    if (!form.fecha || monto <= 0) { showToast("Completá fecha y monto", "error"); return; }
    if (libre < -0.005) { showToast("Estás aplicando más de lo que pagó", "error"); return; }
    if (pasada) { showToast(`La cuota ${pasada.numero} del convenio ${pasada.acuerdo.numero_convenio} quedaría pagada de más`, "error"); return; }
    if (reimputar && !motivo.trim()) { showToast("Escribí el motivo del cambio", "error"); return; }
    const items = Object.entries(asig).map(([cuota_id, v]) => ({ cuota_id, monto: r2(parseFloat(v) || 0) })).filter(x => x.monto > 0);
    setGuardando(true);
    const datos = { contribuyente_nombre: empresa, fecha: form.fecha, monto, cuenta: form.cuenta || "", nota: form.nota || "" };
    const res = reimputar
      ? await api.rpc("reimputar_pago", { p_pago: abierto.pago.id, p_items: items, p_motivo: motivo.trim(), p_datos: { fecha: form.fecha, monto, cuenta: form.cuenta || "", nota: form.nota || "" } })
      : await api.rpc("registrar_pago", { p_pago: datos, p_items: items });
    setGuardando(false);
    if (!res.ok) { showToast("No se guardó. " + mensajeError(res.error), "error"); return; }
    showToast(reimputar ? "✓ Pago reimputado" : `✓ Pago cargado${libre > 0.005 ? `, quedan ${fmtARS(libre)} a favor` : ""}`);
    onGuardado?.();
    onClose();
  }

  return (
    <Modal open={!!abierto} onClose={onClose} title={reimputar ? "Reimputar pago" : "Registrar pago"} width={760}>
      {abierto && (
        <div>
          <div className="edl-pago-grid" style={{ display:"grid", gridTemplateColumns:"2fr 1fr 1fr 1fr", gap:12, marginBottom:12 }}>
            <Field label="Empresa *">
              {reimputar || abierto.empresa ? (
                <div style={{ ...inputS, background:"var(--bg-elevated)" }}>{empresa}</div>
              ) : (
                <>
                  <input list="edl-empresas-pago" value={empresa} onChange={e => setEmpresa(e.target.value)} placeholder="Buscar empresa..." style={inputS} />
                  <datalist id="edl-empresas-pago">{empresas.map(n => <option key={n} value={n} />)}</datalist>
                </>
              )}
            </Field>
            <Field label="Fecha *"><input type="date" value={form.fecha} onChange={e => setForm(f => ({ ...f, fecha: e.target.value }))} style={inputS} /></Field>
            <Field label="Monto *"><input type="number" step="0.01" value={form.monto} onChange={e => setForm(f => ({ ...f, monto: e.target.value }))} style={inputS} placeholder="0,00" /></Field>
            <Field label="Cuenta">
              <select value={form.cuenta} onChange={e => setForm(f => ({ ...f, cuenta: e.target.value }))} style={inputS}>
                <option value="">Sin dato</option>
                {CUENTAS.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </Field>
          </div>
          <Field label="Nota"><input value={form.nota} onChange={e => setForm(f => ({ ...f, nota: e.target.value }))} style={{ ...inputS, marginBottom:14 }} placeholder="Ej: transferencia, echeq, comprobante del mail del 10/12" /></Field>
          {aFavor > 0.005 && !reimputar && (
            <div style={{ background:"var(--accent-dim)", border:"1px solid var(--accent-border)", borderRadius:7, padding:"8px 12px", fontSize:12, color:"var(--text-secondary)", marginBottom:12 }}>
              {empresa} ya tiene {fmtARS(aFavor)} a favor de pagos anteriores. Se aplican desde la pestaña Pagos con Reimputar.
            </div>
          )}
          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:8, gap:8, flexWrap:"wrap" }}>
            <div style={etiqueta}>A qué cuotas se aplica</div>
            <button onClick={repartirDeNuevo} disabled={!filas.length || monto <= 0} style={{ ...btnG, padding:"4px 10px", fontSize:12 }} title="Reparte el monto desde la cuota más vieja">↺ Repartir desde la más vieja</button>
          </div>
          <div style={{ maxHeight:320, overflowY:"auto", border:"1px solid var(--border)", borderRadius:8, marginBottom:12 }}>
            {cargando ? <div style={{ padding:20, textAlign:"center", color:"var(--text-muted)", fontSize:13 }}>Cargando cuotas...</div>
              : !empresa ? <div style={{ padding:20, textAlign:"center", color:"var(--text-muted)", fontSize:13 }}>Elegí la empresa para ver sus cuotas</div>
              : !filas.length ? <div style={{ padding:20, textAlign:"center", color:"var(--text-muted)", fontSize:13 }}>No tiene cuotas por pagar. Lo que cargues queda a favor.</div>
              : filas.map(c => {
                const v = asig[c.id] ?? "";
                const hoy = hoyLocal();
                const distinta = cuentaDistinta(form.cuenta, c.acuerdo.obra_social);
                return (
                  <div key={c.id} className="edl-pago-fila" style={{ display:"grid", gridTemplateColumns:"1fr 118px", gap:10, alignItems:"center", padding:"8px 12px", borderBottom:"1px solid var(--border)", background: (parseFloat(v) || 0) > 0 ? "var(--accent-dim)" : "none" }}>
                    <div style={{ minWidth:0 }}>
                      <div style={{ fontSize:13, color:"var(--text-primary)", display:"flex", gap:8, alignItems:"center", flexWrap:"wrap" }}>
                        <span style={{ fontFamily:"DM Mono,monospace", color:"var(--accent)" }}>{c.acuerdo.numero_convenio}</span>
                        <span>cuota {c.numero}</span>
                        {c.acuerdo.obra_social && <span style={{ fontSize:11, color:"var(--text-muted)" }}>{c.acuerdo.obra_social}</span>}
                        {distinta && <span style={chipCuenta} title="El pago entró a otra cuenta">Cuenta distinta</span>}
                        {c.acuerdo.archivado && <span style={{ fontSize:11, color:"var(--text-muted)" }}>archivado</span>}
                      </div>
                      <div style={{ fontSize:11.5, color: c.vencimiento < hoy ? "#dc2626" : "var(--text-muted)" }}>
                        Vence {fmtFecha(c.vencimiento)} · falta {fmtARS(c.disponible)}{(parseFloat(c.monto_pagado) || 0) - c.propio > 0.005 ? ` de ${fmtARS(parseFloat(c.monto))}` : ""}
                      </div>
                    </div>
                    <input type="number" step="0.01" value={v} placeholder="0" onChange={e => { setTocado(true); setAsig(a => ({ ...a, [c.id]: e.target.value })); }}
                      style={{ ...inputS, padding:"6px 8px", fontSize:12.5, textAlign:"right", borderColor: (parseFloat(v) || 0) > c.disponible + 0.005 ? "#dc2626" : "var(--border)" }} />
                  </div>
                );
              })}
          </div>
          <div style={{ display:"flex", gap:16, flexWrap:"wrap", fontSize:12.5, marginBottom:14, color:"var(--text-secondary)" }}>
            <span>Pagó {fmtARS(monto)}</span>
            <span>Aplicado {fmtARS(asignado)}</span>
            {libre > 0.005 && <span style={{ color:"#b45309", fontWeight:600 }}>Quedan {fmtARS(libre)} a favor</span>}
            {libre < -0.005 && <span style={{ color:"#dc2626", fontWeight:600 }}>Aplicás {fmtARS(-libre)} más de lo que pagó</span>}
          </div>
          {reimputar && (
            <Field label="Motivo del cambio *"><textarea value={motivo} onChange={e => setMotivo(e.target.value)} rows={2} style={{ ...inputS, resize:"vertical", marginBottom:14 }} placeholder="Ej: pagó a FATSA lo de OSPSA, se pasa a la cuota 4" /></Field>
          )}
          <div style={{ display:"flex", gap:10, justifyContent:"flex-end" }}>
            <button onClick={onClose} style={btnG}>Cancelar</button>
            <button onClick={guardar} disabled={guardando} style={{ ...btnP, opacity: guardando ? 0.6 : 1 }}>{guardando ? "Guardando..." : reimputar ? "Guardar cambio" : "Guardar pago"}</button>
          </div>
        </div>
      )}
    </Modal>
  );
}

// ── Pestaña Pagos: lista, saldos a favor, reimputar, borrar e historial ──
export function PagosTab({ api, ui, fmtARS, showToast, onNuevo, onReimputar, onAbrirConvenio, recargar }) {
  const { btnG, btnD, btnP, inputS } = ui;
  const [busca, setBusca] = useState("");
  const [soloFavor, setSoloFavor] = useState(false);
  const [pagos, setPagos] = useState([]);
  const [detalle, setDetalle] = useState({});
  const [favor, setFavor] = useState([]);
  const [cambios, setCambios] = useState([]);
  const [abiertoHist, setAbiertoHist] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [sinTabla, setSinTabla] = useState(false);
  const [limite, setLimite] = useState(50);

  useEffect(() => { const t = setTimeout(cargar, 250); return () => clearTimeout(t); }, [busca, soloFavor, limite, recargar]);

  async function cargar() {
    setCargando(true);
    const q = busca.trim() ? `&contribuyente_nombre=ilike.*${encodeURIComponent(busca.trim())}*` : "";
    const f = soloFavor ? "&libre=gt.0.01" : "";
    const r = await api.raw(`pagos_estado?select=*${q}${f}&order=fecha.desc,created_at.desc&limit=${limite}`);
    if (!r.ok) { setSinTabla(true); setCargando(false); return; }
    setSinTabla(false);
    const lista = await r.json();
    setPagos(lista);
    // a qué cuotas se aplicó cada pago
    const det = {};
    if (lista.length) {
      const imps = await api.get(`imputaciones?pago_id=in.(${ids(lista.map(p => p.id))})&select=pago_id,cuota_id,monto&limit=5000`);
      const cIds = [...new Set(imps.map(i => i.cuota_id))];
      const cuotas = cIds.length ? await api.get(`cuotas?id=in.(${ids(cIds)})&select=id,acuerdo_id,numero,vencimiento&limit=5000`) : [];
      const aIds = [...new Set(cuotas.map(c => c.acuerdo_id))];
      const acs = aIds.length ? await api.get(`acuerdos?id=in.(${ids(aIds)})&select=id,numero_convenio,obra_social,contribuyente_nombre&limit=5000`) : [];
      const cMap = Object.fromEntries(cuotas.map(c => [c.id, c]));
      const aMap = Object.fromEntries(acs.map(a => [a.id, a]));
      imps.forEach(i => { const c = cMap[i.cuota_id]; if (!c) return; (det[i.pago_id] = det[i.pago_id] || []).push({ ...i, cuota: c, acuerdo: aMap[c.acuerdo_id] }); });
      Object.values(det).forEach(l => l.sort((a, b) => String(a.cuota.vencimiento).localeCompare(String(b.cuota.vencimiento))));
    }
    setDetalle(det);
    const fav = await api.get(`pagos_estado?libre=gt.0.01&select=contribuyente_nombre,libre&limit=1000`);
    const porEmp = {};
    fav.forEach(x => { porEmp[x.contribuyente_nombre] = r2((porEmp[x.contribuyente_nombre] || 0) + (parseFloat(x.libre) || 0)); });
    setFavor(Object.entries(porEmp).sort((a, b) => b[1] - a[1]));
    setCambios(await api.get(`pagos_cambios?select=*&order=created_at.desc&limit=15`));
    setCargando(false);
  }

  async function borrar(p) {
    const motivo = prompt(`¿Por qué se borra el pago de ${p.contribuyente_nombre} del ${fmtFecha(p.fecha)} por ${fmtARS(parseFloat(p.monto))}? Las cuotas que pagaba vuelven a quedar impagas.`);
    if (motivo === null) return;
    if (!motivo.trim()) { showToast("Escribí el motivo para borrar", "error"); return; }
    const res = await api.rpc("borrar_pago", { p_pago: p.id, p_motivo: motivo.trim() });
    if (!res.ok) { showToast("No se borró. " + mensajeError(res.error), "error"); return; }
    showToast("✓ Pago borrado, queda en el historial");
    cargar();
  }

  const totalFavor = r2(favor.reduce((t, [, v]) => t + v, 0));
  const origenTxt = { registro: "Cargado en Pagos", cuota: "Marcado en el convenio", anterior: "Marcado antes del registro" };

  if (sinTabla) return (
    <div style={{ background:"var(--bg-panel)", border:"1px solid var(--border)", borderRadius:10, padding:30, textAlign:"center", color:"var(--text-muted)", fontSize:13 }}>
      La base todavía no tiene el registro de pagos.
    </div>
  );

  return (
    <div>
      <div style={{ display:"flex", gap:10, marginBottom:16, alignItems:"center", flexWrap:"wrap" }}>
        <input value={busca} onChange={e => setBusca(e.target.value)} placeholder="Buscar empresa..." style={{ ...inputS, width:260, padding:"7px 12px", fontSize:12.5 }} />
        <button onClick={() => setSoloFavor(s => !s)} style={{ ...btnG, padding:"6px 12px", fontSize:12, color: soloFavor ? "var(--accent)" : "var(--btn-ghost-text)", borderColor: soloFavor ? "var(--accent)" : "var(--btn-ghost-border)" }}>Solo con saldo a favor</button>
        <span style={{ flex:1 }} />
        <button onClick={onNuevo} style={{ ...btnP, padding:"7px 14px", fontSize:12.5 }}>＋ Registrar pago</button>
      </div>

      {favor.length > 0 && (
        <div style={{ background:"var(--bg-panel)", border:"1px solid var(--border)", borderLeft:"3px solid #b45309", borderRadius:10, padding:"12px 16px", marginBottom:16 }}>
          <div style={{ ...etiqueta, marginBottom:8 }}>Saldo a favor · {fmtARS(totalFavor)}</div>
          <div style={{ display:"flex", gap:8, flexWrap:"wrap" }}>
            {favor.slice(0, 12).map(([n, v]) => (
              <button key={n} onClick={() => { setBusca(n); setSoloFavor(true); }} style={{ ...btnG, padding:"4px 10px", fontSize:12 }}>{n} · {fmtARS(v)}</button>
            ))}
            {favor.length > 12 && <span style={{ fontSize:12, color:"var(--text-muted)", alignSelf:"center" }}>y {favor.length - 12} más</span>}
          </div>
        </div>
      )}

      {cargando && !pagos.length ? <div style={{ padding:40, textAlign:"center", color:"var(--text-muted)" }}>Cargando...</div>
        : !pagos.length ? <div style={{ background:"var(--bg-panel)", border:"1px solid var(--border)", borderRadius:10, padding:40, textAlign:"center", color:"var(--text-muted)", fontSize:13 }}>No hay pagos {busca ? "de esa empresa" : "cargados"}</div>
        : pagos.map(p => {
          const lista = detalle[p.id] || [];
          const libre = r2(parseFloat(p.libre) || 0);
          const distintas = lista.filter(i => cuentaDistinta(p.cuenta, i.acuerdo?.obra_social));
          return (
            <div key={p.id} className="edl-pago" style={{ background:"var(--bg-panel)", border:"1px solid var(--border)", borderLeft: `3px solid ${libre > 0.005 ? "#b45309" : "#16a34a"}`, borderRadius:10, marginBottom:10, padding:"12px 16px" }}>
              <div style={{ display:"flex", justifyContent:"space-between", gap:12, flexWrap:"wrap", alignItems:"flex-start" }}>
                <div style={{ minWidth:0 }}>
                  <div style={{ fontSize:14, fontWeight:600, color:"var(--text-primary)" }}>{p.contribuyente_nombre}</div>
                  <div style={{ fontSize:12, color:"var(--text-muted)", display:"flex", gap:10, flexWrap:"wrap", marginTop:2 }}>
                    <span>{fmtFecha(p.fecha)}</span>
                    <span>{p.cuenta || "Cuenta sin dato"}</span>
                    <span>{origenTxt[p.origen] || ""}</span>
                    {p.nota && p.origen === "registro" && <span>{p.nota}</span>}
                  </div>
                </div>
                <div style={{ textAlign:"right" }}>
                  <div style={{ fontFamily:"DM Mono,monospace", fontSize:14, fontWeight:600, color:"var(--text-primary)" }}>{fmtARS(parseFloat(p.monto))}</div>
                  {libre > 0.005 && <div style={{ fontSize:11.5, color:"#b45309", fontWeight:600 }}>{fmtARS(libre)} a favor</div>}
                </div>
              </div>
              <div style={{ display:"flex", gap:6, flexWrap:"wrap", marginTop:8 }}>
                {lista.map(i => (
                  <span key={i.cuota_id} onClick={() => i.acuerdo && onAbrirConvenio(i.acuerdo)} title="Abrir el convenio" style={{ background:"var(--bg-elevated)", border:"1px solid var(--border)", borderRadius:6, padding:"3px 8px", fontSize:11.5, color:"var(--text-secondary)", cursor:"pointer" }}>
                    {i.acuerdo?.numero_convenio} · cuota {i.cuota.numero} · {fmtARS(parseFloat(i.monto))}
                  </span>
                ))}
                {!lista.length && <span style={{ fontSize:11.5, color:"var(--text-muted)" }}>Sin aplicar a ninguna cuota</span>}
                {distintas.length > 0 && <span style={chipCuenta} title="El pago entró a una cuenta distinta de la del convenio">Pagó a {p.cuenta} un convenio de {distintas[0].acuerdo.obra_social}</span>}
              </div>
              <div style={{ display:"flex", gap:8, marginTop:10, flexWrap:"wrap" }}>
                <button onClick={() => onReimputar(p)} style={{ ...btnG, padding:"4px 10px", fontSize:12 }}>⇄ Reimputar</button>
                <button onClick={() => setAbiertoHist(h => h === p.id ? null : p.id)} style={{ ...btnG, padding:"4px 10px", fontSize:12 }}>Historial</button>
                <button onClick={() => borrar(p)} style={{ ...btnD, padding:"4px 10px", fontSize:12 }}>Borrar</button>
              </div>
              {abiertoHist === p.id && <Historial api={api} pagoId={p.id} />}
            </div>
          );
        })}
      {pagos.length >= limite && <div style={{ textAlign:"center", margin:"10px 0 20px" }}><button onClick={() => setLimite(l => l + 50)} style={btnG}>Ver más pagos</button></div>}

      {cambios.length > 0 && (
        <div style={{ marginTop:22 }}>
          <div style={{ ...etiqueta, marginBottom:8 }}>Últimos cambios</div>
          {cambios.map(c => (
            <div key={c.id} style={{ fontSize:12, color:"var(--text-secondary)", padding:"6px 0", borderBottom:"1px solid var(--border)" }}>
              <b style={{ color:"var(--text-primary)" }}>{fmtCuando(c.created_at)} · {c.contribuyente_nombre}</b> · {({ reimputacion:"Reimputado", borrado:"Pago borrado", desmarcada:"Cuota desmarcada" })[c.tipo] || c.tipo}{c.motivo ? `, ${c.motivo}` : ""}
              <div style={{ color:"var(--text-muted)", fontSize:11.5 }}>{c.detalle}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function Historial({ api, pagoId }) {
  const [items, setItems] = useState(null);
  useEffect(() => { api.get(`pagos_cambios?pago_id=eq.${pagoId}&select=*&order=created_at.desc`).then(setItems); }, [pagoId]);
  if (!items) return <div style={{ fontSize:12, color:"var(--text-muted)", marginTop:8 }}>Cargando...</div>;
  if (!items.length) return <div style={{ fontSize:12, color:"var(--text-muted)", marginTop:8 }}>Sin cambios desde que se cargó.</div>;
  return (
    <div style={{ marginTop:8, background:"var(--bg-elevated)", borderRadius:7, padding:"8px 12px" }}>
      {items.map(c => (
        <div key={c.id} style={{ fontSize:12, color:"var(--text-secondary)", marginBottom:6 }}>
          <b>{fmtCuando(c.created_at)}</b>{c.motivo ? `, ${c.motivo}` : ""}
          <div style={{ color:"var(--text-muted)", fontSize:11.5 }}>{c.detalle}</div>
        </div>
      ))}
    </div>
  );
}
