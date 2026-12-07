# Qué falta para dirigir una campaña entera sin salir de la web

> Análisis del 2026-12-06 sobre `main` (28c4c7d). Compara lo que necesitan un Máster y sus jugadores durante una
> campaña con lo que ya hace la app, y propone qué desarrollar después. **No sustituye** a `PC1-MESA.md` ni a
> `PC2-COFRE.md`: dice qué añadir a esas listas y en qué orden. Lo hecho se sigue apuntando en los `ESTADO-*.md`.

---

## 0. Conclusión

1. **Lo que más le falta a la web no son reglas, sino contenido y el día a día de la campaña.** El motor de reglas y
   el de combate están por encima de Roll20 y a la altura de Foundry con módulos: en la auditoría quedan 50 huecos, y
   solo 3 de ellos tocan el combate. Lo que todavía obliga a salir de la web es:
   - **Monstruos y objetos mágicos**: el Máster los teclea a mano. Es lo que más ata hoy, y fue una decisión
     (A2.3 y la regla 5 del README).
   - **Explorar en el tablero**: no hay muros, puertas, visión ni luz, y tampoco dibujo ni notas en el mapa.
   - **La campaña entre sesiones**: no hay misiones, ni sesiones con su resumen, ni encuentros preparados, ni
     tiempo libre (el crafteo sigue a medias).
   - **El jugador con el móvil**: el Cofre (ficha, inventario, tiradas fuera del tablero) solo funciona en
     escritorio.
2. **«Completamente autónoma» tiene un límite que conviene mantener: la voz y el vídeo.** Siguen en Discord, como ya
   se decidió. Montar audio y vídeo en tiempo real cuesta mucho y Supabase no lo trae. La autonomía que sí se puede
   conseguir es que **todo el estado de la partida** (fichas, mapa, combate, botín, notas, mundo) viva en la web y que
   nadie necesite D&D Beyond, Roll20, papel, una wiki ni una hoja de cálculo.
3. **Hay que pagar deuda antes de seguir añadiendo.** El paquete principal ha crecido de 709 kB (la cifra del README
   y de `PC2-COFRE.md`) a **1050 kB**, y el CSS pesa **581 kB**. La rama del comercio completo (3500 líneas, PR #43) está sin fusionar. Dos campañas siguen en
   una sola fila y `leer_party` sigue abierto. El README va por detrás de los `ESTADO-*.md`.

Fiabilidad de lo que sigue:
- **Comprobado** en el código, los documentos y la build de hoy: el estado de la app, los tamaños y los huecos.
- **Práctica habitual o interpretación** (marcado *[interp.]*): lo que necesita un Máster y lo que hacen los
  referentes.
- **Puede haber cambiado** (marcado *[revisar]*): las funciones de los productos de terceros. El análisis de referentes
  de `docs/vtt/ANALISIS.md` §1 es del 2026-11-23; aquí no se ha vuelto a mirar en sus webs.

---

## 1. Lo que necesita una campaña, fase a fase

Leyenda: ✅ hecho · 🟡 a medias · ❌ no existe · ⛔ descartado por la dueña.

### 1.1 Antes de empezar (sesión cero)

| Necesidad | Estado | Dónde / qué falta |
|---|---|---|
| Crear la campaña, elegir la edición y las reglas de mesa | ✅ | `Inicio.tsx`, `reglasMesa.ts`, herramientas por campaña y plantillas |
| Invitar y repartir roles (DM, jugador, espectador) | ✅ | Código de campaña, `miembros`, `propiedad` |
| Crear personajes 2014/2024 con todas las opciones | ✅ | Creador; quedan 47 huecos que no son de combate (`PENDIENTE-AUTOMATIZAR.md`) |
| Equipo inicial y monedas | ✅ | `equipoInicial.json` |
| Expectativas de la mesa: líneas y velos, tono, carta X *[interp.]* | ❌ | Una página de «Acuerdos de la mesa» en el Diario (plantilla) y una carta X en la Mesa. Tamaño S |
| Trasfondo del mundo para los jugadores | 🟡 | El Diario y el Atlas sirven, pero no hay una portada de campaña con lo esencial |

### 1.2 Preparar una sesión (el Máster)

| Necesidad | Estado | Dónde / qué falta |
|---|---|---|
| Notas y guion de la sesión | 🟡 | El Diario con documentos privados. No hay un tipo «sesión» con fecha, plan, escenas y encuentros enlazados |
| Mapas y escenas preparadas sin que se vean | ✅ | `CajonEscenas`, escena preparada, carpetas |
| **Monstruos con sus estadísticas** | 🟡⛔ | `TallerCriatura` y `fichaCriatura.ts` a mano. El bestiario de 5etools está descartado (A2.3). **Es lo que más ata hoy** (§3) |
| **Encuentros preparados** (criaturas, escena, posiciones, botín) | ❌ | `dificultad.ts` calcula la dificultad, pero no hay encuentros guardados que se suelten al tablero de una vez. Tamaño M |
| Calcular la dificultad y los PX | ✅ | `dificultad.ts` (2014 y 2024), `repartir-px` |
| **Botín** (tesoro por desafío, objetos mágicos) | 🟡⛔ | Tablas aleatorias a mano. Sin objetos mágicos en el compendio (regla 5). Falta un generador de tesoro |
| PNJ con ficha, relaciones y lo que sabe la party | ✅ | `pnj.ts`, registro con dos niveles |
| Tablas aleatorias (nombres, rumores, encuentros) | ✅ | `tablasAleatorias.ts`; vienen vacías, sin tablas de ejemplo |
| Pistas y documentos para enseñar (*handouts*) | ✅ | Documentos del Diario con visibilidad, tablero de investigación |
| Tiendas con sus existencias | ✅ | `tiendas.ts`; el comercio completo está en una rama sin fusionar |

### 1.3 En la sesión: explorar

| Necesidad | Estado | Dónde / qué falta |
|---|---|---|
| Mapa con cuadrícula, fichas, mover y medir | ✅ | M-1 a M-3 |
| Niebla manual | ✅ | M-5 |
| **Muros, puertas (con llave, secretas) y visión de cada ficha** | ❌ | M-7. Sin esto, la niebla se destapa a mano en cada sala |
| **Luz enlazada al inventario** (antorcha, *Luz*) y día o noche con el reloj | ❌ | M-7. Es lo que nos distingue (B6.4) y el reloj ya existe |
| Dibujar, escribir y poner pines en el mapa | ❌ | M-8 (B7) |
| Enseñar una imagen grande a todos | 🟡 | Mayús+Z con fichas; falta con cualquier imagen o documento |
| Trampas y pruebas pedidas por el Máster | ✅ | `pedidas.ts`, tiradas ocultas |
| Botín en el suelo, cofres y cadáveres | ❌ | M-8 (B8) |
| Atlas y viajes en km | ✅ | Atlas |
| Paso del tiempo, descansos, hambre | ✅ | `reloj.ts`, `calendario.ts`, despensa |
| Sonido ambiente y música *[interp.: muchas mesas lo ponen en Discord]* | ❌ | B10. Opcional (§4) |

### 1.4 En la sesión: hablar e interpretar

| Necesidad | Estado | Dónde / qué falta |
|---|---|---|
| Chat, mensajes privados, tiradas ocultas | ✅ | `Chat.tsx`, `PanelChat.tsx` |
| Tiendas y regateo en directo | ✅ | `TratoEnDirecto.tsx`; falta el aviso al Máster de que llega una oferta |
| Retrato del PNJ que habla, a la vista de todos | 🟡 | Igual que «enseñar imagen» |
| Inspiración heroica | 🟡 | Aparece en 11 archivos; sin comprobar que esté completa |
| Reputación con facciones *[interp.]* | ❌ | Los PNJ tienen facción, pero no hay medidor de reputación. Tamaño S–M |

### 1.5 En la sesión: combate

| Necesidad | Estado | Dónde / qué falta |
|---|---|---|
| Iniciativa, turnos, economía de acción | ✅ | M-4, `economia.ts`, barra de mano |
| Ataques, daño, resistencias, críticos según la regla de mesa | ✅ | |
| Conjuros con plantillas, salvaciones y áreas que se quedan | ✅ | Rondas 1–13 |
| Concentración, condiciones con duración, Evasión | ✅ | |
| **Elegir objetivos para los ataques con arma** de los personajes | 🟡 | Hoy el impacto se confirma a mano y no sale el rótulo (ESTADO-COFRE, ronda 8). M-6 |
| Probabilidad de acierto en % y cobertura | ❌ | M-6 |
| **Ventana de reacción** (Escudo, Contrahechizo, ataque de oportunidad) | 🟡 | El motor existe (`reacciones.ts`); falta preguntar en el momento. M-6 |
| Invocaciones, Forma salvaje, compañeros | 🟡 | Quedan 3 huecos de combate (forma de luna, compañero del reanimador). M-6 y C-3 |
| Acciones legendarias y de guarida | ✅ | |
| Aviso al empezar el turno dentro de un área | 🟡 | Hoy es el botón «Tirar para los de dentro» |

### 1.6 Entre sesiones

| Necesidad | Estado | Dónde / qué falta |
|---|---|---|
| Subir de nivel | ✅ | Creador |
| PX o hitos, y aviso de «puedes subir» | 🟡 | `repartir-px` existe. Sin regla de mesa «PX o hitos» y sin aviso al jugador |
| **Resumen de la sesión** (qué pasó, botín, PX, abatidos) | ❌ | El registro y los récords tienen los datos; falta juntarlos por sesión. Tamaño M |
| **Misiones y objetivos** con estado y recompensa | ❌ | No existe ningún tipo «misión». Tamaño M |
| Tiempo libre (craftear, entrenar, trabajar, investigar) | ❌ | C-8 crafteo con `pronto: true`; las actividades de XGE o del DMG 2024 no están |
| Diario de los jugadores | ✅ | Diario |
| Fecha de la próxima sesión *[interp.]* | ❌ | Basta con una fecha en la portada (sin recordatorios, que están ⛔) |
| Copias de seguridad | 🟡 | `copia.ts` exporta JSON sin imágenes. Sin copia automática periódica |

### 1.7 Campaña larga

| Necesidad | Estado | Dónde / qué falta |
|---|---|---|
| Mundo (lugares, PNJ, facciones) enlazado | 🟡 | Atlas, PNJ y tablero de investigación. Falta enlazar entre ellos desde el Diario (los enlaces del diario están ⛔) |
| Línea del tiempo | 🟡 | «Lo que se sabía» del tablero de investigación; falta una cronología de la campaña |
| Varios grupos o mesas en la misma campaña | ❌ | No hace falta hoy; niebla por equipos (B6.1) si se separan |

---

## 2. Motores: qué hay y qué falta

| Motor | Estado | Comentario |
|---|---|---|
| Reglas y ficha (`hoja.ts`, efectos, desglose) | ✅ | Es lo más sólido. Mantener con la auditoría (trinquete) |
| Conjuros y rasgos (`lanzamiento.ts`, `rasgosAuto.ts`, `opcionesUso.ts`) | ✅ | Quedan 3 + 47 huecos |
| Combate (`turnos.ts`, `porTurno.ts`, `economia.ts`, `reacciones.ts`) | ✅ | Falta la ventana de reacción en pantalla |
| Áreas y salvaciones (`areasMesa.ts`, `salvaciones.ts`) | ✅ | En 3D con altura |
| Tiempo (`reloj.ts`, `calendario.ts`) | 🟡 | No mueve la luz de la escena (espera a M-7) |
| **Espacial: muros, visión, luz** | ❌ | El motor nuevo más grande. Hay que trazar rayos sobre polígonos en PixiJS. Tamaño L |
| Economía (`tiendas.ts`, `economia` de monedas) | 🟡 | El trato atómico en el servidor está hecho (`21-tiendas.sql`); el comercio completo, en una rama |
| Crafteo | ❌ | C-8 |
| **Contenido: bestiario y objetos mágicos estructurados** | ⛔ | §3 |
| Campaña: sesiones, misiones, encuentros guardados | ❌ | Es un motor nuevo y pequeño, de datos y no de reglas (§5, fase 3) |
| Servidor (tablas, permisos, filtrado) | 🟡 | Quedan 2 campañas sin pasar a tablas, `leer_party` abierto y la cuota de 200 MB sin bloqueo |
| Sonido | ❌ | Opcional |

---

## 3. Dos decisiones que conviene volver a mirar

El README dice que no se propongan. Las traigo porque el encargo es nuevo («que no dependa de otros programas») y con
él cambia la balanza. **Decide la dueña**; si siguen descartadas, el plan funciona igual sin ellas, pero el Máster
seguirá tecleando monstruos y objetos.

### 3.1 Bestiario con estadísticas (A2.3)
- **Hoy:** cada criatura se monta a mano en `TallerCriatura`, o se lee de texto con `monstruo.ts`. Para un encuentro
  con cinco tipos de criatura, eso son minutos por criatura antes de cada sesión.
- **Propuesta:** importar **solo el SRD 5.2** (unas 300 criaturas *[revisar el número]*, licencia CC BY 4.0) a
  `fichaCriatura`, con el mismo importador que el compendio. No choca con la regla «solo libros oficiales»: el SRD es
  oficial. Además es lo único que permitiría abrir la web al público algún día (`DECISIONES.md` §7).
- **Coste:** M. Hay que convertir el formato de 5etools a `fichaCriatura` (acciones, CA, PV, sentidos y
  resistencias, que ya tienen campos).

### 3.2 Objetos mágicos (regla 5 del README)
- **Hoy:** fuera del compendio. El Máster los crea a mano con el editor de objetos, que ya aplica sus modificadores.
- **Propuesta:** **los del SRD 5.2** como plantillas en la Biblioteca, no en el compendio de búsqueda general. Así se
  respeta la intención de la regla (nada de BG3 ni de objetos fuera de los libros) y desaparece el tecleo.
- **Coste:** M, con la skill `automatizar-reglas` para que cada efecto se aplique solo.

La voz y el vídeo siguen descartados, y es lo correcto (§0.2).

---

## 4. Qué conviene optimizar (medido hoy)

| Problema | Medida | Propuesta | Tamaño |
|---|---|---|---|
| Paquete principal | **1050 kB** (350 kB con gzip). Los documentos dicen 709 kB | Volver a dividirlo: cargar a demanda `Investigacion.tsx`, Atlas, creador y editor de criaturas, y el motor de reglas cuando haga falta (C-9) | M |
| CSS | **581 kB** en un único archivo | Un CSS por zona cargado con su pantalla; quitar las reglas que ya no se usan | S–M |
| Compendio | Conjuros 1,56 MB y clases 1,46 MB (255 y 362 kB con gzip) | Partir por edición (solo se baja la de la campaña) y guardarlo en IndexedDB o con un *service worker* para no bajarlo en cada visita | M |
| Sin caché sin conexión ni app instalable | No hay manifiesto ni *service worker* | PWA: se instala en el móvil y el compendio se queda en caché | S–M |
| Archivos enormes | `Investigacion.tsx` 1715 líneas, `tipos.ts` 1491, `novedades.ts` 1357, `CapaFichas.tsx` 1041 | Partir `tipos.ts` por zona (es el archivo donde más chocan los dos PC); separar componentes de `Investigacion` y `CapaFichas` | M |
| Ramas sin fusionar (comprobado con `git cherry` sobre la historia entera el 2026-12-07) | Ya están en `main`: `cofre/tablero-investigacion`, `cofre/fichas-mayus`, `cofre/cajon-alternar`, `cofre/restos-auditoria` y `funcion/a-huecos-combate-3`. Con contenido propio: `claude/keen-curie-to6tya` (comercio completo, PR #43; su SQL se llama `22-…` y choca con `22-investigacion.sql`) y `cofre/incidencias` (solo `INCIDENCIAS.md`, con INC-12 abierta: fallos de la Mesa) | Borrar las 5 que ya están dentro (con permiso); decidir sobre el comercio; traer `INCIDENCIAS.md` a `main` o dejarla viva como canal | S |
| Servidor | `leer_party` abierto; WUDZH9 y 52GC2C sin pasar a tablas; cuota sin bloqueo | Terminar C-1, con permiso para cada paso | S–M |
| Tiradas en el navegador | Por decisión (confianza entre amigos) | **No tocar.** No compensa mientras la mesa sea de amigos | — |
| Pruebas de punta a punta | 4 del tablero y 1 de dos clientes; ninguna del Cofre (`cofre-*.e2e.ts`) | Una por flujo crítico: crear personaje, mover objeto entre dos jugadores, trato en tienda, subir de nivel | M |
| Egreso de Supabase | Cada jugador baja cada imagen que ve | Ya hay WebP y miniaturas. Vigilar los mapas grandes y el audio, si llega | — |
| Documentación | El README (2026-12-03) va por detrás de los ESTADO | Al cerrar cada fase del plan, poner al día §2 y §8 del README | S |

---

## 5. Plan propuesto

Las fases van en orden de lo que más acerca a «jugar una campaña entera sin salir de la web». Cada fase deja algo que
se puede usar. Entre paréntesis, quién lo hace: **PC 1** (Mesa) o **PC 2** (Cofre). S, M y L son el tamaño de siempre.

### Fase 0 · Consolidar (antes de lo nuevo)
1. Ramas: borrar las 5 que ya están en `main`, decidir sobre el comercio completo (PR #43) y sobre `cofre/incidencias`. 🔒 Para borrar, permiso. (PC 2, S)
2. C-1: pasar las 2 campañas que quedan a tablas, cerrar `leer_party` y bloquear la cuota. 🔒 Cada paso con permiso.
   (PC 2, S–M)
3. ~~C-4: restos de la auditoría~~: ya estaba hecho (las tiradas salen solo de `dados.ts`; el resto de `Math.random` es animación).
4. Optimizar el paquete y el CSS hasta volver a menos de 750 kB, y medir otra vez. (PC 2 coordinado con PC 1, M)
5. Poner al día el README. (S)

### Fase 1 · Explorar en el tablero (PC 1)
1. **M-7: muros, puertas, visión y luz**, con la luz sacada del inventario y la oscuridad de la escena tomada del reloj
   (L). Es la tarea que más cambia el juego: la niebla deja de ser trabajo manual.
2. **M-8: dibujo, texto y pines** enlazados al Diario; enseñar cualquier imagen; **botín en el suelo** (pide
   `moverObjeto` al PC 2). (M)
3. **M-6, lo que queda:** objetivos de los ataques con arma, probabilidad de acierto, cobertura (con muros) y
   **ventana de reacción**; invocaciones ligadas a quien las invoca. (M–L)

### Fase 2 · Contenido del Máster (PC 2, según lo que se decida en §3)
1. Bestiario SRD 5.2 estructurado. (M) ⛔ si no se aprueba.
2. Objetos mágicos SRD 5.2 como plantillas de la Biblioteca. (M) ⛔ si no se aprueba.
3. **Encuentros preparados**: lista de criaturas con cantidad, escena, posiciones y botín; la dificultad en vivo;
   «Al tablero» los suelta y los mete en el combate. Funciona también con criaturas hechas a mano. (M, el dominio y
   el Cofre en PC 2 y el botón del tablero en PC 1)
4. **Generador de tesoro** por desafío, con tablas propias de ejemplo y regla de mesa. (S–M)
5. Tablas aleatorias de ejemplo (nombres, rumores, clima), que se pueden borrar. (S)

### Fase 3 · La campaña entre sesiones (PC 2)
1. **Sesiones**: fecha, plan del Máster (privado) y **resumen automático** al cerrarla, sacado del registro (combates,
   abatidos, botín, PX, récords), que el Máster edita y publica en el Diario. (M)
2. **Misiones**: título, quién la da (PNJ), lugar (Atlas), estado (oculta, activa, cumplida, fallida), objetivos que
   se marcan y recompensa. La party ve las suyas. Enlazan con el tablero de investigación. (M)
3. **PX o hitos** como regla de mesa y aviso de «puedes subir de nivel». (S)
4. **Tiempo libre**: C-8 crafteo más las actividades de XGE o del DMG 2024, según la edición, que gastan días del
   reloj y oro. (M–L)
5. Reputación con facciones sobre los PNJ que ya existen. (S–M)
6. Copia de seguridad automática semanal (JSON en Storage) además de la manual. (S)

### Fase 4 · El jugador en cualquier pantalla
1. **Cofre compacto para el móvil**: solo ficha, tiradas, conjuros, inventario propio y chat. Cambia la decisión 6 de
   `DECISIONES.md`, así que hay que preguntar. (L, PC 2)
2. PWA instalable con el compendio en caché. (S–M)

### Fase 5 · Ambiente y pulido (opcional, si la dueña lo pide)
- Sonido ambiente y música por escena con archivos propios (cuidado con el egreso de Supabase). Modo TV o espectador.
  Exportar e importar escenas. Accesibilidad. Acuerdos de la mesa y carta X. Clima y partículas.
- No se proponen: hexágonos, pisos ni generador de mapas mientras nadie los pida (B10).

### Lo que no recomiendo
- **Un servidor que repita las reglas** o tire los dados: cuesta mucho y la mesa confía entre amigos (A.6).
- **Voz y vídeo**: Discord lo hace mejor y gratis.
- **Generar texto con IA** (PNJ, descripciones): necesita claves y cuesta dinero por uso. Las tablas aleatorias cubren
  lo mismo sin depender de nadie.

---

## 5 bis. Fase 0: cómo va (2026-12-07)

| Paso | Estado |
|---|---|
| 1. Ramas | Revisadas (tabla del §4). **Falta tu permiso** para borrar las 5 que ya están en `main`, y decidir el PR #43 y `cofre/incidencias` |
| 2. C-1 · cuota con bloqueo | ✅ Hecho: a 200 MB no se sube nada más y la imagen no se cuela en la campaña como texto; el uso se cuenta entero (antes, solo los primeros 1000 archivos). Solo en el navegador: en el servidor no hay límite (confianza entre amigos, A.6) |
| 2. C-1 · pasar WUDZH9 y 52GC2C a tablas y cerrar `leer_party` | 🔒 **Sin hacer**: hace falta el MCP de Supabase (en esta sesión no conecta), las copias que descarga la dueña y su permiso para cada paso. Según INC-4 lo hace el PC 1 |
| 3. C-4 | ✅ Ya estaba hecho |
| 4. Peso | 🟡 CSS principal de 595 a 557 kB (Atlas e investigación, a demanda) y arreglada la ventana de atajos, que el CSS del Atlas ensanchaba. El JS principal sigue en 1074 kB: lo que pesa es el motor de reglas, repartido en muchos archivos (C-9), y toca archivos del PC 1. Hoy no hay PR abiertos del PC 1, pero desde aquí no se ve si tiene trabajo sin subir: **hay que confirmarlo antes de empezar C-9**. Las hojas del asistente, el compendio y el editor de conjuros redefinen clases compartidas: moverlas pide revisarlas a ojo, una a una |
| 4 bis. C-9 (2026-12-07) | ✅ Trozo de entrada de 1074 a 210 kB, partido por lo que cambia junto (`reglas`, `iconos`, `store`). Medido en las 134 publicaciones de 14 días: lo que vuelve a bajar cada jugador tras una publicación pasa de ~350 a ~145 kB comprimidos de media; al arrancar se baja lo mismo. Las novedades (185 kB) ya no se bajan al entrar. 13 e2e y todas las pantallas en producción sin errores |
| Nuevo hallazgo | ❗ Al abrir la ficha individual se baja **el compendio entero: 4,6 MB (~950 kB comprimidos)**, las dos ediciones. Se guarda un año en el navegador, así que pesa la primera vez y cada vez que se regenera el compendio. Partirlo por edición: ~400 kB (2024) o ~580 kB (2014). Siguiente paso propuesto |
| 5. README y documentos | ✅ Decisión del SRD 5.2 apuntada en `DECISIONES.md`, README (regla 5 y descartados), `PC2-COFRE.md` y `TRASPASO.md` |

## 6. Comparativa con lo que usa la gente

Referentes: Roll20, Foundry (con dnd5e y módulos), Owlbear Rodeo, D&D Beyond y los gestores de mundo (World Anvil,
Kanka, LegendKeeper). Lo de los demás viene de `ANALISIS.md` §1 y de conocimiento general *[revisar]*.

| Función | Roll20 | Foundry | Owlbear | D&D Beyond | Gestores de mundo | **Cofre hoy** |
|---|---|---|---|---|---|---|
| Ficha automática 2014/2024 | sí | sí | no | sí (la mejor en contenido) | no | **sí** |
| Inventario compartido y botín | básico | módulo | no | básico | no | **el mejor** |
| Combate con automatización | media | alta (midi-qol) | no | básica | no | **alta** |
| Muros, visión y luz | sí | sí | extensión | no | no | **no** (fase 1) |
| Bestiario estructurado | de pago | compendio o SRD | no | sí | no | **a mano** (fase 2) |
| Objetos mágicos | de pago | SRD o módulos | no | sí | no | **a mano** (fase 2) |
| Encuentros preparados | no | módulo | no | sí | no | **no** (fase 2) |
| Misiones y sesiones | no | módulos | no | no | **sí** | **no** (fase 3) |
| Mundo enlazado (PNJ, lugares, facciones) | poco | diario | no | no | **sí** | **parcial** (Atlas, PNJ, investigación) |
| Tiendas con regateo en directo | no | módulo | no | no | no | **sí, único** |
| Móvil del jugador | app | regular | sí | **app** | web | **solo la Mesa** (fase 4) |
| Voz y vídeo | sí | sí (WebRTC) | no | no | no | **Discord** (a propósito) |

Lectura: al terminar las fases 1 a 3, la web cubre lo que hoy hace falta juntar entre Foundry, D&D Beyond y un gestor
de mundo. La ventaja que nadie más tiene es la unión entre el inventario y el tablero (luz desde el inventario, botín en
el suelo, tiendas): conviene que las fases 1 y 3 la refuercen.

---

## 7. Lo que necesito que decida la dueña

1. ¿Bestiario SRD 5.2 estructurado? (§3.1)
2. ¿Objetos mágicos SRD 5.2 como plantillas? (§3.2)
3. ¿Cofre compacto para el móvil? (cambia `DECISIONES.md` §6)
4. ¿PX, hitos o los dos, como regla de mesa?
5. Orden de las fases 1 y 2: ¿primero explorar (PC 1) y contenido (PC 2) a la vez, como propongo?
6. ¿Entra la fase 5 (sonido, modo TV) o se queda fuera?
