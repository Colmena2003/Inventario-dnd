# Registro de la mazmorra · auditoría jugable, 3ª vuelta (2027-01)

Rama `cofre/aud3-moana` (desde `cofre/auditoria-2`). Campaña «Prueba Moana» en el Supabase local compartido con otras dos
campañas de prueba que se jugaban a la vez. Recorrido y estados en `matriz.md`. Capturas fuera del repositorio
(`auditoria-capturas/2027-01-mazmorra/`). Arnés: `e2e/auditoria/m-mando.ts` (seis navegadores abiertos y espía de red).

## Fallos

### F-1 · En forma salvaje (2024) la druida cambiaba de PV máximos y de CON · reglas · corregido y verificado

- **Recorrido.** Elena, druida de la Luna 4 (CON 15: 14 + 1 del trasfondo Hermit), se transforma en Brown Bear (CON 15). En
  la hoja: 31/35 PV y CON 16 (m48). El +1 del trasfondo se sumaba a la CON del oso y la hoja recalculaba los PV con ella.
- **Texto oficial.** Wild Shape (2024): «Your game statistics are replaced by the Beast's stat block, but you retain your
  creature type; Hit Points; Hit Point Dice; Intelligence, Wisdom, and Charisma scores…».
- **Arreglo.** `hoja.ts`: en otra forma, FUE, DES y CON no suman los modificadores de sus rasgos (trasfondo, dotes,
  mejoras); en cualquier forma de 2024 los PV máximos son los suyos. Commit `beea03fc` (toca `hoja.ts`, compartido).
- **Prueba.** `formaSalvaje.test.ts`: druida con +1 de CON de su trasfondo en oso pardo: CON 15 y los mismos PV máximos
  (falla sin el arreglo: CON 16). Siguen las pruebas de 2014 (usa los PV de la bestia).
- **Verificación en la web propia.** Elena en oso: «21 / 31 +12 temporales», CON 15, CA 17, sigue concentrada en Moonbeam (v1).

### F-2 · La jugadora veía cómo quedaría la criatura antes de proponer el daño · secretos · corregido y verificado

- **Recorrido.** Raya pulsa «Daño 16» de su Paladin's Smite; en la ventana «Aplicar daño» sale «Criatura desconocida 4 · −16
  Derrotada» (m55). Cambiando la cantidad, la jugadora sacaba los PV exactos de la criatura.
- **Regla del proyecto.** `.claude/rules/mesa.md`: «Un jugador no ve … ni PV exactos … salvo que la regla de mesa lo
  permita»; regla de mesa «Vida de los monstruos» por defecto «Solo la barra».
- **Arreglo.** `Aplicar.tsx`: de una criatura, la jugadora solo ve el resultado con la regla «La barra y los puntos de golpe»;
  sin «Defensas a la vista» tampoco ve si resiste. Commit `444cba57`.
- **Verificación.** Raya, esqueleto de 13 PV, 13 de daño: solo «−13» (v2). El Máster sigue viendo «13 → 0 PV».

### F-3 · Pulsar una metamagia en la barra gastaba los puntos sin cambiar ningún conjuro · uso (se pierden recursos) · corregido y verificado

- **Recorrido.** Tiana pulsa «Quickened Spell · gasta 2» en la barra: «Quickened Spell: usado», 5 → 3 puntos (m40). Fire Bolt
  sigue costando la acción y la tira de lanzar vuelve a ofrecer «Acelerado 2»: se cobraría dos veces.
- **Texto oficial.** Quickened Spell 2024: «When you cast a spell that has a casting time of an action, you can spend 2
  Sorcery Points to change the casting time to a Bonus Action for this casting».
- **Arreglo.** `recetaTexto.ts`: las metamagias no tienen receta propia (se eligen al lanzar, `metamagia.ts`); a mano sigue
  «Metamagia u otro gasto» en Font of Magic. Commit `1e8e2044`.
- **Prueba.** `disparosArcanos.test.ts` (Quickened sin receta; Font of Magic la ofrece a 2 puntos); ajustado el recuento de
  `origenUsable.test.ts` (las 20 metamagias ya no cuentan como receta).
- **Verificación.** Pulsar «Quickened Spell» deja Font of Magic en 5/5; Fire Bolt sigue ofreciendo «Acelerado 2».

### F-4 · La puerta con llave no decía si estaba abierta · uso · corregido y verificado

- **Recorrido.** El Máster pulsa la puerta con llave de la Cripta: se abre (Moana pasa), pero sigue el candado rojo y «Puerta
  con llave» (m67). La jugadora que la pulsa abierta lee «Está cerrada con llave».
- **Arreglo.** `MurosMesa.tsx` y `mesa.css`: «Puerta con llave (abierta)» / «(cerrada)», icono de puerta abierta en verde, y
  a la jugadora: «Tiene llave: solo el Máster la cierra». Commit `726f8d28`.
- **Verificación.** Máster: abierta → cerrada → abierta con el rótulo correcto; Raya ve «(abierta)» y el aviso nuevo.

### F-5 · Paralizada o inconsciente, la barra seguía encendida · reglas · corregido y verificado

- **Recorrido.** Moana, paralizada por Hold Person del Cultist Fanatic, pulsa el hacha: «¿A quién atacas con Greataxe?» (m70).
  Tiana a 0 PV tenía Fire Bolt y Fireball encendidos.
- **Texto oficial.** Incapacitated 2024: «You can't take any action, Bonus Action, or Reaction»; 2014: «An incapacitated
  creature can't take actions or reactions». Paralyzed y Unconscious incluyen Incapacitated en las dos.
- **Arreglo.** `costesBarra.ts` (`incapacitado`): en combate, a quien está incapacitado le faltan acción, adicional y
  reacción, y la barra se oscurece. Commits `a504abfd` y la prueba de inconsciente.
- **Prueba.** `costesBarra.test.ts`: paralizado, aturdido e inconsciente apagan; derribado no; otra persona no; fuera de combate no.
- **Verificación.** Tiana inconsciente en combate: todo «(no te queda)» (v5). Queda por pulir el motivo (dice «no te
  queda» y no «inconsciente»).

## Observaciones (sin texto que citar, automatización a medias o de poco peso)

- **O-1 · Paladina en el creador:** la pestaña de conjuros abre en «Trucos» y dice «Ningún conjuro de Paladín coincide con
  estos filtros» (no tiene trucos). Debería abrir en «Nivel 1».
- **O-2 · Puertas nuevas:** arrastrar una puerta empezando en el extremo de un muro convierte en puerta ese muro entero
  (la de llave acabó ocupando 9 casillas). Dibujando el hueco como muro y haciendo clic en él sale bien.
- **O-3 · La antorcha no se consume:** sigue encendida tras un descanso largo (Torch: «burns for 1 hour»).
- **O-4 · Frenzy (Berserker 2024)** no se suma solo: sale como casilla «+2d6 Frenzy» en la tarjeta del primer golpe aunque
  la app sabe que hay Furia y Ataque temerario («you deal extra damage to the first target you hit on your turn»).
- **O-5 · Forma salvaje y descanso corto:** la ventana del descanso dice «Se acaba: Forma salvaje», pero dura la mitad del
  nivel en horas (2 h a nivel 4) y el descanso corto es de 1 hora.
- **O-6 · Sorcerous Restoration:** la ventana del descanso corto dice «Nada que recuperar»; el botón de la barra sí recupera.
- **O-7 · Desventaja sin motivo:** con «Hambriento (3/7)» todas tiran la iniciativa con desventaja; la tarjeta solo dice
  «DESVENTAJA» (como la O-5 de la 2ª vuelta).
- **O-8 · Drenar características:** Draining Swipe de la Shadow («the target's Strength score decreases by 1d4») no baja la
  FUE ni deja un botón con el 1d4. Es toda la categoría (drenajes de criaturas).
- **O-9 · Daño del menú del token** (Máster) no deja entrada en el registro.
- **O-10 · Al volver a abrir la web** se repite la apertura del último cofre para todos.
- **O-11 · Iniciativa a la vez:** con cinco jugadoras tirando juntas, las tiradas tardan hasta 15 s en aparecer todas (no se pierde ninguna).
- **O-12 · Texto del Cultist Fanatic 2024:** «Spellcasting» acaba en «…spell attacks):» sin la lista (los conjuros sí están en su barra).

## Dudas de diseño

- **D-1 · ¿Se puede esconder la ficha de una jugadora?** Con varias fichas elegidas (party y criaturas), H escondió también
  a las cinco jugadoras y cada una dejó de ver **su propia ficha** (el servidor no le manda la fila): no podía moverse ni
  actuar. Opción A: H no esconde fichas de personaje (solo criaturas y objetos); sin SQL. Opción B: se pueden esconder,
  pero su jugadora la sigue viendo; necesita cambiar el filtro del servidor (SQL). Recomiendo A: esconder a una jugadora
  de sí misma nunca sirve.
- **D-2 · El texto del ataque delata a la criatura desconocida.** En el registro público, el ataque de «Criatura
  desconocida 8» trae su texto: «…a Shadow rises from the corpse…». Opción A: como ahora (se ve el texto del ataque).
  Opción B: de una criatura desconocida, la tarjeta pública lleva la tirada y el resultado, sin el texto ni el nombre del
  ataque. Recomiendo B, como ya se hizo con el nombre en la iniciativa (F-3 de la 2ª vuelta).

## Aislamiento entre campañas

Espía en el navegador de las cinco jugadoras (todas las respuestas del servidor local y todos los mensajes del tiempo real):
**0 apariciones** de `SECRETO-RAPUNZEL`, `SECRETO-MULAN` o de los personajes de las otras dos campañas en unas 9.600
respuestas y 7.400 mensajes (~33 MB), en dos sesiones y tras cerrar y volver. Control: un mensaje del Máster con
«Rapunzel» lo detectaron las cinco. Secretos propios: `SECRETO-MOANA-criatura`, `-escena` y `-nota` nunca llegaron;
`-objeto` solo después de enseñar el cofre.

## Archivos compartidos tocados

- `src/domain/hoja.ts` (F-1), en commit aparte. No se tocan `acciones.ts`, `store/` ni `tipos.ts`.
- Además: `recetaTexto.ts`, `costesBarra.ts`, `ui/Aplicar.tsx`, `ui/mesa/MurosMesa.tsx`, `styles/mesa.css`, sus pruebas, y el
  arnés (`e2e/auditoria/arnes.ts`: la campaña de 2024 desde el asistente; `m-mando.ts`).
