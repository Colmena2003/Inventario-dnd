# Auditoría jugable · 2026-12-26

Campaña de varias sesiones con el Máster y cinco jugadoras, cada una en su navegador (contexto de Playwright con su
sesión), contra el Supabase de mentira de este PC (`scripts/supabase-local`, PGlite). Ningún dato real: campañas
«Prueba Pocahontas», «Prueba Rapunzel N», «Prueba Mulán», «Prueba Moana» y «Prueba Tiana». Rama `cofre/auditoria-jugable`.

| Documento | Qué tiene |
|---|---|
| `matriz-economia.md`, `registro-economia.md` | Inventario, monedas, tiendas, trueques, peticiones, cofres (F1–F6) |
| `matriz-tablero.md`, `registro-tablero.md` | Mapas, niebla, visión, luz, criaturas, combate, música, atajos (F-1) |
| `matriz-visual.md`, `registro-visual.md` | Pantallas del Cofre a 1920×1080 y 1366×768, teclado, textos, espectador |
| Este archivo | Continuidad entre sesiones, multijugador, rendimiento y lo que queda por decidir |

«Probado» en las matrices = ejecutado desde su flujo normal en la web.

## Recorridos y cómo repetirlos

Servidor local y web construida apuntando a él (puertos libres a elegir), y luego:

```bash
AUD_SB=54341 AUD_WEB=5241 AUD_DATOS=<carpeta fuera del repo> npx tsx e2e/auditoria/s1-preparar.ts      # sesión 1
AUD_SB=54341 AUD_WEB=5241 AUD_DATOS=<…> npx tsx e2e/auditoria/s23-continuidad.ts 2                      # sesión 2
AUD_SB=54341 AUD_WEB=5241 AUD_DATOS=<…> npx tsx e2e/auditoria/s23-continuidad.ts 3                      # sesión 3
AUD_SB=54341 AUD_WEB=5241 AUD_DATOS=<…> npx tsx e2e/auditoria/medir.ts 1|3|5|dos <etiqueta>             # tiempos
AUD_SB=54341 AUD_WEB=5241 AUD_DATOS=<…> npx tsx e2e/auditoria/memoria.ts                                # memoria
```

Los recorridos de cada área (`eco-*.ts`, `t*.ts`, `v*.ts`) parten de la campaña que deja `s1-preparar.ts`.

## Continuidad y multijugador (coordinación)

| Recorrido | Resultado |
|---|---|
| Sesión 1: el Máster crea la campaña desde la pantalla (asistente de 3 pasos), cinco jugadoras entran con el código y se crean personaje con el asistente (2014 y 2024 mezclados) | Bien |
| Cerrar los seis navegadores y volver (sesiones 2 y 3) | Cada una recupera su personaje; vuelven por la pantalla de campañas (a propósito) |
| Mensajes de la sesión anterior, mensajes cruzados y cinco a la vez | Bien (los cinco llegan en ~0,2 s) |
| Recargar en mitad de la Mesa | Vuelve a la Mesa |
| Desconexión: mensaje escrito sin red | Aviso «sin red»; llega al volver la red (~3,5 s) y sigue en la sesión 3 |
| Volver desde otro navegador (sin la sesión) | **Fallaba** (todos «Libre», luego «ya lo lleva otro» sin petición). Corregido: `Dialogos.tsx`, e2e `otro-navegador.e2e.ts` |
| Dos jugadoras tiran la iniciativa a la vez | **Se perdía una**. Corregido (registro-tablero F-1). Con las cinco a la vez (`ini5.ts`, 3 repeticiones), las seis pantallas tienen las cinco en 2,4–3,6 s; con la máquina muy cargada (las e2e a la vez) tardaron más de 12 s, sin perder ninguna en el servidor |
| Dos compran el último objeto / cogen lo mismo | Una sola operación, aviso claro (registro-economía F4, F5) |

Observaciones sin cambiar: al Máster le sale el sello «Te han invitado» en su propia campaña si entra por un enlace con
código; las peticiones de personaje de un navegador que ya no existe se quedan hasta que alguien las conteste; el 401 de
la consola al entrar es la sonda intencionada de `asegurarSesion`, y el 400 al coger un personaje libre desde un
navegador nuevo es la petición que el servidor contesta «no tiene dueño» antes de cogerlo (`pedirOCoger`).

## Rendimiento

**Entorno:** un solo PC (20 hilos, 31 GB), Linux, Chromium 1255 de Playwright sin pantalla. Sin tarjeta gráfica: el
lienzo y los dados 3D se dibujan por software (SwiftShader), y todos los navegadores comparten el procesador. Red local
sin limitar. Servidor: el Supabase de mentira (una sola base PGlite con un cerrojo: atiende las peticiones de una en una).
**Campaña:** la misma para todas las mediciones (`e2e/auditoria/copia.ts`): 5 personajes, escena ligera «Claro» (solo
cuadrícula) y escena cargada «Mazmorra» (mapa de 2800×2100, 60 muros, 8 luces, oscuridad con visión, niebla, 20 lobos).
**Guion** (`medir.ts`): entrar, abrir la Mesa, 5 movimientos del Máster, 3 rondas en las que cada jugadora mueve su ficha
mientras el Máster tapa la niebla y lleva al grupo a la Mazmorra y vuelve, una tirada por jugadora y una recarga.
Dos repeticiones por configuración; cifras en mediana (rango). Sin percentiles: pocas muestras.

El proyecto no tiene objetivos de latencia escritos; sí uno de fluidez («60 fps con 100 fichas y un mapa de 8000 px»,
`.claude/rules/mesa.md`), que no se ha medido aquí. Referencia propia, no del proyecto: que lo que hace uno se vea en las
demás pantallas en menos de 1 s.

| Lo que tarda en verse (ms) | 1 jugadora | 3 jugadoras | 5 jugadoras | Dos partidas: la de 5 | Dos partidas: la de 3 |
|---|---|---|---|---|---|
| Entrar con el código y elegir personaje | 900–1240 | 1740–1870 | 2510–2590 | 2040–2920 | 2030–3870 |
| Abrir la Mesa | 390–420 | 710–740 | 1100–1220 | 690–2050 | 830–1160 |
| Movimiento del Máster en otra pantalla | 225 | 240 | 270 | 430–580 | 360–420 |
| Movimiento de una jugadora en la del Máster | 330–375 | 350–470 | 850–870 | 1080–1880 | 1580–2730 |
| Cambio de mapa (al cargado) en las jugadoras | 700–1080 | 2140–2260 | 3390–3490 | 4290–4520 | 2270–2640 |
| Tirada en el registro del Máster (dados 3D) | 265 | 220–1220 | 4510–5540 | 4670–6380 | 2420–5300 |
| Tirada, con los dados en «solo resultado» | 440 | 340 | 530–730 | 670 | 700 |
| Recargar y volver a la Mesa | 1390–1880 | 2390–2540 | 2650–8550 | 2790–7900 | 3130–7870 |

(Los movimientos incluyen el propio arrastre, unos 200 ms.)

**Lectura:**
- La red y el servidor no son el cuello de botella: el aviso de un cambio llega a las demás en 0,3–0,5 s y bajar los datos
  cuesta 5–12 ms. Lo que crece con las jugadoras es el trabajo de cada navegador, que aquí comparten un solo procesador.
- **Cambio al mapa cargado:** cada navegador se bloquea 0,4–0,7 s preparándolo estando solo; con seis a la vez en este PC,
  2–4 s. En partida real cada jugadora tiene su ordenador, así que lo esperable se parece más a la columna de 1. Esos
  0,4–0,7 s sí son de la web (propuesta abajo).
- **Tiradas:** la tirada se apunta cuando los dados 3D se paran (a propósito, para no destripar el resultado). Con seis
  navegadores dibujando dados por software, la animación se alarga a varios segundos; con «solo resultado», 0,3–0,7 s.
- **Dos partidas a la vez** (10 navegadores en el PC): todo empeora 1,5–3 veces, sin errores nuevos ni datos perdidos.
  La degradación aparece ya con una partida de 5 + Máster (6 navegadores) y es reproducible en las dos repeticiones.
- **Peso:** cada persona baja unos 3,4 MB (Máster) y 2,8–3,1 MB (jugadora) en total; la portada se pinta en ~0,4 s y,
  con caché, se recarga en ~0,1 s. Lo más pesado del inicio es `reglas-*.js` (1,5 MB sin comprimir) y el CSS (0,7 MB).
  La presentación de 3,2 s al abrir la web es a propósito (se salta con una tecla). Sin descargas fallidas propias (las
  fuentes de Google se cortan al cerrar la página).

**Memoria tras 30 cambios de mapa (Máster + 1 jugadora, después de recoger basura) — antes y después del arreglo:**

| | Antes | Después |
|---|---|---|
| Jugadora | 19 → 82 MB, sin parar de crecer | 24 → 30 MB, estable |
| Máster | 19 → 58 MB | 24 → 34 MB (≈0,2 MB por cambio) |

Causa: `contenedor.destroy({ children: true })` en `src/tablero/Lienzo.ts` no liberaba el contexto de los Graphics
(PixiJS 8): +80 contextos y +34 búferes de GPU por cambio. Arreglado con `context: true`; lo vigila
`src/tablero/fugas.test.ts`.

## Pendiente y propuestas

- **Servidor (necesita SQL y permiso):** `aplicar_accion` mira el permiso antes que el choque de versiones (causa de
  F-1; el navegador ya lo resuelve repitiendo). La escritura de campos ajenos con «monedas» se deja sin proteger (decisión).
- **Rendimiento:** los 0,4–0,7 s que se bloquea un navegador al abrir un mapa con visión, muros y luces; y el ~0,2 MB por
  cambio de mapa que aún crece en el navegador del Máster.
- **Ficha del espectador:** sigue viendo Daño, Curar, descansos y añadir condiciones (avisa al pulsar). Propuesto.
- Dudas de diseño: **resueltas por la dueña el mismo día** (ver `DECISIONES.md`, «Tras la auditoría jugable»). Hechas:
  quitar del mapa saca del combate (D-2), luz antes de encender la visión (D-1), antorcha con arma a dos manos (D-4),
  «Recuperar» y «+» de monedas solo del Máster (D1), raciones = comida de 4 (D3), registro cerrado al cargar y con Escape.
  Se quedan como están: mover fuera del turno (D-3), saciedad de otras (D2), «Homebrew», y no se protege en el servidor
  la escritura de campos ajenos con «monedas». Sin decidir: arcos y ballestas con una antorcha en la mano (hoy disparan).
- **Bloqueado:** sonido real de la música (sin salida a YouTube; se comprobó el estado de cada pantalla); segundo
  navegador de otra familia (Firefox del sistema no sirve a Playwright: el contraste se hizo con Google Chrome); visión
  en la oscuridad (las cinco personajes eran humanas).
