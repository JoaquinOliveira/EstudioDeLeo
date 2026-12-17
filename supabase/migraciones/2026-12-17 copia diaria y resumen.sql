-- Copia de seguridad diaria dentro de la base y resumen de cada mañana.
-- Todo vive en el esquema "interno", que la página no puede leer ni llamar
-- (la API de Supabase solo expone "public").

create schema if not exists interno;
revoke all on schema interno from public, anon, authenticated;

-- Copias: una fila por día con todas las tablas del estudio en JSON.
create table if not exists interno.copias (
  id bigserial primary key,
  creada timestamptz not null default now(),
  filas jsonb not null,   -- cantidad de filas por tabla, para ver de un vistazo
  datos jsonb not null    -- el contenido completo de cada tabla
);
revoke all on interno.copias from public, anon, authenticated;

create or replace function interno.hacer_copia()
returns bigint
language plpgsql
security definer
set search_path = public, interno
as $$
declare
  t text;
  d jsonb := '{}'::jsonb;
  f jsonb := '{}'::jsonb;
  contenido jsonb;
  nuevo bigint;
begin
  foreach t in array array['expedientes','contribuyentes','acuerdos','cuotas','recordatorios','seguimientos','reclamos'] loop
    execute format('select coalesce(jsonb_agg(to_jsonb(x)), ''[]''::jsonb) from public.%I x', t) into contenido;
    d := d || jsonb_build_object(t, contenido);
    f := f || jsonb_build_object(t, jsonb_array_length(contenido));
  end loop;
  insert into interno.copias(filas, datos) values (f, d) returning id into nuevo;
  -- Guarda las últimas 30 copias (un mes) y borra las más viejas.
  delete from interno.copias where id not in (select id from interno.copias order by creada desc limit 30);
  return nuevo;
end;
$$;
revoke all on function interno.hacer_copia() from public, anon, authenticated;

-- Resumen de la mañana: cuotas que vencieron desde el último día hábil sin pagarse,
-- cuotas que vencen hoy, recordatorios de hoy y totales. Solo lee.
create or replace function interno.resumen_diario()
returns jsonb
language sql
stable
security definer
set search_path = public, interno
as $$
with p as (select (now() at time zone 'America/Argentina/Buenos_Aires')::date as hoy),
r as (
  select hoy,
         hoy - case extract(isodow from hoy) when 1 then 3 when 7 then 2 else 1 end as desde
  from p
),
imp as (
  select c.numero, c.monto, c.vencimiento, a.numero_convenio, a.contribuyente_nombre
  from cuotas c join acuerdos a on a.id = c.acuerdo_id
  where not coalesce(c.pagado, false) and not coalesce(a.archivado, false)
)
select jsonb_build_object(
  'hoy', (select hoy from r),
  'vencieron', (select coalesce(jsonb_agg(jsonb_build_object('empresa', contribuyente_nombre, 'convenio', numero_convenio, 'cuota', numero, 'monto', monto, 'vencio', vencimiento) order by vencimiento, contribuyente_nombre), '[]'::jsonb)
                from imp, r where vencimiento >= r.desde and vencimiento < r.hoy),
  'vencen_hoy', (select coalesce(jsonb_agg(jsonb_build_object('empresa', contribuyente_nombre, 'convenio', numero_convenio, 'cuota', numero, 'monto', monto) order by contribuyente_nombre), '[]'::jsonb)
                 from imp, r where vencimiento = r.hoy),
  'recordatorios_hoy', (select coalesce(jsonb_agg(jsonb_build_object('expediente', expediente_numero, 'que', descripcion)), '[]'::jsonb)
                        from recordatorios, r where fecha = r.hoy and not coalesce(visto, false)),
  'recordatorios_atrasados', (select count(*) from recordatorios, r where fecha < r.hoy and not coalesce(visto, false)),
  'impagas', (select jsonb_build_object('cuotas', count(*), 'monto', coalesce(sum(monto), 0), 'empresas', count(distinct contribuyente_nombre))
              from imp, r where vencimiento < r.hoy),
  'ultima_copia', (select max(creada) from interno.copias)
);
$$;
revoke all on function interno.resumen_diario() from public, anon, authenticated;

-- Copia automática todos los días a las 3 de la mañana de Buenos Aires (6 UTC).
create extension if not exists pg_cron;
select cron.schedule('copia-diaria-estudio', '0 6 * * *', $$select interno.hacer_copia()$$);

-- Primera copia en el momento.
select interno.hacer_copia();

-- Para restaurar una tabla (solo a mano, con cuidado), por ejemplo cuotas desde la copia 5:
--   select jsonb_array_elements(datos->'cuotas') from interno.copias where id = 5;
