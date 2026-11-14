# Decisiones del proyecto

Respuestas a las decisiones abiertas del §8 de `HANDOFF.md`.

| # | Decisión | Respuesta |
|---|---|---|
| 1 | Stack | React + Vite (frontend) y Supabase (Postgres, almacenamiento de imágenes y tiempo real). Despliegue estático en Vercel o Netlify. Se reutiliza el CSS del bloque `<helmet><style>` de los `.dc.html`. |
| 2 | Autenticación y permisos | Sin cuentas. Al entrar, cada navegador elige quién es: el jugador de un personaje (gestiona ese personaje y el alijo; lo de los demás lo pide y su jugador lo acepta), el DM (todo) o un espectador (solo mira). Es una elección del navegador, no una contraseña: ordena la mesa pero no protege los datos frente a quien tiene el código. El historial firma con ese nombre. Lo que protege el servidor es el **código de la campaña**: la base de datos solo se toca con funciones por código (`supabase/04-funciones-por-codigo.sql`, cerrada la tabla con `05-cerrar-parties.sql`), así que sin saber el código no se puede leer, cambiar ni borrar una campaña, ni listar las que existen, y las imágenes solo se tocan con la cabecera `x-party` de su campaña. Lo que **no** protege: sigue sin haber cuentas ni roles en el servidor, de modo que quien tiene el código puede todo (leer, guardar cualquier estado, borrar la campaña y sus imágenes), haga lo que haga su rol en pantalla; y las URL de las imágenes son públicas para quien las conozca. |
| 3 | Datos e imágenes | Base de datos Postgres de Supabase; imágenes de personajes y objetos en Supabase Storage. |
| 4 | Reglas caseras | Carga en kg (máximo ≈ FUE × 6,8 kg, con los tramos de 5e) y monedas que pesan (50 monedas = 0,45 kg). El hambre pasa a ser el «hambre de mazmorra» de 0 a 7 (ver README), en lugar de la escala de 0 a 100. |
| 5 | Catálogo de objetos | Siempre a mano (objetos caseros), con un formulario por tipo de objeto y modificadores libres que se aplican solos. Las armas y armaduras del manual sirven solo como plantilla para rellenar. |
| 6 | Móvil | Sin preguntar todavía; por defecto, solo escritorio, como el diseño. |
