-- Ejecutar en una base de pruebas tras 13-pnj.sql y 14-pnj-a-mano.sql. Todas las filas de prueba se revierten (rollback al final).
begin;
insert into auth.users(id) values ('10000000-0000-4000-a000-000000000001'), ('10000000-0000-4000-a000-000000000002');
insert into public.parties(id, estado) values ('TEST-PNJ-A','{}'), ('TEST-PNJ-B','{}');
insert into public.miembros(party_id, usuario, es_dm, rol, personaje_id) values
 ('TEST-PNJ-A','10000000-0000-4000-a000-000000000001',true,'dm',null),
 ('TEST-PNJ-A','10000000-0000-4000-a000-000000000002',false,'jugador','pj'),
 ('TEST-PNJ-B','10000000-0000-4000-a000-000000000002',true,'dm',null);
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-a000-000000000001',true);
insert into public.pnj(party_id,id,ficha) values
 ('TEST-PNJ-A','20000000-0000-4000-a000-000000000001','{"via":"creador","nombre":"Tabernera","personaje":{}}'),
 ('TEST-PNJ-A','20000000-0000-4000-a000-000000000002','{"via":"mano","nombre":"Herrero","personaje":{},"equipo":[]}');
update public.pnj set ficha = ficha || '{"nombre":"Tabernera Marta"}', version = 2
 where party_id = 'TEST-PNJ-A' and id = '20000000-0000-4000-a000-000000000001' and version = 1;
delete from public.pnj where party_id = 'TEST-PNJ-A' and id = '20000000-0000-4000-a000-000000000002';
do $$ begin
  if (select count(*) from public.pnj where party_id = 'TEST-PNJ-A') <> 1 or not exists
    (select 1 from public.pnj where nombre = 'Tabernera Marta' and version = 2) then raise exception 'Falló el guardado del DM'; end if;
  begin
    insert into public.pnj(party_id,id,ficha) values ('TEST-PNJ-A','20000000-0000-4000-a000-000000000009','{"via":"rapida","nombre":"X","personaje":{}}');
    raise exception 'Aceptó una ficha que no es del creador';
  exception when check_violation then null; end;
end $$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-a000-000000000002',true);
do $$ begin
  if exists(select 1 from public.pnj where party_id = 'TEST-PNJ-A') then raise exception 'Lectura ajena'; end if;
  update public.pnj set version = 3 where id = '20000000-0000-4000-a000-000000000001';
  if found then raise exception 'Edición ajena'; end if;
  delete from public.pnj where id = '20000000-0000-4000-a000-000000000001';
  if found then raise exception 'Borrado ajeno'; end if;
  begin
    insert into public.pnj(party_id,id,ficha) values ('TEST-PNJ-A','20000000-0000-4000-a000-000000000003','{"via":"creador","nombre":"X","personaje":{}}');
    raise exception 'Creación ajena';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
update public.miembros set rol = 'espectador' where party_id = 'TEST-PNJ-A' and es_dm;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-a000-000000000001',true);
do $$ begin
  if exists(select 1 from public.pnj where party_id = 'TEST-PNJ-A') then raise exception 'Lectura fuera del rol DM'; end if;
end $$;
set local role anon;
do $$ begin
  begin
    perform 1 from public.pnj;
    raise exception 'Acceso anónimo';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
select 'TODAS LAS COMPROBACIONES PASAN' as resultado;
rollback;
