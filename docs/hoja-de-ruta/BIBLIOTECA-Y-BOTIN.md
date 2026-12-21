# Biblioteca del Máster y cofres de botín — propuesta de diseño

> Estado: propuesta para decidir, 2026-12-10. No hay código todavía. Las secciones §9 (decisiones) y §10
> (prioridades) son las que hay que contestar antes de empezar.

## 0. En cinco líneas

1. **Una sola fuente de objetos.** La biblioteca que ya existe (`domain/biblioteca.ts`) pasa a ser *el* almacén del
   Máster: de ella beben las tiendas, el botín del bestiario y los cofres. Nada de un segundo catálogo paralelo.
2. **Dos caras separadas.** El *Taller* (preparación, solo Máster, denso como una hoja de cálculo) y la *Apertura*
   (juego, para la mesa, vistosa y corta). Se tocan en un único punto: el cofre.
3. **Clasificar con tres herramientas, no con una:** carpeta (dónde vive), etiquetas (qué es) y colecciones
   inteligentes (filtros guardados). Cualquiera de las tres sirve de fuente de botín.
4. **El azar se resuelve al preparar, no al abrir** (por defecto): el Máster ve el resultado, relanza lo que no le
   guste y lo fija. Así el botín nunca rompe la campaña y el contenido no viaja a los jugadores antes de tiempo.
5. **La apertura dura menos de 6 segundos, se salta con un clic y nunca depende solo del color.**

---

## 1. Lo que ya hay y condiciona el diseño

| Pieza existente | Qué implica |
|---|---|
| `Biblioteca de objetos` (`domain/biblioteca.ts`, `ui/Biblioteca.tsx`): una ficha por objeto conocido, se guarda sola al crear/editar, deduplica por nombre + rareza, campo `ocultaPara`. | Ya es el embrión de la biblioteca. Hoy es «lo que la party ha conocido»; hay que separar *qué ve el Máster* de *qué conoce la party*. |
| `Tiendas` montan artículos «de la biblioteca o del compendio». | El selector de objetos de la tienda y el del cofre deben ser **el mismo componente**. |
| Botín de criaturas en el bestiario (`BotinCriatura` con `fichaId`). | Un cofre y el botín de una criatura son lo mismo con distinto envoltorio: misma estructura de «líneas». |
| Propietario `alijo` («Alijo de la party»). | El destino natural del botín ya existe. |
| 6 rarezas (`común` … `artefacto`) con `COLOR_RAREZA` verde / azul / morado… | Azul y morado son justo la pareja que más se confunde ([Rolling Inspiration](https://www.rollinginspiration.co.za/?p=11972)). Hace falta una segunda señal. |
| Herramientas opcionales por campaña (`domain/herramientas.ts`). | Los cofres entran como herramienta nueva (`cofres`, grupo «Mundo y botín»), apagable. |
| Cofre (inventario) y Mesa (VTT) son webs separadas. | Hay que decidir dónde vive el Taller (§9, D1). |
| Privacidad «de cortesía»: los datos de la party los puede leer quien tenga el código (comentario de `contenedores.ts`). | **Riesgo grave para un cofre sorpresa**: si el contenido se guarda en el estado compartido, un jugador curioso lo lee antes de abrirlo. Ver §8, R1. |
| Reglas fijas del proyecto: menos clics, estética medieval (no HUD), sin objetos mágicos de BG3. | Todo lo de abajo las respeta; los objetos mágicos salen del compendio oficial (5etools) o del Máster. |

---

## 2. Investigación: qué hacen otros y qué nos sirve

### 2.1 Bibliotecas grandes (Notion, Airtable, D&D Beyond, Roll20)

- **Vistas guardadas como «lentes» sobre los mismos datos.** Airtable trata cada vista como otra forma de ver los
  datos sin cambiarlos, con filtro, orden, agrupación, color y columnas ocultas en una barra encima de la tabla
  ([Learning Airtable, cap. 4](https://oreilly.com/library/view/learning-airtable/9781098133368/ch04.html)). Notion
  guarda filtros, orden y grupos por vista, y permite ocultar grupos vacíos
  ([Notion Help](https://notion.com/help/views-filters-and-sorts)).
  → **Nos sirve:** colecciones inteligentes = filtros guardados con nombre; y esas colecciones son fuentes de botín.
- **Filtros sencillos por defecto, avanzados escondidos.** Notion rehízo sus bases de datos y sacó los grupos de
  filtros del camino habitual por engorrosos ([Notion blog](https://www.notion.com/blog/better-databases)).
  → Chips de filtro de un clic (rareza, tipo, carpeta, edición); el «Y/O» solo en «filtro avanzado».
- **La gente pide carpetas en los compendios de homebrew.** En D&D Beyond los usuarios llevan años pidiendo carpetas
  para el homebrew en lugar de buscar con filtros, y controlar qué homebrew aparece en qué campaña
  ([hilo 109892](https://www.dndbeyond.com/forums/d-d-beyond-general/d-d-beyond-feedback/109892-homebrew-folders),
  [hilo 217872](https://www.dndbeyond.com/forums/d-d-beyond-general/d-d-beyond-feedback/217872-homebrew-grouping)).
  En Roll20 no se podían hacer compendios propios y la salida era archivar en carpetas
  ([foro Roll20](https://app.roll20.net/forum/permalink/7623324), 2019).
  → Las carpetas no son un capricho: es lo que el Máster espera. Pero solas no bastan (un objeto es «arma» *y*
  «de la cripta» *y* «para el arco 2»), por eso van con etiquetas.

### 2.2 Botín en los VTT (Foundry)

- **Tablas tirables** como forma estándar de guardar listas para escoger al azar
  ([Foundry: Roll Tables](https://foundryvtt.com/article/roll-tables/)); **Better Rolltables** genera el botín y lo
  vuelca en un contenedor ([paquete](https://foundryvtt.com/packages/better-rolltables/)).
- **Item Piles**: montones y cofres en el mapa cuyo dibujo cambia si están abiertos, cerrados o vacíos, y una
  variante con bordes de color por rareza y contenedores que sueltan su contenido al saquearlos
  ([Item Piles](https://foundryvtt.com/packages/item-piles),
  [Black Flag](https://foundryvtt.com/packages/item-piles-black-flag)).
- **Lock & Key**: el Máster crea una llave para un cofre y quien la lleve puede abrirlo
  ([GitHub](https://github.com/Saibot393/LocknKey)).
- **Sanctum Merchant**: tira el género de una tienda y deja *previsualizar el lote antes de añadirlo o sustituirlo*
  ([paquete](https://foundryvtt.com/packages/sanctum-merchant)).
- **Conclusión:** en Foundry esto son 3–4 módulos de terceros que hay que combinar, y su compatibilidad entre sí no
  está garantizada. **Oportunidad:** dar en una sola pieza integrada lo que allí exige montar piezas:
  fuente → tirada con vista previa → cofre con estados y llave → alijo.

### 2.3 *Click the Button* (LoopCap, Steam, 2026)

Fuentes: [ficha de Steam](https://store.steampowered.com/app/3946950/Click_the_Button/) y la wiki de aficionados
([«Chests explained»](https://clickthebutton.wiki/guides/chests-explained/); no oficial). Lo que dicen de forma
explícita:

- El bucle es mínimo: pulsas, se abre un cofre, cae un objeto, sube el dinero. Una pulsación = una apertura.
- **El tipo de cofre (el contenedor) y la rareza del objeto (lo de dentro) son ejes distintos**, y se cuentan por
  separado.
- **Seis rarezas con nombre propio y personalidad** que equivalen a común…mítico.
- Los «remates» visuales de las rarezas altas son *feedback*, no cambian probabilidades; hay ajustes de comodidad de
  cámara y volumen.
- No publica porcentajes ni tiene garantía (pity); no se puede elegir ni relanzar el contenido.
- Etiquetas de Steam: *Idler, Incremental, Gambling, Collectathon*.

(Colores, animación concreta, sonido, apertura en lote o automática no los describe ninguna de las dos fuentes; no
los doy por hechos. Merece la pena que lo juegues un rato y anotes qué momento concreto te engancha.)

| Elemento de la referencia | ¿Lo traemos? | Cómo |
|---|---|---|
| Separar tipo de cofre y rareza del objeto | **Sí, tal cual** | Tier del cofre = promesa/aspecto; rareza = cada objeto. |
| Remate proporcional a la rareza | **Sí** | Común: sin pausa. Legendario/artefacto: un tiempo extra y un sonido propio. |
| Rarezas con nombre con carácter | **Adaptado** | Mantenemos los nombres D&D (son reglas), pero el *cofre* sí lleva nombre evocador por tier. |
| Una pulsación = avanzar | **Sí** | Cada clic o Espacio adelanta un paso; mantener pulsado = todo de golpe. |
| Ajustes de comodidad | **Sí, ampliados** | Velocidad, movimiento reducido, sonido, señales sin color (§6.4). |
| Volumen (abrir mil cofres, coleccionar duplicados) | **No** | En una partida se abren pocos cofres; cada uno debe sentirse único. |
| Opacidad de probabilidades | **Invertido** | El Máster ve porcentajes y valor esperado; los jugadores no ven nada (o lo que el Máster quiera). |
| Tono de tragaperras (*Gambling*) | **No** | Nada de rodillos que «casi» dan el premio ni de falsos suspenses; la mesa no es un casino. |

Idea extra de los juegos de cofres: **mejora de tier al abrir** (en el simulador de cofres de Clash Royale cada toque
puede subir el cofre un escalón: [Royaletracker](https://royaletracker.gg/chest-simulator)). En rol puede ser una regla
opcional del cofre: «10 % de que sea mejor de lo que parece». Ver §5.4.

### 2.4 Garantías contra la mala suerte

Los juegos de recompensas aleatorias usan contadores que garantizan algo bueno tras X intentos fallidos (*hard pity*)
o suben la probabilidad poco a poco (*soft pity*); Hearthstone garantiza un legendario cada cierto número de sobres
([dotgg](https://dotgg.gg/how-gacha-pity-systems-actually-work-soft-pity-hard-pity-and-the-50-50/),
[TV Tropes](https://tvtropes.org:443/pmwiki/pmwiki.php/Main/BadLuckMitigationMechanic)).
→ En rol el problema no es la frustración del jugador sino **el arco del Máster**: un cofre importante no puede
salir vacío. Por eso proponemos **garantías por cofre** («al menos un objeto raro o mejor») y no contadores ocultos.

### 2.5 Accesibilidad

- **Movimiento reducido:** leer `prefers-reduced-motion` y usarlo como valor por defecto de un ajuste propio que el
  usuario puede cambiar; las animaciones de «revelado» sorpresa son justo las que conviene quitar
  ([web.dev](https://web.dev/articles/prefers-reduced-motion), [web.dev Learn](https://web.dev/learn/accessibility/motion),
  [MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/Media_Queries/Using_media_queries_for_accessibility)).
- **No transmitir nada esencial solo con color** ([Game Accessibility Guidelines](https://gameaccessibilityguidelines.com/ensure-no-essential-information-is-conveyed-by-a-fixed-colour-alone/));
  Xbox añade *dejar elegir los colores* cuando no se puede evitar
  ([XAG 103](https://devdocs.xbox.com/gaming/accessibility/xbox-accessibility-guidelines/103)).
  Para rareza: texto, forma o patrón además del color
  ([Abratabia](https://www.abratabia.com/game-accessibility/visual-accessibility.php)).

---

## 3. Principios que salen de la investigación

1. **Una ficha, muchos usos.** Todo objeto vive una vez en la biblioteca; cofres, tiendas y criaturas *apuntan* a él.
2. **Nunca salir de donde estás para crear algo.** Si buscas un objeto y no existe, el propio buscador lo crea.
3. **Lo aleatorio es una propuesta, no un hecho.** El Máster ve, relanza, fija y confirma.
4. **La forma dice el tier; el color es libre.** Si el Máster puede pintar el cofre, el nivel no puede depender del
   color. (Consecuencia directa de dejar personalizar el color *y* de la accesibilidad.)
5. **El espectáculo es opcional y corto.** Vistoso por defecto, saltable siempre, instantáneo si se pide.
6. **Cero confirmaciones para lo que se puede deshacer** (regla de menos clics): borrar, mover, relanzar → «Deshacer».

---

## 4. Cara A — el Taller del Máster (preparación)

### 4.1 Organización: tres formas de clasificar a la vez

| Sistema | Pregunta que responde | Ejemplo | ¿Fuente de botín? |
|---|---|---|---|
| **Carpeta** (una por objeto, anidables) | ¿Dónde lo guardo? | `Arco 2 / Cripta de Vell` | Sí |
| **Etiquetas** (varias por objeto) | ¿Qué es? | `veneno`, `élfico`, `consumible` | Sí |
| **Colección inteligente** (filtro guardado) | ¿Qué cumple esto? | «Consumibles poco comunes ≤ 200 po» | Sí, y se actualiza sola |
| Lista manual (opcional) | ¿Qué quiero exactamente aquí? | «Regalos del Barón» | Sí |

Comparación de alternativas:

- **Solo carpetas** — familiar, pero un objeto no puede estar en dos sitios; con 300 objetos obliga a duplicar.
- **Solo etiquetas** — flexible, pero el Máster pierde la sensación de «estantería» y crecen etiquetas basura.
- **Carpeta + etiquetas + colecciones (recomendada)** — la carpeta da orden visual, las etiquetas cruzan y las
  colecciones resuelven las fuentes de botín sin mantener listas a mano. Coste: algo más de interfaz; se mitiga
  porque una colección es solo «guardar este filtro» (no hay que aprender nada nuevo).

Carpetas automáticas que conviene dar hechas: **Compendio oficial** (solo lectura, 2014/2024), **Sin carpeta**,
**Creados en cofres** (§4.4) y **Lo que tiene la party** (colección: objetos que alguien lleva).

### 4.2 Vista principal: compendio en filas y columnas

Dos modos con un conmutador: **Tabla** (por defecto, para preparar) y **Estantería** (tarjetas grandes con imagen, para
elegir a ojo).

Tabla:

- Columnas: icono · nombre · rareza (gema con forma + texto) · tipo · carpeta · etiquetas · valor (po) · peso (kg) ·
  sintonía · edición · «en uso» (nº de cofres/tiendas/criaturas que lo usan) · actualizado.
  Columnas ocultables y reordenables; anchos recordados por vista.
- Cabecera y primera columna fijas; filas compactas/normales; **lista virtualizada** para miles de filas.
- **Ordenar** clicando la cabecera (Mayús+clic = orden secundario). **Agrupar** por carpeta, rareza o tipo con grupos
  plegables y contador.
- **Edición en la celda** para lo rápido (rareza, valor, peso, carpeta, etiquetas); doble clic o Enter en el nombre
  abre la ficha completa **en un panel lateral**, sin dejar la tabla.
- **Selección múltiple** (casillas, Mayús+clic, Ctrl+A sobre lo filtrado) → barra de acciones: mover, etiquetar,
  cambiar rareza, duplicar, añadir a cofre…, exportar, borrar (con Deshacer).
- **Teclado**: flechas para moverse, Enter editar, Ctrl+D duplicar, Supr borrar, `/` buscar, `N` nuevo.

Barra superior: buscador · chips de filtro (rareza, tipo, carpeta, etiqueta, edición, oficial/propio, conocido por la
party) · «Guardar como colección» · conmutador Tabla/Estantería.

### 4.3 Encontrar rápido

- Búsqueda **sin tildes ni mayúsculas y tolerante a erratas** («pocion curacion» → *Poción de curación*), también en
  inglés para lo oficial (el compendio guarda texto inglés con etiquetas en español).
- **Atajos de filtro escritos**, opcionales: `raro arma élfico <200` (las palabras que coinciden con una rareza, tipo o
  etiqueta se convierten en chips al pulsar Espacio). Nadie está obligado a aprenderlos: con el ratón salen los
  mismos chips.
- **Recientes y favoritos** arriba del todo en cualquier selector de objetos.

### 4.4 Crear rápido, y crear sin perder el contexto

Tres entradas, de más rápida a más completa:

1. **Fila fantasma al final de la tabla**: escribes el nombre, Enter, y el objeto existe. Hereda lo que estés viendo:
   si filtras «carpeta Cripta · raro · arma», nace en esa carpeta, raro y como arma. Tab pasa a la siguiente celda.
2. **«Partir de…»** (duplicar con intención): sobre cualquier objeto, oficial o propio → copia editable. Incluye
   **variantes en lote**: desde *Espada larga* generar *+1 / +2 / +3* con rareza y valor sugeridos en un paso.
3. **Ficha completa** en el panel lateral (el `EditorObjeto` actual), para lo detallado.

**Crear desde cualquier selector (la clave del flujo de cofres):** todos los buscadores de objetos (cofre, tienda,
botín de criatura) terminan con la línea **«Crear "Daga de hueso"»** cuando no hay coincidencia exacta. Al pulsarla se
abre una mini-ficha *dentro del mismo selector* (nombre ya escrito, rareza, tipo, imagen, descripción breve, «más
campos…»). Al guardar:
- el objeto se guarda en la biblioteca (carpeta **Creados en cofres / ‹nombre del cofre›**, o la que se elija) y
- queda añadido a la línea del cofre que estabas editando. Un solo gesto.

### 4.5 Fichas con dos caras: lo que sabe el Máster y lo que ve la party

Para el botín esto aporta mucho y pocas herramientas lo resuelven bien:

- **Nombre aparente / nombre real** y **descripción aparente / real**: *«Frasco turbio»* → *Poción de veneno*.
- Estado **Sin identificar / Identificado** por objeto entregado; al identificarlo (descanso corto, *Identificar*,
  el Máster) la ficha del jugador cambia sola.
- Notas privadas del Máster en la ficha.
- Biblioteca **del Máster** (todo) frente a biblioteca **de la party** (lo que han visto): la pestaña que ve el
  jugador es una vista filtrada de la misma fuente.

### 4.6 Mantener la biblioteca sana cuando crece

- **«Dónde se usa»** en cada ficha: cofres, tiendas, criaturas y quién lo lleva. Evita borrar algo que está en un cofre.
- **Aviso de duplicados** al crear (ya se deduplica por nombre + rareza; añadir «¿Es este?» mientras se escribe).
- **Fusionar** dos fichas (eliges cuál queda; las referencias se redirigen).
- **Importar / exportar** carpetas en JSON para llevar objetos entre campañas (ver D5).
- Cambios en una ficha: ¿se propagan a las copias que ya tienen los jugadores? Ver D4.

---

## 5. Cara A (cont.) — preparar cofres

### 5.1 Qué es un cofre

```
Cofre
├─ nombre, nota del Máster
├─ aspecto: tier (forma) + color (tinte libre) + icono en el tablero
├─ estado: oculto · a la vista con cerradura · a la vista abierto · saqueado · vacío
├─ cerradura (opcional): llave (objeto) · prueba (CD + habilidad/herramienta) · solo el Máster
├─ líneas de contenido
│   ├─ Fija:       objeto + cantidad ("2 × Poción de curación")
│   ├─ Aleatoria:  fuente (carpeta | etiqueta | colección | lista) + cuántos ("1d3") + reglas
│   ├─ Monedas:    fórmula por moneda ("4d6 × 10 po", "2d10 pp")
│   └─ Nueva:      objeto creado aquí (una Fija cuyo objeto nació en el cofre)
└─ resultado preparado (lo que saldrá) + sello "listo"
```

Las líneas de botín de criatura del bestiario usan **la misma estructura**: una criatura puede «soltar» un cofre o
tener sus propias líneas aleatorias.

### 5.2 Líneas aleatorias: reglas útiles

- **Cuántos:** número fijo o dado (`1d4`, `2d3-1`).
- **Pesos por rareza** (tu ejemplo): barra apilada con 6 tramos arrastrables que siempre suman 100 %, con
  **preajustes por nivel de la party** (la Guía del Dungeon Master sitúa lo raro hacia nivel 5, lo muy raro hacia 11 y
  lo legendario hacia 17). Debajo, en vivo: *probabilidad de al menos un raro o mejor* y *valor esperado en po*.
- **Peso por objeto** dentro de la fuente (por defecto 1; «la espada maldita sale ×3 más»).
- **Sin repetir** dentro del cofre (activado por defecto) y, opcional, **sin repetir lo que ya tiene la party**.
- **Filtros extra** sobre la fuente: valor máximo, solo consumibles, edición.
- **Garantía:** «al menos 1 objeto de rareza ≥ X». Más simple y más honesta en rol que un contador oculto (§2.4).
- **Tabla d100 visible** (para quien prefiera tirar dados de verdad): la misma línea puede mostrarse como tabla d100
  imprimible con los rangos calculados a partir de los pesos.

### 5.3 ¿Cuándo se tira el azar? (decisión importante)

| Opción | A favor | En contra |
|---|---|---|
| **A. Al preparar (recomendada)** | El Máster ve el resultado, relanza líneas, fija las que le gustan; se equilibra antes de jugar; nada de cálculo en la apertura. | Menos sorpresa para el Máster. |
| B. Al abrir | Sorpresa total para todos; cero preparación. | Puede romper el equilibrio; si sale mal ya lo han visto. |
| C. Interruptor por cofre «Sorpresa también para mí» | Cubre los dos estilos. | Un ajuste más (por defecto A). |

Recomendación: **A por defecto con el interruptor C**, como el «previsualizar el lote» de Sanctum Merchant (§2.2).
La vista previa muestra cada línea con *relanzar* y *fijar*; «Relanzar todo» respeta lo fijado.

### 5.4 Tiers y aspecto

Propuesta de 5 tiers de cofre (la rareza de los objetos sigue teniendo 6 niveles; el tier es la *promesa* del cofre y
trae unos pesos por defecto que el Máster puede cambiar):

| Tier | Nombre | Forma (lo que identifica el tier) | Pesos por defecto (orientativos) |
|---|---|---|---|
| I | Arcón de madera | Tablas, cuerda, sin herrajes | casi todo común/poco común |
| II | Cofre herrado | Bandas de hierro, cerrojo simple | + algo de raro |
| III | Cofre de plata | Esquinas labradas, cerradura con escudo | raro frecuente |
| IV | Relicario dorado | Tapa abovedada, gemas engastadas, patas | muy raro posible |
| V | Arca rúnica | Piedra/obsidiana, runas grabadas, cadenas | legendario posible |

- **El color es un tinte libre** (madera, metal, runas) con una paleta curada en los tonos de cuero y oro del
  proyecto; el tier lo cuentan la silueta y los adornos, además de un **numeral romano grabado** (I–V) en la placa.
- **Mejora sorpresa (opcional):** «X % de que el cofre sea un tier mejor al abrirse». Se resuelve al preparar (§5.3)
  y en la apertura se ve el cofre transformarse. Es la idea de Clash Royale adaptada.
- **Cofre trampa / mímico (opcional):** una línea especial que, en vez de objetos, dispara una nota o pone un token en
  la Mesa. Encaja con el tono del proyecto y con el bestiario.

### 5.5 Cerraduras

- **Oculto → visible**: el Máster lo revela cuando lo encuentran.
- **Cerrado con llave**: icono de candado. Se desbloquea por:
  - el Máster (un clic, en cualquier momento; también **volver a cerrar**);
  - una **llave** (objeto de la biblioteca): si alguien de la party la lleva, aparece «Abrir con la llave»;
  - una **prueba**: «CD 15 Juego de manos (herramientas de ladrón)». El jugador pulsa «Forzar», se tira desde su ficha
    y con éxito se abre solo (encaja con la automatización de tiradas ya hecha). Fallo → aviso al Máster (¿trampa?).
- **Cerrar de nuevo / vaciar / rellenar**: un cofre puede reutilizarse (el arcón de la posada que se rellena).

### 5.6 Plantillas y reutilización

- **Plantilla de cofre**: guardar un cofre sin resultado («Botín de bandido nv. 1–4») y crear cofres a partir de ella.
- **Duplicar cofre** (con o sin resultado).
- **Cola de la sesión**: lista de cofres preparados para hoy, en orden y con su estado.

---

## 6. Cara B — la apertura (jugadores)

### 6.1 Quién abre y quién lo ve

- Abre un jugador (o el Máster con «Abrir para todos»). **Todos los conectados ven la misma apertura a la vez.**
- La apertura es **única** en el servidor: si dos personas pulsan a la vez, solo cuenta una (ver R2).

### 6.2 Secuencia (≈ 4–6 s en velocidad normal)

1. **Expectación (0,6 s):** el cofre tiembla; por la rendija sale luz del color de la **rareza más alta** que contiene.
   (Opcional por cofre: «no adelantar la mejor rareza».)
2. **Apertura (0,6 s):** la tapa se levanta; si había mejora de tier, aquí se transforma.
3. **Revelado (≈ 0,4 s por objeto, de menos a más raro):** cada objeto sale como una carta que se voltea: imagen,
   nombre, gema de rareza con forma y texto. Los comunes casi no se detienen; **el último y mejor** tiene un tiempo
   extra y su propio sonido (el remate de la referencia). Las monedas caen juntas con los iconos de moneda del
   proyecto y su total.
4. **Resumen:** todos los objetos en una rejilla, con la rareza escrita, y debajo un único botón principal.
5. **Reparto:** **«Al alijo»** (por defecto, un clic, todo al `Alijo de la party`). En la misma pantalla, como
   alternativa: arrastrar una carta a la cara de un personaje, o pulsar **«Lo quiero»** en una carta (queda marcada
   con su nombre para que la party se ponga de acuerdo).

Cada clic o Espacio adelanta un paso; **mantener pulsado o «Saltar»** va directo al resumen.

### 6.3 Velocidad y control

| Ajuste | Dónde | Valores |
|---|---|---|
| Velocidad de apertura | Preferencias de cada jugador | Completa · Rápida (×2) · Instantánea (directo al resumen) |
| Movimiento reducido | Preferencias; **por defecto según `prefers-reduced-motion`** | Sin temblor ni partículas, fundidos cortos |
| Sonido | Preferencias | Activado · Solo raros o mejor · Apagado |
| Forzar ritmo | El Máster, por cofre o en combate | «Abrir siempre instantáneo» |
| Fatiga | Automático | A partir del 3.er cofre seguido en pocos minutos, pasa sola a Rápida |

### 6.4 Rareza sin depender del color

Cada rareza lleva **cuatro señales a la vez**: color · forma de la gema · nombre escrito · número de muescas en el
marco de la carta.

| Rareza | Forma de gema | Muescas |
|---|---|---|
| Común | círculo | 1 |
| Poco común | triángulo | 2 |
| Raro | rombo | 3 |
| Muy raro | pentágono | 4 |
| Legendario | estrella | 5 |
| Artefacto | sol / corona | 6 |

Además: **paleta alternativa para daltonismo** en ajustes (como pide XAG 103: dejar elegir colores) y un **aviso para
lectores de pantalla** (`aria-live`) que lee cada objeto: «Espada larga +1, raro». La misma gema con forma conviene
usarla en toda la app (inventario, tabla de la biblioteca), no solo en la apertura.

### 6.5 Estética

Pergamino, cuero, oro grabado y placas con esquinas cortadas, como el resto del proyecto. Las «luces» son haces de
luz cálida y polvo, no resplandores de neón ni barras de HUD. Números en Alegreya.

### 6.6 Después de abrir

- **Objetos sin identificar** salen con un «?» y su nombre aparente; la rareza se ve o no según decida el Máster (D7).
- **Crónica de botín:** una línea en el Diario/Registro: «Cripta de Vell — Arca rúnica: Espada larga +1 (Ana), 230 po
  (alijo)». Responde al eterno «¿quién se quedó aquello?».
- El cofre del tablero cambia de dibujo a **abierto/vacío** (como Item Piles, §2.2).

---

## 7. Cómo se conectan las dos caras

```
 TALLER (Máster)                                   MESA / COFRE (todos)
 ───────────────                                   ────────────────────
 Biblioteca ──► fuentes (carpeta/etiqueta/colección)
     ▲                    │
     │ crear al vuelo     ▼
     └──────── Cofre: líneas ──► Preparar ──────► Revelar ──► Desbloquear ──► Abrir ──────► Alijo
                                 (vista previa,    (visible)   (Máster/llave/   (secuencia)   + Crónica
                                 relanzar, fijar)               prueba)
```

Flujos clave y sus clics:

**F1 — Crear un objeto mientras ordeno la biblioteca:** filtrar por carpeta → escribir el nombre en la fila fantasma →
Enter. **Ningún clic extra** (teclado).

**F2 — Preparar un cofre mixto creando un objeto nuevo:** Nuevo cofre (tier II) → «+ Aleatoria»: colección
*Consumibles nv. 1–4*, `1d3` → «+ Fija»: escribir «Llave de la torre» → «Crear "Llave de la torre"» → Guardar
mini-ficha → Preparar → (relanzar una línea) → Listo. **≈ 7 clics**, sin salir del cofre.

**F3 — En partida:** el Máster pulsa «Revelar» en el cofre del tablero → el pícaro pulsa «Forzar» (tirada automática)
→ se abre para todos → «Al alijo». **Jugador: 2 clics. Máster: 1.**

---

## 8. Riesgos y problemas que conviene prever

- **R1. Espiar el contenido (el más serio).** Hoy los datos de la party se pueden leer con el código. Si el resultado
  del cofre viaja en el estado compartido, cualquiera lo ve antes de abrir. Opciones: (a) guardar los cofres en una
  tabla aparte con RLS de Supabase solo para el Máster y hacer la apertura con una función del servidor que mueve los
  objetos al alijo; (b) cifrar el resultado y revelar la clave al abrir. Recomiendo (a); entra en la cadena de SQL de
  las fases de tablas (migrar la campaña real requiere tu permiso).
- **R2. Doble apertura simultánea.** La apertura debe ser atómica (el segundo recibe la secuencia ya resuelta, no otra
  tirada).
- **R3. Editar una ficha que ya tienen los jugadores.** ¿Su copia cambia? (D4.)
- **R4. Biblioteca que se llena de basura** (objetos creados al vuelo y nunca usados). Mitigación: carpeta «Creados en
  cofres» + filtro «sin uso» + fusionar duplicados.
- **R5. Sobreconfigurar.** Si cada cofre pide 15 decisiones, nadie los usa. Mitigación: «Cofre rápido» = tier +
  fuente; todo lo demás sale de los valores por defecto del tier.
- **R6. Desequilibrio económico.** El azar puede dar demasiado oro. Mitigación: valor esperado visible y vista previa.
- **R7. Tono de casino.** Nada de rodillos, «casi lo tienes» ni contadores de racha. El suspense dura un segundo y está
  al servicio de la escena.
- **R8. Fatiga de animación** en una sala con 6 cofres: el ajuste automático de §6.3.
- **R9. Separación Cofre/Mesa.** Un cofre es a la vez cosa del tablero (token) y del inventario (alijo); hay que
  elegir bien dónde se prepara (D1) para no duplicar pantallas.

---

## 9. Decisiones pendientes (con mi recomendación)

| # | Decisión | Opciones | Recomiendo |
|---|---|---|---|
| D1 | ¿Dónde vive el Taller? | Web del Cofre (como la Biblioteca hoy) · Mesa (columna del Máster, junto al bestiario del DM) · ambas | **Mesa** para preparar cofres; la biblioteca, accesible desde las dos. La apertura se ve en ambas. |
| D2 | ¿Cuándo se tira el azar? | Al preparar · al abrir · interruptor | **Al preparar + interruptor** (§5.3) |
| D3 | Nº de tiers de cofre | 5 · 6 (uno por rareza) · libre | **5**, desacoplados de las 6 rarezas |
| D4 | Editar una ficha ya entregada | Cambia en todos · solo nuevas · preguntar | **Solo nuevas**, con botón «aplicar también a las copias» |
| D5 | Biblioteca por campaña o del Máster (entre campañas) | Por campaña · global · ambas con importar | **Por campaña + exportar/importar carpetas** (lo más simple con la estructura actual) |
| D6 | Dibujos de cofres | Hoja propia de ChatGPT (5 tiers × cerrado/abierto/vacío) · SVG dibujados | **Hoja propia**, como los conjuros |
| D7 | Rareza de objetos sin identificar | Visible · oculta · la elige el Máster | **Visible por defecto** |
| D8 | Reparto | Todo al alijo · «lo quiero» · reparto automático equitativo | **Al alijo + «lo quiero»** |
| D9 | ¿Qué ven los jugadores antes de abrir? | Nada · solo el tier · porcentajes | **Solo el tier** (la forma del cofre ya lo dice) |
| D10 | Sonido | Sí con ajuste · no | **Sí**, pocos sonidos y apagables |

---

## 10. Prioridades (por fases)

**Fase 1 — La biblioteca útil (todavía sin cofres)** · valor inmediato para tiendas y bestiario

> **Estado 2026-12-10 (rama `mesa/biblioteca-tabla`):** hechos 1, 2 (sin las colecciones guardadas), 3, 4 y 7. Además, lo que
> crea el Máster nace secreto (`soloDm`) con «Enseñar/Ocultar a la party». El 6 ya existía (objetos sin identificar con
> `acceso: limitado` y `aspecto`, A1.3). Falta el 5 (selector único con «Crear …» en Tiendas y Bestiario) y la búsqueda
> con tolerancia a erratas (ahora: sin tildes y palabra a palabra).

1. Vista Tabla con columnas, orden, chips de filtro y búsqueda sin tildes.
2. Carpetas + etiquetas; carpetas automáticas (Compendio, Sin carpeta, Lo que tiene la party).
3. Fila fantasma y «Partir de…» (con variantes +1/+2/+3).
4. Selección múltiple con acciones en lote y Deshacer.
5. **Selector de objetos único** con «Crear "…"» al vuelo, usado ya por Tiendas y Bestiario.
6. Nombre aparente / real y estado identificado.
7. Gema de rareza con forma en toda la app.

**Fase 2 — Cofres (versión mínima)**

> **Estado 2026-12-10 (rama `mesa/cofres-botin`):** hechos 1, 2, 3, 4 y 6, y del 5 «al alijo» (con una línea en el
> registro; la Crónica de botín aparte queda para luego). Taller en la Mesa (`ui/Cofres.tsx`), aviso y apertura en las dos
> webs (`ui/CofresEnJuego.tsx`), dominio en `domain/cofres.ts` y `accionesCofres.ts`. Lo de dentro va en los campos del DM
> (R1); el jugador solo pide abrir y la app del Máster resuelve. El servidor necesita `supabase/25-cofres.sql` (aplicado
> el 2026-12-10). Los dibujos son SVG provisionales (D6). La línea «Nueva» es el «Crear …» del buscador de objetos.

1. Herramienta `cofres` en `herramientas.ts` + tabla con RLS y apertura en el servidor (R1, R2).
2. Cofre con líneas Fija / Aleatoria (fuente + cuántos) / Monedas / Nueva; preparar con vista previa, relanzar, fijar.
3. Estados oculto / cerrado / abierto; desbloqueo por el Máster.
4. Apertura sincronizada con secuencia, «Saltar», velocidades, movimiento reducido y rareza con 4 señales.
5. «Al alijo» + Crónica de botín.
6. 5 tiers con dibujo propio + tinte de color.

**Fase 3 — Profundidad**

> **Estado 2026-12-11 (rama `mesa/cofres-fase3`), primera tanda:** hechos los preajustes por nivel (`PESOS_NIVEL`), el
> valor esperado (`estadisticasCofre`), la garantía, «sin repetir lo que ya tiene la party», llaves y pruebas de
> cerradura con tirada automática (`prepararForzar` en `pedidas.ts`; la app del Máster decide con `resolverPeticion`;
> la CD va en los campos del DM), plantillas, «Lo quiero» (como «Me lo quedo» en el resumen: mueve el objeto del alijo al
> personaje; el Máster tiene «Dárselo a…») y la mejora sorpresa de tier. Más el sonido de la apertura (`ui/sonidoCofre.ts`,
> WebAudio, sin archivos). El servidor necesita `supabase/26-cofres-llaves.sql` (aplicado el 2026-12-13; antes de eso el servidor no
> deja pedir abrir un cofre cerrado, y la CD y la mejora irían en la parte pública de la fila: no se ven, pero llegan). Quedan: colecciones inteligentes, peso por
> objeto, cola de la sesión, cofre en el tablero, mímico, tabla d100, exportar/importar y fusionar fichas.
- Pesos por rareza con preajustes por nivel, valor esperado y garantía.
- Colecciones inteligentes como fuente; peso por objeto; sin repetir lo que ya tiene la party.
- Llaves y pruebas de cerradura con tirada automática.
- Plantillas de cofre, cola de la sesión, cofre en el tablero con dibujo abierto/vacío.
- «Lo quiero», mejora sorpresa de tier, cofre mímico, tabla d100 imprimible, exportar/importar carpetas, fusionar fichas.

---

## 11. Fuentes

- Click the Button — [Steam](https://store.steampowered.com/app/3946950/Click_the_Button/) ·
  [wiki (no oficial): Chests explained](https://clickthebutton.wiki/guides/chests-explained/)
- [Clash Royale chest simulator (Royaletracker)](https://royaletracker.gg/chest-simulator)
- Foundry VTT — [Roll Tables](https://foundryvtt.com/article/roll-tables/) ·
  [Better Rolltables](https://foundryvtt.com/packages/better-rolltables/) ·
  [Item Piles](https://foundryvtt.com/packages/item-piles) ·
  [Item Piles: Black Flag](https://foundryvtt.com/packages/item-piles-black-flag) ·
  [Lock & Key](https://github.com/Saibot393/LocknKey) ·
  [Sanctum Merchant](https://foundryvtt.com/packages/sanctum-merchant)
- [Notion: vistas, filtros, orden y grupos](https://notion.com/help/views-filters-and-sorts) ·
  [Notion: better databases](https://www.notion.com/blog/better-databases) ·
  [Learning Airtable, cap. 4](https://oreilly.com/library/view/learning-airtable/9781098133368/ch04.html)
- D&D Beyond — [carpetas de homebrew](https://www.dndbeyond.com/forums/d-d-beyond-general/d-d-beyond-feedback/109892-homebrew-folders) ·
  [agrupar homebrew](https://www.dndbeyond.com/forums/d-d-beyond-general/d-d-beyond-feedback/217872-homebrew-grouping) ·
  [Roll20: compendios propios](https://app.roll20.net/forum/permalink/7623324)
- Garantías — [dotgg: soft/hard pity](https://dotgg.gg/how-gacha-pity-systems-actually-work-soft-pity-hard-pity-and-the-50-50/) ·
  [TV Tropes: Bad Luck Mitigation](https://tvtropes.org:443/pmwiki/pmwiki.php/Main/BadLuckMitigationMechanic)
- Accesibilidad — [web.dev: prefers-reduced-motion](https://web.dev/articles/prefers-reduced-motion) ·
  [web.dev Learn: motion](https://web.dev/learn/accessibility/motion) ·
  [MDN: media queries de accesibilidad](https://developer.mozilla.org/en-US/docs/Web/CSS/Media_Queries/Using_media_queries_for_accessibility) ·
  [Game Accessibility Guidelines: color](https://gameaccessibilityguidelines.com/ensure-no-essential-information-is-conveyed-by-a-fixed-colour-alone/) ·
  [Xbox XAG 103](https://devdocs.xbox.com/gaming/accessibility/xbox-accessibility-guidelines/103) ·
  [Abratabia: accesibilidad visual](https://www.abratabia.com/game-accessibility/visual-accessibility.php) ·
  [Rolling Inspiration: color en juegos](https://www.rollinginspiration.co.za/?p=11972)
