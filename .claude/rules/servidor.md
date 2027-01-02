---
paths:
  - "supabase/**"
  - "src/domain/acceso.ts"
  - "src/domain/tablas.ts"
  - "src/store/sincro*.ts"
  - "src/store/sesion.ts"
  - "scripts/probar-tablas.ts"
  - "scripts/supabase-local/**"
---
# Servidor (Supabase)

- **No se aplica nada sin el sí de la dueña para ese archivo**, y nunca durante una partida. Solo se aplica lo que ya está en
  `main`, en orden de número. Antes, mira lo aplicado con `list_migrations`: esa es la verdad, no los documentos.
- Mejor sin SQL: muchos campos nuevos caben en el JSON de su fila. Si hace falta, el PR lo dice en la primera línea y la app
  funciona igual hasta que se aplique.
- **Archivo nuevo:** `supabase/NN-nombre.sql` con el siguiente número libre en `main`, repetible (`create or replace`, `if not
  exists`). No se edita uno ya aplicado.
- **Funciones que se redefinen enteras** (`aplicar_accion`, `nivel_fila`, `estado_de_tablas`, `pasar_a_tablas`,
  `tablas_nombres`, `tablas_campos`, `tablas_tocan_otros`…): se copian del **último** archivo que las define y llevan encima
  `-- redefine <función> desde <archivo>.sql`. Lo comprueba `sqlCadena.test.ts`. Para saber cuál es:
  `grep -lE "function public\.aplicar_accion\b" supabase/[0-9]*.sql | sort | tail -1`.
- La regla de quién ve qué está en `nivelFila` (`acceso.ts`) **y** en `nivel_fila`: se cambian a la vez
  (`acceso.sql.test.ts` compara todas las combinaciones). Igual con `CAMPOS_LIMITADOS` y `CAMPOS_DM`.
- Si un jugador puede tocar con una acción filas de **otro** (daño, efectos), la acción entra en `tablas_tocan_otros`; si no, el servidor la rechaza **entera** y en local no se nota.
  Si solo alcanza a otro a veces (un ataque que gasta una marca), va en `SE_PARTEN` de `ajenas.ts`: lo ajeno sale detrás con acciones que sí están en la lista. Su propia ficha, siempre con `mover-fichas`.
- Comprueba con `npm run probar:tablas` (servidor local con los permisos de verdad). Si añades algo secreto, siémbralo con su marca en
  `e2e/princesas.ts` y `e2e/marcas.ts`: `dos-clientes.e2e.ts` mira que no llegue.
- Todas las campañas reales están en tablas desde el 2026-12-21. El camino de una sola fila queda para las campañas sin sesión
  y para el instante de crear una.
