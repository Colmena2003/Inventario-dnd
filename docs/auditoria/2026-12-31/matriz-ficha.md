# Matriz de la ficha y el creador (auditoría jugable, 2.ª vuelta, 2026-12-31)

Área: ficha, creador de personajes, subida de nivel, conjuros y rasgos de la ficha, dados y registro fuera de combate,
Herramientas, Automatismos y copia de campaña. Campaña de prueba local «Prueba Pocahontas» (y su copia importada), Máster
«Hada Madrina», con las cinco jugadoras de `s1-preparar.ts` y las nuevas Mulán, Jasmine, Moana, Tiana y Rapunzel, en el
Supabase de mentira de este PC. Navegadores Chromium que siguen abiertos entre pasos (`e2e/auditoria/f-run.ts`: uno por
persona) y `e2e/auditoria/f-clerigo.ts`. Pantalla 1920×1080.

**Estado:** *probado desde la web* = lo ejecuté en el navegador · *no probado* = sin ejecutar · *bloqueado* = no se pudo.
Roles: M = Máster, J = jugadora, O = otra jugadora mirando. Registro de fallos: `registro-ficha.md` (F-n).

## Creador

| Qué | Rol | Resultado | Estado |
|---|---|---|---|
| Guerrero 2014 «Paso a paso»: Human (Variant) con dote (Great Weapon Master), Soldier, matriz estándar, equipo del kit | J | CA 19 (cota 16 + escudo 2 + Defensa 1), PV 12, salvaciones FUE/CON, habilidad repetida del trasfondo pide otra | probado desde la web |
| Maga 2024 «Paso a paso»: Elf (High Elf Lineage) con truco, Sage con Magic Initiate, 3 trucos y 6 del libro | J | CD 13 / +5, 4 preparados + Shield siempre preparado; **F-3** (repetir un conjuro de la dote) y **F-2** (carta «1d20») | probado desde la web |
| Clériga 2024 «Paso a paso» (la de `s1-preparar`, kit A) | J | **F-4**: salía sin ataque cuerpo a cuerpo (escudo en la mano del arma). Arreglado | probado desde la web |
| Brujo 2014 «Paso a paso»: Tiefling, Charlatan, The Fiend, Eldritch Blast | J | CD 13 / +5, 2 trucos y 2 conocidos, Thaumaturgy de la raza | probado desde la web |
| Artífice 2014 (de `s1-preparar`) | J | Gran clava +1 1d8−1, ballesta +4 1d8+2 | probado desde la web |
| Pícaro (como multiclase de la guerrera) | J | **F-1**. Arreglado | probado desde la web |
| Bárbaro 3 «A mano» | J | CA 15 (sin armadura 10+DES+CON), botón «Poner 35» PV; sin rasgos de clase (es «a mano») | probado desde la web |
| Borrador a medias al recargar | J | Se conserva | probado desde la web |
| Mezcla 2014 y 2024 en la misma campaña | M | Cada ficha con su edición | probado desde la web |
| Bardo | J | — | no probado (se hizo brujo) |

## Subida de nivel

| Qué | Rol | Resultado | Estado |
|---|---|---|---|
| Guerrera 1→5 (2014): PV fijo y tirado, Battle Master con 3 maniobras y herramienta, mejora +1 FUE +1 CON con PV retroactivos, Extra Attack, competencia +3 | J | Todo cuadra con el manual (PV 46, dados de superioridad 4/4, CD maniobras 14) | probado desde la web |
| Multiclase 5→6 a Pícaro: requisitos, habilidad, pericias, herramientas de ladrón | J | Requisitos bien; **F-1** arreglado | probado desde la web |
| Maga 2024 1→5: Scholar (solo competentes), Evoker y Evocation Savant, dote Alert al 4, truco nuevo, conjuros de nivel 3 | J | Preparados 4/5/6/7/9 y espacios 2/3/4+2/4+3/4+3+2, CD 14 al 5, Alert +2/+3 a la iniciativa, Detect Magic y Misty Step de la especie al 3 y al 5; **F-5** arreglado | probado desde la web |
| Brujo 2014 1→3: invocaciones (Agonizing Blast, Devil's Sight), Pact of the Tome con 3 trucos | J | Espacios de pacto 1→2 y nivel 1→2; Eldritch Blast 1d10+3 | probado desde la web |

## Cálculos de la ficha

| Qué | Resultado | Estado |
|---|---|---|
| CA con armadura / escudo / sin armadura / Mage Armor / anillo | 19 → 17 al quitar el escudo; 15 bárbaro; 11 → 14 con Mage Armor; +1 con Ring of Protection | probado desde la web |
| Bono de ataque y daño | Espada larga +6 1d8+3; a dos manos 1d10+3 sin escudo; daga sutil con DES | probado desde la web |
| Salvaciones, habilidades y pericias | Atletismo +9 y Sigilo +7 con pericia al nivel 6 | probado desde la web |
| Competencia por nivel | +2 → +3 al nivel 5 | probado desde la web |
| Iniciativa, percepción pasiva | Iniciativa con Alert; pasiva 14, y 9 envenenada (−5 por desventaja) | probado desde la web |
| Espacios, CD y ataque de conjuros | Mago, brujo y clérigo cuadran | probado desde la web |
| Carga | FUE × 15 lb en kg; Cargado −10 pies (herramienta «Carga variante») | probado desde la web |
| Equipar y desequipar | Doble clic quita y pone el escudo y la ficha cambia | probado desde la web |
| Sintonización | Al equiparse el anillo, 1/3 | probado desde la web |
| Condiciones | Envenenado: desventaja en ataques y pasiva −5 | probado desde la web |
| Efectos | Mage Armor 8 h en «Efectos activos» | probado desde la web |

## Descansos, recursos y dados

| Qué | Rol | Resultado | Estado |
|---|---|---|---|
| Second Wind (1d10 + nivel de guerrero, no el total) | J | Cura 11 y gasta el uso | probado desde la web |
| Descanso corto con dado de golpe | J | +8 PV, vuelve Second Wind | probado desde la web |
| Descanso largo | J | — | no probado |
| Ataque con ventaja (clic derecho) | J | Dos d20, coge el alto; ofrece Ataque preciso | probado desde la web |
| Sigilo con cota de malla | J | Desventaja sola | probado desde la web |
| Tirada «Solo el DM» con el selector «Para» | J, O, M | **D-1**: el selector es solo para mensajes; la tirada la vio otra jugadora | probado desde la web |
| Tirada pedida por el Máster (salvación DES CD 14) | M, J | Le sale a cada una; la jugadora tira desde el registro | probado desde la web |
| Lo que ve el Máster y otra jugadora | M, O | Mismo registro; «¿Impacta?» solo lo confirma quien tira o el DM | probado desde la web |

## Campaña

| Qué | Rol | Resultado | Estado |
|---|---|---|---|
| Editar el personaje a mano | J | FUE base +1 → ataque +7, daño +4 | probado desde la web |
| Herramientas: apagar «Carga variante» | M | Tras «Guardar», la jugadora pasa a 30 pies y «Normal» | probado desde la web |
| Automatismos: «Rasgos que se aplican solos» en Nada | M, J | Second Wind ya no cura solo: solo la tarjeta | probado desde la web |
| Descargar una copia e importarla como campaña nueva | M | Multiclase, pericias, CA y habilidades intactas | probado desde la web |
