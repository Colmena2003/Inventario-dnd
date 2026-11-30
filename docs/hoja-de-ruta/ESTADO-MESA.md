# Estado del bloque MESA (PC 1)

Lo escribe **solo el PC 1** (`PC1-MESA.md`). El PC 2 lo lee para saber qué hay y qué se le pide. Lo más nuevo, arriba.
Cada entrada: fecha, tarea, qué se hizo y dónde, qué falta, rama o PR, y si hay SQL esperando permiso.

## Pide al Cofre
(Lo que la Mesa necesita que cambie el PC 2. Nada por ahora.)

## Diario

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
