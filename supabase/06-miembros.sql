-- Quién es quién en cada campaña, guardado en el servidor (docs/vtt/ANALISIS.md, A1.2).
--
-- Cada navegador tiene una sesión anónima de Supabase (un usuario sin correo ni contraseña). Esta tabla dice, por
-- campaña, qué es cada usuario:
--   · es_dm: tiene el permiso de DM. Lo tiene quien crea la campaña; en las campañas de antes, el primero que entra
--     como DM. Después solo un DM puede dárselo o quitárselo a otro.
--   · rol / personaje_id: lo que lleva puesto ahora («¿Quién eres?»): DM, el jugador de un personaje o espectador.
--     Un DM puede pasar a jugar con un personaje y volver a DM cuando quiera, porque el permiso no se pierde.
--
-- REQUISITO: activar «Allow anonymous sign-ins» en Authentication → Sign In / Providers. Sin eso la app sigue como
-- antes (el rol en el navegador) y estas funciones no se usan.
--
-- Es aditivo: no cambia ninguna política ni el guardado. Las versiones viejas de la app siguen funcionando igual.
-- Exigir ser miembro para guardar será otro paso, cuando todos los navegadores tengan la versión nueva.
-- Se puede ejecutar varias veces.

create table if not exists public.miembros (
  party_id text not null references public.parties (id) on delete cascade,
  usuario uuid not null references auth.users (id) on delete cascade,
  es_dm boolean not null default false,
  rol text not null default 'espectador' check (rol in ('dm', 'jugador', 'espectador')),
  personaje_id text,
  nombre text check (nombre is null or char_length(nombre) <= 60),
  creado timestamptz not null default now(),
  actualizado timestamptz not null default now(),
  primary key (party_id, usuario),
  check (rol <> 'jugador' or personaje_id is not null),
  check (rol <> 'dm' or es_dm)
);

-- Sin políticas: la clave pública no puede leer ni tocar la tabla; solo las funciones de abajo.
alter table public.miembros enable row level security;

-- ── Lo que ve cada uno ─────────────────────────────────────────

-- Lo que este usuario es en la campaña y si la campaña ya tiene algún DM (si no, puede reclamarlo).
-- Sin fila de miembro devuelve es_dm, rol… a null y solo hay_dm.
create or replace function public.mi_rol(p_id text)
returns table (es_dm boolean, rol text, personaje_id text, nombre text, hay_dm boolean)
language sql
security definer
set search_path = public
stable
as $$
  select m.es_dm, m.rol, m.personaje_id, m.nombre,
         exists (select 1 from public.miembros d where d.party_id = p_id and d.es_dm)
    from (select 1) uno
    left join public.miembros m on m.party_id = p_id and m.usuario = auth.uid()
   where auth.uid() is not null and exists (select 1 from public.parties p where p.id = p_id);
$$;

-- Los miembros de la campaña, para que un DM pueda nombrar a otros. Solo para quien ya es miembro.
create or replace function public.miembros_party(p_id text)
returns table (usuario uuid, es_dm boolean, rol text, personaje_id text, nombre text, actualizado timestamptz, soy_yo boolean)
language sql
security definer
set search_path = public
stable
as $$
  select m.usuario, m.es_dm, m.rol, m.personaje_id, m.nombre, m.actualizado, m.usuario = auth.uid()
    from public.miembros m
   where m.party_id = p_id
     and exists (select 1 from public.miembros yo where yo.party_id = p_id and yo.usuario = auth.uid())
   order by m.es_dm desc, m.actualizado desc;
$$;

-- ── Elegir quién eres ──────────────────────────────────────────

-- Cambia lo que lleva puesto este usuario. Para ser DM hace falta el permiso, salvo que la campaña aún no tenga
-- ningún DM: entonces quien lo pide lo recibe (campañas de antes de los miembros). Devuelve si tiene el permiso.
create or replace function public.elegir_rol(p_id text, p_rol text, p_personaje text default null, p_nombre text default null)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  yo uuid := auth.uid();
  dm boolean;
begin
  if yo is null then raise exception 'hace falta una sesión' using errcode = '28000'; end if;
  if not exists (select 1 from public.parties p where p.id = p_id) then
    raise exception 'no existe esa campaña' using errcode = 'P0002';
  end if;
  if p_rol is null or p_rol not in ('dm', 'jugador', 'espectador') then raise exception 'rol no válido' using errcode = '22023'; end if;
  if p_rol = 'jugador' and coalesce(p_personaje, '') = '' then raise exception 'falta el personaje' using errcode = '22023'; end if;

  -- Un bloqueo por campaña: dos que reclaman el DM a la vez no lo reciben los dos
  perform pg_advisory_xact_lock(hashtext('miembros:' || p_id));

  select m.es_dm into dm from public.miembros m where m.party_id = p_id and m.usuario = yo;
  dm := coalesce(dm, false);
  if p_rol = 'dm' and not dm then
    if exists (select 1 from public.miembros d where d.party_id = p_id and d.es_dm) then
      raise exception 'solo un DM de la campaña puede nombrarte DM' using errcode = '42501';
    end if;
    dm := true;
  end if;

  insert into public.miembros as m (party_id, usuario, es_dm, rol, personaje_id, nombre, actualizado)
  values (p_id, yo, dm, p_rol, case when p_rol = 'jugador' then p_personaje end, nullif(left(trim(p_nombre), 60), ''), now())
  on conflict (party_id, usuario) do update
    set es_dm = excluded.es_dm, rol = excluded.rol, personaje_id = excluded.personaje_id,
        nombre = coalesce(excluded.nombre, m.nombre), actualizado = now();
  return dm;
end;
$$;

-- Un DM da o quita el permiso de DM a otro miembro. No se puede dejar la campaña sin ningún DM.
create or replace function public.nombrar_dm(p_id text, p_usuario uuid, p_dm boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'hace falta una sesión' using errcode = '28000'; end if;
  perform pg_advisory_xact_lock(hashtext('miembros:' || p_id));
  if not exists (select 1 from public.miembros m where m.party_id = p_id and m.usuario = auth.uid() and m.es_dm) then
    raise exception 'solo un DM puede nombrar o quitar DM' using errcode = '42501';
  end if;
  if not exists (select 1 from public.miembros m where m.party_id = p_id and m.usuario = p_usuario) then
    raise exception 'esa persona no ha entrado en la campaña' using errcode = 'P0002';
  end if;
  if not p_dm and not exists (select 1 from public.miembros m where m.party_id = p_id and m.es_dm and m.usuario <> p_usuario) then
    raise exception 'la campaña se quedaría sin DM: nombra a otro antes' using errcode = '23514';
  end if;
  update public.miembros m
     set es_dm = p_dm,
         -- Quien deja de ser DM y lo llevaba puesto pasa a espectador hasta que elija otra cosa
         rol = case when not p_dm and m.rol = 'dm' then 'espectador' else m.rol end,
         actualizado = now()
   where m.party_id = p_id and m.usuario = p_usuario;
end;
$$;

-- ── Crear campaña: quien la crea es su DM ──────────────────────

-- La misma firma que en 04: los clientes viejos (sin sesión) la siguen usando igual y no se apunta a nadie.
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
  if auth.uid() is not null then
    insert into public.miembros (party_id, usuario, es_dm, rol) values (p_id, auth.uid(), true, 'dm');
  end if;
end;
$$;

-- Las funciones de miembros, solo con sesión (los usuarios anónimos de Supabase son `authenticated`).
revoke all on function public.mi_rol(text) from public, anon;
revoke all on function public.miembros_party(text) from public, anon;
revoke all on function public.elegir_rol(text, text, text, text) from public, anon;
revoke all on function public.nombrar_dm(text, uuid, boolean) from public, anon;
grant execute on function public.mi_rol(text) to authenticated;
grant execute on function public.miembros_party(text) to authenticated;
grant execute on function public.elegir_rol(text, text, text, text) to authenticated;
grant execute on function public.nombrar_dm(text, uuid, boolean) to authenticated;

-- Las de 04 también con sesión: un navegador con sesión anónima ya no llama como `anon` sino como `authenticated`.
grant execute on function public.leer_party(text) to authenticated;
grant execute on function public.version_party(text) to authenticated;
grant execute on function public.crear_party(text, jsonb) to authenticated;
grant execute on function public.guardar_party(text, bigint, jsonb) to authenticated;
grant execute on function public.resumen_parties(text[]) to authenticated;
grant execute on function public.borrar_party(text) to authenticated;

-- Imágenes: las políticas de 05 eran solo para `anon`. Las mismas, también para quien tiene sesión.
drop policy if exists "subir imagenes" on storage.objects;
drop policy if exists "ver imagenes" on storage.objects;
drop policy if exists "borrar imagenes" on storage.objects;
create policy "subir imagenes" on storage.objects for insert to anon, authenticated
  with check (
    bucket_id = 'imagenes'
    and (storage.foldername(name))[1] = (current_setting('request.headers', true)::json ->> 'x-party')
  );
create policy "ver imagenes" on storage.objects for select to anon, authenticated
  using (
    bucket_id = 'imagenes'
    and (storage.foldername(name))[1] = (current_setting('request.headers', true)::json ->> 'x-party')
  );
create policy "borrar imagenes" on storage.objects for delete to anon, authenticated
  using (
    bucket_id = 'imagenes'
    and (storage.foldername(name))[1] = (current_setting('request.headers', true)::json ->> 'x-party')
  );

-- Volver atrás:
-- drop function if exists public.mi_rol(text);
-- drop function if exists public.miembros_party(text);
-- drop function if exists public.elegir_rol(text, text, text, text);
-- drop function if exists public.nombrar_dm(text, uuid, boolean);
-- drop table if exists public.miembros;
-- (y volver a crear crear_party con el cuerpo de 04)
