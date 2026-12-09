-- 23 · Un jugador vuelve a poder terminar su turno en las campañas en tablas. Requiere 10-turnos.sql.
--
-- Desde «rehacer turnos» (domain/iniciativa.ts, `pasarTurno`), al pasar el turno el encuentro guarda también `cumbre`:
-- el turno más adelantado al que se ha llegado. turnos_permitidos (10-turnos.sql) solo dejaba cambiar `turno`, `ronda`,
-- `turnoDesde`, `avisos` e `inicios`, así que el servidor rechazaba «terminar-turno» de un jugador con «Solo el DM lleva
-- la iniciativa y los turnos del combate». Aquí se añade `cumbre` a esa lista; lo demás queda igual.
--
-- El DM no pasa por turnos_permitidos (aplicar_accion solo la mira si no es DM): puede pasar cualquier turno, también
-- el de un jugador. Se puede aplicar varias veces.

-- redefine turnos_permitidos desde 10-turnos.sql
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

revoke all on function public.turnos_permitidos(text, jsonb, jsonb, text[]) from public, anon, authenticated;
