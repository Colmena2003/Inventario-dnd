# Módulo del Cofre: Tablero de investigación (mesa de pergamino)

> Encargo de la dueña (2026-12-01). Es el **C2 del Listado C** (`docs/vtt/ANALISIS.md` §4 bis), que estaba en la hoja
> del PC 1 (`PC1-MESA.md`, M-10). **Decidido el 2026-12-02: va en el Cofre y lo hace el PC 2.** Aspecto y añadidos
> decididos el 2026-12-03 (§0 bis y §2). Para retomarlo: «Lee `docs/hoja-de-ruta/TABLERO-INVESTIGACION.md` y sigue por
> la primera fase sin terminar (§5)». Lo hecho de cada fase se apunta también en `ESTADO-COFRE.md`.
>
> **EN PRUEBAS: no publicar.** Solo el PC 2 la fusiona en `main`, y solo con el sí expreso de la dueña (INC-9).

Una mesa de madera donde la party y el DM extienden pergaminos con pistas, retratos, teorías y fichas de la campaña,
los sujetan con sellos de lacre y los unen con cordel. Se usa a la vez desde varios navegadores.

Lee primero `docs/hoja-de-ruta/PC2-COFRE.md` §1 (reglas de la casa) y respétalas todas. Rama
`cofre/tablero-investigacion`, un PR por fase. Sin commits a `main`.

## 0. Decisiones de partida

- **Dónde:** en el **Cofre** (cajón de la izquierda, grupo `mundo`), como el Diario y el Atlas. Es de la party: lo
  llevan los jugadores. No va en la Mesa (allí los jugadores solo ven el tablero de juego).
- **Herramienta opcional** `investigacion` en `HERRAMIENTAS` (`src/domain/herramientas.ts`) con `lema`, `incluye` y
  `sinElla`; icono y color en `ASPECTO` (`src/ui/Herramientas.tsx`); `pronto: true` hasta terminar; todo con
  `usa(estado, 'investigacion')`.
- **Lo secreto del DM se esconde en pantalla**, como en el Atlas («confiamos en los jugadores»): no se filtra en el
  servidor. Si un día hace falta que no llegue ni por la red, se cambia el nivel de la fila (como la capa del Máster de
  la Mesa, `DECISIONES-TABLERO.md` §3).
- **Rendimiento:** el 2026-12-01 se quitaron los punteros de los demás en la Mesa porque la web iba peor. Aquí no hay
  punteros. El aviso de «X está moviendo este pergamino» va por el canal efímero (`store/mesa.ts`) **solo al empezar y
  al soltar**, nunca en cada movimiento del ratón; la posición se guarda al soltar.
- **Nombres:** en el Compendio la chincheta ya significa «Fijar en Fijados». Aquí impedir que algo se mueva se llama
  **«Bloquear»** (como `bloqueada` en las fichas de la Mesa).
- **Permisos de siempre:** el DM puede todo; un jugador mueve todo lo que no esté bloqueado, pero edita y borra **lo
  suyo**; sobre lo de otro, comenta o propone. El espectador solo mira.
- **Siempre:** novedad (archivo nuevo en `src/ui/novedades/`), apunte en el registro de partida cuando se revela o se
  confirma algo, deshacer, pruebas de `domain/` y prueba a mano solo en una campaña local con nombre de princesa.
- **Servidor:** tabla nueva `e_investigacion` con el siguiente SQL libre (el `20` y el `21` ya los usan el registro de
  PNJ y las tiendas, así que será el `22` o el que toque). **Sin aplicar sin permiso.**

## 0 bis. Aspecto: «mesa de pergamino» (elegido por la dueña el 2026-12-03)

**Norma:** fantasía de rol en general (D&D, pero también Daggerheart y otros), **nunca** tablero de detective
moderno: ni corcho de oficina, ni polaroids, ni pósits, ni máquina de escribir, ni letra de ordenador. Limpio,
atractivo y **sorprendente**. Boceto enseñado en el chat el 2026-12-03.

- **Fondo:** mesa de madera oscura con vetas. Arriba, los tableros como **cintas de tela de colores**, un «+» y quién
  está mirando.
- **Sujeción:** **sellos de lacre** en vez de chinchetas, con color (rojo peligro, oro aliados, verde lugares, morado
  magia, azul facciones…) y dibujo grabado de game-icons (interrogación, calavera, ojo, corona, daga, escudo, corazón,
  pergamino, llave…).
- **Uniones:** **cordel** con caída natural que sigue a los pergaminos. Liso = confirmado; a trazos = sospecha; color
  a elegir. La etiqueta va en una **tirilla de papel atada** al cordel, escrita en cursiva.
- **Pergaminos:** retrato o imagen con marco; nota corta con borde recortado; pista larga. Lo traído de la campaña, en
  placa oscura con marco dorado y «Abrir su ficha». Textura de papel, bordes gastados.
- **Estados:** sello de tinta **CONFIRMADO** (verde), **DESCARTADO** tachado en cruz y apagado; teoría sin marca.
- **Oculto del Máster:** semitransparente con borde a trazos y «Revelar a la party».
- **Menú del clic derecho:** un trozo de pergamino. Herramientas a la izquierda; leyenda pequeña; zoom y «Centrar»
  abajo a la derecha. Letras de la casa: Alegreya (y Alegreya Sans), Cinzel solo en títulos y sellos de tinta.

## 1. Reutilizar, no duplicar

- **Lienzo:** decidido en la fase 1 **no** usar `TableroLienzo` (PixiJS): aquí no hay mapa que pintar, solo papel, así
  que la mesa es HTML y SVG con la cámara pura de `src/tablero/camara.ts` (zoom en el cursor, arrastrar, «Centrar»). Más
  ligero, sin WebGL y sin tocar `src/tablero/`.
- **Imágenes:** `src/domain/imagenes.ts` (40 MB por archivo, 200 MB por campaña). Cada imagen cuenta en esa cuota;
  avisar al subir.
- **Autor:** como `Documento.autor` del Diario: cada elemento lleva el personaje que lo creó.
- **Para quién:** como `loVen` del Diario y de «Personajes conocidos».
- **Fichas enlazadas:** personaje de la party; criatura del **bestiario de la party** (nunca el del Máster); objeto de
  la Biblioteca respetando `visibilidad.ts` (oculto no sale; sin identificar sale con su `aspecto`); persona de
  «Personajes conocidos» (`domain/conocidos.ts`); página del Diario; lugar del Atlas.
- **Estados** como los del Atlas (rumor → confirmado → despejado): aquí Teoría → Confirmado → Descartado.
- **Fecha:** el calendario y el reloj de la campaña (`calendario.ts`, `reloj.ts`).

## 2. Fases (un PR cada una, en este orden)

Los cordeles van desde la fase 1 (lo pidió la dueña).

### Fase 1: La mesa, los pergaminos, los sellos y el cordel
- Varios tableros por campaña con sus cintas; crear, renombrar, borrar. Mesa con zoom, arrastre y «Centrar».
- Pergaminos: imagen, nota, pista y sello suelto. Moverlos arrastrando. Doble clic: verlo en grande, con todo el texto.
- Sello con color y dibujo.
- Cordel de sello a sello (arrastrar, o clic en origen y destino), con color, liso o a trazos y etiqueta.
- **Atar y crear de un gesto:** soltar el cordel en la mesa vacía crea un pergamino nuevo ya atado.
- **Traer y arrastrar desde la app:** personajes, PNJ conocidos, criaturas de la party y objetos (botón «Traer» y
  arrastrando desde sus pantallas cuando estén a la vista).
- **Pegar imagen con Ctrl+V** para clavarla.
- Menú del clic derecho en pergaminos, sellos y cordeles: editar, color y dibujo, bloquear, cortar, quitar.

### Fase 2: La party y el Máster
- Tiempo real; quién creó cada cosa; aviso de quién mueve un pergamino (ver §0, rendimiento).
- Estados Teoría / Confirmado / Descartado.
- Ocultos del Máster (pergaminos y cordeles) y «Revelar a la party».
- **Pistas a medias y para quién:** el Máster revela primero el título y después el texto, y puede enseñar una pista
  solo a algunos personajes.
- **Revelación sorprendente:** al revelar, el pergamino aparece ante todos con su animación (el lacre se estampa, el
  cordel se tensa), y se apunta en el registro de partida. Animación corta y que se pueda saltar.

### Fase 3: Un tablero vivo
- **Retratos vivos:** si en «Personajes conocidos» alguien pasa a muerto o desaparecido, su retrato cambia solo.
- **Zonas de tinta:** manchas de color con nombre para agrupar facciones o lugares.
- **Fecha de la campaña:** cada pista guarda el día en que se descubrió; ordenar o filtrar por fechas.
- Arrastrar también páginas del Diario y lugares del Atlas.

## 3. Sincronía
Todo se guarda en la campaña y se sincroniza en tiempo real con Supabase; en campañas locales, igual en el navegador.

## 4. Terminado (por fase)
Pruebas en verde, build, prueba de dos navegadores si toca la sincronía, probado a mano (DM y jugador) en una campaña
local, novedad, entrada en `ESTADO-COFRE.md` y PR abierto. Sin fusionar a `main` sin el sí de la dueña.

## 5. Estado
- Plan escrito (2026-12-02). Aspecto y añadidos decididos (2026-12-03).
- **Fase 1 · hecha** (2026-12-03, rama `cofre/tablero-investigacion`, sin PR todavía): herramienta `investigacion`
  (encendida por defecto, sin `pronto`), pestaña «Investigación» del cofre. Dominio `domain/investigacion.ts` y
  `accionesInvestigacion.ts` (11 acciones, todas deshacibles), tabla `investigacion` → `e_investigacion`,
  **`supabase/22-investigacion.sql` SIN APLICAR**. Pantalla `ui/investigacion/Investigacion.tsx` y
  `styles/investigacion.css`. «Abrir su ficha»: personaje (Individual), objeto (detalle de la biblioteca), criatura y
  conocido (su pestaña, con la ficha abierta: prop `abrir` de `Bestiario` y `Conocidos`).
- **Fase 2 · hecha** (2026-12-05, misma rama): estados (Teoría / Confirmado / Descartado, acción `estado-pieza-inv`);
  lo secreto del Máster (`secreta` al poner o atar, `ocultar-pieza-inv` y `ocultar-cordel-inv`): pieza entera
  (`oculta: 'todo'`), a medias (`oculta: 'texto'`, la party ve solo el título) y para quién (`loVen`). Se esconde en
  pantalla (`vistaPieza`, `piezaVista`, `cordelVisto`); el servidor solo deja al Máster cambiar `oculta`, `loVen` y
  `revelada` (en el `22`, que **sigue sin aplicar**). Al revelar: `revelada` con la fecha, el lacre se estampa ante
  todos (un clic lo salta) y se apunta en el registro si es para toda la party. Aviso «X lo está moviendo» por el canal
  efímero (`inv-coge` / `inv-suelta`, solo al coger y soltar).
- **Fase 3 · hecha** (2026-12-05, misma rama): retratos vivos (el estado `muerto` / `desaparecido` de «Personajes
  conocidos» cambia el retrato); enlaces nuevos `documento` (página del Diario, con `puedeVerDocumento`) y `lugar`
  (marca del Atlas, sin las secretas para la party), que abren el Diario o el Atlas (prop `abrir`); `dia` en cada pieza
  (el del reloj al clavarla, o al revelar lo que nadie veía; se corrige en el editor) y línea del tiempo «Lo que se
  sabía»; zonas de tinta (`clase: 'zona'`, acciones `poner/editar/mover/quitar-zona-inv`; moverla o cambiarle el tamaño,
  cualquiera, también en el `22`). Arrastrar desde las pantallas del Diario y del Atlas no se hizo: no se ven a la vez
  que el tablero; se traen con «Traer».
- **Para publicar:** sí de la dueña (INC-9), y que el PC 1 aplique el `22` con su permiso.

## 6. Lo que se miró de otras webs (2026-12-03)
Roll20 no tiene tablero propio. En Foundry hay módulos de la comunidad: Investigation Board (notas e hilo, ocultar),
Clues Kit (revelar por partes y por jugador), ClueBook (calendario), Kexborn Connections (estados en retratos, zonas por
facción), Lore Reference Board (facciones). De ahí salen los añadidos de §2. **No se copia:** estética moderna o de
ciencia ficción, vídeo y audio en las pistas (gastan la cuota gratuita) ni paneles de macros.
