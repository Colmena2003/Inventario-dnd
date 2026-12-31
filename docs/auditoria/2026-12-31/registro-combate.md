# Registro de combate · auditoría jugable, 2ª vuelta (2026-12-31)

Rama `cofre/aud2-combate` (desde `cofre/auditoria-2`). Campaña «Prueba Jasmine» en el Supabase de mentira local, con el
Máster y cuatro jugadoras a la vez (ver `matriz-combate.md`). Capturas: carpeta `auditoria-capturas/2026-12-31-combate/`
del PC, fuera del repositorio. Recorridos: `e2e/auditoria/c-copia.ts` (la campaña) y `e2e/auditoria/c-mando.ts` (los
cinco navegadores abiertos, con los dados fijados cuando hacía falta).

## Fallos

### F-1 · Con Shield puesto, Magic Missile hacía daño entero · reglas · corregido y verificado

- **Recorrido.** Ronda 3. Rapunzel (maga 2024) lanza Shield como reacción; el Mage del Máster le lanza Magic Missile
  con los tres dardos. La tarjeta de Shield dice «Inmune a Proyectil mágico (1 ronda)», pero Rapunzel pasa de 32 a 22 PV
  (c21).
- **Texto oficial.** Shield 2014: «you take no damage from magic missile». Shield 2024: «you take no damage from Magic
  Missile». Brooch of Shielding 2014: «you have resistance to force damage, and you have immunity to damage from the magic
  missile spell» (2024 igual, con mayúsculas). El broche además solo tenía la nota: le faltaba la resistencia a fuerza.
- **Arreglo.** `src/domain/inmuneConjuro.ts` (nuevo): si el daño sale de Magic Missile y el objetivo lleva el efecto
  Shield o la nota del broche, no le entra nada. Se mira al aplicar el daño desde el registro (`aplicar.ts`, también en la
  vista previa) y en el daño de conjuro a criaturas (`lanzamiento.ts`). El broche suma `resiste('fuerza')`
  (`pasivasObjeto.ts`). Commit `7b81d7fc`.
- **Prueba.** `src/domain/inmuneConjuro.test.ts`: Shield 2014 y 2024 en una jugadora (0 de daño; la de al lado sí lo
  recibe), en una criatura, Shield no protege de otro conjuro, el broche (resistencia a fuerza y 0 de Magic Missile).
- **Verificación en la web.** Rapunzel con Shield, Mage le lanza Magic Missile: 11 de daño tirados, «Rapunzel 0, 22 → 22»
  (c26), visto como Máster y como Rapunzel.

### F-2 · Las criaturas ocultas o desconocidas eran medianas para las jugadoras · impide jugar · corregido y verificado

- **Recorrido.** El Máster trae un Ogre del compendio; sale «Criatura desconocida 4». En su pantalla ocupa 2×2; en la de
  Mérida, una casilla. Mérida, pegada a él, ataca con el estoque: «Está a 10 pies y Estoque de Rivenhold llega a 5» (c24).
- **Texto oficial.** Ogre (Monster Manual): «Large giant»; el bestiario lo guarda como «Grande». No es secreto: la
  jugadora lo ve en el mapa.
- **Causa.** Una criatura con el nombre escondido no manda a las jugadoras su fila del bestiario (`acceso.ts`), y el
  tamaño salía de ella; sin plantilla, mediana.
- **Arreglo.** La mesa copia el tamaño de la plantilla en la instancia (`tamanoVisto`, campo nuevo opcional al final de
  `Instancia` en `tipos.ts`), igual que ya hacía con las defensas visibles (`sincronizarDefensas`, `fichaCriatura.ts`), y
  `actorDe` lo usa cuando no hay plantilla (`actor.ts`). Se pone al día con cualquier acción que ya repasaba las defensas
  (meter criaturas, poner fichas, editar una criatura): las que ya están en el mapa se arreglan con la siguiente. Sin SQL.
  Commit `e466a91a`.
- **Prueba.** `src/domain/tamanoVisto.test.ts`: ogro Grande (10 pies) sin plantilla, goblin pequeño, bandido mediano
  sin nada de más, instancia de antes puesta al día.
- **Verificación en la web.** Tras meter un goblin más, el ogro mide 128 px en la pantalla de Mérida igual que en la del
  Máster, y el estoque le ataca a 5 pies con ventaja por derribado (c25). Las criaturas sacadas de un encuentro preparado
  también salen con su tamaño.

### F-3 · El nombre real de las criaturas desconocidas salía en la iniciativa · secreto · corregido y verificado

- **Recorrido.** «Tirar criaturas» agrupa las iguales. En el registro de Tiana: «Criatura desconocida 4 · Iniciativa ·
  ogre (todas)», «… skeleton (todas)», «… goblin (todas)» (c32).
- **Regla del proyecto.** `.claude/rules/mesa.md`: «Un jugador no ve lo que no debe»; `encuentro.ts`: la criatura se
  llama «Criatura desconocida N» en el mapa, la iniciativa y el chat hasta que el Máster la revele.
- **Arreglo.** `iniciativa.ts`: con el nombre escondido, el grupo se llama «todas las iguales». Commit `1210ed55`.
- **Prueba.** `src/domain/iniciativaDesconocida.test.ts` (desconocida: sin «Ogre»; a la vista: «Ogre (todas)»).
- **Verificación en la web.** Combate nuevo: las tiradas nuevas dicen «todas las iguales» en el registro de Tiana (c38).
  Las tiradas ya guardadas antes del arreglo siguen con el nombre (el registro no se reescribe).

### F-4 · La salvación que se repite «al final de su turno» no lo decía · uso · corregido y verificado

- **Recorrido.** Hold Person sobre un goblin. En cuanto empieza su turno, al Máster le sale «SAB · Hold Person (CD 16) ·
  si la supera, se acaba · Tirar». Pulsarlo al empezar el turno y superarla deja actuar al goblin ese mismo turno.
- **Texto oficial.** Hold Person 2024: «At the end of each of its turns, the target repeats the save, ending the spell on
  itself on a success». 2014: «At the end of each of its turns, the target can make another Wisdom saving throw».
- **Arreglo.** La tarjeta dice «al acabar su turno: si la supera, se acaba» (`CombateMesa.tsx`). El aviso al pasar el turno
  sin tirarla ya existía («Queda tirar la salvación… Vuelve a pulsar para pasar sin tirarla», c9). Commit `c29f5d47`.
- **Verificación en la web.** c37.

## Observaciones (no son fallos con texto que citar, o son de gusto)

- **O-1 · Nombres en las tarjetas del Máster.** Las tarjetas pendientes y el registro dicen «Criatura desconocida 3» también
  al Máster, mientras en su mapa pone «Skeleton 1». Con dos goblins y un esqueleto cuesta saber a quién le toca tirar. El
  registro lo leen todos y por eso guarda el nombre público; las tarjetas pendientes son solo del Máster. Propuesta: en las
  tarjetas pendientes del Máster, «Criatura desconocida 3 (Skeleton 1)».
- **O-2 · Un espacio por turno (2024).** Rapunzel (2024) lanzó Misty Step con la adicional y Magic Missile con la acción en
  el mismo turno. El PHB 2024 lo prohíbe («One Spell with a Spell Slot per Turn»), pero ese capítulo no está en el
  compendio local; `economia.ts` solo cubre la regla de 2014 y el Hechizo acelerado de 2024. No lo doy por fallo; habría
  que traer el texto para cerrarlo.
- **O-3 · Shield al ser objetivo de Magic Missile.** Sale «Contrahechizo» en la tarjeta, pero no «Shield». El disparador
  del conjuro (su tiempo de lanzamiento) no está en el compendio local; con F-1, si se lanza Shield a mano antes de tirar el
  daño, ya no hace daño.
- **O-4 · El fallo de muerte por daño a 0 PV no sale en el registro.** Se apunta bien (al empezar su turno: «0 éxitos, 1
  fallo»), pero la tarjeta del daño solo dice «−0 0 → 0 PV». La hoja de la Mesa no enseña las salvaciones de muerte.
- **O-5 · Explicación de ventaja incompleta.** Mérida invisible y derribada ataca a un ogro derribado: la tirada sale
  normal (bien, se anulan), pero la tarjeta solo dice «Ventaja (Criatura desconocida 4: derribado)»; no nombra la ventaja
  ni la desventaja de la propia atacante.
- **O-6 · Tercer ataque sin aviso.** La guerrera hizo un tercer ataque con una sola acción y nada lo avisa. `economia.ts`
  dice que es «un recordatorio, no una barrera»: es la decisión de diseño; solo falta el aviso que promete.
- **O-7 · Descansos y PV temporales, solo en el Cofre.** En la Mesa no hay botón de descanso ni forma de poner PV
  temporales desde el token (el menú tiene Daño, Mitad y Curar).
- **O-8 · La tarjeta de los dados de golpe ofrece «Daño 14».** En una curación, el bloque «Aplicar» enseña también Daño,
  ½ y ×2.
- **O-9 · Vista previa de objeto pegada (zona del Cofre).** Al pasar del Cofre a la Mesa con el ratón sobre una ranura del
  inventario, la tarjeta «Cerveza enana ×4» se queda fija en la Mesa del Máster hasta recargar (`Tooltip.tsx`: la ranura
  desaparece sin `mouseleave`). Se lo dejo a quien revisa el Cofre.
- **O-10 · Second Wind y Action Surge abren ventana** aunque son «solo sobre sí»; la regla de la Mesa pide usar del clic lo
  que es para uno mismo, pero `usoDirecto` solo cubre las recetas de texto.

## Dudas de diseño

- **D-1 · ¿El objetivo marcado con T lo ven los demás?** Hoy solo lo ve quien lo marca. Ejemplo: Mérida marca al ogro y
  Tiana no lo sabe hasta que ve el ataque. Opción A: como ahora (cada uno lo suyo). Opción B: una marca pequeña con el
  color de la jugadora, visible para todos. Recomiendo A (menos ruido; para avisar está la señal Alt+clic).
- **D-2 · ¿Las jugadoras ven el total de la salvación del enemigo?** En Fireball, la tarjeta pública enseña «20 supera»
  y «2 falla» de cada criatura; con eso se deduce su bono. Opción A: como ahora. Opción B: solo «supera / falla», sin
  número, salvo con la regla de mesa que enseña las defensas. Recomiendo B si la dueña quiere esconder los números del
  enemigo como ya hace con PV y CA.

## Archivos compartidos tocados

- `src/domain/tipos.ts` (campo opcional `tamanoVisto` al final de `Instancia`) y `src/domain/actor.ts`: commit aparte
  («Las jugadoras ven del tamaño de verdad…»).
- `src/domain/aplicar.ts`, `src/domain/lanzamiento.ts`, `src/domain/pasivasObjeto.ts`, `src/domain/fichaCriatura.ts`,
  `src/domain/iniciativa.ts`, `src/ui/mesa/CombateMesa.tsx`, `docs/ARQUITECTURA.md` (índice). No se tocan `acciones.ts`
  ni `src/store/`.
