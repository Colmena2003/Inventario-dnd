# Módulo del Cofre: Tablero de investigación (corcho de detective)

> Encargo de la dueña (2026-12-01). Es el **C2 del Listado C** (`docs/vtt/ANALISIS.md` §4 bis), que estaba en la hoja
> del PC 1 (`PC1-MESA.md`, M-10). **Decidido el 2026-12-02: va en el Cofre y lo hace el PC 2.** Para retomarlo: «Lee
> `docs/hoja-de-ruta/TABLERO-INVESTIGACION.md` y sigue por la primera fase sin terminar (§5)». Lo hecho de cada fase se
> apunta también en `ESTADO-COFRE.md`.

Un corcho oscuro, al estilo «muro de conspiraciones» pero con la estética de la casa, donde la party y el DM clavan
pistas, retratos, teorías y fichas de la campaña y las unen con hilos. Se usa a la vez desde varios navegadores.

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
  punteros. El aviso de «X está moviendo esta tarjeta» va por el canal efímero (`store/mesa.ts`) **solo al empezar y al
  soltar**, nunca en cada movimiento del ratón; la posición se guarda al soltar.
- **Nombres:** en el Compendio la chincheta ya significa «Fijar en Fijados». Aquí, para no liar, impedir que una
  tarjeta se mueva se llama **«Bloquear»** (como `bloqueada` en las fichas de la Mesa).
- **Estética de la casa:** cuero, pergamino y oro grabado; esquinas cortadas; números en Alegreya, títulos en Cinzel;
  nada de neón. Iconos de game-icons (`ui/iconos.ts`, `ui/iconosJuego.ts`, `ui/atlas/iconosAtlas.ts`).
- **Permisos de siempre:** el DM puede todo; un jugador mueve todo lo que no esté bloqueado, pero edita y borra **lo
  suyo**; sobre lo de otro, comenta o propone. El espectador solo mira.
- **Siempre:** novedad (archivo nuevo en `src/ui/novedades/`), apunte en el registro de partida cuando se revela o se
  confirma algo, deshacer, pruebas de `domain/` y prueba a mano solo en una campaña local con nombre de princesa.
- **Servidor:** tabla nueva `e_investigacion` con el siguiente SQL libre (el `20` y el `21` ya los usan el registro de
  PNJ y las tiendas, así que será el `22` o el que toque). **Sin aplicar sin permiso.**

## 1. Reutilizar, no duplicar

- **Lienzo:** `TableroLienzo` de la Mesa sin cuadrícula, como el Atlas (zoom, arrastrar el fondo, «Centrar»). Si hay
  que cambiar `src/tablero/`, PR pequeño aparte y «Pide a la Mesa».
- **Imágenes:** `src/domain/imagenes.ts` (40 MB por archivo, 200 MB por campaña). Cada imagen clavada cuenta en esa
  cuota; avisar al subir.
- **Autor:** como `Documento.autor` del Diario: cada elemento lleva el personaje que lo creó.
- **Fichas enlazadas:** personaje de la party; criatura del **bestiario de la party** (nunca el del Máster);
  objeto de la Biblioteca respetando `visibilidad.ts` (oculto no sale; sin identificar sale con su `aspecto`); y
  persona de «Personajes conocidos» (C-5) cuando esté publicado.
- **Estados** como los del Atlas (rumor → confirmado → despejado): aquí Teoría → Confirmado → Descartado.
- **Bloquear:** misma idea que `bloqueada` en `domain/fichas.ts`.

## 2. Fases (un PR cada una, en este orden)

### Fase 1: Tableros y elementos
- Varios tableros por campaña («Trama principal», «Facciones»…), con selector arriba; crear, renombrar, borrar.
- Corcho oscuro con zoom, arrastre del fondo y «Centrar».
- Clavar: **imagen** (marco de foto o pergamino y título corto), **nota rápida**, **tarjeta de pista** (texto largo) y
  **chincheta suelta**. Moverlos arrastrando.
- **Traer de la campaña**: personaje, criatura del bestiario de la party u objeto de la Biblioteca, como tarjeta con
  enlace que abre su ficha real.
- Doble clic: verlo en grande con todo su texto.
- Todo elemento enseña su chincheta.

### Fase 2: Chinchetas personalizables
- Color de una paleta con significado (rojo peligro, oro aliados, verde lugares, morado magia, azul facciones…).
- Icono grabado en la cabeza (interrogación, calavera, ojo, corona, daga, escudo, corazón, pergamino, llave…).

### Fase 3: Hilos
- Arrastrar desde una chincheta hasta otra, o clic en origen y clic en destino.
- Hilo con caída curva que sigue a las tarjetas al moverlas.
- Color, continuo (confirmado) o discontinuo (sospecha), y etiqueta corta en el centro.

### Fase 4: Colaboración y control del DM
- Tiempo real entre la party; quién creó cada elemento; aviso de quién está moviendo una tarjeta (ver §0,
  rendimiento).
- Estados Teoría / Confirmado / Descartado (tachado y apagado).
- Elementos e hilos ocultos del DM (semitransparentes para él) y «Revelar» de un clic, apuntado en el registro.
- Menú de clic derecho en tarjetas, chinchetas e hilos: editar, color e icono, bloquear, cortar hilo, borrar.

## 3. Sincronía
Todo se guarda en la campaña y se sincroniza en tiempo real con Supabase; en campañas locales, igual en el navegador.

## 4. Terminado (por fase)
Pruebas en verde, build, prueba de dos navegadores si toca la sincronía, probado a mano (DM y jugador) en una campaña
local, novedad, entrada en `ESTADO-COFRE.md` y PR abierto. Sin fusionar a `main` sin el sí de la dueña.

## 5. Estado
- Plan escrito (2026-12-02). Fases 1 a 4: por hacer. Antes de programar la fase 1, enseñar a la dueña cómo se verá.
