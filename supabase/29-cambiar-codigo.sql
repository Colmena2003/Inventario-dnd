-- Cambiar el código de una campaña (el código es la llave: si se ha publicado, hay que cambiarlo).
--
-- Qué hace:
--   1. `public.cambiar_codigo(viejo)` da a la campaña un código nuevo de 8 caracteres y mueve con ella todo lo que
--      cuelga del código (filas e_*, miembros, dueños, solicitudes, acciones, respaldos…). Devuelve el código nuevo.
--      Solo se puede ejecutar desde el SQL Editor (ni `anon` ni `authenticated` pueden llamarla).
--   2. Las imágenes NO se mueven (el almacenamiento no se puede mover desde SQL): se quedan en la carpeta del código
--      viejo y se siguen viendo, porque la campaña guarda su dirección completa. Para que el código viejo ya no sirva
--      para listarlas ni borrarlas, las reglas de imágenes piden además que la carpeta sea una campaña que existe.
--      Las imágenes nuevas van a la carpeta del código nuevo.
--
-- Cómo se usa (fuera de partida, con todos los jugadores sin cambios pendientes y la web cerrada):
--   select public.cambiar_codigo('<CÓDIGO VIEJO>');      -- devuelve el nuevo; apúntalo y dáselo a los jugadores
-- NUNCA escribas un código de campaña en este repositorio (es público).
--
-- Después, cada jugador entra con el código nuevo desde la portada; conserva su rol y su personaje si usa el mismo
-- navegador (la sesión es la misma). La entrada del código viejo desaparece sola de la portada.

begin;

-- Esquema que la API no expone: sus funciones solo se usan dentro de reglas del servidor.
create schema if not exists privado;
revoke all on schema privado from public;
grant usage on schema privado to anon, authenticated;

-- ¿Hay una campaña con ese código? Para las reglas de imágenes (la tabla parties está cerrada a anon/authenticated).
create or replace function privado.existe_party(p_id text)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.parties where id = p_id);
$$;
revoke all on function privado.existe_party(text) from public;
grant execute on function privado.existe_party(text) to anon, authenticated;

create or replace function public.cambiar_codigo(p_viejo text)
returns text
language plpgsql security definer set search_path = public
as $$
declare
  letras constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  nuevo text;
  t record;
begin
  perform 1 from public.parties where id = p_viejo for update;
  if not found then
    raise exception 'No hay ninguna campaña con ese código' using errcode = 'P0002';
  end if;

  -- Código nuevo: 8 caracteres sin 0/O ni 1/I/L, que no exista ya
  loop
    select string_agg(substr(letras, 1 + floor(random() * length(letras))::int, 1), '') into nuevo
      from generate_series(1, 8);
    exit when not exists (select 1 from public.parties where id = nuevo);
  end loop;

  -- La fila de la campaña, igual pero con el código nuevo
  execute format(
    'insert into public.parties select (jsonb_populate_record(null::public.parties, to_jsonb(p) || jsonb_build_object(''id'', %L))).* from public.parties p where p.id = %L',
    nuevo, p_viejo);

  -- Las claves ajenas no se mueven solas (no tienen «on update cascade») y alguna va de una tabla hija a otra
  -- (propietarios → miembros). Por eso: (1) las tablas de las que cuelga otra se COPIAN con el código nuevo, las
  -- madres primero; (2) las demás se cambian en su sitio; (3) las copias viejas se borran, las hijas primero.
  create temporary table if not exists cambio_tablas (tabla text primary key, nivel int, madre boolean) on commit drop;
  truncate cambio_tablas;
  insert into cambio_tablas
  with recursive
    con_party as (
      select c.table_name::text as tabla
        from information_schema.columns c
        join information_schema.tables tb on tb.table_schema = c.table_schema and tb.table_name = c.table_name
       where c.table_schema = 'public' and c.column_name = 'party_id' and tb.table_type = 'BASE TABLE'),
    enlaces as (  -- hija → madre, entre tablas con party_id
      select distinct h.relname::text as hija, m.relname::text as madre
        from pg_constraint k
        join pg_class h on h.oid = k.conrelid
        join pg_class m on m.oid = k.confrelid
        join pg_namespace n on n.oid = h.relnamespace and n.nspname = 'public'
       where k.contype = 'f' and h.relname::text in (select tabla from con_party)
         and m.relname::text in (select tabla from con_party) and h.oid <> m.oid),
    niveles (tabla, nivel) as (
      select tabla, 0 from con_party
      union all
      select e.hija, n.nivel + 1 from niveles n join enlaces e on e.madre = n.tabla where n.nivel < 20)
  select tabla, max(nivel), tabla in (select madre from enlaces) from niveles group by tabla;

  for t in select tabla from cambio_tablas where madre order by nivel loop
    execute format(
      'insert into public.%1$I select (jsonb_populate_record(null::public.%1$I, to_jsonb(x) || jsonb_build_object(''party_id'', %2$L))).* from public.%1$I x where x.party_id = %3$L',
      t.tabla, nuevo, p_viejo);
  end loop;

  -- El registro antes que las criaturas: su regla de firma (18-tiradas-criatura.sql) mira las criaturas de la campaña
  -- con el código nuevo y, desde el SQL Editor, nadie es DM.
  update public.e_registro set party_id = nuevo where party_id = p_viejo;
  for t in select tabla from cambio_tablas where not madre and tabla <> 'e_registro' order by nivel loop
    execute format('update public.%I set party_id = %L where party_id = %L', t.tabla, nuevo, p_viejo);
  end loop;

  for t in select tabla from cambio_tablas where madre order by nivel desc loop
    execute format('delete from public.%I where party_id = %L', t.tabla, p_viejo);
  end loop;

  -- Las copias de seguridad antiguas (02-contenedores.sql) usan `id`
  update public.parties_respaldo set id = nuevo where id = p_viejo;

  delete from public.parties where id = p_viejo;
  return nuevo;
end;
$$;
revoke all on function public.cambiar_codigo(text) from public, anon, authenticated;

-- Imágenes: como en 06-miembros.sql, y además la carpeta tiene que ser una campaña que existe. Así el código viejo
-- de una campaña que lo ha cambiado (o de una borrada) ya no sirve para listar, subir ni borrar en su carpeta.
drop policy if exists "subir imagenes" on storage.objects;
drop policy if exists "ver imagenes" on storage.objects;
drop policy if exists "borrar imagenes" on storage.objects;
create policy "subir imagenes" on storage.objects for insert to anon, authenticated
  with check (
    bucket_id = 'imagenes'
    and (storage.foldername(name))[1] = (current_setting('request.headers', true)::json ->> 'x-party')
    and privado.existe_party((storage.foldername(name))[1])
  );
create policy "ver imagenes" on storage.objects for select to anon, authenticated
  using (
    bucket_id = 'imagenes'
    and (storage.foldername(name))[1] = (current_setting('request.headers', true)::json ->> 'x-party')
    and privado.existe_party((storage.foldername(name))[1])
  );
create policy "borrar imagenes" on storage.objects for delete to anon, authenticated
  using (
    bucket_id = 'imagenes'
    and (storage.foldername(name))[1] = (current_setting('request.headers', true)::json ->> 'x-party')
    and privado.existe_party((storage.foldername(name))[1])
  );

commit;

-- Volver atrás (las reglas de imágenes de 06 y quitar las funciones; un código ya cambiado no vuelve solo):
-- drop policy if exists "subir imagenes" on storage.objects;
-- drop policy if exists "ver imagenes" on storage.objects;
-- drop policy if exists "borrar imagenes" on storage.objects;
-- (y crear las tres como en 06-miembros.sql, líneas 182-196)
-- drop function if exists public.cambiar_codigo(text);
-- drop function if exists privado.existe_party(text);
-- drop schema if exists privado;
