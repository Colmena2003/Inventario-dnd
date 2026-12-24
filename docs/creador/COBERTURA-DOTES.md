# Cobertura de las dotes

> Generado por `npx tsx scripts/cobertura-dotes.ts`. No editar a mano: lo que queda a mano se escribe en `src/domain/coberturaDotesPrueba.ts`.

- **Completa**: la app pide lo que haya que elegir y aplica o tira todo lo que tiene números.
- **Completa, con parte narrada**: lo mismo, y lo que falta es interpretación.
- **Parcial**: queda un paso con efecto en la partida que hace una persona; la última columna dice cuál.
- **Usos**: a nivel 5 y a nivel 20, con una característica de prueba. **Dónde actúa**: lo que cambia en la hoja y los módulos de `src/domain/` con su regla.

| Edición | Dotes | Completas | Con parte narrada | Parciales | Solo descritas |
|---|---|---|---|---|---|
| 2014 | 106 | 73 | 8 | 25 | 0 |
| 2024 | 197 | 144 | 9 | 44 | 0 |

## Nombres

- En las dos ediciones, con reglas distintas y guardadas por separado (50): Aberrant Dragonmark, Ability Score Improvement, Actor, Alert, Athlete, Charger, Chef, Crossbow Expert, Crusher, Defensive Duelist, Dual Wielder, Durable, Elemental Adept, Fey-Touched, Grappler, Great Weapon Master, Healer, Heavily Armored, Heavy Armor Master, Inspiring Leader, Keen Mind, Lightly Armored, Lucky, Mage Slayer, Magic Initiate, Medium Armor Master, Moderately Armored, Mounted Combatant, Observant, Piercer, Poisoner, Polearm Master, Resilient, Ritual Caster, Savage Attacker, Sentinel, Shadow-Touched, Sharpshooter, Shield Master, Skill Expert, Skilled, Skulker, Slasher, Spell Sniper, Tavern Brawler, Telekinetic, Telepathic, Tough, War Caster, Weapon Master.
- Solo en 2014 (56): Adept of the Black Robes, Adept of the Red Robes, Adept of the White Robes, Agent of Order, Artificer Initiate, Baleful Scion, Bountiful Luck, Cartomancer, Cohort of Chaos, Divinely Favored, Dragon Fear, Dragon Hide, Drow High Magic, Dungeon Delver, Dwarven Fortitude, Eldritch Adept, Elven Accuracy, Ember of the Fire Giant, Fade Away, Fey Teleportation, Fighting Initiate, Flames of Phlegethos, Fury of the Frost Giant, Gift of the Chromatic Dragon, Gift of the Gem Dragon, Gift of the Metallic Dragon, Guile of the Cloud Giant, Gunner, Infernal Constitution, Initiate of High Sorcery, Keenness of the Stone Giant, Knight of the Crown, Knight of the Rose, Knight of the Sword, Linguist, Martial Adept, Metamagic Adept, Mobile, Orcish Fury, Outlands Envoy, Planar Wanderer, Prodigy, Revenant Blade, Righteous Heritor, Rune Shaper, Scion of the Outer Planes, Second Chance, Soul of the Storm Giant, Squat Nimbleness, Squire of Solamnia, Strike of the Giants, Strixhaven Initiate, Strixhaven Mascot, Svirfneblin Magic, Vigor of the Hill Giant, Wood Elf Magic.
- Solo en 2024: 147.
- Repetidas dentro de una edición: ninguna.

## 2014

| Dote | Fuente y tipo | Requisitos | Se elige | Usos | Botones | Dónde actúa | Estado | Qué queda a mano |
|---|---|---|---|---|---|---|---|---|
| **Aberrant Dragonmark** | ERLW | Ninguna otra dracomarca | conjuros |  | Tirar el dado, Par: PV temporales, Impar: daño | car:con; conjuros en la ficha; `avanceNivel` `efectosDotes` `respuestasRasgo` | Parcial | el defecto y el aspecto de la marca se escriben a mano |
| **Ability Score Improvement** | PHB |  | característica |  |  | `progresion` | Completa |  |
| **Actor** | PHB |  |  |  |  | car:car; `pasivasDote` | Completa, con parte narrada | imitar voces y sonidos |
| **Adept of the Black Robes** | DSotDQ | Nivel 4, Dote Initiate of High Sorcery (Nuitari) | conjuros, característica de lanzamiento |  | Adept of the Black Robes | conjuros en la ficha; `efectosDotes` | Completa |  |
| **Adept of the Red Robes** | DSotDQ | Nivel 4, Dote Initiate of High Sorcery (Lunitari) | conjuros, característica de lanzamiento | 3 a 6, descanso largo |  | conjuros en la ficha; `respuestasRasgo` | Completa |  |
| **Adept of the White Robes** | DSotDQ | Nivel 4, Dote Initiate of High Sorcery (Solinari) | conjuros, característica de lanzamiento |  | Adept of the White Robes | conjuros en la ficha; `efectosDotes` `proteger` | Completa |  |
| **Agent of Order** | SatO | Nivel 4, Dote Scion of the Outer Planes (Lawful Outer Plane) | característica | 3 a 6, descanso largo | Agent of Order | `efectosDotes` | Completa |  |
| **Alert** | PHB |  |  |  |  | iniciativa; `iniciativaRasgos` | Parcial | la ventaja que da al atacante la condición Invisible no se quita sola; la de estar escondido o a oscuras, sí |
| **Artificer Initiate** | TCE |  | conjuros, herramienta |  |  | competencias o idiomas; conjuros en la ficha; `compendio` | Completa, con parte narrada | usar las herramientas como foco |
| **Athlete** | PHB |  | característica |  |  | `idiomasOrigen` `movimiento` `pasivasDote` | Completa |  |
| **Baleful Scion** | SatO | Nivel 4, Dote Scion of the Outer Planes (Evil Outer Plane) | característica | 3 a 6, descanso largo | Baleful Scion | `efectosDotes` `rasgosAuto` | Completa |  |
| **Bountiful Luck** | XGE | Halfling |  |  | Bountiful Luck | `efectosDotes` `respuestasRasgo` | Completa |  |
| **Cartomancer** | BMT | Nivel 4, Poder lanzar conjuros |  | 1, descanso largo | Cargar la carta, Lanzar la carta | conjuros en la ficha; `efectosDotes` | Parcial | el conjuro cargado en la carta se lanza eligiéndolo en la lista |
| **Charger** | PHB |  |  |  | Atacar, Empujar | `efectosDotes` | Parcial | un paso que la app anuncia al usarla (casi siempre, mover la ficha en el mapa) |
| **Chef** | TCE |  | característica | 3 a 6, descanso largo | Chef | competencias o idiomas; `efectosDotes` | Parcial | el 1d8 de más de la comida y las golosinas se tiran con su botón; quién come lo decide la mesa |
| **Cohort of Chaos** | SatO | Nivel 4, Dote Scion of the Outer Planes (Chaotic Outer Plane) | característica |  | Tirar 1d4, 1: furia de batalla, 2: campo disruptor, 3: sin ataduras, 4: vientos aullantes | `efectosDotes` | Parcial | los vientos y el campo disruptor no siguen a la ficha en el mapa |
| **Crossbow Expert** | PHB |  |  |  | Crossbow Expert | `efectosDotes` `pasivas` | Completa |  |
| **Crusher** | TCE |  | característica |  | Empujar, Crítico | `efectosDotes` | Parcial | un paso que la app anuncia al usarla (casi siempre, mover la ficha en el mapa) |
| **Defensive Duelist** | PHB | DES 13 |  |  | Defensive Duelist | `atajosTirada` `efectosDotes` | Completa |  |
| **Divinely Favored** | DSotDQ | Nivel 4, Campaña de Dragonlance | lista de conjuros, conjuros, característica de lanzamiento |  |  | conjuros en la ficha | Completa |  |
| **Dragon Fear** | XGE | Dragonborn | característica |  | Dragon Fear | `efectosDotes` | Parcial | un paso que la app anuncia al usarla (casi siempre, mover la ficha en el mapa) |
| **Dragon Hide** | XGE | Dragonborn | característica |  |  | `desarmado` `pasivasDote` | Completa |  |
| **Drow High Magic** | XGE | Elf (drow) |  |  |  | conjuros en la ficha | Completa |  |
| **Dual Wielder** | PHB |  |  |  |  | `efectosDotes` `pasivasDote` | Completa, con parte narrada | desenvainar dos armas a la vez |
| **Dungeon Delver** | PHB |  |  |  |  | ventaja | Parcial | la app no distingue las trampas: la ventaja y la resistencia las aplica el Máster |
| **Durable** | PHB |  |  |  |  | car:con; `efectosDotes` `pasivasDote` | Completa |  |
| **Dwarven Fortitude** | XGE | Dwarf |  |  | Dwarven Fortitude | car:con; `efectosDotes` | Completa |  |
| **Eldritch Adept** | TCE | Poder lanzar conjuros | tu invocación sobrenatural |  |  | `progresion` | Completa |  |
| **Elemental Adept** | PHB | Poder lanzar conjuros | tu tipo de daño |  |  | `compendio` `pasivasDote` | Completa |  |
| **Elven Accuracy** | XGE | Elf o Half-elf | característica |  |  | `pasivasDote` | Completa |  |
| **Ember of the Fire Giant** | BGG | Nivel 4, Dote Strike of the Giants (Fire Strike) | característica | 3 a 6, descanso largo | Ember of the Fire Giant | resistencia; `efectosDotes` | Completa |  |
| **Fade Away** | XGE | Gnome | característica | 1, descanso corto | Fade Away | `efectosDotes` | Completa |  |
| **Fey Teleportation** | XGE | Elf (high) | característica |  |  | competencias o idiomas; conjuros en la ficha | Completa |  |
| **Fey Touched** | TCE |  | característica, conjuros |  |  | conjuros en la ficha | Completa |  |
| **Fighting Initiate** | TCE | Competencia con armas marciales | tu estilo de combate |  |  |  | Completa |  |
| **Flames of Phlegethos** | XGE | Tiefling | característica |  | Envolverte en llamas, Quemar a quien te golpea | `efectosDotes` `pasivasDote` | Completa |  |
| **Fury of the Frost Giant** | BGG | Nivel 4, Dote Strike of the Giants (Frost Strike) | característica | 3 a 6, descanso largo | Fury of the Frost Giant | resistencia; `contraataque` | Completa |  |
| **Gift of the Chromatic Dragon** | FTD |  |  | 3 a 6, descanso largo | Arma de ácido, Arma de frío, Arma de fuego, Arma de relámpago, Arma de veneno | `efectosDotes` `proteger` | Completa |  |
| **Gift of the Gem Dragon** | FTD |  | característica | 3 a 6, descanso largo | Gift of the Gem Dragon | `contraataque` | Completa |  |
| **Gift of the Metallic Dragon** | FTD |  | característica de lanzamiento | 3 a 6, descanso largo | Gift of the Metallic Dragon | conjuros en la ficha; `atajosTirada` `efectosDotes` | Completa |  |
| **Grappler** | PHB | FUE 13 |  |  | Grappler | `apuntar` `efectosDotes` | Parcial | un paso que la app anuncia al usarla (casi siempre, mover la ficha en el mapa) |
| **Great Weapon Master** | PHB |  |  |  | Great Weapon Master | `efectosDotes` `pasivas` | Completa |  |
| **Guile of the Cloud Giant** | BGG | Nivel 4, Dote Strike of the Giants (Cloud Strike) | característica | 3 a 6, descanso largo | Guile of the Cloud Giant | `efectosDotes` `proteger` | Completa |  |
| **Gunner** | TCE |  |  |  |  | car:des; competencias o idiomas; `pasivas` | Completa |  |
| **Healer** | PHB |  |  |  | Healer | `efectosDotes` `pasivasDote` `plantillasTienda` | Parcial | el punto de golpe al estabilizar con el botiquín |
| **Heavily Armored** | PHB | Competencia con armadura media |  |  |  | car:fue; competencias o idiomas | Completa |  |
| **Heavy Armor Master** | PHB | Competencia con armadura pesada |  |  |  | car:fue; `pasivasDote` | Completa |  |
| **Infernal Constitution** | XGE | Tiefling |  |  |  | car:con, resistencia; `pasivasDote` | Completa |  |
| **Initiate of High Sorcery** | DSotDQ | Nivel 1 de hechicero, Campaña de Dragonlance; o Nivel 1 de mago, Campaña de Dragonlance; o Trasfondo Mage of High Sorcery, Campaña de Dragonlance | lista de conjuros, conjuros, característica de lanzamiento |  |  | conjuros en la ficha | Completa |  |
| **Inspiring Leader** | PHB | CAR 13 |  |  | Inspiring Leader | `efectosDotes` | Completa |  |
| **Keen Mind** | PHB |  |  |  |  | car:int; `accionesComunes` `efectosDotes` | Completa, con parte narrada | saber el norte, la hora y recordar |
| **Keenness of the Stone Giant** | BGG | Nivel 4, Dote Strike of the Giants (Stone Strike) | característica | 3 a 6, descanso largo | Lanzar la roca, Le ha dado | sentido:oscuridad; `efectosDotes` | Parcial | un paso que la app anuncia al usarla (casi siempre, mover la ficha en el mapa) |
| **Knight of the Crown** | DSotDQ | Nivel 4, Dote Squire of Solamnia | característica | 3 a 6, descanso largo | Knight of the Crown | `efectosDotes` | Completa |  |
| **Knight of the Rose** | DSotDQ | Nivel 4, Dote Squire of Solamnia | característica | 3 a 6, descanso largo | Knight of the Rose | `efectosDotes` | Completa |  |
| **Knight of the Sword** | DSotDQ | Nivel 4, Dote Squire of Solamnia | característica | 3 a 6, descanso largo | Golpe desmoralizador, Si la supera | `efectosDotes` | Completa |  |
| **Lightly Armored** | PHB |  | característica |  |  | competencias o idiomas | Completa |  |
| **Linguist** | PHB |  | idioma |  |  | car:int; competencias o idiomas | Completa, con parte narrada | escribir en clave |
| **Lucky** | PHB |  |  | 3, descanso largo |  | `atajosTirada` `iniciativaRasgos` `pasivasClase` | Completa |  |
| **Mage Slayer** | PHB |  |  |  | Mage Slayer | `contraataque` `efectosDotes` `golpesDeClase` `respuestasRasgo` | Completa |  |
| **Magic Initiate** | PHB |  | lista de conjuros, conjuros |  |  | conjuros en la ficha | Completa |  |
| **Martial Adept** | PHB |  | tus maniobras | 1, descanso corto | Otra maniobra | `maniobras` `recetaTexto` | Completa |  |
| **Medium Armor Master** | PHB | Competencia con armadura media |  |  |  | `pasivasDote` | Completa |  |
| **Metamagic Adept** | TCE | Poder lanzar conjuros | tus opciones de metamagia | 2, descanso largo |  | `compendio` | Completa |  |
| **Mobile** | PHB |  |  |  |  | vel:caminar; `pasivasDote` | Completa |  |
| **Moderately Armored** | PHB | Competencia con armadura ligera | característica |  |  | competencias o idiomas | Completa |  |
| **Mounted Combatant** | PHB |  |  |  |  | `pasivasDote` | Parcial | la app no lleva monturas: sale como recordatorio |
| **Observant** | PHB |  | característica |  |  | pasiva:percepcion, pasiva:investigacion; `accionesComunes` `efectosDotes` | Completa, con parte narrada | leer los labios |
| **Orcish Fury** | XGE | Half-orc | característica | 1, descanso corto | Orcish Fury | `atajosDano` `efectosDotes` | Parcial | el ataque de reacción tras Relentless Endurance se hace desde la barra |
| **Outlands Envoy** | SatO | Nivel 4, Dote Scion of the Outer Planes (the Outlands) | característica, característica de lanzamiento |  |  | conjuros en la ficha | Completa |  |
| **Piercer** | TCE |  | característica |  |  | `atajosDano` `pasivasDote` | Completa |  |
| **Planar Wanderer** | SatO | Nivel 4, Dote Scion of the Outer Planes | tipo de daño |  | Forzar un portal, Falla: 3d8 psíquico, Sentir portales | `compendio` `efectosDotes` | Parcial | un paso que la app anuncia al usarla (casi siempre, mover la ficha en el mapa) |
| **Poisoner** | TCE |  |  | 3 a 6, manual | Untar una dosis, Ha herido | competencias o idiomas; `efectosDotes` `herramientasManual` `pasivasDote` `plantillasTienda` | Completa |  |
| **Polearm Master** | PHB |  |  |  | Polearm Master | `efectosDotes` | Completa |  |
| **Prodigy** | XGE | Half-elf o Half-orc o Human | 1 habilidades, pericia, herramienta, idioma |  |  | competencias o idiomas | Completa |  |
| **Resilient** | PHB |  | característica |  |  | `compendio` | Completa |  |
| **Revenant Blade** | ERLW | Elf | característica |  |  | `hoja` `pasivasDote` | Completa |  |
| **Righteous Heritor** | SatO | Nivel 4, Dote Scion of the Outer Planes (Good Outer Plane) | característica | 3 a 6, descanso largo | Righteous Heritor | `proteger` | Completa |  |
| **Ritual Caster** | PHB | INT 13 o SAB 13 | lista de conjuros, conjuros |  |  | conjuros en la ficha | Parcial | los rituales que se encuentran después se añaden desde el compendio |
| **Rune Shaper** | BGG | Poder lanzar conjuros; o Trasfondo Rune Carver | conjuros, característica de lanzamiento |  |  | conjuros en la ficha | Parcial | las runas se eligen al coger la dote; cambiarlas al subir de nivel se hace en la ficha |
| **Savage Attacker** | PHB |  |  |  |  | `atajosDano` | Completa |  |
| **Scion of the Outer Planes** | SatO | Campaña de Planescape | tipo de daño, lista de conjuros, característica de lanzamiento |  |  | conjuros en la ficha | Completa |  |
| **Second Chance** | XGE | Halfling | característica | 1, descanso corto | Second Chance | `atajosTirada` `efectosDotes` `iniciativaRasgos` | Completa |  |
| **Sentinel** | PHB |  |  |  | Sentinel | `contraataque` `efectosDotes` `pasivasRaza` | Completa |  |
| **Shadow Touched** | TCE |  | característica, conjuros |  |  | conjuros en la ficha | Completa |  |
| **Sharpshooter** | PHB |  |  |  |  | `pasivas` | Completa |  |
| **Shield Master** | PHB |  |  |  | Shield Master | `efectosDotes` | Parcial | un paso que la app anuncia al usarla (casi siempre, mover la ficha en el mapa) |
| **Skill Expert** | TCE |  | característica, 1 habilidades, pericia |  |  | competencias o idiomas | Completa |  |
| **Skilled** | PHB |  | 3 habilidades o herramientas |  |  | `compendio` | Completa |  |
| **Skulker** | PHB | DES 13 |  |  |  | `pasivasDote` | Parcial | esconderse con poca luz y la luz tenue en Percepción salen como recordatorio |
| **Slasher** | TCE |  | característica |  | Cortar el tendón, Crítico | `efectosDotes` | Completa |  |
| **Soul of the Storm Giant** | BGG | Nivel 4, Dote Strike of the Giants (Storm Strike) | característica | 3 a 6, descanso largo | Soul of the Storm Giant | `efectosDotes` | Completa |  |
| **Spell Sniper** | PHB | Poder lanzar conjuros | lista de conjuros, conjuros |  |  | conjuros en la ficha; `pasivas` `pasivasDote` | Completa |  |
| **Squat Nimbleness** | XGE | Dwarf o Small race | característica, 1 habilidades |  |  | `pasivasDote` | Completa |  |
| **Squire of Solamnia** | DSotDQ | Nivel 1 de guerrero, Campaña de Dragonlance; o Nivel 1 de paladín, Campaña de Dragonlance; o Trasfondo Knight of Solamnia, Campaña de Dragonlance |  | 3 a 6, descanso largo | Squire of Solamnia | `efectosDotes` | Parcial | el coste de montar: la app no lleva monturas |
| **Strike of the Giants** | BGG | Competencia con armas marciales; o Trasfondo Giant Foundling | tu golpe de gigante | 3 a 6, descanso largo | Golpe de nube, Golpe de fuego, Golpe de escarcha, Golpe de colina, Golpe de piedra, Golpe de tormenta |  | Parcial | un paso que la app anuncia al usarla (casi siempre, mover la ficha en el mapa) |
| **Strixhaven Initiate** | SCC |  | lista de conjuros, conjuros, característica de lanzamiento |  |  | conjuros en la ficha | Completa |  |
| **Strixhaven Mascot** | SCC | Nivel 4, Dote Strixhaven Initiate |  | 1, descanso largo | Cambiarte por la mascota, Ataca la mascota | conjuros en la ficha; `efectosDotes` `teletransporte` | Parcial | un paso que la app anuncia al usarla (casi siempre, mover la ficha en el mapa) |
| **Svirfneblin Magic** | MTF | Gnome (deep) |  |  |  | conjuros en la ficha | Completa |  |
| **Tavern Brawler** | PHB |  | característica |  | Tavern Brawler | `efectosDotes` `hoja` | Parcial | un paso que la app anuncia al usarla (casi siempre, mover la ficha en el mapa) |
| **Telekinetic** | TCE |  | característica |  | Telekinetic | conjuros en la ficha; `efectosDotes` | Parcial | mover la ficha: se arrastra en el mapa; los 30 pies de más de Mage Hand |
| **Telepathic** | TCE |  | característica |  |  | conjuros en la ficha; `pasivasDote` | Completa, con parte narrada | hablar por telepatía |
| **Tough** | PHB |  |  |  |  | pvNivel | Completa |  |
| **Vigor of the Hill Giant** | BGG | Nivel 4, Dote Strike of the Giants (Hill Strike) | característica |  | Baluarte, Estómago de hierro | `efectosDotes` | Parcial | un paso que la app anuncia al usarla (casi siempre, mover la ficha en el mapa) |
| **War Caster** | PHB | Poder lanzar conjuros |  |  | War Caster | ventaja; `efectosDotes` | Completa, con parte narrada | lanzar con las manos ocupadas |
| **Weapon Master** | PHB |  | característica, armas |  |  | competencias o idiomas; `elegirDote` | Completa |  |
| **Wood Elf Magic** | XGE | Elf (wood) | conjuros |  |  | conjuros en la ficha | Completa |  |

## 2024

| Dote | Fuente y tipo | Requisitos | Se elige | Usos | Botones | Dónde actúa | Estado | Qué queda a mano |
|---|---|---|---|---|---|---|---|---|
| **Aberrant Anatomy** | RHW, Dracomarca | Campaña de Ravenloft |  |  | He sacado un 1, La he fallado | compHab, pericia, sentido:ciega; `efectosDotes` | Completa, con parte narrada | aguantar la respiración |
| **Aberrant Dragonmark** | EFA, Dracomarca | Campaña de Eberron, Ninguna otra dracomarca | conjuros | 1, descanso largo | Oleada: tirar el dado, Par: PV temporales, Impar: daño | conjuros en la ficha; `avanceNivel` `efectosDotes` `respuestasRasgo` | Completa |  |
| **Ability Score Improvement** | XPHB, General | Nivel 4 | característica |  |  | `progresion` | Completa |  |
| **Abjuration Adept** | AU, General | Nivel 4, Poder lanzar conjuros | característica |  | Abjuration Adept | conjuros en la ficha; `efectosDotes` | Completa |  |
| **Actor** | XPHB, General | Nivel 4, CAR 13 |  |  |  | car:car; `pasivasDote` | Completa, con parte narrada | imitar voces y sonidos |
| **Alert** | XPHB, Origen |  |  |  |  | `iniciativaRasgos` | Completa |  |
| **Arcane Artist** | AU, Origen |  | característica de lanzamiento | 1, descanso largo | Arcane Artist | conjuros en la ficha; `efectosDotes` | Completa |  |
| **Arcane Eloquence** | AU, Origen |  | característica de lanzamiento |  |  | conjuros en la ficha; `respuestasRasgo` | Completa |  |
| **Arcane Infiltrator** | AU, Origen |  | característica de lanzamiento | 3 a 6, descanso largo | Arcane Infiltrator | conjuros en la ficha; `efectosDotes` | Completa |  |
| **Arcane Omens** | AU, Origen |  | característica de lanzamiento | 3 a 6, descanso largo | Arcane Omens | conjuros en la ficha; `efectosDotes` `respuestasRasgo` | Completa |  |
| **Arcane Overload** | AU, Origen |  | característica de lanzamiento | 1, descanso largo | Arcane Overload | conjuros en la ficha; `atajosDano` `efectosDotes` | Completa |  |
| **Arcane Safeguard** | AU, Origen |  | característica de lanzamiento | 3 a 6, descanso largo | Resistance, Ayuda que ampara | conjuros en la ficha; `efectosDotes` | Completa |  |
| **Arcane Undertaker** | AU, Origen |  | conjuros, característica de lanzamiento | 1, descanso largo | Arcane Undertaker | conjuros en la ficha; `efectosDotes` `respuestasRasgo` | Completa |  |
| **Arcane Warrior** | AU, Estilo de combate | Rasgo Estilo de combate | conjuros, característica de lanzamiento |  |  | conjuros en la ficha | Completa |  |
| **Archery** | XPHB, Estilo de combate | Rasgo Estilo de combate |  |  |  | ataque:dist | Completa |  |
| **Athlete** | XPHB, General | Nivel 4, FUE 13; o Nivel 4, DES 13 | característica |  |  | `idiomasOrigen` `movimiento` `pasivasDote` | Completa |  |
| **Blessed Warrior** | XPHB, Estilo de combate | Rasgo Estilo de combate de paladín | conjuros |  |  | conjuros en la ficha | Completa |  |
| **Blind Fighting** | XPHB, Estilo de combate | Rasgo Estilo de combate |  |  |  | sentido:ciega | Completa |  |
| **Bloodlust** | ABH, General | Nivel 4 | característica | 3 a 6, descanso largo | Bloodlust | `efectosDotes` `pasivasDote` | Completa |  |
| **Bomber** | ABH, General | Nivel 4 |  |  |  | car:des; `pasivas` | Completa |  |
| **Boon of Blazing Dawn** | ABH, Don épico | Nivel 19 | característica |  | Boon of Blazing Dawn | inmunidad; `efectosDotes` | Completa |  |
| **Boon of Bloodshed** | FRHoF, Don épico | Nivel 19 | característica |  | Boon of Bloodshed | `efectosDotes` `pasivasDote` | Completa |  |
| **Boon of Bountiful Health** | FRHoF, Don épico | Nivel 19 | característica |  |  | `pasivasDote` | Completa |  |
| **Boon of Combat Prowess** | XPHB, Don épico | Nivel 19 | característica |  |  | `ajustesTirada` `respuestasRasgo` | Completa |  |
| **Boon of Communication** | FRHoF, Don épico | Nivel 19 | característica |  |  | `pasivasDote` | Completa, con parte narrada | entender idiomas y la telepatía |
| **Boon of Desperate Resilience** | FRHoF, Don épico | Nivel 19 | característica |  |  | `pasivasDote` | Completa |  |
| **Boon of Dimensional Travel** | XPHB, Don épico | Nivel 19 | característica |  | Boon of Dimensional Travel | `efectosDotes` | Completa |  |
| **Boon of Energy Resistance** | XPHB, Don épico | Nivel 19 | característica, tipo de daño |  | Devolver la energía | `efectosDotes` `elegirDote` | Completa |  |
| **Boon of Erupting Spellpower** | AU, Don épico | Nivel 19, Poder lanzar conjuros | característica | 1, descanso corto | Sobrecargar el conjuro, Derribar a los dañados | `atajosDano` `efectosDotes` `iniciativaRasgos` | Completa |  |
| **Boon of Exquisite Radiance** | FRHoF, Don épico | Nivel 19 | característica | 1, descanso largo | Boon of Exquisite Radiance | `atajosDano` `efectosDotes` | Parcial | que lo que matas no pueda volver como muerto viviente |
| **Boon of Fate** | XPHB, Don épico | Nivel 19 | característica |  |  | `iniciativaRasgos` `respuestasRasgo` | Completa |  |
| **Boon of Fluid Forms** | FRHoF, Don épico | Nivel 19 | característica | 1, descanso largo | Boon of Fluid Forms |  | Parcial | la forma (bestia, humanoide o monstruosidad de hasta desafío 10) la pone el Máster; el botón la anuncia |
| **Boon of Fortitude** | XPHB, Don épico | Nivel 19 | característica |  |  | pvMax; `pasivasDote` | Completa |  |
| **Boon of Fortune's Favor** | FRHoF, Don épico | Nivel 19 | característica |  |  | `respuestasRasgo` | Completa |  |
| **Boon of Irresistible Offense** | XPHB, Don épico | Nivel 19 | característica |  | Boon of Irresistible Offense | `efectosDotes` `pasivasDote` | Completa |  |
| **Boon of Looming Shadows** | ABH, Don épico | Nivel 19 | característica |  | Silueta danzante, Estirón sombrío | `efectosDotes` | Completa |  |
| **Boon of Magic School Mastery** | AU, Don épico | Nivel 19, Poder lanzar conjuros | característica, lista de conjuros, conjuros |  |  | conjuros en la ficha | Completa |  |
| **Boon of Misty Escape** | ABH, Don épico | Nivel 19 | característica | 1, descanso largo | Boon of Misty Escape | conjuros en la ficha; `efectosDotes` `pasivasNivel` | Completa |  |
| **Boon of Poison Mastery** | FRHoF, Don épico | Nivel 19 | característica |  | Boon of Poison Mastery | inmunidad, inmuneCondicion; `atajosDano` `efectosDotes` | Completa |  |
| **Boon of Recovery** | XPHB, Don épico | Nivel 19 | característica | 10, descanso largo | Recuperar vitalidad, Último aguante | `efectosDotes` | Completa |  |
| **Boon of Revelry** | FRHoF, Don épico | Nivel 19 | característica |  |  | conjuros en la ficha | Parcial | que quien baila no pueda lanzar conjuros verbales, y que el daño no rompa la concentración |
| **Boon of Siberys** | EFA, Don épico | Nivel 19, Campaña de Eberron | característica, lista de conjuros, conjuros, característica de lanzamiento |  |  | conjuros en la ficha | Completa |  |
| **Boon of Skill** | XPHB, Don épico | Nivel 19 | característica, pericia |  |  | compHab; competencias o idiomas | Completa |  |
| **Boon of Speed** | XPHB, Don épico | Nivel 19 | característica |  | Boon of Speed | vel:caminar; `efectosDotes` | Completa |  |
| **Boon of Spell Recall** | XPHB, Don épico | Nivel 19, Poder lanzar conjuros | característica |  | Tirar 1d4, Ha salido | `efectosDotes` | Parcial | el 1d4 se tira con su botón después de lanzar, y él devuelve el espacio |
| **Boon of Terror** | FRHoF, Don épico | Nivel 19 |  | 1, descanso corto | Boon of Terror | car:car, compHab, pericia, inmuneCondicion; `efectosDotes` | Parcial | un paso que la app anuncia al usarla (casi siempre, mover la ficha en el mapa) |
| **Boon of the Bright Sun** | FRHoF, Don épico | Nivel 19 | característica |  | Presencia de luz, Luz fortificante | `efectosDotes` | Parcial | disipar la oscuridad mágica y dar los PV temporales cada turno se pulsan |
| **Boon of the Furious Storm** | FRHoF, Don épico | Nivel 19, Poder lanzar conjuros | característica |  |  | resistencia; `pasivasDote` | Completa |  |
| **Boon of the Iron Mind** | AU, Don épico | Nivel 19 | característica |  |  | `pasivasDote` | Completa |  |
| **Boon of the Night Spirit** | XPHB, Don épico | Nivel 19 | característica |  | Fundirse con las sombras, Forma sombría | `efectosDotes` | Parcial | la forma sombría se enciende y se apaga a mano según la luz |
| **Boon of the Soul Drinker** | FRHoF, Don épico | Nivel 19 | característica | 1, descanso corto | Boon of the Soul Drinker | resistencia; `efectosDotes` | Completa |  |
| **Boon of Truesight** | XPHB, Don épico | Nivel 19 | característica |  |  | sentido:verdadera | Completa |  |
| **Charger** | XPHB, General | Nivel 4, FUE 13; o Nivel 4, DES 13 | característica |  | Más daño, Empujar | `efectosDotes` | Parcial | un paso que la app anuncia al usarla (casi siempre, mover la ficha en el mapa) |
| **Chef** | XPHB, General | Nivel 4 | característica | 3 a 6, descanso largo | Chef | competencias o idiomas; `efectosDotes` | Parcial | el 1d8 de más de la comida y las golosinas se tiran con su botón; quién come lo decide la mesa |
| **Child of the Sun** | LFL, Origen |  | característica de lanzamiento |  |  | conjuros en la ficha; `pasivasClase` | Parcial | que el daño no rompa la concentración de Faerie Fire lanzado sin espacio |
| **Cloying Mists** | ABH, General | Nivel 4 | característica |  |  | conjuros en la ficha | Parcial | los 5 pies menos de velocidad de los enemigos dentro de la niebla |
| **Cold Caster** | FRHoF, General | Nivel 4 | característica, lista de conjuros, conjuros |  | Cold Caster | conjuros en la ficha; `efectosDotes` | Completa |  |
| **Conjuration Adept** | AU, General | Nivel 4, Poder lanzar conjuros | característica |  |  | conjuros en la ficha; `pasivasDote` | Completa |  |
| **Crafter** | XPHB, Origen |  | herramienta |  |  | competencias o idiomas; `compendio` `tiendas` | Parcial | el objeto de Fast Crafting se añade desde el compendio |
| **Crossbow Expert** | XPHB, General | Nivel 4, DES 13 |  |  |  | car:des; `efectosDotes` `pasivas` | Completa |  |
| **Crusher** | XPHB, General | Nivel 4 | característica |  | Empujar, Crítico | `efectosDotes` | Parcial | un paso que la app anuncia al usarla (casi siempre, mover la ficha en el mapa) |
| **Cult of the Dragon Initiate** | FRHoF, Origen |  | idioma | 1, descanso corto | Terror de dragón, Inspirado por el miedo | competencias o idiomas; `efectosDotes` | Completa |  |
| **Defense** | XPHB, Estilo de combate | Rasgo Estilo de combate |  |  |  | `estilosCombate` `nombresBg3` `opcionesUso` | Completa |  |
| **Defensive Duelist** | XPHB, General | Nivel 4, DES 13 |  |  | Defensive Duelist | car:des; `atajosTirada` `efectosDotes` | Completa |  |
| **Delicious Pain** | ABH, General | Nivel 4 | característica | 1, descanso corto | Delicious Pain | `efectosDotes` `proteger` | Completa |  |
| **Divination Adept** | AU, General | Nivel 4, Poder lanzar conjuros | característica | 1, descanso largo | Divination Adept | conjuros en la ficha; `efectosDotes` `respuestasRasgo` | Completa |  |
| **Dragonscarred** | FRHoF, General | Nivel 4, Dote Cult of the Dragon Initiate | característica, tipo de daño |  | Terror de dragón | `efectosDotes` | Completa |  |
| **Druidic Warrior** | XPHB, Estilo de combate | Rasgo Estilo de combate de explorador | conjuros |  |  | conjuros en la ficha | Completa |  |
| **Dual Wielder** | XPHB, General | Nivel 4, FUE 13; o Nivel 4, DES 13 | característica |  | Dual Wielder | `efectosDotes` `pasivasDote` | Completa |  |
| **Dueling** | XPHB, Estilo de combate | Rasgo Estilo de combate |  |  |  | `estilosCombate` | Completa |  |
| **Durable** | XPHB, General | Nivel 4 |  |  | Durable | car:con, ventaja; `efectosDotes` `pasivasDote` | Completa |  |
| **Echoing Soul** | RHW, Dracomarca | Campaña de Ravenloft | 2 habilidades, pericia, idioma |  | He sacado un 1, La he fallado | competencias o idiomas; `efectosDotes` `elegirDote` | Completa |  |
| **Elemental Adept** | XPHB, General | Nivel 4, Poder lanzar conjuros | característica, tu tipo de daño |  |  | `compendio` `pasivasDote` | Completa |  |
| **Elemental Familiar** | AU, General | Nivel 4, Dote Familiar Friend | característica |  | Elemental Familiar | `efectosDotes` | Parcial | la resistencia que gana el familiar |
| **Emerald Enclave Fledgling** | FRHoF, Origen |  | característica de lanzamiento |  | Emerald Enclave Fledgling | conjuros en la ficha; `efectosDotes` | Parcial | un paso que la app anuncia al usarla (casi siempre, mover la ficha en el mapa) |
| **Enchantment Adept** | AU, General | Nivel 4, Poder lanzar conjuros | característica |  |  | conjuros en la ficha | Completa, con parte narrada | lanzar sin componentes |
| **Enclave Magic** | FRHoF, General | Nivel 4, Dote Emerald Enclave Fledgling | característica |  |  | conjuros en la ficha | Parcial | que Beast Sense sin espacio no pida concentración |
| **Evocation Adept** | AU, General | Nivel 4, Poder lanzar conjuros | característica |  | Un dado de golpe, Dos dados de golpe | conjuros en la ficha; `efectosDotes` | Completa |  |
| **Fairy Trickster** | FRHoF, General | Nivel 4 | característica | 3 a 6, descanso largo | Fairy Trickster | `efectosDotes` `pasivasDote` | Completa |  |
| **Familiar Friend** | AU, Origen |  | característica de lanzamiento | 3 a 6, descanso largo |  | conjuros en la ficha; `companeros` `efectosDotes` `respuestasRasgo` | Parcial | que el familiar esté a 5 pies lo comprueba quien pulsa |
| **Fey-Touched** | XPHB, General | Nivel 4 | característica, conjuros |  |  | conjuros en la ficha | Completa |  |
| **Gathered Whispers** | RHW, Dracomarca | Campaña de Ravenloft | característica de lanzamiento | 3 a 6, descanso largo | He sacado un 1, La he fallado | conjuros en la ficha; `atajosTirada` `efectosDotes` | Completa, con parte narrada | lanzar sin componentes |
| **Genie Magic** | FRHoF, General | Nivel 4 | característica | 1, descanso largo | Genie Magic | `efectosDotes` | Parcial | un paso que la app anuncia al usarla (casi siempre, mover la ficha en el mapa) |
| **Grappler** | XPHB, General | Nivel 4, FUE 13; o Nivel 4, DES 13 | característica |  | Grappler | `apuntar` `efectosDotes` | Parcial | un paso que la app anuncia al usarla (casi siempre, mover la ficha en el mapa) |
| **Great Weapon Fighting** | XPHB, Estilo de combate | Rasgo Estilo de combate |  |  |  | `estilosCombate` | Completa |  |
| **Great Weapon Master** | XPHB, General | Nivel 4, FUE 13 |  |  | Great Weapon Master | car:fue; `efectosDotes` `pasivas` | Completa |  |
| **Greater Aberrant Mark** | EFA, General | Nivel 4, Dote Aberrant Dragonmark |  | 3 a 6, descanso largo | Greater Aberrant Mark | car:con; `efectosDotes` `respuestasRasgo` | Parcial | un paso que la app anuncia al usarla (casi siempre, mover la ficha en el mapa) |
| **Greater Mark of Detection** | EFA, General | Nivel 4, Dote Mark of Detection | característica |  | Greater Mark of Detection | `efectosDotes` | Completa |  |
| **Greater Mark of Finding** | EFA, General | Nivel 4, Dote Mark of Finding | característica |  |  |  | Parcial | el alcance doble de Hunter’s Mark sin espacio y quitar la invisibilidad |
| **Greater Mark of Handling** | EFA, General | Nivel 4, Dote Mark of Handling | característica | 3 a 6, descanso largo | Someter animal, Ordenar a la montura | `efectosDotes` | Parcial | un paso que la app anuncia al usarla (casi siempre, mover la ficha en el mapa) |
| **Greater Mark of Healing** | EFA, General | Nivel 4, Dote Mark of Healing | característica |  |  | `conjurosOtorgados` `pasivasDote` | Completa |  |
| **Greater Mark of Hospitality** | EFA, General | Nivel 4, Dote Mark of Hospitality | característica | 1, descanso largo | Greater Mark of Hospitality | `efectosDotes` | Parcial | un paso que la app anuncia al usarla (casi siempre, mover la ficha en el mapa) |
| **Greater Mark of Making** | EFA, General | Nivel 4, Dote Mark of Making | característica |  |  | `conjuros` | Completa |  |
| **Greater Mark of Passage** | EFA, General | Nivel 4, Dote Mark of Passage | característica |  | Greater Mark of Passage | `efectosDotes` | Parcial | un paso que la app anuncia al usarla (casi siempre, mover la ficha en el mapa) |
| **Greater Mark of Scribing** | EFA, General | Nivel 4, Dote Mark of Scribing | característica | 1, descanso largo | Greater Mark of Scribing | `efectosDotes` | Completa |  |
| **Greater Mark of Sentinel** | EFA, General | Nivel 4, Dote Mark of Sentinel | característica |  | Greater Mark of Sentinel | `efectosDotes` | Completa |  |
| **Greater Mark of Shadow** | EFA, General | Nivel 4, Dote Mark of Shadow | característica |  |  | `conjuros` | Completa |  |
| **Greater Mark of Storm** | EFA, General | Nivel 4, Dote Mark of Storm | característica |  | Greater Mark of Storm | `efectosDotes` | Completa |  |
| **Greater Mark of Warding** | EFA, General | Nivel 4, Dote Mark of Warding | característica | 3 a 6, descanso largo | Greater Mark of Warding | `efectosDotes` `respuestasRasgo` | Completa |  |
| **Harper Agent** | FRHoF, Origen |  | instrumento |  |  | competencias o idiomas | Completa, con parte narrada | ayudar desde 30 pies |
| **Harper Teamwork** | FRHoF, General | Nivel 4, Dote Harper Agent | característica |  | Palabras hirientes, Voluntad que inspira | `efectosDotes` | Parcial | un paso que la app anuncia al usarla (casi siempre, mover la ficha en el mapa) |
| **Healer** | XPHB, Origen |  |  |  | Healer | `efectosDotes` `pasivasDote` `plantillasTienda` | Completa |  |
| **Heavily Armored** | XPHB, General | Nivel 4, Competencia con armadura media | característica |  |  | competencias o idiomas | Completa |  |
| **Heavy Armor Master** | XPHB, General | Nivel 4, Competencia con armadura pesada | característica |  |  | `pasivasDote` | Completa |  |
| **Illusion Adept** | AU, General | Nivel 4, Poder lanzar conjuros | característica |  |  | conjuros en la ficha | Completa, con parte narrada | lanzar sin componentes |
| **Inspiring Leader** | XPHB, General | Nivel 4, SAB 13; o Nivel 4, CAR 13 | característica |  | Inspiring Leader | `efectosDotes` | Completa |  |
| **Interception** | XPHB, Estilo de combate | Rasgo Estilo de combate |  |  | Interception | `proteger` | Completa |  |
| **Keen Mind** | XPHB, General | Nivel 4, INT 13 | 1 habilidades |  | Keen Mind | car:int; `accionesComunes` `efectosDotes` | Completa |  |
| **Light Bringer** | ABH, General | Nivel 4 | característica, lista de conjuros, conjuros | 1, descanso corto | Curarte al sol, Luz solar | conjuros en la ficha; `efectosDotes` | Parcial | un paso que la app anuncia al usarla (casi siempre, mover la ficha en el mapa) |
| **Lightly Armored** | XPHB, General | Nivel 4 | característica |  |  | competencias o idiomas | Completa |  |
| **Living Shadow** | RHW, Dracomarca | Campaña de Ravenloft | característica de lanzamiento | 3 a 6, descanso largo | Golpe alargado, He sacado un 1, La he fallado, Voluntad de la sombra | conjuros en la ficha; `efectosDotes` | Completa, con parte narrada | lanzar sin componentes |
| **Lordly Resolve** | FRHoF, General | Nivel 4, Dote Lords' Alliance Agent | característica | 1, descanso largo | Lordly Resolve | `efectosDotes` | Completa |  |
| **Lords' Alliance Agent** | FRHoF, Origen |  |  |  | Lords' Alliance Agent | `efectosDotes` | Completa |  |
| **Love Bites** | ABH, General | Nivel 4 | característica | 1, descanso corto | Love Bites | `efectosDotes` | Completa |  |
| **Lucky** | XPHB, Origen |  |  |  |  | `atajosTirada` `iniciativaRasgos` `pasivasClase` | Completa |  |
| **Mage Slayer** | XPHB, General | Nivel 4 | característica | 1, descanso corto | Mage Slayer | `contraataque` `efectosDotes` `golpesDeClase` `respuestasRasgo` | Completa |  |
| **Magic Connoisseur** | AU, General | Nivel 4, Dote Magic Initiate | característica, lista de conjuros, conjuros, característica de lanzamiento |  |  | conjuros en la ficha | Completa |  |
| **Magic Initiate** | XPHB, Origen |  | lista de conjuros, conjuros, característica de lanzamiento |  |  | conjuros en la ficha | Completa |  |
| **Mark of Detection** | EFA, Dracomarca | Campaña de Eberron, Ninguna otra dracomarca | característica de lanzamiento |  |  | conjuros en la ficha | Completa |  |
| **Mark of Finding** | EFA, Dracomarca | Campaña de Eberron, Ninguna otra dracomarca | característica de lanzamiento |  |  | conjuros en la ficha | Completa |  |
| **Mark of Handling** | EFA, Dracomarca | Campaña de Eberron, Ninguna otra dracomarca | característica de lanzamiento |  |  | conjuros en la ficha; `idiomasOrigen` | Parcial | que Animal Friendship y Speak with Animals valgan también con monstruosidades |
| **Mark of Healing** | EFA, Dracomarca | Campaña de Eberron, Ninguna otra dracomarca | característica de lanzamiento |  |  | conjuros en la ficha; `idiomasOrigen` | Completa |  |
| **Mark of Hospitality** | EFA, Dracomarca | Campaña de Eberron, Ninguna otra dracomarca | característica de lanzamiento |  |  | conjuros en la ficha; `idiomasOrigen` | Completa |  |
| **Mark of Making** | EFA, Dracomarca | Campaña de Eberron, Ninguna otra dracomarca | característica de lanzamiento |  |  | conjuros en la ficha; `idiomasOrigen` | Completa |  |
| **Mark of Passage** | EFA, Dracomarca | Campaña de Eberron, Ninguna otra dracomarca | característica de lanzamiento |  |  | conjuros en la ficha; `idiomasOrigen` `pasivasDote` | Completa |  |
| **Mark of Scribing** | EFA, Dracomarca | Campaña de Eberron, Ninguna otra dracomarca | característica de lanzamiento |  |  | conjuros en la ficha; `idiomasOrigen` | Completa |  |
| **Mark of Sentinel** | EFA, Dracomarca | Campaña de Eberron, Ninguna otra dracomarca | característica de lanzamiento | 3 a 6, descanso largo | Mark of Sentinel | conjuros en la ficha; `efectosDotes` `idiomasOrigen` `proteger` | Completa |  |
| **Mark of Shadow** | EFA, Dracomarca | Campaña de Eberron, Ninguna otra dracomarca | característica de lanzamiento |  |  | conjuros en la ficha; `idiomasOrigen` | Completa |  |
| **Mark of Storm** | EFA, Dracomarca | Campaña de Eberron, Ninguna otra dracomarca | característica de lanzamiento |  |  | resistencia; conjuros en la ficha | Completa |  |
| **Mark of Warding** | EFA, Dracomarca | Campaña de Eberron, Ninguna otra dracomarca | característica de lanzamiento |  |  | conjuros en la ficha; `idiomasOrigen` | Completa |  |
| **Martial Weapon Training** | XPHB, General | Nivel 4 | característica |  |  | competencias o idiomas | Completa |  |
| **Medium Armor Master** | XPHB, General | Nivel 4, Competencia con armadura media | característica |  |  | `pasivasDote` | Completa |  |
| **Mist Walker** | RHW, Dracomarca | Campaña de Ravenloft |  | 3 a 6, descanso largo | Paso de niebla, Raíces envenenadas | `efectosDotes` | Parcial | las Raíces envenenadas se pulsan: la app no cuenta los días en un sitio |
| **Moderately Armored** | XPHB, General | Nivel 4, Competencia con armadura ligera | característica |  |  | competencias o idiomas | Completa |  |
| **Mounted Combatant** | XPHB, General | Nivel 4 | característica |  |  | `pasivasDote` | Parcial | la app no lleva monturas: sale como recordatorio |
| **Musician** | XPHB, Origen |  | instrumento |  | Musician | competencias o idiomas; `compendio` `efectosDotes` | Completa |  |
| **Mythal Touched** | FRHoF, General | Nivel 4 | característica | 3 a 6, descanso largo | Tirar en la tabla, 1–2: estallido, 11–13: aturde, 14–17: +2 a la CA | `efectosDotes` | Parcial | un paso que la app anuncia al usarla (casi siempre, mover la ficha en el mapa) |
| **Necromancy Adept** | AU, General | Nivel 4, Poder lanzar conjuros | característica |  | Un dado de golpe, Dos dados de golpe | conjuros en la ficha; `efectosDotes` | Completa |  |
| **Observant** | XPHB, General | Nivel 4, INT 13; o Nivel 4, SAB 13 | característica, 1 habilidades |  | Observant | `accionesComunes` `efectosDotes` | Completa |  |
| **Order's Resilience** | FRHoF, General | Nivel 4, Dote Tyro of the Gauntlet | característica |  |  | `movimiento` `pasivasClase` | Completa |  |
| **Otherworldly Familiar** | AU, General | Nivel 4, Dote Familiar Friend | característica |  |  |  | Parcial | la resistencia y el paso entre objetos del familiar |
| **Piercer** | XPHB, General | Nivel 4 | característica |  |  | `atajosDano` `pasivasDote` | Completa |  |
| **Poisoner** | XPHB, General | Nivel 4 | característica | 3 a 6, manual | Untar una dosis, Ha herido | competencias o idiomas; `efectosDotes` `herramientasManual` `pasivasDote` `plantillasTienda` | Completa |  |
| **Polearm Master** | XPHB, General | Nivel 4, FUE 13; o Nivel 4, DES 13 | característica |  | Polearm Master | `efectosDotes` | Completa |  |
| **Portal Jumper** | AU, Origen |  | tipo de daño | 3 a 6, descanso largo | Portal Jumper | `efectosDotes` `rasgosAuto` | Completa |  |
| **Potent Dragonmark** | EFA, General | Nivel 4 | característica | 1, descanso corto | Potent Dragonmark | `efectosDotes` | Parcial | sin espacios de conjuro no tiene efecto en la app |
| **Protection** | XPHB, Estilo de combate | Rasgo Estilo de combate |  |  | Protection | `atajosTirada` `efectosDotes` | Completa |  |
| **Purple Dragon Commandant** | FRHoF, General | Nivel 4, Dote Purple Dragon Rook; o Competencia con armas marciales | característica | 3 a 6, descanso largo | Purple Dragon Commandant | `efectosDotes` `pasivasDote` | Completa |  |
| **Purple Dragon Rook** | FRHoF, Origen |  | 1 habilidades | 1, descanso largo | Purple Dragon Rook | `efectosDotes` `iniciativaRasgos` | Completa |  |
| **Putrefy** | ABH, General | Nivel 4 | característica | 1, descanso corto | Putrefy | `efectosDotes` | Completa |  |
| **Rebuke** | ABH, General | Nivel 4 | característica | 1, descanso corto | Rebuke | `efectosDotes` | Completa |  |
| **Resilient** | XPHB, General | Nivel 4 | característica |  |  | `compendio` | Completa |  |
| **Ritual Caster** | XPHB, General | Nivel 4, INT 13; o Nivel 4, SAB 13; o Nivel 4, CAR 13 | característica, conjuros |  |  | conjuros en la ficha | Parcial | Quick Ritual (lanzar un ritual con su tiempo normal, una vez al día) |
| **Savage Attacker** | XPHB, Origen |  |  |  |  | `atajosDano` | Completa |  |
| **Second Skin** | RHW, Dracomarca | Campaña de Ravenloft | característica de lanzamiento |  | Se da el detonante, La he fallado, Sin usos: aturdido | conjuros en la ficha; `efectosDotes` | Parcial | un paso que la app anuncia al usarla (casi siempre, mover la ficha en el mapa) |
| **Sentinel** | XPHB, General | Nivel 4, FUE 13; o Nivel 4, DES 13 | característica |  |  | `contraataque` `efectosDotes` `pasivasRaza` | Completa |  |
| **Shadow-Touched** | XPHB, General | Nivel 4 | característica, conjuros |  |  | conjuros en la ficha | Completa |  |
| **Shadowmoor Hexer** | LFL, Origen |  | característica de lanzamiento |  | Shadowmoor Hexer | conjuros en la ficha; `efectosDotes` | Completa |  |
| **Sharp Eye** | RHW, Origen |  |  | 3 a 6, descanso largo | Sharp Eye | `efectosDotes` `respuestasRasgo` | Completa |  |
| **Sharpshooter** | XPHB, General | Nivel 4, DES 13 |  |  |  | car:des; `pasivas` | Completa |  |
| **Shield Master** | XPHB, General | Nivel 4, Competencia con escudos |  |  | Golpe de escudo: derribar, Golpe de escudo: empujar, Interponer el escudo | car:fue; `efectosDotes` | Parcial | un paso que la app anuncia al usarla (casi siempre, mover la ficha en el mapa) |
| **Skill Expert** | XPHB, General | Nivel 4 | característica, 1 habilidades, pericia |  |  | competencias o idiomas | Completa |  |
| **Skilled** | XPHB, Origen |  | 3 habilidades o herramientas |  |  | `compendio` | Completa |  |
| **Skulker** | XPHB, General | Nivel 4, DES 13 |  |  |  | car:des, sentido:ciega; `pasivasDote` | Completa |  |
| **Slasher** | XPHB, General | Nivel 4 | característica |  | Cortar el tendón, Crítico | `efectosDotes` | Completa |  |
| **Soothing Familiar** | AU, General | Nivel 4, Dote Familiar Friend | característica |  |  |  | Parcial | tratar los 1 y 2 al curar como 3: depende de dónde esté el familiar |
| **Speedy** | XPHB, General | Nivel 4, DES 13; o Nivel 4, CON 13 | característica |  |  | vel:caminar; `pasivasDote` | Completa |  |
| **Spell Resistant** | AU, General | Nivel 4 | característica, tipo de daño | 3 a 6, descanso largo | Spell Resistant | `efectosDotes` `respuestasRasgo` | Completa |  |
| **Spell Sniper** | XPHB, General | Nivel 4, Poder lanzar conjuros | característica |  |  | `pasivas` `pasivasDote` | Completa |  |
| **Spell Subterfuge** | AU, General | Nivel 4, Poder lanzar conjuros | característica | 3, descanso largo | Spell Subterfuge | `efectosDotes` | Parcial | un paso que la app anuncia al usarla (casi siempre, mover la ficha en el mapa) |
| **Spellfire Adept** | FRHoF, General | Nivel 4, Dote Spellfire Spark; o Rasgo Lanzamiento de conjuros o Magia de pacto | característica |  | Un dado de golpe, Dos dados de golpe | `efectosDotes` `pasivasDote` | Completa |  |
| **Spellfire Spark** | FRHoF, Origen |  | característica de lanzamiento | 3 a 6, descanso largo | Spellfire Spark | conjuros en la ficha; `efectosDotes` `proteger` | Completa |  |
| **Street Justice** | FRHoF, General | Nivel 4 | característica |  |  | `apuntar` | Parcial | la CD de escapar de cadenas y cuerdas |
| **Survivor** | RHW, Origen |  |  | 1, descanso largo | Survivor | `efectosDotes` `iniciativaRasgos` `pasivasNivel` `respuestasRasgo` | Completa |  |
| **Symbiotic Being** | RHW, Dracomarca | Campaña de Ravenloft | 1 habilidades, idioma | 3 a 6, descanso largo | He sacado un 1, La he fallado | competencias o idiomas; `efectosDotes` `respuestasRasgo` | Parcial | un paso que la app anuncia al usarla (casi siempre, mover la ficha en el mapa) |
| **Tavern Brawler** | XPHB, Origen |  |  |  | Tavern Brawler | competencias o idiomas; `efectosDotes` `hoja` | Parcial | un paso que la app anuncia al usarla (casi siempre, mover la ficha en el mapa) |
| **Telekinetic** | XPHB, General | Nivel 4 | característica |  | Telekinetic | conjuros en la ficha; `efectosDotes` | Parcial | mover la ficha: se arrastra en el mapa; los 30 pies de más de Mage Hand |
| **Telepathic** | XPHB, General | Nivel 4 | característica |  |  | conjuros en la ficha; `pasivasDote` | Completa |  |
| **Thrown Weapon Fighting** | XPHB, Estilo de combate | Rasgo Estilo de combate |  |  |  | `estilosCombate` | Completa |  |
| **Tireless Reveler** | ABH, Origen |  |  | 3 a 6, descanso corto | Tireless Reveler | `efectosDotes` | Completa |  |
| **Touch of Death** | RHW, Dracomarca | Campaña de Ravenloft | característica de lanzamiento |  |  | conjuros en la ficha; `pasivasDote` | Completa |  |
| **Tough** | XPHB, Origen |  |  |  |  | pvNivel | Completa |  |
| **Transmutation Adept** | AU, General | Nivel 4, Poder lanzar conjuros | característica |  | Transmutation Adept | conjuros en la ficha; `efectosDotes` | Completa |  |
| **Transmuted Anatomy** | AU, Origen |  |  | 3 a 6, descanso largo | Transmuted Anatomy | vel:caminar, ventaja; `efectosDotes` `respuestasRasgo` | Completa |  |
| **Treacherous Allure** | ABH, General | Nivel 4 | característica |  |  | conjuros en la ficha; `apuntar` | Completa |  |
| **Two-Weapon Fighting** | XPHB, Estilo de combate | Rasgo Estilo de combate |  |  |  | `estilosCombate` | Completa |  |
| **Tyro of the Gauntlet** | FRHoF, Origen |  |  |  | Tyro of the Gauntlet | `efectosDotes` | Parcial | un paso que la app anuncia al usarla (casi siempre, mover la ficha en el mapa) |
| **Unarmed Fighting** | XPHB, Estilo de combate | Rasgo Estilo de combate |  |  | Unarmed Fighting | `efectosDotes` | Completa |  |
| **Vampire Hunter** | ABH, Origen |  |  | 1, descanso corto | Vampire Hunter | ventaja; `efectosDotes` `proteger` | Completa |  |
| **Vampire Touched** | ABH, General | Nivel 4 | característica, conjuros |  |  | conjuros en la ficha | Completa |  |
| **Vampire's Plaything** | ABH, Origen |  |  | 3 a 6, descanso largo | Correr, Retirarse | `efectosDotes` | Parcial | la poción o el antitoxina de cada descanso se añade desde el compendio |
| **War Caster** | XPHB, General | Nivel 4, Poder lanzar conjuros | característica |  | War Caster | ventaja; `efectosDotes` | Completa, con parte narrada | lanzar con las manos ocupadas |
| **Warlike Familiar** | AU, General | Nivel 4, Dote Familiar Friend | característica, característica de lanzamiento |  | Warlike Familiar | conjuros en la ficha; `atajosTirada` `efectosDotes` | Completa |  |
| **Watchers** | RHW, Dracomarca | Campaña de Ravenloft | característica de lanzamiento |  | He sacado un 1, La he fallado | conjuros en la ficha; `efectosDotes` | Completa |  |
| **Weapon Master** | XPHB, General | Nivel 4 | característica |  |  | `elegirDote` | Completa |  |
| **Zhentarim Ruffian** | FRHoF, Origen |  |  |  |  | `atajosDano` `iniciativaRasgos` | Parcial | la ventaja de los aliados en la iniciativa la marca cada uno |
| **Zhentarim Tactics** | FRHoF, General | Nivel 4, Dote Zhentarim Ruffian | característica |  |  | `contraataque` `elegirDote` | Completa |  |
