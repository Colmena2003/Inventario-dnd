-- Borrar campañas desde la pantalla de inicio. Pégalo en el SQL Editor del proyecto y ejecútalo una vez,
-- después de esquema.sql y 02-contenedores.sql.
--
-- Sin cuentas (DECISIONES.md §2), la app solo enseña el botón de borrar a quien ha entrado como DM en esa
-- campaña y pide escribir su nombre para confirmarlo. Como el resto de reglas, ordena la mesa pero no
-- protege los datos: cualquiera con la clave pública podría borrar. Las imágenes de la campaña se borran
-- con la regla «borrar imagenes» de esquema.sql.

drop policy if exists "borrar parties" on public.parties;
create policy "borrar parties" on public.parties for delete to anon using (true);
