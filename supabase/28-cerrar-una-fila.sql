-- 28 · Cierre del bloque 2 de la auditoría (docs/auditoria/INFORME.md): lo secreto de las campañas en tablas ya no
-- sale por las funciones de la campaña en una fila.
--
-- Hasta ahora quien supiera el código de una campaña en tablas podía llamar a `leer_party` y recibía el estado entero
-- (estado_de_tablas), con las notas del DM, los mensajes privados, las bolsas privadas y las criaturas ocultas; y
-- `resumen_parties` devolvía los personajes con sus notas del DM. El cliente actual ya no las usa con las campañas en
-- tablas (abre con `leer_tablas`, que filtra por miembro y rol; comprobado en los registros de la API el 2026-12-21:
-- ninguna llamada a leer_party ni a guardar_party en 24 h).
--
--   · leer_party: con una campaña en tablas falla y pide recargar (como ya hacía guardar_party). Las campañas en una
--     fila siguen igual: hace falta para las que crea un navegador sin sesión y para el paso de crear a tablas.
--   · resumen_parties: los personajes salen sin `notasDm`.
--   · tablas_tocan_otros: entra 'eliminar-personaje'. Al dar de baja a un personaje se acaba lo que mantenía con
--     concentración en otros (domain/acciones.ts), y eso cambia filas que no son de quien lo da de baja.
--
-- Redefine leer_party (de 08), resumen_parties (de 08) y tablas_tocan_otros (de 15). Se puede aplicar varias veces.

-- redefine leer_party desde 08-tablas.sql
create or replace function public.leer_party(p_id text)
returns table (estado jsonb, version bigint, actualizado timestamptz)
language plpgsql stable security definer set search_path = public
as $$
begin
  if exists (select 1 from public.parties x where x.id = p_id and x.en_tablas) then
    raise exception 'hay una versión nueva del Cofre: recarga la página para abrir la campaña' using errcode = 'P0001';
  end if;
  return query select p.estado, p.version, p.actualizado from public.parties p where p.id = p_id;
end;
$$;

-- redefine resumen_parties desde 08-tablas.sql
create or replace function public.resumen_parties(p_ids text[])
returns table (id text, actualizado timestamptz, party jsonb, personajes jsonb)
language plpgsql stable security definer set search_path = public
as $$
begin
  if p_ids is null then return; end if;
  if cardinality(p_ids) > 50 then raise exception 'demasiados códigos' using errcode = '54000'; end if;
  return query
    select p.id, p.actualizado,
      case when p.en_tablas then public.estado_de_tablas(p.id) -> 'party' else p.estado -> 'party' end,
      case when p.en_tablas then coalesce((select jsonb_agg(x.datos - 'notasDm' order by x.orden, x.id) from public.e_personajes x where x.party_id = p.id), '[]')
        else p.estado -> 'personajes' end
      from public.parties p
     where p.id = any (p_ids)
     order by p.actualizado desc;
end;
$$;

-- redefine tablas_tocan_otros desde 15-objetos-acceso.sql
create or replace function public.tablas_tocan_otros()
returns text[] language sql immutable
as $$ select array['cambiar-pv', 'pv-temporales', 'aplicar-efecto', 'editar-efecto', 'quitar-efecto', 'terminar-concentracion',
  'pasar-tiempo', 'descansar', 'lanzar-hechizo', 'dano-conjuro', 'usar-rasgo', 'usar-objeto', 'saciedad', 'monedas', 'condiciones',
  'agotamiento', 'salvacion-muerte', 'marcar-muerte', 'comer', 'confirmar-impacto', 'terminar-turno', 'contrahechizo',
  'eliminar-personaje'] $$;

revoke all on function public.tablas_tocan_otros() from public, anon, authenticated;

-- Pasar a tablas las campañas que quedaban en una fila (con el sí de la dueña, 2026-12-21: las dos últimas; los códigos no se escriben aquí). Cada una
-- deja su estado en `respaldos` antes de pasar. Se ejecutó aparte, desde el SQL Editor (sin sesión: no pide ser DM):
--   select public.pasar_a_tablas(id) from public.parties where not en_tablas;

-- ── Volver atrás ─────────────────────────────────────────────────────────
-- create or replace function public.leer_party(p_id text)
-- returns table (estado jsonb, version bigint, actualizado timestamptz)
-- language sql stable security definer set search_path = public
-- as $$ select case when p.en_tablas then public.estado_de_tablas(p.id) else p.estado end, p.version, p.actualizado
--   from public.parties p where p.id = p_id; $$;
-- (resumen_parties y tablas_tocan_otros: volver a aplicar sus definiciones de 08-tablas.sql y 15-objetos-acceso.sql.)
-- Una campaña pasada a tablas vuelve a su fila con `select public.volver_a_fila('CODIGO');`.
