# Matriz de reglas y combate en la Mesa · auditoría jugable, 2ª vuelta (2026-12-31)

Campaña de prueba «Prueba Jasmine» en el Supabase de mentira local (PGlite), abierta desde una copia
(`e2e/auditoria/c-copia.ts`) y jugada con el Máster y cuatro jugadoras a la vez, cada una en su navegador
(`e2e/auditoria/c-mando.ts` mantiene los cinco abiertos y recibe los pasos). Personajes de nivel 5 con los rasgos y
conjuros reales del compendio, mezclando ediciones: **Mulán** guerrera 2014, **Rapunzel** maga 2024, **Tiana** clériga
2014 y **Mérida** pícara 2024. Campaña en 2014. Criaturas traídas del compendio desde la pantalla: Goblin ×2, Skeleton,
Ogre y Mage. Escena «Patio» con una puerta, una cerrada con llave, una secreta y una luz. Pantalla 1920×1080.

**Estado:** *Probado* = hecho desde la web con los roles dichos. *No probado* = no dio tiempo. *Bloqueado* = no se puede
comprobar aquí, y por qué. Las capturas citadas (cN-…) se guardaron fuera del repositorio, en la carpeta
`auditoria-capturas/2026-12-31-combate/` del PC. Fallos: `registro-combate.md` (F-n).

## Reacciones

| Función | Rol | Qué debe ocurrir (texto oficial) | Estado |
|---|---|---|---|
| Uncanny Dodge (pícara 2024) contra un ataque de arco | DM ataca, jugadora responde | «halve the attack's damage against you (round down)»: aviso encima de la barra con «2 en vez de 5»; 15 s y se aplica solo | Probado (c3b): el aviso sale solo a Mérida; con «Nada» el daño entra entero |
| Ataque de oportunidad al alejarse | jugadora se mueve, DM responde | El Máster recibe «Mulán se te escapa · ataque de oportunidad · gasta su reacción» y tira | Probado (c7): 19 contra CA 19, 5 de daño, registro correcto |
| Shield contra un ataque de conjuro (Fire Bolt de un Mage) | DM ataca, jugadora responde | «+5 bonus to AC, including against the triggering attack» | Probado (c11): botón «Shield» en la tarjeta, CA 13 → 18, «Falla confirmado», gasta el espacio |
| Shield contra Magic Missile | ídem | «you take no damage from magic missile» (2014 y 2024) | **F-1 corregido** (c21 antes, c26 después) |
| Shield se ofrece al ser objetivo de Magic Missile | jugadora | El disparador («targeted by the magic missile spell») no está en el compendio local | No probado como fallo: sin texto que citar (ver registro, observación O-3) |
| Counterspell | jugadora | Sale el botón «Contrahechizo» en la tarjeta del conjuro del Mage | Probado que sale; no se pulsó |
| Preferencias de reacción (preguntar / sola / nunca) | jugadora | — | No probado |

## Salvaciones de muerte y 0 PV

| Función | Rol | Qué debe ocurrir | Estado |
|---|---|---|---|
| Caer a 0 PV | DM golpea | Inconsciente y derribada; la barra deja «Levantarse · 0 pies» | Probado (c13) |
| Daño estando a 0 | DM | Un fallo de salvación de muerte («If you take any damage while you have 0 hit points, you suffer a death saving throw failure», PHB; no está en el compendio local) | Probado: al empezar su turno, «0 éxitos, 1 fallo». El registro no lo dice (O-4) |
| Salvación de muerte en su turno, 20 natural | jugadora | Vuelve con 1 PV | Probado (c15): 1/38, derribada, «Levantarse · 15 pies» |
| Estabilizar (Spare the Dying) a 10 pies | jugadora | «You touch…»: alcance de toque | Probado: «Mérida está a 10 pies: Spare the Dying llega a 5» |
| Estabilizar a 5 pies | jugadora | Estable a 0 PV | Probado (c17) |
| Curar a quien está a 0 (Healing Word) | jugadora | Despierta con los PV curados | Probado: 0 → 7, sigue derribada |
| Crítico a 0 PV = dos fallos; 1 natural = dos fallos | — | — | No probado desde la web (cubierto en `automatizacion` con pruebas) |
| Ventaja/desventaja contra quien está a 0 y derribada | DM | Inconsciente da ventaja; derribado a más de 5 pies, desventaja: se anulan | Probado (c14): «Ventaja (inconsciente) · Desventaja (derribado) · se anulan» |

## Conjuros en combate

| Función | Rol | Qué debe ocurrir | Estado |
|---|---|---|---|
| Área (Fireball) sobre varias criaturas | jugadora 2024 + DM | Plantilla, «2 criaturas dentro», salvaciones pendientes del Máster, mitad al superar, daño con un botón | Probado (c4): 32 → 16 (supera) y 32 (falla); jugadoras sin PV exactos del enemigo |
| Gastar el espacio y la acción | jugadora | El espacio de nivel 3 baja; la barra se apaga | Probado (c4) |
| CD con objeto (+1 del bastón) | — | 8 + 3 + 4 + 1 = 16 | Probado |
| Concentración y su salvación al recibir daño | jugadora 2014 | CD 10 o la mitad; Bless suma 1d4 | Probado (c10): 19 (4 + 13 + 2) contra CD 10 |
| Hold Person: salvación, paralizado, repetir al acabar el turno | jugadora + DM | «At the end of each of its turns, the target repeats the save» | Probado; la tarjeta no decía «al acabar su turno» → **F-4 corregido** (c37) |
| Paralizado: no puede actuar | DM | Barra: «está incapacitado y no puede actuar» | Probado (c9) |
| Atacar a un paralizado a 5 pies | jugadora | Ventaja y crítico automático (también el Sneak Attack doblado) | Probado (c12): 2d8 + 6d6 + 5 = 37 |
| Conjuro de ataque de criatura (Fire Bolt del Mage) | DM | Tirada con la CA de la jugadora, «¿Impacta?», daño | Probado (c11, c14) |
| Magic Missile (dardos, auto-impacto) | jugadora y DM | 3d4+3; a nivel 2, 4 dardos; a nivel 3, 5 | Probado; nivel superior: «0/4 · 4d4+4», «0/5 · 5d4+5» |
| Bless a tres (1/3 → se lanza al tercero) | jugadora 2014 | +1d4 a ataques y salvaciones | Probado (c5, c6: 1d4 + 1d20 + 7) |
| Misty Step | jugadora 2024 | Lanzar y elegir destino | Probado |
| Conjuro de adicional y otro con espacio en el mismo turno (2014) | jugadora 2014 | Spare the Dying (truco de acción) + Healing Word (adicional) se permite | Probado |
| Ídem (2024): Misty Step + Magic Missile | jugadora 2024 | Regla «un espacio por turno» del PHB 2024: no está en el compendio | No se da por fallo (O-2) |
| Arcane Recovery tras el descanso corto | jugadora 2024 | Hasta 3 niveles (mitad de 5, hacia arriba), ninguno de 6+ | Probado (c28): I 1→2, II 1→2 |

## Condiciones y tiradas

| Función | Rol | Qué debe ocurrir | Estado |
|---|---|---|---|
| Poner condiciones desde el token | DM | Iconos en el token para todos | Probado (envenenado, invisible, derribado) |
| Derribado: ventaja a 5 pies contra él | DM / jugadora | «An attack roll against the creature has advantage if the attacker is within 5 feet» | Probado (ogro contra Mérida, Mérida contra el ogro) |
| Atacante invisible y derribado a la vez | jugadora | Ventaja (invisible) + desventaja (derribado) + ventaja (objetivo derribado) = tirada normal | La tirada sale normal (bien); la tarjeta solo explica la ventaja del objetivo (O-5) |
| Incapacitado / paralizado en la barra | DM | No actúa | Probado |
| Cegado, apresado, asustado, agarrado | — | — | No probado |

## Daño, defensas y PV

| Función | Rol | Qué debe ocurrir | Estado |
|---|---|---|---|
| Vulnerabilidad (Skeleton al contundente) | jugadora + DM | 4 → 8 | Probado |
| Resistencia del Brooch of Shielding a fuerza | — | «resistance to force damage» | **F-1 corregido** (faltaba; prueba de dominio) |
| PV temporales | DM (Cofre) | Se gastan antes; no se suman | Probado: 49 (8) → 5 de daño → (3) → 6 más → 46 |
| Daño a mano desde el token | DM | — | Probado |
| PV de enemigos para las jugadoras | jugadoras | Ni cifras ni CA | Probado (c4) |

## Economía de acción

| Función | Rol | Qué debe ocurrir | Estado |
|---|---|---|---|
| Acción, adicional, reacción y movimiento se gastan solos | jugadoras | Barra apagada, «(no te queda)» | Probado |
| Ataque extra (guerrera 5) | jugadora 2014 | Dos ataques por acción; el tercero avisa pero no bloquea («recordatorio, no barrera», `economia.ts`) | Probado: el tercero sale sin aviso visible (O-6) |
| Second Wind, Action Surge | jugadora 2014 | 1d10+5; una acción más | Probado (c19) |
| Movimiento por el espacio de un aliado (2014) | jugadora 2014 | «another creature's space is difficult terrain» (PHB 2014; no está en el compendio) | Probado: 4 casillas costaron 25 pies, como dice el código |
| Paralizado: 0 pies | DM | — | Probado |

## Mapa

| Función | Rol | Qué debe ocurrir | Estado |
|---|---|---|---|
| Puerta normal | jugadora | Se abre para todos | Probado |
| Puerta con llave | jugadora | «Está cerrada con llave» | Probado |
| Puerta secreta | DM / jugadora | La jugadora no la ve como puerta; el Máster la abre | Probado |
| Luces y visión en la oscuridad | DM + 4 jugadoras | Cada una ve lo de su luz, su visión y sus muros | Probado a grandes rasgos (c36): humanas y élfica/enana ven distinto; muros tapan |
| Encuentros preparados | DM | «Copiar del mapa», dificultad 2014 (1000/2000/3000/4400; 2800 × 2 = 5600, Mortal) y 2024 (2000/3000/4400), «Al mapa» | Probado (c33): salen desconocidas para las jugadoras |
| Objetivo con T | jugadora | Marca su objetivo; el arma ataca directo | Probado (solo lo ve ella) |
| Figuras (G) | DM | Las ven todas | Probado (c35) |
| Tamaño de criaturas ocultas o desconocidas | jugadoras | Un ogro Grande ocupa 10 pies también para ellas | **F-2 corregido** (c24 antes, c25 después) |
| Nombre real de una criatura desconocida | jugadoras | No llega | **F-3 corregido**: se colaba en la iniciativa del grupo (c32, c38) |

## Descansos

| Función | Rol | Qué debe ocurrir | Estado |
|---|---|---|---|
| Descanso corto (Cofre, toda la party) | DM | Dados de golpe + CON; vuelven Second Wind y Action Surge; acaban los efectos de 1 hora | Probado: Mérida 7 → 21 con 2d8+4 |
| Descanso largo | DM | Todos los PV, espacios, usos, la mitad de los dados de golpe, −1 agotamiento | Probado (c29) |
| Descanso desde la Mesa | DM | — | No existe botón en la Mesa: se hace en el Cofre (O-7) |

## Criaturas del Máster con la barra de un personaje

| Función | Estado |
|---|---|
| Armas (Shortsword, Shortbow, Greatclub) | Probado |
| Conjuros del Mage (Fire Bolt, Magic Missile, espacios por nivel) | Probado |
| Bloqueo por incapacitado | Probado |
| Barra que sigue al turno | Probado; si el Máster tenía otra ficha elegida, sale «Fuera de su turno · volver a …» |

## Bloqueos

- Tiempo real con más de cinco navegadores, Firefox y móvil: fuera de esta vuelta.
- Lo que depende de textos del PHB que no están en el compendio local (regla de un espacio por turno en 2024, daño a 0 PV,
  terreno difícil del espacio ajeno, disparador de Shield): se probó lo que hace la app, sin darlo por fallo.
