# Traspaso para otro agente (solo con el repositorio de GitHub)

> **Archivado el 2026-12-22.** Historia, no instrucciones: lo vigente está en `AGENTS.md` y `docs/HOJA-DE-RUTA.md`.

Este documento es para un agente (Claude) que sigue el proyecto **sin** la máquina de la dueña, sin su Supabase y sin la
memoria de las sesiones anteriores: solo con el repositorio `Colmena2003/Inventario-dnd` (rama `main`). Aquí está lo que
no se deduce del código: el estado, las reglas de la casa y qué no puedes hacer tú. Léelo entero antes de tocar nada.

Fecha de este traspaso: 2026-11-21. Último commit de código al escribirlo: `ccbd143` («Pestaña de Combate…»).
Puesto al día el 2026-11-22 con el cambio de rumbo de la usuaria: **lee primero el §0**.

---

## 0. Cambio de rumbo del 2026-11-22 (léelo antes que el resto)

La usuaria pidió reorganizar la app. Lo que sigue manda sobre lo que diga más abajo:

1. **El cofre y la Mesa son dos webs aparte** sobre la misma campaña: «el inventario con sus funciones y el VTT son cosas
   completamente distintas». El cofre es la dirección normal; la Mesa, `#mesa` (`src/ui/web.ts`, `useWeb`). Cada una
   tiene su barra y sus pantallas; comparten la campaña abierta, el registro y los dados. `App.tsx` elige cuál pintar.
   - **Cofre**: inventario grupal e individual, biblioteca, despensa, tesoro, fichas, compendio, bestiario de la party y
     diario. Sin pestañas arriba: un menú desplegable a la izquierda (`Cajon` en `src/ui/Marco.tsx`), por grupos
     (`GRUPOS_PESTANA`). El orden de `PESTANAS` es el del menú y el de los atajos 1–9.
   - **Mesa** (`src/ui/mesa/Mesa.tsx`, `styles/mesa.css`): el tablero virtual y, en la columna de la izquierda, las
     herramientas del Máster (`HERRAMIENTAS_MESA`): Mapas, Recursos, Fichas y Bestiario del Máster. Los jugadores solo
     ven el Tablero. **El tablero es un boceto** (`TableroBoceto`): el hueco con su cuadrícula y la lista de lo que
     llevará. Es lo siguiente que hay que construir (Listado B de `docs/vtt/ANALISIS.md`). Herramienta de campaña
     `tablero`.
   - Una pantalla nueva va en una de las dos webs, nunca en las dos. Lo que sea para jugar o del Máster, a la Mesa.
2. **Fuera la ventana de Combate.** «Vamos a jugar en el tablero, no con una ventana con las vidas». Se borraron
   `ui/Combate.tsx`, `Iniciativa.tsx`, `Dificultad.tsx` y `Monstruo.tsx`, la herramienta `combate` y el Espacio
   para pasar turno. **El motor se queda** para el tablero: `domain/encuentro.ts`, `iniciativa.ts`, `turnos.ts`,
   `monstruo.ts`, `dificultad.ts`, `store/areas/combate.ts` y los SQL 09 y 10. No vuelvas a montar una ventana de
   combate: la iniciativa y los PV de las criaturas irán sobre el tablero. Aplicar daño desde el registro
   (`ui/Aplicar.tsx`) sigue y ya no depende de ninguna herramienta.
3. **Compendio**: las opciones de clase (invocaciones, metamagia…) no tienen apartado propio; se ven dentro de su clase
   (`CATEGORIAS_PORTADA`, `enPortada` en `domain/compendio.ts`). Siguen en los datos para el creador.
4. **Dos bestiarios** (`domain/bestiario.ts`, «Los dos bestiarios»; `Criatura.libro` y `origen`): el del Máster en la
   Mesa (acceso `ninguno`: con tablas, el servidor no se lo manda a los jugadores) y el de la party en el cofre (lo
   apuntan los jugadores). El Máster pasa una criatura con las partes que elija (`datosParaParty`); si ya estaba, se
   actualiza la copia sin perder lo que apuntó la party. Las criaturas de antes sin `libro` van por su acceso
   (`libroDe`). Sin SQL nuevo: un jugador ya podía crear y cambiar criaturas a la vista.
5. **Diario de la party**: los jugadores escriben notas con su personaje (`Documento.autor`), para ellos o para toda
   la party, y solo cambian las suyas (`motivoDocumento` en `domain/diario.ts`). El DM ve todo el diario.
   **`supabase/11-documentos.sql` se cambió para esto antes de aplicarlo** (sigue sin aplicar; ver §8).


## 1. Qué es el proyecto

**Cofre de la Compañía**: una web en español para que una party de D&D 5e lleve su inventario compartido, que está
creciendo hasta ser una **mesa virtual (VTT) como Roll20**. Ya tiene inventario con arrastrar y soltar, fichas
calculadas, compendio (5etools), creador de personajes y subida de nivel, conjuros y rasgos automatizados, dados 3D,
registro de partida con chat, bestiario, diario, roles (DM, jugador, espectador) y campañas compartidas por Supabase. Aparte,
como otra web sobre la misma campaña, la **Mesa**: el tablero virtual (aún un boceto) y las herramientas del Máster (§0).

- Stack: React 18 + Vite 5 + TypeScript, Supabase (Postgres + Realtime + Storage), three.js y cannon-es para los dados.
  Sin backend propio: los permisos del servidor están en funciones SQL (`supabase/*.sql`).
- Diseñada para un lienzo fijo de **1920×1080** que se escala (`.lienzo`); las pantallas usan posiciones absolutas.
- La usuaria y los jugadores hablan español. **Todo lo visible y los comentarios del código, en español.**

## 2. Arrancar y comprobar

```bash
npm install
npm run dev            # http://localhost:5173
npm test               # vitest: ~858 pruebas, deben pasar todas (la de dos navegadores va contra el Supabase local)
npm run test:e2e       # Playwright: Máster y jugadora en dos navegadores, sin nube (~40 s; construye la web antes)
npm run probar:tablas  # scripts/probar-tablas.ts contra el Supabase local: permisos y secretos con 3 usuarios
npx tsc --noEmit -p .  # tipos
npm run build          # tsc -b && vite build (el aviso de bloques > 500 kB ya estaba)
```

- **El `.env` viene en el repositorio** (solo la URL y la clave pública), así que `npm run dev` a secas se conecta a las
  campañas reales. Para probar usa `.claude/launch.json` › `dev-sin-nube`, que vacía `VITE_SUPABASE_URL` y
  `VITE_SUPABASE_ANON_KEY`: la app arranca en modo local («Sin Supabase configurado») y las campañas viven en
  `localStorage` (`cofre:local:<id>`, con la forma `{ estado, actualizado }`). **Nunca** pruebes con clics contra una
  campaña real.
- Campaña de prueba rápida desde la consola del navegador (en dev, Vite sirve los módulos):
  ```js
  const { estadoInicial } = await import('/src/data/semilla.ts');
  const e = estadoInicial(); e.party = { ...e.party, nombre: 'Prueba' };
  e.bestiario = [{ id: 'c-gob', nombre: 'Goblin', actitud: 'agresiva', ca: 15, pv: 7, pvDados: '2d6', velocidad: '30 pies',
    habilidades: [], botin: [], creada: 1, actualizada: 1 }];
  localStorage.setItem('cofre:local:prueba', JSON.stringify({ estado: e, actualizado: Date.now() }));
  localStorage.setItem('cofre:campanas-locales', JSON.stringify(['prueba']));
  localStorage.setItem('cofre:rol:prueba', JSON.stringify({ tipo: 'dm' }));   // o { tipo: 'jugador', personajeId: 'aldric' }
  ```
  Recarga y entra en «Prueba». Para ver la pantalla entera, la ventana tiene que ser de 1920×1080.
- **Supabase de mentira en este PC** (`scripts/supabase-local/`, A5.6): PGlite (Postgres dentro de Node) con los SQL de
  `supabase/` cargados en orden y lo justo de Supabase encima (sesiones anónimas, funciones, la tabla `pnj`, imágenes en
  memoria y tiempo real con difusión y presencia). Los permisos son los de verdad: cada petición entra como
  `authenticated` con su usuario. `npm run supabase:local` lo arranca en el puerto 54321; en `.claude/launch.json` (de
  la carpeta de arriba) están `supabase-local` y `dev-local` (la web apuntando a él, puerto 5175). Un SQL nuevo se
  prueba aquí antes de pedir que se aplique: si no carga, falla `npm run probar:tablas`.
- `npm run probar:tablas` y `sincroTablas.red.test.ts` van contra ese servidor local. Contra el Supabase real solo con
  `.env` (`npx tsx scripts/probar-tablas.ts` y `PROBAR_RED=1 npx vitest run src/store/sincroTablas.red.test.ts`):
  **tú no puedes lanzarlos**; pide que los lancen si hace falta.
- `e2e/dos-clientes.e2e.ts` (Playwright): el Máster abre una copia de la campaña «Prueba Blancanieves» con secretos
  sembrados (`e2e/princesas.ts`, marcas en `e2e/marcas.ts`) y Blancanieves entra con el código. Mira la sincronía, los
  permisos (también saltándose la pantalla) y que ninguna marca `SECRETO-…` le llegue, ni en pantalla ni en la red.
  Si añades algo secreto, siémbralo ahí con su marca. Las pruebas con `test.fail` son fallos conocidos sin arreglar.

## 3. Lo que NO puedes hacer tú (y cómo dejarlo listo)

| Cosa | Por qué | Qué haces |
|---|---|---|
| Aplicar SQL en Supabase | No tienes acceso al proyecto. | Escribe el archivo `supabase/NN-nombre.sql` siguiente (el último es `11`), idempotente (`create … if not exists`, `create or replace`), y en la entrega pide que se aplique. |
| Lanzar pruebas contra el servidor real | Sin `.env`. | Amplía `scripts/probar-tablas.ts`, pásalo en local (`npm run probar:tablas`) y, si hace falta el real, pide que lo lancen. |
| Tocar las campañas reales | Son de los jugadores. | Nada. Ver §8 (pendientes de la dueña). |
| Importar el compendio | `fuentes/5etools/` está en `.gitignore` (texto no SRD). | Si hace falta, clona `github.com/5etools-mirror-3/5etools-src` (solo `data/`) en `fuentes/5etools/`; los datos generados sí están en `src/data/compendio`. |
| Subir iconos al bucket | Necesita la clave del servidor. | Deja el recorte hecho y pide la subida (`.claude/skills/integrar-iconos`). |

La web se publica desde `main` de GitHub: lo que llega a `main` lo ven los jugadores. Trabaja en una rama y abre un PR,
salvo que la dueña te diga otra cosa.

## 4. Reglas de la casa (no negociables: salen de peticiones de la usuaria)

1. **Edición 2014 / 2024 en todo.** Cada regla o contenido nuevo funciona con las dos ediciones y, si hay que buscar o
   filtrar, lleva selector de edición. Infraestructura: `src/domain/ediciones.ts` (`edicionDe`, `cumpleEdicion`) y
   `src/ui/Edicion.tsx`. Condiciones y agotamiento por edición en `src/domain/condiciones.ts`.
2. **Todo en pies.** Alcances, áreas, velocidades, sentidos y alcance de armas: «60 pies», nunca metros. Las millas siguen
   siendo millas.
3. **Registro de novedades.** Cada cambio que vea un jugador añade una entrada arriba del todo en `src/ui/novedades.ts`
   (id = fecha `AAAA-MM-DD`, con sufijo `b`, `c`… si hay más ese día; la última es `2026-11-22y`). Escrita para jugadores,
   no para programadores. Tipos: `nuevo`, `cambio`, `arreglo`, `quitado`.
4. **Herramientas por campaña.** Cada pantalla o sistema nuevo es una herramienta opcional: entrada en `HERRAMIENTAS`
   (`src/domain/herramientas.ts`, con `lema`, `incluye`, `sinElla`), icono y color en `ASPECTO`
   (`src/ui/Herramientas.tsx`), y se comprueba con `usa(estado, id)`. Las que están a medias llevan `pronto: true`.
5. **Estética de fantasía medieval, no de videojuego.** Cuero, pergamino y oro grabado; esquinas cortadas antes que
   pastillas redondas; nada de neón ni de letras monoespaciadas. **Las cifras en Alegreya** (`'Alegreya', Georgia, serif`,
   o `--fx-cifras` dentro de la ficha). Cinzel (`--f-titulo`) solo para títulos y etiquetas: su «1» parece una «I».
   Textos en `--f-datos` (Alegreya Sans). Mira `src/styles/sistema.css`, `ficha.css` y `biblioteca.css` (bestiario).
6. **Iconos.** Acción, acción adicional y reacción **siempre** con `IconoAccion` / `CosteConIcono`
   (`src/ui/IconoAccion.tsx`). Condiciones con `IconoCondicion`. Monedas solo con `Moneda` (`ui/piezas.tsx`) y
   `Dinero`/`Precio`/`ValorPo` (`ui/Dinero.tsx`): nunca «PO» en texto ni emojis. Los iconos de interfaz son de
   game-icons.net (`ui/iconos.ts`, `ui/iconosJuego.ts`). Los de conjuros son propios de la usuaria (bucket
   `compendio/conjuros/propios/`); solo falta rehacer *Spare the Dying*.
7. **Compendio.** Solo fuentes **oficiales** de 5etools: fuera «Partnered», «Other», UA/playtest y Universes Beyond.
   Texto de reglas en inglés, etiquetas en español. **Nada de objetos mágicos ni únicos de BG3**: de BG3 solo quedan las
   armas, armaduras y escudos base, con la silueta de su familia como icono. **Excepción, el SRD 5.2** (la dueña,
   2026-12-07): sus monstruos como fichas de criatura y sus objetos mágicos como plantillas de la Biblioteca. Antes de
   añadir una categoría de objetos, pregunta.
8. **Automatizar toda la categoría.** Si la usuaria señala una regla que «sale como texto» o «no se añade a la ficha»,
   el encargo es **todo lo de ese tipo** en todas las razas, clases, subclases, dotes y opciones. Sigue el skill
   `.claude/skills/automatizar-reglas/SKILL.md`. Lanza `npx tsx scripts/auditoria.ts` antes de nada.
   `src/domain/auditoriaCompendio.test.ts` es un trinquete: lo nuevo que salga como texto falla y lo arreglado se marca
   con `--actualizar`. La lista de pendientes en lenguaje claro está en `docs/creador/PENDIENTE-AUTOMATIZAR.md`. Cada
   elección es un menú visual (cartas o iconos), nunca un párrafo, y se aplica al crear y al subir de nivel.
9. **Commits.** Autor `Colmena2003`. Mensajes en español: una primera línea corta que diga qué
   cambia para la mesa y un cuerpo breve. Nada de secretos (`.env`, claves) en el repo.
10. **Preguntar antes de lo irreversible**: migrar una campaña real a tablas, cerrar el camino viejo
    (`leer_party`/`guardar_party`) o borrar columnas o tablas.
11. **El cofre y la Mesa, separados como dos webs** (§0). Nada del tablero ni de las herramientas del Máster en el cofre,
    y nada del inventario en la Mesa. Sin ventanas de combate: se juega sobre el tablero.

Detalles prácticos:

- **Finales de línea mezclados** (`core.autocrlf=true`, algunos archivos en CRLF). Si editas con scripts, conserva los
  que ya tenga el archivo.
- **Las reglas van en el dominio y la pantalla solo pinta.** Las reglas puras van en `src/domain/*.ts`, con su
  `*.test.ts`. La UI llama al store (`useCofre()`) y el store manda **acciones con nombre**.

## 5. Arquitectura en cinco minutos

```
src/domain/     reglas puras (tipos.ts es el modelo; hoja.ts calcula la ficha; acciones.ts es el reductor)
src/store/      sesión, sincronización y "áreas" (inventario, ficha, combate, registro, campaña) → useCofre()
src/ui/         pantallas y piezas React (App.tsx monta las pestañas; Marco.tsx, la barra y los retratos)
src/styles/     un CSS por zona, importados en main.tsx
src/data/       semilla y compendio generado (no se edita a mano: se regenera con scripts/importar-5etools.ts)
supabase/       SQL numerado; esquema.sql es el original
scripts/        importadores, auditoría, iconos, probar-tablas
docs/           planes y análisis (ver §6)
```

**Acciones con nombre** (`src/domain/acciones.ts`, A1.4). Cada cambio es un objeto de datos
`{ tipo, …, id, fecha, quien }` (unos 65 tipos en `CuerpoAccion`). Reglas de oro:

- Los **dados se tiran al preparar**: los `preparar*` del dominio devuelven un plan y la acción lleva el plan ya
  tirado. Repetirla da exactamente lo mismo.
- Los **ids nuevos salen del id de la acción** (`conIdsDe`) o vienen ya en la acción (las instancias). Nada de
  `Math.random` en el reductor.
- `motivoAccion` es el permiso, el mismo para la pantalla y para el reductor. `SOLO_DM` lista lo que solo hace el DM.
- `aplicarAccion` lanza `ErrorAccion` si la acción ya no vale sobre el estado al que se aplica.
- Desde la UI: área del store → `b.hacer(cuerpo, { avisar: true })`, que devuelve el motivo si no se ha hecho.

Para añadir una acción:

1. El tipo en `CuerpoAccion`.
2. El permiso en `motivoAccion` o en `SOLO_DM`.
3. Su caso en `reducir`.
4. La función en el store.
5. Las pruebas, en `acciones.test.ts` o en el test del módulo.

Si un **jugador** puede hacerla sobre lo de **otro** (daño, efectos…), añádela también a `tablas_tocan_otros()` en el
SQL; si no, el servidor la rechaza.

**Sincronización.** Hay dos caminos:

1. *Campaña en una fila* (`parties.estado`, todo el JSON): el camino viejo, `store/sincro.ts`. Es el que usan **todas
   las campañas reales hoy**.
2. *Campaña en tablas* (A1.5, `store/sincroTablas.ts`): el estado se reparte en filas (`domain/tablas.ts`: `repartir`,
   `juntar` y `diferencias` campo a campo). Las tablas son `e_party`, `e_personajes`, `e_objetos`, `e_biblioteca`,
   `e_bestiario`, `e_registro`, `e_peticiones`, `e_records`, `e_movimientos` y `e_instancias`. El servidor filtra lo
   que ve cada uno (`nivel_fila` y `fila_para`, la misma regla que `domain/acceso.ts`) y valida cada acción
   (`aplicar_accion`). Las campañas **nuevas** se crean en tablas; las cuatro reales siguen en una fila.

**Al cambiar el SQL de tablas:** cada archivo nuevo vuelve a declarar las funciones que cambia, copiándolas del último
que las tenía. La versión vigente es:

- la del **11** (`supabase/11-documentos.sql`) para `aplicar_accion`, `estado_de_tablas`, `pasar_a_tablas`,
  `nivel_fila` y `tablas_nombres`;
- la del **10** (`supabase/10-turnos.sql`) para `tablas_tocan_otros` y `turnos_permitidos`;
- la del **09** para `tablas_campos`;
- la del 08 para el resto.

Copia de ahí, no de un archivo anterior. Las listas de campos (`CAMPOS_LIMITADOS` y `CAMPOS_DM`, en `acceso.ts`) tienen que
coincidir con el SQL. Lo comprueba `tablas.test.ts`, que lee el 08 y el 09: añade tu archivo nuevo a esa lista.

Una tabla nueva `e_x` necesita:

- En el cliente:
  - en `tablas.ts`: `NombreTabla` y `TABLAS` (y `CON_ORDEN` si tiene orden), y los casos en `repartir` y `juntar`;
  - en `acceso.ts`: su caso en `nivelFila`.
- En el SQL:
  - la tabla, y su nombre en `tablas_nombres`;
  - su caso en `nivel_fila`, en `estado_de_tablas` y en `pasar_a_tablas`;
  - si hace falta, reglas en `aplicar_accion`.

**Tres canales** (A1.6):

1. El persistente: tablas o fila.
2. La **presencia**: quién está, con qué rol y con qué personaje.
3. Lo **efímero**: «escribiendo…»; el tipo `Efimero` está listo para los arrastres y punteros del futuro tablero.

La presencia y lo efímero van por un canal aparte, `mesa:<código>` (`store/mesa.ts`, `domain/presencia.ts`). Sin
Supabase no hay canal.

**Roles y propiedad**:

- `domain/roles.ts`: DM, jugador con su personaje y espectador.
- `domain/propiedad.ts`: dueños de personajes y solicitudes, con el SQL 06 y 07.
- `domain/acceso.ts`: los niveles de acceso ninguno, limitado, observador y dueño.

## 6. Documentos que debes leer según la tarea

| Tarea | Lee |
|---|---|
| Cualquier cosa de la mesa virtual o el combate | `docs/vtt/ANALISIS.md`. Sobre todo el **Listado A** (§3) y su bloque **«Estado»** del principio, con lo hecho al día. Además: §2 diagnóstico, §4 Listado B (tablero), §5 orden recomendado, §6 lo que no hay que copiar. |
| Creador de personajes y subida de nivel | `docs/creador/PLAN.md`, empezando por las secciones `00000`…`0` (iteraciones y estado), y el skill `automatizar-reglas`. |
| Reglas que salen como texto | `docs/creador/PENDIENTE-AUTOMATIZAR.md` + `scripts/auditoria.ts`. |
| Diseño visual original y modelo | `HANDOFF.md` (el traspaso del diseño), `capturas/`, `diseno/`. |
| Por qué se decidió algo | `DECISIONES.md`. |
| Qué hay hecho, en lenguaje de usuario | `README.md` (§2 y §8, escrito además como contexto para que otra IA redacte prompts) y `src/ui/novedades/`. |

## 7. Estado del plan de la mesa virtual (Listado A, `docs/vtt/ANALISIS.md`)

El tablero (Listado B) no se empieza hasta acabar lo marcado ⛔ del Listado A. El orden de trabajo es el del §5 del
análisis:

1. ✅ A1.1, A1.7, A1.8, A2.10 y A2.11.
2. Cimientos de red y permisos:
   - ✅ A1.2 (cuentas anónimas + `miembros`), A1.4 (acciones con nombre), A1.6 (tres canales), A1.9 (ficha por campos)
     y A1.11 (`cofre.tsx` partido en `store/areas/`).
   - 🟡 **A1.3**, propiedad por documento: hecha en personajes. Falta en objetos y documentos, para cuando haya diario
     (A4.1). Las criaturas ya tienen acceso propio en el bestiario y en combate.
   - 🟡 **A1.5**, estado en tablas: fases 1 y 2 hechas. **La fase 3 depende de la dueña** (ver §8).
   - ⬜ **A1.10**, imágenes grandes: mapas de hasta 8000 px, WebP, miniaturas, límite de tamaño y cuota.
3. Reglas del combate:
   - ✅ **A2.1**, actor común (`domain/actor.ts`): personaje e instancia se leen igual con `actorDe(e, id)`. Daño con
     resistencias, inmunidades y vulnerabilidades (`ajustarDano`, `danarActor`), curación, PV temporales y condiciones
     para los dos. Ojo: `hoja()` sigue siendo solo de personajes.
   - ✅ **A2.2**, plantilla e instancia (`domain/encuentro.ts`, `Estado.instancias`, tabla `e_instancias`; el SQL 09 ya
     está aplicado): PV fijos o tirados, numeración («Goblin 3») y las derrotadas suman abatidas al bestiario.
   - ✅ **A2.4**, condiciones con detalle (`DetalleCondicion`, en `detalleCondiciones`): origen, fuente, desde,
     duración y salvación. La clave es el nombre de la condición en minúsculas y sin tildes. Las condiciones en sí
     siguen siendo texto en `condiciones`.
   - 🟡 **A2.5**, duraciones: las condiciones con tiempo bajan con «Pasa el tiempo» y las «hasta un descanso» acaban al
     descansar. Falta lo ligado al turno («hasta el final de su próximo turno»), que llega con A3.2–A3.4, y un reloj de
     campaña único.
   - ⬜ Pendientes:
     - ✅ **A2.6**, economía de acción (`domain/economia.ts`);
     - **A2.3**, bestiario estructurado de 5etools: es grande y pasa por `automatizar-reglas`;
     - 🟡 **A2.7**, alcances y áreas con número: los conjuros (`domain/alcances.ts`);
     - 🟡 **A2.8**, objetivos: el objetivo marcado y el ataque contra su CA (`store/objetivo.ts`, `domain/objetivos.ts`);
     - 🟡 **A2.9**, reacciones: las más comunes, de un clic desde el registro (`domain/reacciones.ts`, `ui/Reacciones.tsx`);
     - **A2.12**, dar prioridad a los huecos que afectan al combate.
4. Combate sin tablero (**la ventana de Combate se quitó el 2026-11-22, §0**; lo de abajo es el motor, que se queda
   para el tablero):
   - ✅ **A3.1**, herramienta y pestaña Combate (`ui/Combate.tsx`, `styles/encuentro.css`). Operaciones del store:
     `cambiarPvActor`, `condicionesActor`, `meterCriaturas`, `editarInstancia`, `quitarInstancias` y
     `retirarDerrotadas`. Probada en el navegador como DM y como jugador.
   - ✅ **A3.2, iniciativa, y A3.3, lista de turnos** (`domain/iniciativa.ts`, `ui/Iniciativa.tsx`, `Estado.encuentro`
     en la fila `encuentro` de `e_party`). **El SQL `10-turnos.sql` está escrito y probado en PGlite, pero falta
     aplicarlo en Supabase** (ver §8). También las criaturas iguales en grupo.
   - 🟡 **A3.4, al empezar y acabar cada turno** (`domain/turnos.ts`): hecho lo que acaba por turno y por ronda, las
     salvaciones de condiciones y de muerte, los avisos y el sonido. Falta lo que necesita A2.3 y A2.6 (daño continuo,
     regeneración, acciones legendarias, reacciones). Va en el mismo SQL `10-turnos.sql`.
   - ✅ **A3.5, aplicar desde el registro** (`domain/aplicar.ts`, `ui/Aplicar.tsx`): el DM aplica y deshace la
     última; el jugador propone y el DM confirma. Sin SQL nuevo.
   - ✅ **A3.6, tiradas pedidas por el DM** (`domain/pedidas.ts`, `ui/Pedidas.tsx`). Sin SQL nuevo (el ajuste de
     `pasar_a_tablas` va en el mismo `10-turnos.sql`).
   - ✅ **A3.7, panel de monstruo en combate** (`domain/monstruo.ts`, `ui/Monstruo.tsx`): lee del texto del bestiario
     lo que se puede tirar hasta que llegue A2.3.
   - ✅ **A3.8, calculadora de encuentro** (`domain/dificultad.ts`, `ui/Dificultad.tsx`) y reparto de PX.
   - ✅ **A3.9, récords de combate** (`RecordsPj.combate`): daño hecho y recibido, curado y abatidos.
5. Hechos A4.1–A4.3 y A4.7; A2.7–A2.9, en parte. Luego vienen A5.1, A5.2, A5.8 y las decisiones de A.6. Solo entonces, el tablero
   (B1…).

### Cómo seguir (propuesta, no decidido)

- **Lo que queda de A3.4.** Daño continuo, regeneración y acciones legendarias necesitan saber qué criaturas los
  tienen, así que esperan al bestiario estructurado (A2.3). Las reacciones ya están (A2.9). El
  sitio donde engancharlos ya existe: `alCambiarTurno` en `domain/turnos.ts`. Lo que se tire (la regeneración no, el
  daño continuo sí) va como las salvaciones: se pide en la pantalla (`pendientesTurno`) y se manda ya tirado.
- **Limitación conocida.** Con tablas, el jugador no recibe las criaturas escondidas. Si es él quien termina su turno,
  lo que acaba en una escondida no se toca. Una forma de arreglarlo: que el navegador del DM, al ver un cambio de turno
  hecho por un jugador, mande una acción que haga lo mismo solo con las escondidas.
- Hecho **A4.2** (biblioteca de recursos, `domain/recursos.ts`, `ui/Recursos.tsx`). Lo siguiente: lo que falta de A2.7 y
  A2.9. Hecho también el modo «pedir confirmación» de A5.7 (concentración y gasto de acción). Y el calendario de
  la campaña (A4.4, `domain/calendario.ts`). Mejora posible de A3.6: desde una salvación
  pedida, aplicar el daño (A3.5) a quien falla y la mitad a quien la supera con un clic.

**2026-11-23:** hecho **A5.5** (deshacer y rehacer, `domain/deshacer.ts`; detalle en el bloque «Estado» de
`docs/vtt/ANALISIS.md`). Las tiendas (antes A4.5), el crafteo (A4.6), el registro de PNJ, el tablero de detective y los
mapas con notas de los jugadores pasan al **Listado C** (§4 bis de ANALISIS), para después del tablero.

## 8. Pendientes que son de la dueña (no los hagas tú)

- Borrar de Supabase los usuarios anónimos que crearon las pruebas del servidor: seis, del 2026-11-21.
- Antes de la fase 3: descargar una copia de cada campaña real (Ajustes › Datos de la campaña › «Descargar una
  copia», A4.7). Con la campaña aún en una fila, la copia del DM lo lleva todo.
- Dar permiso y momento para la **fase 3 de A1.5**:
  - Pasar a tablas la campaña real `<campaña-principal>` (y `<campaña-B>`, `<campaña-C>` y `<campaña-D>`) con `pasar_a_tablas`, que deja una copia
    en `respaldos`. Solo cuando todos los navegadores tengan el cliente nuevo.
  - Después, cerrar `leer_party`/`guardar_party` para esas campañas, mirando antes los registros de la API.
- Aplicar en Supabase `supabase/11-documentos.sql` (el diario, con las notas de los jugadores; también conserva el reloj al
  pasar a tablas) **después** del 10. Sin él, en las campañas en tablas no se pueden guardar documentos ni notas.
  `scripts/probar-tablas.ts` comprueba que un jugador escribe su nota y no toca las del DM.
- Aplicar en Supabase `supabase/10-turnos.sql` (iniciativa y turnos) y lanzar después `npx tsx scripts/probar-tablas.ts`,
  que ya trae sus comprobaciones. Sin el 10 todo funciona, pero el servidor no protege la fila `encuentro`: con el 09,
  cualquier jugador que se salte la pantalla podría cambiar el orden o pasar turnos ajenos.
- Aplicar en Supabase cualquier SQL nuevo que escribas.

## 9. Lista de comprobación antes de entregar

- [ ] `npx tsc --noEmit -p .` limpio y `npm test` en verde, con la prueba nueva de lo que hayas hecho.
- [ ] `npm run build` compila.
- [ ] Si se ve en pantalla, probado en el navegador con una campaña local (sin `.env`):
      - como DM **y** como jugador, a 1920×1080;
      - sin errores en la consola;
      - sin que nada se salga del lienzo (la barra de pestañas ya va justa).
- [ ] Entrada en `src/ui/novedades.ts` si lo ve un jugador.
- [ ] Bloque «Estado» de `docs/vtt/ANALISIS.md` (o el §0 del plan que toque) al día.
- [ ] Las dos ediciones, todo en pies, cifras en Alegreya, y los iconos de acción y las monedas con sus componentes.
- [ ] SQL nuevo:
      - idempotente, en `supabase/NN-*.sql`;
      - añadido a `tablas.test.ts` si toca campos;
      - apuntado en la entrega como «hay que aplicarlo».
- [ ] En la entrega a la dueña: qué cambia para la mesa, qué no está hecho o probado y qué tiene que hacer ella.
