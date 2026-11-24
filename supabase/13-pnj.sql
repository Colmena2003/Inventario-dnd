-- PNJ del Máster (src/store/pnj.ts). Sustituye a 12-enemigos.sql: las fichas de enemigos repetían el bestiario del
-- Máster, así que su tabla se quita (estaba vacía) y queda una para los PNJ hechos con el creador de personajes.
-- Ejecutar después de 06-miembros.sql. No forma parte del estado compartido ni de Realtime.
begin;

drop table if exists public.enemigos;
drop function if exists public.puede_gestionar_enemigos(text);

create or replace function public.puede_gestionar_pnj(p_party text)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.miembros m
    where m.party_id = p_party and m.usuario = (select auth.uid())
      and m.es_dm and m.rol = 'dm'
  );
$$;
revoke all on function public.puede_gestionar_pnj(text) from public, anon, authenticated;
grant execute on function public.puede_gestionar_pnj(text) to authenticated;

create table if not exists public.pnj (
  party_id text not null references public.parties(id) on delete cascade,
  id uuid not null,
  ficha jsonb not null,
  nombre text generated always as (ficha ->> 'nombre') stored not null,
  version integer not null default 1 check (version > 0),
  primary key (party_id, id),
  check (length(trim(nombre)) > 0),
  check (jsonb_typeof(ficha) = 'object' and ficha->>'via' = 'creador' and jsonb_typeof(ficha->'personaje') = 'object')
);
alter table public.pnj enable row level security;
revoke all on public.pnj from public, anon, authenticated;
grant select, delete, insert (party_id, id, ficha), update (ficha, version) on public.pnj to authenticated;
drop policy if exists pnj_del_master on public.pnj;
create policy pnj_del_master on public.pnj for all to authenticated
  using (public.puede_gestionar_pnj(party_id))
  with check (public.puede_gestionar_pnj(party_id));
commit;
