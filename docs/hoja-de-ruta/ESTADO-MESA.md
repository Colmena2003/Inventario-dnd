# Estado del bloque MESA (PC 1)

Lo escribe **solo el PC 1** (`PC1-MESA.md`). El PC 2 lo lee para saber qué hay y qué se le pide. Lo más nuevo, arriba.
Cada entrada: fecha, tarea, qué se hizo y dónde, qué falta, rama o PR, y si hay SQL esperando permiso.

## Pide al Cofre
(Lo que la Mesa necesita que cambie el PC 2. Nada por ahora.)

## Diario

**2026-11-30 · M-1a hecho: el lienzo** (rama `mesa/b1-lienzo`, sin PR todavía: falta `gh` en este ordenador). Sin SQL.
- **PixiJS 8.23** en `package.json`. Se carga aparte (`import()` diferido desde `ui/mesa/TableroLienzo.tsx`): trozo
  `Lienzo-*.js` de 255 kB; el paquete principal sigue en 710 kB. La prueba de `prueba/pixi-lienzo` no se ha traído:
  se ha rehecho limpia.
- **`src/tablero/`**: `camara.ts` (zoom en el cursor, arrastre, centrar, encuadrar; pura), `mosaicos.ts` (trozos de
  2048 px), `capas.ts` (capas fijas: mapa, cuadrícula, dibujo, fichas, notas, niebla, Máster al 50 % solo para él,
  puntero), `vista.ts` (lo que el lienzo necesita de una escena; `vistaDeMapa` para un mapa de Recursos) y `Lienzo.ts`
  (la clase PixiJS: mapa en mosaicos, cuadrícula de un píxel a cualquier zoom, rueda, arrastre, un dedo y pinza).
  Pruebas en `tablero.test.ts`.
- **En la Mesa**: el lienzo llena el hueco de `EsqueletoMesa.tsx`; la cuadrícula del menú de ajustes la pinta él (se
  quitó la de CSS) y hay «Ver el mapa entero». Sin WebGL sale un aviso. La resolución es `escala × devicePixelRatio`
  porque el lienzo de la app está escalado con CSS.
- Probado sin nube (`dev-sin-nube`): tablero vacío, mapa de 5000 × 3000 en 6 mosaicos, zoom, arrastre, cuadrícula,
  capa del Máster oculta al jugador, en 1024 × 768 (compacto) y 1600 × 900. En desarrollo, `window.__tablero` es el
  lienzo (para probar un mapa con `__tablero.ponerEscena(...)`).
- Falta de B1: escenas (M-1b, con SQL), cuadrícula configurable e importar mapa (M-1c), selección (M-1d), puntero y
  ping (M-1e), reglas de mesa (M-1f), medir en tableta de verdad (M-1g). «Centrar en mi ficha» espera a las fichas (M-2).

**2026-11-30 · M-0 hecho** (rama `preparacion/dos-ordenadores`, fusionada en `main`). Preparado el repositorio para
trabajar desde dos ordenadores a la vez:
- **Novedades**: cada entrada nueva en su propio archivo de `src/ui/novedades/` (`AAAA-MM-DD-HHMM.ts`, ver `LEEME.md`);
  las de antes, congeladas en `src/ui/novedades.ts`. `novedades.test.ts` comprueba nombres, orden y que no se repiten.
- **Estado por bloque**: este archivo y `ESTADO-COFRE.md`. El párrafo Estado de `docs/vtt/ANALISIS.md` §3 queda
  congelado a esta fecha.
- **SQL**: `src/domain/sqlCadena.test.ts`. Desde el `16`, números sin repetir y, quien redefine una función entera,
  lo dice (`-- redefine <función> desde <archivo>.sql`) y parte de la última versión.
- **Acciones del tablero**: `src/domain/accionesMesa.ts` (vacío, ya enchufado en `acciones.ts` y `deshacer.ts`), para
  que la Mesa no toque `acciones.ts`.
- Borrados los prompts viejos de `docs/vtt/` (PROMPT-A2, PROMPT-CUENTA-1, PROMPT-CUENTA-2, PROMPT-LISTADO-A): ya
  estaban cumplidos.

Siguiente: M-1 (B1, escenas y lienzo).
