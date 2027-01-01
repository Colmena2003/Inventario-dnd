# Decisiones del proyecto

Respuestas a las decisiones abiertas del §8 de `docs/archivo/HANDOFF.md`.

| # | Decisión | Respuesta |
|---|---|---|
| 1 | Stack | React + Vite (frontend) y Supabase (Postgres, almacenamiento de imágenes y tiempo real). Despliegue estático en Vercel o Netlify. Se reutiliza el CSS del bloque `<helmet><style>` de los `.dc.html`. |
| 2 | Autenticación y permisos | Sin cuentas. Al entrar, cada navegador elige quién es: el jugador de un personaje (gestiona ese personaje y el alijo; lo de los demás lo pide y su jugador lo acepta), el DM (todo) o un espectador (solo mira). Es una elección del navegador, no una contraseña: ordena la mesa pero no protege los datos frente a quien tiene el código. El historial firma con ese nombre. Lo que protege el servidor es el **código de la campaña**: la base de datos solo se toca con funciones por código (`supabase/04-funciones-por-codigo.sql`, cerrada la tabla con `05-cerrar-parties.sql`), así que sin saber el código no se puede leer, cambiar ni borrar una campaña, ni listar las que existen, y las imágenes solo se tocan con la cabecera `x-party` de su campaña. Lo que **no** protege: sigue sin haber cuentas ni roles en el servidor, de modo que quien tiene el código puede todo (leer, guardar cualquier estado, borrar la campaña y sus imágenes), haga lo que haga su rol en pantalla; y las URL de las imágenes son públicas para quien las conozca. |
| 3 | Datos e imágenes | Base de datos Postgres de Supabase; imágenes de personajes y objetos en Supabase Storage. |
| 4 | Reglas caseras | Carga en kg (máximo ≈ FUE × 6,8 kg, con los tramos de 5e) y monedas que pesan (50 monedas = 0,45 kg). El hambre pasa a ser el «hambre de mazmorra» de 0 a 7 (ver README), en lugar de la escala de 0 a 100. |
| 5 | Catálogo de objetos | Siempre a mano (objetos caseros), con un formulario por tipo de objeto y modificadores libres que se aplican solos. Las armas y armaduras del manual sirven solo como plantilla para rellenar. |
| 6 | Móvil | El Cofre (inventario, fichas, compendio) sigue siendo de escritorio, como el diseño. La Mesa sí se adapta a tableta y móvil (2026-11-30, A5.3): por debajo de 1280 px de ancho (1400 con pantalla táctil) pasa a un lienzo compacto a la medida de la pantalla, con botones para el dedo (`ui/lienzo.ts`). |
| 7 | Licencias (2026-11-30, A.6) | Lo que suben los usuarios (mapas, fichas, retratos) es suyo y solo lo ve su campaña. No se usa arte de Roll20, Foundry ni Baldur's Gate 3; la única excepción son los iconos de acción, adicional y reacción de bg3.wiki, que habría que cambiar si la app se abriera al público. Las reglas y los textos de 5etools valen para uso privado; para abrirla al público, solo el SRD 5.1 y 5.2 (CC BY 4.0). Las demás decisiones del tablero, en `docs/vtt/DECISIONES-TABLERO.md`. |

**Actualización del §2 (2026-11-21).** Hay sesiones anónimas de Supabase: cada navegador es un usuario sin correo ni contraseña, y la tabla `miembros` (`supabase/06-miembros.sql`) guarda qué es en cada campaña. El permiso de DM lo tiene quien crea la campaña (en las de antes, el primero que elige «Soy el DM») y solo otro DM puede darlo o quitarlo; el rol que se lleva puesto (DM, jugador, espectador) es aparte, así que un DM puede jugar con un personaje y volver. Lo demás del §2 sigue igual por ahora: guardar no exige ser miembro y los permisos de jugador se comprueban solo en la pantalla (pasos A1.3 y A1.4 de `docs/vtt/ANALISIS.md`).

**Actualización del §2 (2026-11-21, personajes).** Cada personaje tiene uno o varios dueños en el servidor (`supabase/07-propiedad.sql`). Un personaje libre lo coge quien lo elige; uno con dueño se pide y lo aceptan su dueño o un DM (también para el segundo dispositivo del mismo jugador). Un DM lleva cualquier personaje sin quedárselo y reparte dueños en Ajustes. Solo un DM borra la campaña.

**Actualización del §2 (2026-11-21, acciones).** Los permisos de jugador (cada uno lo suyo y el alijo; lo de otro se pide; DM todo; espectador nada) ya no viven solo en la pantalla: están en el dominio (`motivoAccion` en `src/domain/acciones.ts`) y se vuelven a comprobar cada vez que una acción se aplica, también al repetirla sobre lo que guardó otro jugador. El servidor todavía guarda la campaña entera sin mirar cada acción; eso llega al partir el estado en tablas (A1.5).

**Actualización del §2 (2026-11-21, tablas).** Las campañas pueden guardarse por partes (`supabase/08-tablas.sql`). En una campaña así el servidor ya protege dentro de la mesa: solo deja cambiar a los miembros (no a los espectadores), cada jugador cambia su personaje, su inventario y el alijo (las acciones de combate pueden tocar a otros: daño, efectos, descansos de la party), los ajustes son del DM, y a cada navegador solo le manda lo que puede ver: lo de dentro de una bolsa privada solo al jugador de su personaje (ni al DM), los mensajes privados a quien los escribe y a quien van, y del bestiario lo que el DM deja ver (a la vista, solo de vista u oculta) sin sus notas. Lo que sigue sin proteger: el servidor no repite las reglas (confía en que una acción de combate cambia lo que dice), las tiradas salen del navegador, y mientras exista `leer_party` quien tenga el código puede leer la campaña entera por ese camino viejo.

**Contenido del SRD 5.2 (2026-12-07).** La dueña aprueba traer el SRD 5.2 (CC BY 4.0) para que el Máster no tenga que
teclear el contenido: los **monstruos** como fichas de criatura con estadísticas (`domain/fichaCriatura.ts`) y los
**objetos mágicos** como plantillas de la Biblioteca, no en la búsqueda del compendio. Solo el SRD 5.2: el resto del
bestiario de 5etools sigue descartado (A2.3) y ningún objeto mágico de otro libro ni de BG3. Motivo y plan:
`docs/archivo/ANALISIS-CAMPANA-COMPLETA.md` (§3 y fase 2).

**Contenido de los libros oficiales (2026-12-17 y 18).** Cambia lo anterior: entran las criaturas y los objetos mágicos de
todos los libros oficiales de 5etools, de 2014 y 2024, no solo los del SRD. Siguen fuera UA, «Partnered», «Other», Universes
Beyond y todo lo propio de BG3.

**Solo reglas de D&D (2026-12-22).** La app es un tablero virtual con forma de videojuego para D&D 5e y 5.5e. De Baldur's Gate 3
se toma cómo se juega y se ve, nunca sus reglas, ni como reglas de mesa opcionales.

**Una sola fuente de instrucciones (2026-12-22).** `AGENTS.md` sustituye al README como lista de reglas, al traspaso y a las dos hojas
de ruta por ordenador, que pasan a `docs/archivo/`.

**Tras la auditoría jugable (2026-12-26).** Decidido por la dueña con ejemplos de partida (`docs/auditoria/2026-12-26/`):
- Quitar una criatura del mapa en combate la saca también de la cinta de iniciativa.
- Moverse y atacar fuera del propio turno sigue libre y sin aviso (para corregir y para lo preparado).
- Al encender la visión de una escena, el Máster elige antes la luz ambiente: no se explora nada con «Luz del día» de paso.
- Una luz de mano (antorcha) se puede llevar con un arma a dos manos; mientras se lleva, esa arma no ataca.
- Crear objetos o monedas de la nada («Recuperar» de la Biblioteca, el «+» de las bolsas) es solo del Máster. Cambiar la
  saciedad de otra en la Despensa sigue libre. Las raciones son comida y dan 4 puntos de saciedad (la comida de un día).
- El registro de partida empieza cerrado al cargar y Escape lo cierra. «Homebrew» se queda así.
- No se protege en el servidor que un jugador tramposo escriba otros campos de una ficha ajena con acciones como
  «monedas»: «somos amigos».

**Tras la segunda vuelta de la auditoría (2027-01-01).** Decidido por la dueña (`docs/auditoria/2026-12-31/`):
- «Para» del registro vale también para las tiradas: con un privado elegido, la tirada solo la ven quien tira y a quien va
  (como «/gmroll»), no rueda en las demás pantallas y no cuenta para los récords.
- Las fichas ya creadas con el escudo en la mano del arma se corrigen solas al cargar (solo si en la otra mano hay un arma).
- La salvación del enemigo se sigue enseñando como ahora. La trastienda abierta es para toda la party, y el aviso lo dice.
  Tras una tirada de tienda, la jugadora ve «Éxito» o «Fallo», nunca la CD ni el %: solo llegan al Máster.
