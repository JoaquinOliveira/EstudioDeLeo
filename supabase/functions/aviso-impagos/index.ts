// Aviso diario: manda un mail con las cuotas que vencieron sin pagarse desde el último día hábil
// y el total de cuotas impagas. No escribe nada en la base. Preparado, sin publicar todavía.
import { createClient } from "npm:@supabase/supabase-js@2";

const fmt = (n: number) => "$ " + n.toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const ddmm = (f: string) => f.split("-").reverse().join("/");

function hoyBA(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date());
}
function restarDias(iso: string, n: number): string {
  const d = new Date(iso + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() - n);
  return d.toISOString().slice(0, 10);
}

Deno.serve(async () => {
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const hoy = hoyBA();
  const dow = new Date(hoy + "T12:00:00Z").getUTCDay();
  const desde = restarDias(hoy, dow === 1 ? 3 : 1); // el lunes incluye el fin de semana

  const { data: vencidas, error } = await sb.from("cuotas")
    .select("id,acuerdo_id,numero,monto,vencimiento")
    .eq("pagado", false).lt("vencimiento", hoy).order("vencimiento").limit(5000);
  if (error) return new Response(error.message, { status: 500 });

  const ids = [...new Set((vencidas ?? []).map((c) => c.acuerdo_id))];
  const { data: acs } = ids.length
    ? await sb.from("acuerdos").select("id,numero_convenio,contribuyente_nombre,archivado").in("id", ids)
    : { data: [] };
  const acMap = Object.fromEntries((acs ?? []).filter((a) => !a.archivado).map((a) => [a.id, a]));
  const lista = (vencidas ?? []).filter((c) => acMap[c.acuerdo_id]);
  const nuevas = lista.filter((c) => c.vencimiento >= desde);
  if (!nuevas.length) return new Response("sin cuotas nuevas vencidas", { status: 200 });

  const total = lista.reduce((t, c) => t + Number(c.monto || 0), 0);
  const filas = nuevas.map((c) => {
    const a = acMap[c.acuerdo_id];
    return `<tr><td>${a.contribuyente_nombre}</td><td>${a.numero_convenio}</td><td>${c.numero}</td><td>${ddmm(c.vencimiento)}</td><td style="text-align:right">${fmt(Number(c.monto))}</td></tr>`;
  }).join("");
  const html = `<p>Vencieron sin pagarse ${nuevas.length} cuota${nuevas.length !== 1 ? "s" : ""}.</p>
    <table cellpadding="6" style="border-collapse:collapse;font-family:Arial;font-size:13px">
    <tr><th align="left">Contribuyente</th><th align="left">Convenio</th><th>Cuota</th><th>Venció</th><th align="right">Monto</th></tr>${filas}</table>
    <p>En total hay ${lista.length} cuotas impagas por ${fmt(total)}. Están en la pestaña Impagos para reclamar de la app.</p>`;

  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${Deno.env.get("RESEND_API_KEY")}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: Deno.env.get("AVISO_DESDE"),
      to: [Deno.env.get("AVISO_PARA")],
      subject: `Cuotas vencidas sin pagar, ${ddmm(hoy)}`,
      html,
    }),
  });
  return new Response(await r.text(), { status: r.ok ? 200 : 502 });
});
