# Módulo del Cofre: Atlas (mapa del mundo colaborativo)

> Encargo de la dueña (2026-12-01). Para retomarlo: «Lee `docs/hoja-de-ruta/ATLAS.md` y sigue por la primera fase sin
> terminar (§5)». Lo hecho de cada fase se apunta también en `ESTADO-COFRE.md`.

Un visor del mapa del mundo de la campaña donde la party y el DM van apuntando lo que descubren, viven o escuchan de cada
lugar. **Va en el Cofre** (web normal, cajón de la izquierda), no en la Mesa. Es cartografía limpia: medallones y sellos
de mapa, sin chinchetas ni hilos.

Lee primero `docs/hoja-de-ruta/PC2-COFRE.md` §1 (reglas de la casa) y respétalas todas. Rama `cofre/atlas`, un PR por
fase. Sin commits a `main`.

## 0. Reglas de partida (no negociables)

- **Herramienta opcional.** `atlas` en `HERRAMIENTAS` (`src/domain/herramientas.ts`, grupo `mundo`), con `lema`,
  `incluye` y `sinElla`; icono y color en `ASPECTO` (`src/ui/Herramientas.tsx`); entra solo en las `PLANTILLAS` al quitar
  `pronto`. Todo condicionado con `usa(estado, 'atlas')`. Mientras no esté terminada: `pronto: true`.
- **Confiamos en los jugadores.** Lo secreto (marcadores del DM, lo que hay bajo la niebla) se esconde **en pantalla**
  según el rol (`src/domain/roles.ts`). No se filtra en el servidor ni se parte la imagen del mapa.
- **Distancias en kilómetros por defecto** (excepción a «todo en pies», solo el Atlas). En la escala, el DM puede añadir
  como **opción** millas y días de viaje. El resto de la app sigue en pies.
- **Estética de la casa:** cuero, pergamino y oro grabado (`--fx-*` de `src/styles/ficha.css`), placas con esquinas
  cortadas, gemas sin brillo. Títulos en Cinzel, **números en Alegreya**. Nada de HUD de videojuego.
- **Iconos** de game-icons (`src/ui/iconos.ts`, `src/ui/atlas/iconosAtlas.ts`). Acción, adicional y reacción, con
  `IconoAccion.tsx`.
- **Permisos de siempre:** cada uno gestiona lo suyo y pide lo de los demás. El DM puede todo y un espectador solo mira.
  Un jugador cambia y borra **sus** marcadores y notas; sobre los de otro, solo propone o comenta.
- **Siempre:** entrada en Novedades (archivo nuevo en `src/ui/novedades/`), apuntes en el registro de partida (quién
  puso, confirmó o borró qué), deshacer, pruebas unitarias de `domain/` y prueba a mano **solo en una campaña local**.
- **Datos y servidor:** patrón de tablas de `src/domain/tablas.ts`. SQL nuevo con el siguiente número libre, que pase
  `sqlCadena.test.ts`, y **sin aplicarlo sin permiso** de la dueña.

## 1. Reutilizar, no duplicar

- **Motor del mapa:** el lienzo de la Mesa (`src/tablero/Lienzo.ts` vía `ui/mesa/TableroLienzo.tsx`). Si hay que
  cambiarlo, PR pequeño aparte y «Pide a la Mesa».
- **Imágenes:** `src/domain/imagenes.ts` (`LADO_MAPA` 8000 px, 40 MB por archivo, 200 MB por campaña). Avisar del
  espacio al subir submapas.
- **Notas → Diario** (`src/domain/diario.ts`): la ficha de cada marcador enlaza a un documento del Diario (un lugar, con
  su carpeta), con su visibilidad y su `autor`.
- **Bestiario:** el **libro de la party**, nunca el del Máster.
- **Biblioteca:** respeta `visibilidad.ts` (oculto no aparece; sin identificar sale con su `aspecto`).
- **Calendario y reloj** (`calendario.ts`, `reloj.ts`): fecha de cada parada de la ruta.
- **Despensa y hambre**: si está activa, la regla calcula las raciones del viaje.

## 2. Fases (un PR cada una, en este orden)

### Fase 1: Mapa y marcadores
- El DM sube un mapa; queda fijo. Varios mapas (continente, región, ciudad) con selector arriba.
- Zoom con la rueda, botones +/− y pellizco; arrastrar para desplazarse y «Centrar».
- Marcadores del mismo tamaño en pantalla a cualquier zoom; aviso con nombre y resumen al pasar el ratón.
- Poner una marca: clic derecho o mantener pulsado. Icono, color con significado y estado (rumor → confirmado →
  despejado).
- Marcadores secretos del DM: solo él los ve, semitransparentes; un clic los enseña a todos.

### Fase 2: Ficha del marcador y notas con color
- Ficha lateral que no tapa el mapa: nombre, categoría, descripción y documento del Diario enlazado.
- Notas por entradas, firmadas y en el color del personaje (`Personaje.color`); el DM, un color fijo (oro grabado).
  Contraste garantizado con una función pura en `domain/` (se aclara al mostrar, sin cambiar lo guardado), con prueba.
- Enlaces al Bestiario de la party y a la Biblioteca.
- Submapas: un marcador lleva a otro mapa del atlas («Entrar en la ciudad»), con botón para volver.

### Fase 3: Niebla de guerra
- Interruptor por mapa, solo el DM. Jugadores: niebla opaca que esconde también los marcadores de debajo. DM: la misma,
  semitransparente.
- Pincel de tamaño ajustable y círculo para despejar y volver a cubrir. Guardada como **lista de trazos** (círculos o
  trazos con radio y modo), no como imagen.
- Permiso delegable: el DM marca qué personajes pueden usar el pincel.

### Fase 4: Posición del grupo, ruta y regla
- Emblema «la party está aquí», distinto y arrastrable. Cada movimiento añade una parada con la fecha del calendario;
  línea punteada discreta que se puede ocultar; paradas que se borran o corrigen.
- Regla entre dos o más puntos: **km por defecto** en cuanto el DM fija la escala («de aquí a aquí hay 100 km»).
  Opcional: millas y días de viaje según el ritmo (lento 18 mi ≈ 29 km/día, normal 24 mi ≈ 39 km/día, rápido 30 mi ≈
  48 km/día). Con «Despensa y hambre», raciones necesarias.

### Fase 5: Filtros
- Barra discreta por categoría, estado, autor de las notas y secretos (solo el DM). Recordados por campaña en
  `localStorage`.

## 3. Sincronía
Todo se guarda en la campaña y se sincroniza en tiempo real con Supabase; en campañas locales, igual en el navegador.

## 4. Terminado (por fase)
Pruebas en verde, build, prueba de dos navegadores si toca la sincronía, probado a mano (DM, jugador, móvil) en una
campaña local, novedad, entrada en `ESTADO-COFRE.md` y PR abierto. Sin fusionar a `main` sin el sí de la dueña.

## 5. Estado

- **Fase 1 · hecha** (2026-12-01, PR de `cofre/atlas`). Ver «Decisiones de la fase 1» abajo. SQL `19-atlas.sql` escrito,
  **sin aplicar**: hasta que se aplique, el Atlas solo guarda en campañas locales (y sigue `pronto`).
- Fases 2 a 5: por hacer.

### Decisiones de la fase 1
- **Datos:** una tabla nueva, `e_atlas` (`supabase/19-atlas.sql`), con una fila por mapa y por marca (`clase`). Todas
  `observador`: lo secreto lo esconde la pantalla (`marcasDeMapa`).
- **Acciones:** `domain/accionesAtlas.ts` (como `accionesMesa.ts`), enchufadas con una línea en `acciones.ts`; nombres en
  `tiposAtlas.ts`; todas se deshacen (`deshacer.ts` sabe leer y escribir filas `atlas` y quién puede deshacerlas).
- **Mapas:** los sube el DM. La imagen va a Recursos (carpeta «Atlas», compartida con todos) y el mapa del atlas la
  enlaza (`recursoId`). Quitar un mapa del atlas se lleva sus marcas, no la imagen. Delegar la subida («o quien él
  permita») se deja para la fase 3, junto al permiso del pincel.
- **Marcas:** clic derecho, mantener pulsado o Alt + clic (el «ping» del lienzo). Mover: menú «Mover» y clic en el sitio
  nuevo (no se arrastran, para no moverlas sin querer).
- **Registro de partida:** un «/me» firmado («Ana marcó «Cueva» en Región (rumor)»), que el chat sí enseña. Lo secreto
  no se anota hasta que el DM lo enseña.
- **Visor:** `TableroLienzo` de la Mesa tal cual, sin cuadrícula; sin cambios en `tablero/`.
- **Móvil:** el Cofre entero se ve como lienzo de escritorio escalado (no tiene modo compacto); el pellizco y la
  pulsación larga funcionan, pero todo se ve pequeño. Si se quiere un Atlas cómodo en móvil, hace falta modo compacto
  en el Cofre (fuera de este encargo).
