# Estado del bloque COFRE (PC 2)

Lo escribe **solo el PC 2** (`PC2-COFRE.md`). El PC 1 lo lee para saber qué hay y qué se le pide. Lo más nuevo, arriba.
Cada entrada: fecha, tarea, qué se hizo y dónde, qué falta, rama o PR, y si hay SQL esperando permiso.

## Servidor (Supabase)
(Lo pone al día la tarea C-1. El PC 1 lo mira antes de probar el tablero con la campaña real.)
- SQL aplicado: según `ANALISIS.md`, del `04` al `09`. Sin comprobar: `10`, `11`, `12`–`14`, `15`.
- Campañas en tablas: ninguna de las reales (JZSWK8, 253UKZ, WUDZH9, 52GC2C siguen en su fila).

## Pide a la Mesa
(Lo que el Cofre necesita que cambie el PC 1. Nada por ahora.)

## Diario

**2026-11-30 · Espacio de criaturas con «occupies»** (rama `cofre/espacio-ocupa`, subida a GitHub, sin fusionar en main). `espacioCriatura`
(`domain/actor.ts`) toma la medida pegada a «occupies/ocupa» y no la primera «A by B» del texto («5 by 30 ft. line…
occupies a 20-by-20-foot space» → 20 × 20), con su prueba en `actor.test.ts`. Novedad `2026-11-30-1800`.
**Falta: tablero**: redondear al múltiplo de 5 los espacios que no lo son. Sin SQL.

**2026-11-30 · Hoja de ruta creada.** El ordenador aún no está preparado: empieza por `PC2-COFRE.md` §0.
