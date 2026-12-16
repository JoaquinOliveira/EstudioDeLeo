// Reclamo de cuotas impagas por mail o WhatsApp, y exportación del listado
import { fmtFecha, hoyLocal } from "./fechas.js";

const KEY = "edl_plantilla_reclamo";

export const PLANTILLA_DEFAULT = {
  asunto: "Cuotas vencidas e impagas, convenio {convenios}",
  cuerpo:
`Señores
{contribuyente}
CUIT {cuit}

De nuestra consideración.

Nos dirigimos a ustedes a fin de informarles que, según nuestros registros, se encuentran vencidas e impagas las siguientes cuotas del convenio de pago suscripto.

{detalle}

Total adeudado {total}

Les solicitamos regularizar la situación dentro de los cinco (5) días hábiles de recibida la presente y remitirnos el comprobante de pago. Si ya abonaron, les pedimos que nos envíen el comprobante para registrarlo.

Les recordamos que la falta de pago puede producir la caducidad del convenio y la continuación de las acciones correspondientes.

Saludos cordiales,
Estudio Jurídico De Leo`,
  whatsapp:
`Hola, les escribimos del Estudio Jurídico De Leo. Según nuestros registros {contribuyente} tiene cuotas vencidas e impagas del convenio {convenios}.

{detalle}

Total adeudado {total}

Les pedimos regularizar el pago y enviarnos el comprobante. Si ya pagaron, mándennos el comprobante así lo registramos. Gracias.`,
};

export function leerPlantilla() {
  try { return { ...PLANTILLA_DEFAULT, ...(JSON.parse(localStorage.getItem(KEY)) || {}) }; }
  catch { return { ...PLANTILLA_DEFAULT }; }
}
export function guardarPlantilla(p) { localStorage.setItem(KEY, JSON.stringify(p)); }
export function restaurarPlantilla() { localStorage.removeItem(KEY); return { ...PLANTILLA_DEFAULT }; }

export const ars = n => "$ " + (parseFloat(n)||0).toLocaleString("es-AR", { minimumFractionDigits:2, maximumFractionDigits:2 });

export function datosReclamo(grupo) {
  const convenios = [...new Set(grupo.cuotas.map(c => c.acuerdo.numero_convenio).filter(Boolean))];
  const detalle = grupo.cuotas.map(c =>
    `Convenio ${c.acuerdo.numero_convenio}, cuota ${c.numero}${c.acuerdo.cantidad_cuotas ? ` de ${c.acuerdo.cantidad_cuotas}` : ""}, vencida el ${fmtFecha(c.vencimiento)}, ${ars(c.monto)}`
  ).join("\n");
  return {
    contribuyente: grupo.nombre,
    cuit: grupo.contacto?.cuit || "",
    convenios: convenios.join(", "),
    detalle,
    total: ars(grupo.total),
    fecha: fmtFecha(hoyLocal()),
  };
}

export function completar(texto, datos) {
  return texto.replace(/\{(\w+)\}/g, (m, k) => (k in datos ? datos[k] : m))
    .replace(/\nCUIT \n/g, "\n");
}

export function linkGmail(to, asunto, cuerpo) {
  return `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(to||"")}&su=${encodeURIComponent(asunto)}&body=${encodeURIComponent(cuerpo)}`;
}
export function linkMailto(to, asunto, cuerpo) {
  return `mailto:${encodeURIComponent(to||"").replace(/%40/g,"@").replace(/%2C/g,",")}?subject=${encodeURIComponent(asunto)}&body=${encodeURIComponent(cuerpo)}`;
}

// Teléfono argentino a formato internacional para wa.me (549 + área + número, sin 0 ni 15)
export function telWhatsapp(tel) {
  let d = String(tel||"").replace(/\D/g, "");
  if (!d) return "";
  if (d.startsWith("00")) d = d.slice(2);
  if (d.startsWith("54")) {
    d = d.slice(2);
    if (d.startsWith("9")) d = d.slice(1);
  }
  if (d.startsWith("0")) d = d.slice(1);
  // 11 15 1234 5678 -> 11 1234 5678 (el 15 va después del código de área de 2 a 4 cifras)
  if (d.length === 12) {
    for (const area of [2,3,4]) {
      if (d.slice(area, area+2) === "15") { d = d.slice(0,area) + d.slice(area+2); break; }
    }
  }
  if (d.length === 8) d = "11" + d; // número porteño sin característica
  return "549" + d;
}
export function linkWhatsapp(tel, texto) {
  return `https://wa.me/${telWhatsapp(tel)}?text=${encodeURIComponent(texto)}`;
}

// ── Exportar ──
function celdaCsv(v) {
  const s = String(v ?? "");
  return /[;"\n]/.test(s) ? `"${s.replace(/"/g,'""')}"` : s;
}
export function impagosCsv(items, diasDesde) {
  const filas = [["Contribuyente","CUIT","Teléfono","Email","Convenio","Tipo","Expediente","Cuota","Vencimiento","Días de atraso","Monto"]];
  for (const c of items) {
    filas.push([
      c.acuerdo.contribuyente_nombre, c.contacto?.cuit, c.contacto?.telefono, c.contacto?.email,
      c.acuerdo.numero_convenio, c.acuerdo.tipo, c.acuerdo.expediente_numero || "Extrajudicial",
      `${c.numero}${c.acuerdo.cantidad_cuotas ? ` de ${c.acuerdo.cantidad_cuotas}` : ""}`,
      fmtFecha(c.vencimiento), diasDesde(c.vencimiento),
      (parseFloat(c.monto)||0).toLocaleString("es-AR", { minimumFractionDigits:2, maximumFractionDigits:2, useGrouping:false }),
    ]);
  }
  // BOM y punto y coma para que Excel en castellano lo abra con acentos y columnas
  return "﻿" + filas.map(f => f.map(celdaCsv).join(";")).join("\r\n");
}

export function impagosHtmlImprimir(grupos, total, diasDesde, titulo) {
  const e = s => String(s ?? "").replace(/&/g,"&amp;").replace(/</g,"&lt;");
  const bloques = grupos.map(g => `
    <h2>${e(g.nombre)} <span>${e(ars(g.total))}</span></h2>
    <p class="c">${[g.contacto?.cuit && "CUIT " + g.contacto.cuit, g.contacto?.telefono && "Tel. " + g.contacto.telefono, g.contacto?.email].filter(Boolean).map(e).join(" · ")}</p>
    <table><thead><tr><th>Convenio</th><th>Expediente</th><th>Cuota</th><th>Venció</th><th>Atraso</th><th>Monto</th></tr></thead><tbody>
    ${g.cuotas.map(c => `<tr><td>${e(c.acuerdo.numero_convenio)}</td><td>${e(c.acuerdo.expediente_numero||"Extrajudicial")}</td><td>${c.numero}${c.acuerdo.cantidad_cuotas?` de ${c.acuerdo.cantidad_cuotas}`:""}</td><td>${fmtFecha(c.vencimiento)}</td><td>${diasDesde(c.vencimiento)} días</td><td class="m">${e(ars(c.monto))}</td></tr>`).join("")}
    </tbody></table>`).join("");
  return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>${e(titulo)}</title><style>
    body{font-family:Georgia,serif;margin:32px;color:#111}h1{font-size:20px;margin:0 0 4px}.sub{color:#555;font-size:12px;margin-bottom:20px}
    h2{font-size:14px;margin:22px 0 2px;display:flex;justify-content:space-between;border-bottom:1px solid #999;padding-bottom:3px}h2 span{color:#b91c1c}
    .c{font-size:11px;color:#555;margin:2px 0 6px}table{width:100%;border-collapse:collapse;font-size:11px}th,td{border-bottom:1px solid #ddd;padding:4px 6px;text-align:left}.m{text-align:right;white-space:nowrap}
    @media print{body{margin:12mm}}</style></head><body>
    <h1>${e(titulo)}</h1><div class="sub">Estudio Jurídico De Leo · ${fmtFecha(hoyLocal())} · ${grupos.length} contribuyentes · total ${e(ars(total))}</div>
    ${bloques}<script>window.onload=()=>setTimeout(()=>window.print(),300)</script></body></html>`;
}
