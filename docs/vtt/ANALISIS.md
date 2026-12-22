# Análisis previo al tablero virtual (VTT)

> Referencia, no lista de tareas: lo que falta está en `docs/HOJA-DE-RUTA.md`. Donde propone reglas de BG3, no se siguen
> (`AGENTS.md` §3). El código cita sus apartados (A1.4, B5…).

Fecha: 2026-11-21. Base: `main` en `930a386`.

> **2026-11-22, cambio de rumbo** (detalle en `docs/archivo/TRASPASO.md`, §0): el cofre y la Mesa son dos webs aparte
> (`#mesa`), las herramientas del Máster van en la columna izquierda de la Mesa y el tablero es de momento un boceto.
> Se quitó la ventana de Combate (A3.1): el motor de A3 se queda para usarlo sobre el tablero. Hay bestiario del Máster
> y bestiario de la party, y los jugadores escriben en el diario.

Este documento tiene tres partes:

1. Análisis de los referentes: Roll20, Nivel20, Owlbear Rodeo, Foundry VTT y Baldur's Gate 3.
2. **Listado A**: lo que le falta o hay que arreglar en la app **antes** de empezar el tablero.
3. **Listado B**: lo que hay que ir añadiendo **al tablero** cuando se construya, por fases.

Cada punto lleva entre corchetes el referente del que sale: **[R20]** Roll20, **[N20]** Nivel20,
**[OBR]** Owlbear Rodeo, **[FVTT]** Foundry y su sistema dnd5e, **[BG3]** Baldur's Gate 3. Los tamaños son los de
`docs/auditoria/INFORME.md`: **S** (una sesión corta), **M** (una o dos sesiones), **L** (varias).

---

## 0. Cómo se ha hecho y qué se ha podido leer

| Referente | Qué se ha leído de verdad | Lo que va de conocimiento propio |
|---|---|---|
| Owlbear Rodeo | **Ingeniería inversa del SDK público** `@owlbear-rodeo/sdk@3.1.0` (los 84 archivos de tipos `.d.ts`): modelo de ítems, capas, cuadrícula, niebla, permisos, jugadores, herramientas, interacciones y canal de difusión. Además, la documentación de Imágenes y Niebla. | El aspecto visual y las extensiones de dados e iniciativa. |
| Foundry VTT | Artículos de Muros, Iluminación, Usuarios y Combate; índice de la API v14 (tipos de documento); wiki de dnd5e 6.1: Activities y Active Effects. | Los módulos (midi-qol, Dice So Nice, Sequencer, Item Piles, Simple Calendar…): sus páginas no se leyeron. |
| Roll20 | Portada, curso «Roll20 101», artículos de ayuda «Token Features» y «Hotkeys» (leídos en el navegador; el centro de ayuda bloquea las descargas automáticas). | Iluminación dinámica, hoja 2024, jukebox, teletransportes. |
| Nivel20 | Portada y página del Tablero Virtual. | El detalle de sus fichas y su «registro de combate». |
| Baldur's Gate 3 | No es una web: todo de conocimiento propio del juego. | Todo. |

Antes de nada hay que tener presente la auditoría (`docs/auditoria/INFORME.md`, bloque 2 y «Hoja de ruta hacia el
VTT»). Este análisis la confirma y la amplía; no la contradice. Sus pasos 3 a 11 siguen sin hacer: no hay cuentas,
el estado sigue en una fila y no hay iniciativa, actor común ni alcances con número.

---

## 1. Análisis de los referentes

### 1.1 Owlbear Rodeo: la comodidad y la estética

Es el modelo para **cómo se siente** el tablero: poca interfaz, todo directo sobre el lienzo, nada que configurar
para empezar.

**Modelo de datos (sacado del SDK).** Todo lo que hay en una escena es un `Item` con los mismos campos comunes:

```ts
interface Item {
  id; type; name; visible; locked; zIndex; layer;
  position: {x,y}; rotation; scale: {x,y};
  createdUserId; lastModified; lastModifiedUserId;
  metadata: Record<string, unknown>;   // aquí guardan su estado las extensiones
  attachedTo?: string;                 // un ítem pegado a otro (estado sobre una ficha, jinete sobre montura)
  disableAttachmentBehavior?: ('VISIBLE'|'SCALE'|'ROTATION'|'POSITION'|'DELETE'|'LOCKED'|'COPY')[];
  disableHit?; description?;
}
```

- **Tipos de ítem:** `IMAGE` (mapas y fichas: imagen + `grid {dpi, offset}` + texto), `SHAPE` (rectángulo, círculo,
  triángulo, hexágono), `CURVE`, `LINE`, `PATH` (comandos de trazo), `TEXT`, `LABEL`, `POINTER`, `RULER`
  (inicio, fin y medida), `WALL` (puntos, `doubleSided`, `blocking`), `LIGHT` (radios, caída, ángulos, tipo
  primario/secundario/auxiliar), `EFFECT` (sombreador con mezcla) y `BILLBOARD` (imagen que no escala con el zoom).
- **15 capas fijas, de abajo arriba:** `MAP, GRID, DRAWING, PROP, MOUNT, CHARACTER, ATTACHMENT, NOTE, TEXT, RULER,
  FOG, POINTER, POST_PROCESS, CONTROL, POPOVER`. El usuario no ordena capas: el **tipo de imagen** decide la capa
  (mapa, prop, montura, personaje, adjunto, nota).
- **Cuadrícula:** `dpi` (píxeles por casilla), tipo (`SQUARE`, `HEX_VERTICAL`, `HEX_HORIZONTAL`, `DIMETRIC`,
  `ISOMETRIC`), estilo de línea, escala en texto («5ft») y **cuatro formas de medir**: `CHEBYSHEV` (diagonal = 5),
  `ALTERNATING` (5-10-5), `EUCLIDEAN` y `MANHATTAN`. Funciones `snapPosition` y `getDistance`.
- **Niebla:** formas de niebla con `filled` y «cortar» (la forma recorta la niebla infinita). Modos rectángulo,
  polígono, círculo, pincel, triángulo, hexágono; acciones «rellenar todo», «vista previa como jugador», «unir» y
  «recortar». **Capa única**: al dibujar una forma encima de otra, calcula sola la parte que falta, así no se solapan.
- **Permisos por capa y verbo:** `MAP_CREATE/UPDATE/DELETE`, igual para `FOG, PROP, MOUNT, CHARACTER, ATTACHMENT,
  NOTE, DRAWING, RULER, POINTER, TEXT`, y `CHARACTER_OWNER_ONLY` (cada jugador solo mueve sus fichas).
- **Jugador:** `{id, connectionId, role: 'GM'|'PLAYER', selection, name, color, syncView, metadata}`. El color
  del jugador tiñe su puntero, su selección y su regla.
- **Red:** tres canales distintos, que es justo lo que le falta a nuestro `sincro.ts`:
  1. `scene.items` (persistente, se guarda);
  2. `interaction.startItemInteraction(base)` → devuelve `[actualizar, terminar]`: mientras arrastras, los demás ven
     el movimiento **sin guardarlo**; al soltar se guarda una vez;
  3. `broadcast.sendMessage(canal, datos, {destination: 'REMOTE'|'LOCAL'|'ALL'})` para mensajes efímeros.
  Además `scene.local` (ítems que solo ve uno mismo), `scene.history` (deshacer y rehacer) y metadatos de sala, escena
  y jugador.

**Experiencia de uso (documentación leída):**
- Un **dock** abajo con las imágenes por tipo; se arrastran al lienzo. Un **gestor de recursos** con importador
  (subir o arrastrar varias a la vez, tamaño automático por DPI, columnas o filas, texto por defecto = nombre del archivo).
- Al seleccionar algo sale un **menú pequeño debajo del objeto** (ocultar, bloquear, capa, duplicar, texto, borrar,
  «más»). El clic derecho abre el mismo «más».
- Los mapas se bloquean solos; lo bloqueado se selecciona con doble clic.
- Imantado suave a la cuadrícula; **Ctrl** lo quita mientras arrastras; **Alt + arrastrar** duplica; **espacio**
  mueve la vista mientras dibujas; Mayús para seleccionar varios.
- Lo oculto se ve semitransparente para el DM y no existe para el jugador.
- Barra de herramientas con **modos a la izquierda y acciones a la derecha** dentro de cada herramienta.
- Funciona en tableta (duplicar tiene botón además del gesto).

**Qué copiar:** capas fijas por tipo, menú bajo la selección, interacción efímera al arrastrar, niebla de capa
única, permisos por capa, color por jugador, deshacer, `metadata` como cajón libre. **Qué no:** su estética es neutra y
moderna; la nuestra tiene que ser cuero, pergamino y oro (memoria «estética de fantasía»).

### 1.2 Foundry VTT + dnd5e: la automatización

Es el modelo para **qué automatizar** y cómo guardar los datos.

- **Documentos:** primarios (`Actor, Item, Scene, Combat, ChatMessage, JournalEntry, Playlist, RollTable, Macro,
  Folder, User, Cards, FogExploration`) y embebidos (`Token, Wall, AmbientLight, AmbientSound, Tile, Drawing, Note,
  Region, RegionBehavior` dentro de la escena; `ActiveEffect` dentro de actor u objeto; `Combatant` dentro del
  combate). Una ficha (`Token`) apunta a un `Actor`; si no está vinculada, guarda sus diferencias (`ActorDelta`): así
  cinco goblins comparten plantilla pero tienen PV propios.
- **Permisos:** rol de usuario (Jugador, De confianza, Asistente, DM) y **propiedad por documento**: `NONE`
  (no lo ve), `LIMITED` (ve lo básico), `OBSERVER` (ve todo, no cambia), `OWNER` (cambia).
- **Muros:** cuatro restricciones independientes (movimiento, luz, vista, sonido), cada una ninguna / normal /
  limitada (la primera no tapa, la segunda sí) / por proximidad. Preajustes: muro, terreno, invisible, etéreo,
  **puerta** (abierta, cerrada, cerrada con llave), **puerta secreta**, ventana. Los jugadores no ven ni tocan
  muros; abren puertas con un clic.
- **Luz:** radio brillante y tenue (en unidades de cuadrícula), ángulo, color, animación (antorcha, pulso…),
  «da visión», «la tapan los muros», fuentes de **oscuridad**, transición día/noche de la escena y niebla de
  exploración que se recuerda.
- **Combate:** encuentro ligado a la escena; añadir fichas, tirar iniciativa (todas o solo PNJ), comenzar, siguiente
  turno o ronda (DM), «terminar mi turno» (jugador), saltar derrotados, enseñar un recurso (PV) en la lista.
- **dnd5e 6.x, Actividades:** cada objeto, conjuro o rasgo tiene una o varias actividades: `Attack, Cast, Check,
  Damage, Enchant, Forward, Heal, Save, Summon, Teleport, Transform, Utility`. Cada una lleva tiempo de activación,
  **consumo** (usos, espacios, munición), **objetivo** (alcance, número, área) y efectos aplicables. La tarjeta del
  chat ofrece colocar la plantilla de área y aplicar los efectos a los objetivos.
- **Efectos activos que caducan solos:** fin de descanso largo o corto, **inicio o fin del próximo turno del
  origen o del objetivo**. En combate se programan solos.
- **Módulos (de memoria, no leídos):** *midi-qol* (ataque → impacto contra CA → daño → resistencias → aplicar, con
  salvaciones y reacciones), *Dice So Nice* (dados 3D: ya los tenemos), *Sequencer / Automated Animations* (efecto
  visual al lanzar), *Item Piles* (botín en el suelo, tiendas, cofres), *Simple Calendar* (fecha y hora de campaña),
  *Monk's Combat Details* (aviso de turno, temporizador).

**Qué copiar:** actor/ficha separados con plantilla e instancia, propiedad por documento, tipos de muro y puertas,
duraciones ligadas a turno, actividades con consumo y objetivo. **Qué no:** la complejidad. Foundry pide instalar
servidor, sistema y veinte módulos; aquí todo tiene que venir hecho y desactivable desde *Herramientas*.

### 1.3 Roll20: lo que la gente espera encontrar

- **Fichas:** pueden «representar a un personaje», heredar sus permisos y **enlazar hasta 3–4 barras** a atributos
  de la hoja (PV…). Cada barra con «visible para jugadores» y «editable». Burbujas donde se escribe «-7» y resta.
  **Trampa conocida:** si las barras de un monstruo repetido quedan enlazadas, al herir a un goblin se hiere a todos.
- **Marcadores de estado** (más de 40) con número opcional, en la posición que elija cada uno.
- **Auras:** hasta 2 por ficha, en pies, círculo, cuadrado o hexágono, rellenas o solo borde, con color y opacidad.
- **Placa de nombre**, tinte de color, rotación, **notas del DM** por ficha, descripción para lectores de pantalla.
- **Bloquear posición** de una ficha y **pausar el movimiento** de todos los jugadores.
- **Capas:** mapa, fichas, DM (lo que solo ve el DM), primer plano, iluminación.
- **Atajos** (leídos): Ctrl+O/K/M cambian de capa; **Ctrl+U añade lo seleccionado a la iniciativa**; flechas
  mueven una casilla; E+rueda gira; en la regla, **Q añade un punto intermedio**, **Mayús la deja fija**, **X recupera
  la última**; **Mayús+clic largo del DM centra la vista de todos** («shift-ping»); Z enseña una imagen grande y
  Mayús+Z se la enseña a todos; Ctrl+L, **vista como jugador**.
- **Páginas** (escenas) y la cinta de jugadores para llevar al grupo a otra página.
- Lo demás (de memoria): iluminación dinámica con niebla de exploración, jukebox, *handouts* (documentos que se
  comparten con quien se quiera), tablas aleatorias y mazos, macros y «acciones de ficha», plantillas de tirada con
  botón de daño, teletransportes entre pisos.

**Qué copiar:** barras enlazadas a la hoja, auras, marcadores con número, notas del DM, pausar movimiento, regla con
puntos, ping que centra a todos, vista como jugador, documentos compartibles. **Qué no:** la interfaz densa y vieja,
los permisos difíciles de entender y la trampa de las barras compartidas (nuestro actor común debe evitarla por diseño).

### 1.4 Nivel20: el competidor en español

Leído en su web:
- Gratuito, con anuncios y **Patreon** para quitarlos; **app de Android**.
- Juegos: D&D 2014, **D&D 2024**, Pathfinder 2, D&D 3.5, El Resurgir del Dragón y un sistema «universal» con PDF.
- Personajes y campañas compartibles; **registro de combate** de la campaña para llevar el estado de personajes y
  monstruos, **independiente del tablero**.
- Tablero: mapa con **niebla de guerra por equipos** que se descubre, miniaturas de personajes y antagonistas, dados
  compartidos visibles para todos, **botones de acción personalizables** para tirar rápido.
- Tienen **dos tableros**: el clásico en 3D con miniaturas animadas, que van a retirar, y uno nuevo **2D, ligero y
  apto para móviles y ordenadores poco potentes**. Lo dicen ellos: el 3D no compensaba.

**Lección:** el tablero tiene que ser **2D y ligero**. Los dados 3D (three.js) ya se cargan aparte y deben seguir
siendo una capa encima, no el motor del tablero. Y el **combate sin tablero** (registro o iniciativa) tiene valor
por sí solo: muchas mesas juegan «en la mente».

### 1.5 Baldur's Gate 3: la claridad en combate

Es el modelo para **qué ve el jugador** en su turno. Nada de esto se puede leer en una web; es del juego.

- **Barra de iniciativa arriba** con retratos; el activo grande; los aliados y enemigos con marco de color.
- **Economía de acción visible:** acción, acción adicional, reacción y movimiento restante, gastados en la barra
  (la memoria «iconos de acción» ya fija los iconos de bg3.wiki para esto).
- **Al pasar el ratón sobre un objetivo: probabilidad de acertar en %**, con los motivos (ventaja, cobertura, alto).
- **Ruta de movimiento dibujada** con el coste y lo que queda; aviso si el camino **provoca un ataque de oportunidad**
  o atraviesa una superficie peligrosa.
- **Previsualización del área**: al apuntar un conjuro se marcan las criaturas que quedarían dentro, aliados incluidos.
- **Reacciones con ventana:** «¿Usar Escudo?», «¿Contrahechizo?», con preferencia por reacción: preguntar, siempre
  o nunca.
- Concentración marcada en el retrato; números de daño y curación flotando; «Ensangrentado» en lugar de los PV del
  enemigo; acciones comunes siempre a mano (correr, retirarse, esconderse, empujar, saltar, ayudar).
- Superficies (fuego, grasa, hielo), altura con ventaja y oscuridad que afecta a la percepción.
- Registro de combate con cada tirada desplegable para ver de dónde sale.

**Qué copiar:** la información en el momento justo (%, ruta, área, ventana de reacción). **Qué no:** que el
ordenador decida. En la mesa el DM manda: cada automatismo necesita **«confirmar»** y **«deshacer»** y se puede
apagar por campaña.

### 1.6 Comparativa rápida

| Función | R20 | N20 | OBR | FVTT | BG3 | **Cofre hoy** |
|---|---|---|---|---|---|---|
| Ficha automática 2014/2024 | sí | sí | — (extensiones) | sí | — | **sí, muy completa** |
| Inventario compartido, bolsas, botín | básico | básico | — | módulo | sí | **sí, lo mejor que hay** |
| Dados 3D compartidos | sí | sí | extensión | módulo | — | **sí** |
| Chat con ataque → daño | sí | sí | — | sí | registro | **sí** |
| Iniciativa y turnos | sí | sí | extensión | sí | sí | **no** |
| Monstruos con estado (PV, condiciones) | sí | sí | — | sí | sí | **no** (bestiario de texto) |
| Mapa, fichas, cuadrícula, regla | sí | sí | sí | sí | — | **no** |
| Niebla manual | sí | sí | sí | sí | — | **no** |
| Muros, luz y visión | sí | — | extensión | sí | sí | **no** |
| Plantillas de área y objetivos | sí | — | dibujo | sí | sí | **no** |
| Documentos compartibles y notas del DM | sí | — | notas | sí | — | **no** |
| Cuentas y permisos en servidor | sí | sí | sí | sí | — | **no** |
| Móvil o tableta | app | Android | sí | regular | — | **no** (solo escritorio) |
| Herramientas activables por campaña | — | — | extensiones | módulos | — | **sí** |

La app ya tiene lo que más cuesta (motor de reglas, hoja derivada con desglose, dados, inventario). Le falta todo lo
espacial, el combate por turnos y la infraestructura de red y permisos que un tablero necesita.

---

## 2. Diagnóstico de la app antes del tablero

**Lo que vale tal cual** (la auditoría lo confirma): `hoja.ts` con desglose, `efectos.ts`, `condiciones.ts` y
`ediciones.ts` con reglas por edición; el patrón **preparar/aplicar** de `lanzamiento.ts`, `uso.ts`, `rasgosAuto.ts` y
`descanso.ts`; `dados.ts` y `mesa.ts` (resultado separado de la animación); `registro.ts` con ataque → daño;
`roles.ts` y `peticiones.ts`; `herramientas.ts`, donde el tablero entra como herramienta nueva.

**Lo que bloquea el tablero** (comprobado en el código hoy):

1. Toda la campaña es **una fila JSON** que viaja entera en cada guardado (`src/store/sincro.ts`). Una ficha que se
   mueve varias veces por segundo es imposible así.
2. **Sin cuentas ni roles en el servidor:** el rol vive en `localStorage`. Los SQL `04` y `05` que cierran la base
   están escritos pero, según el informe, **sin probar** contra Supabase.
3. **Lo secreto viaja a todos** (mensajes privados, bolsas privadas, objetos ocultos). Con niebla y fichas ocultas
   del DM, cualquier jugador las vería en la pestaña de red.
4. **No hay actor común:** las criaturas del bestiario tienen `salvaciones: string` y PV de referencia; no reciben
   daño ni condiciones (`src/domain/tipos.ts:564`).
5. **No hay monstruos del compendio:** el importador de 5etools no trae el bestiario, aunque los datos están en
   `fuentes/5etools/data`.
6. **Condiciones como textos** (`condiciones: string[]`, `tipos.ts:317`), sin origen ni duración. Duraciones en
   segundos, sin «hasta el final de tu próximo turno».
7. **No hay ronda, turno ni iniciativa** en el estado.
8. **Alcances y áreas son texto** («60 pies», `tipos.ts:229`; `rango?: string`, `tipos.ts:474`).
9. `Tamano` no tiene **gargantuesco** (`tipos.ts:39`).
10. `nuevoId` = hora + contador por pestaña (`src/domain/reglas.ts:382`): puede repetirse entre navegadores.
11. **Peso de la web:** trozos de 1,56 MB (conjuros), 1,42 MB (clases), 0,97 MB (principal) y 0,57 MB (dados 3D).
    Se cargan aparte, pero un jugador en tableta lo nota.
12. **Solo escritorio** a 1920×1080 (`DECISIONES.md` §6). Casi no hay `@media` en los estilos.
13. `src/store/cofre.tsx` tiene 1125 líneas con todas las operaciones juntas: hay que partirlo antes de añadir las
    del tablero.
14. 369 huecos de automatización pendientes (`docs/creador/PENDIENTE-AUTOMATIZAR.md`); los que tocan combate
    (rasgos con salvación, reacciones, ataques de monstruo) importan más que tamaño o idiomas.

---

## 3. LISTADO A — Antes del tablero

> **Desde el 2026-11-30 se trabaja desde dos ordenadores a la vez** (`docs/archivo/`: `PC1-MESA.md` para el
> tablero y `PC2-COFRE.md` para reglas, compendio, servidor y Listado C). Este párrafo Estado queda **congelado** a esa
> fecha: lo nuevo se apunta en `docs/hoja-de-ruta/ESTADO-MESA.md` y `ESTADO-COFRE.md`. En las tablas de abajo solo se
> marca ✅.

**Estado (2026-11-21):** hechos A1.7 (ids aleatorios), A1.8 (rechazos del servidor), A2.10 (gargantuesco,
`casillasDe` y `tamanoDe` en `distancias.ts`) y A2.11 (multiclase y daño mínimo con `Tirada.minimo`). A1.1 hecho: `04` y
`05` aplicados en Supabase (migración `cerrar_parties`, 2026-11-21). Comprobado con la clave pública: la tabla devuelve
`[]`, `version_party` responde, las imágenes solo se listan con la cabecera `x-party` de su campaña y las URL públicas
siguen sirviendo. Antes de aplicarlo, las últimas 24 h de registros solo tenían llamadas por funciones.
A1.2 hecho: sesiones anónimas activadas en Supabase y `supabase/06-miembros.sql` aplicado (migración `miembros`):
tabla `miembros` con `es_dm` (permiso) y `rol` (lo que lleva puesto), funciones `mi_rol`, `elegir_rol`,
`miembros_party`, `nombrar_dm`; `crear_party` apunta a quien crea como DM. El cliente (`asegurarSesion` en
`sincro.ts`) solo abre sesión si el servidor tiene el 06.
A1.3 hecho en su parte de personajes: `supabase/07-propiedad.sql` aplicado (migración `propiedad`): tablas
`propietarios` y `solicitudes_personaje`; `elegir_rol` exige ser dueño de un personaje con dueño (un DM no);
`pedir_personaje`, `resolver_solicitud`, `asignar_personaje`, `propiedad_party`; `borrar_party` solo para DM. Cliente:
`domain/propiedad.ts`, «¿Quién eres?» con estado de cada personaje y «Pedírselo», solicitudes en la bandeja de
peticiones, dueños en Ajustes › Quién hay, aviso `miembros` por el canal. Los niveles ninguno/limitado/observador/dueño
para criaturas, objetos y documentos quedan para cuando el estado se parta en tablas (A1.5): con una sola fila el
servidor no puede ocultar partes.
A1.4 y A1.9 hechos (2026-11-21): cada cambio es una acción con nombre (`src/domain/acciones.ts`: ~60 tipos, solo
datos, con `quien` = rol, firma y usuario). `aplicarAccion` es el reductor puro: comprueba `motivoAccion` (los
permisos, ahora en el dominio) sobre el estado al que se aplica y llama a las reglas de siempre; los ids nuevos salen
del id de la acción (`conIdsDe`) y la hora es la de la acción, así que repetirla da lo mismo. Lo que depende del
compendio (asistente, subir de nivel, añadir ficha) viaja como resultado (`cambiar-ficha`). La cola de pendientes se
guarda en `localStorage` (`cofre:pendientes:<código>`) y se envía al volver a abrir la campaña; el botón de la campaña
dice cuántos cambios esperan. El editor guarda solo los campos que cambia y las condiciones van con añadir/quitar.
`cofre.tsx` partido en `store/sesion.ts`, `store/base.ts` y `store/areas/` (inventario, ficha, combate, registro,
campaña).
A1.5, fases 1 y 2 hechas (2026-11-21): `supabase/08-tablas.sql` aplicado (migraciones `tablas` y
`tablas_personaje_propio_biblioteca`): tablas `e_party` (ajustes; tesoro), `e_personajes`, `e_objetos`,
`e_biblioteca`, `e_bestiario`, `e_registro`, `e_peticiones`, `e_records`, `e_movimientos`, cada fila con su versión,
`cambio` (para bajar solo lo nuevo), columna `dm` para lo que solo ve el DM y columnas de lectura (`secreto_para`,
`para`/`quien`, `acceso`); `e_borrados`, `e_acciones` (una acción no se guarda dos veces) y `respaldos`. Funciones:
`leer_tablas`, `cambios_tablas` (filtran por miembro y rol con `fila_para`), `aplicar_accion` (miembro, dueño o DM y
versión de cada fila; las acciones de combate pueden tocar a otros), `pasar_a_tablas` (copia en `respaldos`),
`volver_a_fila`, `imagenes_usadas`; `leer_party` monta las campañas en tablas y `guardar_party` les pide recargar.
Dominio: `domain/tablas.ts` (repartir, juntar, diferencias campo a campo) y `domain/acceso.ts` (ninguno, limitado,
observador, dueño; criaturas con «A la vista / Solo de vista / Oculta» y notas del DM). Cliente: `store/sincroTablas.ts`
(`SalaTablas`); las campañas nuevas se crean ya en tablas y las de antes siguen en su fila. Probado: ensayo de la
migración con una copia de <campaña-principal> (nada perdido; 4 entradas del registro con la misma hora cambian de orden),
`scripts/probar-tablas.ts` (30 comprobaciones con tres usuarios anónimos) y `sincroTablas.red.test.ts` (la clase real
con dos navegadores). Falta (fase 3, pide permiso): pasar <campaña-principal> y las otras campañas, y más adelante cerrar
`leer_party`/`guardar_party` para las campañas en tablas mirando antes los registros de la API.
A1.6 hecho (2026-11-21): tres canales. Persistente = las tablas (y el aviso de versión por `party:<código>`); presencia y
efímero por un canal aparte, `mesa:<código>` (`store/mesa.ts`, `domain/presencia.ts`): cada navegador anuncia usuario,
nombre, rol, personaje y escena (null hasta B1); los avisos efímeros no se guardan, caducan solos y tienen tope de
4 por segundo y tipo. Primer uso: «está escribiendo…» en el chat y «en la mesa ahora» en Ajustes › Quién hay. El tipo
`Efimero` está listo para añadir arrastres, punteros y regla con el tablero. Probado con dos navegadores contra
Supabase (`sincroTablas.red.test.ts`). En las campañas de este navegador no hay canal: no hace nada.
A2.1, A2.2 y A2.4 hechos en el dominio y el servidor (2026-11-21), aún sin pantalla (llega con A3.1).
A2.1: `domain/actor.ts`. `actorDe(e, id)` da lo mismo de un personaje (vía su hoja) que de una criatura en combate (ella y
su plantilla): PV y temporales, CA, condiciones con detalle, agotamiento, efectos, salvaciones, velocidades en pies y
defensas. `danarActor` aplica inmunidades, resistencias y vulnerabilidades (en español o en inglés de 5etools; «de
ataques no mágicos» no frena el daño mágico); `curarActor`, `fijarPvTemporalesActor` y `cambiarCondicionesActor` valen
para los dos. Las acciones `cambiar-pv` (ahora con `tipoDano`/`magico`), `pv-temporales`, `condiciones`, `agotamiento` y
`aplicar-efecto` aceptan el id de una criatura; los efectos y la concentración (`uso.ts`) también llegan a ellas.
`hoja()` sigue siendo solo de personajes: la de la criatura es su plantilla hasta el bestiario estructurado (A2.3).
A2.2: `domain/encuentro.ts`. `prepararInstancias` numera («Lobo 3» tras dos) y pone los PV fijos o tirados con los
dados de golpe (sin el tope de dados de la mesa: 21d20 vale); acciones `crear-instancias`, `editar-instancia`,
`quitar-instancias` y `retirar-derrotadas` (suma abatidas al bestiario), solo del DM. `Estado.instancias`, tabla
`e_instancias` (`supabase/09-instancias.sql`, aplicado: migración `instancias`): el DM las crea, cambia y quita;
cualquiera que juegue les aplica daño, condiciones y efectos; la oculta y las notas del DM solo le llegan al DM.
`scripts/probar-tablas.ts` lo comprueba con tres usuarios (39 comprobaciones).
A2.4: `DetalleCondicion` (origen, fuente, desde, duración, salvación con característica, CD y si es al inicio o al
final del turno) en `detalleCondiciones` de personajes e instancias, con la clave de la condición; las condiciones
siguen siendo texto en `condiciones`, así que nada de lo de antes cambia. Las de duración en tiempo acaban con «Pasa el
tiempo» y las «hasta un descanso», al descansar (primer paso de A2.5; el resto, con los turnos de A3).
A3.1 hecho (2026-11-21): herramienta `combate` (grupo «La mesa», encendida por defecto) y pestaña Combate
(`ui/Combate.tsx`, `styles/encuentro.css`). La party y las criaturas en cartas: PV, CA, condiciones con icono, daño con
tipo (pasa por las defensas) y curación; el DM mete criaturas del bestiario (cantidad, PV fijos o tirados, escondidas),
las esconde o muestra, las saca y retira las derrotadas. Los jugadores ven «Ilesa / Herida / Ensangrentada / Derrotada»
en vez de los PV de las criaturas (parte de A3.3). Store: `cambiarPvActor`, `condicionesActor`, `meterCriaturas`,
`editarInstancia`, `quitarInstancias`, `retirarDerrotadas` (`store/areas/combate.ts`). La barra de pestañas se pasa sola
a solo iconos si no cabe (`useCabenPestanas` en `Marco.tsx`): con todas las herramientas ya se salía del lienzo.
A3.2 y A3.3 hechos (2026-11-21): `domain/iniciativa.ts` y `Estado.encuentro` (`{ activo, ronda, turno, orden }`, con
`PuestoIniciativa`: id, tipo, iniciativa, desempate por DES y `sorprendido`). Con tablas es una fila más de `e_party`
(id `encuentro`), sin tabla nueva. `prepararIniciativa` tira (la del personaje, de `hoja().iniciativa`; la de la
criatura, del modificador de DES de su plantilla, con la ventaja o desventaja de sus condiciones); sorpresa por edición
(2014: no actúa en la ronda 1; 2024: desventaja). Acciones `iniciativa` (puestos ya tirados o puestos a mano: el
jugador, solo los de sus personajes), `quitar-de-iniciativa`, `empezar-combate`, `cambiar-turno` (con `desde`, para no
pasar dos veces), `terminar-turno` (el jugador al que le toca) y `terminar-combate`; `quitar-instancias` y
`retirar-derrotadas` sacan también del orden. Los turnos se saltan a las criaturas derrotadas, a los personajes que ya
no están y a los sorprendidos de 2014 en la ronda 1; no a un personaje a 0 PV. Las escondidas no salen en la lista de
los jugadores, pero el turno no se las salta: un id de criatura que el jugador no conoce cuenta como escondida (con
tablas no la recibe) y su pantalla dice «Turno del DM». Pantalla: columna «Iniciativa» en la pestaña Combate
(`ui/Iniciativa.tsx`), con retrato, PV o «Ensangrentada», condiciones, «Conc.», ronda, «¡Te toca!», siguiente/anterior,
tirar (todos, criaturas, los que faltan, con sorprendidos) y fijar a mano. Servidor: `supabase/10-turnos.sql`
(**sin aplicar todavía**): `turnos_permitidos` y nuevas versiones de `aplicar_accion`, `estado_de_tablas` y
`pasar_a_tablas`; un jugador solo puede poner la iniciativa de sus personajes y terminar su turno. Probado en PGlite
(Postgres local), no contra Supabase; `scripts/probar-tablas.ts` lleva las comprobaciones nuevas.
Agrupar monstruos iguales (opcional de A3.2), hecho el 2026-11-22: `prepararIniciativa(…, { agrupar })`. El orden lleva los ids y las iniciativas de las criaturas
escondidas (un jugador podría verlos mirando la red, no en la pantalla).
A3.4 hecho en parte (2026-11-21): `domain/turnos.ts`. Al pasar el turno hacia delante (`cambiar-turno`,
`terminar-turno`, `empezar-combate`) acaban los efectos y condiciones con la duración nueva `{ tipo: 'turno', momento:
'inicio' | 'fin', de?, enTurno? }` (de quien termina y de quien empieza; `enTurno` lo apunta el reductor para que «el
final de su próximo turno» puesto en ese mismo turno no acabe ya, comparando turnos y no horas de navegadores
distintos) y, al dar la vuelta, pasa una ronda (6 s) para todos. `Encuentro.turnoDesde` y `avisos` (lo que ha acabado;
sin lo de las escondidas para los jugadores). `pendientesTurno`: salvación de muerte (una por turno:
`Personaje.muerte.enTurno`) y salvaciones que repiten las condiciones (`DetalleCondicion.salvacion`; acción
`salvar-condicion`, ya tirada, con `salvadaEn` si falla). Pantalla: la duración y la salvación se eligen al poner la
condición en el Combate; las duraciones de turno también en el editor de efectos; pendientes con «Tirar», avisos y
campanada opcional en la columna de iniciativa. SQL: `10-turnos.sql` mete `terminar-turno` en `tablas_tocan_otros` y deja
al jugador cambiar `turnoDesde` y `avisos`. Limitación con tablas: si un jugador pasa el turno, lo que acaba en una
criatura escondida no se actualiza, porque su navegador no la tiene (en campañas de una fila, sí).
Queda de A3.4, porque necesita datos que aún no hay: daño continuo y regeneración, recarga de acciones legendarias
(bestiario estructurado, A2.3) y de reacciones (economía de acción, A2.6).
A3.5 hecho (2026-11-21): `domain/aplicar.ts` y `ui/Aplicar.tsx`. Cada tirada de daño o de curación del registro (la
suelta, el daño de un ataque, las tiradas y el daño de un conjuro, los efectos tirados) lleva «Daño / ½ / ×2 / Curar».
Se eligen los objetivos (personajes y criaturas; las escondidas, solo el DM), cada uno entero o a la mitad, con vista
previa de sus defensas (`previa`). El tipo de daño se lee del motivo (`tipoDanoDeMotivo`). Acciones `aplicar-dano`
(solo el DM; también confirma una propuesta), `proponer-aplicacion` (jugador), `descartar-aplicacion` (el DM o quien la
propuso) y `deshacer-aplicacion` (solo el DM, solo la última y si los PV no han cambiado: `fijarPvActor`). Se anota como
entrada nueva del registro, `tipo: 'aplicacion'`, con los PV y temporales antes y después de cada objetivo; los
objetivos escondidos van marcados y no se enseñan a los jugadores. Tras aplicar daño a quien se concentra, su
salvación de concentración, como siempre. Sin SQL nuevo: aplicar es del DM y proponer solo toca el registro.
No deshace lo que el golpe provocó además de los PV (la concentración perdida, por ejemplo). Sin objetivos marcados en
el mapa: eso llega con A2.8 y el tablero.
A3.6 hecho (2026-11-22): `domain/pedidas.ts` y `ui/Pedidas.tsx`. Entrada nueva del registro `tipo: 'pedida'` (qué se
pide: salvación, prueba o habilidad, con `Hoja.pruebas` nuevo para las pruebas sin habilidad; CD, a quién, en grupo,
solo para el DM y el motivo), con las respuestas dentro. Acciones `pedir-tirada` (solo el DM) y `responder-tirada`
(cada uno la suya; el DM, cualquiera; las ocultas, solo el DM). Una oculta va al registro con `para: 'dm'`
(`privadaPara` en registro.ts): ni el chat local ni el servidor (la misma columna que los privados) se la enseñan a los
jugadores; el 10 lo tiene en cuenta en `pasar_a_tablas`. Los jugadores no ven la CD ni si la superan. Aviso al
jugador cuando le llega una petición. No lleva aún el enlace con A3.5 (aplicar el daño a quien falla con un clic).
A3.7 hecho (2026-11-22): `domain/monstruo.ts` y `ui/Monstruo.tsx`. Sin bestiario estructurado (A2.3), `leerAccion` saca
del detalle y de la descripción de cada acción el bono de ataque, los daños con su tipo y la salvación con su CD (en
español y en el inglés de 5etools). El panel del DM (desde el nombre de la criatura en el Combate) ataca (la tirada
lleva `siguiente` con sus daños: se tiran desde el registro y se aplican con A3.5), tira el daño de lo que no ataca, y
las salvaciones y pruebas de la criatura, con la desventaja de sus condiciones y en privado si está escondida.
Acciones legendarias: `Instancia.legendarias` (`usadas`, `max`; 3 si su plantilla tiene alguna), acción `legendaria`
(solo el DM) y se recuperan al empezar su turno (`alCambiarTurno`). Cuando llegue A2.3, `leerAccion` se cambia por
los datos estructurados y el panel sigue igual.
A3.8 hecho (2026-11-22): `domain/dificultad.ts` y `ui/Dificultad.tsx`. 2014: umbrales por nivel (Guía del DM),
multiplicador por número de monstruos con el ajuste por tamaño de la party; 2024: presupuesto por personaje (baja,
moderada, alta), sin multiplicador. Las tablas están escritas a mano: no hacía falta 5etools. Cuenta las criaturas en
pie; las que no tienen desafío no cuentan y se avisa. «Repartir PX» propone los PX de todas las criaturas del combate
y los suma a partes iguales (acción `repartir-px`, solo el DM; `Personaje.px`).
A3.9 hecho (2026-11-22): `RecordsPj.combate` (`hecho`, `recibido`, `curado`, `abatidos`; `sumarCombate`). Se cuenta al
aplicar desde el registro (la aplicación guarda `de`, quién hizo la tirada) y se descuenta al deshacerla; el daño
puesto a mano en el Combate a un personaje cuenta como recibido. Destacados nuevos en Estadísticas › Récords.
Con esto, A.3 queda hecha salvo lo que espera a A2.3 y A2.6 (daño continuo, legendarias del bestiario, reacciones) y
dos opcionales (agrupar monstruos en la iniciativa; aplicar desde una salvación pedida).
A2.6 hecho (2026-11-22): `domain/economia.ts`. `Economia` en personajes e instancias (acción, adicional, reacción,
objeto y pies movidos); acciones `gastar` y `moverse` (cada uno lo suyo; las criaturas, el DM). Se recupera al empezar
su turno (`alCambiarTurno`) y se limpia al terminar el combate. En combate, `usar-rasgo` y `lanzar-hechizo` gastan lo
que dice el coste de la habilidad (`tipoAccion`). Es un recordatorio: no impide gastar dos veces. Atacar con un arma no
gasta nada solo (Ataque adicional hace varios por acción): se marca a mano. Pantalla: «En este turno» en la columna de
iniciativa y la reacción en cada fila.
A2.8 hecho en parte (2026-11-22): `store/objetivo.ts` (el objetivo que marca cada navegador, como la diana de
Roll20), `EntradaRegistro.objetivos` en las tiradas de ataque (`tirarYAnotar` lo añade a las de `claseDe` «ataque»)
y `domain/objetivos.ts` (`contraCa`: el total contra la CA, con el 20 y el 1 naturales). La tarjeta dice contra quién
va y sugiere el resultado (la CA de una criatura solo la ve el DM); quien ataca o el DM lo confirma, como antes. El
diálogo de aplicar (A3.5) empieza con el objetivo del ataque o con el marcado. Falta: varios objetivos a la vez (un
conjuro de área), la salvación de cada objetivo de un conjuro (hoy, con A3.6) y el tablero (señalar en el mapa).
A4.7 hecho (2026-11-22): `domain/copia.ts` (`exportarCampana`, `leerCopia`, `nombreArchivo`) y `importarCampana` en
`store/sesion.ts`. La copia es un JSON con `{ formato: 'cofre-campana', version, exportada, estado }`; importar crea
siempre una campaña nueva («… (copia)», sin el combate en marcha) y entra como DM. Las imágenes van como enlaces.
Limitación: con tablas, la copia del DM no lleva lo de dentro de las bolsas privadas de los jugadores (no le llega).
Útil antes de la fase 3 de A1.5: descargar una copia de cada campaña real antes de pasarla a tablas.
A4.1 hecho (2026-11-22): herramienta `diario` y pestaña Diario (`domain/diario.ts`, `ui/Diario.tsx`). `Documento`
(título, carpeta, texto, imagen, `compartido`: todos, nadie o una lista de personajes); acciones `guardar-documento` y
`borrar-documento` (solo el DM). Tabla nueva `e_documentos` con `acceso` y `para` (`columnasDocumento`): el servidor
solo manda cada documento a quien puede verlo (`nivel_fila`, misma regla en `acceso.ts`); sin servidor lo filtra la
pantalla (`puedeVerDocumento`). SQL: `supabase/11-documentos.sql` (**sin aplicar**; probado en PGlite). Sin él, en las
campañas en tablas no se puede guardar un documento (las de una fila, sí). Falta: notas del DM por personaje y por
criatura (ya hay `notasDm`), enlazar documentos entre sí y, con el tablero, por ficha del mapa.
A4.3 hecho (2026-11-22): `domain/tablasAleatorias.ts` (`leerTabla`, `tirarEnTabla`, `filaDe`). Una tabla es un documento
del diario con `tabla: { dado, filas }`: se comparte y se protege como cualquier documento, sin SQL nuevo. Se escribe
una fila por línea, con número o rango, o sin números (se numeran solas y el dado es 1dN); admite su propio dado
(2d6). Tirar va al registro con lo que sale (en privado si la tabla no es para todos) y la tabla resalta lo último.
No trae las tablas de 5etools (no están en el repositorio): se escriben a mano.
Unión de A3.5 y A3.6 (2026-11-22): `danoPorSalvacion` en pedidas.ts; en la tarjeta de una salvación pedida con CD, el
DM escribe el daño y su tipo y se aplica (A3.5) entero a quien falló y la mitad o nada a quien la superó.
A5.4 hecho (2026-11-22): `ui/Atajos.tsx`. 1–9 (pestañas disponibles), R (registro), Espacio en combate (DM: siguiente
turno; jugador: terminar el suyo) y ? (ventana con todos, también los de antes). Sin modificadores para no pisar los
que había; se callan mientras se escribe o con un diálogo abierto. También en Ajustes › Atajos de teclado.
A5.2 en parte (2026-11-22): el paquete principal baja de 1.123 kB a 775 kB (de 363 a 262 kB comprimido). Se cargan al
abrirlos el creador, la subida de nivel y el panel de rasgos (EditorPersonaje), el editor de conjuros
(`EditorConjuroDiferido.tsx`), el cuerpo del registro (`PanelChat.tsx` es el armazón; las tarjetas, en `Chat.tsx`) y
las novedades. `ui/vidaCombate.ts` (no `vida.ts`: en Windows chocaría con `Vida.tsx`) saca `TIPOS_DANO` y `estadoVida` de Combate para que el registro no arrastre el combate.
También el editor de objetos: el diálogo se carga al abrirlo (`EditorObjetoProvider.tsx`) y sus campos compartidos
viven en `camposEditor.tsx` (EditorObjeto los vuelve a exportar). Para seguir: los iconos (`iconosJuego.ts`, 92 kB de
trazados) y lo que el inventario no necesita al abrir. El objetivo del análisis (< 500 kB) aún no se alcanza.
Después (A2.6–A4.4) el paquete volvió a 801 kB; el motor del creador y de la subida de nivel (`creador.ts`,
`progresion.ts`, `decisiones.ts` y lo que arrastran) sale de él con `store/motorCreador.ts`: lo registran sus pantallas
al cargarse y el store lo usa desde ahí. Queda en 756 kB (256 kB comprimido).
A5.2, iconos (2026-11-30, rama `funcion/a-peso`): los iconos de objeto (`iconosObjeto.ts`, 48 kB) y de clase
(`iconosClase.ts`, 26 kB) salen del paquete principal; `cargarIconos` (iconosJuego.ts) los trae justo después de abrir y
App.tsx vuelve a pintar. Al abrir quedan los básicos (libro, pergamino, espada, bolsa) y los dados. Medido con
`npm run build`: el paquete principal pasa de 842 kB (285 comprimido) a 774 kB (257 comprimido). El compendio ya iba
aparte, en un archivo por categoría con su huella en el nombre (el navegador los guarda y solo baja los que cambian).
Después, los diálogos que se abren con un clic (decidido por la dueña: solo diálogos, el motor de reglas no): el
descanso, el detalle de objeto y el editor de personaje dejan su contexto en `descansoCtx.tsx`, `detalleCtx.tsx` y
`editorPersonajeCtx.tsx` (lo que la app necesita siempre) y su ventana se carga al abrirla; también los diálogos de usar
un rasgo y de lanzar un conjuro (RasgoPiezas.tsx, FichaConjuros.tsx) y la pantalla de elegir campaña (App.tsx). El
paquete principal queda en **700 kB (235 comprimido)**. Sigue por encima de 500: lo que queda es el motor de reglas
(`acciones.ts` y lo que arrastra, ~300 kB) y las pantallas del cofre que se ven al abrir; cargar el motor por partes es
un cambio grande, aplazado. La configuración (13 kB) se queda: su botón y su panel van juntos.
Reloj de campaña (A2.5 y primer paso de A4.4, 2026-11-22): `domain/reloj.ts`, `Estado.reloj` (segundos desde el día 1)
en su propia fila de la party (`reloj`, la puede cambiar cualquiera que juegue). Avanza con `pasar-tiempo`, los
descansos (1 h y 8 h) y las rondas (`alCambiarTurno`); `fijar-reloj` es del DM. Se ve bajo el nombre de la campaña
(`ui/Reloj.tsx`). El SQL 11 lo lleva a `estado_de_tablas` y `pasar_a_tablas`. Falta un calendario con meses (Harptos…)
y unirlo al hambre (hoy «Pasa el tiempo» de la despensa ya lo mueve).
A5.7 en parte (2026-11-22): `domain/automatismos.ts`. Interruptores por campaña (`party.reglas.automatismos`, solo se
guardan los apagados; acción `automatismo`, del DM): concentración, lo que acaba en cada turno, gasto de acción al usar
rasgos y salvaciones pedidas en el turno. Dependen además de la herramienta «Reglas automáticas». Modo «pedir
confirmación» (`modoAutomatismo`: auto / confirmar / apagado; se guarda `false` o `'confirmar'`): la concentración se
pide al jugador como tirada pedida con `concentracion` (puede pedirla quien maneja al personaje; si la falla, su navegador
manda `terminar-concentracion`, sin SQL nuevo), y el gasto de acción se pregunta en los diálogos (`sinGasto` en
`usar-rasgo` y `lanzar-hechizo`). Falta llevar ahí los automatismos de antes (0 PV, rasgos con receta).
A5.7 terminado (2026-11-30, rama `funcion/a-automatismos`): seis interruptores más en `AUTOMATISMOS`, cada uno
encendido o apagado (sin «pedir confirmación»: o ya piden un clic —aplicar, reaccionar, resolver el turno— o pasan
dentro de otro cambio). `ceroPv`: caer a 0 PV (inconsciente, adiós a la concentración, levantarse al curar en
`reaccionarPv`), fallos y daño masivo (`recibirDano`), la tirada de muerte del turno y el panel de la ficha. `recetas`:
`recetaDe` (Imposición de manos, Segundo aliento, Furia, maniobras, Disparo arcano, metamagia…) y
`acabarFuriaConPesada`. `salvacionesArea`: el «Tirar las salvaciones» del diálogo de aplicar (A2.8). `reacciones`:
`reaccionesDe` (Escudo, Contrahechizo…) y `reaccionesCriatura` (A2.9). `porTurno`: daño continuo, regeneración y recarga
en `pendientesTurno` (A3.4), que ya no depende entero de `pendientesTurno`: este queda para las condiciones que se
repiten. `avisoNivel`: «¡Puede subir de nivel!». `cambiarAutomatismo` rechaza un id que no existe; el tipo guardado es
`IdAutomatismo`. La acción `automatismo` ya existía (solo el DM): sin SQL nuevo. Probado en «Mérida» sin nube: con
«Caer a 0 PV» apagado, Elinor queda a 0 PV sin quedar inconsciente; encendido, sí.
A2.7 en parte (2026-11-22): `domain/alcances.ts` (`leerAlcance`, `areaDeTexto`, `textoArea`). El alcance de los conjuros
(tipo y pies) y su área (esfera, cubo, cono, línea con ancho, cilindro con alto, emanación, radio, cuadrado), del texto
en español del alcance o de la descripción en inglés de 5etools. Probado contra los 965 conjuros: todos los alcances se
entienden y 266 traen área (trinquete). Se enseña en la ficha del conjuro del compendio. Los monstruos también:
`leerAccion` saca el alcance cuerpo a cuerpo y a distancia («reach 5 ft.», «range 80/320 ft.»), que se ve en su bloque.
Los rasgos y conjuros de los personajes también, en su detalle y al lanzarlos; el área se lee además en español
(«un cono de 15 pies»). Falta: guardarlo en el compendio al importar y las armas (normal/largo).
A2.9 en parte (2026-11-22): `domain/reacciones.ts` (`REACCIONES`, `reaccionesDe`, `usarReaccion`; acción `usar-reaccion`,
del propio jugador). Se reconocen por el nombre del rasgo o del conjuro (español o inglés): Escudo, Esquiva asombrosa,
Desviar proyectiles (desencadenante: te atacan) y Represión infernal, Absorber elementos (te dañan). La tarjeta del
ataque y la de la aplicación ofrecen las que el personaje puede usar (con su reacción libre y espacio, si es conjuro).
Usarla gasta la reacción y el espacio, y Escudo pone +5 a la CA hasta el inicio de su próximo turno (la tarjeta del
ataque lo recalcula). Lo demás queda escrito en el registro para aplicarlo a mano. Falta: el ataque de oportunidad
(necesita el tablero), Contrahechizo (desencadenante: alguien lanza un conjuro) y las reacciones de las criaturas.
A4.2 hecho (2026-11-22): herramienta `recursos` y pestaña Recursos (`domain/recursos.ts`, `ui/Recursos.tsx`). Cada
recurso es un documento del diario con `recurso` {tipo, ancho, alto, anchoOriginal, pxCasilla, etiquetas}: se comparte
igual y, con tablas, va en `e_documentos` (sin SQL nuevo; `imagenes_usadas` ya los cuenta). Importar varias a la vez
(botón o soltar): nombre del archivo, tipo por tamaño, mapas hasta 4096 px (1600 si se guardan dentro de la campaña).
La cuadrícula, por casillas de ancho o por píxeles por casilla del original («DPI»), dice lo que mide en pies. El
diario no enseña los recursos. Falta: arrastrarlos al tablero (B1) y fichas con tamaño de criatura.
A4.4 en parte (2026-11-22): `domain/calendario.ts` (`fechaDeDia`, `diaDeFecha`, `textoReloj`, `calendarioParaHoy`,
`leerMeses`). `party.calendario` {tipo: dias | harptos | propio, meses, anyo, era, inicio} traduce el día del reloj a una
fecha; acción `calendario` (del DM; va en la fila `ajustes`, sin SQL nuevo). Harptos con sus 5 festivos y el Encuentro
de Escudos en los años múltiplos de 4. El diálogo del reloj pone la fecha con día, mes y año. Falta: días de la semana,
fases de la luna y recordatorios en fechas (avisar al llegar).
A5.5 hecho (2026-11-23): `domain/deshacer.ts`, `store/historial.ts`, `ui/Deshacer.tsx`. Cada acción de `DESHACIBLES` deja
una huella (`huella`): las filas de `tablas.ts` que tocó y, de cada una, los campos cambiados antes y después (sin
historiales ni récords). Deshacer es la acción `deshacer`, que restaura esos campos solo si siguen como los dejó
(`motivoCambiado`: nunca pisa lo de otro) y con el permiso de cambiarlos a mano (`motivoDeshacer`: lo que alcanzó a
otros personajes, a las criaturas, al reloj o a los ajustes, solo el DM; es lo mismo que mira `aplicar_accion` en
tablas, así que **no hace falta SQL nuevo**). Rehacer = deshacer con la huella invertida. Historial por navegador,
campaña y rol, en memoria (50 pasos). Flechas en la barra del cofre y de la Mesa, Ctrl+Z / Ctrl+Y, y nota en el
registro (solo al DM si toca algo escondido). Las tiradas no se deshacen. Falta: guardarlo al recargar y, con el
tablero, deshacer los movimientos de fichas (B2/B3).
A5.6 hecho (2026-11-28): pruebas con dos clientes sin nube. `scripts/supabase-local/` es un Supabase de mentira en este
PC: PGlite (Postgres en Node, `@electric-sql/pglite`) con `base.sql` (roles `anon`/`authenticated`, `auth.uid()`,
`storage.objects`) y todos los SQL de `supabase/` en orden (cargan los 14, del esquema al 14, también el 10 y el 11),
servido por HTTP como Supabase: sesiones anónimas, funciones (`/rest/v1/rpc`, entrando como `authenticated` con su
usuario y la cabecera `x-party`, así que los permisos son los del SQL), la tabla `pnj`, imágenes en memoria y tiempo
real (protocolo Phoenix: canales, difusión binaria y presencia). Con él: `scripts/probar-tablas.ts --local`
(`npm run probar:tablas`: las 54 comprobaciones con tres usuarios, sin nube), `sincroTablas.red.test.ts` (la clase
`SalaTablas` con dos «navegadores») entra en `npm test`, y `e2e/dos-clientes.e2e.ts` (Playwright, `npm run test:e2e`)
abre la web construida en dos navegadores de verdad: el Máster abre una copia de «Prueba Blancanieves» con secretos
sembrados (`e2e/princesas.ts`) y Blancanieves entra con el código. Comprueba que los mensajes llegan en los dos
sentidos y al momento; que no le llegan, ni en pantalla ni en la red (respuestas y mensajes del tiempo real), la
criatura oculta, la escondida en combate y sus notas, el documento del DM y el de otra, la bolsa privada de otra, el
mensaje privado al DM, uno privado en vivo a Cenicienta ni una tirada «solo para el DM» pedida en vivo; y que,
saltándose la pantalla con su sesión, no puede cambiar los ajustes, destapar al lobo escondido, tocar un documento del
DM o la ficha de otra, ni hacerse DM. Dos hallazgos: (1) pendiente de decidir, como prueba `test.fail` que avisará
cuando se arregle: la **biblioteca de objetos** es de todos y guarda la ficha de lo que hay dentro de
una bolsa privada, así que su nombre le llega a cualquiera (se arregla con A1.3 en objetos); (2) al **crear o importar**
una campaña compartida, `crearSala` abría la sala en tablas y luego cerraba la de una fila, que comparten el canal
`party:<código>` (realtime-js lo reutiliza por nombre): el navegador del Máster se quedaba sin avisos al momento hasta
recargar. **Arreglado** (2026-11-28, con permiso): la de una fila se cierra antes de abrir la de tablas; lo comprueban
`sincroTablas.red.test.ts` (cada cambio llega al otro en menos de 3 s sin refrescar) y la última prueba del E2E. Lo
mismo pasa aún en `npm run dev` al recargar, porque React (`StrictMode`) abre la campaña dos veces; en la web publicada
no, y por eso la prueba usa la web construida (`.e2e-dist`). Falta: más pasos en el E2E según se hagan (objetos ocultos y sin identificar, montones de botín…).
A1.3 en objetos hecho (2026-11-29): `domain/visibilidad.ts`. Tres casos además de las bolsas privadas, en
`Objeto.acceso` ('ninguno' oculto, 'limitado' sin identificar, con `aspecto` {nombre, icono, imagen}) y `Objeto.loVen`
(ids de personajes). Columnas `acceso` y `para` de `e_objetos` (`columnasObjeto`), como en los documentos; `nivelFila`
(acceso.ts) y `nivel_fila` (SQL nuevo `supabase/15-objetos-acceso.sql`, **sin aplicar**) dan 'ninguno', 'limitado' o
'dueno'; de lo sin identificar llegan solo `CAMPOS_LIMITADOS.objetos` (dónde está, cuántos, peso, ranura y su aspecto) y
`completar` (tablas.ts) les pone nombre y dibujo en el navegador sin mandarlos de vuelta. Acciones `visibilidad-objeto` e
`identificar-objeto` (solo el DM, deshacibles); un jugador no toca `acceso`, `loVen` ni `aspecto` (ni editando) y de lo sin
identificar solo cambia lo que ve: el 15 lo exige también en `aplicar_accion` (rechaza lo uno, descarta lo otro) y no le
deja tocar lo que no ve. Lo oculto o sin identificar no se apila. Sin servidor, `vistaPara` (en `CofreProvider`) da a la
pantalla del jugador lo mismo que le daría el servidor. Pantalla: en el menú del objeto, el DM tiene «Identificar»,
«Dejar a la vista», «Dejar sin identificar», «Ocultar a la party» y, en el editor, la sección «Para la party» (lo que ven
y quién lo ve); en la rejilla, lo oculto sale atenuado, lo sin identificar con «?» y lo de solo algunos con borde de
puntos; el jugador no ve la rareza ni el valor de lo sin identificar y no puede editarlo. **Biblioteca** (hallazgo 1 de
A5.6, arreglado): cada ficha lleva `soloPara` (todos sus objetos en bolsas privadas de ese personaje) o `soloDm` (todos
ocultos, sin identificar o de solo algunos), que calcula `sincronizarBiblioteca` solo con lo que ve cada navegador (el DM,
que no ve lo de las bolsas privadas, no destapa nada) y viajan como `secreto_para` y `acceso` de `e_biblioteca`.
Pruebas: `visibilidad.test.ts` (11), `acceso.sql.test.ts` (nivel_fila del SQL = nivelFila del dominio en 10.080
combinaciones, con PGlite), 13 comprobaciones nuevas en `probar-tablas.ts` (67 en total, sin nube) y el E2E (siembra
botín oculto, anillo sin identificar y carta solo para Cenicienta; el DM identifica el anillo desde su menú y a
Blancanieves le llega al momento). Documentos con nivel limitado (que se vea el título y no el texto): no hacen falta
para lo que hay; queda como propuesta (una «carta sellada»: `CAMPOS_LIMITADOS.documentos` = id, título, carpeta).
Falta: aplicar el 15 (pide permiso) y, con el tablero, las fichas del mapa.
A1.10 hecho (2026-11-29): `domain/imagenes.ts`. Mapas hasta `LADO_MAPA` = 8000 px de lado, pero sin pasar de
`PIXELES_MAX` = 16,7 Mpx (Safari en iPad e iPhone deja en blanco los lienzos más grandes): `tamanoSeguro` da el tamaño
de guardado (un 8000×5000 se queda en 5181×3238; un 8000×2000, entero). Se convierten a WebP en el navegador
(`convertirImagen` en `ui/interaccion.tsx`, con `toBlob`; calidad 0,8 los mapas y 0,85 lo demás) y se suben sin pasar
por texto (`subirBlob`). Cada recurso guarda `miniatura` (320 px, la que usa la lista: ya no baja el mapa entero para
enseñarlo pequeño), `ancho`/`alto` reales y `bytes` (`prepararRecurso` en `store/areas/ficha.ts`). Límite de archivo:
40 MB (`motivoArchivo`). Cuota: `usoImagenes` suma lo que hay en la carpeta de la campaña del almacenamiento; en
Recursos el DM ve «Imágenes de la campaña: X MB de 200 MB», con aviso al 80 % y al pasar del 100 % (de momento solo
avisa: la cuota es provisional, `CUOTA_CAMPANA_MB`, y la decide la pregunta 6 de A.6). Sin servidor, como antes: 1600 px
dentro de la campaña y sin barra. El Supabase local (`scripts/supabase-local`) ya guarda bien las subidas (storage-js
las manda como formulario). Probado: `imagenes.test.ts`, y en el navegador un mapa de 8000×5000 importado contra el
servidor local (lista con miniatura de 320×200, detalle de 5181×3238, cuota 2,2 MB) y sin nube (1600×1000).
**Coste** (`scripts/medir-imagenes.ts`; plan gratuito de Supabase consultado el 2026-11-29: 1 GB de almacenamiento y
5 GB de salida sin caché + 5 GB con caché al mes, sin pago por exceso): un mapa grande en WebP pesa de 1,5 MB (pintado,
liso) a 5,3 MB (mucho detalle), y su miniatura de 3 a 30 kB. Una sesión con el DM y cuatro jugadores que ven tres mapas
nuevos baja unos 5 × 3 × 3,5 ≈ 50 MB (el navegador y la CDN guardan lo ya visto); cuatro sesiones al mes, ~200 MB: el
2 % de la salida. Lo que aprieta es el almacenamiento: 1 GB para todas las campañas, así que con 200 MB por campaña
caben unas cinco llenas. Antes, abrir Recursos bajaba cada mapa entero (hasta 4096 px) para la lista; ahora, 30 kB cada uno.
SQL pendiente y A1.5 fase 3, preparados (2026-11-29), **esperan permiso**: `docs/archivo/FASE3-TABLAS.md` con la lista de
pasos. Desde aquí no se puede ver qué hay aplicado en Supabase (lo mira la dueña en *Migrations*): según este documento
faltan el 10 y el 11, de los 12–14 no hay dato y el 15 es nuevo; los quince cargan en orden y pasan las 67
comprobaciones en local. Nuevo `scripts/ensayo-tablas.ts`: el ensayo de la fase 3 con las copias descargadas, entero en
este PC (pasa cada una a tablas en PGlite, la compara campo a campo y la lee como DM y como cada jugador); limpio con la
campaña de princesas.
A2.7 terminado (2026-11-29): el alcance y el área de los conjuros se guardan al importar (`alcancePies` en
`hechizos.json`: los 965, 266 con área; el importador lo calcula con `leerAlcance` y `scripts/5etools/alcancesConjuros.ts`
lo ha puesto en el compendio ya importado), pasan a `DatosConjuro.alcancePies` al aprenderlos y la pantalla los lee con
`alcanceDe` (si falta, del texto). Armas: `alcanceArma` da cuerpo a cuerpo (5, o 10 con alcance) y normal/largo de
arrojadiza y munición en pies (también de «6/18 m»), y cada ataque de la hoja lleva `alcancePies`. Probado con todas las
armas arrojadizas o de munición del compendio y del catálogo. Sin pantalla nueva: lo usará el tablero (B3, B5).
A2.8 terminado sin tablero (2026-11-29): `domain/salvaciones.ts`. `tirarSalvacion` (la de cualquier actor contra una CD:
el personaje con su hoja, la criatura con su plantilla y la desventaja de sus condiciones; la usa también
`prepararSalvacionCondicion`) y `tirarSalvaciones` (varios a la vez). `salvacionDe` saca de la tarjeta del conjuro o del
rasgo (siguiendo el daño tirado desde ella) la característica, la CD y qué pasa al superarla (`alSuperarDe`: mitad o
nada). En el diálogo de aplicar (A3.5), si el daño sale de algo con salvación, el DM marca a todos los de la zona y pulsa
«Tirar las salvaciones»: cada fila enseña lo que sacó (✓/✗) y recibe entero, la mitad o nada (`segunSalvacion`, también
por tipos de daño). `ObjetivoAplicado.salvacion` lo deja en el registro (validado: el resultado tiene que cuadrar con la
CD). Solo el DM tira las de todos (conoce las de las criaturas); si la mesa prefiere que cada jugador tire la suya, sigue
la tirada pedida (A3.6) con su «aplicar a quien falla». Los aliados atrapados al lanzar ya tiraban la suya
(`danoRecibido`). Probado en el navegador: Cenicienta lanza Bola de fuego y el DM la aplica a dos lobos con sus
salvaciones. Falta: los objetivos dentro de una plantilla del mapa (B5).
A2.9 terminado (2026-11-29), salvo lo que pide el tablero. Contrahechizo (`reacciones.ts`, disparo nuevo
`lanzan-conjuro`; texto oficial de 2014 y 2024 en `hechizos.json`): `prepararContrahechizo` según la edición del
personaje que lo usa (2014: falla solo si es de nivel ≤ el espacio; si no, prueba de su característica de conjuros, sin
competencia, contra CD 10 + nivel; 2024: quien lo lanzó salva CON contra su CD) y la acción `contrahechizo` (gasta su
reacción y su espacio, marca `TarjetaLanzamiento.contrarrestado`, quita los efectos que dejó el conjuro, que ahora lleva
su `lanzamientoId`, y en 2024 devuelve el espacio a quien lo lanzó). Pantalla: en la tarjeta del conjuro, el botón a
quien puede (y en 2014, otro con el espacio que lo anula sin prueba) y el sello «X lo contrarresta». SQL: el 15 añade
`contrahechizo` a `tablas_tocan_otros` (comprobado en `probar-tablas.ts`). Reacciones de las criaturas, leídas de su
bloque: `disparoDeTexto` (te atacan, te dañan, lanzan un conjuro, sale de su alcance; en español y en inglés),
`reaccionesCriatura` y la acción `reaccion-criatura` (solo el DM: gasta la reacción de la instancia y lo anota; en privado
si está escondida). Al DM le salen en las tarjetas de ataque, de daño aplicado y de conjuro. Ataque de oportunidad:
`ATAQUE_OPORTUNIDAD` y `puedeAtaqueOportunidad` (en pie, con reacción, sin nada que incapacite); **falta: tablero** (lo
dispara mover una ficha fuera del alcance). La acción `anunciar-conjuro` (el DM dice que una criatura lanza un conjuro de
nivel N, para que le puedan contrarrestar; en 2024 salva su CON) está en el dominio y el store; **falta: tablero** para
su botón (no hay panel de criatura desde que se quitó la ventana de Combate). Arreglado de paso: la mitad al superar una
salvación sale solo si el texto lo dice («mitad», «half»), la misma regla en `salvaciones.ts` y `lanzamiento.ts`.
A3.4 terminado en el dominio (2026-11-29), sin bestiario: `domain/porTurno.ts`. `porTurnoDeTexto` lee el daño al empezar o
acabar el turno («takes 2d6 fire damage at the start of each of its turns», «recibe 1d4 de daño de fuego al comienzo de
cada uno de sus turnos») y la regeneración («regains 10 hit points at the start of its turn»); `recargaDe`, la recarga
(«Recharge 5–6», «Recarga 6»). `pendientesPorTurno` (dentro de `pendientesTurno`) junta, para quien tiene el turno: el
daño o la curación de sus efectos (`EfectoTemporal.porTurno` o lo que digan sus notas), lo que el DM marca a mano en una
criatura (acción `marcar-por-turno`, `Instancia.porTurno`), la regeneración de su plantilla y las recargas de lo que usó
(`usar-recarga`, `Instancia.recargando`). Se resuelven con `resolver-turno` (tirada hecha en el navegador; daño con sus
defensas, curación o d6 de recarga; o «sin efecto» cuando el DM decide que el trol no regenera), una vez por turno
(`turnoHecho`). Cuando el texto pone la salvación y el daño en frases distintas (Castigo abrasador) no se adivina: el DM
lo marca a mano. Sin SQL nuevo. **Falta: tablero**: la columna de turnos que los enseñaba se fue con la ventana de
Combate; el tablero los enseñará en su lista de turnos.
A2.12 en parte (2026-11-29): la auditoría marca lo que afecta al combate (`esDeCombate` en
`auditoriaCompendio.ts`: salvaciones, daño, ataques, reacciones, CA, PV, resistencias, armas; las entradas «solo texto»
se juzgan por su descripción) y `docs/creador/PENDIENTE-AUTOMATIZAR.md` lo pone primero: **222 de 523** huecos (8 notas
a elegir, 98 rasgos de clase que piden elegir, 110 razas/dotes/opciones que la app no aplica, 6 mecánicas de subclase);
después, lo demás (301: idiomas, tamaño, herramientas…). Cerrados después (2026-11-29, rama `funcion/a-huecos-combate`,
con la skill `automatizar-reglas`): las 43 maniobras (receta «Superioridad en combate»), las 16 opciones de Disparo arcano
y las 20 metamagias (su coste en puntos de hechicería), en las dos ediciones; auditoría 523 → 444 y de combate 222 → 158.
Falta: «Resistencia a un daño a elegir» (8, pide un menú en el creador), 98 rasgos de clase que piden elegir, y entradas
sueltas (infusiones, runas, disciplinas elementales, dotes).
A2.12 sigue (2026-11-30, rama `funcion/a-huecos-combate-2`, skill `automatizar-reglas`). Cerrado: «Resistencia a un
daño a elegir» (`EleccionResistencia` en razas y dotes, `modsDeResistencia`, menú `ElegirResistencias` en el creador, la
subida de nivel y el compendio; Scion of the Outer Planes con `segunLista`; Draconblood y Ravenite no tenían resistencia,
`sinResistenciaHeredada` en el importador; `scripts/5etools/resistenciasAElegir.ts` lo pasa al compendio ya importado).
La auditoría reconoce los rasgos cuyo menú se llama distinto (`conMenuDe`: maniobras, disparos arcanos, runas,
disciplinas, infusiones, estilo extra del campeón de 2024). Las reglas de texto valen para rasgos de clase
(`subDeClase`): orden divina y primigenia, golpes benditos y furia elemental de 2024 (con su mejora como `sigue`, y
Lanzamiento potente con su mecánica) y el ataque múltiple del cazador de 2014. Auditoría 444 → 413; de combate 158 → 144.
Después (mismo día): las 33 opciones de clase de combate que se quedaban en texto (runas con su ventaja o
resistencia y su invocación por descanso; invocaciones con sus usos; disciplinas y lo demás como recordatorio; las
infusiones avisan de que van en el objeto) con `curadoOpciones.ts` y `scripts/5etools/opcionesCuradas.ts`; diez dotes y
el minotauro con `curadoDotes.ts`, `curadoRazas.ts` y `scripts/5etools/dotesYRazasCuradas.ts`; y el Círculo de
mortalidad de la tumba (2014 y 2024) con la condición `objetivoA0` de los disparadores.
Selector de resistencia en la ficha (con el sí de la dueña, 2026-11-30): `ResistenciaVariable` (de qué tipos y cuándo
se cambia) en `RasgoClase`, `EntradaDote` y `HabilidadPj`, con `resistenciaElegida`; `domain/resistenciaVariable.ts`
(`resistenciaActiva`, `elegirResistencia`, `motivoResistencia` en `validarHabilidad`); `modsHabilidades` aplica la
elegida; `conSubclase` y `conSubclasesAlDia` la pasan a las fichas. Se guarda con la acción de siempre
(`guardar-habilidad`, sin permiso ni SQL nuevos). Datos: `RESISTENCIAS_RASGOS` en `mecanicasRasgos.ts` (Fiendish
Resilience 2014 y 2024, Elemental Epitome, Aura of Elemental Shielding, Dread Allegiance) y Planar Wanderer en
`curadoDotes.ts`; `scripts/5etools/resistenciasVariables.ts` los pone en el compendio ya importado. Pantalla:
`SelectorResistencia` en la tarjeta del rasgo (`RasgoPiezas.tsx`). La app recuerda cuándo se cambia, no lo impide.
Transmuter's Stone queda fuera: su beneficio va a quien lleve la piedra y puede no ser una resistencia.
**Quedan 47 de combate** (299 en total). Aparte, sin contar como huecos (decidido por la dueña el 2026-11-30), 62
rasgos que solo piden elegir **a quién afectan al usarlos** («each creature of your choice»): no hay nada que elegir
al crear, se marca en la mesa con el diálogo de aplicar (A2.8). Los separa `soloEligeObjetivos` (tipo
`objetivos-al-usar`, `esHueco`); siguen en el trinquete y en su propia sección de `PENDIENTE-AUTOMATIZAR.md`, y si
además piden otra cosa cada vez (Heart of the Storm, Eldritch Cannon) siguen contando. De los 47: la **maestría con
armas** de 2024 (5 clases: hace falta el sistema de maestrías), Transmuter's Stone (2014 y 2024), unos 35 rasgos que
eligen **opción cada vez que se usan** (Rage of the Wilds, Open Hand Technique, Cunning Strike…: hoy se leen en la
tarjeta), Strike of the Giants (su golpe, sin menú) y 4 mecánicas de subclase que dependen del compañero o de la forma
salvaje (Guided Precision, las modificaciones del Reanimator, Circle Forms). Sin SQL nuevo.

A2.12, opciones al usar (rama `funcion/a-huecos-combate-3`): `domain/opcionesUso.ts` (`REGLAS_USO`, `reglaUsoDe` por el
`compendioId` del rasgo, `conOpcion`) con 23 rasgos de las dos ediciones en los que se elige algo cada vez (Golpe
astuto y Golpes taimados, Golpe brutal, Furia salvaje, mano abierta 2014 y 2024, floreos, cañón sobrenatural, descarga
arcana, enjambre, fases lunares, munición mágica, Rallying Surge, Stalker's Flurry, Combat Inspiration, Bolstering
Magic, Infectious Fury y los tipos de daño de Elemental Cleaver, Breath of the Dragon, Elemental Burst, Elemental Rebuke
y Heart of the Storm). En la tarjeta del rasgo, «Al usarlo, elige» (`OpcionesAlUsar` en RasgoPiezas.tsx) manda al
registro la opción con su texto y sus dados. Sin acción ni SQL nuevos (usa el envío de siempre). La auditoría los
reconoce. Huecos 299 → 276; de combate 47 → 24. Quedan 24 de combate: la maestría con armas de 2024 (5 clases, sistema
nuevo), elecciones de armas o herramientas que la app no sigue (Path of the Kensei, Training in War and Song, Tools of
the Trade, Reanimator's Skill Set), Transmuter's Stone (va a quien lleve la piedra), Strike of the Giants, la extensión
de la Furia de 2024 y rasgos cuyo «elegir» no es un menú (Know Your Enemy, Spell Breaker, Arcane Abjuration, Wild Surge,
Spell Bombardment, Guardian Coil, Splintered Summons, Gravity Well), y 4 mecánicas de compañero o forma salvaje.
El paquete principal sube 9 kB (709 kB) por los textos de las opciones.

**Bloque 4 (A4.1 notas y enlaces, A4.4 semana/lunas/recordatorios, A4.5 montones de botín) quitado de la lista por la
dueña el 2026-11-29**: no se hace. Lo ya hecho de A4 (diario, recursos, tablas, calendario, copias) sigue igual.
A5.8 hecho (2026-11-30): `diseno/Combate.dc.html`, hoja de diseño del combate con el formato de las demás: barra de
mano a lo BG3 (A5.9, nueva, idea de la dueña), fichas sobre el mapa (aro de latón y color del jugador, turno,
selección, objetivo, oculta, caída, grande, altura en pies, medallones de condición), cintas de cuero de PV (llena,
ensangrentado, al límite, temporales en acero, 0 PV con tiradas de muerte, y lo que ve un jugador de un enemigo), barra
de iniciativa, economía de acción, tarjetas del registro (ataque, área con salvaciones, reacción), las 18 condiciones,
la vista de tableta con la barra en un cajón, y letra y color. Usa los iconos de la app (`src/assets`, `iconosJuego.ts`
y los de conjuros propios). Se ve con `npm run dev` en `/diseno/Combate.dc.html`. Pendiente del visto bueno de la dueña.
A5.1 hecho (2026-11-30): esqueleto de la Mesa. `ui/mesa/EsqueletoMesa.tsx` sustituye a `TableroBoceto`: el hueco del
lienzo en medio y paneles plegables con el aspecto de `diseno/Combate.dc.html`: iniciativa arriba (`ordenVisible`, ronda,
a quién le toca, retratos con aro de latón, orden en moneda y cinta de PV; de los enemigos, sin números y a cuartos),
herramientas a la izquierda (seleccionar, medir, dibujar, señalar y niebla del Máster, desactivadas hasta B1; el
registro sí abre), grupo (retrato, cinta de PV con temporales y CA) y diario (lo que cada uno puede ver) a la derecha, y
abajo el sitio de la barra de mano (A5.9), que deja libre el botón de los dados. `domain/mesaPaneles.ts` (puro, con
pruebas): qué hay, `leerPaneles` (lo guardado en `cofre:mesa-paneles`, campo a campo) y `margenesLienzo`. Solo la Mesa:
el Cofre no cambia. Probado sin nube como Máster y como jugador, abierto y plegado. Falta: que el panel de iniciativa
deje al Máster tirarla (el motor está; la pantalla, con B4).
A5.3 hecho (2026-11-30): la Mesa en tableta y móvil. `ui/lienzo.ts`: modo compacto (`medirLienzo`, `esPantallaCompacta`,
con pruebas): por debajo de 1280 px de ventana (1400 con pantalla táctil) y **solo en la Mesa**, el diseño pasa a ser de
al menos 480 × 720 y el lienzo toma la forma de la pantalla, así que en una tableta de 1024 × 768 se ve a 1,07 en vez
de a 0,53 (la letra, a su tamaño); el Cofre sigue en escritorio (`DECISIONES.md` §6). El lienzo lleva su `alto` y lo usan
los dados 3D, los menús y las fichas emergentes. En compacto (`mesa.css`, `MEDIDAS_COMPACTO`): asas de 40 px y botones de
44-48, el grupo y el diario se abren por encima del mapa, la columna de herramientas del Máster solo con iconos (la de un
jugador, que solo tiene el tablero, se esconde) y la barra de mano es la ficha corta: retrato, PV, CA, velocidad y lo que
le queda en el turno. Nuevo en los dos tamaños: «¡Te toca!» y «Terminar mi turno» para el jugador (`terminarTurno`) y
«Anterior / Siguiente» para el Máster en la iniciativa (`pasarTurno`). Probado sin nube a 1024 × 768, 768 × 1024 y
375 × 812, como jugador y como Máster, y en escritorio sigue igual. Falta: gestos táctiles (pinza y arrastre con un dedo)
cuando haya lienzo (B1: hoy la Mesa no tiene arrastres); las pantallas del Máster (mapas, recursos, bestiario) no se han
repasado en compacto; y medir PixiJS en una tableta de verdad (A.6).
A.6 decidido (2026-11-30): `docs/vtt/DECISIONES-TABLERO.md`. Motor **PixiJS 8** (prueba en la rama `prueba/pixi-lienzo`,
`/prueba-pixi.html`: 240 fps con 500 fichas y 185 con 1000 en un mapa de 8000×5000 en mosaicos de 2048 px, en una RTX
2060; falta medirlo en una tableta de verdad); **confiar entre amigos** (sin servidor con autoridad); el servidor filtra
**lo mínimo más la capa del Máster** (la niebla tapa en pantalla); cuadrícula cuadrada; mapas de **8000 px y 200 MB por
campaña con bloqueo** (falta cambiar el aviso de A1.10 por el bloqueo); licencias en `DECISIONES.md` §7. Diagonales y
plantillas de área pasan a ser **reglas de mesa**: el Máster las elige al crear la campaña, con preguntas visuales y
ejemplos animados de cada opción, y las cambia en Ajustes (lista de candidatas en el documento). Va con B1, pero el paso
del asistente se puede hacer antes.

Ordenado por dependencia. Lo marcado ⛔ **bloquea** el tablero; lo marcado ★ se puede usar ya sin tablero y da valor
a la mesa desde el primer día.

### A.1 Cimientos de red, datos y permisos ⛔

| # | Qué | Por qué / referente | Dónde | Tamaño |
|---|---|---|---|---|
| A1.1 | **Ejecutar y probar** `04-funciones-por-codigo.sql` y `05-cerrar-parties.sql`, y comprobar las imágenes con la cabecera `x-party`. | Sin esto cualquiera lee todas las campañas. El informe dice que no se ha probado. | `supabase/`, `sincro.ts` | S |
| A1.2 | **Cuentas anónimas** de Supabase por navegador y tabla `miembros (campaña, usuario, rol, personaje)`. El rol deja de estar en `localStorage`. | Sin identidad no hay «esta ficha es mía» [OBR `CHARACTER_OWNER_ONLY`, FVTT propiedad]. | `store/campanas.ts`, `domain/roles.ts`, SQL | M |
| A1.3 | **Propiedad por documento**: ninguno / limitado / observador / dueño, para personajes, criaturas, objetos, documentos y, después, fichas del mapa. | [FVTT] Es lo que decide qué ve cada jugador en el tablero. | `roles.ts` | M |
| A1.4 | **Cambios con nombre** (`{tipo: 'mover-objeto', …, quien}`) en lugar de funciones en memoria; cola guardada en el navegador; `motivoSinPermiso` dentro del dominio. | Se pueden validar en el servidor y no se pierden al recargar. | `sincro.ts`, `cofre.tsx`, `domain/*` | M |
| A1.5 | **Partir el estado en tablas**: personajes, objetos, registro (solo añadir), biblioteca, bestiario, documentos; **lo del DM en tablas que los jugadores no pueden leer**. Una versión por fila. | El paso más caro; el que desbloquea el tablero. | `sincro.ts`, SQL | L |
| A1.6 | **Tres canales** como Owlbear: persistente (tablas), **efímero** (arrastres, punteros, regla, «escribiendo…») y **presencia** (quién está conectado y en qué escena). | [OBR `startItemInteraction`, `broadcast`] | `sincro.ts` (Realtime broadcast + presence) | M |
| A1.7 | Ids con `crypto.randomUUID()`. | Dos navegadores creando a la vez. | `reglas.ts:382` | S |
| A1.8 | Distinguir errores permanentes al guardar (no reintentar sin fin) y decirle al jugador por qué. | Auditoría, leve. | `sincro.ts` | S |
| A1.9 | Guardar la ficha **por campos** y las condiciones con **añadir/quitar**. | Hoy el editor abierto pisa el daño que puso el DM. | `personajes.ts`, `condiciones.ts` | M |
| A1.10 | **Imágenes grandes**: mapas de hasta 8000 px, conversión a WebP, miniaturas, límite de tamaño, dimensiones guardadas y aviso de cuota. Medir el coste de transferencia de Supabase. | Un mapa pesa cien veces un retrato y lo bajan todos. [OBR importador] | `sincro.ts`, almacenamiento | M |
| A1.11 | Partir `cofre.tsx` por áreas (inventario, ficha, combate, tablero) con el mismo patrón. | Ya tiene 1125 líneas. | `store/` | M |

### A.2 Reglas que el combate necesita ⛔

| # | Qué | Por qué / referente | Dónde | Tamaño |
|---|---|---|---|---|
| A2.1 | **Actor común**: personaje, criatura y PNJ comparten PV (y temporales), condiciones, efectos, salvaciones, CA, velocidades y sentidos. `hoja`, `recibirDano` y `aplicarEfecto` aceptan un actor. | [FVTT Actor] Sin él, los monstruos no se pueden herir. | `tipos.ts`, `hoja.ts`, `personajes.ts` | M |
| A2.2 | **Plantilla e instancia**: la criatura del bestiario es la plantilla; cada encuentro crea instancias con PV propios («Goblin 1», «Goblin 2»), tirados o fijos. | [FVTT token no vinculado] Evita la trampa de las barras de [R20]. | `bestiario.ts` | M |
| A2.3 | **Importar el bestiario de 5etools** (MM 2014 y MM 2025) con bloque estructurado: acciones con ataque/daño/salvación, multiataque, rasgos, reacciones, legendarias y de guarida, conjuros innatos, sentidos y velocidades con número, VD y PX. Con edición y licencia como el resto del compendio. Pasar por el skill `automatizar-reglas`. | Todos los referentes lo traen; sin él el DM teclea cada monstruo. | `scripts/importar-5etools.ts`, `data/compendio` | L |
| A2.4 | **Condiciones como objetos**: `{id, origen, desde, duración, salvación al final del turno (car., CD), fuente (conjuro, rasgo)}`. Agotamiento incluido. | [FVTT efectos] Auditoría [Media]. | `condiciones.ts`, `tipos.ts:317` | M |
| A2.5 | **Duraciones ligadas a turno**: «hasta el inicio/fin del próximo turno de X», «1 minuto = 10 rondas», y un **reloj de campaña único** (no por personaje). | [FVTT expiración dnd5e] | `uso.ts`, `efectos.ts` | M |
| A2.6 | **Economía de acción** en el actor: acción, adicional, reacción, movimiento gastado, interacción con objeto; cada rasgo, conjuro y objeto dice qué gasta (ya hay coste en los rasgos). | [BG3] [FVTT activación] | `habilidades.ts`, `lanzamiento.ts` | M |
| A2.7 | **Alcances y áreas con número**: alcance en pies (normal/largo para armas), toque, propio; área con forma (cono, cubo, esfera, cilindro, línea, **emanación** de 2024) y tamaño. En conjuros, armas, rasgos y monstruos. Siempre en **pies**. | [FVTT objetivo] Sin esto no hay plantillas ni «fuera de alcance». | `tipos.ts:229`, `:474`, importador | M |
| A2.8 | **Objetivos**: un ataque o un conjuro apunta a actores; ataque contra la CA del objetivo; salvación de cada objetivo; mitad por éxito; resistencias, vulnerabilidades e inmunidades del objetivo. | [FVTT midi-qol] El registro ya tiene ataque → daño; le falta el «a quién». | `ataques.ts`, `lanzamiento.ts`, `efectosAtaque.ts` | M |
| A2.9 | **Reacciones como datos**, con su desencadenante: ataque de oportunidad, Escudo, Contrahechizo, Represión infernal, Absorber elementos, Desviar proyectiles… | [BG3 ventana de reacción] | `habilidades.ts`, compendio | M |
| A2.10 | Tamaño **gargantuesco** y espacio en casillas por tamaño (diminuto ½, pequeño y mediano 1, grande 2, enorme 3, gargantuesco 4 **como mínimo**). ✅ Hecho, y además (2026-11-30) **espacio propio** en pies, cuadrado o rectangular, en criaturas, personajes e instancias («30» = 6×6 para la Tarasca o el Kraken, «20 × 60» un barco), leído también de «occupies a 30-by-30-foot space»; el actor lleva `tamano` y `espacio` (`distancias.ts`: `espacioDe`, `espacioDeTexto`, `casillasEspacio`). Falta: que el nivel limitado del bestiario incluya `espacio` (SQL). | Para el tamaño de la ficha en el mapa. | `tipos.ts:39` | S |
| A2.11 | Arreglos pendientes de la auditoría: característica de conjuros y defensa sin armadura en **multiclase**, daño negativo en `ataques.ts:95`. | Números mal en combate. | `hoja.ts`, `ataques.ts` | S |
| A2.12 | Priorizar en `PENDIENTE-AUTOMATIZAR.md` los huecos que afectan al combate (rasgos con salvación o daño, ataques, reacciones) frente a idiomas y tamaño. | Memoria «automatizar todo». | `docs/creador/` | M |

### A.3 Combate sin tablero ★ (la primera entrega útil)

Se puede jugar ya «en la mente» o con mapa físico, como el registro de combate de [N20]. Todo lo que se haga aquí
lo reutiliza el tablero.

| # | Qué | Referente | Tamaño |
|---|---|---|---|
| A3.1 | **Herramienta `combate`** en `herramientas.ts`: crear encuentro con PJ e instancias de monstruos (desde el bestiario, con cantidad). | [N20] [FVTT] | M |
| A3.2 | **Tirar iniciativa**: todos, solo PNJ o uno; con los bonos de la hoja (ya calculados), ventaja, empates por DES, **sorpresa** según edición (2014: pierden el primer turno; 2024: desventaja en la iniciativa). Monstruos iguales en grupo (opcional). | [FVTT] | M |
| A3.3 | **Lista de turnos** con retrato, PV (o «Ensangrentado» para los jugadores), condiciones con su icono, concentración; ronda actual; siguiente/anterior (DM); «terminar mi turno» (jugador); ocultos y derrotados (saltar). | [FVTT] [BG3] | M |
| A3.4 | **Al empezar y acabar cada turno**: caducan efectos, salvaciones de final de turno, daño continuo y regeneración, tiradas de muerte, recarga de acciones legendarias y de reacción, aviso al jugador («¡Te toca!» + sonido opcional). | [FVTT] [BG3] | M |
| A3.5 | **Aplicar desde el registro**: la tarjeta de ataque o de conjuro lleva botones «aplicar daño / mitad / doble / curar» sobre los objetivos; el DM confirma. Deshacer la última aplicación. | [R20 hoja 2024] [FVTT] | M |
| A3.6 | **Tiradas pedidas por el DM**: «Salvación de DES CD 15» a varios personajes; a cada jugador le sale la tarjeta para tirar; el DM ve quién falla. Tiradas solo para el DM y tiradas en grupo. | [R20] [FVTT] | M |
| A3.7 | Panel de **monstruo en combate**: bloque de estadísticas clicable (atacar, salvar, legendarias), PV, condiciones. | [FVTT] [R20] | M |
| A3.8 | **Calculadora de encuentro**: dificultad por edición (2014 por PX ajustados; 2024 por presupuesto) y PX al acabar, repartidos. | 5etools `encountergen`/`crcalculator` (ya en `fuentes/`) | S |
| A3.9 | Récords de combate: daño hecho y recibido, abatidos, críticos (ampliar `records.ts`). | ya existe | S |

### A.4 Preparación y contenido del DM

| # | Qué | Referente | Tamaño |
|---|---|---|---|
| A4.1 | **Diario / documentos**: textos con imágenes, carpetas, y **compartir con todos, con algunos o con nadie** (privado del DM, servido aparte). Notas del DM por personaje, criatura y, después, por ficha del mapa. | [R20 handouts] [FVTT Journal] | M |
| A4.2 | **Biblioteca de recursos**: mapas, fichas, retratos, carpetas y etiquetas; importar varios a la vez; nombre por defecto = archivo; tamaño por DPI. Es el «dock» del futuro tablero. | [OBR gestor de recursos] | M |
| A4.3 | **Tablas aleatorias** (botín, encuentros, nombres) con tirada al registro. 5etools trae tablas. | [R20] [FVTT RollTable] | S |
| A4.4 | **Calendario y hora de campaña** unidos al reloj de A2.5, al hambre y a los descansos. | [FVTT Simple Calendar] | M |
| A4.5 | **Botín en el suelo y cofres** como «montones» que se abren con la rejilla de bolsas y se reparten. Encaja con el inventario, que es nuestro punto fuerte. Las **tiendas** pasan a C5 (Listado C). | [FVTT Item Piles] [BG3] | M |
| A4.6 | ~~Crafteo~~ → movido a **C4** (Listado C, después del tablero). | — | — |
| A4.7 | **Exportar e importar** una campaña (JSON + imágenes) y copias de seguridad. Antes de partir el estado (A1.5) es imprescindible. | [FVTT] | S |

### A.5 Experiencia, rendimiento y calidad

| # | Qué | Por qué / referente | Tamaño |
|---|---|---|---|
| A5.1 | ✅ **Esqueleto de «mesa»**: decidir ya la distribución con el tablero a pantalla completa y paneles plegables a los lados (registro/chat, fichas, combate, diario) y una barra de herramientas. Hoy cada herramienta es una pantalla. | [R20 barra derecha] [OBR] | M |
| A5.2 | **Peso de la web**: compendio fuera del paquete principal (servidor o IndexedDB con versión), conjuros y clases por apartados, objetivo < 500 kB al abrir. | [N20] se fue del 3D por esto. | M |
| A5.3 | ✅ **Tableta como mínimo para jugadores**: ver la ficha, tirar, mover su ficha. Eventos táctiles (pinza para zoom, arrastre con un dedo). Revisar `DECISIONES.md` §6. | [N20 Android] [OBR] | L |
| A5.4 | **Atajos de teclado** comunes y una ventana que los enseñe (sin pisar los ya usados: +/−, Mayús, Ctrl+clic). | [R20 Hotkeys] | S |
| A5.5 | ✅ **Deshacer/rehacer** de las acciones propias (base para el tablero). | [OBR `history`] | M |
| A5.6 | ✅ **Pruebas con dos clientes** en local sin nube (memoria «pruebas sin nube»): un E2E que abra DM y jugador y compruebe sincronía, permisos y que lo secreto no llega. | Auditoría | M |
| A5.7 | **Ajustes de automatización por campaña**: para cada automatismo, «automático / pedir confirmación / apagado». Revisión del 2026-12-10 (ventana de respuesta, ajustes de tirada, rasgos caseros): `docs/hoja-de-ruta/ANALISIS-AUTOMATIZACIONES.md`. | [BG3] [FVTT midi-qol] | S |
| A5.8 | ✅ Lenguaje visual del combate dentro de la estética: marcos de ficha de latón, barras de PV como cintas de cuero, iconos de condición ya hechos, números en Alegreya. Hacer la hoja de diseño (`diseno/`) antes de programar. | Memoria «estética de fantasía» | M |
| A5.9 | **Barra de mano** abajo de la Mesa, con la distribución de la de Baldur's Gate 3 (retrato y PV, armas, rejilla de acciones y conjuros, recursos, pestañas, fin de turno) y nuestros iconos (conjuros propios, siluetas del cofre, condiciones, iconos de acción). Cada casilla sale de la ficha. Idea de la dueña (2026-11-30); diseño en `diseno/Combate.dc.html` §0. | [BG3] | M |

### A.6 Decisiones a tomar antes de programar el tablero

✅ **Decididas el 2026-11-30**: lo elegido y por qué, en `docs/vtt/DECISIONES-TABLERO.md`. Abajo, las preguntas tal como
se plantearon.

1. **Motor del lienzo.** Recomendación: **PixiJS** (WebGL, miles de sprites, filtros para luz y niebla). Konva es
   más sencillo pero se queda corto con iluminación. No usar three.js para el tablero: es para los dados.
2. **Autoridad.** Supabase Realtime para lo efímero y Postgres + funciones para lo persistente. ¿Hace falta una
   Edge Function con autoridad (tiradas firmadas, visión servida por el servidor) o basta con confiar entre amigos?
3. **Qué se filtra en el servidor.** Mínimo: fichas ocultas, notas y documentos del DM. ¿También la posición de
   fichas que el jugador no ve por niebla o muros? (Foundry no lo hace; Roll20 tampoco del todo.)
4. **Cuadrícula:** cuadrada primero; hexagonal después o nunca. **Diagonales:** 5 pies (regla del manual en las dos
   ediciones) por defecto, 5-10-5 opcional, euclídea para lo que no va en casillas.
5. **Reglas de plantillas de área sobre casillas** (qué casillas cubre un cono): elegir una y documentarla.
6. **Tamaño máximo de mapa y cuota de imágenes** por campaña.
7. **Licencias**: mapas y fichas que suban los usuarios son suyos; no meter arte de Roll20, Foundry ni BG3
   (salvo los iconos de acción ya acordados).

---

## 4. LISTADO B — Al construir el tablero

Cada fase deja algo jugable. **Mínimo jugable = fases B1 a B4 + niebla manual (B6.1).** La herramienta `tablero`
(y si se quiere `niebla` y `vision` por separado) va en `herramientas.ts` como el resto.

### B1. Escenas y lienzo ✅

- **Escenas** con carpetas, miniatura y orden; duplicar escena; escena preparada sin que la vean los jugadores.
  **Escena activa del grupo** y llevar a uno o a todos a otra escena. [R20 páginas] [FVTT]
- **Lienzo infinito**: arrastrar para mover, rueda para zoom (ajustable), botón central o espacio para mover mientras
  se dibuja, «centrar en mi ficha», «centrar el mapa», minimapa opcional. [OBR] [R20 Inicio/Mayús+Inicio]
- **Capas fijas por tipo** al estilo Owlbear: mapa, cuadrícula, dibujo, objetos de escena, monturas, personajes,
  adjuntos, notas, texto, regla, niebla, puntero, controles. El usuario no ordena capas; cambia el tipo. [OBR]
- **Capa del DM** (lo que solo ve el DM) como propiedad «oculto», semitransparente para el DM. [OBR] [R20]
- **Cuadrícula**: tamaño en píxeles por casilla, desplazamiento, color, grosor, opacidad, línea continua o
  discontinua; **alinear el mapa** a la cuadrícula marcando una casilla (o 3×3). Escala «5 pies». [OBR Align Image]
- **Importar mapa** arrastrando al lienzo o desde la biblioteca de recursos (A4.2). Mapas bloqueados por defecto.
- **Menú bajo la selección** (ocultar, bloquear, capa, duplicar, texto, borrar, más) y clic derecho = «más». [OBR]
- Selección múltiple con caja y Mayús; filtros con modificadores; **Alt + arrastrar duplica**; Ctrl quita el imán;
  flechas mueven una casilla; E + rueda gira. [OBR] [R20]
- **Deshacer y rehacer** del tablero. [OBR]
- **Puntero y ping** de color del jugador; **el DM centra la vista de todos** en un punto; **vista sincronizada**
  opcional («seguid mi cámara»). [R20 shift-ping] [OBR `syncView`]
- **Vista como jugador** para el DM (elegir a quién). [R20 Ctrl+L] [OBR vista previa de niebla]
- Presencia: quién está en qué escena, con su color. [OBR]

### B2. Fichas en el mapa ✅

- **Una ficha apunta a un actor** (A2.1). Los PJ, vinculados; los monstruos, instancias numeradas al soltarlos
  («Lobo 1», «Lobo 2»), PV tirados o medios según ajuste. [FVTT] [R20]
- Arrastrar al mapa desde: retratos de la party, ficha individual, bestiario, combate y biblioteca de recursos. [OBR dock]
- **Tamaño por categoría** (A2.10), con ajuste manual; imagen recortada en círculo con **marco de latón** y anillo del
  color del jugador. Retrato ≠ ficha: permitir una imagen de ficha aparte (vista cenital).
- **Placa de nombre**: siempre, al pasar el ratón o nunca; visible para todos o solo para el DM. [R20]
- **Barras**: PV (+ temporales) enlazadas a la hoja; quién las ve y quién las edita. Los jugadores ven
  **«Ensangrentado»** (2024) o un color en los enemigos, no el número. Escribir «-7» o «+5» en la barra. [R20] [BG3]
- **Iconos de condición** sobre la ficha (los propios de `src/assets/condiciones`), con número (rondas o nivel de
  agotamiento), concentración y muerto/inconsciente (gris + calavera). [R20 marcadores]
- **Auras** (hasta 2) en pies: Aura de protección del paladín, Espíritus guardianes, luz de antorcha; preferiblemente
  **sacadas de los efectos de la hoja**, no a mano. [R20 auras] [FVTT]
- Rotación y dirección, **altura/vuelo** con número en pies, notas del DM, descripción accesible. [R20] [OBR]
- **Adjuntos** que siguen a la ficha (marcadores, efectos, jinete sobre montura) con qué heredan (posición, rotación,
  borrar…). [OBR `attachedTo`]
- Doble clic: abre su ficha o el bloque del monstruo; Mayús + doble clic: la biografía. [R20]
- Bloquear una ficha; **pausar el movimiento de todos los jugadores**. [R20]

### B3. Movimiento y medición ✅

- **Arrastre efímero**: mientras se arrastra, los demás ven el fantasma; se guarda **una vez al soltar**. [OBR
  `startItemInteraction`]
- **Regla** con puntos intermedios (Q o clic derecho), regla fija (Mayús), recuperar la última (X), en el color del
  jugador y visible para todos. Distancia en **pies**. [R20] [OBR `RULER`]
- **Ruta del movimiento** dibujada al arrastrar con el coste, el **movimiento que queda** en el turno, y en rojo lo
  que se pasa. Correr (Dash) duplica. [BG3]
- **Diagonales** según A.6.4; terreno difícil por regiones (cuesta el doble). [OBR medición] [FVTT Region]
- **Aviso de ataque de oportunidad** al salir del alcance de un enemigo, con «hacerlo / cancelar». [BG3]
- Los muros (B6) bloquean el movimiento de los jugadores; el DM los atraviesa.
- Acciones comunes con botón: correr, retirarse, esquivar, esconderse, ayudar, empujar, agarrar, saltar (distancia
  según FUE). [BG3]
- Velocidades de la hoja (andar, volar, nadar, trepar, excavar): elegir con cuál se mueve.

### B4. Combate en el tablero (sobre A.3) ✅

- **Añadir lo seleccionado al combate** (Ctrl+U) y desde el menú de la ficha. [R20]
- **Barra de iniciativa arriba** con retratos al estilo BG3, además del panel completo. Clic en un retrato = centrar
  y seleccionar la ficha. [BG3]
- La ficha activa se resalta en el mapa y la cámara la sigue (opcional por jugador).
- **Contadores de acción, adicional, reacción y movimiento** del actor activo con los iconos de acción de bg3.wiki
  (`IconoAccion.tsx`). [BG3]
- Al cambiar de turno, todo lo de A3.4 se ve en el mapa: efectos que caen, salvaciones que se piden, daño continuo.
- **Temporizador de turno** opcional y aviso «¡Te toca!». [FVTT Monk's]
- Acciones legendarias y de guarida en su momento (guarida: iniciativa 20).

### B5. Objetivos, áreas y automatización

- **Elegir objetivos**: clic con la tecla T o desde la ficha; varios con Mayús; los objetivos se marcan con el color
  de quien apunta y viajan con la tirada. [FVTT]
- **Probabilidad de acertar en %** al pasar el ratón por un objetivo con un ataque elegido, con los motivos
  (ventaja, cobertura, distancia larga, invisibilidad, cuerpo a cuerpo adyacente). [BG3]
- **Alcance**: el objetivo fuera de alcance se marca; a distancia larga, desventaja; a distancia con un enemigo al
  lado, desventaja. Usa A2.7.
- **Plantillas de área** (cono, línea, cubo, esfera, cilindro, emanación) desde el conjuro o el rasgo, ancladas a un
  punto o a la ficha (emanación), que **marcan quién queda dentro**, aliados incluidos, antes de confirmar. [BG3]
  [FVTT actividades] [R20 plantillas]
- **Cobertura** media y tres cuartos calculada con muros y fichas en medio (o elegida por el DM). [BG3]
- **Flujo completo**: tirar ataque → impacto contra la CA → daño → resistencias e inmunidades → aplicar; salvaciones:
  a cada jugador su tarjeta, el DM tira los monstruos en bloque, mitad por éxito; condiciones con su duración. Cada
  paso según A5.7 (automático / confirmar / apagado) y siempre con **deshacer**. [FVTT midi-qol] [BG3]
- **Ventana de reacción**: «¿Usar Escudo?», «¿Contrahechizo?», «¿Ataque de oportunidad?», con preferencia por
  reacción: preguntar, siempre o nunca. [BG3]
- **Concentración**: tirada al recibir daño con su CD por edición (ya existe) y aviso en el mapa; al romperse, caen los
  efectos de todos los objetivos (ya existe).
- **Números flotantes** de daño y curación sobre la ficha; efecto visual sencillo al lanzar (destello del color de
  la escuela, proyectil). Desactivable. [BG3] [FVTT Sequencer]
- Invocaciones y formas: Convocar bestia, Forma salvaje, Familiar: soltar la ficha del actor invocado ligada a quien
  la invoca. [FVTT Summon/Transform]

### B6. Niebla, muros, visión y luz

1. ✅ **Niebla manual** al estilo Owlbear, primero: rectángulo, polígono, círculo, pincel; **cortar/rellenar**;
   **capa única**; **rellenar todo** (sin bordes visibles); unir y recortar formas; vista previa de jugador.
   Niebla por equipos si hay grupos separados. [OBR] [N20]
2. **Muros** con los tipos de Foundry: normal, terreno, invisible, etéreo, ventana; **puertas** abiertas, cerradas y
   cerradas con llave; **puertas secretas**. Los jugadores abren puertas con un clic; el DM las bloquea. [FVTT]
3. **Visión por ficha sacada de la hoja**: visión en la oscuridad (en gris), vista ciega, sentido sísmico, visión
   verdadera, con sus pies. Visión compartida del grupo. [FVTT] Ventaja nuestra: ya están en la hoja.
4. **Luces**: radio brillante y tenue en pies, ángulo, color y animación (antorcha, vela, magia). **Enlazadas al
   inventario**: equipar una antorcha, lanzar *Luz* o llevar una piedra solar enciende la luz de la ficha sola.
   Nadie más tiene esta unión entre inventario y tablero.
5. **Oscuridad de la escena**, día y noche (enlazado con el calendario A4.4); fuentes de oscuridad (*Oscuridad*).
6. **Niebla de exploración** que se recuerda por jugador; el DM la reinicia.
7. Lo oculto por niebla, muros o capa del DM **no debe llegar** al jugador (decisión A.6.3).

### B7. Dibujo, texto y notas en el mapa

- Lápiz, línea, rectángulo, círculo, polígono, texto; color y grosor; imantado a la cuadrícula con Mayús; borrar los
  propios; el DM borra todo. [R20] [OBR]
- **Pines** en el mapa enlazados a documentos del diario (A4.1), visibles para quien se elija. [FVTT Note]
- Mostrar una imagen grande a todos (retrato de PNJ, pista). [R20 Mayús+Z]

### B8. Integración con el cofre (lo que nos diferencia)

- **Botín en el suelo**: soltar un objeto del inventario en el mapa crea un montón; quien está al lado lo recoge
  (con las peticiones y la carga de siempre). Cofres y cadáveres con botín abren la rejilla de bolsa. [FVTT Item Piles] [BG3]
- **Tiendas** de PNJ en el mapa con el tesoro de la party (se construyen en C5, Listado C).
- Los **dados 3D** caen sobre el tablero y el **registro** resalta las fichas implicadas al pasar el ratón por una tarjeta.
- Hambre, descansos y paso del tiempo desde el tablero con el reloj único.
- **Récords** del combate en tablero (abatidos, daño, críticos).
- Retratos de columna = fichas; color y acabado de los dados = color de la ficha.

### B9. Calidad del tablero

- **Rendimiento**: 60 fps con 100 fichas y un mapa de 8000 px (mosaicos y mipmaps, WebP), sin bajar el resto de la app.
- **Tableta**: pinza para zoom, arrastrar con un dedo, menús grandes; jugador en móvil al menos ve su ficha, su
  turno y tira. [OBR] [N20]
- **Accesibilidad**: nombre y descripción de cada ficha (lector de pantalla), contraste, todo usable con teclado. [OBR] [R20]
- **Modo espectador / pantalla de mesa**: vista limpia para una tele o para retransmitir.
- **Exportar e importar escenas** (JSON + imágenes) y plantillas de escena.
- Atajos y su ventana de ayuda (A5.4) ampliados al tablero.

### B10. Más adelante u opcional

- Cuadrícula hexagonal e isométrica. [OBR]
- **Pisos** de un mismo edificio y teletransportes o escaleras entre escenas. [R20]
- Superficies y terreno con efecto (grasa, hielo, fuego, telaraña). [BG3] [FVTT Region behaviours]
- Clima y partículas (lluvia, niebla), sonido ambiente por escena y lista de música. [R20 jukebox] [FVTT Playlist]
- **Botones de acción personalizables** y macros sencillas por personaje. [N20] [R20 Token Actions]
- Generador de mapas sencillo (habitaciones y pasillos en cuadrícula). [R20 Dungeon Scrawl]
- Voz y vídeo: **no**. Que la mesa use Discord.

---

## 4 bis. LISTADO C — Después del tablero (decidido el 2026-11-23)

Ideas de la usuaria que son útiles pero que esperan. Para cada una se miró si convenía antes o después del tablero
por el funcionamiento de la web, no solo por prioridad. Conclusión: **todas después**, pero por motivos distintos.

| # | Qué | ¿Antes o después? Por qué | Necesita | Tamaño |
|---|---|---|---|---|
| C1 | **Registro de PNJ**: nombre, retrato, región, facción, parentesco y relaciones entre ellos, notas. Dos registros como los dos bestiarios: lo que sabe el Máster (en la Mesa) y lo que sabe la party (en el cofre), y el Máster pasa lo que quiera. | Es el único que **no depende del tablero**: son datos, como el bestiario o el diario. Va el primero de este listado porque C2, C4 y C5 lo usan. Un PNJ con estadísticas enlaza a su criatura del bestiario (actor común, A2.1) para ponerlo en el mapa (B2). | A1.3 en documentos (quién ve cada PNJ) y el SQL 11 aplicado. | M |
| C2 | **Tablero de detective** de la party: tarjetas (PNJ, lugares, pistas, documentos, imágenes) que se arrastran y se unen con hilos con etiqueta. | **Después, obligatorio.** Es un lienzo con zoom, arrastre y elementos que se mueven a la vez en varios navegadores: lo mismo que el tablero (B1, B7 y el canal efímero A1.6). Hacerlo antes sería construir un segundo lienzo y tirarlo. | B1, B7, C1, A1.3. | M |
| C3 | **Mapas del mundo con notas de los jugadores**: mapas de región o ciudad, sin cuadrícula ni combate, donde los jugadores ponen pines y dibujan; cada nota, de quien la escribe. | **Después, obligatorio.** Es una escena del tablero en «modo exploración»: reutiliza el lienzo (B1), los pines y el dibujo (B7) y los mapas grandes (A1.10). Por separado duplicaría todo eso. | B1, B7, A1.10, A1.3. | S sobre el tablero |
| C4 | **Crafteo** (era A4.6; sigue con `pronto: true`): recetas con ingredientes, prueba de herramientas, tiempo y coste, reglas por edición. | **Da igual técnicamente**: es del cofre y no toca el tablero. Va después solo por prioridad. Pasa por `automatizar-reglas` (recetas de 5etools/XGE y DMG 2024). Puede usar PNJ artesanos (C1). | Inventario (ya está). | M |
| C5 | **Tiendas y trueque en directo** (absorbe las tiendas de A4.5): PNJ vendedores, cada uno con su lista de objetos y precios; y **regateo en tiempo real**: el jugador ofrece objetos a un PNJ, el Máster contesta con un precio, y cuando los dos aceptan se cierra el trato y **a la vez** se mueven los objetos y el oro (en los dos sentidos: vender y comprar). | **Después, y no por el tablero sino por los cimientos.** Un trato tiene que hacerse entero o no hacerse (nunca «se fue el objeto y no llegó el oro»), y ningún navegador debe poder trucarlo: eso es una **función del servidor** sobre las tablas, así que necesita la **fase 3 de A1.5** y **A1.3 en objetos**. La negociación en directo va por el canal efímero (A1.6, ya hecho). Un trato cerrado **no se deshace** con el deshacer propio (A5.5): lo deshace el Máster o los dos. Desde el tablero, clic en el PNJ vendedor abre su tienda (B8). | A1.5 fase 3, A1.3 en objetos, C1, A5.5. | L |

Orden dentro del listado: **C1 → C5 → C4**, y **C2, C3** cuando exista el lienzo (B1 + B7). Si hiciera falta
adelantar algo, C1 es lo único que puede ir antes del tablero sin rehacer nada.

---

## 5. Orden recomendado

1. **A1.1, A1.7, A1.8, A2.10, A2.11** (cosas S, de una tarde).
2. **A1.2 → A1.3 → A1.4 → A1.5 → A1.6** (cuentas, permisos, cambios con nombre, tablas, canales). Es el grueso y
   no se ve, pero sin él el tablero no funciona.
3. **A2.1 → A2.2 → A2.4 → A2.5 → A2.6** (actor, instancias, condiciones, duraciones, economía de acción) y en
   paralelo **A2.3** (bestiario de 5etools).
4. **A.3 entera: combate sin tablero.** Primera entrega que los jugadores notan.
5. **A2.7, A2.8, A2.9** (alcances, objetivos, reacciones) y **A4.1, A4.2** (diario y recursos).
6. **A5.1, A5.2, A5.8** (esqueleto de mesa, peso, diseño) y las decisiones de A.6.
7. Tablero: **B1 → B2 → B3 → B4 → B6.1** (mínimo jugable) → **B5** → **B6.2–7** → **B7, B8** → **B9** → **B10**.
8. **Listado C** (§4 bis): C1 → C5 → C4, y C2 y C3 sobre el lienzo.

## 6. Lo que no hay que copiar

- De Roll20: la interfaz densa, los permisos opacos y las barras compartidas entre copias de un monstruo.
- De Foundry: la complejidad de instalar y combinar módulos. Aquí todo viene hecho y se apaga en *Herramientas*.
- De Nivel20: el tablero 3D pesado.
- De BG3: que la máquina decida. En la mesa el DM manda: confirmar y deshacer siempre.
- De todos: el aspecto de programa o de videojuego. Cuero, pergamino, oro y Alegreya para los números.
