-- Ejecutar después de 06-miembros.sql. No forma parte del estado compartido ni de Realtime.
begin;

create or replace function public.puede_gestionar_enemigos(p_party text)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.miembros m
    where m.party_id = p_party and m.usuario = (select auth.uid())
      and m.es_dm and m.rol = 'dm'
  );
$$;
revoke all on function public.puede_gestionar_enemigos(text) from public, anon, authenticated;
grant execute on function public.puede_gestionar_enemigos(text) to authenticated;

create table if not exists public.enemigos (
  party_id text not null references public.parties(id) on delete cascade,
  id uuid not null,
  ficha jsonb not null,
  nombre text generated always as (ficha ->> 'nombre') stored not null,
  version integer not null default 1 check (version > 0),
  primary key (party_id, id),
  check (length(trim(nombre)) > 0),
  check (jsonb_typeof(ficha) = 'object' and ficha ? 'via' and ficha->>'via' in ('rapida','creador'))
);
alter table public.enemigos enable row level security;
revoke all on public.enemigos from public, anon, authenticated;
grant select, insert (party_id, id, ficha), update (ficha, version) on public.enemigos to authenticated;
drop policy if exists enemigos_del_master on public.enemigos;
create policy enemigos_del_master on public.enemigos for all to authenticated
  using (public.puede_gestionar_enemigos(party_id))
  with check (public.puede_gestionar_enemigos(party_id));
commit;
