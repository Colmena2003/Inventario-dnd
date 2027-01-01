# Matriz de la mazmorra · auditoría jugable, 3ª vuelta (2027-01)

Campaña **«Prueba Moana»** en el Supabase de mentira local **compartido** con «Prueba Rapunzel» (ciudad) y «Prueba Mulán»
(viaje), que se jugaban a la vez. Web común de la rama `cofre/auditoria-2`; los arreglos se comprobaron con una web propia
de la rama `cofre/aud3-moana` contra el mismo servidor. Máster y cinco jugadoras, cada una en su navegador
(`e2e/auditoria/m-mando.ts`: los seis abiertos, pasos por HTTP y espía de la red de cada jugadora). Pantalla 1920×1080.

Personajes creados **desde la web** con «Paso a paso» (2024) y subidos de nivel con «Subir de nivel»:

| Jugadora | Personaje | Creado a | Subido a |
|---|---|---|---|
| Moana | Bárbara orca (Soldier), Path of the Berserker | 4 | 5 |
| Raya | Paladina enana (Guard), Oath of Devotion | 4 | 5 |
| Elena | Druida elfa del bosque (Hermit), Circle of the Moon; dote War Caster al subir | 3 | 4 |
| Tiana | Hechicera mediana (Criminal), Draconic Sorcery | 4 | 5 |
| Vaiana | Exploradora aasimar (Farmer), Hunter (subclase elegida al subir) | 2 | 3 |

Escena «Mazmorra de Te Kā» (48×32 casillas de 5 pies): Entrada, pasillo, Sala de huesos, pasillo, Cripta y Tesoro; muros,
puerta normal, puerta con llave y puerta secreta; dos antorchas y una vela; oscuridad; terreno difícil en la Sala de huesos.
Criaturas de 2024 del compendio: Skeleton ×3, Zombie ×2, Ghoul (emboscada), Ogre Zombie (Grande), Shadow ×2 (resistencias),
Cultist Fanatic (lanzadora). Dos sesiones con cierre de los seis navegadores entre medias.

**Estado:** *Probado* = hecho desde la web con los roles dichos. *No probado* = no dio tiempo. *Bloqueado* = no se puede
aquí, y por qué. Capturas (mN-…, vN-…) fuera del repositorio, en `auditoria-capturas/2027-01-mazmorra/` del PC.
Fallos y observaciones: `registro.md` (F-n, O-n, D-n).

## Preparación

| Función | Rol | Qué debe ocurrir | Estado |
|---|---|---|---|
| Crear la campaña desde el asistente | DM | Sale el código y la campaña | Probado. Sale en 2014 por defecto: el Máster la pasa a 2024 en Configuración de la partida (el arnés no pulsaba 2024; arreglado en `arnes.ts`) |
| Creador 2024 de bárbara, paladina, druida, hechicera y exploradora a nivel 2-4 | jugadoras | Todas sus decisiones (habilidades, maestrías, estilo, subclase, mejora, conjuros, equipo) y «Todo decidido» | Probado. PV, CA e iniciativa cuadran (Defense, Draconic Resilience, Alert, Tough, Dwarven Toughness). O-1 (paladina: pestaña Trucos vacía) |
| Subir de nivel desde la ficha | jugadoras | Extra Attack, Fast Movement, conjuros nuevos (Fireball, Counterspell, Lesser Restoration), dote (War Caster +1 SAB), subclase al subir (Hunter, Colossus Slayer) | Probado; PV medios correctos (+10, +8, +7, +8, +10) |
| Apagar «Carga variante» | DM | Velocidad sin la regla variante del peso | Probado (Vaiana 10 → 30 pies) |
| Cuadrícula de la escena a 50 px | DM | Casillas alineadas con el mapa | Probado |
| Muros, puertas normal/llave/secreta | DM | Paran paso y vista; la secreta es muro para las jugadoras | Probado (m15, m16). O-2 (arrastrar una puerta nueva desde el extremo de un muro convierte el muro) |
| Luces y oscuridad | DM | Solo se ve con luz o visión en la oscuridad | Probado (m17). La mediana sin visión solo se ve a sí misma hasta encender la antorcha |
| Terreno difícil | DM | La ruta cuenta el doble | Probado: «40 pies · te pasas 10 · 20 de terreno difícil» |
| Criaturas escondidas y desconocidas | DM / jugadoras | Las jugadoras no reciben nada de las escondidas; las desconocidas salen como «Criatura desconocida N» | Probado; ver Aislamiento |
| Secretos `SECRETO-MOANA-…` | DM | Notas del DM de la criatura, escena preparada, cofre escondido con objeto creado y nota del Máster: nada llega a las jugadoras | Probado; el objeto llega solo después de enseñar el cofre (correcto) |

## Exploración

| Función | Rol | Qué debe ocurrir | Estado |
|---|---|---|---|
| Antorcha en la mano libre | jugadora | Luz 20/40 que mueve con ella | Probado (m32). O-3 (no se consume: sigue encendida tras un descanso largo) |
| Abrir/cerrar puerta normal | jugadora | Todos la ven abierta | Probado |
| Puerta con llave | jugadora / DM | La jugadora no la abre; el Máster sí, y se ve | **F-4 corregido** (antes no se notaba si estaba abierta) |
| Buscar (Percepción) y puerta secreta | jugadora / DM | Tirada; el Máster la abre; se pasa al Tesoro | Probado (m64) |
| Ruta alrededor de muros | jugadora | Una línea recta que cruza un muro se rechaza («hay un muro en medio») | Probado (es de diseño: los puntos intermedios se dejan con clic derecho) |
| Cofre escondido, enseñarlo y abrirlo | DM / jugadoras | Todas ven la apertura; «Me lo quedo»; lo demás al alijo | Probado (m66) |
| Cerrar los seis navegadores y volver | todos | Misma escena, fichas, luces, cofre abierto | Probado (m63). Al volver se repite la apertura del último cofre |

## Combate 1 · Sala de huesos (3 Skeleton, 2 Zombie, Ghoul emboscado)

| Función | Rol | Qué debe ocurrir (texto oficial) | Estado |
|---|---|---|---|
| Meter en combate e iniciativa a la vez | DM + 5 | Las cinco tiradas llegan | Probado; tardan hasta 15 s en aparecer todas |
| Turno de una criatura escondida | DM | Las jugadoras no ven su turno | Probado |
| Rage 2024 | bárbara | +2 daño FUE, resistencia B/P/S | Probado: flecha de 9 → 4 («Resiste al perforante») |
| Reckless Attack | bárbara | Ventaja suya y contra ella | Probado |
| Crítico natural 20 y Savage Attacker | bárbara | Dados dobles; repetir una vez | Probado |
| Frenzy (Berserker 2024) | bárbara | «you deal extra damage to the first target you hit» con Reckless y Rage | Parcial: sale como casilla «+2d6 Frenzy» que hay que marcar (O-4) |
| Cleave, Sap, Slow (maestrías) | bárbara, paladina, exploradora | Efecto en la tarjeta | Probado |
| «¿Impacta un 17?» contra CA desconocida | jugadora | La jugadora confirma lo que dice el Máster | Probado (de diseño) |
| Propuesta de daño a criatura y visto bueno del DM | jugadora / DM | «Moana propone… · Aplicar» | Probado |
| Ventana «Aplicar daño» de la jugadora | jugadora | No debe enseñar PV de la criatura | **F-2 corregido** |
| Quickened/Twinned desde la barra | hechicera | — | **F-3 corregido** (gastaba puntos sin efecto) |
| Twinned con Ray of Frost (2024) | hechicera | Solo conjuros que suben objetivos con el nivel | Probado: no se ofrece (bien) |
| Quickened 2024 y otro conjuro de nivel | hechicera | «nor can you cast a level 1+ spell on this turn after modifying» | No probado |
| Bless (3 objetivos, concentración) | paladina | +1d4 a ataques y salvaciones | Probado: el 1d4 sale en la tirada |
| Paladin's Smite (Divine Smite gratis) +1d8 no muerto | paladina | 3d8 radiante | Probado (casilla a mano para no muerto) |
| Undead Fortitude 2024 | DM | CD 5 + daño salvo radiante o crítico | Probado: con radiante no tira; con cortante «cd 15: cae»; con daño del menú «cd 65» |
| Wild Shape Luna (oso pardo, VD 1) | druida | CA 13+SAB, PV temporales ×3, conserva sus PV | **F-1 corregido** (PV máximos y CON cambiaban) |
| Hunter's Mark (uso gratis), mover la marca, daño de fuerza | exploradora | +1d6 fuerza al impactar | Probado |
| Correr (Dash) | exploradora | 30 de 60 pies | Probado |
| Fireball sobre criaturas que la hechicera no ve | hechicera / DM | El área las incluye (la tira dice «0 dentro» para no delatarlas) y el DM tira las salvaciones | Probado (m56, m57) |
| Fin del combate | DM | «No quedan enemigos en pie · Terminar el combate» | Probado |

## Descansos y sesión 2

| Función | Rol | Qué debe ocurrir | Estado |
|---|---|---|---|
| Descanso corto con dado de golpe | jugadora | d12+3 | Probado (41 → 47) |
| Rage y Wild Shape recuperan un uso | bárbara, druida | 2024 | Probado. O-5 (la forma salvaje de 2 h se acaba con el descanso corto de 1 h) |
| Sorcerous Restoration | hechicera | Hasta la mitad del nivel en puntos | Probado desde la barra (3 → 5). O-6 (la ventana del descanso dice «Nada que recuperar») |
| Descanso largo | 5 jugadoras | Todo; se van los PV temporales | Probado |
| Hambre de la casa | jugadoras | Hambriento: desventaja en iniciativa y mitad de velocidad | Probado (de diseño, herramienta de la campaña). O-7 (la tarjeta de iniciativa no dice por qué la desventaja) |

## Combate 2 · Cripta (Ogre Zombie, Shadow ×2, Cultist Fanatic)

| Función | Rol | Qué debe ocurrir (texto oficial) | Estado |
|---|---|---|---|
| Esconder/enseñar con H y selección múltiple | DM | — | D-1: las fichas de las jugadoras quedaron escondidas y cada una dejó de ver la suya |
| Lanzadora del Máster: Hold Person | DM / bárbara | Salvación de SAB CD 12; paralizada; repite al final de su turno | Probado; se acaba al caer la lanzadora |
| Paralizada: ataques con ventaja y crítico a 5 pies | DM | Paralyzed 2024 | Probado: Slam del ogro «¡Crítico! · Ventaja (paralizado)», 4d8+4 |
| Paralizada o inconsciente: no actúa | bárbara / hechicera | «You can't take any action, Bonus Action, or Reaction» | **F-5 corregido** (la barra seguía encendida) |
| Shadow: Draining Swipe | DM | «the target's Strength score decreases by 1d4» | No automatizado (O-8): la FUE no baja ni hay botón |
| Moonbeam (área, concentración) sobre criatura Grande | druida / DM | 2d10 radiante, salvación de CON | Probado (m71) |
| Concentración con War Caster | druida | Ventaja en la salvación | Probado: «VENTAJA … mantiene Moonbeam» |
| Moonbeam sigue en forma salvaje | druida | «doesn't break your Concentration» | Probado |
| Caer a 0 PV y salvación de muerte | hechicera | Tarjeta «Salvación de muerte» | Probado (Éxito 1/3) |
| Healing Word a quien está a 0 | druida | 2d4+SAB, despierta | Probado (0 → 7) |
| Deshacer (Ctrl+Z) del Máster | DM | Vuelve la acción gastada | Probado |
| Botín al final | DM / jugadoras | Cofre herrado abierto para todos | Probado |

## Aislamiento entre campañas y secretos

| Comprobación | Estado |
|---|---|
| Ninguna respuesta del servidor ni mensaje del tiempo real de las cinco jugadoras contiene `SECRETO-RAPUNZEL`, `SECRETO-MULAN`, ni los nombres de los personajes de las otras campañas (Rapunzel, Pocahontas, Jasmine, Mulán, Mérida, Ariel, Bella) | Probado: **0** en ~9.600 respuestas y ~7.400 mensajes del tiempo real (unos 33 MB) en dos sesiones y tras cerrar y volver |
| Prueba de control del espía: el Máster escribe «Rapunzel» en el registro | Probado: lo detectan las cinco (el espía funciona) |
| `SECRETO-MOANA-criatura` (notas del DM), `-escena` (escena preparada), `-nota` (nota del Máster del cofre) | Probado: nunca llegan a las jugadoras |
| `SECRETO-MOANA-objeto` (cofre y objeto creados escondidos) | Probado: no llega hasta que el Máster enseña el cofre; después sí (correcto) |
| Nombres de las criaturas escondidas o desconocidas en la red de las jugadoras (Ghoul, Ogre Zombie, Shadow, Cultist) | Probado: nunca el nombre; el texto del ataque de la Shadow sí llega y la delata (D-2) |

## No probado

Monje (se eligió exploradora), Quickened + conjuro de nivel en el mismo turno (2024), preferencias de reacción, Counterspell
real, muerte por tres fallos, espectadora.
