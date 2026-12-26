# Matriz del tablero (Mesa) · auditoría jugable 2026-12-26

Campaña de prueba «Prueba Pocahontas» en el Supabase de mentira local (PGlite), con el Máster y cinco jugadoras
(Blancanieves, Aurora y Bella: clérigas 2024; Cenicienta y Ariel: artífices 2014), cada una en su navegador.
Recorridos en `e2e/auditoria/t*.ts` (t1 mapas, t3 visión, t4 criaturas, t5/t6 combate, t7 música, t8 herramientas y
atajos, t10 herramientas del Máster). Pantalla 1920×1080 salvo donde se dice 1366×768.

**Estado:** *Probado* = ejecutado desde su flujo normal en la web, con las personas indicadas. *No probado* = no dio
tiempo o no se llegó. *Bloqueado* = no se puede comprobar aquí, y por qué.

## Mapas y escenas

| Función | Rol | Dónde | Qué debe ocurrir | Condición | Estado |
|---|---|---|---|---|---|
| Soltar una imagen sobre el tablero | DM | arrastrar archivo a `.mesa-tv-mapa` | Se guarda en Recursos y abre «Escena nueva» | imagen | Probado (t1: dos mapas generados) |
| Crear escena (a la vista / preparada) | DM | diálogo «Escena nueva» | Se crea; la preparada no llega a los jugadores | — | Probado (t1: «Castillo de Bestia» preparada no aparece en el navegador de las jugadoras) |
| Llevar al grupo | DM | «Escenas» › ⋯ › «Llevar al grupo aquí» | Las jugadoras cambian de escena con el cartel «El Máster os lleva a…» | — | Probado (t1, t3: DM + 3 jugadoras) |
| Mirar otra escena sin mover al grupo / «Volver con el grupo» | DM | clic en la escena / cinta | Solo el DM la ve | — | Probado (t1) |
| Llevar a los marcados / retirar de aquí | DM | menú de la escena | Solo los marcados cambian | — | No probado |
| Duplicar / borrar / cambiar mapa de una escena | DM | menú de la escena | — | — | No probado |
| Escena principal automática | DM | al abrir la Mesa | Existe sin hacer nada | campaña nueva | Probado (t0) |
| Mapa que no carga (Reintentar) | ambos | aviso | — | fallo de red | No probado (ya lo cubre `e2e/mesa-mapa-caido`) |

## Cámara, zoom y cuadrícula

| Función | Rol | Dónde | Qué debe ocurrir | Condición | Estado |
|---|---|---|---|---|---|
| Zoom con la rueda | ambos | rueda | Solo local | — | Probado (t10: Bella 64→157 px) |
| Mover el mapa (V, Espacio) | ambos | tecla V / botón | Herramienta «Mover el mapa» | — | Probado (t8, solo el cambio de herramienta) |
| «Seguid mi cámara» | DM | tira | Las jugadoras ven el mismo encuadre | — | Probado (t10: Bella pasa al zoom del DM) |
| Señal Alt+clic | ambos | Alt+clic | Los demás ven la señal | — | No probado (no localicé el elemento de la señal en el DOM) |
| Encuadre inicial en el propio personaje | jugador | al entrar | — | — | Probado (capturas de t3) |
| Cuadrícula de la escena / alinear | DM | engranaje de la escena | — | — | No probado |
| Mostrar u ocultar cuadrícula, pantalla completa | ambos | «Vista del mapa» | Local | — | No probado |

## Fichas

| Función | Rol | Dónde | Qué debe ocurrir | Condición | Estado |
|---|---|---|---|---|---|
| Poner personajes desde «El grupo» | DM | arrastrar desde el panel | Aparecen para todos | — | Probado (t1: cinco fichas, DM + 2 jugadoras las ven) |
| Seleccionar y mover arrastrando | ambos | arrastre | Se mueve para todos; ruta | — | Probado (t3, t8) |
| Mover con flechas | ambos | flechas | Igual que arrastrar | selección | Probado (t3, t4, t6) |
| Jugadora mueve solo lo suyo / no cruza muros | jugador | arrastre | «hay un muro en medio» y no se mueve | muro | Probado (t8) |
| Parar el movimiento | DM | tira | Jugadoras no mueven; aviso; al quitarlo vuelven a mover | — | Probado (t10) |
| Esconder/enseñar (H) | DM | tecla H | Lo escondido no llega a las jugadoras | — | Probado (t4: «Wolf» no llega por HTTP ni tiempo real) |
| Quitar del mapa (Supr) | DM | Supr | Desaparece para todos; sin confirmación | — | Probado (t4, t6) — ver duda D-2 |
| Duplicar (Alt+arrastrar), asas de tamaño y giro, bloquear, altura | DM | menú / asas | — | — | No probado |
| Objetivo (T) | ambos | T | — | — | No probado |
| Token en grande (Mayús+Z) | DM | — | — | — | No probado |
| Daño/cura a mano | DM | clic derecho › Daño/Curar | Cambia PV; jugadoras no ven PV del enemigo | — | Probado (t6: 999 de daño → calavera para todos; jugadoras sin cifras) |

## Medir y áreas

| Función | Rol | Dónde | Qué debe ocurrir | Condición | Estado |
|---|---|---|---|---|---|
| Regla (M) | ambos | M + arrastre | Los demás ven la medida en vivo; desaparece al soltar | — | Probado (t8, 1920 y 1366: «30 pies» en DM y Ariel) |
| Círculo / cuadrado / cono / haz | ambos | paleta «Medir» | Plantilla y medida compartidas | — | Probado solo el círculo (t8: «Círculo de 20 pies de radio» en los dos) |
| Área de conjuro al lanzar | ambos | barra | — | — | No probado |

## Dibujo, figuras, terreno, sombra

| Función | Rol | Dónde | Estado |
|---|---|---|---|
| Figuras (G) | DM | paleta «Figuras» | No probado |
| Terreno difícil / pintar sombra | DM | pinceles | No probado |

## Muros y puertas

| Función | Rol | Dónde | Qué debe ocurrir | Estado |
|---|---|---|---|---|
| Dibujar muro (W) | DM | «Muros y luces» › Muros | Bloquea el paso a la jugadora | Probado (t8) |
| Quitar todos los muros | DM | paleta | — | Probado (t8) |
| Puertas abrir/cerrar | ambos | `.mm-puerta` | — | No probado (cubierto por `e2e/mesa-vision`) |

## Niebla manual

| Función | Rol | Dónde | Qué debe ocurrir | Estado |
|---|---|---|---|---|
| Tapar todo / Destapar rectángulo / Destapar todo | DM | N + paleta | La jugadora solo ve lo destapado y sus fichas | Probado (t8, 1920 y 1366; se mantiene al recargar) |
| Polígono, círculo, pincel, `[` `]` | DM | paleta | — | No probado |
| Ver como jugador | DM | tira / paleta | — | Probado solo que el botón responde (t10) |

## Oscuridad, visión, luz y antorcha

| Función | Rol | Dónde | Qué debe ocurrir | Condición | Estado |
|---|---|---|---|---|---|
| Encender la visión | DM | «Vista del mapa» › «Cada jugador ve…» | Cada jugadora ve lo que ven sus fichas | — | Probado (t3) — ver duda D-1 |
| Luz de la escena: día / oscuridad | DM | radios | De noche, sin luz, no ven a las demás | visión | Probado (t3, t4) |
| Lámpara/antorcha en la mano | jugador | circulito del token | Se pone encendida; todos ven a quien la lleva y lo que alumbra | luz en el inventario | Probado (t3: lámpara de Blancanieves) |
| Antorcha con arma a dos manos | jugador | idem | «Greatclub ocupa las dos manos» | — | Probado (t3) — ver duda D-4 |
| Apagar la luz | jugador | menú del circulito | Deja de alumbrar; lo explorado se queda velado | — | Probado (t3) |
| Encender en combate (coste acción / adicional) | jugador | menú | — | combate | No probado |
| Lo explorado: se queda al moverse | jugador | — | Crece al andar con luz | visión | Probado (t3: 253→308→319 casillas) |
| Lo explorado al cambiar de escena y volver | todos | — | Se recupera | visión | Probado (t3) |
| Lo explorado al recargar | todos | — | Se recupera | visión | Probado (t3) |
| Lo explorado en otro dispositivo | jugador | — | Vuelve desde el personaje | visión | Probado (t3: se borró el localStorage y volvió de la campaña) |
| Borrar lo explorado | DM | panel | Empieza de cero | visión | Probado (t3) |
| Visión compartida | DM | switch | — | visión | No probado |
| Luces del mapa | DM | «Muros y luces» › Luces | — | — | No probado (cubierto por `e2e/mesa-vision`) |
| Visión en la oscuridad (gris) | jugador | — | — | raza con visión | Bloqueado: ninguna de las cinco tiene visión en la oscuridad (humanas) |

## Música

| Función | Rol | Dónde | Qué debe ocurrir | Estado |
|---|---|---|---|---|
| Lista nueva y añadir enlaces | DM | «Música de la mesa» | — | Probado (t7) |
| Poner, pausar, seguir, siguiente, parar | DM | panel | Todas ven «Sonando ahora» / «En pausa» / nada | Probado (t7: Ariel y Bella siguen cada cambio) |
| Botón para la jugadora solo si suena algo | jugador | tira | — | Probado (t7) |
| Volumen propio | ambos | «Mi volumen» | Solo en su navegador | Probado (t7: Ariel 25, DM sin tocar) |
| Incorporación tarde / recarga | jugador | — | Ve lo que suena | Probado (t7: Cenicienta tarde y Bella al recargar) |
| Sonido real y segundo exacto | ambos | — | — | Bloqueado: sin salida a YouTube en este PC (se cortó a propósito); solo se comprobó el estado |
| Música por escena y de combate | DM | selectores | — | No probado |

## Criaturas

| Función | Rol | Dónde | Qué debe ocurrir | Estado |
|---|---|---|---|---|
| Traer del compendio y poner varias | DM | «Criaturas» › buscar › «Al mapa» › «Una más» | — | Probado (t4: 3 goblins) |
| Entran escondidas | DM | casilla | No llegan a las jugadoras | Probado (t4) |
| Nombre desconocido | todos | — | Las jugadoras ven «Criatura desconocida N»; el nombre real no llega | Probado (t4: ni «Goblin» ni «Wolf» en lo recibido) |
| Bloque de la criatura / taller / encuentros preparados / PNJ | DM | — | — | No probado |
| Barra de la criatura (ataque) | DM | elegir la criatura | Misma barra que un personaje | Probado (t6: Bite del lobo con ventaja por Pack Tactics, salvación de FUE CD 11 pendiente) |

## Combate

| Función | Rol | Dónde | Qué debe ocurrir | Condición | Estado |
|---|---|---|---|---|---|
| Al combate (Ctrl+A, C) | DM | teclas | Cinta para todos | — | Probado (t5) |
| Tirar iniciativa (jugadora) | jugador | botón encima de la barra | Entra su puesto | combate | Probado (t5) — fallo F-1 corregido |
| Varias jugadoras a la vez | jugador | idem | Entran todas | combate | Probado tras el arreglo (t6 «i»: cinco a la vez) |
| Tirar criaturas, Empezar | DM | cinta | — | — | Probado (t5) |
| Ataque a distancia apuntando en el mapa | jugador | barra → clic en la criatura | Desventaja si hay un enemigo a 5 pies; «¿Impacta?» → daño → el DM lo aplica | turno | Probado (t6: Ariel) |
| Daño aplicado por el DM (D) | DM | tarjeta | — | — | Probado (t6) |
| Terminar mi turno / Avanzar el turno | ambos | botones | — | — | Probado (t6) |
| Recargar en su turno | jugador | F5 | Sigue su turno, con el movimiento gastado | — | Probado (t6: Bella, «10 de 20 pies» antes y después) |
| Refuerzo a mitad («Entran en el combate») | DM | poner criatura | Entra en la cinta para tirar | — | Probado (t6) |
| Retirar a mitad (Supr) | DM | Supr | — | — | Probado (t6) — ver duda D-2 |
| El Máster corrige (Ctrl+Z) | DM | Ctrl+Z | Deshace lo último | — | Probado (t6: daño de 1 al lobo deshecho) |
| Derrota (0 PV) | DM | daño | Calavera para todos | — | Probado (t6) |
| «No quedan enemigos» y terminar | DM | aviso / cinta | — | — | Probado: el aviso no sale si hay una criatura retirada del mapa (D-2); «Terminar el combate» sí |
| Fuera de turno: mover y atacar | jugador | — | — | combate | Probado (t6 «j»): se puede — ver duda D-3 |
| Reacciones, ataques de oportunidad, salvaciones de muerte, estados | ambos | — | — | — | No probado (cubiertos por `e2e/mesa-oportunidad`, `mesa-reacciones`) |

## Atajos de teclado

| Tecla | Rol | Estado |
|---|---|---|
| M, V, Esc | ambos | Probado (t8) |
| N, W (DM) | DM | Probado (t8) |
| N, W para la jugadora no abren nada | jugador | Probado (t8) |
| ?, Ctrl+K | ambos | Probado (t8) |
| Flechas, Ctrl+A, C, H, Supr | DM | Probado (t4, t5, t6) |
| D (lo que toca) | ambos | Probado (t6) |
| Intro / Mayús+Intro, F, T, P, Retroceso, Mayús+Z, `[` `]`, Ctrl+Y, 1-0 de la barra | — | No probado |

## Otros

| Función | Estado |
|---|---|
| Botín y tiendas en el mapa | No probado (lo audita la persona de economía) |
| Pantallas del Máster encima del tablero | No probado |
| 1366×768 | Probado t8 entero (medir, niebla, atajos, muros): sin solapes en las capturas |
