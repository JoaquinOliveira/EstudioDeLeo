// Armado del .docx (se carga solo al generar un convenio, para no agrandar la app)
import PizZip from "pizzip";
import Docxtemplater from "docxtemplater";
import { datosPlantilla } from "./convenio.js";

// ── Word ──
function esc(s) {
  return String(s ?? "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
}
function run(texto, { bold=false, size=24 } = {}) {
  return `<w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/>${bold?"<w:b/>":""}<w:sz w:val="${size}"/></w:rPr><w:t xml:space="preserve">${esc(texto)}</w:t></w:r>`;
}
function par(partes, { align="both", after=200 } = {}) {
  const runs = (Array.isArray(partes) ? partes : [[partes]]).map(p => Array.isArray(p) ? run(p[0], p[1]) : run(p)).join("");
  return `<w:p><w:pPr><w:jc w:val="${align}"/><w:spacing w:after="${after}" w:line="360" w:lineRule="auto"/></w:pPr>${runs}</w:p>`;
}
function celda(texto, w, bold=false) {
  return `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/></w:tcPr><w:p><w:pPr><w:jc w:val="center"/></w:pPr>${run(texto,{bold, size:22})}</w:p></w:tc>`;
}
function tablaCuotas(cuotas) {
  const borde = `<w:tblBorders>${["top","left","bottom","right","insideH","insideV"].map(b=>`<w:${b} w:val="single" w:sz="4" w:space="0" w:color="808080"/>`).join("")}</w:tblBorders>`;
  const filas = [
    `<w:tr>${celda("Cuota",1500,true)}${celda("Vencimiento",3500,true)}${celda("Importe",3500,true)}</w:tr>`,
    ...cuotas.map(c => `<w:tr>${celda(String(c.numero),1500)}${celda(c.vencimiento ? c.vencimiento.split("-").reverse().join("/") : "",3500)}${celda("$ " + (parseFloat(c.monto)||0).toLocaleString("es-AR",{minimumFractionDigits:2, maximumFractionDigits:2}),3500)}</w:tr>`),
  ];
  return `<w:tbl><w:tblPr><w:jc w:val="center"/>${borde}</w:tblPr><w:tblGrid><w:gridCol w:w="1500"/><w:gridCol w:w="3500"/><w:gridCol w:w="3500"/></w:tblGrid>${filas.join("")}</w:tbl>${par("", {after:120})}`;
}

// Modelo base del estudio, para usar mientras no haya una plantilla Word propia cargada.
export function documentoBase(d) {
  const cuerpo = [
    par([["CONVENIO DE PAGO", { bold:true, size:28 }]], { align:"center", after:360 }),
    par(`En la Ciudad Autónoma de Buenos Aires, ${d.fecha}, entre la ${d.acreedora}, representada en este acto por ${d.quienAcuerda}, en adelante LA ACREEDORA, por una parte, y ${d.nombreDemandado}${d.cuitDemandado ? `, CUIT ${d.cuitDemandado}` : ""}, con domicilio en ${d.domicilioDemandado || "[domicilio]"}, representada en este acto por ${d.representanteNom ? `${d.elTrato} ${d.representanteNom}${d.cargo ? `, en carácter de ${d.cargo}` : ""}` : "[representante]"}, en adelante LA DEUDORA, por la otra, se celebra el presente convenio de pago, sujeto a las siguientes cláusulas.`),
    par([["PRIMERA. ", {bold:true}], `LA DEUDORA reconoce adeudar a LA ACREEDORA la suma de ${d.monto} en concepto de ${d.concepto}, correspondiente a los períodos ${d.periodos || "[períodos]"}.`]),
    par([["SEGUNDA. ", {bold:true}], `LA DEUDORA cancelará la suma reconocida en ${d.cuotas} mensuales y consecutivas, venciendo la primera el día ${d.vence}, según el siguiente detalle.`]),
    d.detalleCuotas?.length ? tablaCuotas(d.detalleCuotas) : "",
    par([["TERCERA. ", {bold:true}], `Los pagos se realizarán ${d.formaPago || "[forma de pago]"}, y LA DEUDORA remitirá el comprobante de cada pago a esta parte dentro de las 48 horas de efectuado.`]),
    par([["CUARTA. ", {bold:true}], "La falta de pago en término de cualquiera de las cuotas producirá la mora de pleno derecho y la caducidad de los plazos otorgados, sin necesidad de interpelación judicial o extrajudicial alguna, quedando LA ACREEDORA facultada para reclamar la totalidad del saldo adeudado, con más sus intereses y costas."]),
    par([["QUINTA. ", {bold:true}], "El presente convenio comprende exclusivamente los períodos indicados en la cláusula primera, y no implica renuncia de LA ACREEDORA a reclamar cualquier otra suma que pudiera corresponder por otros períodos o conceptos."]),
    d.notas ? par([["SEXTA. ", {bold:true}], d.notas]) : "",
    par("En prueba de conformidad, se firman dos ejemplares de un mismo tenor y a un solo efecto, en el lugar y fecha indicados.", { after:900 }),
    par([[`______________________________                    ______________________________`]], { align:"center", after:60 }),
    par([[`Por LA ACREEDORA                                              Por LA DEUDORA`]], { align:"center" }),
  ].join("");
  return cuerpo;
}

function armarDocxBase(d) {
  const zip = new PizZip();
  zip.file("[Content_Types].xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`);
  zip.file("_rels/.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`);
  zip.file("word/document.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${documentoBase(d)}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1701" w:right="1418" w:bottom="1418" w:left="1701" w:header="709" w:footer="709" w:gutter="0"/></w:sectPr></w:body></w:document>`);
  return zip.generate({ type:"blob", mimeType:"application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
}

// Usa la plantilla Word del estudio si está en /plantillas; si no, el modelo base.
export async function generarConvenioWord(f, fetchImpl = fetch) {
  const datos = datosPlantilla(f);
  try {
    const r = await fetchImpl(`/plantillas/${encodeURIComponent(f.tipoConvenio)}.docx`);
    const tipo = r.headers?.get?.("content-type") || "";
    if (r.ok && !tipo.includes("text/html")) {
      const buf = await r.arrayBuffer();
      const doc = new Docxtemplater(new PizZip(buf), { paragraphLoop:true, linebreaks:true, nullGetter:() => "" });
      doc.render(datos);
      return { blob: doc.getZip().generate({ type:"blob", mimeType:"application/vnd.openxmlformats-officedocument.wordprocessingml.document" }), plantilla:true };
    }
  } catch (e) { /* sin plantilla o plantilla rota: sigue con el modelo base */ }
  return { blob: armarDocxBase(datos), plantilla:false };
}

