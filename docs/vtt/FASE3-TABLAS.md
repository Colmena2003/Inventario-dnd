# Fase 3 de A1.5: pasar las campañas reales a tablas

Preparado el 2026-11-29. **Nada de esto se ha hecho todavía.** Cada paso marcado con 🔒 necesita el «sí» de la dueña,
dado para ese paso en concreto. Nunca durante una partida.

## Por qué

Mientras una campaña está en una sola fila, el servidor no puede esconder nada: lo secreto (criaturas ocultas, bolsas
privadas, documentos del DM, objetos ocultos o sin identificar) viaja a todos los navegadores. En tablas, el servidor
solo manda a cada uno lo suyo. Las campañas nuevas ya se crean en tablas; las de antes siguen en su fila.

## 0. Antes de nada: qué SQL hay aplicado en el servidor

Desde esta sesión no se puede mirar el servidor. Lo mira la dueña en Supabase › *Database* › *Migrations*:

| Archivo | Migración esperada | Estado según ANALISIS.md |
|---|---|---|
| `04`, `05` | `cerrar_parties` | aplicado (2026-11-21) |
| `06` | `miembros` | aplicado |
| `07` | `propiedad` | aplicado |
| `08` | `tablas`, `tablas_personaje_propio_biblioteca` | aplicado |
| `09` | `instancias` | aplicado |
| `10-turnos.sql` | — | **sin aplicar** |
| `11-documentos.sql` | — | **sin aplicar** (requiere el 10) |
| `12`, `13`, `14` (enemigos y PNJ del Máster) | — | sin dato: de otra rama (2026-11-24) |
| `15-objetos-acceso.sql` | — | **nuevo** (requiere el 11) |

Los 15 archivos cargan en orden y pasan las 67 comprobaciones de `npm run probar:tablas` en la base de este PC.

## 1. 🔒 Aplicar el SQL que falte

En este orden, cada uno en el *SQL Editor*, entero: `10`, `11`, los de `12`–`14` que falten, `15`. Todos se pueden
aplicar dos veces sin romper nada. Después, lanzar contra el servidor (con `.env`) `npx tsx scripts/probar-tablas.ts`:
crea una campaña `PRUEBAxxxx` con usuarios de usar y tirar, la comprueba y la borra.

## 2. Copias de seguridad (lo hace la dueña)

En cada campaña real que la dueña confirme (`JZSWK8`; la guía de traspaso nombra también `253UKZ`, `WUDZH9` y `52GC2C`, que hay que confirmar de quién son): Ajustes › Datos de la
campaña › «Descargar una copia». Mientras siguen en una fila, la copia del DM lo lleva todo. Guardar los archivos fuera
del repositorio (llevan datos de los jugadores).

## 3. Ensayo en este PC, sin servidor

```bash
npx tsx scripts/ensayo-tablas.ts copia-JZSWK8.json copia-253UKZ.json …
```

Pasa cada copia a tablas en la base de este PC con el mismo SQL del servidor, la vuelve a montar y la compara con la
original; luego la lee como DM y como el jugador de cada personaje. Debe decir «Nada perdido ni cambiado» en cada una.
El 2026-11-21 un ensayo así con JZSWK8 solo cambió el orden de 4 entradas del registro con la misma hora. Probado con
`--princesas` (la campaña de prueba): limpio.

## 4. 🔒 Publicar la web nueva y esperar

Las campañas en tablas necesitan el cliente nuevo (sincronización por tablas). Publicar `main` en Vercel y esperar a
que todos los jugadores hayan recargado (al menos un día, fuera de partida).

## 5. 🔒 Pasar a tablas, una campaña cada vez

En el *SQL Editor*: `select public.pasar_a_tablas('JZSWK8');` (devuelve `true`). Guarda antes una copia en `respaldos`.
Abrir la campaña como DM y como un jugador y comprobar que todo está. Si algo va mal: `select public.volver_a_fila('JZSWK8');`
la devuelve a su fila. Luego las demás.

## 6. 🔒 Cerrar el camino viejo (cada cosa con su permiso, más adelante)

1. Mirar en Supabase › *Logs* › *API* las llamadas a `leer_party` y `guardar_party` de la última semana: si ya no hay
   ninguna a campañas en tablas, ningún navegador usa el cliente viejo.
2. Cerrar `leer_party` y `guardar_party` para las campañas en tablas (SQL nuevo, a partir de `16-…`).
3. Quitar la columna `estado` de `parties` de las campañas ya pasadas (otro SQL, con su permiso aparte).
