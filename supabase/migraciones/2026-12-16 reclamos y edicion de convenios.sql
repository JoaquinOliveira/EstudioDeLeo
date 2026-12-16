-- Registro de reclamos de cuotas impagas (mail o WhatsApp) y permisos para editar convenios.
-- Se aplica una sola vez en la base del estudio.

create table if not exists public.reclamos (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  contribuyente_nombre text not null,
  canal text not null check (canal in ('mail','whatsapp','otro')),
  destinatario text,
  total numeric,
  cuotas jsonb not null default '[]'::jsonb,
  creado_por uuid default auth.uid()
);
create index if not exists reclamos_contribuyente_idx on public.reclamos (contribuyente_nombre, created_at desc);

alter table public.reclamos enable row level security;
drop policy if exists "reclamos usuarios del estudio" on public.reclamos;
create policy "reclamos usuarios del estudio" on public.reclamos
  for all to authenticated using (true) with check (true);

-- Editar convenios: si acuerdos o cuotas tienen RLS activo pero ninguna regla que permita
-- modificar o borrar, la app no puede guardar cambios. Esto agrega la regla solo si falta.
do $$
declare t text; op text;
begin
  foreach t in array array['acuerdos','cuotas'] loop
    foreach op in array array['UPDATE','DELETE','INSERT'] loop
      if (select relrowsecurity from pg_class where oid = ('public.'||t)::regclass)
         and not exists (
           select 1 from pg_policies
           where schemaname='public' and tablename=t and cmd in (op,'ALL')
             and ('authenticated' = any(roles) or 'public' = any(roles))
         ) then
        execute format(
          'create policy %I on public.%I for %s to authenticated %s',
          'usuarios del estudio ' || lower(op), t, op,
          case op when 'INSERT' then 'with check (true)'
                  when 'UPDATE' then 'using (true) with check (true)'
                  else 'using (true)' end);
      end if;
    end loop;
  end loop;
end $$;

grant select, insert, update, delete on public.acuerdos, public.cuotas, public.reclamos to authenticated;
