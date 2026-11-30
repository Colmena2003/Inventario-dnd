# Novedades: un archivo por entrada

Cada cambio que vean los jugadores añade **un archivo nuevo** aquí (nunca se toca `../novedades.ts`, que guarda las
de antes del 2026-11-30). Así los dos ordenadores (Mesa y Cofre) añaden novedades a la vez sin chocar al fusionar.

- **Nombre del archivo = id** = fecha y hora en que la escribes: `AAAA-MM-DD-HHMM.ts` (por ejemplo `2026-12-03-1745.ts`).
  La hora hace que la más nueva quede arriba y que salga el punto de novedades en Ajustes, venga del ordenador que venga.
- Contenido:

```ts
import type { Novedad } from '../novedades';

export default {
  id: '2026-12-03-1745',
  titulo: 'Lo que cambia, contado para quien juega',
  cambios: [
    { tipo: 'nuevo', texto: 'Qué puedes hacer ahora y dónde.' },
  ],
} satisfies Novedad;
```

- `tipo`: `nuevo`, `cambio`, `arreglo` o `quitado`. Texto en español, para jugadores, no para programadores.
- Si en la misma tarea añades más cosas, amplía `cambios` de tu propio archivo; no crees otro.
- `novedades.test.ts` comprueba que el nombre y el id coinciden, que no se repiten y que el formato es este.
