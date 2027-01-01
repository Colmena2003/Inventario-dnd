# Registro del viaje · «Prueba Mulán» (3.ª vuelta, 2027-01)

Rama `cofre/aud3-mulan` (sale de `cofre/auditoria-2`). Lista de lo probado: [matriz.md](matriz.md). Capturas en
`auditoria-capturas/2027-01-viaje/` (fuera del repositorio).

## Fallos, por importancia

### F-1 · La antorcha y la lámpara no se gastaban nunca · reglas · corregido y verificado
- **Recorrido:** a las 20:30 Mérida enciende una antorcha desde su ficha del tablero. Pasan 1 h de reloj, un descanso corto,
  uno largo y un combate: a las 06:30 del día siguiente seguía encendida y alumbrando.
- **Texto oficial:** `objetos.json`, «Torch» (2014): «A torch burns for 1 hour, providing bright light in a 20-foot
  radius…»; (2024): «A Torch burns for 1 hour…». «Lamp» (2014): «Once lit, it burns for 6 hours on a flask (1 pint) of
  oil». Vela 1 hora; linternas, 6 horas con aceite.
- **Arreglo:** `luzMano.ts` (`duracionLuz`, `quemarLuces`): cada luz de mano encendida guarda lo que lleva ardiendo
  (`quemada`, campo nuevo opcional en `tipos.ts`). Arde con «Pasa el tiempo» (reloj, ficha, Despensa), los descansos y las
  rondas de combate; apagada no arde. La antorcha y la vela se consumen a la hora; la lámpara y las linternas se apagan a
  las 6 horas. El aviso y la ventana del descanso lo dicen («se acaba la Torch de Mérida (se consume)»). El servidor ya deja
  tocar objetos de otras con esas acciones (`tablas_tocan_otros`): sin SQL.
- **Commits:** ff883a71 (tipos.ts, compartido), aabd2837, c30f37e8 (acciones.ts y store, compartidos).
- **Verificación:** `luzMano.test.ts` (2014 y 2024, apagada, descanso corto, lámpara, lo que no cambia) y suite entera
  (3976). En la web propia contra el servidor común: el Máster pasa 1 hora → «Pasa 1 hora · se acaba la Torch de Mérida
  (se consume)», a Mérida le quedan 9 antorchas en la mochila (captura `v1-aviso.png`).
- **Queda:** volver a encender una lámpara sin aceite no gasta un frasco de aceite (se lleva a mano).

### F-2 · En el descanso, dos personajes con el mismo primer nombre se cruzaban las líneas · uso · corregido y verificado
- **Recorrido:** Mérida cambia de personaje y crea «Mérida de DunBroch». En el descanso largo, la Mérida antigua (artífice
  de 2014) salía con «Inspiración heroica», que era de la nueva (humana de 2024); las dos filas decían «Mérida».
- **Causa:** la ventana repartía las líneas del resumen por el primer nombre.
- **Arreglo:** `nombreEnDescanso` en `descanso.ts`: primer nombre, o el nombre entero si otro personaje lo comparte; lo usan
  el resumen, el registro y la ventana.
- **Commit:** 7001dbc1. **Verificación:** prueba nueva en `descanso.test.ts`; en la web propia la ventana dice «Mérida» y
  «Mérida de DunBroch», cada una con lo suyo (`v3.png`).

### F-3 · «Según la hora» decía «Día 1 · 18:30» con el calendario Harptos · texto · corregido
- **Recorrido:** con Harptos, arriba «1 de Hammer de 1492 DR · 18:30» y en el panel de la luz «Día 1 · 18:30».
- **Commit:** 0da5537b (`VisionMesa.tsx`, usa `textoReloj`). Tipos en verde.

## Menores sin arreglar
- **«¿Quién eres?» a quien llega tarde:** los personajes que ya juegan otras salen «Libre» (el navegador de quien aún no es
  miembro no sabe de quién son; al pulsarlo se pide). Lo dice el código (`Dialogos.tsx`), pero la etiqueta engaña.
- **Ventana de apertura del cofre** abierta en todas las pantallas hasta cerrarla a mano (ya en `registro-cofre.md`).
- Las criaturas desconocidas se llaman «Criatura 2» en el mapa y «Criatura desconocida 2» en la cinta.

## Dudas de diseño (no cambiadas)

### D1 · El hambre y el paso del tiempo no van a la par
- **Ejemplo:** la party viaja un día entero con «Pasa 1 día» del reloj: la saciedad no baja. Si en cambio pulsan 24 veces
  «Pasa el tiempo · −1» de la Despensa, bajaría 24. Con un descanso corto y uno largo la party pasó de 7 a 2, con la
  velocidad a la mitad y sin poder hacer el siguiente descanso largo. La Despensa cuenta 8 puntos por persona y día (dos
  raciones), cuando la dueña decidió que una ración es «la comida de un día».
- **Opción A:** el reloj quita saciedad por horas (p. ej. −1 cada 4 horas despierto) y «Pasa el tiempo» de la Despensa
  pasa a ser solo un atajo de ese reloj.
- **Opción B:** dejarlo como está (el hambre es «de mazmorra», casera, y el Máster la lleva a mano en los viajes), y que
  la Despensa calcule los días con 4 puntos por persona.
- **Recomendación:** B, es lo que menos cambia; A si la dueña quiere que los viajes largos cuesten comida solos.

### D2 · En el tablero no se ve la hora ni se pasa el tiempo
- **Ejemplo:** con la luz «Según la hora», las jugadoras en la Mesa no saben si es de día; el Máster tiene que volver al
  Cofre para pasar una hora o descansar y luego regresar al tablero.
- **Opción A:** la hora (y, para el Máster, el menú de pasar el tiempo) en la tira izquierda o junto a la ronda.
- **Opción B:** dejarlo en el Cofre.
- **Recomendación:** A, con un botón pequeño en la tira del Máster y la hora a la vista de todos.

### D3 · Una jugadora puede hacer pasar el tiempo de toda la party
- **Ejemplo:** Mulán pulsa «1 h» en los efectos de su ficha: el reloj de la campaña avanza una hora para todas, acaban los
  efectos de las demás y, ahora, se gastan sus antorchas. El reloj del Cofre solo lo toca el Máster.
- **Opción A:** «Pasa el tiempo» solo para el Máster (las jugadoras siguen descansando).
- **Opción B:** como está («los jugadores también descansan»).
- **Recomendación:** A.

### D4 · ¿Qué edición manda al beber una poción: la de la poción o la de quien la bebe?
- **Ejemplo:** el Máster (campaña 2014) mete una «Potion of Healing» de 2014 en un cofre; Mulán, de 2024, la coge y la
  barra dice «Cuesta acción» (en 2024, beber es una acción adicional).
- **Opción A:** manda la edición del personaje que la usa.
- **Opción B:** manda la del objeto (como ahora, `costeObjeto`).
- **Recomendación:** A, por la regla de la casa «cada personaje usa su edición».

## Aislamiento entre campañas
- Espía en el navegador de cada jugadora (respuestas del servidor y mensajes del tiempo real), instalado antes de recargar
  para coger también la carga inicial: 9 595 respuestas y 5 262 mensajes, **ninguno** con `SECRETO-MOANA`,
  `SECRETO-RAPUNZEL` ni los nombres de personajes de las otras dos campañas.
- De lo secreto de la propia campaña solo llegó a las jugadoras la marca secreta del Atlas (decidido así en ATLAS.md;
  pendiente en `registro-cofre.md`). La escena preparada, las criaturas escondidas y el cofre escondido no llegaron hasta
  que el Máster los enseñó o llevó al grupo.

## Archivos compartidos tocados
`src/domain/tipos.ts` (campo `quemada` en Objeto, al final), `src/domain/acciones.ts` (pasar-tiempo y descansar) y
`src/store/areas/combate.ts` (aviso de «Pasa el tiempo»), en commits aparte.
