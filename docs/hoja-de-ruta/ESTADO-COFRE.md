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

**2026-11-30 · C-1 empezada: foto de las campañas antes de pasarlas a tablas** (rama `cofre/servidor-al-dia`).
`scripts/foto-campana.ts`: de cada copia descargada saca un `.md` legible (personajes con nivel, PV, monedas, conjuros,
rasgos e inventario con lo que hay en cada bolsa; alijo) y compara antes/después objeto a objeto (todo, no solo lo del
`.md`). La comparación es la misma del ensayo (`scripts/comparar-estados.ts`). Probado con la campaña de princesas.
Las copias y las fotos van FUERA del repositorio y se borran al acabar C-1. Esperando a la dueña: acceso al servidor
(Supabase) desde este PC, las copias descargadas y de quién son 253UKZ, WUDZH9 y 52GC2C. Sin SQL aplicado.

**2026-11-30 · Hoja de ruta creada.** El ordenador aún no está preparado: empieza por `PC2-COFRE.md` §0.
