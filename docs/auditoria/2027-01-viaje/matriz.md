# Matriz del viaje · «Prueba Mulán» (3.ª vuelta, 2027-01)

Campaña 2014 (lo de la mesa) con personajes de las dos ediciones: Mulán y Ariel (clérigas 2024), Mérida (artífice 2014),
Bella (artífice 2014, llega en la 2.ª sesión) y Mérida de DunBroch (clériga 2024: Mérida cambia de personaje). Máster +
4 jugadoras, cada una en su navegador, contra el Supabase local compartido con «Prueba Moana» y «Prueba Rapunzel».
Dos sesiones con todos los navegadores cerrados entre medias y una desconexión en mitad de un combate.
Arnés: `e2e/auditoria/c-vivo.ts` (navegadores abiertos toda la partida) y `m1-preparar.ts`.

Estado: **bien** (funciona como debe) · **arreglado** (fallaba; corregido y vuelto a probar) · **duda** (decide la dueña)
· **visto** (ya estaba en una vuelta anterior o decidido) · **no probado**.

| Zona | Qué se hizo | Quién | Estado |
|---|---|---|---|
| Preparación | Campaña 2014 desde la pantalla; tres jugadoras entran con el código y se crean personaje (2024, 2014, 2024) | M + 3 J | bien |
| Atlas | El Máster sube un mapa y pone dos lugares y uno secreto (`SECRETO-MULAN-cueva del Huno`) | M | bien |
| Atlas | Las jugadoras ven los dos públicos y no el secreto en pantalla | J | bien |
| Atlas | Mulán pone su marca y la pasa a «confirmado»; Mérida, sobre la de otra o la del Máster: «solo la cambia quien la puso» | J | bien |
| Atlas | Los datos de la marca secreta llegan al navegador de las jugadoras | J | visto (decidido en ATLAS.md, pendiente de la dueña) |
| Reloj y calendario | El Máster elige Harptos y pone 18:30; las cuatro ven «1 de Hammer de 1492 DR · 18:30» | M + J | bien |
| Luz «Según la hora» | 18:30 de día, 19:30 penumbra, 20:30 oscuridad: el lobo lejano deja de verse para las humanas sin visión en la oscuridad | M + J | bien |
| Luz «Según la hora» | El panel decía «Día 1 · 18:30» con el calendario Harptos | M | arreglado (0da5537b) |
| Antorcha | Mérida se pone una antorcha y la enciende: las demás vuelven a ver el lobo a 35 pies | J | bien |
| Antorcha | Seguía encendida 10 horas después (descanso corto, largo, combate) | J | arreglado (ff883a71, aabd2837, c30f37e8) |
| Tablero | En el tablero no se ve la hora ni se puede pasar el tiempo ni descansar | M + J | duda D2 |
| Despensa | Raciones de 2014 y 2024 se comen (+4); reservas en días | J | bien |
| Descanso corto | Desde la Despensa por una jugadora: −1 de saciedad a todas, reloj +1 h, edición de la campaña (2014) | J | bien |
| Descanso largo | Reloj +8 h; acaban «Paso largo» (1 h) y «Visión en la oscuridad» (8 h); agotamiento 1 → 0; «Envenenado» sin duración sigue | M | bien |
| Descanso largo | Inspiración heroica (humanas de 2024) solo a las de 2024 | M | bien |
| Descanso | Con «Mérida» y «Mérida de DunBroch», las líneas de una salían en la fila de la otra | M | arreglado (7001dbc1) |
| Hambre y tiempo | «Pasa 1 día» del reloj no cambia la saciedad; «Pasa el tiempo» de la Despensa, −1 por hora | M | duda D1 |
| Pasar el tiempo | Una jugadora puede pasar el tiempo de toda la party desde su ficha o la Despensa | J | duda D3 |
| Carga | Tramos Cargado/Sobrecargado, 20 y 10 pies | J | visto (INFORME, registro-ficha) |
| Efectos | «Paso largo» 1 h y «Visión en la oscuridad» 8 h desde la ficha; siguen tras cerrar navegadores | J | bien |
| Agotamiento y condiciones | Ariel (2024) agotamiento 1 (−2 d20, −5 pies) y Envenenada; siguen en la 2.ª sesión | J | bien |
| Entre sesiones | Se cierran los cinco navegadores y se vuelven a abrir: reloj, efectos, condiciones, Atlas y mapa como estaban | M + J | bien |
| Llega tarde | Bella entra con la partida empezada y se crea personaje; el Máster la pone en el mapa | J | bien |
| Llega tarde | En «¿Quién eres?» los personajes de las demás salen «Libre» (aunque se juegan) | J | menor, sin arreglar |
| Cambio de personaje | Mérida crea «Mérida de DunBroch» y sigue llevando a la antigua | J | bien |
| Emboscada | Amanecer (06:30, penumbra), dos goblins escondidos: las jugadoras no los ven ni les llegan; el Máster los enseña y empieza el combate | M + J | bien |
| Combate | Iniciativa de las cuatro y del Máster; rondas 1 → 3 suman 12 s al reloj | M + J | bien |
| Desconexión | Mulán cierra el navegador en combate; el Máster pasa turnos; al volver, le toca y «Terminar mi turno» está activo | J | bien |
| Cofre de botín | El Máster prepara `SECRETO-MULAN-cofre del desfiladero` (flechas, poción, pergamino, monedas), escondido: no llega a las jugadoras; lo enseña y Mulán lo abre a 5 pies (Bella, a 20, «Acércate») | M + J | bien |
| Cofre de botín | La ventana de la apertura se queda abierta en todas las pantallas | M + J | visto (registro-cofre) |
| Consumibles | Poción de 2014 para una clériga de 2024: «Cuesta acción» | J | duda D4 |
| Consumibles | Beber la poción y leer el pergamino desde la barra | J | no probado (la poción pide objetivo; ya probado en combate) |
| Cambio de escena | El Máster lleva al grupo a la escena secreta y vuelve: lo explorado se conserva | M + J | bien |
| Música por escena | Lista «Camino» en «Bosque de bambú»: al volver, la música se enciende para Mulán | M + J | bien (sin sonido: YouTube sin red) |
| Aislamiento entre campañas | Espía de red (HTTP y tiempo real) de las cuatro jugadoras toda la partida: 9 595 respuestas y 5 262 mensajes, **0** con `SECRETO-MOANA`, `SECRETO-RAPUNZEL` ni Moana, Raya, Elena, Tiana, Vaiana, Rapunzel, Pocahontas, Jasmine | J | bien |
| Aislamiento | `leer_tablas` de Mulán y Bella: solo lo de «Prueba Mulán» | J | bien |
| Viajes en km | Fase 4 de ATLAS.md | — | no existe todavía |
