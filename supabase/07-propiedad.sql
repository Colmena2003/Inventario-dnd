-- Dueños de los personajes y solicitudes para llevar uno ajeno (docs/vtt/ANALISIS.md, A1.3). Requiere 06-miembros.sql.
--
-- Cada personaje puede tener uno o varios dueños (el mismo jugador en el móvil y en el ordenador son dos navegadores,
-- dos usuarios anónimos). Reglas:
--   · Un personaje sin dueño lo coge quien lo elige en «¿Quién eres?» y pasa a ser suyo.
--   · Uno con dueño se pide: la solicitud les llega a sus dueños y a los DM, y cualquiera de ellos la acepta o la rechaza.
--   · Un DM puede llevar cualquier personaje sin ser su dueño (lo hace como DM) y dar o quitar dueños desde Ajustes.
--   · Un dueño puede dejar su personaje.
--   · Solo un DM puede borrar la campaña (si la campaña tiene algún DM apuntado).
--
-- Los datos de la campaña (fichas, inventario) siguen en la fila de `parties`: esto decide quién puede LLEVAR cada
-- personaje, no quién puede leer su ficha. Que el servidor compruebe los cambios llega con A1.4 y A1.5.
-- Se puede ejecutar varias veces.

create table if not exists public.propietarios (
  party_id text not null,
  personaje_id text not null,
  usuario uuid not null,
  creado timestamptz not null default now(),
  primary key (party_id, personaje_id, usuario),
  foreign key (party_id, usuario) references public.miembros (party_id, usuario) on delete cascade
);
alter table public.propietarios enable row level security;

create table if not exists public.solicitudes_personaje (
  id uuid primary key default gen_random_uuid(),
  party_id text not null,
  personaje_id text not null,
  usuario uuid not null,
  nombre text check (nombre is null or char_length(nombre) <= 60),
  estado text not null default 'pendiente' check (estado in ('pendiente', 'aceptada', 'rechazada', 'retirada')),
  creado timestamptz not null default now(),
  resuelto timestamptz,
  foreign key (party_id, usuario) references public.miembros (party_id, usuario) on delete cascade
);
create index if not exists solicitudes_personaje_pendientes on public.solicitudes_personaje (party_id) where estado = 'pendiente';
alter table public.solicitudes_personaje enable row level security;

-- ── Ayudas (solo para las funciones de abajo) ──────────────────

create or replace function public.es_dm_de(p_id text, p_usuario uuid)
returns boolean language sql security definer set search_path = public stable
as $$ select exists (select 1 from public.miembros m where m.party_id = p_id and m.usuario = p_usuario and m.es_dm); $$;

create or replace function public.es_dueno_de(p_id text, p_personaje text, p_usuario uuid)
returns boolean language sql security definer set search_path = public stable
as $$ select exists (select 1 from public.propietarios o where o.party_id = p_id and o.personaje_id = p_personaje and o.usuario = p_usuario); $$;

revoke all on function public.es_dm_de(text, uuid) from public, anon, authenticated;
revoke all on function public.es_dueno_de(text, text, uuid) from public, anon, authenticated;

-- ── Elegir quién eres, ahora con dueños ────────────────────────

-- Igual que en 06, y además: para llevar un personaje que ya tiene dueño hay que ser uno de ellos (o DM). Llevar uno
-- sin dueño lo hace tuyo.
create or replace function public.elegir_rol(p_id text, p_rol text, p_personaje text default null, p_nombre text default null)
returns boolean
language plpgsql security definer set search_path = public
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

  perform pg_advisory_xact_lock(hashtext('miembros:' || p_id));

  select m.es_dm into dm from public.miembros m where m.party_id = p_id and m.usuario = yo;
  dm := coalesce(dm, false);
  if p_rol = 'dm' and not dm then
    if exists (select 1 from public.miembros d where d.party_id = p_id and d.es_dm) then
      raise exception 'solo un DM de la campaña puede nombrarte DM' using errcode = '42501';
    end if;
    dm := true;
  end if;
  if p_rol = 'jugador' and not dm
     and exists (select 1 from public.propietarios o where o.party_id = p_id and o.personaje_id = p_personaje)
     and not es_dueno_de(p_id, p_personaje, yo) then
    raise exception 'ese personaje ya lo lleva otro jugador: pídeselo' using errcode = '42501';
  end if;

  insert into public.miembros as m (party_id, usuario, es_dm, rol, personaje_id, nombre, actualizado)
  values (p_id, yo, dm, p_rol, case when p_rol = 'jugador' then p_personaje end, nullif(left(trim(p_nombre), 60), ''), now())
  on conflict (party_id, usuario) do update
    set es_dm = excluded.es_dm, rol = excluded.rol, personaje_id = excluded.personaje_id,
        nombre = coalesce(excluded.nombre, m.nombre), actualizado = now();

  -- Un jugador que coge un personaje sin dueño pasa a serlo. El DM lo lleva sin quedárselo
  if p_rol = 'jugador' and not dm
     and not exists (select 1 from public.propietarios o where o.party_id = p_id and o.personaje_id = p_personaje) then
    insert into public.propietarios (party_id, personaje_id, usuario) values (p_id, p_personaje, yo) on conflict do nothing;
  end if;
  return dm;
end;
$$;

-- ── Lo que ve cada uno ─────────────────────────────────────────

-- Dueños de cada personaje y solicitudes pendientes, para un miembro de la campaña. Cada solicitud dice si es mía
-- y si puedo resolverla (soy DM o dueño de ese personaje).
create or replace function public.propiedad_party(p_id text)
returns jsonb
language plpgsql security definer set search_path = public stable
as $$
declare
  yo uuid := auth.uid();
  dm boolean;
begin
  if yo is null or not exists (select 1 from public.miembros m where m.party_id = p_id and m.usuario = yo) then
    return jsonb_build_object('duenos', '[]'::jsonb, 'solicitudes', '[]'::jsonb);
  end if;
  dm := es_dm_de(p_id, yo);
  return jsonb_build_object(
    'duenos', coalesce((
      select jsonb_agg(jsonb_build_object('personaje_id', o.personaje_id, 'usuario', o.usuario, 'nombre', m.nombre, 'soy_yo', o.usuario = yo) order by o.creado)
        from public.propietarios o join public.miembros m on m.party_id = o.party_id and m.usuario = o.usuario
       where o.party_id = p_id), '[]'::jsonb),
    'solicitudes', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', s.id, 'personaje_id', s.personaje_id, 'usuario', s.usuario, 'nombre', s.nombre, 'creado', s.creado,
               'mia', s.usuario = yo, 'puedo_resolver', dm or es_dueno_de(p_id, s.personaje_id, yo)) order by s.creado)
        from public.solicitudes_personaje s
       where s.party_id = p_id and s.estado = 'pendiente'
         and (s.usuario = yo or dm or es_dueno_de(p_id, s.personaje_id, yo))), '[]'::jsonb));
end;
$$;

-- ── Pedir, aceptar y asignar ───────────────────────────────────

-- Pide llevar un personaje que ya tiene dueño. Quien pide aún puede no ser miembro: entra como espectador. Una sola
-- solicitud pendiente por persona y personaje. Devuelve su id.
create or replace function public.pedir_personaje(p_id text, p_personaje text, p_nombre text default null)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  yo uuid := auth.uid();
  nueva uuid;
begin
  if yo is null then raise exception 'hace falta una sesión' using errcode = '28000'; end if;
  if not exists (select 1 from public.parties p where p.id = p_id) then raise exception 'no existe esa campaña' using errcode = 'P0002'; end if;
  if coalesce(p_personaje, '') = '' then raise exception 'falta el personaje' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtext('miembros:' || p_id));
  if not exists (select 1 from public.propietarios o where o.party_id = p_id and o.personaje_id = p_personaje) then
    raise exception 'ese personaje no tiene dueño: elígelo directamente' using errcode = '22023';
  end if;
  if es_dueno_de(p_id, p_personaje, yo) then raise exception 'ese personaje ya es tuyo' using errcode = '22023'; end if;

  insert into public.miembros as m (party_id, usuario, rol, nombre)
  values (p_id, yo, 'espectador', nullif(left(trim(p_nombre), 60), ''))
  on conflict (party_id, usuario) do update set nombre = coalesce(excluded.nombre, m.nombre), actualizado = now();

  select s.id into nueva from public.solicitudes_personaje s
   where s.party_id = p_id and s.personaje_id = p_personaje and s.usuario = yo and s.estado = 'pendiente';
  if nueva is null then
    insert into public.solicitudes_personaje (party_id, personaje_id, usuario, nombre)
    values (p_id, p_personaje, yo, nullif(left(trim(p_nombre), 60), ''))
    returning id into nueva;
  end if;
  return nueva;
end;
$$;

-- Acepta o rechaza una solicitud (un DM o un dueño de ese personaje), o la retira quien la hizo. Al aceptar, quien la
-- pidió pasa a ser dueño y a llevar el personaje.
create or replace function public.resolver_solicitud(p_id text, p_solicitud uuid, p_aceptar boolean)
returns void
language plpgsql security definer set search_path = public
as $$
declare
  yo uuid := auth.uid();
  s public.solicitudes_personaje;
begin
  if yo is null then raise exception 'hace falta una sesión' using errcode = '28000'; end if;
  perform pg_advisory_xact_lock(hashtext('miembros:' || p_id));
  select * into s from public.solicitudes_personaje x where x.id = p_solicitud and x.party_id = p_id;
  if s.id is null or s.estado <> 'pendiente' then raise exception 'esa solicitud ya no está pendiente' using errcode = 'P0002'; end if;

  if s.usuario = yo and not p_aceptar then
    update public.solicitudes_personaje set estado = 'retirada', resuelto = now() where id = s.id;
    return;
  end if;
  if not (es_dm_de(p_id, yo) or es_dueno_de(p_id, s.personaje_id, yo)) then
    raise exception 'solo su jugador o un DM pueden responder' using errcode = '42501';
  end if;

  update public.solicitudes_personaje set estado = case when p_aceptar then 'aceptada' else 'rechazada' end, resuelto = now()
   where id = s.id;
  if p_aceptar then
    insert into public.propietarios (party_id, personaje_id, usuario) values (p_id, s.personaje_id, s.usuario) on conflict do nothing;
    update public.miembros set rol = 'jugador', personaje_id = s.personaje_id, actualizado = now()
     where party_id = p_id and usuario = s.usuario;
  end if;
end;
$$;

-- Un DM hace (o deja de hacer) a un miembro dueño de un personaje. Cualquiera puede dejar de serlo de los suyos.
-- Quien deja de ser dueño del personaje que llevaba pasa a espectador.
create or replace function public.asignar_personaje(p_id text, p_personaje text, p_usuario uuid, p_dueno boolean)
returns void
language plpgsql security definer set search_path = public
as $$
declare
  yo uuid := auth.uid();
begin
  if yo is null then raise exception 'hace falta una sesión' using errcode = '28000'; end if;
  perform pg_advisory_xact_lock(hashtext('miembros:' || p_id));
  if not (es_dm_de(p_id, yo) or (p_usuario = yo and not p_dueno)) then
    raise exception 'solo un DM puede asignar personajes' using errcode = '42501';
  end if;
  if not exists (select 1 from public.miembros m where m.party_id = p_id and m.usuario = p_usuario) then
    raise exception 'esa persona no ha entrado en la campaña' using errcode = 'P0002';
  end if;
  if p_dueno then
    insert into public.propietarios (party_id, personaje_id, usuario) values (p_id, p_personaje, p_usuario) on conflict do nothing;
  else
    delete from public.propietarios where party_id = p_id and personaje_id = p_personaje and usuario = p_usuario;
    update public.miembros set rol = 'espectador', personaje_id = null, actualizado = now()
     where party_id = p_id and usuario = p_usuario and rol = 'jugador' and personaje_id = p_personaje and not es_dm;
  end if;
end;
$$;

-- ── Borrar la campaña: solo un DM ─────────────────────────────

-- Si la campaña tiene algún DM apuntado, solo un DM puede borrarla (sin sesión, nadie). Las campañas sin ningún DM
-- apuntado se borran como antes, con el código.
create or replace function public.borrar_party(p_id text)
returns boolean
language plpgsql security definer set search_path = public
as $$
begin
  if exists (select 1 from public.miembros m where m.party_id = p_id and m.es_dm)
     and not es_dm_de(p_id, auth.uid()) then
    raise exception 'solo un DM de la campaña puede borrarla' using errcode = '42501';
  end if;
  delete from public.parties where id = p_id;
  return found;
end;
$$;

revoke all on function public.propiedad_party(text) from public, anon;
revoke all on function public.pedir_personaje(text, text, text) from public, anon;
revoke all on function public.resolver_solicitud(text, uuid, boolean) from public, anon;
revoke all on function public.asignar_personaje(text, text, uuid, boolean) from public, anon;
grant execute on function public.propiedad_party(text) to authenticated;
grant execute on function public.pedir_personaje(text, text, text) to authenticated;
grant execute on function public.resolver_solicitud(text, uuid, boolean) to authenticated;
grant execute on function public.asignar_personaje(text, text, uuid, boolean) to authenticated;

-- Volver atrás:
-- drop function if exists public.propiedad_party(text);
-- drop function if exists public.pedir_personaje(text, text, text);
-- drop function if exists public.resolver_solicitud(text, uuid, boolean);
-- drop function if exists public.asignar_personaje(text, text, uuid, boolean);
-- drop table if exists public.solicitudes_personaje;
-- drop table if exists public.propietarios;
-- (y volver a crear elegir_rol con el cuerpo de 06 y borrar_party con el de 04)
