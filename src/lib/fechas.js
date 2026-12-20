// Fecha local (no UTC), así después de las 21 hs no se adelanta un día
export function hoyLocal() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
}
export function diasDesde(fecha) {
  const [y,m,d] = fecha.split("-").map(Number);
  const [hy,hm,hd] = hoyLocal().split("-").map(Number);
  return Math.round((Date.UTC(hy,hm-1,hd) - Date.UTC(y,m-1,d)) / 86400000);
}
export function fmtFecha(f) {
  if (!f) return "—";
  const [y,m,d] = String(f).slice(0,10).split("-");
  return `${d}/${m}/${y}`;
}
export function sumarMeses(iso, n) {
  const [y,m,d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m-1+n, 1));
  const ult = new Date(Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth()+1, 0)).getUTCDate();
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth()+1).padStart(2,"0")}-${String(Math.min(d, ult)).padStart(2,"0")}`;
}
// Último día hábil antes de hoy (el lunes es el viernes; sábado y domingo también vuelven al viernes)
export function ultimoHabil() {
  const [y,m,d] = hoyLocal().split("-").map(Number);
  const dt = new Date(Date.UTC(y, m-1, d));
  do { dt.setUTCDate(dt.getUTCDate() - 1); } while (dt.getUTCDay() === 0 || dt.getUTCDay() === 6);
  return dt.toISOString().slice(0,10);
}
