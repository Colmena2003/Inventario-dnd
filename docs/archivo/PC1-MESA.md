# Hoja de ruta · PC 1 · Bloque MESA (el tablero virtual)

> **Archivado el 2026-12-22.** Historia, no instrucciones: lo vigente está en `AGENTS.md` y `docs/HOJA-DE-RUTA.md`.

> Escrita el 2026-11-30 tras un análisis completo del proyecto. Este archivo es para **el primer ordenador** (cuenta
> Colmena2003, el de siempre, con la memoria de Claude, el `.env` y el MCP de Supabase). El segundo ordenador sigue
> `PC2-COFRE.md` **a la vez**: los dos bloques están repartidos para no pisarse. Lo hecho se apunta en
> `ESTADO-MESA.md`, no aquí ni en `ANALISIS.md`.
>
> **Cómo se usa:** abre Claude Code en la carpeta del repositorio y pega:
> «Lee `docs/hoja-de-ruta/PC1-MESA.md` y `docs/hoja-de-ruta/ESTADO-MESA.md` y sigue por la primera tarea sin terminar.
> Enséñame la lista de pasos antes de empezar.»

---

## 0. Dónde estamos (2026-11-30)

- **Listado A** de `docs/vtt/ANALISIS.md`: hecho o descartado. 988 pruebas en verde, build limpio, paquete principal de
  709 kB. Lo que dejó pendiente para el tablero está marcado «falta: tablero» en el párrafo Estado.
- **A.6 decidido** (`docs/vtt/DECISIONES-TABLERO.md`): PixiJS 8 (prueba en la rama `prueba/pixi-lienzo`), confiar
  entre amigos, el servidor filtra lo mínimo más la capa del Máster, cuadrícula cuadrada, mapas de 8000 px y 200 MB por
  campaña con bloqueo; diagonales y plantillas de área son **reglas de mesa** que elige el Máster.
- **La Mesa hoy** (`src/ui/mesa/`): pantalla completa a lo BG3, con el hueco del lienzo vacío, iniciativa arriba solo en
  combate, columna del grupo, pestañas retráctiles de navegación y de herramientas de mapa, la barra de mano
  (`BarraMano.tsx`) llena desde la ficha y el token único (`ui/Token.tsx`). Falta **el tablero de verdad**: Listado B.
- El motor de combate está hecho y dormido para el tablero: iniciativa, turnos, lo que acaba en cada turno
  (`turnos.ts`, `porTurno.ts`), reacciones y Contrahechizo, ataque de oportunidad (`puedeAtaqueOportunidad`),
  salvaciones de área, aplicar desde el registro.

---

## 1. Reglas de la casa

Están en la memoria de Claude de este ordenador (MEMORY.md) y copiadas en `PC2-COFRE.md` §1 para el otro. Las que más
pesan aquí: **Cofre y Mesa separados** (todo esto va en la Mesa), **barra de mano y token** (un solo `Token.tsx`;
nunca un segundo tipo de token; espacios de conjuro con `CasillaEspacios`; nada de paneles flotantes alrededor del mapa),
**estética de fantasía** (BG3 es la excepción permitida, pero en latón y cuero y con nuestros iconos; números en
Alegreya), **iconos de acción** sin cambiar, **reglas de mesa** (lo que depende del gusto del Máster se pregunta, con
ejemplo animado, y se cambia en Ajustes), **todo en pies**, **herramientas por campaña**, **pruebas sin nube** y
**novedades** (ahora un archivo por entrada en `src/ui/novedades/`, ver su `LEEME.md`).

---

## 2. Qué es de cada ordenador

| | **PC 1 · Mesa** (este) | **PC 2 · Cofre** (el otro) |
|---|---|---|
| Solo suyo | `src/ui/mesa/**`, `src/tablero/**` (nuevo: el lienzo PixiJS), `ui/Token.tsx`, `ui/lienzo.ts`, `styles/mesa.css`, `barraMano.css`, `token.css`, `domain/accionesMesa.ts`, `domain/mesaPaneles.ts`, `barraMano.ts`, `vidaToken.ts`, lo nuevo del tablero en `domain/` (escenas, fichas, niebla, muros, reglas de mesa…), `diseno/`, el asistente de campaña (`ui/Inicio.tsx`) y Ajustes › Reglas de la partida (`ui/Configuracion.tsx`), `App.tsx`, `store/mesa.ts`, `docs/vtt/DECISIONES-TABLERO.md`, `ESTADO-MESA.md` | `domain/acciones.ts`, las reglas (`hoja.ts`, `rasgosAuto.ts`, `ataques.ts`, `curado*.ts`…), `src/ui/creador/**`, pantallas del cofre (inventario, fichas, compendio, diario, bestiario, PNJ, estadísticas), `store/areas/**`, `scripts/5etools/**`, importador y auditoría, `src/data/compendio/**`, `docs/creador/**`, `docs/vtt/FASE3-TABLAS.md` (la fase 3 la lleva el PC 2), `ESTADO-COFRE.md` |
| Compartido, con cuidado | `domain/tipos.ts`, `domain/tablas.ts`, `domain/acceso.ts`, `domain/herramientas.ts`, `supabase/*.sql`, `scripts/probar-tablas.ts`, `package.json` y `package-lock.json`, `docs/vtt/ANALISIS.md` | (lo mismo) |

- **Las acciones del tablero van en `domain/accionesMesa.ts`**, nunca en `acciones.ts` (ya está enchufado: tipo,
  permiso, reductor y deshacer; las instrucciones, arriba del archivo).
- Los tipos del tablero, en sus propios archivos (`domain/escenas.ts`…). En `tipos.ts`, solo el campo nuevo de
  `Estado`, **al final**. En `tablas.ts`, `acceso.ts` y `herramientas.ts`, lo nuevo también al final.
- Si una tarea pide cambiar algo del cofre (inventario, reglas, `acciones.ts`): rama pequeña aparte con su PR, o
  apuntarlo en `ESTADO-MESA.md` como «pide al Cofre». Ejemplo previsto: el botín en el suelo (B8) usa `moverObjeto`.
- `ANALISIS.md`: el párrafo Estado está congelado; solo se marcan ✅ las filas del Listado B y C que sean de la Mesa.
- Pruebas de punta a punta nuevas en su propio archivo (`e2e/mesa-*.e2e.ts`).
- **Publicar en #updates sin pasar por la dueña**: igual que en el Cofre, cuando se termina una actualización
  **completa** de la Mesa (la mejora entera, no una fase, tanda o parte suelta) y ya está fusionada en `main`, el bot
  «Mimic» la publica él mismo en #updates con `npx tsx scripts/publicar-discord.ts --texto-archivo <md> --imagen <png>`
  (texto y captura en `fuentes/capturas/discord/`). Las partes sueltas esperan a la entrega completa y salen en un
  solo mensaje.
- **Bugs de Discord arreglados**: cuando un arreglo de un reporte de los canales #bugs-y-errores ya está en `main`,
  Mimic le pone 🤖 a cada mensaje del reporte: `npx tsx scripts/leer-bugs-discord.ts --arreglado <id> [<id>…]` (los ids
  salen al leer el canal). El 🤖, como el ✅, lo da por cerrado.

---

## 3. Git, Supabase y lo que necesita permiso

Las reglas son las mismas que en `PC2-COFRE.md` §3 y §4. En corto:
- Ramas `mesa/<tarea>` desde `main` al día; un commit por paso en español; `git pull origin main` a diario y antes del
  PR; `npm test` y `npm run build`; PR con `gh pr create` (`gh` ya tiene sesión en este ordenador, cuenta Colmena2003). **Desde el 2026-12-02,
  por decisión de la dueña, Claude sube, abre el PR y lo fusiona sin preguntar** cuando las pruebas y el build pasan
  con `main` traída y las comprobaciones del PR están en verde; después le cuenta lo publicado. Nunca directo a `main`:
  `main` se publica sola en la web de los jugadores, así que lo que esté a medias va detrás de la herramienta
  `tablero` o sin enlace.
- SQL: siguiente número libre en `main`; las funciones que se redefinen enteras llevan
  `-- redefine <función> desde <archivo>.sql` y parten de la última versión (`sqlCadena.test.ts` lo comprueba); se
  aplica solo lo que está en `main`, en orden, mirando antes `list_migrations`, y **con permiso para cada paso**.
- **La fase 3 (pasar <campaña-principal> y las demás campañas a tablas) la hace el PC 2** (su tarea C-1). Antes de probar el
  tablero con la campaña real, mira en `ESTADO-COFRE.md` si ya está.
- Necesita el «sí» de la dueña: aplicar SQL, borrar datos y cada hoja de diseño antes de programarla. Subir y fusionar,
  no (ver arriba).

---

## 4. Las tareas, en este orden

Una a una, cada una con su PR. Al terminar cada una: resumen corto (lo hecho, lo que falta, lo que espera decisión o
permiso, la rama o el PR) y **esperar a que la dueña diga «sigue»**. Cada fase deja algo que se puede usar.

### M-0. Preparar el repositorio para dos ordenadores ✅ (2026-11-30)
Novedades en un archivo por entrada, estado por bloque, `sqlCadena.test.ts` y `accionesMesa.ts`. Ver `ESTADO-MESA.md`.

### M-1. B1 · Escenas y lienzo ✅ salvo M-1g (medir en tableta de verdad)
Rama `mesa/b1-lienzo` (y las que hagan falta, `mesa/b1-…`).
1. Traer PixiJS 8 de la rama `prueba/pixi-lienzo` (la prueba es desechable: se rehace limpio en `src/tablero/`). El
   lienzo vive en el hueco de `EsqueletoMesa.tsx`; React solo para el marco y los paneles.
2. **Escenas**: carpetas, miniatura, orden, duplicar, escena preparada sin que la vean los jugadores, **escena activa
   del grupo** y llevar a uno o a todos a otra. Datos en tablas (SQL nuevo con la regla de §3) y acciones en
   `accionesMesa.ts`; la escena de cada uno va ya en la presencia (`store/mesa.ts`).
3. **Lienzo**: arrastrar para mover, rueda para zoom, centrar en mi ficha y en el mapa. Mapas en mosaicos (la prueba
   usa 2048 px). **Capas fijas por tipo** (mapa, cuadrícula, dibujo, fichas, notas, niebla, puntero…) y **capa del
   Máster** (semitransparente para él).
4. **Cuadrícula**: tamaño por casilla, desplazamiento, color, grosor, opacidad; **alinear el mapa** marcando una casilla;
   escala de 5 pies. **Importar mapa** desde Recursos (A1.10 ya da WebP, miniaturas y medidas) o arrastrándolo.
5. Selección (caja, Mayús), menú bajo la selección, clic derecho, Alt+arrastrar duplica, flechas, deshacer.
6. **Ping** del color del jugador (los punteros de los demás se quitaron el 2026-12-01: la web iba peor), el Máster centra la vista de todos, «seguid mi cámara», vista como jugador.
7. **Reglas de mesa** (`domain/reglasMesa.ts`): el paso «Reglas de la mesa» del asistente de campaña (`ui/Inicio.tsx`)
   y Ajustes › Reglas de la partida, con un ejemplo animado por opción. Primeras: **diagonales** (5 pies por defecto,
   5-10-5) y **plantillas de área** (centro por defecto, al menos la mitad, cualquier parte). Revisar las candidatas de
   `DECISIONES-TABLERO.md` (flanqueo, PV de monstruos tirados o medios, iniciativa por grupos, crítico, carga variante,
   descansos) y preguntar a la dueña cuáles entran.
8. Medir: 60 fps con 100 fichas y un mapa de 8000 px en escritorio; **probar en una tableta de verdad** (pendiente de A.6).

### M-2. B2 · Fichas en el mapa ✅
Rama `mesa/b2-fichas`. Una ficha apunta a un actor (personaje o instancia, A2.1/A2.2): los PJ vinculados, los monstruos
numerados al soltarlos («Lobo 1»), con PV tirados o medios según la regla de mesa. Se arrastran desde el grupo, las
fichas, el bestiario del Máster y Recursos. **Todas se pintan con `Token.tsx`** (con su `tokenUrl`, nunca el retrato),
tamaño por categoría o por espacio propio (`espacioDe`, rectangulares incluidos). Placa de nombre, barras con
«Ensangrentado» para los jugadores (`ModoVida` de `vidaToken.ts`, que pasa a ser regla de mesa), iconos de condición,
concentración, caído; auras sacadas de los efectos de la hoja; altura/vuelo; doble clic abre su ficha o su bloque;
bloquear fichas y pausar el movimiento de todos. **SQL pendiente** (pide permiso): que el nivel limitado del bestiario
lleve `espacio` y `tokenUrl`, para que los jugadores vean el token de una criatura.

### M-3. B3 · Movimiento y medición ✅
Rama `mesa/b3-movimiento`. Arrastre efímero (los demás ven el fantasma; se guarda una vez al soltar, canal de A1.6);
regla con puntos intermedios, en pies y con el color del jugador; **ruta con el coste y el movimiento que queda**
(`moverse` de `economia.ts`), en rojo lo que se pasa, Correr duplica; diagonales según la regla de mesa; terreno
difícil; **aviso de ataque de oportunidad** al salir del alcance (`puedeAtaqueOportunidad`, `alcanceArma`); acciones
comunes con botón (correr, retirarse, esquivar, esconderse, ayudar, empujar, agarrar); elegir velocidad (andar, volar…).

### M-4. B4 · Combate en el tablero ✅
Rama `mesa/b4-combate`. Añadir lo seleccionado al combate; el panel de iniciativa deja al Máster **tirarla** (el motor
está); clic en un retrato centra la ficha; la ficha activa resaltada y la cámara la sigue; acción, adicional, reacción
y movimiento del activo con `IconoAccion`; **lo que pasa al cambiar de turno** (`pendientesTurno`: salvaciones,
daño continuo, regeneración, recargas, tiradas de muerte), que se quedó sin pantalla al quitar la ventana de Combate;
el botón de **anunciar conjuro** de una criatura (`anunciar-conjuro`) y su panel de criatura en el mapa (bloque clicable,
legendarias, reacciones); temporizador opcional; guarida en la iniciativa 20.

### M-5. B6.1 · Niebla manual → **MÍNIMO JUGABLE** ✅ (falta la partida de prueba con la dueña y el e2e con dos clientes)
Rama `mesa/b6-niebla`. Rectángulo, polígono, círculo, pincel; cortar y rellenar; rellenar todo; vista previa como
jugador. Lo tapado por niebla no se pinta en el jugador (decisión A.6: el servidor solo filtra la capa del Máster).
**Al acabar**: prueba entera sin nube, Máster y dos jugadores (`e2e/mesa-*.e2e.ts` con dos clientes), en escritorio y
tableta; si el PC 2 ya pasó las campañas a tablas, una partida de prueba con la dueña. Marcar B1–B4 y B6.1 ✅ en
`ANALISIS.md`.

### M-6. B5 · Objetivos, áreas y automatización (empezada: plantillas, salvaciones y áreas que se quedan; objetivos de las armas, alcance, cobertura y probabilidad, hechos)
Rama `mesa/b5-objetivos`. Elegir objetivos en el mapa (T, Mayús) que viajan con la tirada (ya existe el objetivo
marcado y el ataque contra su CA); probabilidad de acertar en % con sus motivos; alcance y desventaja por distancia
(`alcanceDe`, `alcanceArma`); **plantillas de área** (cono, línea, cubo, esfera, cilindro, emanación) desde el conjuro
que **marcan quién queda dentro** según la regla de mesa, y pasan al diálogo de salvaciones que ya existe (A2.8);
cobertura; **ventana de reacción** (Escudo, Contrahechizo, ataque de oportunidad) con preferencia preguntar/siempre/
nunca; números flotantes desactivables; invocaciones y formas ligadas a quien las invoca. Cada paso respeta los
automatismos de A5.7 y se puede deshacer.

### M-7. B6.2–7 · Muros, visión y luz ✅ (en main desde el 2026-12-09; rendimiento, color de las luces, gris de la visión en la oscuridad y reglas de ver el 2026-12-21)
Rama `mesa/b6-vision`. Muros con sus tipos y puertas (abiertas, cerradas, con llave, secretas); **visión sacada de la
hoja** (visión en la oscuridad en gris, vista ciega, sentido sísmico); **luces enlazadas al inventario** (equipar una
antorcha o lanzar *Luz* enciende la luz de la ficha: solo se lee el inventario, no se cambia); oscuridad de la escena
y día/noche con el reloj; niebla de exploración recordada por jugador.

### M-8. B7 y B8 · Dibujo, notas e integración con el cofre
Ramas `mesa/b7-dibujo` y `mesa/b8-cofre`. Lápiz y formas, texto, pines enlazados al diario, enseñar una imagen grande a
todos (Mayús+Z ya lo hace con tokens). B8: **botín en el suelo** (soltar un objeto crea un montón que se recoge con las
peticiones y la carga de siempre; lo que toque reglas del inventario se pide al PC 2), el clic en el PNJ vendedor abre
su tienda (cuando el PC 2 tenga C-7), los dados 3D sobre el tablero, el registro resalta las fichas de cada tarjeta,
récords del combate.

### M-9. B9 · Calidad del tablero
Rama `mesa/b9-calidad`. Rendimiento (60 fps, mosaicos, mipmaps), **tableta** (pinza, arrastre con un dedo, menús
grandes) y las pantallas del Máster en compacto (Recursos, Bestiario, Fichas, PNJ: solo con estilos de `mesa.css`, sin
tocar sus componentes, que son del PC 2), accesibilidad (nombre de cada ficha, teclado), modo espectador para una tele,
exportar e importar escenas, atajos del tablero en su ventana de ayuda (A5.4).

### M-10. Listado C sobre el lienzo
C3 **mapas del mundo** con notas de los jugadores (una escena en modo exploración, sin cuadrícula).
El C2 (**tablero de detective**) **pasó al Cofre** por decisión de la dueña el 2026-12-02: lo hace el PC 2 como
herramienta del cofre (`TABLERO-INVESTIGACION.md`, rama `cofre/tablero-investigacion`), con `TableroLienzo` sin cambios.

### M-11. B10 · Más adelante (solo si la dueña lo pide)
Hexagonal, pisos, superficies con efecto, clima y sonido, botones de acción y macros, generador de mapas. Voz y vídeo:
no (Discord).

---

## 5. Para dar una tarea por terminada

1. `npm test` y `npm run build` pasan.
2. Hay pruebas nuevas donde haya lógica (dominio del tablero, permisos, reglas de mesa).
3. Probada en el navegador **sin nube** (`dev-sin-nube` o `supabase-local` + `dev-local`), como Máster y como
   jugador, en escritorio y en tableta (`resize_window`).
4. Tiene su archivo en `src/ui/novedades/` si lo ven los jugadores.
5. `ESTADO-MESA.md` dice qué se hizo, dónde, qué falta y la rama o el PR.
6. Main traída a la rama justo antes del PR, y el PR fusionado (por Claude, en cuanto todo esté en verde).
