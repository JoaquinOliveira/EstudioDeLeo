// Registro de pagos: cuentas, saldos y reparto de un pago entre cuotas

export const CUENTAS = ["FATSA", "OSPSA", "Solidaridad"];

// Cuenta que corresponde a cada modelo de convenio (para el convenio nuevo)
export const CUENTA_POR_TIPO = {
  "aportesconvenio": "OSPSA",
  "judicial lomas": "OSPSA",
  "108": "FATSA",
  "108 cuota soli": "Solidaridad",
  "122": "Solidaridad",
};

export const r2 = n => Math.round((Number(n) || 0) * 100) / 100;

// Lo que falta pagar de una cuota
export function saldoCuota(c) {
  return Math.max(0, r2((parseFloat(c.monto) || 0) - (parseFloat(c.monto_pagado) || 0)));
}

// Una cuota con algo pagado pero sin cubrir
export function esParcial(c) {
  return !c.pagado && (parseFloat(c.monto_pagado) || 0) > 0;
}

// Reparte un monto entre filas { id, disponible } en el orden dado. Devuelve { id: monto }
export function repartir(monto, filas) {
  let resto = r2(monto);
  const out = {};
  for (const f of filas) {
    if (resto <= 0) break;
    const d = r2(f.disponible);
    if (d <= 0) continue;
    const m = Math.min(d, resto);
    out[f.id] = r2(m);
    resto = r2(resto - m);
  }
  return out;
}

export function sumaAsignada(asig) {
  return r2(Object.values(asig).reduce((t, v) => t + (parseFloat(v) || 0), 0));
}

// El pago entró a una cuenta distinta de la del convenio
export function cuentaDistinta(cuentaPago, obraSocial) {
  return !!(cuentaPago && obraSocial && cuentaPago !== obraSocial);
}

// Mensaje legible de un error de la base (las funciones devuelven el texto en español)
export function mensajeError(err) {
  const m = err?.message || err?.hint || err?.details || "";
  if (/function .* does not exist|Could not find the function|schema cache/i.test(m)) return "La base todavía no tiene el registro de pagos";
  return m || "La base no permitió el cambio";
}
