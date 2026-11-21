-- El estado de cada campaña partido en tablas (docs/vtt/ANALISIS.md, A1.5). Requiere 04, 06 y 07.
--
-- Hasta ahora cada campaña era una fila de `parties` con todo el estado en JSON. Con esto, una campaña «en tablas»
-- guarda cada cosa en su fila, con su versión:
--   e_party (ajustes y reglas; tesoro y su historial), e_personajes, e_objetos, e_biblioteca, e_bestiario,
--   e_registro, e_peticiones, e_records y e_movimientos.
-- Columnas comunes: datos (lo que hay en el Estado), dm (los campos que solo ve el DM), version (de la fila), cambio
-- (la versión de la campaña en la que cambió por última vez, para bajar solo lo nuevo) y orden. Y las que dicen quién
-- la lee: secreto_para (bolsa privada, ficha oculta), para y quien (mensajes privados) y acceso (bestiario).
--
-- La app no toca las tablas: usa estas funciones, que miran quién llama (sesión anónima, 06) y le dan solo lo suyo:
--   · leer_tablas / cambios_tablas: lo que ese miembro puede ver (fila_para, que es acceso.ts escrito en SQL);
--   · aplicar_accion: guarda una acción (domain/acciones.ts) como cambios de filas sueltas, comprobando que quien la
--     hace es miembro, que le toca (dueño del personaje o DM) y la versión de cada fila que toca. Una acción ya
--     guardada (reintento tras perder la respuesta) no se guarda dos veces;
--   · pasar_a_tablas / volver_a_fila: pasan una campaña a tablas (con copia en `respaldos`) o la devuelven a una fila.
--
-- Despliegue en fases (como 04/05):
--   1. Este fichero. Es aditivo: ninguna campaña cambia hasta que se pasa a tablas, y las que no se pasan siguen con
--      leer_party/guardar_party como siempre.
--   2. Cliente nuevo: abre en tablas las campañas que lo están, crea las nuevas ya en tablas y sigue con la fila en
--      las demás.
--   3. Pasar las campañas de antes (pasar_a_tablas), cuando todos los navegadores tengan el cliente nuevo: un
--      navegador viejo puede seguir viéndola (leer_party la monta desde las tablas), pero al guardar se le dice que
--      recargue la página.
--   4. Más adelante (otro fichero): cerrar leer_party/guardar_party para las campañas en tablas y borrar la columna
--      estado de las que ya no la usan. Mientras leer_party siga abierto, lo secreto aún se puede leer por ahí.
--
-- Se puede ejecutar varias veces. Volver atrás: al final.

-- ── Tablas ─────────────────────────────────────────────────────

alter table public.parties add column if not exists en_tablas boolean not null default false;

-- Copias del estado entero antes de pasarlo a tablas (o de devolverlo), por si hay que deshacer
create table if not exists public.respaldos (
  id bigserial primary key,
  party_id text not null,
  version bigint,
  estado jsonb not null,
  motivo text not null,
  creado timestamptz not null default now()
);
alter table public.respaldos enable row level security;

do $$
declare
  t text;
begin
  foreach t in array array['party', 'personajes', 'objetos', 'biblioteca', 'bestiario', 'registro', 'peticiones', 'records', 'movimientos'] loop
    execute format($f$
      create table if not exists public.%I (
        party_id text not null references public.parties (id) on delete cascade,
        id text not null,
        datos jsonb not null,
        dm jsonb,
        version integer not null default 1,
        cambio bigint not null,
        orden double precision,
        secreto_para text,
        para text,
        quien text,
        acceso text check (acceso is null or acceso in ('ninguno', 'limitado', 'observador', 'dueno')),
        primary key (party_id, id)
      )$f$, 'e_' || t);
    execute format('create index if not exists %I on public.%I (party_id, cambio)', 'e_' || t || '_cambio', 'e_' || t);
    -- Sin políticas: la clave pública no las lee ni las toca; solo las funciones de abajo
    execute format('alter table public.%I enable row level security', 'e_' || t);
  end loop;
end $$;

-- Lo que se ha borrado, para que los demás lo quiten al bajar lo nuevo
create table if not exists public.e_borrados (
  party_id text not null references public.parties (id) on delete cascade,
  tabla text not null,
  id text not null,
  cambio bigint not null,
  primary key (party_id, tabla, id)
);
create index if not exists e_borrados_cambio on public.e_borrados (party_id, cambio);
alter table public.e_borrados enable row level security;

-- Las acciones ya guardadas (para no guardar dos veces la misma) y quién las hizo
create table if not exists public.e_acciones (
  party_id text not null references public.parties (id) on delete cascade,
  id text not null,
  tipo text not null,
  usuario uuid,
  creado timestamptz not null default now(),
  primary key (party_id, id)
);
alter table public.e_acciones enable row level security;

-- ── Quién ve qué (lo mismo que src/domain/acceso.ts) ───────────

create or replace function public.tablas_nombres()
returns text[] language sql immutable
as $$ select array['party', 'personajes', 'objetos', 'biblioteca', 'bestiario', 'registro', 'peticiones', 'records', 'movimientos'] $$;

-- Campos por tabla: los que ve quien tiene acceso limitado y los que solo ve el DM (CAMPOS_LIMITADOS y CAMPOS_DM)
create or replace function public.tablas_campos(p_tipo text, p_tabla text)
returns text[] language sql immutable
as $$
  select c.campos from (values
    ('limitado', 'bestiario', array['id', 'nombre', 'imagenUrl', 'actitud', 'tipo', 'tamano', 'acceso', 'creada', 'actualizada']),
    ('limitado', 'biblioteca', array['id', 'ocultaPara', 'creada', 'actualizada']),
    ('dm', 'personajes', array['notasDm']),
    ('dm', 'bestiario', array['notasDm'])
  ) as c(tipo, tabla, campos)
  where c.tipo = p_tipo and c.tabla = p_tabla
$$;

-- El nivel de acceso de quien lee sobre una fila (nivelFila en acceso.ts)
create or replace function public.nivel_fila(p_tabla text, p_secreto text, p_para text, p_quien text, p_acceso text, p_es_dm boolean, p_pjs text[])
returns text language sql immutable
as $$
  select case p_tabla
    when 'objetos' then case when p_secreto is null or p_secreto = any (p_pjs) then 'dueno' else 'ninguno' end
    when 'biblioteca' then case when p_secreto is null or p_secreto = any (p_pjs) then 'observador' else 'limitado' end
    when 'registro' then case
      when p_para is null then 'observador'
      when p_para = any (p_pjs) or p_quien = any (p_pjs) then 'observador'
      when p_es_dm and (p_para = 'dm' or p_quien = 'dm') then 'observador'
      else 'ninguno' end
    when 'bestiario' then case
      when p_es_dm then 'dueno'
      when p_acceso = 'ninguno' then 'ninguno'
      when p_acceso = 'limitado' then 'limitado'
      else 'observador' end
    else 'observador'
  end
$$;

-- La fila tal como la recibe quien lee (filaPara en acceso.ts), o null si no la ve
create or replace function public.fila_para(p_tabla text, p_id text, p_datos jsonb, p_dm jsonb, p_version integer, p_orden double precision,
  p_secreto text, p_para text, p_quien text, p_acceso text, p_es_dm boolean, p_pjs text[])
returns jsonb language plpgsql immutable
as $$
declare
  nivel text := public.nivel_fila(p_tabla, p_secreto, p_para, p_quien, p_acceso, p_es_dm, p_pjs);
  d jsonb := p_datos;
begin
  if nivel = 'ninguno' then return null; end if;
  if nivel = 'limitado' then
    select coalesce(jsonb_object_agg(k, v), '{}'::jsonb) into d from jsonb_each(p_datos) e(k, v) where k = any (public.tablas_campos('limitado', p_tabla));
  end if;
  if p_es_dm and p_dm is not null and nivel <> 'limitado' then d := d || p_dm; end if;
  return jsonb_build_object('t', p_tabla, 'id', p_id, 'v', p_version, 'd', d, 'o', p_orden, 's', p_secreto, 'para', p_para, 'quien', p_quien, 'acceso', p_acceso);
end;
$$;

-- Quién llama: si es miembro, si tiene el permiso de DM, su rol y los personajes que lleva o son suyos
create or replace function public.lector_de(p_id text, out miembro boolean, out es_dm boolean, out rol text, out pjs text[])
language plpgsql stable security definer set search_path = public
as $$
declare
  m public.miembros%rowtype;
begin
  select * into m from public.miembros x where x.party_id = p_id and x.usuario = auth.uid();
  miembro := found;
  es_dm := coalesce(m.es_dm, false);
  rol := m.rol;
  select coalesce(array_agg(o.personaje_id), '{}') into pjs from public.propietarios o where o.party_id = p_id and o.usuario = auth.uid();
  if m.rol = 'jugador' and m.personaje_id is not null and not m.personaje_id = any (pjs) then pjs := pjs || m.personaje_id; end if;
end;
$$;

-- Las filas de la campaña cambiadas después de `p_desde` que ve quien llama, y las que tiene que quitar: las borradas
-- y las que han dejado de ser para él (una bolsa que se ha hecho privada)
create or replace function public.filas_desde(p_id text, p_desde bigint)
returns jsonb language plpgsql stable security definer set search_path = public
as $$
declare
  l record;
  t text;
  filas jsonb := '[]';
  borradas jsonb := '[]';
  r record;
begin
  select * into l from public.lector_de(p_id);
  foreach t in array public.tablas_nombres() loop
    for r in execute format(
      'select x.id, public.fila_para(%L, x.id, x.datos, x.dm, x.version, x.orden, x.secreto_para, x.para, x.quien, x.acceso, $2, $3) as f
         from public.%I x where x.party_id = $1 and x.cambio > $4', t, 'e_' || t)
      using p_id, l.es_dm, l.pjs, p_desde
    loop
      if r.f is null then
        if p_desde > 0 then borradas := borradas || jsonb_build_object('t', t, 'id', r.id); end if;
      else
        filas := filas || r.f;
      end if;
    end loop;
  end loop;
  if p_desde > 0 then
    select borradas || coalesce(jsonb_agg(jsonb_build_object('t', b.tabla, 'id', b.id)), '[]') into borradas
      from public.e_borrados b where b.party_id = p_id and b.cambio > p_desde;
  end if;
  return jsonb_build_object('filas', filas, 'borradas', borradas);
end;
$$;

-- ── Leer ───────────────────────────────────────────────────────

-- Toda la campaña tal como la ve quien llama. {en_tablas: false} si la campaña sigue en una fila; null si no existe.
create or replace function public.leer_tablas(p_id text)
returns jsonb language plpgsql stable security definer set search_path = public
as $$
declare
  p public.parties%rowtype;
begin
  select * into p from public.parties x where x.id = p_id;
  if not found then return null; end if;
  if not p.en_tablas then return jsonb_build_object('en_tablas', false); end if;
  return jsonb_build_object('en_tablas', true, 'version', p.version) || public.filas_desde(p_id, 0);
end;
$$;

-- Lo que ha cambiado desde la versión `p_desde` de la campaña, tal como lo ve quien llama.
create or replace function public.cambios_tablas(p_id text, p_desde bigint)
returns jsonb language plpgsql stable security definer set search_path = public
as $$
declare
  v bigint;
begin
  select x.version into v from public.parties x where x.id = p_id and x.en_tablas;
  if v is null then return null; end if;
  if v <= p_desde then return jsonb_build_object('version', v, 'filas', '[]'::jsonb, 'borradas', '[]'::jsonb); end if;
  return jsonb_build_object('version', v) || public.filas_desde(p_id, p_desde);
end;
$$;

-- La campaña entera como una fila de las de antes (para leer_party, los respaldos y la pantalla de inicio). Sin filtrar.
create or replace function public.estado_de_tablas(p_id text)
returns jsonb language sql stable security definer set search_path = public
as $$
  select jsonb_build_object(
    'version', aj.datos -> 'version',
    'party', (coalesce(aj.datos, '{}') - 'version') || jsonb_build_object('tesoro', coalesce(te.datos -> 'tesoro', '{"pp":0,"po":0,"pe":0,"pa":0,"pc":0}')),
    'registroMonedas', coalesce(te.datos -> 'registroMonedas', '[]'),
    'personajes', coalesce((select jsonb_agg(x.datos || coalesce(x.dm, '{}') order by x.orden, x.id) from public.e_personajes x where x.party_id = p_id), '[]'),
    'objetos', coalesce((select jsonb_agg(x.datos order by x.orden, x.id) from public.e_objetos x where x.party_id = p_id), '[]'),
    'biblioteca', coalesce((select jsonb_agg(x.datos order by x.orden, x.id) from public.e_biblioteca x where x.party_id = p_id), '[]'),
    'bestiario', coalesce((select jsonb_agg(x.datos || coalesce(x.dm, '{}') order by x.orden, x.id) from public.e_bestiario x where x.party_id = p_id), '[]'),
    'registro', coalesce((select jsonb_agg(y.datos order by (y.datos ->> 'fecha')::bigint desc, y.id) from (
      select x.* from public.e_registro x where x.party_id = p_id order by (x.datos ->> 'fecha')::bigint desc limit 150) y), '[]'),
    'peticiones', coalesce((select jsonb_agg(y.datos order by (y.datos ->> 'fecha')::bigint desc, y.id) from (
      select x.* from public.e_peticiones x where x.party_id = p_id order by (x.datos ->> 'fecha')::bigint desc limit 60) y), '[]'),
    'movimientos', coalesce((select jsonb_agg(y.datos order by (y.datos ->> 'fecha')::bigint desc, y.id) from (
      select x.* from public.e_movimientos x where x.party_id = p_id order by (x.datos ->> 'fecha')::bigint desc limit 200) y), '[]'),
    'records', coalesce((select jsonb_object_agg(x.id, x.datos) from public.e_records x where x.party_id = p_id), '{}')
  )
  from (select 1) uno
  left join public.e_party aj on aj.party_id = p_id and aj.id = 'ajustes'
  left join public.e_party te on te.party_id = p_id and te.id = 'tesoro'
$$;

-- ── Guardar una acción ─────────────────────────────────────────

-- Acciones que cambian por regla a personajes y objetos que no son de quien las hace (daño, efectos, descansos de
-- toda la party, conjuros sobre otros…). En el resto, un jugador solo toca lo suyo y lo del alijo.
create or replace function public.tablas_tocan_otros()
returns text[] language sql immutable
as $$ select array['cambiar-pv', 'pv-temporales', 'aplicar-efecto', 'editar-efecto', 'quitar-efecto', 'terminar-concentracion',
  'pasar-tiempo', 'descansar', 'lanzar-hechizo', 'dano-conjuro', 'usar-rasgo', 'usar-objeto', 'saciedad', 'monedas', 'condiciones',
  'agotamiento', 'salvacion-muerte', 'marcar-muerte', 'comer', 'confirmar-impacto'] $$;

-- Guarda los cambios de filas de una acción. p_accion: {id, tipo}. p_cambios: [{t, id, v (versión esperada, null si es
-- nueva), set, unset, borrar, o, s, para, quien, acceso}]. Devuelve {ok: true, version, filas: [{t, id, v}]},
-- {ok: true, ya: true} si esa acción ya estaba guardada, o {ok: false, conflicto: true, version} si alguna fila ha
-- cambiado (el navegador baja lo nuevo y repite la acción encima). Sin permiso: error 42501 con el motivo.
create or replace function public.aplicar_accion(p_id text, p_accion jsonb, p_cambios jsonb)
returns jsonb language plpgsql security definer set search_path = public
as $$
declare
  yo uuid := auth.uid();
  l record;
  tipo text := p_accion ->> 'tipo';
  aid text := p_accion ->> 'id';
  como_dm boolean;
  c jsonb;
  t text;
  fid text;
  cur record;
  nueva bigint;
  conflicto boolean := false;
  resultado jsonb := '[]';
  set_d jsonb;
  set_dm jsonb;
  campos_dm text[];
  quita text[];
  acceso_nuevo text;
  vnueva integer;
begin
  if yo is null then raise exception 'hace falta una sesión' using errcode = '28000'; end if;
  if aid is null or tipo is null or jsonb_typeof(p_cambios) <> 'array' then raise exception 'acción no válida' using errcode = '22023'; end if;
  -- Una campaña, un cambio a la vez: así la versión de la campaña y la de cada fila no se pisan
  perform pg_advisory_xact_lock(hashtext('tablas:' || p_id));
  if not exists (select 1 from public.parties x where x.id = p_id and x.en_tablas) then
    raise exception 'esa campaña no está guardada en tablas' using errcode = 'P0002';
  end if;
  if exists (select 1 from public.e_acciones a where a.party_id = p_id and a.id = aid) then
    return jsonb_build_object('ok', true, 'ya', true, 'version', (select x.version from public.parties x where x.id = p_id));
  end if;

  select * into l from public.lector_de(p_id);
  como_dm := l.es_dm and l.rol = 'dm';
  if not l.miembro then
    -- Quien entra sin haber dicho quién es solo puede crear su propio personaje (con su equipo, que puede poner al día
    -- fichas de la biblioteca que ya existían)
    if tipo <> 'cambiar-ficha' or exists (select 1 from jsonb_array_elements(p_cambios) x
        where (x -> 'v' <> 'null'::jsonb and x ->> 't' <> 'biblioteca') or x ? 'borrar'
           or not (x ->> 't') = any (array['personajes', 'objetos', 'biblioteca', 'records'])) then
      raise exception 'Elige quién eres para poder cambiar cosas' using errcode = '42501';
    end if;
  elsif l.rol = 'espectador' then
    raise exception 'Modo espectador: solo puedes mirar' using errcode = '42501';
  end if;

  -- Primera vuelta: versiones y permisos de cada fila
  for c in select * from jsonb_array_elements(p_cambios) loop
    t := c ->> 't';
    fid := c ->> 'id';
    if t is null or fid is null or not t = any (public.tablas_nombres()) then raise exception 'fila no válida' using errcode = '22023'; end if;
    execute format('select x.version, x.datos, x.secreto_para, x.acceso from public.%I x where x.party_id = $1 and x.id = $2 for update', 'e_' || t)
      into cur using p_id, fid;
    if c -> 'v' is null or c -> 'v' = 'null'::jsonb then
      if cur.version is not null then conflicto := true; end if;
    elsif cur.version is null or cur.version <> (c ->> 'v')::integer then
      conflicto := true;
    end if;
    -- El DM puede todo; crear filas, cualquiera que juegue (salvo los ajustes de la campaña)
    continue when como_dm or (cur.version is null and not (t = 'party' and fid = 'ajustes'));

    if t = 'party' and fid = 'ajustes' then
      raise exception 'Solo el DM cambia los ajustes de la campaña' using errcode = '42501';
    elsif t = 'registro' and c ? 'borrar' then
      raise exception 'Solo el DM vacía el registro' using errcode = '42501';
    elsif t = 'bestiario' and coalesce(cur.acceso, 'observador') <> 'observador' then
      raise exception 'Esa criatura solo la cambia el DM' using errcode = '42501';
    elsif t = 'personajes' and not fid = any (l.pjs) and (c ? 'borrar' or not tipo = any (public.tablas_tocan_otros())) then
      raise exception 'Ese personaje no es tuyo: solo lo cambia su jugador' using errcode = '42501';
    elsif t = 'objetos' then
      if cur.secreto_para is not null and not cur.secreto_para = any (l.pjs) then
        raise exception 'Eso está en una bolsa privada de otro jugador' using errcode = '42501';
      end if;
      if cur.datos -> 'propietario' ->> 'tipo' = 'personaje' and not (cur.datos -> 'propietario' ->> 'id') = any (l.pjs)
          and not tipo = any (public.tablas_tocan_otros() || array['resolver-peticion']) then
        raise exception 'Ese objeto es de otro personaje: pídeselo' using errcode = '42501';
      end if;
    end if;
  end loop;

  if conflicto then
    return jsonb_build_object('ok', false, 'conflicto', true, 'version', (select x.version from public.parties x where x.id = p_id));
  end if;

  update public.parties x set version = x.version + 1, actualizado = now() where x.id = p_id returning x.version into nueva;

  -- Segunda vuelta: escribir
  for c in select * from jsonb_array_elements(p_cambios) loop
    t := c ->> 't';
    fid := c ->> 'id';
    if c ? 'borrar' then
      execute format('delete from public.%I x where x.party_id = $1 and x.id = $2', 'e_' || t) using p_id, fid;
      insert into public.e_borrados (party_id, tabla, id, cambio) values (p_id, t, fid, nueva)
        on conflict (party_id, tabla, id) do update set cambio = excluded.cambio;
      continue;
    end if;
    -- Los campos del DM van aparte; los que mande un jugador, ni se guardan
    campos_dm := coalesce(public.tablas_campos('dm', t), '{}');
    set_d := coalesce(c -> 'set', '{}') - campos_dm;
    set_dm := case when como_dm then (select jsonb_object_agg(k, v) from jsonb_each(coalesce(c -> 'set', '{}')) e(k, v) where k = any (campos_dm)) end;
    quita := coalesce(array(select jsonb_array_elements_text(c -> 'unset')), '{}');
    -- El acceso de una criatura lo decide el DM; la que crea un jugador está a la vista
    acceso_nuevo := case when t <> 'bestiario' then null when como_dm then coalesce(c ->> 'acceso', 'observador') else 'observador' end;
    execute format($f$
      insert into public.%I as x (party_id, id, datos, dm, version, cambio, orden, secreto_para, para, quien, acceso)
      values ($1, $2, $3, $4, 1, $5, ($6 ->> 'o')::double precision, $6 ->> 's', $6 ->> 'para', $6 ->> 'quien', $9)
      on conflict (party_id, id) do update set
        datos = (x.datos || $3) - $7,
        dm = case when $8 then nullif((coalesce(x.dm, '{}') || coalesce($4, '{}')) - $7, '{}'::jsonb) else x.dm end,
        version = x.version + 1,
        cambio = $5,
        orden = case when $6 ? 'o' then ($6 ->> 'o')::double precision else x.orden end,
        secreto_para = case when $6 ? 's' then $6 ->> 's' else x.secreto_para end,
        para = case when $6 ? 'para' then $6 ->> 'para' else x.para end,
        quien = case when $6 ? 'quien' then $6 ->> 'quien' else x.quien end,
        acceso = case when $8 and $6 ? 'acceso' then $6 ->> 'acceso' else x.acceso end
      returning x.version$f$, 'e_' || t)
      into vnueva using p_id, fid, set_d, set_dm, nueva, c, quita, como_dm, acceso_nuevo;
    delete from public.e_borrados b where b.party_id = p_id and b.tabla = t and b.id = fid;
    resultado := resultado || jsonb_build_object('t', t, 'id', fid, 'v', vnueva);
  end loop;

  insert into public.e_acciones (party_id, id, tipo, usuario) values (p_id, aid, tipo, yo);

  -- Los historiales se recortan de vez en cuando (la app enseña los últimos; aquí se guardan algunos más)
  if random() < 0.05 then
    delete from public.e_registro x where x.party_id = p_id and x.id not in (
      select y.id from public.e_registro y where y.party_id = p_id order by (y.datos ->> 'fecha')::bigint desc limit 300);
    delete from public.e_movimientos x where x.party_id = p_id and x.id not in (
      select y.id from public.e_movimientos y where y.party_id = p_id order by (y.datos ->> 'fecha')::bigint desc limit 300);
    delete from public.e_acciones x where x.party_id = p_id and x.creado < now() - interval '30 days';
  end if;

  return jsonb_build_object('ok', true, 'version', nueva, 'filas', resultado);
end;
$$;

-- ── Pasar una campaña a tablas y volver ────────────────────────

-- Reparte el estado de la fila en las tablas (lo mismo que repartir en src/domain/tablas.ts). Lo puede hacer un DM de
-- la campaña desde la app, o quien administra desde el SQL Editor (sin sesión). Antes guarda una copia en `respaldos`.
create or replace function public.pasar_a_tablas(p_id text)
returns boolean language plpgsql security definer set search_path = public
as $$
declare
  p public.parties%rowtype;
  e jsonb;
  v bigint;
  t text;
begin
  if auth.uid() is not null and not public.es_dm_de(p_id, auth.uid())
      and exists (select 1 from public.miembros d where d.party_id = p_id and d.es_dm) then
    raise exception 'solo un DM puede pasar la campaña a tablas' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtext('tablas:' || p_id));
  select * into p from public.parties x where x.id = p_id for update;
  if not found then raise exception 'no existe esa campaña' using errcode = 'P0002'; end if;
  if p.en_tablas then return false; end if;
  insert into public.respaldos (party_id, version, estado, motivo) values (p_id, p.version, p.estado, 'antes de pasar a tablas');
  e := p.estado;
  v := p.version;
  foreach t in array public.tablas_nombres() loop
    execute format('delete from public.%I where party_id = $1', 'e_' || t) using p_id;
  end loop;
  delete from public.e_borrados b where b.party_id = p_id;

  insert into public.e_party (party_id, id, datos, cambio) values
    (p_id, 'ajustes', (coalesce(e -> 'party', '{}') - 'tesoro') || jsonb_build_object('version', e -> 'version'), v),
    (p_id, 'tesoro', jsonb_build_object('tesoro', coalesce(e -> 'party' -> 'tesoro', '{"pp":0,"po":0,"pe":0,"pa":0,"pc":0}'), 'registroMonedas', coalesce(e -> 'registroMonedas', '[]')), v);
  insert into public.e_personajes (party_id, id, datos, dm, cambio, orden)
    select p_id, x ->> 'id', x - 'notasDm', case when x ? 'notasDm' then jsonb_build_object('notasDm', x -> 'notasDm') end, v, n - 1
      from jsonb_array_elements(coalesce(e -> 'personajes', '[]')) with ordinality as a(x, n) on conflict do nothing;
  insert into public.e_objetos (party_id, id, datos, cambio, orden, secreto_para)
    select p_id, x ->> 'id', x, v, n - 1,
      (select b ->> 'privadaPara' from jsonb_array_elements(e -> 'objetos') b where b ->> 'id' = x ->> 'dentroDe' limit 1)
      from jsonb_array_elements(coalesce(e -> 'objetos', '[]')) with ordinality as a(x, n) on conflict do nothing;
  insert into public.e_biblioteca (party_id, id, datos, cambio, orden, secreto_para)
    select p_id, x ->> 'id', x, v, n - 1, x ->> 'ocultaPara'
      from jsonb_array_elements(coalesce(e -> 'biblioteca', '[]')) with ordinality as a(x, n) on conflict do nothing;
  insert into public.e_bestiario (party_id, id, datos, dm, cambio, orden, acceso)
    select p_id, x ->> 'id', x - 'notasDm', case when x ? 'notasDm' then jsonb_build_object('notasDm', x -> 'notasDm') end, v, n - 1,
      coalesce(x ->> 'acceso', 'observador')
      from jsonb_array_elements(coalesce(e -> 'bestiario', '[]')) with ordinality as a(x, n) on conflict do nothing;
  insert into public.e_registro (party_id, id, datos, cambio, para, quien)
    select p_id, x ->> 'id', x, v, case when x ->> 'tipo' = 'mensaje' then x ->> 'para' end, x ->> 'quien'
      from jsonb_array_elements(coalesce(e -> 'registro', '[]')) x on conflict do nothing;
  insert into public.e_peticiones (party_id, id, datos, cambio)
    select p_id, x ->> 'id', x, v from jsonb_array_elements(coalesce(e -> 'peticiones', '[]')) x on conflict do nothing;
  insert into public.e_movimientos (party_id, id, datos, cambio)
    select p_id, x ->> 'id', x, v from jsonb_array_elements(coalesce(e -> 'movimientos', '[]')) x where x ->> 'id' is not null on conflict do nothing;
  insert into public.e_records (party_id, id, datos, cambio)
    select p_id, r.k, r.x, v from jsonb_each(coalesce(e -> 'records', '{}')) r(k, x) on conflict do nothing;

  update public.parties x set en_tablas = true where x.id = p_id;
  return true;
end;
$$;

-- Devuelve una campaña de tablas a una sola fila (volver atrás una campaña). Solo desde el SQL Editor.
create or replace function public.volver_a_fila(p_id text)
returns boolean language plpgsql security definer set search_path = public
as $$
declare
  e jsonb;
  t text;
begin
  perform pg_advisory_xact_lock(hashtext('tablas:' || p_id));
  if not exists (select 1 from public.parties x where x.id = p_id and x.en_tablas) then return false; end if;
  e := public.estado_de_tablas(p_id);
  insert into public.respaldos (party_id, version, estado, motivo)
    select p_id, x.version, e, 'al volver a una fila' from public.parties x where x.id = p_id;
  update public.parties x set estado = e, en_tablas = false, version = x.version + 1, actualizado = now() where x.id = p_id;
  foreach t in array public.tablas_nombres() loop
    execute format('delete from public.%I where party_id = $1', 'e_' || t) using p_id;
  end loop;
  delete from public.e_borrados b where b.party_id = p_id;
  delete from public.e_acciones a where a.party_id = p_id;
  return true;
end;
$$;

-- Cuáles de esas imágenes (nombres de archivo) usa todavía la campaña, para no borrar las que están en filas que
-- quien limpia no ve. No dice nada más.
create or replace function public.imagenes_usadas(p_id text, p_nombres text[])
returns text[] language plpgsql stable security definer set search_path = public
as $$
declare
  todo text := public.estado_de_tablas(p_id)::text;
begin
  if cardinality(p_nombres) > 1000 then raise exception 'demasiados nombres' using errcode = '54000'; end if;
  return array(select n from unnest(p_nombres) n where position(n in todo) > 0);
end;
$$;

-- ── Las funciones de antes, con las campañas en tablas ─────────

-- Un navegador viejo puede seguir viendo una campaña en tablas (montada entera, como antes)…
create or replace function public.leer_party(p_id text)
returns table (estado jsonb, version bigint, actualizado timestamptz)
language sql security definer set search_path = public stable
as $$
  select case when p.en_tablas then public.estado_de_tablas(p.id) else p.estado end, p.version, p.actualizado
    from public.parties p where p.id = p_id;
$$;

-- …pero no guardarla entera: se le pide que recargue (los navegadores con A1.8 enseñan este motivo).
create or replace function public.guardar_party(p_id text, p_version bigint, p_estado jsonb)
returns bigint language plpgsql security definer set search_path = public
as $$
declare
  nueva bigint;
begin
  if p_estado is null or jsonb_typeof(p_estado) <> 'object' then
    raise exception 'estado no válido' using errcode = '22023';
  end if;
  if exists (select 1 from public.parties x where x.id = p_id and x.en_tablas) then
    raise exception 'hay una versión nueva del Cofre: recarga la página para seguir guardando' using errcode = 'P0001';
  end if;
  update public.parties p
     set estado = p_estado, version = p.version + 1, actualizado = now()
   where p.id = p_id and p.version = p_version
  returning p.version into nueva;
  return nueva;
end;
$$;

create or replace function public.resumen_parties(p_ids text[])
returns table (id text, actualizado timestamptz, party jsonb, personajes jsonb)
language plpgsql security definer set search_path = public stable
as $$
begin
  if p_ids is null then return; end if;
  if cardinality(p_ids) > 50 then raise exception 'demasiados códigos' using errcode = '54000'; end if;
  return query
    select p.id, p.actualizado,
      case when p.en_tablas then public.estado_de_tablas(p.id) -> 'party' else p.estado -> 'party' end,
      case when p.en_tablas then public.estado_de_tablas(p.id) -> 'personajes' else p.estado -> 'personajes' end
      from public.parties p
     where p.id = any (p_ids)
     order by p.actualizado desc;
end;
$$;

-- ── Permisos de las funciones ──────────────────────────────────

revoke all on function public.tablas_nombres() from public, anon, authenticated;
revoke all on function public.tablas_campos(text, text) from public, anon, authenticated;
revoke all on function public.nivel_fila(text, text, text, text, text, boolean, text[]) from public, anon, authenticated;
revoke all on function public.fila_para(text, text, jsonb, jsonb, integer, double precision, text, text, text, text, boolean, text[]) from public, anon, authenticated;
revoke all on function public.lector_de(text) from public, anon, authenticated;
revoke all on function public.filas_desde(text, bigint) from public, anon, authenticated;
revoke all on function public.estado_de_tablas(text) from public, anon, authenticated;
revoke all on function public.tablas_tocan_otros() from public, anon, authenticated;
revoke all on function public.volver_a_fila(text) from public, anon, authenticated;
revoke all on function public.leer_tablas(text) from public, anon;
revoke all on function public.cambios_tablas(text, bigint) from public, anon;
revoke all on function public.aplicar_accion(text, jsonb, jsonb) from public, anon;
revoke all on function public.pasar_a_tablas(text) from public, anon;
revoke all on function public.imagenes_usadas(text, text[]) from public, anon;
grant execute on function public.leer_tablas(text) to authenticated;
grant execute on function public.cambios_tablas(text, bigint) to authenticated;
grant execute on function public.aplicar_accion(text, jsonb, jsonb) to authenticated;
grant execute on function public.pasar_a_tablas(text) to authenticated;
grant execute on function public.imagenes_usadas(text, text[]) to authenticated;
-- Las de 04 redefinidas aquí mantienen sus permisos (create or replace no los toca)

-- Volver atrás (en este orden):
--   1. Cada campaña en tablas, a su fila:  select public.volver_a_fila(id) from public.parties where en_tablas;
--   2. Las de 04 con su cuerpo de antes: vuelve a ejecutar 04-funciones-por-codigo.sql (leer_party, guardar_party,
--      resumen_parties) y después 06 y 07 (crear_party, borrar_party y los permisos para `authenticated`).
--   3. drop function if exists public.leer_tablas(text), public.cambios_tablas(text, bigint),
--        public.aplicar_accion(text, jsonb, jsonb), public.pasar_a_tablas(text), public.volver_a_fila(text),
--        public.imagenes_usadas(text, text[]), public.estado_de_tablas(text), public.filas_desde(text, bigint),
--        public.lector_de(text), public.fila_para(text, text, jsonb, jsonb, integer, double precision, text, text, text, text, boolean, text[]),
--        public.nivel_fila(text, text, text, text, text, boolean, text[]), public.tablas_campos(text, text),
--        public.tablas_nombres(), public.tablas_tocan_otros();
--   4. drop table if exists public.e_party, public.e_personajes, public.e_objetos, public.e_biblioteca, public.e_bestiario,
--        public.e_registro, public.e_peticiones, public.e_records, public.e_movimientos, public.e_borrados, public.e_acciones;
--      alter table public.parties drop column if exists en_tablas;
--   (La tabla `respaldos` se puede dejar: son copias.)
