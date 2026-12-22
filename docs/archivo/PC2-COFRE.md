# Hoja de ruta · PC 2 · Bloque COFRE (reglas, compendio, servidor y Listado C)

> **Archivado el 2026-12-22.** Historia, no instrucciones: lo vigente está en `AGENTS.md` y `docs/HOJA-DE-RUTA.md`.

> Escrita el 2026-11-30 tras un análisis completo del proyecto. Este archivo es para **el segundo ordenador** (la otra
> cuenta de GitHub). El primer ordenador sigue `PC1-MESA.md` **a la vez**: los dos bloques están repartidos para no
> pisarse. Lo que hayas hecho lo apuntas en `ESTADO-COFRE.md`, no aquí ni en `ANALISIS.md`.
>
> **Cómo se usa:** abre Claude Code en la carpeta del repositorio de este ordenador y pega:
> «Lee `docs/hoja-de-ruta/PC2-COFRE.md` y `docs/hoja-de-ruta/ESTADO-COFRE.md` y sigue por la primera tarea sin
> terminar. Enséñame la lista de pasos antes de empezar.»

---

## 0. Preparar este ordenador (una sola vez)

Hazlo en orden. Lo que dice **(la dueña)** lo hace la persona, no Claude.

1. **(la dueña, desde la cuenta Colmena2003)** GitHub › `Colmena2003/Inventario-dnd` › *Settings* › *Collaborators* ›
   invitar a la segunda cuenta con permiso de escritura. Aceptar la invitación desde la segunda cuenta.
2. Instalar (si faltan): Git, Node 24 (el PC 1 usa v24.21.0 y npm 11) y GitHub CLI:
   ```powershell
   winget install --id Git.Git -e
   winget install --id OpenJS.NodeJS -e
   winget install --id GitHub.cli -e
   ```
   Luego **(la dueña)** `gh auth login` con la segunda cuenta.
3. Clonar e instalar:
   ```powershell
   git clone https://github.com/Colmena2003/Inventario-dnd.git inventario-dnd
   cd inventario-dnd
   npm install
   ```
   Identidad de los commits de este ordenador: la de la segunda cuenta (`git config user.name` y `user.email` en el
   repositorio, sin `--global` si el ordenador tiene más proyectos).
4. **Los datos de 5etools** (no van en git: son texto que no es SRD; 120 MB de `data/`). Hacen falta para el
   importador, la auditoría y la skill `automatizar-reglas`. Hay que bajar **la misma versión que usa el PC 1**
   (commit `87471edde497ae786404282fdeabcea168752670`, del 2026-11-06) para que el compendio generado no cambie:
   ```powershell
   git clone --filter=blob:none --sparse https://github.com/5etools-mirror-3/5etools-src.git fuentes/5etools
   git -C fuentes/5etools sparse-checkout set data js
   git -C fuentes/5etools checkout 87471edde497ae786404282fdeabcea168752670
   ```
   Comprobación: `npx tsx scripts/auditoria.ts` tiene que dar los mismos números que `docs/creador/PENDIENTE-AUTOMATIZAR.md`
   (el 2026-11-30: 276 huecos, 24 de combate) y `npm test` pasar el trinquete. Si no cuadran, la versión de 5etools no
   es la buena: no sigas.
   **No actualices 5etools** (`pull`) sin hablarlo: cambiaría el compendio de los dos ordenadores.
5. `.env`: **ya viene en el repositorio** (los dos valores públicos de Supabase), no hay que copiar nada. Si antes
   habías creado uno a mano y `git pull` se queja de que «would be overwritten», bórralo y vuelve a hacer `pull`.
   Nunca metas secretos en `.env` (contraseña de la base de datos, `service_role`): irían en `.env.local`, ignorado.
6. Supabase desde Claude (solo para aplicar SQL o ver migraciones; la web no lo necesita): `.mcp.json` ya apunta al
   proyecto `bdbdfjjblbpxsnweetcu`. Es lo único que no puede ir en git: cada ordenador inicia sesión una vez.
   **(la dueña)** escribe `/mcp` en Claude Code, elige `supabase` y entra en el navegador con **la misma cuenta de
   supabase.com que usa en el PC 1** (o con otra invitada en Supabase › *Organization* › *Members*). La app no tiene
   usuario ni contraseña propios: no usa cuentas.
7. Comprobar que todo va: `npm test` (todo en verde), `npm run build` (sin errores) y `npm run dev` con
   `.claude/launch.json` › `dev-sin-nube` (dice «Sin Supabase configurado»).
8. Apunta en `ESTADO-COFRE.md` que el ordenador está listo, haz commit en una rama `cofre/preparacion` y su PR (sección 3).

---

## 1. Reglas de la casa (iguales en los dos ordenadores)

Este ordenador **no tiene la memoria de Claude del PC 1**. Estas reglas la sustituyen y valen siempre:

- **Cofre y Mesa son dos webs separadas** sobre la misma campaña: el cofre (dirección normal: inventario, fichas,
  compendio, diario…) y la Mesa (`#mesa`: tablero y herramientas del Máster). Cada pantalla nueva va en una de las
  dos, nunca en las dos. **No hay ventana de Combate**: la iniciativa y los PV de las criaturas van en el tablero.
- **Ediciones 2014 y 2024**: cada regla o contenido nuevo funciona en las dos, según la edición de la campaña o del
  personaje (`domain/ediciones.ts`, `ui/Edicion.tsx`).
- **Todo en pies** (alcance, áreas, velocidad, sentidos), nunca metros.
- **Automatizar todo**: si falta una automatización, se arregla **la categoría entera** (todas las razas, clases,
  subclases, dotes y opciones), nunca solo el ejemplo. Cada elección es un menú visual (cartas o iconos), nunca un
  párrafo, y se aplica al crear **y** al subir de nivel. Usa siempre la skill **`automatizar-reglas`**
  (`.claude/skills`): `npx tsx scripts/auditoria.ts` antes; `auditoriaCompendio.test.ts` es un trinquete (lo nuevo
  falla, lo resuelto se tacha con `--actualizar`); la lista legible es `docs/creador/PENDIENTE-AUTOMATIZAR.md`.
- **Compendio de 5etools**: solo libros oficiales (fuera UA, *Partnered*, *Other* y Universes Beyond). El texto de
  5etools se queda **en inglés**; solo las etiquetas de la interfaz van en español. **Sin objetos mágicos**: solo
  armas, armaduras y escudos base; los iconos de arma son las siluetas de su familia. **Excepción, el SRD 5.2**
  (la dueña, 2026-12-07): sus monstruos como fichas de criatura con estadísticas y sus objetos mágicos como plantillas
  de la Biblioteca; ningún otro libro. Pregunta antes de añadir otra categoría de objetos.
- **Herramientas por campaña**: una pantalla o sistema nuevo es una herramienta opcional en `domain/herramientas.ts`
  (con su icono en `ui/Herramientas.tsx`, filtrada con `usa(estado, id)`; si está a medias, `pronto: true`).
- **Novedades**: cada cambio que vean los jugadores lleva su entrada, contada para quien juega, en **un archivo nuevo**
  de `src/ui/novedades/` (`AAAA-MM-DD-HHMM.ts`; instrucciones en su `LEEME.md`). Nunca se toca `src/ui/novedades.ts`.
- **Estética de fantasía medieval de D&D**, nunca de videojuego: cuero, pergamino y oro grabado (`--fx-*` de
  `styles/ficha.css`), esquinas cortadas en lugar de cajas redondeadas, sin brillos de neón. **Números en Alegreya**,
  no en Cinzel (Cinzel solo para títulos y rótulos).
- **Acción, acción adicional y reacción** se pintan siempre con sus iconos (`IconoAccion` / `CosteConIcono` de
  `ui/IconoAccion.tsx`), nunca con texto. No se cambian esos iconos.
- **Monedas**: solo con `Moneda` (`ui/piezas.tsx`) y `Dinero/Precio/ValorPo/TextoConMonedas` (`ui/Dinero.tsx`).
- **Iconos de conjuro propios**: skill `integrar-iconos` cuando la dueña pase una hoja de iconos.
- **Descartado, no se propone**: importar el bestiario de 5etools (A2.3; **salvo el SRD 5.2**, ver arriba) y lo que quedaba de A.4 (notas del Máster en
  pantalla, enlaces del diario, semana/lunas/recordatorios, montones de botín de A4.5).
- **Pruebas sin nube**: el servidor `dev` normal entra en la **campaña real** de los jugadores (<campaña-principal>). Para probar
  con clics usa `dev-sin-nube` (variables de Supabase vacías y una campaña local) o `supabase-local` + `dev-local`.
  Nunca pruebes en la campaña compartida.
- **Cambios de datos = acciones con nombre** de `domain/acciones.ts`, puras y repetibles, con su permiso en
  `motivoAccion`, en `domain/acceso.ts` y en el SQL a la vez (`acceso.test.ts` y `acceso.sql.test.ts` comprueban que
  coinciden), y en `DESHACIBLES` (`domain/deshacer.ts`) si se pueden deshacer.
- **Mensaje para Discord**: al acabar una tarea que mejora, cambia o quita algo visible de la web, deja al final un
  texto muy corto para el canal **#updates** del Discord (jugadores y desarrolladores) y una captura que enseñe el
  cambio en `fuentes/capturas/discord/` (formato en el §10 del `README.md`).
- **Publicar en #updates sin pasar por la dueña**: cuando se termina una actualización **completa** del Cofre (la
  mejora entera, no una fase, tanda o parte suelta) y ya está fusionada en `main`, el bot «Mimic» la publica él mismo
  en #updates: guarda el texto en `fuentes/capturas/discord/<AAAA-MM-DD-tarea>.md` junto a la captura y lanza
  `npx tsx scripts/publicar-discord.ts --texto-archivo <md> --imagen <png>`. Las partes sueltas no se publican: se
  esperan a la entrega completa y salen en un solo mensaje. El webhook va en `.env.local` (`DISCORD_WEBHOOK_UPDATES`,
  no se sube a git): en este ordenador hay que ponerlo antes de la primera vez.
- **Bugs de Discord arreglados**: cuando un arreglo de un reporte de los canales #bugs-y-errores ya está en `main`,
  Mimic le pone 🤖 a cada mensaje del reporte: `npx tsx scripts/leer-bugs-discord.ts --arreglado <id> [<id>…]` (los ids
  salen al leer el canal). El 🤖, como el ✅, lo da por cerrado.
- Todo lo visible y los comentarios del código, **en español**.

---

## 2. Qué es de cada ordenador (para no pisarse)

| | **PC 1 · Mesa** (el otro) | **PC 2 · Cofre** (este) |
|---|---|---|
| Solo suyo | `src/ui/mesa/**`, `src/tablero/**` (nuevo), `ui/Token.tsx`, `ui/lienzo.ts`, `styles/mesa.css`, `barraMano.css`, `token.css`, `domain/accionesMesa.ts`, `domain/mesaPaneles.ts`, `barraMano.ts`, `vidaToken.ts`, lo nuevo del tablero en `domain/` (escenas, fichas, niebla, reglas de mesa…), `diseno/`, el asistente de campaña (`ui/Inicio.tsx`) y Ajustes › Reglas de la partida (`ui/Configuracion.tsx`), `App.tsx`, `store/mesa.ts`, `docs/vtt/DECISIONES-TABLERO.md`, `ESTADO-MESA.md` | `domain/acciones.ts`, las reglas (`hoja.ts`, `rasgosAuto.ts`, `ataques.ts`, `curado*.ts`, `mecanicasRasgos.ts`, `creador.ts`, `progresion.ts`…), `src/ui/creador/**`, pantallas del cofre (inventario, fichas, compendio, diario, bestiario, PNJ, estadísticas), `store/areas/**`, `scripts/5etools/**`, `scripts/importar-5etools.ts`, `scripts/auditoria.ts`, `src/data/compendio/**`, `docs/creador/**`, `docs/vtt/FASE3-TABLAS.md`, `ESTADO-COFRE.md` |
| Compartido, con cuidado | `domain/tipos.ts`, `domain/tablas.ts`, `domain/acceso.ts`, `domain/herramientas.ts`, `supabase/*.sql`, `scripts/probar-tablas.ts`, `package.json` y `package-lock.json`, `docs/vtt/ANALISIS.md` | (lo mismo) |

**Reglas para lo compartido:**
- En `tipos.ts`, `tablas.ts`, `acceso.ts` y `herramientas.ts`: añade **al final** del tipo o de la lista, sin reordenar
  ni reformatear lo que hay. Los tipos grandes nuevos, en un archivo propio.
- **Si tienes que tocar un archivo del otro bloque** (por ejemplo, una regla que necesita un cambio en la Mesa): no lo
  hagas en tu rama grande. Hazlo en una rama pequeña aparte, con su PR, y apúntalo en tu ESTADO para que el otro lo
  traiga. Si es grande, apúntalo como «pide a la Mesa» y que lo haga el PC 1.
- `package.json`: no añadas dependencias sin decirlo. Si `package-lock.json` choca al traer main, quédate con el de main
  y ejecuta `npm install`.
- `ANALISIS.md`: **no escribas en el párrafo Estado** (está congelado; el estado va en `ESTADO-COFRE.md`). Solo puedes
  marcar ✅ en las filas de las tablas que sean tuyas.
- Pruebas de punta a punta nuevas, en su propio archivo (`e2e/cofre-*.e2e.ts`), no dentro de `dos-clientes.e2e.ts`.

---

## 3. Git: ramas y Pull Requests

- **Nunca se trabaja ni se empuja directamente en `main`.** `main` se publica sola en la web que usan los jugadores:
  lo que entra en `main` lo ve la mesa. Lo que esté a medias, detrás de una herramienta apagada o con `pronto: true`.
- Ramas de este ordenador: `cofre/<tarea>` (por ejemplo `cofre/maestrias-2024`). Las del otro: `mesa/<tarea>`.
- Para empezar una tarea:
  ```powershell
  git switch main
  git pull
  git switch -c cofre/<tarea>
  ```
- Un commit por paso, en español, como los del historial («Maestrías de armas de 2024 en la tarjeta de ataque»).
- **Al menos una vez al día y siempre antes de abrir o fusionar el PR, trae lo nuevo de main**: `git pull origin main`
  (merge, no rebase: la rama ya está subida). Resuelve los choques, y luego `npm test` y `npm run build`.
- PR: `git push -u origin cofre/<tarea>` y `gh pr create --base main` con un resumen (qué cambia, cómo se ha probado,
  SQL si lo hay). Fusionar con *merge commit* (`gh pr merge --merge`) **solo con el «sí» de la dueña**.
- PR pequeños y frecuentes: una tarea (o una parte que funcione sola) por PR. Cuanto más tiempo vive una rama, más choca.
- Nunca `push --force` a `main`, nunca subir secretos (`.env.local`), `fuentes/` ni copias de campañas.

---

## 4. Supabase (los dos ordenadores pueden, con cuidado)

- **Nada se aplica sin el «sí» de la dueña**, dado para ese paso en concreto. Nunca durante una partida.
- **Solo se aplica SQL que ya esté en `main`**, y en orden de número. Nunca desde una rama.
- Antes de aplicar nada: `list_migrations` (solo lectura) para ver qué hay. **La fuente de verdad de lo aplicado es
  Supabase › Migrations**, no un archivo. Nombra la migración como el archivo (`16-maestrias`).
- **Números**: el siguiente libre en `main` al escribirlo. Si al traer main otro archivo tiene tu número, cambia el tuyo
  por el siguiente libre.
- **Funciones que se redefinen enteras** (`aplicar_accion`, `nivel_fila`, `fila_para`, `estado_de_tablas`,
  `pasar_a_tablas`, `tablas_tocan_otros`, `tablas_campos`…): cópialas del **último** archivo que las define y pon
  arriba `-- redefine <función> desde <archivo>.sql`. `src/domain/sqlCadena.test.ts` falla si no partes de la última
  (por ejemplo, si el PC 1 fusionó antes otro archivo que la cambia): entonces rehaz la función encima de esa.
- Antes de pedir permiso: el SQL carga en PGlite (`npm test` lo hace) y pasa `npm run probar:tablas`.
- **La campaña <campaña-principal> es la real.** No se toca sin permiso explícito.

---

## 5. Las tareas, en este orden

Una a una: no empieces la siguiente sin dejar la anterior terminada, probada, fusionada (o en PR esperando el «sí») y
apuntada en `ESTADO-COFRE.md`. Al terminar cada una, dame un resumen corto (lo hecho, lo que falta, SQL que pida
permiso, la rama o el PR) y **espera a que diga «sigue»**.

### Lo que ya está hecho (no lo repitas)
El prompt anterior de «reglas y dominio» está **terminado**: A2.10 bis (espacio propio de las criaturas), A2.12 (de 222
huecos de combate a 24, con las 23 opciones «al usar» de la rama `funcion/a-huecos-combate-3`), A5.7 (interruptores de
los automatismos) y A5.2 hasta donde la dueña decidió (709 kB; cargar el motor de reglas por partes quedó aplazado).
Todo el Listado A está hecho o descartado; los detalles, en el párrafo Estado de `docs/vtt/ANALISIS.md` §3 (lo último,
al final del párrafo). Lo que sigue es nuevo.

### C-1. Poner el servidor al día y pasar las campañas a tablas (A1.5 fase 3) 🔒
**Va primero porque el tablero del PC 1 lo necesita**: mientras una campaña está en una sola fila, el servidor no puede
esconder nada (criaturas ocultas, niebla, notas del Máster) y no hay canal en directo. Rama `cofre/servidor-al-dia`.
1. Con `list_migrations`, ver qué hay aplicado y comparar con `supabase/` (según los documentos faltan `10`, `11`,
   quizá `12`–`14`, y `15`). Pedir permiso y aplicar lo que falte, en orden (`docs/vtt/FASE3-TABLAS.md` §0–1). Después,
   `npx tsx scripts/probar-tablas.ts` contra el servidor y borrar los usuarios de prueba que imprima.
2. Seguir `FASE3-TABLAS.md` paso a paso, cada 🔒 con su permiso: copias descargadas (las hace la dueña), ensayo con
   `scripts/ensayo-tablas.ts`, confirmar de quién son <campaña-B>, <campaña-C> y <campaña-D>, y `pasar_a_tablas` de cada campaña real.
   Más adelante, y con su propio permiso: cerrar `leer_party`/`guardar_party` mirando antes los registros de la API.
3. **Cuota de imágenes con bloqueo** (decidido en A.6: 200 MB por campaña, que bloquea al pasar; hoy solo avisa):
   `domain/imagenes.ts` (`CUOTA_CAMPANA_MB`, `motivoArchivo`) y la comprobación en el servidor si hace falta.
4. Apunta en `ESTADO-COFRE.md` qué está aplicado y qué campañas están en tablas: **el PC 1 lo mira antes de probar el
   tablero con la campaña real**.

### C-2. La rama `mejora/comparativa-ataques`
Rama de otra persona (rauul-07, 18-nov, sin fusionar): compara el bono de ataque y el daño con la tirada real en el
panel de estadísticas (`ataques.ts`, `Estadisticas.tsx`). Mira si sigue valiendo sobre el `main` de hoy; si sí, tráela
en una rama `cofre/comparativa-ataques` con pruebas y su novedad; si no, explica por qué y pregunta antes de borrarla.

### C-3. Los 24 huecos de combate que quedan (skill `automatizar-reglas`)
Rama `cofre/huecos-combate-4`, un commit por categoría, en las dos ediciones, con la auditoría y el trinquete bajando.
Las opciones que se eligen cada vez que se usan **ya están** (`domain/opcionesUso.ts`, 23 rasgos): si queda alguna de
ese tipo, se añade a `REGLAS_USO`, no se hace otro sistema.
1. **Maestría con armas de 2024** como sistema: las 8 propiedades (Cleave, Graze, Nick, Push, Sap, Slow, Topple, Vex),
   cuántas maestrías elige cada una de las 5 clases y en qué niveles (menú visual al crear y al subir de nivel), y su
   efecto en la tarjeta de ataque del registro (Graze con su daño al fallar, Topple con su salvación, Vex con su
   ventaja…). Lo que dependa de la posición (Push, Cleave) se ofrece en la tarjeta y se apunta «falta: tablero».
2. **Elecciones de armas o herramientas que la app no sigue** (Path of the Kensei, Training in War and Song, Tools of
   the Trade, Reanimator's Skill Set): que la ficha las guarde y las use. Va de la mano con los idiomas y herramientas
   de C-6: si conviene, haz primero el modelo de la ficha de C-6.
3. La extensión de la Furia de 2024, Strike of the Giants (su golpe), Transmuter's Stone, los rasgos cuyo «elegir» no
   es un menú (Know Your Enemy, Spell Breaker, Arcane Abjuration, Wild Surge, Spell Bombardment, Guardian Coil,
   Splintered Summons, Gravity Well) y las 4 mecánicas de compañero o forma salvaje: automatiza lo que se pueda y lo
   demás, a mano en la tarjeta, diciéndolo.
4. Al acabar: cuántos quedan y por qué, en `ESTADO-COFRE.md` y en `PENDIENTE-AUTOMATIZAR.md`.

### C-4. Restos de la auditoría (`docs/auditoria/INFORME.md`)
Rama `cofre/restos-auditoria`. El daño que puede salir negativo cuando se suma en la interfaz (`Chat.tsx`,
`TirarArma.tsx`: llevar el total al dominio con su prueba), los dos generadores de azar distintos (uno solo), las reglas
colgadas de textos y la lógica duplicada que quede. Comprueba antes cuáles siguen pasando.

### C-5. Registro de PNJ completo (C1 del Listado C)
Ya existen los PNJ del Máster (`domain/pnj.ts`, `ui/Pnj.tsx`, herramienta `pnj`, SQL 12–14). Falta lo que pidió la
dueña: región, facción, parentesco y **relaciones entre ellos**, notas; y **dos registros como los dos bestiarios**: lo
que sabe el Máster (en la Mesa) y lo que sabe la party (en el cofre), con el Máster pasando lo que quiera (como
`datosParaParty` del bestiario). Quién ve cada PNJ, con los niveles de A1.3. Un PNJ con estadísticas enlaza a su
criatura (actor común) para que el tablero lo pueda poner en el mapa. Rama `cofre/pnj-registro`. Antes de programar,
enséñale a la dueña cómo se verá.

### C-6. Huecos que no son de combate (252 el 2026-11-30)
Rama por categoría (`cofre/huecos-<categoria>`), skill `automatizar-reglas`. Primero lo que la ficha aún no modela:
**idiomas y herramientas elegibles** (la ficha necesita guardarlos), **tamaño a elegir**, y después el resto de
`PENDIENTE-AUTOMATIZAR.md` por número de casos.

### C-7. Tiendas y trueque en directo (C5 del Listado C)
**Necesita C-1 hecho** (campañas en tablas) y C-5. PNJ vendedores con su lista de objetos y precios; el jugador ofrece
objetos, el Máster contesta, y cuando los dos aceptan se mueven **a la vez** los objetos y el oro, en los dos sentidos.
Un trato se hace entero o no se hace: **función del servidor** sobre las tablas (SQL nuevo, regla de la sección 4), y la
negociación por el canal efímero (`store/mesa.ts`, ya hecho). Un trato cerrado no se deshace con el deshacer propio.
La tienda vive en el cofre; el PC 1 pondrá después el clic en el PNJ vendedor del mapa (B8). Diseño primero, con el
visto bueno de la dueña. Rama `cofre/tiendas`.

### C-8. Crafteo (C4 del Listado C)
Hoy la herramienta `crafteo` está con `pronto: true` y hay una hoja de diseño (`diseno/Crafteo.dc.html`, solo de
consulta: no la cambies). Recetas con ingredientes, prueba de herramientas, tiempo y coste, reglas por edición (XGE y
DMG 2024), skill `automatizar-reglas`. Puede usar PNJ artesanos (C-5). Rama `cofre/crafteo`.

### C-9. El paquete principal por debajo de 500 kB ✅ (2026-12-21, de otra forma)
Hecho repartiendo el código de arranque en trozos según lo que cambia junto (`vite.config.ts`), medido el 2026-12-21:
entrada 246 kB (antes 1377), `reglas` 708, `iconos` 260, `store` 124, además de `react` y `supabase`. Al abrir la web se
baja casi lo mismo (554 kB comprimidos frente a 565), pero tras una publicación cada jugador solo vuelve a bajar los
trozos que cambian. **No se partió el reductor** (`acciones.ts` arrastra todo el motor): hace falta para abrir cualquier
campaña. Lo nuevo que vaya en `src/domain/`, `src/store/` o las tablas de iconos cae solo en su trozo. El ayudante de
Vite para los `import()` va con `react`: si cae en otro trozo, Rollup avisa «Circular chunk» y la web puede romper al
abrir con «Cannot access … before initialization».

---

## 6. Para dar una tarea por terminada

1. `npm test` y `npm run build` pasan (el build incluye `tsc -b`).
2. Hay pruebas nuevas del dominio (y de los permisos, si los toca).
3. Probada en el navegador **sin nube**, como Máster y como jugador.
4. Tiene su archivo en `src/ui/novedades/` si lo ven los jugadores.
5. `ESTADO-COFRE.md` dice qué se hizo, dónde, qué falta y la rama o el PR, con el mismo estilo de siempre.
6. Main traída a la rama justo antes del PR, y el PR fusionado (con el «sí» de la dueña) o esperando.
