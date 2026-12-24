-- Bolsas y objetos ocultos (modelo de datos v6). Pégalo entero en el SQL Editor del proyecto y ejecútalo
-- DESPUÉS de esquema.sql. Se puede ejecutar varias veces sin problema.
--
-- Qué cambia en los datos: nada de golpe. Cada party sigue siendo una fila con todo el estado en JSON
-- (esquema.sql) y los objetos ganan campos opcionales que la app entiende a partir de la versión 6:
--   contenedor  {color?, capacidad?, magica?, pesoFijoKg?}  → el objeto es una bolsa
--   dentroDe    id de la bolsa en la que está (mismo dueño que la bolsa)
--   privadaPara id del personaje que es el único que ve lo que hay dentro de esa bolsa
--   ocultoPara  id del personaje que es el único que ve ese objeto en la biblioteca
-- (y las fichas de la biblioteca, `ocultaPara`). Un estado guardado con la versión 5 sigue valiendo tal
-- cual: la app lo pone al día al abrirlo (src/domain/objetos.ts, migrar) sin tocar ningún objeto.
--
-- Este fichero hace dos cosas:
--   1. Copia de seguridad de cada party antes de empezar a usar las bolsas (tabla parties_respaldo, que
--      la clave pública no puede leer ni tocar).
--   2. Una regla en la base de datos para que nunca quede una bolsa dentro de otra: antes de guardar,
--      quita `dentroDe` a toda bolsa y a todo lo que apunte a algo que no es una bolsa. No rechaza nada
--      (un rechazo dejaría la app reintentando el guardado sin fin): solo lo deja coherente, igual que hace
--      la app con repararContenedores.

-- 1. Copia de seguridad ─────────────────────────────────────────────

create table if not exists public.parties_respaldo (
  id text not null,
  estado jsonb not null,
  version bigint not null,
  motivo text not null,
  copiado timestamptz not null default now(),
  primary key (id, version, motivo)
);
alter table public.parties_respaldo enable row level security;
-- Sin políticas: con la clave pública no se puede leer ni escribir. Se consulta desde el SQL Editor.

insert into public.parties_respaldo (id, estado, version, motivo)
select id, estado, version, 'antes de bolsas (v6)'
from public.parties
on conflict (id, version, motivo) do nothing;

-- 2. Ninguna bolsa dentro de otra ───────────────────────────────────

create or replace function public.reparar_contenedores()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  bolsas text[];
begin
  if new.estado is null or jsonb_typeof(new.estado -> 'objetos') is distinct from 'array' then
    return new;
  end if;

  -- Bolsas válidas: tienen `contenedor` y no están dentro de nada
  select coalesce(array_agg(o ->> 'id'), '{}')
    into bolsas
    from jsonb_array_elements(new.estado -> 'objetos') as o
   where jsonb_typeof(o -> 'contenedor') = 'object'
     and not (o ? 'dentroDe');

  -- Solo reescribe si hay algo que arreglar
  if exists (
    select 1
      from jsonb_array_elements(new.estado -> 'objetos') as o
     where o ? 'dentroDe'
       and (jsonb_typeof(o -> 'contenedor') = 'object' or not ((o ->> 'dentroDe') = any (bolsas)))
  ) then
    new.estado := jsonb_set(new.estado, '{objetos}', (
      select coalesce(jsonb_agg(
               case
                 when o ? 'dentroDe'
                  and (jsonb_typeof(o -> 'contenedor') = 'object' or not ((o ->> 'dentroDe') = any (bolsas)))
                 then (o - 'dentroDe') - 'posicion'
                 else o
               end
               order by i), '[]'::jsonb)
        from jsonb_array_elements(new.estado -> 'objetos') with ordinality as t(o, i)
    ));
  end if;
  return new;
end;
$$;

drop trigger if exists reparar_contenedores on public.parties;
create trigger reparar_contenedores
  before insert or update of estado on public.parties
  for each row execute function public.reparar_contenedores();

-- Comprobación (opcional): cuántas bolsas y objetos dentro de bolsas tiene cada party
-- select id,
--        (select count(*) from jsonb_array_elements(estado -> 'objetos') o where o ? 'contenedor') as bolsas,
--        (select count(*) from jsonb_array_elements(estado -> 'objetos') o where o ? 'dentroDe') as dentro
--   from public.parties;
--
-- Volver atrás (si hiciera falta): quitar la regla y restaurar la copia de una party
-- drop trigger if exists reparar_contenedores on public.parties;
-- update public.parties p set estado = r.estado, version = p.version + 1, actualizado = now()
--   from public.parties_respaldo r
--  where r.id = p.id and r.id = '<CÓDIGO>' and r.motivo = 'antes de bolsas (v6)';
