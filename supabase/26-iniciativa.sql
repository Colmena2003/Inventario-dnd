-- 26 · Iniciativa: qué puede cambiar un jugador de la suya, también en el servidor (src/domain/iniciativa.ts).
--
-- Hasta ahora el servidor dejaba que un jugador cambiara su puesto de iniciativa en cualquier momento (INC-12 n.º 2):
-- con el combate empezado podía ponerse detrás y volver a actuar en la misma ronda. La pantalla ya no lo ofrece; aquí
-- se cierra también para quien mande la acción a mano. La regla la elige el Máster en «Reglas de la mesa»
-- (`iniciativaJugadores`) y el cliente del Máster la copia en el encuentro (`permisoJugadores`), que los jugadores no
-- pueden cambiar:
--   · 'antes' (por defecto, y si no está): su puesto ya puesto no cambia con el combate empezado;
--   · 'siempre': lo puede cambiar siempre. Si cambia a mitad de ronda, la ronda en curso se juega con el orden de antes
--     (`rondaFija`): el jugador puede escribirla, pero solo con el orden que había y la ronda en curso;
--   · 'nunca': su puesto ya puesto no cambia nunca.
-- La primera tirada (un puesto suyo que no estaba) vale siempre, también con el combate empezado (llega tarde).
-- Lo demás queda como en 23-turnos-cumbre.sql. Se puede aplicar varias veces.

-- redefine turnos_permitidos desde 23-turnos-cumbre.sql
create or replace function public.turnos_permitidos(p_tipo text, p_antes jsonb, p_cambio jsonb, p_pjs text[])
returns boolean language sql immutable
as $$
  select case
    when p_cambio ? 'borrar' or jsonb_array_length(coalesce(p_cambio -> 'unset', '[]')) > 0 then false
    -- Terminar su turno: le tocaba a uno de sus personajes y solo cambian el turno, la ronda, cuándo empezó, los avisos
    -- y el turno más adelantado (`cumbre`)
    when p_tipo = 'terminar-turno' then
      p_antes is not null and coalesce(p_antes ->> 'turno' = any (p_pjs), false)
      and not exists (select 1 from jsonb_object_keys(coalesce(p_cambio -> 'set', '{}')) k where k not in ('turno', 'ronda', 'turnoDesde', 'avisos', 'inicios', 'cumbre'))
    -- Su iniciativa: en el orden solo cambian los puestos de sus personajes. Si el encuentro no existía, lo crea sin empezar
    when p_tipo = 'iniciativa' then
      case when p_antes is null
        then (coalesce(p_cambio -> 'set', '{}') - 'orden') = '{"activo": false, "ronda": 0, "turno": null}'::jsonb
        else not exists (select 1 from jsonb_object_keys(coalesce(p_cambio -> 'set', '{}')) k where k not in ('orden', 'rondaFija'))
          -- La ronda fija solo con 'siempre', en la ronda en curso y con el orden que había
          and (not (coalesce(p_cambio -> 'set', '{}') ? 'rondaFija') or (
            coalesce(p_antes ->> 'permisoJugadores', 'antes') = 'siempre'
            and p_cambio -> 'set' -> 'rondaFija' = jsonb_build_object(
              'ronda', p_antes -> 'ronda',
              'ids', (select coalesce(jsonb_agg(x -> 'id' order by n), '[]') from jsonb_array_elements(coalesce(p_antes -> 'orden', '[]')) with ordinality a(x, n)))))
          -- Sus puestos ya puestos: según la regla de la mesa
          and (
            coalesce(p_antes ->> 'permisoJugadores', 'antes') = 'siempre'
            or (coalesce(p_antes ->> 'permisoJugadores', 'antes') = 'antes' and not coalesce((p_antes ->> 'activo')::boolean, false))
            or not exists (
              select 1 from jsonb_array_elements(coalesce(p_antes -> 'orden', '[]')) y
              where coalesce(y ->> 'id' = any (p_pjs), false)
                and not exists (select 1 from jsonb_array_elements(coalesce(p_cambio -> 'set' -> 'orden', p_antes -> 'orden', '[]')) x where x = y)))
      end
      and jsonb_typeof(coalesce(p_cambio -> 'set' -> 'orden', p_antes -> 'orden', '[]')) = 'array'
      and (select coalesce(jsonb_agg(x order by n), '[]') from jsonb_array_elements(coalesce(p_cambio -> 'set' -> 'orden', p_antes -> 'orden', '[]')) with ordinality a(x, n)
             where not coalesce(x ->> 'id' = any (p_pjs), false))
        = (select coalesce(jsonb_agg(x order by n), '[]') from jsonb_array_elements(coalesce(p_antes -> 'orden', '[]')) with ordinality a(x, n)
             where not coalesce(x ->> 'id' = any (p_pjs), false))
    else false
  end
$$;

revoke all on function public.turnos_permitidos(text, jsonb, jsonb, text[]) from public, anon, authenticated;
