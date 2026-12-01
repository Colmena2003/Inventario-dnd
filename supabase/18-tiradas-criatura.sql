-- Las tarjetas y tiradas firmadas por una instancia del tablero solo las escribe el máster.
begin;

create or replace function public.comprobar_firma_criatura()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  -- Durante la importación inicial se copian entradas históricas, antes de activar en_tablas.
  if exists (select 1 from public.e_instancias i where i.party_id = new.party_id
      and i.id in (new.quien, new.datos ->> 'quien', new.datos #>> '{tirada,quien}'))
    and exists (select 1 from public.parties p where p.id = new.party_id and p.en_tablas)
    and not exists (select 1 from public.lector_de(new.party_id) l where l.es_dm and l.rol = 'dm') then
    raise exception 'Solo el máster puede publicar habilidades o tirar por una criatura' using errcode = '42501';
  end if;
  return new;
end;
$$;

revoke all on function public.comprobar_firma_criatura() from public, anon, authenticated;
drop trigger if exists firma_criatura on public.e_registro;
create trigger firma_criatura after insert or update on public.e_registro
  for each row when (new.datos ->> 'tipo' in ('habilidad', 'tirada'))
  execute function public.comprobar_firma_criatura();
commit;
