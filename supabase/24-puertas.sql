-- 24 · Puertas que abren los jugadores (M-7, domain/muros.ts; acción `puerta` de domain/accionesMesa.ts). Requiere 08 a 22.
--
-- Los muros y las puertas van en la fila de su escena (e_escenas), que solo cambia el Máster. Lo que está abierto va
-- aparte, en `abiertas` (los ids de las puertas abiertas), para que un jugador pueda abrir o cerrar una puerta sin
-- tocar nada más. Aquí se le deja, y solo eso: con la acción `puerta` (o deshaciéndola), en una escena a la vista,
-- cambiando solo `abiertas` (y `actualizada`), y solo puertas normales: ni con llave ni secretas.
-- Que su personaje esté en esa escena lo comprueba la app (motivoAccionMesa); aquí no, como el resto del tablero
-- (confianza entre amigos, decisión A.6).
--
-- Solo cambia aplicar_accion, copiada de la versión vigente (22) con esta excepción. Se puede aplicar varias veces.
-- NO APLICAR sin permiso de la dueña.
-- redefine aplicar_accion desde 22-investigacion.sql

create or replace function public.aplicar_accion(p_id text, p_accion jsonb, p_cambios jsonb)
returns jsonb language plpgsql security definer set search_path = public
as $$
declare
  yo uuid := auth.uid();
  l record;
  tipo text := p_accion ->> 'tipo';
  aid text := p_accion ->> 'id';
  como_dm boolean;
  fija_acceso boolean;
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
  acc_actual text;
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
    execute format('select x.version, x.datos, x.secreto_para, x.acceso, x.para from public.%I x where x.party_id = $1 and x.id = $2 for update', 'e_' || t)
      into cur using p_id, fid;
    if c -> 'v' is null or c -> 'v' = 'null'::jsonb then
      if cur.version is not null then conflicto := true; end if;
    elsif cur.version is null or cur.version <> (c ->> 'v')::integer then
      conflicto := true;
    end if;
    -- Quién ve un objeto (oculto, sin identificar, de solo algunos: A1.3) lo decide el DM, también al crearlo
    if t = 'objetos' and not como_dm and (
        (c ? 'acceso' and (c ->> 'acceso') is distinct from (case when cur.version is null then null else cur.acceso end))
        or (c ? 'para' and (c ->> 'para') is distinct from (case when cur.version is null then null else cur.para end))
        or coalesce(c -> 'set', '{}') ?| array['acceso', 'loVen', 'aspecto']) then
      raise exception 'Solo el DM decide quién ve un objeto y si está identificado' using errcode = '42501';
    end if;
    -- Quién ve a una persona del registro de la party lo decide el Máster: lo que crea un jugador es de todos
    if t = 'conocidos' and not como_dm and (
        (c ? 'acceso' and (c ->> 'acceso') is distinct from (case when cur.version is null then 'observador' else cur.acceso end))
        or (c ? 'para' and (c ->> 'para') is distinct from (case when cur.version is null then null else cur.para end))) then
      raise exception 'Solo el Máster decide quién ve a cada persona del registro' using errcode = '42501';
    end if;
    -- El DM puede todo; crear filas, cualquiera que juegue (salvo los ajustes de la campaña, el encuentro y las criaturas
    -- del combate)
    continue when como_dm or (cur.version is null and not (t = 'party' and fid in ('ajustes', 'encuentro', 'reloj', 'mesa')) and t not in ('instancias', 'documentos', 'escenas', 'fichas', 'atlas', 'conocidos', 'tiendas', 'tratos', 'investigacion'));

    if t = 'party' and fid = 'ajustes' then
      raise exception 'Solo el DM cambia los ajustes de la campaña' using errcode = '42501';
    elsif t = 'escenas' and cur.version is not null and not c ? 'borrar' and tipo = any (array['puerta', 'deshacer']) then
      -- Las puertas (domain/muros.ts): un jugador abre y cierra las normales de una escena a la vista, sin tocar nada más
      if not coalesce((cur.datos ->> 'visible')::boolean, false) then
        raise exception 'Solo el Máster prepara las escenas y lleva al grupo' using errcode = '42501';
      elsif c ? 'acceso' or c ? 'o' or c ? 's' or c ? 'para' or c ? 'quien'
          or exists (select 1 from jsonb_object_keys(coalesce(c -> 'set', '{}')) k where not k = any (array['abiertas', 'actualizada']))
          or exists (select 1 from jsonb_array_elements_text(coalesce(c -> 'unset', '[]')) k where k <> 'abiertas') then
        raise exception 'De la escena solo abres y cierras puertas' using errcode = '42501';
      elsif exists (
          -- Cada puerta que cambia (abierta antes y no ahora, o al revés) tiene que ser una puerta normal de esta escena
          with antes as (select jsonb_array_elements_text(coalesce(cur.datos -> 'abiertas', '[]')) as id),
               ahora as (select jsonb_array_elements_text(case when coalesce(c -> 'unset', '[]') ? 'abiertas' then '[]'::jsonb
                                                               else coalesce(c -> 'set' -> 'abiertas', cur.datos -> 'abiertas', '[]') end) as id),
               cambian as ((select id from antes except select id from ahora) union (select id from ahora except select id from antes))
          select 1 from cambian x where not exists (
            select 1 from jsonb_array_elements(coalesce(cur.datos -> 'muros', '[]')) m
            where m ->> 'id' = x.id and m ->> 'puerta' = 'puerta' and not coalesce((m ->> 'secreta')::boolean, false))) then
        raise exception 'Esa puerta no la puedes abrir' using errcode = '42501';
      end if;
    elsif t = 'escenas' or (t = 'party' and fid = 'mesa') then
      -- El tablero (domain/escenas.ts): las escenas y quién está en cada una las lleva el DM
      raise exception 'Solo el Máster prepara las escenas y lleva al grupo' using errcode = '42501';
    elsif t = 'fichas' then
      -- Las fichas (domain/fichas.ts): las pone, quita, esconde y bloquea el DM; un jugador solo mueve (o deshace lo
      -- que movió de) la de su personaje, si no está bloqueada ni el DM ha parado el movimiento, y solo su sitio
      if cur.version is null or c ? 'borrar' or not tipo = any (array['mover-fichas', 'deshacer']) then
        raise exception 'Las fichas del mapa las pone el Máster' using errcode = '42501';
      elsif not coalesce(cur.datos ->> 'actorId', '') = any (l.pjs) then
        raise exception 'Solo mueves la ficha de tu personaje' using errcode = '42501';
      elsif coalesce((cur.datos ->> 'bloqueada')::boolean, false) then
        raise exception 'Esa ficha está bloqueada' using errcode = '42501';
      elsif exists (select 1 from public.e_party m where m.party_id = p_id and m.id = 'mesa' and coalesce((m.datos ->> 'pausa')::boolean, false)) then
        raise exception 'El Máster ha parado el movimiento' using errcode = '42501';
      elsif c ? 'acceso' or c ? 'o' or c ? 's' or c ? 'para' or c ? 'quien'
          or exists (select 1 from jsonb_object_keys(coalesce(c -> 'set', '{}')) k where not k = any (array['x', 'y', 'altura', 'actualizada']))
          or exists (select 1 from jsonb_array_elements_text(coalesce(c -> 'unset', '[]')) k where k <> 'altura') then
        raise exception 'De tu ficha solo cambias dónde está' using errcode = '42501';
      end if;
    elsif t = 'atlas' then
      -- El Atlas (domain/atlas.ts, accionesAtlas.ts): los mapas los sube el DM. Un jugador pone marcas firmadas con uno
      -- de sus personajes, nunca secretas, y solo cambia, mueve, borra (o deshace) las suyas
      if cur.version is null then
        if c ? 'borrar' or coalesce(c -> 'set' ->> 'clase', '') <> 'marca'
            or not coalesce(c -> 'set' ->> 'autor', '') = any (l.pjs) or coalesce(c -> 'set', '{}') ? 'secreta' then
          raise exception 'Tus marcas del atlas van con tu personaje' using errcode = '42501';
        end if;
      elsif coalesce(cur.datos ->> 'clase', '') <> 'marca' or coalesce((cur.datos ->> 'secreta')::boolean, false)
          or not coalesce(cur.datos ->> 'autor', '') = any (l.pjs)
          or coalesce(c -> 'set' ->> 'autor', cur.datos ->> 'autor') <> cur.datos ->> 'autor'
          or coalesce(c -> 'set', '{}') ?| array['secreta', 'clase', 'mapaId'] then
        raise exception 'Esa marca del atlas no es tuya: solo la cambia quien la puso' using errcode = '42501';
      end if;
    elsif t = 'tiendas' then
      -- Las tiendas (domain/tiendas.ts, accionesTiendas.ts) las monta el DM. Un jugador solo cambia las existencias de una
      -- tienda abierta al cerrar un trato (aceptar la contraoferta del DM)
      if cur.version is null or c ? 'borrar' or c ? 'acceso' or c ? 'para' or tipo <> 'responder-trato'
          or coalesce(cur.acceso, 'observador') = 'ninguno'
          or exists (select 1 from jsonb_object_keys(coalesce(c -> 'set', '{}')) k where not k = any (array['articulos', 'actualizada']))
          or jsonb_array_length(coalesce(c -> 'unset', '[]')) > 0 then
        raise exception 'Las tiendas las monta el Máster' using errcode = '42501';
      end if;
    elsif t = 'tratos' then
      -- Un trato es del jugador del personaje que trata: lo propone, lo cambia (otra oferta, aceptar, cancelar) y lo quita
      if cur.version is null then
        if c ? 'borrar' or not coalesce(c -> 'set' ->> 'personajeId', '') = any (l.pjs)
            or coalesce(c ->> 'para', '') <> coalesce(c -> 'set' ->> 'personajeId', '') then
          raise exception 'Solo tratas por tu personaje' using errcode = '42501';
        end if;
      elsif not coalesce(cur.para, '') = any (l.pjs) or c ? 'para'
          or coalesce(c -> 'set' ->> 'personajeId', cur.datos ->> 'personajeId') <> cur.datos ->> 'personajeId' then
        raise exception 'Ese trato es de otro personaje' using errcode = '42501';
      end if;
    elsif t = 'conocidos' then
      -- El registro de PNJ de la party (domain/conocidos.ts, accionesConocidos.ts): un jugador apunta personas firmadas
      -- con su personaje y cambia lo que se sabe de las que ve; de dónde vienen, la raza y clase que pasó el Máster y
      -- quién las ve, solo el Máster; borra solo las que apuntó él (nunca las que pasó el Máster)
      if cur.version is null then
        if c ? 'borrar' or not coalesce(c -> 'set' ->> 'creadoPor', '') = any (l.pjs)
            or coalesce(c -> 'set', '{}') ?| array['origen', 'juego', 'loVen'] then
          raise exception 'Lo que apuntas en el registro va con tu personaje' using errcode = '42501';
        end if;
      elsif coalesce(cur.acceso, 'observador') <> 'observador' and not (cur.para is not null and string_to_array(cur.para, ',') && l.pjs) then
        raise exception 'Esa persona no está a tu vista' using errcode = '42501';
      elsif c ? 'borrar' and (cur.datos ? 'origen' or not coalesce(cur.datos ->> 'creadoPor', '') = any (l.pjs)) then
        raise exception 'Solo quien apuntó a esa persona la quita del registro' using errcode = '42501';
      elsif coalesce(c -> 'set', '{}') ?| array['origen', 'juego', 'loVen', 'creadoPor']
          or exists (select 1 from jsonb_array_elements_text(coalesce(c -> 'unset', '[]')) k where k = any (array['origen', 'juego', 'loVen', 'creadoPor'])) then
        raise exception 'Eso del registro solo lo cambia el Máster' using errcode = '42501';
      end if;
    elsif t = 'investigacion' then
      -- El tablero de investigación (domain/investigacion.ts, accionesInvestigacion.ts): un jugador crea tableros, piezas
      -- y cordeles firmados con uno de sus personajes y cambia o quita lo suyo. De lo de otro: mueve una pieza que no
      -- esté bloqueada (solo su sitio) o una zona de tinta (su sitio y su tamaño) y corta un cordel atado a una pieza suya
      if cur.version is null then
        if c ? 'borrar' or not coalesce(c -> 'set' ->> 'autor', '') = any (l.pjs)
            or coalesce(c -> 'set', '{}') ?| array['oculta', 'loVen', 'revelada'] then
          raise exception 'Lo que pones en el tablero va con tu personaje' using errcode = '42501';
        end if;
      elsif coalesce(cur.datos ->> 'autor', '') = any (l.pjs) then
        if coalesce(c -> 'set' ->> 'autor', cur.datos ->> 'autor') <> cur.datos ->> 'autor'
            or coalesce(c -> 'set', '{}') ?| array['clase', 'tableroId', 'oculta', 'loVen', 'revelada']
            or exists (select 1 from jsonb_array_elements_text(coalesce(c -> 'unset', '[]')) k where k = any (array['oculta', 'loVen', 'revelada'])) then
          raise exception 'Eso del tablero no se cambia así' using errcode = '42501';
        end if;
      elsif cur.datos ->> 'clase' in ('pieza', 'zona') and not c ? 'borrar' and not coalesce((cur.datos ->> 'bloqueada')::boolean, false)
          and not exists (select 1 from jsonb_object_keys(coalesce(c -> 'set', '{}')) k
            where not k = any (case when cur.datos ->> 'clase' = 'zona' then array['x', 'y', 'ancho', 'alto', 'actualizada'] else array['x', 'y', 'actualizada'] end))
          and jsonb_array_length(coalesce(c -> 'unset', '[]')) = 0 then
        null; -- mueve lo de otro (una zona, también su tamaño)
      elsif cur.datos ->> 'clase' = 'cordel' and c ? 'borrar' and exists (
          select 1 from public.e_investigacion p where p.party_id = p_id
            and p.id in (cur.datos ->> 'desde', cur.datos ->> 'hasta') and coalesce(p.datos ->> 'autor', '') = any (l.pjs)) then
        null; -- corta un cordel atado a una pieza suya
      else
        raise exception 'Eso del tablero es de otro: solo lo cambia quien lo puso' using errcode = '42501';
      end if;
    elsif t = 'documentos' then
      -- Un jugador escribe sus notas (autor: uno de sus personajes) y solo cambia o borra las suyas; los documentos del DM
      -- y los recursos (mapas, fichas, retratos) son del DM (domain/diario.ts, motivoDocumento)
      if cur.version is null then
        if c ? 'borrar' or not coalesce(c -> 'set' ->> 'autor', '') = any (l.pjs) or coalesce(c -> 'set', '{}') ? 'recurso' then
          raise exception 'Tus notas del diario van con tu personaje' using errcode = '42501';
        end if;
      elsif not coalesce(cur.datos ->> 'autor', '') = any (l.pjs)
          or coalesce(c -> 'set' ->> 'autor', cur.datos ->> 'autor') <> cur.datos ->> 'autor'
          or coalesce(c -> 'set', '{}') ? 'recurso' then
        raise exception 'Eso del diario no es tuyo: solo lo cambia quien lo escribió' using errcode = '42501';
      end if;
    elsif t = 'party' and fid = 'reloj' and (c ? 'borrar' or not tipo = any (array['pasar-tiempo', 'descansar', 'terminar-turno'])) then
      -- El reloj lo mueven los jugadores al pasar el tiempo, descansar o dar la vuelta a la ronda; ponerlo, solo el DM
      raise exception 'Solo el DM pone el día y la hora de la campaña' using errcode = '42501';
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
      if cur.acceso = 'ninguno' or (cur.para is not null and not string_to_array(cur.para, ',') && l.pjs) then
        raise exception 'Ese objeto no está a tu vista' using errcode = '42501';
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
    -- De un objeto sin identificar, un jugador solo cambia lo que ve (dónde está, cuántos…): el resto ni se guarda
    if t = 'objetos' and not como_dm then
      select x.acceso into acc_actual from public.e_objetos x where x.party_id = p_id and x.id = fid;
      if acc_actual = 'limitado' then
        set_d := (select coalesce(jsonb_object_agg(k, v), '{}'::jsonb) from jsonb_each(set_d) e(k, v) where k = any (public.tablas_campos('limitado', 'objetos')));
        quita := array(select q from unnest(quita) q where q = any (public.tablas_campos('limitado', 'objetos')));
      end if;
    end if;
    -- El acceso de una criatura (del bestiario o en combate) lo decide el DM; la que crea un jugador está a la vista. El de
    -- una nota del diario lo elige quien la escribe (ya se ha comprobado arriba que es suya)
    -- El de un objeto, solo el DM (arriba ya se ha rechazado que lo toque otro); el de una ficha de la biblioteca lo
    -- recalcula quien mueve sus objetos (sincronizarBiblioteca)
    fija_acceso := como_dm or t in ('documentos', 'biblioteca');
    acceso_nuevo := case
      when t in ('objetos', 'biblioteca') then case when fija_acceso then c ->> 'acceso' end
      when t = 'conocidos' then case when como_dm then coalesce(c ->> 'acceso', 'observador') else 'observador' end
      when t = 'tiendas' then case when como_dm then coalesce(c ->> 'acceso', 'ninguno') else 'ninguno' end
      when t = 'tratos' then 'ninguno'
      when t not in ('bestiario', 'instancias', 'documentos', 'escenas', 'fichas') then null
      when fija_acceso then coalesce(c ->> 'acceso', case when como_dm then 'observador' else 'ninguno' end)
      else 'observador' end;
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
        acceso = case when $10 and $6 ? 'acceso' then $6 ->> 'acceso' else x.acceso end
      returning x.version$f$, 'e_' || t)
      into vnueva using p_id, fid, set_d, set_dm, nueva, c, quita, como_dm, acceso_nuevo, fija_acceso;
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

