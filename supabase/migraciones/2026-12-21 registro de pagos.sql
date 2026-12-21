-- Registro de pagos con imputación a cuotas (reimputar, pagos parciales, saldo a favor)
-- Cada pago que entra se guarda una sola vez y se aplica a una o varias cuotas de la empresa,
-- de cualquier convenio. La cuota queda pagada cuando lo aplicado cubre su monto.

-- 1. Obra social o cuenta de cada convenio, para avisar cuando pagan a la cuenta equivocada
alter table public.acuerdos add column if not exists obra_social text
  check (obra_social in ('FATSA','OSPSA','Solidaridad'));

-- 2. Lo pagado de cada cuota (lo mantiene la base, no se escribe a mano)
alter table public.cuotas add column if not exists monto_pagado numeric not null default 0;

-- 3. Pagos
create table if not exists public.pagos (
  id uuid primary key default gen_random_uuid(),
  contribuyente_nombre text not null,
  fecha date not null,
  monto numeric not null check (monto > 0),
  cuenta text check (cuenta in ('FATSA','OSPSA','Solidaridad')),
  nota text,
  origen text not null default 'registro' check (origen in ('registro','cuota','anterior')),
  created_at timestamptz not null default now()
);
create index if not exists pagos_contribuyente_idx on public.pagos (contribuyente_nombre);
create index if not exists pagos_fecha_idx on public.pagos (fecha desc);

-- 4. A qué cuotas se aplica cada pago
create table if not exists public.imputaciones (
  id uuid primary key default gen_random_uuid(),
  pago_id uuid not null references public.pagos(id) on delete cascade,
  cuota_id uuid not null references public.cuotas(id) on delete cascade,
  monto numeric not null check (monto > 0),
  created_at timestamptz not null default now(),
  unique (pago_id, cuota_id)
);
create index if not exists imputaciones_cuota_idx on public.imputaciones (cuota_id);

-- 5. Historial de cambios (reimputaciones, pagos borrados, cuotas desmarcadas)
create table if not exists public.pagos_cambios (
  id uuid primary key default gen_random_uuid(),
  pago_id uuid,
  contribuyente_nombre text,
  tipo text not null,
  motivo text,
  detalle text,
  created_at timestamptz not null default now()
);
create index if not exists pagos_cambios_pago_idx on public.pagos_cambios (pago_id);

alter table public.pagos enable row level security;
alter table public.imputaciones enable row level security;
alter table public.pagos_cambios enable row level security;
drop policy if exists "pagos usuarios del estudio" on public.pagos;
create policy "pagos usuarios del estudio" on public.pagos for all to authenticated using (true) with check (true);
drop policy if exists "imputaciones usuarios del estudio" on public.imputaciones;
create policy "imputaciones usuarios del estudio" on public.imputaciones for all to authenticated using (true) with check (true);
drop policy if exists "pagos_cambios usuarios del estudio" on public.pagos_cambios;
create policy "pagos_cambios usuarios del estudio" on public.pagos_cambios for select to authenticated using (true);
drop policy if exists "pagos_cambios alta" on public.pagos_cambios;
create policy "pagos_cambios alta" on public.pagos_cambios for insert to authenticated with check (true);

-- 6. Recalcular el estado de una cuota según lo aplicado
create or replace function public.recalcular_cuota(p_cuota uuid) returns void
language sql set search_path = public as $$
  update cuotas c set
    monto_pagado = x.aplicado,
    pagado = x.aplicado >= c.monto - 0.01,
    fecha_pago = case when x.aplicado >= c.monto - 0.01 then x.ultima else null end
  from (
    select coalesce(sum(i.monto), 0) aplicado, max(p.fecha) ultima
    from imputaciones i join pagos p on p.id = i.pago_id
    where i.cuota_id = p_cuota
  ) x
  where c.id = p_cuota;
$$;
revoke execute on function public.recalcular_cuota(uuid) from public, anon;
grant execute on function public.recalcular_cuota(uuid) to authenticated;

create or replace function public.tg_imputaciones_cuota() returns trigger
language plpgsql set search_path = public as $$
begin
  if tg_op in ('UPDATE','DELETE') then perform recalcular_cuota(old.cuota_id); end if;
  if tg_op in ('INSERT','UPDATE') and (tg_op = 'INSERT' or new.cuota_id is distinct from old.cuota_id or new.monto <> old.monto) then
    perform recalcular_cuota(new.cuota_id);
  end if;
  return null;
end $$;
drop trigger if exists imputaciones_cuota on public.imputaciones;
create trigger imputaciones_cuota after insert or update or delete on public.imputaciones
  for each row execute function public.tg_imputaciones_cuota();

-- Si cambia la fecha de un pago, cambia la fecha de pago de sus cuotas
create or replace function public.tg_pagos_fecha() returns trigger
language plpgsql set search_path = public as $$
declare r record;
begin
  for r in select cuota_id from imputaciones where pago_id = new.id loop
    perform recalcular_cuota(r.cuota_id);
  end loop;
  return null;
end $$;
drop trigger if exists pagos_fecha on public.pagos;
create trigger pagos_fecha after update of fecha on public.pagos
  for each row execute function public.tg_pagos_fecha();

-- Si cambia el monto de una cuota, se vuelve a ver si quedó cubierta
create or replace function public.tg_cuotas_monto() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.monto_pagado > 0 then
    new.pagado := new.monto_pagado >= new.monto - 0.01;
    if not new.pagado then new.fecha_pago := null;
    elsif new.fecha_pago is null then
      select max(p.fecha) into new.fecha_pago from imputaciones i join pagos p on p.id = i.pago_id where i.cuota_id = new.id;
    end if;
  end if;
  return new;
end $$;
drop trigger if exists cuotas_monto on public.cuotas;
create trigger cuotas_monto before update of monto on public.cuotas
  for each row execute function public.tg_cuotas_monto();

-- 7. Validar y guardar las imputaciones de un pago (uso interno de las funciones de abajo)
create or replace function public.aplicar_pago(p_pago uuid, p_items jsonb) returns void
language plpgsql set search_path = public as $$
declare
  v_pago pagos%rowtype;
  v_item jsonb;
  v_cuota record;
  v_monto numeric;
  v_total numeric := 0;
begin
  select * into v_pago from pagos where id = p_pago;
  for v_item in select * from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) loop
    v_monto := round((v_item->>'monto')::numeric, 2);
    if v_monto is null or v_monto <= 0 then continue; end if;
    select c.id, c.numero, c.monto, a.numero_convenio, a.contribuyente_nombre,
           coalesce((select sum(i.monto) from imputaciones i where i.cuota_id = c.id and i.pago_id <> p_pago), 0) otros
      into v_cuota
      from cuotas c join acuerdos a on a.id = c.acuerdo_id
      where c.id = (v_item->>'cuota_id')::uuid;
    if not found then raise exception 'Una de las cuotas ya no existe'; end if;
    if v_cuota.contribuyente_nombre <> v_pago.contribuyente_nombre then
      raise exception 'La cuota % del convenio % es de otra empresa', v_cuota.numero, v_cuota.numero_convenio;
    end if;
    if v_monto > v_cuota.monto - v_cuota.otros + 0.01 then
      raise exception 'La cuota % del convenio % quedaría pagada de más', v_cuota.numero, v_cuota.numero_convenio;
    end if;
    insert into imputaciones (pago_id, cuota_id, monto) values (p_pago, v_cuota.id, v_monto);
    v_total := v_total + v_monto;
  end loop;
  if v_total > v_pago.monto + 0.01 then
    raise exception 'Se aplica más de lo que se pagó';
  end if;
end $$;
revoke execute on function public.aplicar_pago(uuid, jsonb) from public, anon;
grant execute on function public.aplicar_pago(uuid, jsonb) to authenticated;

create or replace function public.detalle_imputaciones(p_pago uuid) returns text
language sql stable set search_path = public as $$
  select coalesce(string_agg('Conv. ' || a.numero_convenio || ' cuota ' || c.numero || ' $' || to_char(i.monto, 'FM999999999990.00'), '; ' order by c.vencimiento), 'sin cuotas')
  from imputaciones i join cuotas c on c.id = i.cuota_id join acuerdos a on a.id = c.acuerdo_id
  where i.pago_id = p_pago;
$$;

-- 8. Registrar un pago y aplicarlo
create or replace function public.registrar_pago(p_pago jsonb, p_items jsonb) returns uuid
language plpgsql set search_path = public as $$
declare v_id uuid;
begin
  insert into pagos (contribuyente_nombre, fecha, monto, cuenta, nota, origen)
  values (p_pago->>'contribuyente_nombre', (p_pago->>'fecha')::date, round((p_pago->>'monto')::numeric, 2),
          nullif(p_pago->>'cuenta', ''), nullif(p_pago->>'nota', ''), coalesce(nullif(p_pago->>'origen', ''), 'registro'))
  returning id into v_id;
  perform aplicar_pago(v_id, p_items);
  return v_id;
end $$;

-- 9. Reimputar: cambia a qué cuotas se aplica (y si hace falta fecha, monto o cuenta), con motivo
create or replace function public.reimputar_pago(p_pago uuid, p_items jsonb, p_motivo text, p_datos jsonb default null) returns void
language plpgsql set search_path = public as $$
declare
  v_antes text;
  v_p pagos%rowtype;
  v_datos_antes text;
begin
  if coalesce(trim(p_motivo), '') = '' then raise exception 'Falta el motivo'; end if;
  select * into v_p from pagos where id = p_pago;
  if not found then raise exception 'El pago ya no existe'; end if;
  v_antes := detalle_imputaciones(p_pago);
  v_datos_antes := to_char(v_p.fecha, 'DD/MM/YYYY') || ' $' || to_char(v_p.monto, 'FM999999999990.00') || ' ' || coalesce(v_p.cuenta, 'sin cuenta');
  if p_datos is not null then
    update pagos set
      fecha = coalesce((p_datos->>'fecha')::date, fecha),
      monto = coalesce(round((p_datos->>'monto')::numeric, 2), monto),
      cuenta = case when p_datos ? 'cuenta' then nullif(p_datos->>'cuenta', '') else cuenta end,
      nota = case when p_datos ? 'nota' then nullif(p_datos->>'nota', '') else nota end
    where id = p_pago;
  end if;
  delete from imputaciones where pago_id = p_pago;
  perform aplicar_pago(p_pago, p_items);
  select * into v_p from pagos where id = p_pago;
  insert into pagos_cambios (pago_id, contribuyente_nombre, tipo, motivo, detalle)
  values (p_pago, v_p.contribuyente_nombre, 'reimputacion', trim(p_motivo),
          'Antes: ' || v_datos_antes || ', ' || v_antes || '. Ahora: '
          || to_char(v_p.fecha, 'DD/MM/YYYY') || ' $' || to_char(v_p.monto, 'FM999999999990.00') || ' ' || coalesce(v_p.cuenta, 'sin cuenta')
          || ', ' || detalle_imputaciones(p_pago) || '.');
end $$;

-- 10. Borrar un pago cargado por error (queda en el historial)
create or replace function public.borrar_pago(p_pago uuid, p_motivo text) returns void
language plpgsql set search_path = public as $$
declare v_p pagos%rowtype;
begin
  if coalesce(trim(p_motivo), '') = '' then raise exception 'Falta el motivo'; end if;
  select * into v_p from pagos where id = p_pago;
  if not found then return; end if;
  insert into pagos_cambios (pago_id, contribuyente_nombre, tipo, motivo, detalle)
  values (p_pago, v_p.contribuyente_nombre, 'borrado', trim(p_motivo),
          'Pago del ' || to_char(v_p.fecha, 'DD/MM/YYYY') || ' $' || to_char(v_p.monto, 'FM999999999990.00')
          || ' ' || coalesce(v_p.cuenta, 'sin cuenta') || ', ' || detalle_imputaciones(p_pago) || '.');
  delete from pagos where id = p_pago;
end $$;

-- 11. Atajo del convenio: marcar una cuota como pagada (crea el pago por lo que falta)
create or replace function public.marcar_cuota_pagada(p_cuota uuid, p_fecha date default null) returns uuid
language plpgsql set search_path = public as $$
declare v_c record;
begin
  select c.id, c.monto, c.monto_pagado, a.contribuyente_nombre, a.obra_social
    into v_c from cuotas c join acuerdos a on a.id = c.acuerdo_id where c.id = p_cuota;
  if not found then raise exception 'La cuota ya no existe'; end if;
  if v_c.monto - v_c.monto_pagado <= 0.01 then return null; end if;
  return registrar_pago(
    jsonb_build_object('contribuyente_nombre', v_c.contribuyente_nombre,
      'fecha', coalesce(p_fecha, (now() at time zone 'America/Argentina/Buenos_Aires')::date),
      'monto', v_c.monto - v_c.monto_pagado, 'cuenta', v_c.obra_social, 'origen', 'cuota',
      'nota', 'Marcada como pagada en el convenio'),
    jsonb_build_array(jsonb_build_object('cuota_id', p_cuota, 'monto', v_c.monto - v_c.monto_pagado)));
end $$;

-- 12. Atajo del convenio: desmarcar una cuota. Los pagos creados con el atajo se borran;
-- un pago cargado en el registro queda con ese monto libre como saldo a favor.
create or replace function public.desmarcar_cuota(p_cuota uuid, p_motivo text default null) returns void
language plpgsql set search_path = public as $$
declare r record;
begin
  for r in select i.pago_id, i.monto, p.contribuyente_nombre, p.origen, p.fecha, a.numero_convenio, c.numero
           from imputaciones i join pagos p on p.id = i.pago_id
           join cuotas c on c.id = i.cuota_id join acuerdos a on a.id = c.acuerdo_id
           where i.cuota_id = p_cuota loop
    insert into pagos_cambios (pago_id, contribuyente_nombre, tipo, motivo, detalle)
    values (r.pago_id, r.contribuyente_nombre, 'desmarcada', nullif(trim(coalesce(p_motivo, '')), ''),
            'Se quitó la cuota ' || r.numero || ' del convenio ' || r.numero_convenio || ' ($'
            || to_char(r.monto, 'FM999999999990.00') || ') del pago del ' || to_char(r.fecha, 'DD/MM/YYYY') || '.');
  end loop;
  delete from imputaciones where cuota_id = p_cuota;
  delete from pagos p where p.origen in ('cuota', 'anterior')
    and not exists (select 1 from imputaciones i where i.pago_id = p.id);
end $$;

-- 13. Pasar al registro las cuotas que ya estaban marcadas como pagadas (se puede correr de nuevo)
create or replace function public.pagos_completar_anteriores() returns integer
language plpgsql set search_path = public as $$
declare r record; n integer := 0; v_id uuid;
begin
  for r in select c.id, c.monto, c.fecha_pago, a.contribuyente_nombre, a.obra_social
           from cuotas c join acuerdos a on a.id = c.acuerdo_id
           where c.pagado and c.monto_pagado = 0 and c.monto > 0 loop
    insert into pagos (contribuyente_nombre, fecha, monto, cuenta, nota, origen)
    values (r.contribuyente_nombre, coalesce(r.fecha_pago, (now() at time zone 'America/Argentina/Buenos_Aires')::date),
            r.monto, r.obra_social, 'Cuota marcada como pagada antes del registro de pagos', 'anterior')
    returning id into v_id;
    insert into imputaciones (pago_id, cuota_id, monto) values (v_id, r.id, r.monto);
    n := n + 1;
  end loop;
  return n;
end $$;

revoke execute on function public.registrar_pago(jsonb, jsonb) from public, anon;
grant execute on function public.registrar_pago(jsonb, jsonb) to authenticated;
revoke execute on function public.reimputar_pago(uuid, jsonb, text, jsonb) from public, anon;
grant execute on function public.reimputar_pago(uuid, jsonb, text, jsonb) to authenticated;
revoke execute on function public.borrar_pago(uuid, text) from public, anon;
grant execute on function public.borrar_pago(uuid, text) to authenticated;
revoke execute on function public.marcar_cuota_pagada(uuid, date) from public, anon;
grant execute on function public.marcar_cuota_pagada(uuid, date) to authenticated;
revoke execute on function public.desmarcar_cuota(uuid, text) from public, anon;
grant execute on function public.desmarcar_cuota(uuid, text) to authenticated;
revoke execute on function public.pagos_completar_anteriores() from public, anon;
grant execute on function public.pagos_completar_anteriores() to authenticated;
revoke execute on function public.detalle_imputaciones(uuid) from public, anon;
grant execute on function public.detalle_imputaciones(uuid) to authenticated;


-- 14. Vista de pagos con lo aplicado y lo que queda a favor
create or replace view public.pagos_estado with (security_invoker = true) as
  select p.id, p.contribuyente_nombre, p.fecha, p.monto, p.cuenta, p.nota, p.origen, p.created_at,
         coalesce(s.aplicado, 0) as aplicado,
         p.monto - coalesce(s.aplicado, 0) as libre,
         coalesce(s.cuotas, 0) as cantidad_cuotas
  from public.pagos p
  left join (select pago_id, sum(monto) aplicado, count(*) cuotas from public.imputaciones group by pago_id) s on s.pago_id = p.id;
revoke all on public.pagos_estado from anon;
grant select on public.pagos_estado to authenticated;

-- 15. La copia diaria también guarda los pagos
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
  foreach t in array array['expedientes','contribuyentes','acuerdos','cuotas','recordatorios','seguimientos','reclamos','pagos','imputaciones','pagos_cambios'] loop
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

select public.pagos_completar_anteriores();
