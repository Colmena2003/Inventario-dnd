# Fase 3 de A1.5: pasar las campañas reales a tablas

> **Archivado el 2026-12-22.** Historia, no instrucciones: lo vigente está en `AGENTS.md` y `docs/HOJA-DE-RUTA.md`.

Preparado el 2026-11-29. **Nada de esto se ha hecho todavía.** Cada paso marcado con 🔒 necesita el «sí» de la dueña,
dado para ese paso en concreto. Nunca durante una partida.

## Por qué

Mientras una campaña está en una sola fila, el servidor no puede esconder nada: lo secreto (criaturas ocultas, bolsas
privadas, documentos del DM, objetos ocultos o sin identificar) viaja a todos los navegadores. En tablas, el servidor
solo manda a cada uno lo suyo. Las campañas nuevas ya se crean en tablas; las de antes siguen en su fila.

## 0. Antes de nada: qué SQL hay aplicado en el servidor

Mirado por el PC 1 el 2026-11-30 con `list_migrations` y consultas de solo lectura (`docs/hoja-de-ruta/INCIDENCIAS.md`,
INC-2 e INC-3; rama `cofre/incidencias`):

| Archivo | En el servidor |
|---|---|
| `esquema.sql`, `03`–`09` | aplicados (`cofre_parties`, `borrar_imagenes`, `funciones_por_codigo`, `cerrar_parties`, `miembros`, `propiedad`, `tablas` + su arreglo, `instancias`) |
| `12`, `13`, `14` | aplicados el 2026-11-24 (`enemigos`, `pnj`, `pnj_a_mano`), **antes** que el 10 y el 11 |
| `02-contenedores.sql` | **falta** (no hay `parties_respaldo`: el paso 5 lo necesita para guardar la copia) |
| `10-turnos.sql`, `11-documentos.sql`, `15-objetos-acceso.sql` | **faltan** |

Comprobado en la base de este PC: aplicar `02`, `10`, `11` y `15` después de `12`–`14` deja lo mismo que el orden de
número (33 funciones, 172 columnas, políticas y disparadores iguales). Todos se pueden aplicar dos veces.

Campañas en el servidor (8): en una fila `<campaña-principal>` (la de la dueña), `<campaña-B>` (la party importada del primer Cofre),
`<campaña-C>` y `<campaña-D>`; ya en tablas `<campaña-E>`, `<campaña-F>`, `<campaña-G>` (vacía) e `<campaña-H>`. Solo se pasan las que la dueña
confirme.

**Ojo:** desde que `.env` va en git, `npx tsx scripts/probar-tablas.ts` sin `--local` va contra el servidor real.

## 1. 🔒 Aplicar el SQL que falte

En este orden, cada uno entero (con el MCP de Supabase, `apply_migration`, o en el *SQL Editor*): `02`, `10`, `11`, `15`. Todos se pueden
aplicar dos veces sin romper nada. Después, lanzar contra el servidor (con `.env`) `npx tsx scripts/probar-tablas.ts`:
crea una campaña `PRUEBAxxxx` con usuarios de usar y tirar, la comprueba y la borra.

## 2. Copias de seguridad y foto de cada campaña

En cada campaña real que la dueña confirme (`<campaña-principal>`; la guía de traspaso nombra también `<campaña-B>`, `<campaña-C>` y `<campaña-D>`, que hay que confirmar de quién son): Ajustes › Datos de la
campaña › «Descargar una copia» (o, con el MCP, `select estado from parties where id = '…'` guardado en un archivo).
Mientras siguen en una fila, la copia lo lleva todo. Guardar los archivos FUERA del repositorio (llevan datos de los
jugadores): una carpeta fuera del repositorio. Después:
`npx tsx scripts/foto-campana.ts --foto <carpeta> copia-*.json` saca un `.md` legible de cada una (cada personaje con
nivel, PV, conjuros, inventario…). Tras pasar a tablas, `--comparar antes.json despues.json` (el «después» puede ser el
JSON de `select public.estado_de_tablas('<código>')`) dice si falta o cambia algo. Al acabar se borran copias y fotos.

## 3. Ensayo en este PC, sin servidor

```bash
npx tsx scripts/ensayo-tablas.ts copia-<campaña-principal>.json copia-<campaña-B>.json …
```

Pasa cada copia a tablas en la base de este PC con el mismo SQL del servidor, la vuelve a montar y la compara con la
original; luego la lee como DM y como el jugador de cada personaje. Debe decir «Nada perdido ni cambiado» en cada una.
El 2026-11-21 un ensayo así con <campaña-principal> solo cambió el orden de 4 entradas del registro con la misma hora. Probado con
`--princesas` (la campaña de prueba): limpio.

## 4. 🔒 Publicar la web nueva y esperar

Las campañas en tablas necesitan el cliente nuevo (sincronización por tablas). Publicar `main` en Vercel y esperar a
que todos los jugadores hayan recargado (al menos un día, fuera de partida).

## 5. 🔒 Pasar a tablas, una campaña cada vez

En el *SQL Editor*: `select public.pasar_a_tablas('<campaña-principal>');` (devuelve `true`). Guarda antes una copia en `respaldos`.
Abrir la campaña como DM y como un jugador y comprobar que todo está. Si algo va mal: `select public.volver_a_fila('<campaña-principal>');`
la devuelve a su fila. Luego las demás.

## 6. 🔒 Cerrar el camino viejo (cada cosa con su permiso, más adelante)

1. Mirar en Supabase › *Logs* › *API* las llamadas a `leer_party` y `guardar_party` de la última semana: si ya no hay
   ninguna a campañas en tablas, ningún navegador usa el cliente viejo.
2. Cerrar `leer_party` y `guardar_party` para las campañas en tablas (SQL nuevo, a partir de `16-…`).
3. Quitar la columna `estado` de `parties` de las campañas ya pasadas (otro SQL, con su permiso aparte).
