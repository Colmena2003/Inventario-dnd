---
paths:
  - "src/ui/**"
  - "src/styles/**"
  - "src/dados/**"
  - "diseno/**"
---
# Interfaz

| Para pintar | Usa siempre |
|---|---|
| Acción, adicional, reacción | `IconoAccion` / `CosteConIcono` (`ui/IconoAccion.tsx`); esos iconos no se cambian ni se sustituyen por texto |
| Rasgos, dotes, recursos, armas base | `ui/iconosBg3.ts` |
| Elegir un icono del juego | `galeriaBg3` (`ui/iconosBg3.ts`); se guarda `claveIconoBg3(archivo)` en `icono`, nunca su dirección, que cambia al publicar |
| Una subclase | `iconoSubclase` (`ui/iconosSubclase.ts`): la insignia de BG3 o la propia; en `IconoRasgo`, con `esSubclase` |
| Tipos de daño y defensas | `ui/danoBg3.tsx`, con su icono y su color |
| Condiciones | `IconoCondicion`: iconos propios, no los de BG3 |
| Conjuros | su `iconoUrl` (hojas de la dueña, skill `integrar-iconos`) |
| Monedas | `Moneda` y `Dinero` / `Precio` / `ValorPo`; nunca «PO» escrito ni emojis |
| Espacios de conjuro | `CasillaEspacios` (`ui/EspaciosConjuro.tsx`) |
| Una imagen que puede faltar o no llegar (retrato, token, icono de conjuro) | `Imagen` (`ui/Imagen.tsx`) con su `siFalla`; nunca `url ? <img> : inicial` |
| La imagen de una criatura o un PNJ | `ImagenRetrato` (carta) o `RetratoFicha` (ficha), en `ui/Imagen.tsx`: sin imagen, su token |
| Una ventana que necesita el compendio | `useCompendio` y `EsperaCompendio` (`ui/useCompendio.tsx`): avisa si no llega y deja reintentar |
| Token de alguien | `ui/Token.tsx`, el único |
| Una pantalla que aún no tiene nada | `PantallaVacia` (`ui/piezas.tsx`), con el botón para empezar; si lo que falta es un personaje, `SinPersonajes` (`ui/SinPersonajes.tsx`) |
| Texto de un rasgo, dote o raza | `TextoRasgo` (`ui/TablasRasgo.tsx`): pinta sus tablas y los conjuros con icono; nunca `split('\n')` |
| Un buscador | compara con `norm` y `sinAcentos` (`domain/texto.ts`): «pocion» encuentra «Poción» |
| Una casilla de número | `EntradaNumero` (`ui/EntradaNumero.tsx`); nunca `<input type="number">` a secas, que corrige el número mientras se escribe |
| Elegir una imagen del ordenador | `useAbrirImagen` (`ui/archivoImagen.ts`), que avisa si no se puede abrir; `prepararImagen` a secas falla en silencio |
| Un editor de algo que otros pueden cambiar a la vez | Manda solo lo tocado: `loCambiado` o `sobreLoDeAhora` (`domain/loCambiado.ts`), con cómo estaba al abrirlo; la ficha entera borra lo del otro |
| Elegir entre opciones | `ui/CartasEleccion.tsx`; al crear o subir de nivel, `creador/Selector.tsx` con el icono de `iconosEleccion.tsx` |
| Las seis características, si llevan icono | `iconoCar` (`ui/iconosEleccion.tsx`): los oficiales, con su marco |
| Repartir puntos de característica | `creador/EscudosMejora.tsx` |
| Iconos de interfaz | `ui/iconos.ts`, `ui/iconosJuego.ts` (game-icons.net, CC BY 3.0) |

- **Letra:** `--f-titulo` (Cinzel) para títulos y rótulos; `--f-datos` (Alegreya Sans) para textos; cifras en Alegreya
  (`--f-texto`, o `--fx-cifras` en la ficha). Los dígitos salen siempre en Eczar, sea cual sea la letra: `styles/cifras.css`.
- **Color y materiales:** variables de `styles/tema.css`, `sistema.css` y `--fx-*` de `ficha.css`. Un CSS por zona, importado por su
  pantalla si esta se carga aparte. Las clases son globales: usa el prefijo de la zona y busca que no exista ya
  (`src/estilos.test.ts` falla si dos zonas definen la misma).
- **Botones.** Con texto: esquinas cortadas, `border-radius: var(--corte); corner-shape: bevel` (`--corte-s` si mide 32 px o menos), que ya traen
  `.btn` y `.chip`. Redondo, solo el de un icono suelto. Un navegador que no sepa cortarlas los pinta casi rectos: no hace falta nada más.
- **Nada se corta ni se tapa.** Una ventanita que se abre no va dentro de algo con `overflow: hidden` (una tarjeta del registro la corta).
  Las alturas, con `--alto` (el del lienzo) y nunca en `vh`: el lienzo va escalado.
- **Una ventana** lleva `aria-modal="true"` y `useEscape` (`ui/Dialogos.tsx`), que se encarga de Escape y del foco. Nada de `backdrop-filter`: con
  el lienzo escalado repite el fondo en espejo.
- Una lista de cientos de filas se pinta por tandas (`FilasCompendio`, `ui/Compendio.tsx`).
- La pantalla llama al store (`useCofre()`), que devuelve el motivo si algo no se puede: enséñalo, no lo repitas en la pantalla.
- Un sistema nuevo es una **herramienta de campaña**: `HERRAMIENTAS` (`domain/herramientas.ts`), icono en `ASPECTO`
  (`ui/Herramientas.tsx`) y `usa(estado, id)` donde se pinte. A medias, `pronto: true`.
- Menos clics: lo que tiene una sola opción se hace; la ventana se abre solo si hay algo que elegir; se recuerda la última
  elección. Nada de `alert`, `confirm` ni `prompt` del navegador: `await preguntar({ titulo, texto, confirmar, peligro })`
  (`ui/preguntar.tsx`), o un campo en la propia pantalla si hay que escribir algo. Lo vigila `src/estilos.test.ts`.
  Un editor que solo guarda con su botón se cierra (Escape, cruz, velo) con `useCerrarSinPerder`, del mismo archivo.
- Animación corta, que se pueda saltar, y respetando `prefers-reduced-motion`.
- **Una pantalla nueva entera** pide antes su hoja en `diseno/` y el visto bueno de la dueña. Mejorar una que ya existe, no.
- Míralo de verdad: `npx tsx scripts/captura.ts` (Cofre) y `npx tsx scripts/captura-barra.ts` (Mesa) dan una captura con la party de
  ejemplo; las opciones, en su cabecera.
