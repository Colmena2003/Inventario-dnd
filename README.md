# Cofre de la Compañía

Web en español para jugar a D&D 5e con amigos: empezó como el inventario compartido de una party y está creciendo hasta
ser una **mesa virtual (VTT) como Roll20**, con el aspecto de Baldur's Gate 3 en el tablero.

> **Este README está escrito como prompt de contexto.** Si eres una IA (ChatGPT, Claude u otra) y te lo han pegado,
> contiene todo lo que necesitas saber de la app para **redactar prompts que luego ejecutará Claude Code dentro de este
> repositorio** sin equivocarte de sitio, de reglas ni de proceso. Léelo entero. La sección 10 explica cómo tiene que
> ser cada prompt y trae una plantilla.
>
> Si eres un agente que va a **programar** en el repositorio, esto es el resumen: los detalles están en
> [docs/TRASPASO.md](docs/TRASPASO.md) y en las hojas de ruta de [docs/hoja-de-ruta/](docs/hoja-de-ruta/).

Puesto al día el 2026-12-03.

---

## 1. Qué es y para quién

- **Quién la usa**: una mesa de amigos que juega a D&D 5e. La dueña del proyecto hace de Máster (DM) y es quien encarga
  los cambios; los jugadores entran desde su navegador. No hay cuentas con contraseña.
- **Idioma**: todo lo visible y los comentarios del código, **en español** (de España). Los textos de reglas que vienen
  de 5etools se quedan **en inglés**; solo las etiquetas de la interfaz van en español.
- **Dónde vive**: el código en GitHub (`Colmena2003/Inventario-dnd`). La web se publica sola desde la rama `main`
  (Vercel): **lo que entra en `main` lo ven los jugadores al momento**.
- **Datos**: Supabase (Postgres + tiempo real + almacenamiento de imágenes). Sin Supabase configurado, la app funciona
  en local (las campañas se guardan en el navegador).
- **Ediciones**: la app soporta **D&D 2014 y D&D 2024** a la vez; la campaña (y cada personaje) elige la suya.

## 2. Las dos webs: el Cofre y la Mesa

Son **dos webs separadas sobre la misma campaña** («el inventario y el VTT son cosas completamente distintas»). Cada
pantalla nueva va en **una** de las dos, nunca en las dos.

### El Cofre (dirección normal)

Todo lo de la party fuera del tablero. Secciones en un menú desplegable a la izquierda (`Cajon` en `src/ui/Marco.tsx`).

- **Inventario grupal e individual**: una columna por personaje con su equipo en ranuras, rejilla de objetos con
  arrastrar y soltar, alijo común, carga, sintonización (máx. 3), objetos malditos, bolsas (contenedores con su propia
  ventana), dividir pilas, privacidad.
- **Ficha calculada** (`src/domain/hoja.ts`): características, CA, ataque y daño, salvaciones, habilidades, pasivas,
  iniciativa, velocidades, PV, CD de conjuros, sentidos, resistencias… Cada objeto y efecto aplica sus modificadores; al
  pasar el ratón por un número se ve de dónde sale.
- **Creador de personajes y subida de nivel** (`src/ui/creador/`): asistente por pestañas (Origen · Clase ·
  Características · Conjuros · Equipo · Resumen), con todas las razas, clases, subclases, trasfondos y dotes del
  compendio, y cada elección como menú visual.
- **Compendio** (datos de 5etools, libros oficiales): conjuros, clases y subclases con sus rasgos por nivel, razas,
  trasfondos, dotes y opciones de clase, y armas, armaduras y escudos base. Selector de edición en las búsquedas.
- **Conjuros y rasgos automatizados**: lanzar conjuros con espacios, concentración, efectos temporales, recursos de
  clase (ki, puntos de hechicería, furia…), descansos.
- **Tesoro y monedas** (pc, pp, pe, po, ppt), reparto de botín, **despensa** con regla casera de hambre, **biblioteca**
  de objetos, **bestiario de la party**, **diario** (Máster y jugadores), **personajes conocidos** (PNJ que apunta la
  party), **tiendas** con regateo en directo y **Atlas** (mapa del mundo con marcadores; viajes en km).
- **Estadísticas y récords** (mayor golpe, críticos, suerte con el d20…).
- **Dados 3D** (three.js + cannon-es) y **registro de partida** con tarjetas de tirada; el resultado sale del generador
  aleatorio del navegador y la física solo lo pinta.

### La Mesa (`#mesa`, `src/ui/mesa/`)

El tablero virtual, a pantalla completa y con HUD **inspirado en Baldur's Gate 3** (en latón y cuero, no neón).

- **Lienzo PixiJS 8** (`src/tablero/`): escenas con mapa (hasta 8000 px), cuadrícula cuadrada, zoom y desplazamiento.
- **Fichas (tokens) en el mapa** con un único componente de token (`src/ui/Token.tsx`): vida como velo rojo, CA en un
  escudo, insignias de condiciones y efectos.
- **Mover y medir** en pies, con la regla de diagonales que elija el Máster.
- **Combate en el tablero**: cinta de iniciativa arriba (solo durante el combate), turnos, «Tu turno», tirar iniciativa.
  **No existe ninguna ventana de Combate aparte** y no debe volver.
- **Barra de mano** abajo (como la de BG3, `BarraMano.tsx`): token, armas equipadas, acciones, conjuros y objetos sacados
  de la ficha, coste en acción/adicional/reacción y espacios de conjuro (cuadritos azules; los de pacto, morados).
- **Plantillas de área** (cono, línea, cubo, círculo) que marcan quién queda dentro; **salvaciones automáticas** de cada
  criatura; áreas persistentes que se quedan en el mapa mientras dura el conjuro.
- **Niebla del Máster** (tapar y destapar a mano).
- **Fichas informativas** (tooltips) fieles a las de BG3: «10~33 Daño», dados, una línea por tipo de daño con su color.
- **Pestañas retráctiles**: Grupo (la party, a la izquierda), Registro (derecha), navegación y herramientas del mapa.
- **Herramientas del Máster**: mapas y escenas, recursos, fichas, bestiario del Máster, PNJ.
- **Reglas de mesa** (`domain/reglasMesa.ts`): lo que depende del gusto del Máster (diagonales 5 o 5-10-5, qué casillas
  pilla una plantilla, descansos, críticos…) se pregunta al crear la campaña con un ejemplo animado y se cambia en
  Ajustes › Reglas de la partida.
- Se adapta a tableta y móvil. El Cofre no: es de escritorio, en un lienzo fijo de 1920×1080 que se escala.

### Roles

Al entrar en una campaña cada navegador elige **DM**, **jugador** (con su personaje) o **espectador**. Un jugador
gestiona lo suyo y el alijo; lo de otro lo **pide** y el otro acepta. El DM puede todo. El espectador solo mira. El
servidor lo comprueba en las campañas guardadas «en tablas».

### Herramientas por campaña

Cada sistema es una **herramienta opcional** que el DM enciende o apaga por campaña (`src/domain/herramientas.ts`):
fichas y estadísticas, creador, compendio, lanzamiento de conjuros, reglas automáticas, despensa y hambre, tesoro,
biblioteca, bestiario, diario, PNJ, recursos, tablero, dados, registro, tiendas, atlas y crafteo (pendiente). Solo el
inventario está siempre.

## 3. Stack y arquitectura

- React 18 + Vite 5 + TypeScript. PixiJS 8 para el tablero, three.js + cannon-es para los dados. Vitest y Playwright.
- **Sin backend propio**: los permisos del servidor están en funciones SQL (`supabase/NN-*.sql`, numerados).

```
src/domain/     reglas puras con su *.test.ts (tipos.ts = modelo; hoja.ts = ficha; acciones.ts = reductor)
src/store/      sesión, sincronización y áreas del estado → useCofre()
src/ui/         pantallas React del Cofre; src/ui/mesa/ las de la Mesa; src/ui/creador/ el creador
src/tablero/    el lienzo PixiJS de la Mesa
src/styles/     un CSS por zona
src/data/       semilla de pruebas y compendio GENERADO (no se edita a mano: scripts/importar-5etools.ts)
supabase/       SQL numerado (lo aplicado se apunta en docs/hoja-de-ruta/ESTADO-COFRE.md)
scripts/        importadores, auditoría de reglas, iconos, capturas, Supabase local, probar-tablas
docs/           traspaso, hojas de ruta, análisis del VTT, plan del creador
diseno/         hojas de diseño (*.dc.html) que se aprueban antes de programar
```

Principios que cualquier cambio tiene que respetar:

1. **Las reglas van en `src/domain/` como funciones puras con pruebas; la pantalla solo pinta.**
2. **Cada cambio de datos es una acción con nombre** (`{ tipo, …, id, fecha, quien }`): las del Cofre en
   `domain/acciones.ts`, **las del tablero en `domain/accionesMesa.ts`**. Los dados se tiran al preparar la acción (la
   acción lleva el resultado); nada de `Math.random` en el reductor. Cada acción tiene su permiso (`motivoAccion`), el
   mismo en pantalla, en el reductor y en el SQL.
3. **Sincronización**: las campañas se guardan en tablas por partes (`e_party`, `e_personajes`, `e_objetos`…) y el
   servidor filtra lo que ve cada uno; alguna campaña antigua sigue en una sola fila JSON. Presencia y efímeros van por
   un canal aparte.
4. **Cambiar el formato de los datos** = subir `VERSION_MODELO` y escribir la migración; la migración nunca cambia el
   contenido.

## 4. Reglas de la casa (no negociables)

Salen de peticiones explícitas de la dueña. Un prompt que las contradiga está mal.

1. **Cofre y Mesa separados** (sección 2). Nada del tablero en el Cofre ni del inventario en la Mesa.
2. **Ediciones 2014 y 2024 en todo**: cada regla o contenido nuevo funciona con las dos y, si hay búsqueda, lleva
   selector de edición (`domain/ediciones.ts`, `ui/Edicion.tsx`).
3. **Todo en pies**: alcances, áreas, velocidades, sentidos y alcance de armas («60 pies»), nunca metros. Única
   excepción: los viajes del Atlas, en km por defecto.
4. **Automatizar la categoría entera**: si falta una automatización («sale como texto», «no se añade a la ficha»), el
   encargo es **todo lo de ese tipo** en todas las razas, clases, subclases, dotes y opciones, no solo el ejemplo. Cada
   elección es un menú visual (cartas o iconos), nunca un párrafo, y se aplica al crear **y** al subir de nivel. Se hace
   con la skill `automatizar-reglas` y la auditoría (`npx tsx scripts/auditoria.ts`).
5. **Compendio**: solo libros **oficiales** de 5etools (fuera UA/playtest, «Partnered», «Other» y Universes Beyond).
   **Ningún objeto mágico ni único de BG3**: solo armas, armaduras y escudos base.
   **Excepción, el SRD 5.2** (decidido por la dueña el 2026-12-07): sus monstruos entran como fichas de criatura con
   estadísticas y sus objetos mágicos como plantillas de la Biblioteca, no en la búsqueda del compendio. Solo el SRD 5.2
   (CC BY 4.0), ningún otro libro. Antes de añadir otra categoría de objetos, preguntar.
6. **Herramientas por campaña**: una pantalla o sistema nuevo es una herramienta opcional (entrada en `HERRAMIENTAS`,
   icono en `ui/Herramientas.tsx`, comprobada con `usa(estado, id)`; si está a medias, `pronto: true`).
7. **Estética de fantasía medieval de D&D, no de videojuego**: cuero, pergamino y oro grabado; esquinas cortadas en vez
   de pastillas redondas; nada de neón ni letras monoespaciadas. **Las cifras en Alegreya**; Cinzel solo para títulos y
   rótulos (su «1» parece una «I»). El HUD de la Mesa imita a BG3, pero en latón y cuero.
8. **Iconos**:
   - Acción, acción adicional y reacción: **siempre** con `IconoAccion` / `CosteConIcono` (iconos de bg3.wiki), nunca
     con texto, y esos iconos no se cambian.
   - En el tablero, **todo icono es el de Baldur's Gate 3** (rasgos, dotes, recursos, espacios, tipos de daño, armas
     base) a través de `ui/iconosBg3.ts`. **Excepción: las condiciones mantienen los iconos propios** de la app.
   - **Tipos de daño**: en todas partes con su icono de BG3 y su color de la wiki, con `ui/danoBg3.tsx`.
   - Conjuros: iconos propios de la dueña (hechos con ChatGPT, skill `integrar-iconos`) o los de BG3.
   - **Monedas**: solo con `Moneda` y `Dinero`/`Precio`/`ValorPo`; nunca «PO» en texto ni emojis.
   - Iconos de interfaz: game-icons.net (CC BY 3.0).
9. **Un solo token** (`ui/Token.tsx`) para retratos y fichas en toda la Mesa; nunca una segunda variante. Los espacios
   de conjuro en la Mesa, con `CasillaEspacios`. Nada de paneles flotantes alrededor del mapa.
10. **Lo que depende del gusto del Máster** → regla de mesa con valor por defecto y ejemplo visual, nunca fijado en el
    código.
11. **Novedades para los jugadores**: cada cambio que vea un jugador añade **un archivo nuevo** en
    `src/ui/novedades/AAAA-MM-DD-HHMM.ts` (ver su `LEEME.md`), escrito para quien juega. Tipos: `nuevo`, `cambio`,
    `arreglo`, `quitado`. Nunca se toca `src/ui/novedades.ts`.
12. **Pruebas sin nube**: el servidor `dev` normal entra en la **campaña real** de los jugadores. Para probar con clics:
    `dev-sin-nube` (variables de Supabase vacías y una campaña local) o `supabase-local` + `dev-local`
    (`.claude/launch.json`). Nunca se prueba sobre una campaña real.
13. **Nada irreversible sin preguntar**: aplicar SQL en Supabase, migrar o borrar campañas, cerrar caminos antiguos,
    borrar columnas o tablas, y cada hoja de diseño antes de programarla.

### Descartado: no proponer

- Importar el bestiario de 5etools con estadísticas estructuradas (A2.3), **salvo las criaturas del SRD 5.2** (regla 5).
- Notas del Máster en pantalla, enlaces del diario, días de la semana, lunas y recordatorios, montones de botín (resto
  de A.4).
- Volver a montar una ventana de Combate.
- Objetos mágicos de BG3 o de cualquier otra fuente en el compendio (los del SRD 5.2 van como plantillas de la Biblioteca, regla 5).
- Voz y vídeo dentro de la app (para eso está Discord).

## 5. Cómo se trabaja: dos ordenadores, ramas y publicación

- **Dos ordenadores a la vez**, cada uno con su bloque para no pisarse:
  - **PC 1 · Mesa**: el tablero. Hoja de ruta `docs/hoja-de-ruta/PC1-MESA.md`, estado en `ESTADO-MESA.md`. Ramas
    `mesa/<tarea>`.
  - **PC 2 · Cofre**: reglas, creador, compendio, servidor y Listado C (PNJ, tiendas, crafteo). Hoja de ruta
    `PC2-COFRE.md`, estado en `ESTADO-COFRE.md`. Ramas `cofre/<tarea>`.
  - Qué archivo es de quién: §2 de cualquiera de las dos hojas de ruta. Lo compartido (`tipos.ts`, `tablas.ts`,
    `acceso.ts`, `herramientas.ts`, SQL) se toca añadiendo **al final**.
  - Si un ordenador necesita un cambio en archivos del otro, lo pide en su `ESTADO-*.md` («Pide al Cofre» / «Pide a la
    Mesa») o lo hace en una rama pequeña aparte.
- **Nunca se trabaja ni se empuja en `main`**: rama → commits en español → `main` traída y fusionada → pruebas y build
  en verde → Pull Request.
- **Al terminar una tarea, Claude pregunta siempre**: «Lo que me has pedido está hecho, ¿lo meto en la página?». Solo con
  un «sí» abre el PR y lo fusiona en `main`.
- **SQL**: archivo nuevo `supabase/NN-nombre.sql` con el siguiente número libre en `main`, idempotente; las funciones que
  redefine llevan `-- redefine <función> desde <archivo>.sql`. Se aplica solo con permiso y en orden.
- **Mensaje para Discord**: cuando una tarea mejora, cambia o quita algo visible de la web, Claude entrega al final un
  texto muy corto listo para pegar en el canal **#updates** del Discord (lo leen jugadores y desarrolladores) y una
  captura que enseña el cambio, guardada en `fuentes/capturas/discord/` (no se sube a git). Formato en la sección 10.
  Cuando se completa una actualización **entera** del Cofre o de la Mesa (no una fase o parte) y está en `main`, el bot la publica
  él mismo en #updates con `scripts/publicar-discord.ts`; las partes sueltas esperan a la entrega completa.
  A cada bug de los canales #bugs-y-errores que se arregle (ya en `main`), Mimic le pone 🤖 (`leer-bugs-discord.ts --arreglado`).
- **Commits**: en español, primera línea corta que diga qué cambia para la mesa, cuerpo breve. Nada de secretos en el
  repositorio (el `.env` solo lleva la URL y la clave pública de Supabase; un secreto iría en `.env.local`).

## 6. Arrancar y comprobar

Hace falta Node 20 o superior (se usa Node 24).

```bash
npm install
npm run dev            # http://localhost:5173 — OJO: se conecta a las campañas reales
npm test               # Vitest: más de 1100 pruebas, todas en verde
npm run test:e2e       # Playwright: Máster y jugadora en dos navegadores, sin nube
npm run probar:tablas  # permisos del servidor contra el Supabase local
npx tsc --noEmit -p .  # tipos
npm run build          # tsc -b && vite build
npx tsx scripts/auditoria.ts                   # huecos de automatización de reglas
npx tsx scripts/captura.ts --vista Individual  # captura con la party de ejemplo
```

Antes de dar algo por hecho: tipos y pruebas en verde con una prueba nueva de lo hecho, build limpio, probado en el
navegador **sin nube** como DM **y** como jugador a 1920×1080 sin errores en la consola, novedad escrita, las dos
ediciones, todo en pies, cifras en Alegreya, iconos con sus componentes y el `ESTADO-*.md` al día.

## 7. Documentos según la tarea

| Tarea | Leer |
|---|---|
| Cualquier cosa, si eres un agente nuevo | `docs/TRASPASO.md` (reglas de la casa, arquitectura, qué no puedes hacer) |
| Tablero / Mesa | `docs/hoja-de-ruta/PC1-MESA.md` + `ESTADO-MESA.md`, `docs/vtt/DECISIONES-TABLERO.md`, `docs/vtt/ANALISIS.md` (Listado B) |
| Reglas, creador, compendio, servidor, PNJ, tiendas, crafteo | `docs/hoja-de-ruta/PC2-COFRE.md` + `ESTADO-COFRE.md`, `docs/creador/PLAN.md` |
| Reglas que «salen como texto» | `docs/creador/PENDIENTE-AUTOMATIZAR.md`, skill `.claude/skills/automatizar-reglas` |
| Integrar una hoja de iconos | skill `.claude/skills/integrar-iconos` |
| Atlas (mapa del mundo) | `docs/hoja-de-ruta/ATLAS.md` |
| Por qué se decidió algo | `DECISIONES.md`, `docs/vtt/DECISIONES-TABLERO.md` |
| Diseño visual original | `HANDOFF.md`, `capturas/`, `diseno/` |
| Qué ha cambiado, contado a los jugadores | `src/ui/novedades/` |

## 8. Estado y lo que falta (resumen al 2026-12-03)

**Hecho**: todo el Cofre descrito arriba. En la Mesa: escenas y lienzo, fichas en el mapa, mover y medir, combate en el
tablero, niebla manual (mínimo jugable), HUD a lo BG3 (iniciativa, Grupo, barra de mano, fichas informativas,
insignias), plantillas de área con salvaciones automáticas, áreas persistentes e iconos de BG3 en todo el tablero.

**Siguiente en la Mesa** (orden de `PC1-MESA.md`): objetivos con probabilidad de acierto, cobertura y ventana de
reacción (M-6); muros, visión y luz enlazadas al inventario (M-7); dibujo, notas, botín en el suelo y tienda desde el
PNJ del mapa (M-8); rendimiento y tableta (M-9); tablero de detective y mapas del mundo con notas (M-10).

**Siguiente en el Cofre**: los huecos de automatización que quedan, crafteo (C-8), avisos de las tiendas y pasar a
tablas las campañas que quedan.

El estado exacto, día a día, está en `docs/hoja-de-ruta/ESTADO-MESA.md` y `ESTADO-COFRE.md` (lo más nuevo arriba).
**Esos dos archivos mandan sobre este resumen.**

## 9. Errores típicos que un prompt debe evitar

- Pedir algo «en la app» sin decir si va en el **Cofre** o en la **Mesa**.
- Pedir una ventana o panel de combate aparte, o paneles flotantes alrededor del mapa.
- Dar distancias en metros, o reglas que solo valgan para una edición.
- Arreglar solo el ejemplo que se ha visto («al yuan-ti le falta Poison Spray») en vez de toda la categoría.
- Pedir que se traduzcan al español los textos de reglas de 5etools.
- Pedir objetos mágicos en el compendio (solo los del SRD 5.2, en la Biblioteca) o iconos de BG3 para las condiciones.
- Pedir que se pruebe en la campaña real, o que se publique en `main` sin preguntar.
- Pedir que se aplique SQL o se migren campañas sin dejar claro que necesita el permiso de la dueña.
- Inventar nombres de archivos o componentes: el prompt describe el resultado y deja que Claude Code busque en el
  código (puede citar los archivos de este README como pista).
- Mezclar en un mismo prompt trabajo de los dos ordenadores, o varias peticiones sin relación.

## 10. Cómo redactar un prompt para Claude Code

Un buen prompt para este repositorio:

1. **Dice en qué web va** (Cofre o Mesa) y, por tanto, qué ordenador y qué tipo de rama (`mesa/…` o `cofre/…`).
2. **Describe el resultado que verá quien juega**, no la implementación: qué aparece, dónde, qué pasa al hacer clic,
   para el DM y para el jugador.
3. **Nombra la referencia visual** si la hay (BG3, Roll20, una captura que se adjunta) y recuerda la estética.
4. **Dice cómo se comporta en 2014 y en 2024**, si toca reglas.
5. **Si es una automatización que falta, pide la categoría entera** y la skill `automatizar-reglas`.
6. **Si depende del gusto del Máster**, pide que sea una regla de mesa con valor por defecto.
7. **Si necesita diseño nuevo**, pide primero la hoja de diseño en `diseno/` para aprobarla.
8. **Pide al final**: pruebas, build, comprobación en el navegador sin nube como DM y como jugador, la novedad para los
   jugadores, el `ESTADO-*.md` al día, el texto y la captura para **#updates** de Discord, y la pregunta «¿lo meto en
   la página?» sin publicar nada antes.
9. Es concreto y de un solo tema. Varias peticiones independientes = varios prompts.

### Plantilla

```
Contexto: proyecto Cofre de la Compañía. Esto va en [la Mesa | el Cofre] → rama [mesa/<tarea> | cofre/<tarea>].
Lee primero [docs/hoja-de-ruta/PC1-MESA.md y ESTADO-MESA.md | PC2-COFRE.md y ESTADO-COFRE.md].

Quiero: <qué debe pasar, contado desde la pantalla, para el DM y para el jugador>.
Referencia: <BG3 / Roll20 / captura adjunta>. Estética de fantasía medieval, cifras en Alegreya.
Ediciones: <cómo funciona en 2014 y en 2024, o «igual en las dos»>.
<Si toca reglas: «Hazlo para toda la categoría con la skill automatizar-reglas».>
<Si hay una decisión de gusto: «Que sea una regla de mesa con este valor por defecto: …».>
<Si es diseño nuevo: «Enséñame antes la hoja de diseño».>

Al terminar: pruebas y build en verde, probado sin nube como DM y como jugador, novedad para los jugadores,
ESTADO al día, texto corto + captura para #updates de Discord, y pregúntame si lo meto en la página.
No apliques SQL ni toques campañas reales sin preguntarme.
```

### Formato del mensaje para #updates de Discord

Muy corto, para jugadores y desarrolladores, con la captura adjunta:

```
**🛡️ <Título corto del cambio>** · <Mesa | Cofre>
<Una o dos frases: qué se puede hacer ahora o qué ha cambiado, y dónde.>
```

## Licencia

El código está bajo licencia [MIT](LICENSE). Los recursos de terceros conservan su propia licencia: los iconos de
game-icons.net son CC BY 3.0 (el crédito sale también en la configuración de la app); los iconos de Baldur's Gate 3 son
de Larian Studios y solo se usan en privado; los textos de reglas de D&D pertenecen a sus titulares (para abrir la app al
público solo valdría el SRD 5.1/5.2, CC BY 4.0).
