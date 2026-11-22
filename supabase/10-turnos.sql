-- 10 · Iniciativa y turnos (docs/vtt/ANALISIS.md, A3.2 y A3.3). Requiere 08-tablas.sql y 09-instancias.sql.
--
-- El combate en marcha (el orden de iniciativa, la ronda y a quién le toca; domain/iniciativa.ts) va en una fila más de
-- e_party, con id «encuentro». No hace falta tabla nueva. La ven todos; la cambia el DM, salvo dos cosas que puede
-- hacer un jugador (turnos_permitidos):
--   · «terminar-turno»: si le toca a uno de sus personajes, pasa el turno (en el encuentro solo cambian `turno`,
--     `ronda`, `turnoDesde`, `avisos` e `inicios`). Al pasar el turno acaban efectos y condiciones de otros y, al dar la vuelta,
--     pasa una ronda para todos (domain/turnos.ts, A3.4): por eso «terminar-turno» entra en tablas_tocan_otros;
--   · «iniciativa»: tirar o fijar la iniciativa de sus personajes (en `orden` solo cambian los puestos de ellos; si aún
--     no hay encuentro, lo crea sin empezar).
-- Ni crearla de otra forma, ni borrarla (terminar el combate), ni empezar ni pasar los turnos de otros.
--
-- Además, al pasar a tablas una campaña, una tirada pedida «solo para el DM» (A3.6) queda como un mensaje privado al
-- DM (columna `para`): no les llega a los jugadores.
--
-- Solo añade turnos_permitidos y vuelve a declarar las funciones que cambian: tablas_tocan_otros (de 08, con
-- «terminar-turno»), estado_de_tablas, aplicar_accion y pasar_a_tablas (de 09), copiadas con estos cambios. A partir de aquí, la versión vigente de esas tres es la de este
-- archivo. Se puede aplicar varias veces.

-- Las acciones con las que un jugador cambia personajes de otros y criaturas del combate (la de 08 y «terminar-turno»)
create or replace function public.tablas_tocan_otros()
returns text[] language sql immutable
as $$ select array['cambiar-pv', 'pv-temporales', 'aplicar-efecto', 'editar-efecto', 'quitar-efecto', 'terminar-concentracion',
  'pasar-tiempo', 'descansar', 'lanzar-hechizo', 'dano-conjuro', 'usar-rasgo', 'usar-objeto', 'saciedad', 'monedas', 'condiciones',
  'agotamiento', 'salvacion-muerte', 'marcar-muerte', 'comer', 'confirmar-impacto', 'terminar-turno'] $$;

-- ¿Puede un jugador (no DM) hacer este cambio en la fila del encuentro? p_antes: sus datos (null si aún no existe);
-- p_cambio: el cambio de fila que manda el navegador ({set, unset, borrar…}); p_pjs: sus personajes.
create or replace function public.turnos_permitidos(p_tipo text, p_antes jsonb, p_cambio jsonb, p_pjs text[])
returns boolean language sql immutable
as $$
  select case
    when p_cambio ? 'borrar' or jsonb_array_length(coalesce(p_cambio -> 'unset', '[]')) > 0 then false
    -- Terminar su turno: le tocaba a uno de sus personajes y solo cambian el turno, la ronda, cuándo empezó y los avisos
    when p_tipo = 'terminar-turno' then
      p_antes is not null and coalesce(p_antes ->> 'turno' = any (p_pjs), false)
      and not exists (select 1 from jsonb_object_keys(coalesce(p_cambio -> 'set', '{}')) k where k not in ('turno', 'ronda', 'turnoDesde', 'avisos', 'inicios'))
    -- Su iniciativa: en el orden solo cambian los puestos de sus personajes. Si el encuentro no existía, lo crea sin empezar
    when p_tipo = 'iniciativa' then
      case when p_antes is null
        then (coalesce(p_cambio -> 'set', '{}') - 'orden') = '{"activo": false, "ronda": 0, "turno": null}'::jsonb
        else not exists (select 1 from jsonb_object_keys(coalesce(p_cambio -> 'set', '{}')) k where k <> 'orden')
      end
      and jsonb_typeof(coalesce(p_cambio -> 'set' -> 'orden', p_antes -> 'orden', '[]')) = 'array'
      and (select coalesce(jsonb_agg(x order by n), '[]') from jsonb_array_elements(coalesce(p_cambio -> 'set' -> 'orden', p_antes -> 'orden', '[]')) with ordinality a(x, n)
             where not coalesce(x ->> 'id' = any (p_pjs), false))
        = (select coalesce(jsonb_agg(x order by n), '[]') from jsonb_array_elements(coalesce(p_antes -> 'orden', '[]')) with ordinality a(x, n)
             where not coalesce(x ->> 'id' = any (p_pjs), false))
    else false
  end
$$;

create or replace function public.estado_de_tablas(p_id text)
returns jsonb language sql stable security definer set search_path = public
as $$
  select (jsonb_build_object(
    'version', aj.datos -> 'version',
    'party', (coalesce(aj.datos, '{}') - 'version') || jsonb_build_object('tesoro', coalesce(te.datos -> 'tesoro', '{"pp":0,"po":0,"pe":0,"pa":0,"pc":0}')),
    'registroMonedas', coalesce(te.datos -> 'registroMonedas', '[]'),
    'personajes', coalesce((select jsonb_agg(x.datos || coalesce(x.dm, '{}') order by x.orden, x.id) from public.e_personajes x where x.party_id = p_id), '[]'),
    'objetos', coalesce((select jsonb_agg(x.datos order by x.orden, x.id) from public.e_objetos x where x.party_id = p_id), '[]'),
    'biblioteca', coalesce((select jsonb_agg(x.datos order by x.orden, x.id) from public.e_biblioteca x where x.party_id = p_id), '[]'),
    'bestiario', coalesce((select jsonb_agg(x.datos || coalesce(x.dm, '{}') order by x.orden, x.id) from public.e_bestiario x where x.party_id = p_id), '[]'),
    'instancias', coalesce((select jsonb_agg(x.datos || coalesce(x.dm, '{}') order by x.orden, x.id) from public.e_instancias x where x.party_id = p_id), '[]'),
    'registro', coalesce((select jsonb_agg(y.datos order by (y.datos ->> 'fecha')::bigint desc, y.id) from (
      select x.* from public.e_registro x where x.party_id = p_id order by (x.datos ->> 'fecha')::bigint desc limit 150) y), '[]'),
    'peticiones', coalesce((select jsonb_agg(y.datos order by (y.datos ->> 'fecha')::bigint desc, y.id) from (
      select x.* from public.e_peticiones x where x.party_id = p_id order by (x.datos ->> 'fecha')::bigint desc limit 60) y), '[]'),
    'movimientos', coalesce((select jsonb_agg(y.datos order by (y.datos ->> 'fecha')::bigint desc, y.id) from (
      select x.* from public.e_movimientos x where x.party_id = p_id order by (x.datos ->> 'fecha')::bigint desc limit 200) y), '[]'),
    'records', coalesce((select jsonb_object_agg(x.id, x.datos) from public.e_records x where x.party_id = p_id), '{}')
  ) || case when en.datos is not null then jsonb_build_object('encuentro', en.datos) else '{}'::jsonb end)
  from (select 1) uno
  left join public.e_party aj on aj.party_id = p_id and aj.id = 'ajustes'
  left join public.e_party te on te.party_id = p_id and te.id = 'tesoro'
  left join public.e_party en on en.party_id = p_id and en.id = 'encuentro'
$$;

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
    -- El DM puede todo; crear filas, cualquiera que juegue (salvo los ajustes de la campaña, el encuentro y las criaturas
    -- del combate)
    continue when como_dm or (cur.version is null and not (t = 'party' and fid in ('ajustes', 'encuentro')) and t <> 'instancias');

    if t = 'party' and fid = 'ajustes' then
      raise exception 'Solo el DM cambia los ajustes de la campaña' using errcode = '42501';
    elsif t = 'party' and fid = 'encuentro' then
      if not public.turnos_permitidos(tipo, case when cur.version is null then null else cur.datos end, c, l.pjs) then
        raise exception 'Solo el DM lleva la iniciativa y los turnos del combate' using errcode = '42501';
      end if;
    elsif t = 'registro' and c ? 'borrar' then
      raise exception 'Solo el DM vacía el registro' using errcode = '42501';
    elsif t = 'bestiario' and coalesce(cur.acceso, 'observador') <> 'observador' then
      raise exception 'Esa criatura solo la cambia el DM' using errcode = '42501';
    elsif t = 'instancias' and (cur.version is null or c ? 'borrar' or coalesce(cur.acceso, 'observador') = 'ninguno'
        or not tipo = any (public.tablas_tocan_otros())) then
      raise exception 'Solo el DM mete, saca y cambia las criaturas del combate' using errcode = '42501';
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
    -- El acceso de una criatura (del bestiario o en combate) lo decide el DM; la que crea un jugador está a la vista
    acceso_nuevo := case when t not in ('bestiario', 'instancias') then null when como_dm then coalesce(c ->> 'acceso', 'observador') else 'observador' end;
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
  -- El combate en marcha, si lo hay (iniciativa y turnos)
  if jsonb_typeof(e -> 'encuentro') = 'object' then
    insert into public.e_party (party_id, id, datos, cambio) values (p_id, 'encuentro', e -> 'encuentro', v);
  end if;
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
  insert into public.e_instancias (party_id, id, datos, dm, cambio, orden, acceso)
    select p_id, x ->> 'id', x - 'notasDm', case when x ? 'notasDm' then jsonb_build_object('notasDm', x -> 'notasDm') end, v, n - 1,
      case when (x ->> 'oculta')::boolean then 'ninguno' else 'observador' end
      from jsonb_array_elements(coalesce(e -> 'instancias', '[]')) with ordinality as a(x, n) on conflict do nothing;
  insert into public.e_registro (party_id, id, datos, cambio, para, quien)
    select p_id, x ->> 'id', x, v,
      case when x ->> 'tipo' = 'mensaje' then x ->> 'para' when x ->> 'tipo' = 'pedida' and (x ->> 'oculta')::boolean then 'dm' end, x ->> 'quien'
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

revoke all on function public.turnos_permitidos(text, jsonb, jsonb, text[]) from public, anon, authenticated;
revoke all on function public.tablas_tocan_otros() from public, anon, authenticated;
revoke all on function public.estado_de_tablas(text) from public, anon, authenticated;
