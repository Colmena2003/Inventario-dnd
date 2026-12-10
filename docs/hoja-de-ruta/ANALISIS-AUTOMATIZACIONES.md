# Análisis de las automatizaciones (2026-12-10)

Pregunta de la dueña: ¿lo que la app hace sola ayuda a los jugadores o estorba? Sobre todo con los rasgos que cambian
una tirada **después** de verla (Suerte, Inspiración bárdica, metamagia, Escudo, Resistencia legendaria…) y con el
bestiario casero que viene, donde cada criatura puede traer una regla nueva.

Resumen en tres frases:

1. La base está bien pensada: cada automatismo se puede apagar por campaña (`domain/automatismos.ts`), el impacto de un
   personaje es una sugerencia que se confirma, y casi todo va en dos pasos (preparar y aplicar).
2. El problema de verdad es que **no hay un momento entre «ha salido el dado» y «se aplica el resultado»** en los
   caminos que la app resuelve sola (ataques de criaturas, salvaciones de área, concentración). Ahí es justo donde viven
   los rasgos que preguntas, y por eso hoy algunos no sirven o hay que arreglar a mano lo que la app ya aplicó.
3. La salida no es automatizar rasgo a rasgo (son infinitos, y con el homebrew más), sino unas **pocas piezas
   genéricas** (sumar un dado, repetir, cambiar el resultado, ventaja…) que se pueden usar a mano sobre cualquier
   tirada, más una **ventana de respuesta** antes de aplicar. Los rasgos oficiales y los caseros serían solo atajos
   sobre esas piezas.

---

## 1. Qué está automatizado hoy

Interruptores de la campaña (Ajustes → Reglas automáticas, `AUTOMATISMOS`):

| Automatismo | Qué hace | Veredicto |
|---|---|---|
| Salvación de concentración | Al recibir daño, la app tira la salvación de CON y, si falla, acaba el conjuro. Tiene modo «pedir confirmación» (la tira el jugador). | ⚠️ En modo automático, el conjuro acaba **en el acto**: no deja usar Inspiración bárdica, Suerte o Púas plateadas sobre esa salvación. |
| Lo que acaba en cada turno | Efectos «hasta tu próximo turno» y duraciones. | ✅ Bien. Nadie quiere llevarlo a mano. |
| Gastar la acción al usar un rasgo | Marca acción, adicional o reacción como gastada. Tiene «pedir confirmación». | ✅ Bien. |
| Pedir las salvaciones del turno | Recuerda la salvación de Hechizado, Paralizado… | ✅ Bien: pide, no decide. |
| Caer a 0 PV y tiradas de muerte | Inconsciente, fallos por golpe, daño masivo, tirada en su turno. | ⚠️ Falta lo que evita caer: Aguante incansable (semiorco/orco), Fortaleza de no muerto (zombis), Furia incansable, Guarda contra la muerte. Hoy cae y hay que levantarlo a mano. |
| Rasgos que se aplican solos (recetas) | Imposición de manos, Segundo aliento, Furia, maniobras, Disparo arcano, puntos de hechicería… | ✅ Van con clic, así que no estorban. La metamagia **solo gasta los puntos**; su efecto no existe. |
| Salvaciones de todos en un área | El DM tira de una vez las de todos y reparte entero, mitad o nada. | ⚠️ Mismo problema que la concentración: no hay hueco para Resistencia legendaria, Indomable, Alma de diamante, Suerte, Inspiración, Hechizo intensificado (que va **antes** de la salvación). |
| Reacciones y Contrahechizo | Ofrece Escudo, Esquiva asombrosa, Represión infernal, Absorber elementos, Contrahechizo en el registro. | ❌ Ver §2: llegan después de que el daño ya se ha aplicado. |
| Daño continuo, regeneración y recarga | Al empezar o acabar el turno. | ✅ Bien. |
| Aviso para subir de nivel | | ✅ Bien. |

Y lo que no tiene interruptor pero la app hace sola:

- **Ataque de criatura** (`domain/ataqueCriatura.ts`): tira el ataque, compara con la CA, tira el daño, aplica
  resistencias, salvaciones y estados y **baja la vida**, todo cuando se paran los dados (`ui/mesa/accionesCriatura.ts`,
  `aplicar` va justo después de `esperarTirada`). No pasa por nadie.
- **Ataque de personaje**: tira, sugiere si impacta (`objetivos.ts`, «Es una sugerencia») y espera a que alguien
  confirme y tire el daño. ✅ Este camino ya hace lo correcto.
- **Conjuro de personaje** (`lanzamiento.ts`): gasta el espacio y aplica lo que hace; las salvaciones de los objetivos
  las tira el DM con el botón de área.
- **Bonos con dados** (Bendición +1d4, Perdición −1d4): se suman solos al tirar. ✅ Bien, porque se saben **antes** de
  tirar.

## 2. Dónde estorba hoy (con ejemplos reales del código)

**a) Escudo no salva del golpe.** Una criatura ataca, impacta con 17 contra CA 16, la app baja la vida. Después, en el
registro, al mago le sale «Escudo»; lo usa y `usarReaccion` (`reacciones.ts`) le pone +5 a la CA **para el futuro**,
pero el golpe ya está aplicado. El texto dice «también contra este ataque» y no es verdad: hay que curarle a mano.

**b) Esquiva asombrosa y Desviar proyectiles** quedan en texto («Recibe la mitad del daño»), pero el daño entero ya está
quitado. Mismo arreglo a mano.

**c) Resistencia legendaria** (la tienen casi todos los jefes, y los caseros la tendrán) se decide **después de fallar**.
Con las salvaciones de área automáticas, el dragón ya ha recibido el daño completo y el estado.

**d) La tirada es de piedra.** `Tirada` (`dados.ts`) no tiene forma de cambiar después: no se puede sumar el d8 de
Inspiración a un ataque ya tirado, ni repetir el d20 con Suerte, ni restar Palabras cortantes. Inspiración bárdica hoy
es un efecto con una **nota** («Suma 1d8…») que el jugador tiene que recordar y sumar de cabeza, y entonces el
«impacta / no impacta» que enseña la app ya está mal.

**e) Metamagia a medias.** Gastar los puntos está; lo que hace no. Varios no se pueden hacer ni a mano dentro de la app
porque necesitan un momento que no existe (Intensificado: desventaja en la salvación **antes** de tirarla; Cuidadoso:
aliados que la superan solos; Potenciado: repetir dados de daño **después** de verlos).

Conclusión: el problema no es «demasiada automatización», es **automatización que cierra la puerta**. Cuando la app
resuelve sola algo en lo que otro jugador todavía podía meter mano, convierte una regla en un arreglo manual posterior,
que es peor que no haber automatizado nada.

## 3. Lo que falta por automatizar (apuntado)

Casi todo cabe en **siete piezas**. Por eso conviene hacer las piezas y no los rasgos uno a uno.

| Pieza | Qué hace | Rasgos oficiales que la usan |
|---|---|---|
| **Sumar o restar un dado** a una tirada ya hecha | +1d6, −1d8… y recalcula el resultado | Inspiración bárdica, Palabras cortantes (resta), Ataque de precisión (maniobra), Destello de genio (artífice, suma INT), Inspiración de combate (Valor), Doblegar la suerte (Magia salvaje, ±1d4), dado psíquico del Alma afilada, Guía |
| **Repetir un dado** (quedarse el nuevo, el mayor o el menor) | Vuelve a tirar el d20 o dados de daño | Suerte/Lucky 2014, Púas plateadas (Silvery Barbs), Indomable, Alma de diamante, Afortunado del mediano (los 1, obligatorio), Lucha con armas a dos manos 2014 (1 y 2 de daño), Atacante salvaje, Hechizo potenciado, Hechizo buscador, Desplazamiento crónico (cronurgia), Bombardeo de conjuros (ya está como opción) |
| **Cambiar el resultado por un valor** | El d20 pasa a ser X | Presagio (Portent: cambia por el dado guardado), Golpe de suerte (pícaro 20: fallo → acierto, o un 20), Lucha con armas a dos manos 2024 y Adepto elemental (los 1-2 cuentan como 3 / el 1 como 2: esto sí puede ser automático) |
| **Ventaja o desventaja** antes de tirar, o anularla | | Mareas del caos, Suerte 2024, Estilo de Protección (desventaja al atacante), Restablecer el equilibrio (Alma mecánica), Hechizo intensificado (desventaja en la salvación) |
| **Éxito o fallo forzado** | La salvación cuenta como superada | Resistencia legendaria, Hechizo cuidadoso (aliados) |
| **Reducir o cambiar el daño recibido** antes de aplicarlo | −X, mitad, otro tipo | Esquiva asombrosa, Desviar proyectiles/ataques, Parada (criaturas), Espiral guardiana (ya está como opción), Absorber elementos, Hechizo transmutado (cambia el tipo) |
| **Seguir en pie** al caer a 0 | Queda a 1 PV (con o sin salvación) | Aguante incansable, Furia incansable (salvación CON), Fortaleza de no muerto (salvación CON 5 + daño), Guarda contra la muerte, Fuerza de la tumba (Sombra) |

Metamagia, una por una, con la pieza que necesita:

| Metamagia | Qué falta | Pieza |
|---|---|---|
| Cuidadoso (Careful) | Elegir aliados que superan solos | Éxito forzado, **antes** de las salvaciones de área |
| Distante (Distant) | Doble alcance al apuntar | Ya hay alcance en el tablero: multiplicarlo |
| Potenciado (Empowered) | Repetir hasta CAR dados de daño | Repetir dado |
| Prolongado (Extended) | Duración ×2 | Cambiar la duración del efecto al lanzarlo |
| Intensificado (Heightened) | Desventaja en la primera salvación | Desventaja, **antes** de tirarla |
| Acelerado (Quickened) | Se lanza como acción adicional | Ya está el gasto de acción: cambiar cuál gasta |
| Sutil (Subtle) | Nada mecánico | Solo nota (está bien así) |
| Gemelo (Twinned) | Segundo objetivo | Permitir un objetivo más al apuntar |
| Buscador (Seeking) | Repetir un ataque de conjuro fallado | Repetir dado |
| Transmutado (Transmuted) | Cambiar el tipo de daño | Cambiar tipo de daño |

«Mago de sangre» (o el Cazador de sangre de Critical Role): no está en las fuentes oficiales, así que entra como
homebrew. Sus maldiciones de sangre son exactamente estas piezas (sumar/restar un dado de hemocraft, repetir, reducir
daño) con un coste raro: **pagar PV**. Habría que añadir «coste en PV» a los costes posibles (hoy: acción, usos,
espacio, puntos).

## 4. Propuesta

### Regla de oro nueva

> **Automatizar los números, no las decisiones.** La app puede calcular, tirar y proponer todo; lo que alguien en la
> mesa todavía podría querer cambiar no se cierra hasta que haya tenido su momento.

Y dos reglas que salen de ella:

- Todo lo que la app aplica sola deja rastro en el registro y **se corrige en un clic** desde esa misma tarjeta.
- Si la app no sabe hacer algo, lo deja **a un botón** (con los dados ya preparados) o como **nota**, nunca lo
  inventa.

### P1. Ventana de respuesta antes de aplicar (arregla §2 a, b, c)

> **Hecho, primera ronda (2026-12-10, `mesa/p1-ventana`)**: ataques de criatura con Escudo, Esquiva asombrosa, Desviar
> proyectiles y Absorber elementos; modo «solo si alguien puede» (sin nadie, se aplica en el acto). Decisiones: un clic
> por reacción con el resultado ya calculado en el botón, 15 s y se aplica solo (el Máster no pulsa nada), «Aplicar ya»
> en el registro por si no quiere esperar. **Segunda ronda (mismo día)**: los tres modos (en Ajustes, «Sola» = solo si
> alguien puede, «Preguntando» = siempre espera al Máster, «Nada» = nunca) y la Resistencia legendaria (botón del Máster
> en la salvación fallada de un conjuro: gasta el uso, quita efecto y condición del lanzamiento, el daño llega a la
> mitad o nada). Quedan para P2: Suerte, Palabras cortantes y el resto de ajustes de una tirada ya hecha, también en la
> salvación de concentración (la de un golpe de criatura ya espera dentro de la ventana: Escudo la evita).

El ataque de criatura y las salvaciones de área se quedan un momento en «pendiente de aplicar»: la tarjeta enseña la
tirada y lo que va a pasar («Impacta a Lyra: 11 cortante»), y quien tenga algo que usar ve sus botones (Escudo, Esquiva
asombrosa, Suerte, Palabras cortantes, Resistencia legendaria del DM…). Se aplica cuando el DM pulsa «Aplicar» o se
acaba una cuenta atrás corta.

Para que no frene la partida, el interruptor «Reacciones» pasaría a tener tres modos:

- **Solo si alguien puede**: la app mira si algún afectado tiene algo usable (reacción libre y Escudo con espacio,
  puntos de Suerte, dado de inspiración, rasgo casero con ese disparador). Si nadie, aplica en el acto como ahora.
  **Recomendado por defecto.**
- **Siempre**: siempre espera al DM (mesas lentas o muy tácticas).
- **Nunca**: como hoy.

Bonus: lo mismo para la concentración en modo automático: si falla, la tarjeta dice «Falla por 2» y espera la misma
ventana antes de terminar el conjuro.

### P2. Ajustes de tirada a mano (las siete piezas, arregla §2 d)

> **Hecho (2026-12-10, `mesa/p2-ajustes`)**: el «±» de cada tirada del registro (`domain/ajustesTirada.ts`,
> `ui/mesa/AjustarTirada.tsx`): sumar/restar un dado o un número, repetir el d20 (nuevo, mayor o menor), ventaja o
> desventaja después, cambiar el d20. Se cambia la tirada misma, así que el impacto se recalcula (y la confirmación ya
> hecha cambia si no hay daño tirado); en el ataque de una criatura que espera (P1) también, solo su tirada de ataque.
> Lo aplicado no se toca. «Cuenta como éxito» no hizo falta aparte: en las salvaciones de conjuro ya lo da la
> Resistencia legendaria y en una tirada suelta se consigue con «cambiar el d20».

Cada tarjeta de tirada en el registro tiene un pequeño menú «Modificar»: **+ dado**, **± número**, **repetir**,
**cambiar valor**, **ventaja/desventaja**, **cuenta como éxito**. Lo puede usar quien tiró, el DM y quien tenga un rasgo
que lo permita. La tirada guarda la lista de ajustes (quién, con qué, de cuánto a cuánto) y se ve el original tachado:
«Ataque 12 → 18 (Inspiración bárdica de Bram: +6)». El «impacta / no impacta» y la ventana de P1 se recalculan solos.

Esto solo ya resuelve **cualquier** rasgo oficial o casero a mano, sin programarlo: el jugador elige la pieza y escribe
el origen. Es la red de seguridad del homebrew.

### P3. Atajos de rasgo sobre las piezas

> **Primera tanda hecha (2026-12-10, `mesa/p2-ajustes`)**: Suerte (2014 y 2024, también contra el ataque de una
> criatura que espera), Inspiración bárdica (la marca del bardo, en tus tiradas con d20) y Palabras cortantes
> (`domain/atajosTirada.ts`). Resistencia legendaria ya estaba en P1. Quedan Escudo bien hecho, Indomable, Alma de
> diamante, Presagio, metamagia y lo de seguir en pie.
>
> **Segunda tanda hecha (2026-12-10, `mesa/p3-reacciones`)**, con un repaso de todas las reacciones
> (`docs/hoja-de-ruta/REPASO-REACCIONES.md`): Indomable, Alma de diamante, Púas plateadas, Doblar la suerte, Augurio
> cósmico, los que dan desventaja o CA contra un ataque (también para un aliado), Absorber elementos ante salvaciones,
> Aguante de piedra y Contragolpe. La ventana del golpe se abre también por los atajos y por los aliados. Queda la
> metamagia, lo de seguir en pie y Presagio.
>
> **Tercera tanda hecha (2026-12-10, `mesa/p4-homebrew`)**: metamagia al lanzar (`domain/metamagia.ts`: chips en el
> diálogo de lanzar; Intensificado, Cuidadoso, Potenciado, Gemelo, Acelerado, Transmutado, Extendido; Distante y Sutil
> como nota; Buscador como atajo), Presagio (los d20 se guardan al descansar) y Aguante incansable (a 1 PV, solo).
> Queda Furia incansable y Fortaleza de no muerto (piden una salvación), y Presagio en la salvación de una criatura.

Con P1 y P2 hechos, automatizar un rasgo es decir qué pieza usa, cuándo sale y qué gasta. La app enseña el botón solo
cuando se puede y gasta lo suyo:

- Suerte / Lucky (2014 y 2024), Inspiración bárdica (con su diferencia de edición: 2014 cualquier tirada, 2024 al
  fallar), Palabras cortantes, Púas plateadas, Indomable, Alma de diamante, Presagio, Resistencia legendaria, Afortunado
  del mediano (este automático: es obligatorio).
- La metamagia entera según la tabla de §3.
- Lo de seguir en pie a 0 PV, dentro del automatismo «Caer a 0 PV».

### P4. Rasgo casero con disparador (para el bestiario homebrew)

> **Primera parte hecha (2026-12-10, `mesa/p4-homebrew`)**: la respuesta a una tirada. Un rasgo (casero o no) lleva
> `mecanicas: [{ tipo: 'respuesta', tirada, de, contra?, soloSiCambia?, pieza, cantidad?, reaccion? }]`
> (`RespuestaRasgo` en `tipos.ts`) y sale como atajo con la misma tabla que los oficiales (`atajosTirada.ts`,
> `atajoCasero`): en el registro, en la ventana del golpe (que espera por él) y en la salvación fallada. Gasta solo la
> reacción, su uso (`usosMax`) y su espacio (si es un conjuro con nivel). El editor es una línea discreta en el
> formulario de rasgo que se abre en una frase con huecos (`ui/EditorRespuesta.tsx`), sin pestañas, a lo Foundry
> (sus condiciones de activación) pero en castellano. Lo de *antes* de tirar (+1d4 a ataques y salvaciones, ventaja)
> ya se hacía con los efectos y modificadores del mismo formulario. Falta: las criaturas del bestiario casero (sus
> reacciones las lleva el Máster), «al recibir daño» y «al caer a 0» como disparadores, y «cuando alguien lanza un
> conjuro».

Un mismo editor para rasgos de personaje y habilidades de criatura, con cuatro preguntas cerradas:

1. **Cuándo**: antes de tirar · tras ver una tirada · al impactar · al recibir daño · al caer a 0 · al empezar/acabar
   el turno · cuando alguien lanza un conjuro.
2. **De quién**: la mía · de un aliado a X pies · de un enemigo a X pies · cualquiera.
3. **Qué hace**: una de las siete piezas (con su dado o número), o un efecto/estado, o daño.
4. **Qué gasta**: reacción · acción adicional · usos (por descanso o recarga 5-6) · puntos de un recurso · un espacio ·
   PV.

Las criaturas ya tienen la mitad de esto (`automatizacion: 'texto' | 'auto' | 'manual'` y `disparos` en
`HabilidadCriatura`). Lo que se programe en P3 se haría **con este mismo formato**, así los oficiales y los caseros
son lo mismo y no hay que tocar código por cada bicho nuevo. Lo que no encaje en las cuatro preguntas se queda como
nota con P2 a mano, que siempre funciona.

### P5. Cuánto automatiza cada uno

- **Por rasgo**: el DM puede poner cualquier rasgo o habilidad en «automático / botón / solo nota» (lo que ya existe
  para las pasivas de criatura, extendido a todo). Útil cuando un rasgo casero se automatiza mal.
- **Por jugador**: «mis salvaciones las tiro yo» (la app pide en vez de tirar) para quien disfruta tirando. Ya existe
  para la concentración; sería ampliar el mismo «pedir confirmación».
- **Preset de mesa**: al crear la campaña, tres opciones claras: *Fluida* (todo solo, ventana solo si alguien puede),
  *Táctica* (ventana siempre), *A mano* (nada se aplica solo; todo a un botón). Encaja con las reglas de mesa que ya se
  preguntan al crear la campaña.

## 5. Orden recomendado

1. **P1, ventana de respuesta**: arregla fallos que hoy ya pasan (Escudo, Esquiva asombrosa, Resistencia legendaria).
   Tamaño M.
2. **P2, ajustes de tirada a mano**: desbloquea todo el homebrew a mano desde el primer día. Tamaño M.
3. **P3 por tandas**: Suerte, Inspiración, Palabras cortantes, Resistencia legendaria y Escudo bien hecho primero
   (son los que salen cada sesión); luego metamagia; luego lo de seguir en pie. Tamaño M por tanda.
4. **P4, editor de rasgo casero**: cuando llegue el bestiario homebrew. Tamaño L.
5. **P5**: barato una vez hecho lo anterior. Tamaño S-M.

Lo que **no** haría: seguir automatizando rasgos sueltos con texto leído uno a uno sin P1 y P2 debajo. Cada uno nuevo
añadiría otro sitio donde la app decide sola sin dejar hueco.

## 6. Cambio en cómo trabajamos

La regla «Automatizar todo» (cada hueco reportado se arregla en toda su categoría) sigue valiendo, pero con este matiz:
automatizar un rasgo significa **dejarlo a un clic con los números hechos**, no que la app lo resuelva sin preguntar
cuando otro jugador podría responder. Si la dueña está de acuerdo, se apunta en la memoria y en la skill
`automatizar-reglas`.
