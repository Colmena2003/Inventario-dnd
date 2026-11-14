-- Cierra el acceso directo a `parties` y a las imágenes. SIN PROBAR contra Supabase: revísalo antes de ejecutarlo.
--
-- ORDEN EXACTO (no te saltes ningún paso):
--   1. Ejecuta 04-funciones-por-codigo.sql en el SQL Editor.
--   2. Despliega la app nueva (la que llama a las funciones y envía la cabecera x-party en las imágenes).
--   3. Comprueba que TODOS los navegadores de la mesa tienen la versión nueva (recarga cada uno; un móvil con
--      la pestaña abierta desde hace días puede seguir con la vieja).
--   4. Ejecuta ESTE fichero.
--
-- Qué hace:
--   · Quita las políticas «leer / crear / actualizar / borrar parties»: con RLS activado y sin políticas, la
--     clave pública ya no puede ni listar ni tocar la tabla. Solo se entra por las funciones de 04, que exigen
--     conocer el código de la campaña.
--   · Saca `parties` de la publicación de tiempo real. La app solo usa `broadcast` (no `postgres_changes`),
--     que no depende de la publicación.
--   · Restringe las imágenes (bucket `imagenes`): solo se pueden listar, subir o borrar las de la carpeta cuyo
--     nombre coincide con la cabecera `x-party` de la petición (la carpeta se llama como el código de la
--     campaña). Listar la raíz del bucket ya no revela los códigos. Las URL públicas de las imágenes siguen
--     funcionando porque el bucket es público (se sirven sin pasar por estas políticas).
--
-- QUÉ SE ROMPE SI LO EJECUTAS ANTES DE TIEMPO: los navegadores con la versión vieja de la app dejan de poder
-- abrir, guardar, crear o borrar campañas, y de subir o limpiar imágenes (lo verán como «sin conexión»).
-- Los datos no se pierden; se recupera ejecutando el bloque de «Volver atrás» y recargando.
--
-- Se puede ejecutar varias veces.

-- 1. Tabla ─────────────────────────────────────────────────────────

alter table public.parties enable row level security;

drop policy if exists "leer parties" on public.parties;
drop policy if exists "crear parties" on public.parties;
drop policy if exists "actualizar parties" on public.parties;
drop policy if exists "borrar parties" on public.parties;

-- 2. Tiempo real ───────────────────────────────────────────────────

do $$ begin
  alter publication supabase_realtime drop table public.parties;
exception
  when undefined_object then null; -- no estaba en la publicación
  when undefined_table then null;
end $$;

-- 3. Imágenes ──────────────────────────────────────────────────────

drop policy if exists "subir imagenes" on storage.objects;
drop policy if exists "ver imagenes" on storage.objects;
drop policy if exists "borrar imagenes" on storage.objects;

-- La primera carpeta de la ruta (ABC123/uuid.webp → ABC123) debe ser la de la cabecera x-party. Las cabeceras
-- llegan en minúsculas en `request.headers`.
create policy "subir imagenes" on storage.objects for insert to anon
  with check (
    bucket_id = 'imagenes'
    and (storage.foldername(name))[1] = (current_setting('request.headers', true)::json ->> 'x-party')
  );
create policy "ver imagenes" on storage.objects for select to anon
  using (
    bucket_id = 'imagenes'
    and (storage.foldername(name))[1] = (current_setting('request.headers', true)::json ->> 'x-party')
  );
create policy "borrar imagenes" on storage.objects for delete to anon
  using (
    bucket_id = 'imagenes'
    and (storage.foldername(name))[1] = (current_setting('request.headers', true)::json ->> 'x-party')
  );

-- Comprobación (opcional): con la clave pública, listar la tabla debe devolver 0 filas
--   (en el navegador: fetch(URL + '/rest/v1/parties?select=id', { headers: { apikey: CLAVE } }) → []).
--
-- Volver atrás (restaura el acceso abierto de antes: vuelve a ser una tabla legible por cualquiera):
-- create policy "leer parties" on public.parties for select to anon using (true);
-- create policy "crear parties" on public.parties for insert to anon with check (true);
-- create policy "actualizar parties" on public.parties for update to anon using (true) with check (true);
-- create policy "borrar parties" on public.parties for delete to anon using (true);
-- alter publication supabase_realtime add table public.parties;
-- drop policy if exists "subir imagenes" on storage.objects;
-- drop policy if exists "ver imagenes" on storage.objects;
-- drop policy if exists "borrar imagenes" on storage.objects;
-- create policy "subir imagenes" on storage.objects for insert to anon with check (bucket_id = 'imagenes');
-- create policy "ver imagenes" on storage.objects for select to anon using (bucket_id = 'imagenes');
-- create policy "borrar imagenes" on storage.objects for delete to anon using (bucket_id = 'imagenes');
