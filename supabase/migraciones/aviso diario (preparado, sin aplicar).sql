-- Aviso diario a Agus de cuotas que vencieron sin pagarse.
-- Requiere: la función aviso-impagos publicada en Supabase, con estos secretos
--   RESEND_API_KEY  clave de Resend (o el servicio de mail que se elija)
--   AVISO_PARA      dirección que recibe el aviso
--   AVISO_DESDE     remitente verificado, por ejemplo avisos@dominio-del-estudio
-- y las extensiones pg_cron y pg_net activadas.

-- Días hábiles a las 8 de la mañana de Buenos Aires (11 UTC)
select cron.schedule(
  'aviso-impagos-diario',
  '0 11 * * 1-5',
  $$
  select net.http_post(
    url := 'https://<ref-del-proyecto>.supabase.co/functions/v1/aviso-impagos',
    headers := jsonb_build_object('Content-Type','application/json','Authorization','Bearer <clave-anon-o-de-servicio>'),
    body := '{}'::jsonb
  );
  $$
);
