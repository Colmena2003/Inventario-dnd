-- Ejecutar en una base de pruebas tras 12-enemigos.sql. Todas las filas de prueba se revierten.
begin;
insert into auth.users(id) values ('10000000-0000-4000-a000-000000000001'), ('10000000-0000-4000-a000-000000000002');
insert into public.parties(id, estado) values ('TEST-ENEMIGOS-A','{}'), ('TEST-ENEMIGOS-B','{}');
insert into public.miembros(party_id, usuario, es_dm, rol, personaje_id) values
 ('TEST-ENEMIGOS-A','10000000-0000-4000-a000-000000000001',true,'dm',null),
 ('TEST-ENEMIGOS-A','10000000-0000-4000-a000-000000000002',false,'jugador','pj'),
 ('TEST-ENEMIGOS-B','10000000-0000-4000-a000-000000000002',true,'dm',null);
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-a000-000000000001',true);
insert into public.enemigos(party_id,id,ficha) values
 ('TEST-ENEMIGOS-A','20000000-0000-4000-a000-000000000001','{"via":"rapida","nombre":"Vigía"}'),
 ('TEST-ENEMIGOS-A','20000000-0000-4000-a000-000000000002','{"via":"creador","nombre":"Maga"}');
update public.enemigos set ficha = ficha || '{"nombre":"Vigía de piedra"}', version = 2
 where party_id = 'TEST-ENEMIGOS-A' and id = '20000000-0000-4000-a000-000000000001' and version = 1;
do $$ begin
  if (select count(*) from public.enemigos where party_id = 'TEST-ENEMIGOS-A') <> 2 or not exists
    (select 1 from public.enemigos where nombre = 'Vigía de piedra' and version = 2) then raise exception 'Falló el guardado del DM'; end if;
end $$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-a000-000000000002',true);
do $$ begin
  if exists(select 1 from public.enemigos where party_id = 'TEST-ENEMIGOS-A') or exists
    (select 1 from public.enemigos where id = '20000000-0000-4000-a000-000000000001') then raise exception 'Lectura ajena'; end if;
  update public.enemigos set version = 3 where id = '20000000-0000-4000-a000-000000000001';
  if found then raise exception 'Edición ajena'; end if;
  begin
    insert into public.enemigos(party_id,id,ficha) values ('TEST-ENEMIGOS-A','20000000-0000-4000-a000-000000000003','{"via":"rapida","nombre":"X"}');
    raise exception 'Creación ajena';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
update public.miembros set rol = 'espectador' where party_id = 'TEST-ENEMIGOS-A' and es_dm;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-a000-000000000001',true);
do $$ begin
  if exists(select 1 from public.enemigos where party_id = 'TEST-ENEMIGOS-A') then raise exception 'Lectura fuera del rol DM'; end if;
end $$;
set local role anon;
do $$ begin
  begin
    perform 1 from public.enemigos;
    raise exception 'Acceso anónimo';
  exception when insufficient_privilege then null; end;
end $$;
rollback;
