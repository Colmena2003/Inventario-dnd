# Cofre de la Compañía: instrucciones para agentes

Este archivo es la **única fuente de reglas** para cualquier agente que trabaje aquí (Claude, Codex, Gemini…).
`CLAUDE.md` solo lo importa y añade lo propio de Claude Code. Si otro documento lo contradice, manda este; si el código lo
contradice, es un error de uno de los dos: averigua cuál y corrígelo en el mismo cambio.

## 1. Qué es y adónde va

Una web en español para jugar a **D&D 5e (2014) y 5.5e (2024)** entre amigos. La dueña hace de Máster y encarga los cambios;
los jugadores entran con el navegador, sin cuentas.

**Objetivo final: un tablero virtual completo de D&D 5e y 5.5e que se juegue como un videojuego y con el que se pueda llevar
una campaña entera sin salir de la web**, sustituyendo a Roll20. Está conseguido cuando:

1. Cualquier personaje de los libros oficiales de las dos ediciones se crea, sube de nivel y se juega **con botones**: lo
   que un rasgo, conjuro, dote u objeto hace en la mesa lo hace la app, no un párrafo.
2. Un turno entero se juega sobre el mapa: elegir en la barra, apuntar, ver qué va a pasar, confirmar y ver el resultado.
3. El Máster prepara y dirige (mapas, criaturas, encuentros, botín, tiendas, notas) sin teclear lo que ya está en los libros.
4. Todos ven lo mismo a la vez, cada uno solo lo que le toca, y nada se pierde.

Voz y vídeo siguen en Discord. Lo que falta y en qué orden: [docs/HOJA-DE-RUTA.md](docs/HOJA-DE-RUTA.md).

## 2. Dos webs sobre la misma campaña

| | **Cofre** (dirección normal) | **Mesa** (`#mesa`) |
|---|---|---|
| Para | Lo de la party fuera del tablero: inventario, ficha, creador, compendio, diario, PNJ, tiendas, Atlas, investigación | El tablero y las herramientas del Máster: mapas, recursos, bestiario, PNJ, cofres de botín |
| Código | `src/ui/`, `src/ui/creador/`… | `src/ui/mesa/`, `src/ui/criatura/`, `src/tablero/` (lienzo PixiJS) |
| Pantalla | Escritorio, lienzo fijo de 1920×1080 que se escala | Se adapta a tableta y móvil |

Una pantalla nueva va en **una** de las dos. **No hay ventana de combate aparte** ni debe volver: se juega sobre el mapa.

## 3. Reglas del juego

1. **Solo reglas de D&D**, de los manuales oficiales de 2014 y 2024. **Ninguna regla de Baldur's Gate 3, ni como opción**
   (empujar o saltar como acción adicional, mojar armas, pergaminos para cualquiera, dos descansos cortos…). Decidido por la
   dueña el 2026-12-22. De BG3 se toma **cómo se juega y se ve**: barra de acciones, apuntar en el mapa, fichas informativas,
   iconos, respuesta visual. Ante la duda entre BG3 y el manual, el manual.
2. **Las dos ediciones en todo.** Cada regla se comprueba en 2014 y en 2024, y lo que se busca lleva selector de edición
   (`domain/ediciones.ts`, `ui/Edicion.tsx`). La edición es la del personaje; si no tiene, la de la campaña.
3. **La regla se lee, no se recuerda.** El texto de cada rasgo y conjuro está en `src/data/compendio/*.json`. No cierres una
   automatización de memoria: cita en la prueba el rasgo y la edición.
4. **Automatizar los números, no las decisiones.** La app calcula, tira y propone; lo que alguien todavía podría cambiar no
   se cierra hasta que haya tenido su momento (`ventanaRespuesta.ts`). Todo lo automático deja rastro en el registro y se
   corrige con un clic. Lo que la app no sabe hacer se queda a un botón con los dados listos, o como nota: nunca se inventa.
5. **Automatizar la categoría entera.** Si falta algo en un rasgo, falta en todos los de su tipo: se arreglan todos, en
   clases, subclases, razas, dotes, opciones, conjuros y objetos. Skill `automatizar-reglas`: dice dónde va cada caso y qué trampas hay.
   Un rasgo puede **salir en la barra** (gasta y tira), **hacer su efecto** o quedarse en **nota**: di siempre cuál de las tres.
6. **Todo en pies.** Única excepción: los viajes del Atlas, en kilómetros.
7. **Lo que depende del gusto del Máster** y los manuales permiten es una regla de mesa (`domain/reglasMesa.ts`) con su valor
   por defecto, el del manual, y un ejemplo visual. No se fija en el código.
8. **Contenido:** solo libros oficiales de 5etools (clases, conjuros, criaturas y objetos mágicos incluidos). Fuera UA y
   playtest, «Partnered», «Other» y Universes Beyond. Ningún objeto ni criatura propios de BG3. Una categoría nueva se pregunta.
9. **Idioma:** la interfaz, el código y los comentarios, en español de España. Los nombres y textos de reglas de 5etools se
   quedan en inglés.

## 4. Cómo se ve

- **Se juega como un videojuego; se viste de fantasía medieval.** Pocos clics, respuesta inmediata, animaciones cortas que se
  pueden saltar, todo en su sitio sin tapar el mapa. Los materiales son cuero, pergamino, latón y oro grabado, con esquinas
  cortadas. Nada de neón, cristal, pastillas redondas nuevas ni letra monoespaciada.
- **Los dígitos, en Eczar** en toda la web, a la misma altura (`styles/cifras.css`). Cinzel, solo títulos y rótulos.
- Iconos y piezas comunes, siempre con su componente: tabla en `.claude/rules/interfaz.md`.
- Una elección es un menú visual (cartas o iconos), nunca un párrafo con las opciones.

## 5. Código

```
src/domain/   reglas puras con su *.test.ts   tipos.ts modelo · hoja.ts ficha · acciones.ts reductor
src/store/    sesión, sincronización y áreas  → useCofre()
src/ui/       pantallas React                 mesa/ criatura/ creador/ tiendas/ atlas/ investigacion/
src/tablero/  lienzo PixiJS                   src/dados/  bandeja 3D (three.js, cannon-es)
src/data/     compendio y criaturas GENERADOS: no se editan a mano, se regeneran con scripts/
supabase/     SQL numerado                    e2e/  Playwright          scripts/  importadores, auditoría, capturas
```

React 18, Vite 5, TypeScript estricto, Supabase, Vercel. El mapa de módulos y las recetas (acción, tabla, herramienta,
rasgo nuevos) están en [docs/ARQUITECTURA.md](docs/ARQUITECTURA.md). Lo que no se negocia:

1. **Las reglas van en `src/domain/`, puras y con prueba. La pantalla solo pinta.**
2. **Cada cambio de datos es una acción con nombre** (`{ tipo, …, id, fecha, quien }`), repetible: los dados se tiran al
   prepararla y viajan dentro. En el reductor, nada de `Math.random`, `Date.now` ni ids nuevos que no salgan de la acción.
3. **El permiso es uno solo**: `motivoAccion` en el dominio y el mismo en el SQL. Un jugador toca lo suyo y el alijo; lo de
   otro lo pide. El DM puede todo. El espectador mira.
4. **Lo secreto no llega al navegador del jugador** si el servidor puede filtrarlo (`domain/acceso.ts`).
5. **Los datos guardados mandan.** Las campañas reales tienen personajes de hace meses: campos nuevos opcionales y lectura
   tolerante; si cambia el formato, `VERSION_MODELO` y su migración, que nunca pierde contenido ni pisa lo editado a mano.
6. **Busca antes de escribir.** Casi todo tiene ya su pieza. Dos sistemas para lo mismo es un fallo.
7. No añadas dependencias sin decirlo.

## 6. Órdenes

```bash
npm ci                       # Node 22 o 24
npm test                     # Vitest, un minuto; npx vitest run <archivo> para una
npx tsc --noEmit -p .        # tipos (casi dos minutos en la nube)
npm run build                # tsc -b && vite build
npm run test:e2e -- <nombre> # Playwright con dos navegadores y un Supabase local; sin nombre, todas (lentas)
npm run probar:tablas        # permisos del servidor, en local
npx tsx scripts/auditoria.ts # huecos de automatización
VITE_SUPABASE_URL= VITE_SUPABASE_ANON_KEY= npm run dev -- --port 5174   # la app SIN nube
```

**`npm run dev` a secas entra en las campañas reales de los jugadores**: el `.env` del repositorio lleva la dirección
pública de Supabase. Para mirar y hacer clic, siempre sin nube (la línea de arriba, `dev-sin-nube` en
`.claude/launch.json`) o contra el servidor local (`supabase-local` + `dev-local`).
`npx tsx scripts/probar-tablas.ts` **sin** `--local` también va contra el servidor real.

## 7. Trabajar y entregar

- Un encargo autoriza a editar, probar, hacer commits en una rama y abrir el PR. No preguntes lo que puedas deducir ni pares
  entre partes: si son varias, termina una y sigue con la siguiente. Pregunta solo si la respuesta cambia el objetivo.
- «Sigue» o «continúa», sin más: lo primero sin marcar de `docs/HOJA-DE-RUTA.md`, mirando antes en el código si ya está hecho.
- **Nunca en `main`.** `main` se publica sola y los jugadores lo ven al momento. **Fusionar necesita el sí de la dueña**;
  uno puede cubrir un encargo entero si lo dice así.
- **Vercel solo publica `main`: las ramas no sacan vista previa** (`vercel.json`), para no gastar el cupo diario gratuito.
  Decidido por la dueña el 2026-12-25; no se vuelve a encender sin su sí. Se prueba en local, no con enlaces de Vercel.
- **También necesitan su sí, para ese paso concreto:** aplicar SQL en Supabase, tocar una campaña real, borrar datos o ramas,
  y publicar en Discord algo que no esté ya en `main`.
- Commits en español; la primera línea dice qué cambia para la mesa. Un PR por parte que funcione sola.
- Antes de subir, trae `main` con merge (no rebase) y resuelve. No fuerces ni reescribas ramas de otros.
- **El repositorio es público.** Ni secretos, ni códigos de campaña (quien tiene el código entra), ni correos, ni rutas
  personales, ni capturas donde salga algo de eso. Los secretos van en `.env.local`.

**Terminado** quiere decir todo esto, y lo que falte se dice:

- [ ] Prueba nueva del dominio, `npm test`, tipos y build en verde. No se silencia ni se salta una prueba para que pase.
- [ ] Funciona en 2014 y en 2024, y con un personaje guardado de antes.
- [ ] Visto en el navegador sin nube, como DM **y** como jugador, sin errores en la consola.
- [ ] Novedad para los jugadores en `src/ui/novedades/AAAA-MM-DD-HHMM.ts` (su `LEEME.md`; nunca en `novedades.ts`).
- [ ] Diario al día: `docs/hoja-de-ruta/ESTADO-MESA.md` o `ESTADO-COFRE.md`, y la fase en `docs/HOJA-DE-RUTA.md`.
- [ ] Texto corto y captura para el canal #updates de Discord: se publica al fusionar, no antes.
- [ ] Si has movido o creado un módulo, o cambiado una costumbre: `docs/ARQUITECTURA.md`, la regla de su zona o la skill.

El paso a paso está en la skill `entregar`.

## 8. Hablar con la dueña

En español, corto y sin relleno: primero lo que falla o el resultado, luego lo que tiene que hacer. Cuéntalo por lo que se ve
en la mesa, no por archivos. Si su planteamiento parte de un error, dilo antes de hacerlo. Separa lo comprobado de lo
supuesto, y no digas «todo automatizado» ni «arreglado» sin haberlo medido.

## 9. Descartado: no proponer

Reglas de BG3 · ventana de combate · voz y vídeo · música en la web (se quitó el 2026-12-25) · traducir los textos de 5etools · tirar los dados en el servidor (se confía
entre amigos) · punteros de los demás en vivo (la web iba peor) · hexágonos, pisos y generador de mapas mientras nadie los
pida · días de la semana, lunas y recordatorios en el calendario.

## 10. Dónde está cada cosa

| Para | Lee |
|---|---|
| Qué toca ahora y qué falta | `docs/HOJA-DE-RUTA.md` |
| Módulos, sincronización y recetas de código | `docs/ARQUITECTURA.md` |
| Reglas de una zona, antes de tocarla | `.claude/rules/`: `dominio`, `contenido`, `interfaz`, `mesa`, `servidor` |
| Qué se hizo y dónde, por fechas | `docs/hoja-de-ruta/ESTADO-MESA.md`, `ESTADO-COFRE.md` (lo más nuevo arriba; busca con grep) |
| Por qué se decidió algo | `DECISIONES.md`, `docs/vtt/DECISIONES-TABLERO.md` |
| Diseño de una pantalla | `diseno/*.dc.html` |
| Historia, sin valor de instrucción | `docs/archivo/` |

**Mantén esto vivo.** Cuando la dueña decida algo que valga para siempre, cámbialo aquí o en la regla de su zona, en el mismo
PR: una regla, un solo sitio. Lo que caduque se borra. Este archivo no pasa de 200 líneas. `src/instrucciones.test.ts` avisa si estos
documentos nombran algo que ya no existe o si falta un módulo en el índice; lo que dicen, lo compruebas tú.
