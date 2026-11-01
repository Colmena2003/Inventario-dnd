# Decisiones del proyecto

Respuestas a las decisiones abiertas del §8 de `HANDOFF.md`.

| # | Decisión | Respuesta |
|---|---|---|
| 1 | Stack | React + Vite (frontend) y Supabase (Postgres, almacenamiento de imágenes y tiempo real). Despliegue estático en Vercel o Netlify. Se reutiliza el CSS del bloque `<helmet><style>` de los `.dc.html`. |
| 2 | Autenticación y permisos | Sin cuentas. Al entrar, cada navegador elige quién es: el jugador de un personaje (gestiona ese personaje y el alijo; lo de los demás lo pide y su jugador lo acepta), el DM (todo) o un espectador (solo mira). Es una elección del navegador, no una contraseña: ordena la mesa pero no protege los datos, que puede leer cualquiera con el código de la party. El historial firma con ese nombre. |
| 3 | Datos e imágenes | Base de datos Postgres de Supabase; imágenes de personajes y objetos en Supabase Storage. |
| 4 | Reglas caseras | Carga en kg (máximo ≈ FUE × 6,8 kg, con los tramos de 5e) y monedas que pesan (50 monedas = 0,45 kg). El hambre pasa a ser el «hambre de mazmorra» de 0 a 7 (ver README), en lugar de la escala de 0 a 100. |
| 5 | Catálogo de objetos | Siempre a mano (objetos caseros), con un formulario por tipo de objeto y modificadores libres que se aplican solos. Las armas y armaduras del manual sirven solo como plantilla para rellenar. |
| 6 | Móvil | Sin preguntar todavía; por defecto, solo escritorio, como el diseño. |
