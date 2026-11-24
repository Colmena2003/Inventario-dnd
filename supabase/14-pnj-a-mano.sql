-- PNJ hechos a mano (src/domain/pnj.ts, `via: 'mano'`), además de los del creador. Ejecutar después de 13-pnj.sql.
begin;
alter table public.pnj drop constraint if exists pnj_ficha_check;
alter table public.pnj add constraint pnj_ficha_check
  check (jsonb_typeof(ficha) = 'object' and ficha->>'via' in ('creador', 'mano') and jsonb_typeof(ficha->'personaje') = 'object');
commit;
