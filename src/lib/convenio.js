// Nuevo convenio en Word: períodos, montos en letras y armado del .docx

export const MESES = ["Enero","Febrero","Marzo","Abril","Mayo","Junio","Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"];

// Tipos de convenio (los mismos de la app vieja de escritos).
// archivo = plantilla Word en /public/plantillas; si no está, se usa el modelo base.
export const TIPOS_CONVENIO = [
  { id:"aportesconvenio", plantilla:true, label:"OSPSA, aportes y contribuciones", acreedora:"OBRA SOCIAL DEL PERSONAL DE LA SANIDAD ARGENTINA (OSPSA)", concepto:"aportes y contribuciones" },
  { id:"108", plantilla:true, label:"FATSA, aportes convencionales y contribuciones extraordinarias 108/75", acreedora:"FEDERACIÓN DE ASOCIACIONES DE TRABAJADORES DE LA SANIDAD ARGENTINA (FATSA)", concepto:"aportes convencionales y contribuciones extraordinarias (CCT 108/75)" },
  { id:"108 cuota soli", plantilla:true, label:"FATSA, cuota solidaridad 108/75", acreedora:"FEDERACIÓN DE ASOCIACIONES DE TRABAJADORES DE LA SANIDAD ARGENTINA (FATSA)", concepto:"cuota de solidaridad (CCT 108/75)" },
  { id:"judicial lomas", plantilla:true, judicial:true, label:"OSPSA judicial, Lomas de Zamora", acreedora:"OBRA SOCIAL DEL PERSONAL DE LA SANIDAD ARGENTINA (OSPSA)", concepto:"aportes y contribuciones", autosActora:"O.S. PERS. DE LA SANIDAD ARGENTINA", autosObjeto:"EJECUCION LEY 23.660" },
  { id:"122", label:"FATSA, cuota solidaridad 122/75", acreedora:"FEDERACIÓN DE ASOCIACIONES DE TRABAJADORES DE LA SANIDAD ARGENTINA (FATSA)", concepto:"cuota de solidaridad (CCT 122/75)" },
  { id:"122ce", label:"FATSA, cuota solidaridad y contribuciones extraordinarias 122/75", acreedora:"FEDERACIÓN DE ASOCIACIONES DE TRABAJADORES DE LA SANIDAD ARGENTINA (FATSA)", concepto:"cuota de solidaridad y contribuciones extraordinarias (CCT 122/75)" },
];

export const FIRMANTES = [
  { id:"ana", label:"Ana", may:"ANA MARIA DE LEO", nom:"Ana María De Leo", texto:"ANA MARIA DE LEO, abogada, (Tº 23 Fº 934 C.S.J.N.)", matricula:"T° 23 Fº 924 C.S.J.N.", apellido:"De Leo", corto:"Dra. Ana María De Leo" },
  { id:"agus", label:"Agus", may:"MARIA AGUSTINA LABOURDETTE", nom:"María Agustina Labourdette", texto:"MARIA AGUSTINA LABOURDETTE, abogada, (Tº 119 Fº 05 C.P.A.C.F.)", matricula:"T° 119 F° 05 C.P.A.C.F.", apellido:"Labourdette", corto:"Dra. María Agustina Labourdette" },
];

// ── Números en letras (castellano, mayúsculas) ──
const UNI = ["","UN","DOS","TRES","CUATRO","CINCO","SEIS","SIETE","OCHO","NUEVE","DIEZ","ONCE","DOCE","TRECE","CATORCE","QUINCE","DIECISÉIS","DIECISIETE","DIECIOCHO","DIECINUEVE","VEINTE","VEINTIÚN","VEINTIDÓS","VEINTITRÉS","VEINTICUATRO","VEINTICINCO","VEINTISÉIS","VEINTISIETE","VEINTIOCHO","VEINTINUEVE"];
const DEC = ["","","","TREINTA","CUARENTA","CINCUENTA","SESENTA","SETENTA","OCHENTA","NOVENTA"];
const CEN = ["","CIENTO","DOSCIENTOS","TRESCIENTOS","CUATROCIENTOS","QUINIENTOS","SEISCIENTOS","SETECIENTOS","OCHOCIENTOS","NOVECIENTOS"];

function menorMil(n) {
  if (n === 0) return "";
  if (n === 100) return "CIEN";
  const c = Math.floor(n/100), r = n % 100;
  let s = CEN[c];
  if (r) {
    const t = r < 30 ? UNI[r] : DEC[Math.floor(r/10)] + (r%10 ? " Y " + UNI[r%10] : "");
    s = (s ? s + " " : "") + t;
  }
  return s;
}

export function numeroALetras(num) {
  let n = Math.floor(Math.abs(num));
  if (n === 0) return "CERO";
  const partes = [];
  const millones = Math.floor(n / 1e6); n %= 1e6;
  const miles = Math.floor(n / 1000); const resto = n % 1000;
  if (millones) partes.push(millones === 1 ? "UN MILLÓN" : numeroALetras(millones) + " MILLONES");
  if (miles) partes.push(miles === 1 ? "MIL" : menorMil(miles) + " MIL");
  if (resto) partes.push(menorMil(resto));
  return partes.join(" ").replace(/\s+/g, " ").trim();
}

export function cantidadEnLetras(n) {
  const x = parseInt(n, 10);
  if (!x) return "";
  return x === 1 ? "UNA" : numeroALetras(x).replace(/ UN$/, " UNA").replace(/^UN$/, "UNA").replace(/VEINTIÚN$/, "VEINTIUNA");
}

export function montoEnLetras(monto) {
  const m = parseFloat(monto);
  if (isNaN(m)) return "";
  const centavos = Math.round((m - Math.floor(m)) * 100);
  const fmt = m.toLocaleString("es-AR", { minimumFractionDigits:2, maximumFractionDigits:2 });
  return `PESOS ${numeroALetras(m)}${centavos ? ` CON ${String(centavos).padStart(2,"0")}/100` : ""} ($ ${fmt})`;
}

export function cuotasEnLetras(n) {
  const x = parseInt(n, 10);
  if (!x) return "";
  return `${x} (${cantidadEnLetras(x)}) ${x === 1 ? "cuota" : "cuotas"}`;
}

export function fechaLarga(iso) {
  if (!iso) return "";
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} de ${MESES[m-1].toLowerCase()} de ${y}`;
}

export function fechaConvenio(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return `al día ${d} del mes de ${MESES[m-1]} de ${y}`;
}

// ── Períodos ──
// Lee textos como "5/24 a 5/25", "01/2024 a 12/2025" o "enero 2024 a marzo 2024".
// Devuelve rangos {mi, ai, mf, af} (mes 1-12, año 4 cifras); lo que no entiende queda como texto.
function anio(a) { const n = parseInt(a, 10); return n < 100 ? 2000 + n : n; }
function mesNombre(s) {
  const i = MESES.findIndex(m => m.toLowerCase().startsWith(s.toLowerCase().slice(0,3)));
  return i >= 0 ? i + 1 : null;
}

export function parsePeriodos(texto) {
  if (!texto) return [];
  const out = [];
  for (const parte of String(texto).split(/[;,\n]|\by\b/i).map(s => s.trim()).filter(Boolean)) {
    let m = parte.match(/^(\d{1,2})\s*[\/\-.]\s*(\d{2,4})\s*(?:a|al|hasta|-)\s*(\d{1,2})\s*[\/\-.]\s*(\d{2,4})$/i);
    if (m) { out.push({ mi:+m[1], ai:anio(m[2]), mf:+m[3], af:anio(m[4]) }); continue; }
    m = parte.match(/^([a-záéíóú]+)\.?\s*(?:de\s*)?(\d{2,4})\s*(?:a|al|hasta|-)\s*([a-záéíóú]+)\.?\s*(?:de\s*)?(\d{2,4})$/i);
    if (m && mesNombre(m[1]) && mesNombre(m[3])) { out.push({ mi:mesNombre(m[1]), ai:anio(m[2]), mf:mesNombre(m[3]), af:anio(m[4]) }); continue; }
    m = parte.match(/^(\d{1,2})\s*[\/\-.]\s*(\d{2,4})$/);
    if (m) { out.push({ mi:+m[1], ai:anio(m[2]), mf:+m[1], af:anio(m[2]) }); continue; }
    out.push({ texto: parte });
  }
  return out.filter(r => r.texto || (r.mi >= 1 && r.mi <= 12 && r.mf >= 1 && r.mf <= 12));
}

export function fmtRango(r) {
  if (r.texto) return r.texto;
  const a = `${MESES[r.mi-1]} ${r.ai}`, b = `${MESES[r.mf-1]} ${r.af}`;
  return a === b ? a : `${a} a ${b}`;
}

export function fmtPeriodos(rangos) {
  return rangos.map(fmtRango).join(", ");
}


// ── Formatos de los convenios del estudio ──
// "PESOS DOSCIENTOS OCHENTA MIL ($280.000.-)"
export function montoConvenio(monto) {
  const m = parseFloat(monto);
  if (isNaN(m)) return "";
  const centavos = Math.round((m - Math.floor(m)) * 100);
  const fmt = m.toLocaleString("es-AR", centavos ? { minimumFractionDigits:2, maximumFractionDigits:2 } : { maximumFractionDigits:0 });
  return `PESOS ${numeroALetras(m)}${centavos ? ` CON ${String(centavos).padStart(2,"0")}/100` : ""} ($${fmt}.-)`;
}

// "CUATRO (04)"
export function cuotasConvenio(n) {
  const x = parseInt(n, 10);
  if (!x) return "";
  return `${cantidadEnLetras(x)} (${String(x).padStart(2,"0")})`;
}

// "10 de Abril de 2027"
export function fechaVenceConvenio(iso) {
  if (!iso) return "";
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} de ${MESES[m-1]} de ${y}`;
}

// Junta los meses elegidos por año: "Enero a Julio, Septiembre y Noviembre 2015 y Marzo 2016"
function unirLista(partes, sep = ", ") {
  if (partes.length <= 1) return partes.join("");
  return partes.slice(0,-1).join(sep) + " y " + partes[partes.length-1];
}
export function periodosConvenio(rangos) {
  const meses = new Set(), textos = [];
  for (const r of rangos || []) {
    if (r.texto) { textos.push(r.texto); continue; }
    for (let k = r.ai*12 + r.mi - 1; k <= r.af*12 + r.mf - 1; k++) meses.add(k);
  }
  const orden = [...meses].sort((a,b) => a-b);
  const tramos = [];
  for (const k of orden) {
    const ult = tramos[tramos.length-1];
    if (ult && k === ult.hasta + 1 && Math.floor(k/12) === Math.floor(ult.desde/12)) ult.hasta = k;
    else tramos.push({ desde:k, hasta:k });
  }
  const porAnio = [];
  for (const t of tramos) {
    const anio = Math.floor(t.desde/12), a = MESES[t.desde%12], b = MESES[t.hasta%12];
    const txt = t.desde === t.hasta ? a : `${a} a ${b}`;
    const ult = porAnio[porAnio.length-1];
    if (ult && ult.anio === anio) ult.partes.push(txt); else porAnio.push({ anio, partes:[txt] });
  }
  const grupos = porAnio.map(g => `${unirLista(g.partes)} ${g.anio}`).concat(textos);
  // Si un año ya tiene su propio "y", los años se separan con ", y" para que se lea claro
  if (grupos.length > 1 && porAnio.some(g => g.partes.length > 1)) return grupos.slice(0,-1).join(", ") + ", y " + grupos[grupos.length-1];
  return unirLista(grupos);
}

export function cantidadMesesPeriodos(rangos) {
  let n = 0;
  for (const r of rangos || []) n += r.texto ? 2 : Math.max(1, r.af*12 + r.mf - (r.ai*12 + r.mi) + 1);
  return n;
}

function nombrePropio(s) {
  return String(s || "").toLowerCase().replace(/(^|[\s.\-'])([a-záéíóúñü])/g, (m, a, b) => a + b.toUpperCase());
}

// "O.S. PERS. DE LA SANIDAD ARGENTINA c/ EMPRESA s/ EJECUCION LEY 23.660"
export function autosPorDefecto(tipo, nombre) {
  if (!tipo?.autosActora) return "";
  return `${tipo.autosActora} c/ ${(nombre || "").toUpperCase()} s/ ${tipo.autosObjeto}`;
}

// Datos con los mismos nombres de campo que usaban las plantillas de la app vieja
export function datosPlantilla(f) {
  const tipo = TIPOS_CONVENIO.find(t => t.id === f.tipoConvenio) || TIPOS_CONVENIO[0];
  const firmante = FIRMANTES.find(x => x.id === f.firmante) || FIRMANTES[0];
  const otra = FIRMANTES.find(x => x.id !== firmante.id);
  return {
    fecha: fechaConvenio(f.fecha),
    quienAcuerda: firmante.texto,
    quienInicia: firmante.texto,
    personaContraria: otra?.corto || "",
    cuit: f.cuitFirmante || "",
    apoderada: f.apoderada || "",
    localidad: f.localidad || "",
    nombreDemandado: (f.nombre || "").toUpperCase(),
    domicilioDemandado: f.domicilio || "",
    cuitDemandado: f.cuitContribuyente || "",
    monto: montoEnLetras(f.monto),
    periodos: fmtPeriodos(f.rangos || []),
    cuotas: cuotasEnLetras(f.cantidadCuotas),
    tieneMuchasCuotas: parseInt(f.cantidadCuotas, 10) > 1,
    vence: fechaLarga(f.primerVencimiento),
    acreedora: tipo.acreedora,
    concepto: tipo.concepto,
    formaPago: f.formaPago || "",
    notas: f.notas || "",
    detalleCuotas: f.detalleCuotas || [],
    // Campos de los modelos del estudio (OSPSA, FATSA 108, Cuota Solidaridad 108)
    apoderadaMay: firmante.may,
    apoderadaNom: firmante.nom,
    elTrato: f.trato === "Sra." ? "la Sra." : "el Sr.",
    ElTrato: f.trato === "Sra." ? "La Sra." : "El Sr.",
    representanteMay: (f.apoderada || "").toUpperCase(),
    representanteNom: nombrePropio(f.apoderada),
    cargo: f.cargo || "",
    montoLetras: montoConvenio(f.monto),
    periodosTexto: periodosConvenio(f.rangos),
    alPeriodo: cantidadMesesPeriodos(f.rangos) > 1 ? "a los períodos" : "al período",
    losPeriodos: cantidadMesesPeriodos(f.rangos) > 1 ? "los períodos" : "el período",
    unPago: !(parseInt(f.cantidadCuotas, 10) > 1),
    enCuotas: parseInt(f.cantidadCuotas, 10) > 1,
    cuotasLetras: cuotasConvenio(f.cantidadCuotas),
    montoCuotaLetras: montoConvenio(f.detalleCuotas?.[0]?.monto),
    venceLargo: fechaVenceConvenio(f.primerVencimiento),
    diaVence: f.primerVencimiento ? String(parseInt(f.primerVencimiento.split("-")[2], 10)) : "",
    mesFirma: f.fecha ? MESES[parseInt(f.fecha.split("-")[1], 10) - 1] : "",
    anioFirma: f.fecha ? f.fecha.split("-")[0] : "",
    cuentaPago: f.cuentaPago || "[cuenta para el depósito]",
    // Convenio judicial (Lomas de Zamora)
    juzgado: f.juzgado || "",
    expedienteNumero: f.expedienteNumero || "",
    autos: f.autos || autosPorDefecto(tipo, f.nombre),
    firmanteMatricula: firmante.matricula || "",
    firmanteApellido: firmante.apellido || "",
    dniRepresentante: (f.dniRepresentante || "").trim(),
    hayPatrocinio: !!(f.patrocinante || "").trim(),
    delPatrocinante: f.patrocinanteTrato === "Dra." ? "de la Dra." : "del Dr.",
    patrocinanteTexto: [(f.patrocinante || "").trim().toUpperCase(), (f.patrocinanteMatricula || "").trim() ? `(${f.patrocinanteMatricula.trim().replace(/^\(|\)$/g, "")})` : ""].filter(Boolean).join(" "),
    hayIntereses: !!(f.periodosIntereses || "").trim(),
    periodosIntereses: (f.periodosIntereses || "").trim(),
    losPeriodosInt: /,| a | y /i.test(f.periodosIntereses || "") ? "los períodos" : "el período",
  };
}

export function descargarBlob(blob, nombre) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = nombre;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
