-- Acceso a las campañas por código (funciones). SIN PROBAR contra Supabase: revísalo antes de ejecutarlo.
--
-- Hasta ahora la app leía y escribía la tabla `parties` directamente y las políticas eran `using (true)`:
-- cualquiera con la clave pública podía listar, cambiar y borrar TODAS las campañas sin saber ningún código.
-- Estas funciones hacen que el código de la campaña sea de verdad una contraseña: cada una trabaja con UNA
-- campaña (o con una lista corta de códigos que ya se conocen) y no existe ninguna que devuelva «todas».
--
-- Orden (ver también docs/auditoria/INFORME.md, «Cierre de la base de datos»):
--   1. Ejecuta ESTE fichero en el SQL Editor. Es aditivo: no toca políticas ni datos y los clientes viejos
--      siguen funcionando exactamente igual.
--   2. Despliega la app nueva (usa estas funciones en lugar de la tabla).
--   3. Cuando todos los navegadores tengan la versión nueva, ejecuta 05-cerrar-parties.sql.
-- Se puede ejecutar varias veces (create or replace).
--
-- Son `security definer`: se ejecutan con los permisos del dueño y se saltan RLS, que es lo que permite
-- cerrar la tabla después. El trigger `reparar_contenedores` (02-contenedores.sql) sigue disparándose en
-- los insert/update que hacen estas funciones; no hace falta tocarlo.
--
-- Volver atrás: los `drop function` del final (comentados).

create or replace function public.leer_party(p_id text)
returns table (estado jsonb, version bigint, actualizado timestamptz)
language sql
security definer
set search_path = public
stable
as $$
  select p.estado, p.version, p.actualizado from public.parties p where p.id = p_id;
$$;

create or replace function public.version_party(p_id text)
returns bigint
language sql
security definer
set search_path = public
stable
as $$
  select p.version from public.parties p where p.id = p_id;
$$;

-- Crea la campaña con versión 1. Si el código ya existe, la clave primaria lanza 23505 (unique_violation)
-- y el cliente prueba con otro código. Códigos válidos: mayúsculas y números, 6 o más (normalizarCodigo en
-- el cliente; la campaña antigua 253UKZ también cumple).
create or replace function public.crear_party(p_id text, p_estado jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_id is null or p_id !~ '^[A-Z0-9]{6,}$' then
    raise exception 'código de campaña no válido' using errcode = '22023';
  end if;
  if p_estado is null or jsonb_typeof(p_estado) <> 'object' then
    raise exception 'estado no válido' using errcode = '22023';
  end if;
  insert into public.parties (id, estado, version) values (p_id, p_estado, 1);
end;
$$;

-- Guarda solo si la versión sigue siendo p_version. Devuelve la versión nueva, o null si alguien guardó
-- antes (conflicto) o la campaña no existe.
create or replace function public.guardar_party(p_id text, p_version bigint, p_estado jsonb)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  nueva bigint;
begin
  if p_estado is null or jsonb_typeof(p_estado) <> 'object' then
    raise exception 'estado no válido' using errcode = '22023';
  end if;
  update public.parties p
     set estado = p_estado, version = p.version + 1, actualizado = now()
   where p.id = p_id and p.version = p_version
  returning p.version into nueva;
  return nueva; -- null si no se actualizó nada
end;
$$;

-- Lo que enseña la pantalla de inicio de esas campañas (los códigos ya los tiene quien llama). Tope de 50
-- códigos por llamada para que no sirva para probar códigos en masa. La más reciente primero.
create or replace function public.resumen_parties(p_ids text[])
returns table (id text, actualizado timestamptz, party jsonb, personajes jsonb)
language plpgsql
security definer
set search_path = public
stable
as $$
begin
  if p_ids is null then
    return;
  end if;
  if cardinality(p_ids) > 50 then
    raise exception 'demasiados códigos' using errcode = '54000';
  end if;
  return query
    select p.id, p.actualizado, p.estado -> 'party', p.estado -> 'personajes'
      from public.parties p
     where p.id = any (p_ids)
     order by p.actualizado desc;
end;
$$;

create or replace function public.borrar_party(p_id text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.parties where id = p_id;
  return found;
end;
$$;

-- Solo el rol `anon` (la clave pública de la app) puede llamarlas; `public` no.
revoke all on function public.leer_party(text) from public;
revoke all on function public.version_party(text) from public;
revoke all on function public.crear_party(text, jsonb) from public;
revoke all on function public.guardar_party(text, bigint, jsonb) from public;
revoke all on function public.resumen_parties(text[]) from public;
revoke all on function public.borrar_party(text) from public;
grant execute on function public.leer_party(text) to anon;
grant execute on function public.version_party(text) to anon;
grant execute on function public.crear_party(text, jsonb) to anon;
grant execute on function public.guardar_party(text, bigint, jsonb) to anon;
grant execute on function public.resumen_parties(text[]) to anon;
grant execute on function public.borrar_party(text) to anon;

-- Comprobación (opcional, con una campaña tuya): select * from public.leer_party('TUCODIGO');
--
-- Volver atrás:
-- drop function if exists public.leer_party(text);
-- drop function if exists public.version_party(text);
-- drop function if exists public.crear_party(text, jsonb);
-- drop function if exists public.guardar_party(text, bigint, jsonb);
-- drop function if exists public.resumen_parties(text[]);
-- drop function if exists public.borrar_party(text);
