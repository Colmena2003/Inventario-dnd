# Registro de la ficha y el creador (auditoría jugable, 2.ª vuelta, 2026-12-31)

Rama `cofre/aud2-ficha` (sale de `cofre/auditoria-2`). Lista de comprobación: `matriz-ficha.md`. Capturas (fuera del
repositorio): `auditoria-capturas/2026-12-31-ficha/`. Todo en el Supabase de mentira de este PC, con campañas de princesas.

## Fallos

### F-1 · Al entrar como pícaro en multiclase, la pericia no podía ir a la habilidad recién elegida (reglas, 2014 y 2024)

- **Recorrido:** Mulán (Guerrera 5, Atletismo de la raza, Intimidación y Percepción del trasfondo) sube a nivel 6 cogiendo
  Pícaro 1. Elige Sigilo como habilidad de multiclase y pasa a «Pericias».
- **Evidencia:** la lista de pericias no tenía Sigilo. Además, la lista de la habilidad de multiclase ofrecía Atletismo,
  Intimidación y Percepción, que ya tenía por la raza y el trasfondo: se podía gastar la elección en algo que no daba nada.
- **Texto oficial:** Expertise, Pícaro 2014: «choose two of your skill proficiencies, or one of your skill proficiencies and
  your proficiency with thieves' tools»; Pícaro 2024: «You gain Expertise in two of your skill proficiencies of your choice».
  La habilidad del nivel ya es una de sus competencias.
- **Arreglo:** `091e3c25`. `opcionesExperto` y `motivoExperto` cuentan las habilidades que da el mismo nivel; la lista de
  multiclase y `faltaMulticlase` miran todas las competencias (`competentesEn`), no solo las de la clase.
- **Prueba:** `multiclase.test.ts`, «entrar como pícaro siendo de otra clase» (2014 y 2024; falla sin el arreglo).
- **Verificación en la web:** la lista de multiclase ya no trae Atletismo, Intimidación ni Percepción; Sigilo sale en
  pericias; la ficha queda con Sigilo +7 y Atletismo +9 (competencia +3 doble). **Arreglado.**

### F-4 · La clériga (y el paladín) de 2024 salían del creador sin ataque cuerpo a cuerpo (impide jugar)

- **Recorrido:** jugadora nueva, clériga 2024 con el equipo A (lo hace `s1-preparar.ts`). Ficha e inventario grupal.
- **Evidencia:** «Cuerpo a cuerpo —» y «Mejor ataque +1» (el desarmado) con la maza puesta: el creador ponía el escudo en la
  mano del arma y la maza en la otra, porque los equipaba por el orden del kit. Las cinco jugadoras de la primera sesión
  (Blancanieves, Aurora, Bella) lo tenían.
- **Texto oficial (equipo del compendio):** clérigo 2024 «(A) Chain Shirt, Shield, Mace…»; paladín 2024 «(A) Chain Mail,
  Shield, Longsword…». No es una regla: es el orden de los objetos.
- **Arreglo:** `1d625a4e` (`creador.ts`, `equiparLoQueSePueda`): en «Cuerpo a cuerpo» va primero un arma, luego el escudo
  y luego las demás armas (si sobra una segunda arma, el escudo sigue entrando, como en el guerrero de 2014).
- **Prueba:** `progresion.test.ts`, «el arma va en la mano del arma aunque el escudo llegue antes».
- **Verificación en la web:** `e2e/auditoria/f-clerigo.ts` (Rapunzel): «Cuerpo a cuerpo +1 · 1d6−1 contundente», CA 16.
  **Arreglado** para lo que se cree desde ahora; las ya creadas lo arreglan con doble clic (quitar y volver a poner el
  escudo). No hay migración: no se pierde nada y cambiar la mano de alguien sin preguntar podría pisar lo que eligió.

### F-3 · El creador dejaba elegir otra vez un conjuro que ya daba la especie o una dote (uso)

- **Recorrido:** Jasmine, maga 2024 con Sage (Magic Initiate: Fire Bolt, Mage Hand y Shield). En «Conjuros» elige Fire
  Bolt como truco de mago y Shield en el libro.
- **Evidencia:** las cartas lo dejaban y la etapa salía con ✓, pero el pie decía «2 decisiones pendientes» sin decir cuáles
  (el motivo solo estaba en el aviso flotante: «Fire Bolt ya está en la ficha: elige otro»).
- **Arreglo:** `f8846c71` (`PasoConjuros.tsx`): la carta queda bloqueada con «Ya lo tienes por tu origen o una dote».
- **Verificación en la web:** Fire Bolt y Shield bloqueados con ese texto; los demás, libres; «Todo decidido». **Arreglado.**

### F-2 · Las cartas de los conjuros de ataque enseñaban «1d20» en vez del daño (uso)

- **Recorrido:** creador, etapa Conjuros: Chill Touch, Fire Bolt, Ray of Frost…
- **Evidencia:** el pie de la carta decía «1d20» (la tirada de ataque) y no el daño; la tabla de conjuros sí decía
  «Ataque · 1d10 necrótico».
- **Arreglo:** `08dda67f` (`piezasConjuros.tsx`): «Ataque» y el dado de daño o cura.
- **Verificación en la web:** «Ataque 1d10 fuego», «Ataque 1d10 necrótico», «3d6 fuego Salv. DES». **Arreglado.**

### F-5 · Con Erudito de evocación, un conjuro de otra escuela decía «Olvida antes un conjuro de los tuyos» (uso)

- **Recorrido:** Jasmine sube a Mago 3 y elige Evoker. Aprende Misty Step y Alter Self y mira Hold Person.
- **Evidencia:** la carta decía «Olvida antes un conjuro de los tuyos», cuando lo que quedaba eran los dos huecos de
  Evocation Savant («choose two Wizard spells from the Evocation school…»), que solo admiten evocación.
- **Arreglo:** `8537b8b6` (`magiaNivel.ts`, `motivoAprender`): si lo que queda libre no lo admite, dice qué queda.
- **Prueba:** `magiaNivel.test.ts`, «Evocation Savant: … dice qué queda» (falla sin el arreglo).
- **Verificación en la web:** «Te queda por aprender: de evocación»; Shatter y Scorching Ray entran. **Arreglado.**

## Dudas de diseño (no cambiadas)

- **D-1 · «Para: Solo el DM (privado)» no oculta las tiradas.** Mulán elige «Solo el DM» en el registro y tira Sigilo:
  Jasmine la ve. El selector es solo para mensajes; las tiradas ocultas van con el ojo, y entonces no las ve ni el Máster
  («solo las ves tú»). Una jugadora que quiera tirar a escondidas para el Máster no puede.
  Opciones: (a) que «Para» valga también para las tiradas (como el «/gmroll» de Roll20: la ven quien tira y a quien va;
  toca registro y permisos); (b) dejarlo y que el selector diga «Mensaje para» y, con un privado elegido, avise de que las
  tiradas siguen siendo para todos. Recomiendo (a): es lo que se espera al verlo junto a los dados.
- **D-2 · Equipar un objeto que pide sintonización lo sintoniza al momento.** Las reglas piden un descanso corto
  centrado en el objeto. Opciones: (a) dejarlo (menos clics); (b) que quede «por sintonizar» hasta el siguiente descanso
  corto. Recomiendo (a) con una regla de mesa si a alguien le importa.
- **D-3 · Druídico y Jerga de ladrones salen para elegir como idioma en 2014.** El compendio las describe como lenguas
  secretas del druida («the secret language of druids») y del pícaro; el texto de la tabla de idiomas de 2014 no está en
  el compendio, así que no lo doy por fallo. Opciones: (a) quitarlas de la lista de 2014; (b) dejarlas «lo decide la mesa».
- **D-4 · Un personaje «A mano» de nivel 3 sale sin rasgos de clase** (el bárbaro sin Rage). El editor solo añade los de
  la subclase. Opciones: (a) botón «Añadir los rasgos de su clase» como el de la subclase; (b) dejarlo así (es «a mano»).

## Observaciones menores (sin cambiar)

- La tarjeta de los PV tirados al subir de nivel y la de los dados de golpe del descanso ofrecen «Daño 8 / Curar»: un clic
  de más cura otra vez.
- El aviso flotante de Eldritch Blast en la ficha dice «Daño 1d10 fuerza» y al lanzarlo «1d10+3» (con Agonizing Blast).
- En el editor a mano, «PV actuales / máximos» enseña la base (48) y la vista previa el total con la CON de raza y mejora
  (54): es correcto, pero confunde.
- Con la cota de malla o el kit de la clase, casi todos los personajes nuevos salen «Cargados» (−10 pies): es la regla de
  carga decidida; se apaga en Herramientas.
- «Humano variante» deja en sus rasgos la nota «Aprende 1 idioma a elegir» aunque ya lo haya elegido.
- Mago con Magic Initiate o elfo: Detect Magic y Misty Step salen dos veces (libro y especie). Es correcto (la de la
  especie lleva su uso gratis), aunque se ve repetido.

## Bloqueos

Ninguno. No probados: descanso largo, bardo, otra jugadora viendo la ficha de una compañera (solo el registro).
