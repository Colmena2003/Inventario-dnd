# Diario del Cofre

Reglas, ficha, creador, compendio, servidor y todo lo de fuera del tablero. Es un registro de lo hecho, no una lista de
tareas (esa es `docs/HOJA-DE-RUTA.md`). Lo escribe quien hace el cambio. Lo más nuevo, arriba. «PC 1» y «PC 2» son los
dos ordenadores con los que se trabajó hasta diciembre de 2026.
Cada entrada: fecha, tarea, qué se hizo y dónde, qué falta, rama o PR, y si hay SQL esperando permiso.

## Servidor (Supabase)
(Lo pone al día la tarea C-1. El PC 1 lo mira antes de probar el tablero con la campaña real.)
- SQL aplicado (lo hace el PC 1): hasta el `28` (`28-cerrar-una-fila` el 2026-12-21, migración `cerrar_una_fila`; `27-iniciativa` el 2026-12-21, migración `27-iniciativa`; `26-cofres-llaves` el 2026-12-13; `25-cofres` el 2026-12-10; `22-investigacion` el 2026-12-05; `23-turnos-cumbre` y `24-puertas` el 2026-12-09; `17` el 2026-12-01; `18-tiradas-criatura` y `19-atlas` el 2026-12-02; `20-pnj-registro` y `21-tiendas` el 2026-12-02, INC-8 en `cofre/incidencias`; todo con el sí de la dueña).
- Campañas en tablas: **todas** (11 de 11) desde el 2026-12-21. <campaña-C> y <campaña-D> pasaron ese día con `pasar_a_tablas` (respaldo en `respaldos`, motivo «antes de pasar a tablas»; personajes, objetos, registro, biblioteca y tesoro comprobados iguales). Las nuevas se crean en una fila y pasan a tablas al momento.

## Pide a la Mesa
(Lo que el Cofre necesita que cambie el PC 1.)
- **C2, tablero de detective, pasa al Cofre** (decidido por la dueña el 2026-12-02): lo hace el PC 2 como herramienta
  del cofre (`docs/hoja-de-ruta/TABLERO-INVESTIGACION.md`). Quitad C2 de vuestro M-10 en `PC1-MESA.md`; C3 sigue
  siendo vuestro. Usará `TableroLienzo` sin cambios, como el Atlas; si necesita tocar `src/tablero/`, os lo pido aquí.
- **Tiendas en el tablero de investigación** (encargo de las tiendas, punto 9; 2026-12-14, rama
  `cofre/tiendas-escaparate`): que tiendas, vendedores y objetos de tienda se puedan clavar en el tablero. Los datos
  están preparados en `src/domain/tiendasTablero.ts`, sin tocar el tablero: tipos `tienda` | `vendedor` | `articulo`
  (`TIPOS_ENLACE_TIENDA`, `NOMBRE_ENLACE_TIENDA`), `fichaTiendaTablero(e, tipo, id, esDm)` (como `fichaDe` de
  `ui/investigacion/Investigacion.tsx`: null si ya no existe, `fuera` si no está a la vista) y `traiblesTienda(e, tipo,
  esDm)` (como `traibles`). Ids: la tienda y el vendedor, el id de la tienda; el objeto, `tiendaId:articuloId`. Si el
  vendedor es una persona del registro o el objeto sale de una ficha de la Biblioteca, `enlaceVendedor` y
  `enlaceArticulo` devuelven el enlace que ya existe (`conocido` / `objeto`), que abre su ficha de verdad. Falta: sumar
  los tres tipos a `TipoEnlace`/`TIPOS_ENLACE` y a los `switch` del tablero, y el botón «Abrir su ficha» (ir a Tiendas).
  Sin SQL: el enlace va dentro de los datos de la pieza. Probado en `tiendasEscaparate.test.ts`.

## Pendiente (repaso del 2026-12-05)
(Hecho fuera del PC 2, a petición de la dueña, cruzando `PC2-COFRE.md` con este diario y las ramas sin fusionar.
El PC 2 lo corrige si algo ya está hecho en una rama que no está aquí.)
- **Hecho:** C-3, C-4, C-5, C-7 y lo primero de C-6 (tamaño, idiomas, herramientas y pericias, conjuros a elegir).
- **C-1, a medias:** pasar a tablas <campaña-C> y <campaña-D>; cerrar `leer_party`/`guardar_party` (con su permiso); el bloqueo
  de la cuota de 200 MB por campaña.
- **C-2** (`mejora/comparativa-ataques`): sin hacer.
- **C-6:** el resto de `PENDIENTE-AUTOMATIZAR.md`.
- **C-8, crafteo:** sin empezar (la herramienta sigue con `pronto: true`).
- **C-9:** solo si la dueña lo pide.
- **Pedido por la Mesa:** ~~aplicar las reglas de mesa `descansos` y `critico`~~ hecho el 2026-12-06 en `cofre/reglas-mesa` (publicado en main 2fe7019): `REGLAS_SIN_APLICAR` queda vacía.
- **Tiendas:** aviso al Máster cuando llega una oferta; la ventanita del regateo en la Mesa (la pone el PC 1). Con el
  escaparate (2026-12-14) el regateo pasa al trueque, cuyos avisos solo están en la web del cofre: si la Mesa los quiere,
  `AvisoTrueque` y `PuertaTrastienda` de `ui/tiendas/` se montan igual que en `App.tsx`.
- **Ramas sin fusionar en `main`** (revisado el 2026-12-21): `claude/keen-curie-to6tya` (PR #43) está cerrada y superada:
  sus servicios, historial, rebajas y reposición se rehicieron sobre el rediseño (PR #111 y el de rebajas), sin SQL; su
  `22-tienda-completa.sql` NO se aplica. Queda `cofre/incidencias` (`INCIDENCIAS.md`). Ya dentro y para
  borrar con permiso: `cofre/tablero-investigacion`, `cofre/restos-auditoria`, `cofre/fichas-mayus`,
  `cofre/cajon-alternar`, `funcion/a-huecos-combate-3`.

## Diario

### 2027-01-03 · Ronda 140 del repaso: notas que ahora hacen su número

- **Alcance** (`ALARGA` y `ALARGA_PUNOS` en `hoja.ts`): Dreadnaught, Lunging Attack 2014, Potion of Giant Size y, solo desarmado (`punos`), Elemental Attunement 2024 y Fangs of the Fire Snake. Este último, en dos opciones de 1 de ki. El golpe desarmado enseña su alcance.
- **Bladesong**: `salv:concentracion`, y en 2024 INT para atacar con armas en las que se es competente.
- **Golpe desarmado**: `NO_SON_ARMA` (`desarmado.ts`), dos rasgos con «fang» en el nombre que le cambiaban el dado.
- **Objetos** (`pasivasObjeto.ts`): `conArmasDeObjeto`, `competentePorObjeto`, `usaCarisma`, `esArmaduraDemonio`, `esGuantesLadron` y el anillo elemental de 2024 (`apuntar.ts`). Forzar cerraduras: `alForzar` en `pedidas.ts`.
- **Carga**: Peerless Athlete y Enhance Ability de Fuerza, las dos de 2014 (`reglas.ts`).
- Siguen en nota: +CD de ki del Dragonhide Belt, resistencia del Shield of Missile Attraction, +3 de la Mace of Smiting a constructos y los anillos elementales de 2014 (solo «los de su plano»). Prueba: `notasConNumero.test.ts`.

### 2027-01-03 · Ronda 138 del repaso: conjuros que solo dejaban una nota

- **Glibness**: `minimoD20` con `aplicaA` vale solo para esa característica y sus habilidades (`hoja.ts`).
- **Beacon of Hope**: `curaAlMaximo` (`efectos.ts`) en conjuros, rasgos y objetos.
- **Dados que restan al daño**: un modificador de `dano`, `dano:cac` o `dano:dist` con `dado: '-1d4'`. Lo tiran `tiradaDano` (`ataques.ts`) y `tirarDanos` (`ataqueCriatura.ts`) después de doblar el crítico. Con Reducir el daño no baja de 1. `partes` admite ya dados que restan (`dados.ts`).
- **Daño de más en criaturas**: el `danoExtra` de un efecto va en su texto y `ataqueCriatura.ts` solo miraba `dado`. Agrandar no les sumaba nada.
- **Viento**: `protegeDe` (`apuntar.ts`) distingue arma a distancia, conjuro y cuerpo a cuerpo.
- A mano: el dado de Ray of Enfeeblement en el daño de conjuros y rasgos de un **personaje** (lo dice su efecto), y la mitad de daño de su versión de 2014. Prueba: `notasQueAplican.test.ts`.

### 2027-01-03 · Ronda 137 del repaso: pedir con herramientas y rasgos que solo eran texto
- «Pedir una tirada» tiene Herramienta: propone su característica y cada uno la tira con su competencia y su pericia (`QueTirada` de tipo `herramienta`).
- **Alter Self** solo dejaba notas: la adaptación acuática da ahora velocidad de nado y las armas naturales cambian el golpe desarmado (1d6 del tipo
  elegido; +1 en 2014, característica de lanzamiento en 2024). **Wondrous Alteration** (2024): 2d6, y ventaja en Engaño o para concentrarse.
- **Accursed Specter** (Hexblade 2014) daba 4 PV temporales a un aliado: ahora trae el espectro con los suyos y el Carisma al ataque.
  **Mantle of Whispers** (2014) va en dos pasos: capturar la sombra con la reacción y usarla con la acción.
- **A mano:** Tinker's Magic de 2024 (crear el objeto en el inventario), Master Scrivener (el pergamino) y correr bajo el agua como adicional.

### 2027-01-03 · Ronda 136 del repaso: pruebas con herramientas
- No había forma de tirar con una herramienta, salvo las de ladrón en la cerradura de un cofre. `pruebasHerramienta.ts` da la prueba de cada
  una: la característica que dice su ficha de 2024 (en 2014 se propone la misma), competencia, Talento fiable y los `+1d4` de las marcas del dragón y
  del vedalken, que solo eran una nota. Salen en la pestaña Tiradas de la hoja del tablero, con FUE a CAR para cambiar la característica de la
  próxima, y en el buscador rápido (Ctrl + K).
- **Pericia:** Experto del pícaro con las de ladrón no contaba en ningún sitio, tampoco al forzar un cofre; Tool Expertise (artífice 2014) y Fire
  Rune (caballero de las runas), tampoco. Aprendiz de mucho se sumaba a la competencia entera al forzar: corregido.
- **A mano:** los vehículos tiran con DES, que los manuales no fijan; la ventaja de 2024 por dominar a la vez la herramienta y la habilidad.

### 2027-01-03 · Ronda 135 del repaso: inspiración mágica del bardo y reacciones en el móvil
- **Magical Inspiration** [TCE, 2014, bardo 2] no hacía nada: el dado solo salía en las tiradas de d20. Ahora `inspiracionMagica.ts` lo apunta en el
  efecto de quien lo recibe. Al lanzar, `LanzarConjuro` enseña «Inspiración +1dN» en curas y daño sin ataque: el dado va a un solo objetivo (en
  un área, al primer enemigo, con `soloPartes`) y se gasta. En el daño de un conjuro de ataque sale como atajo. Una inspiración dada antes de este
  cambio no lleva la nota: vale como hasta ahora.
- La reacción a un ataque (Escudo), con pantalla táctil emulada a 390 y 820 px: se ve, se pulsa, y gasta reacción y espacio. Sin cambios.
- **A mano:** en un área, elegir a qué objetivo va el dado si no es el primero.

### 2027-01-03 · Ronda 130 del repaso: rasgos que cobraban y no hacían nada
- Los barridos de las rondas 122 y 123 miraban `soloTexto`; un rasgo que gasta puntos de otro («Gasta 1 punto de ki») no lo lleva y se
  escapaba. Ahora `soloCobran.test.ts` tiene un trinquete con ellos: los 13 que quedan hacen lo suyo en la tirada que mejoran.
- Con efecto (`REGLAS_COBRADAS` en `efectosSueltos.ts`): Revelation in Flesh (2014 y 2024), Sharpen the Blade, Touch of Death (clérigo de
  2014), Relentless (2024). Mind Magic, en `conjurosPagados.ts` (`nivel` y `conAccion`, nuevos).
- Dicen qué hacer a mano: Waxing and Waning, Empowered Healing, Artisan's Blessing.
- Sin botón, porque ya van en otro sitio: Wild Resurgence (ventana de Forma salvaje), Eyes of the Dark, Eventide's Splendor, Disciple of the Elements.
- Una velocidad «doble que la de caminar» se escribe `texto: 'caminar ×2'` (`hoja.ts`).
- Comparados todos los nombres que buscan las expresiones de `src/domain` con los del compendio: no queda ninguno que no exista.
- Sin SQL.

### 2027-01-03 · Ronda 129 del repaso: artífice, monje místico y bardo de la Creación
- **Arreglo.** «Monk's Focus» (2024) no estaba en la expresión que busca los puntos de ki en `atajosTirada`: Disciplined Survivor no salía
  nunca. Había seis copias distintas de esa expresión; ahora todas usan `DUENO.ki` (`usoTexto.ts`).
- **Magic Item Tinker** (`retoques` en `efectosSueltos.ts`): cargar, vaciar y cambiar, una opción por objeto creado que lleve él o esté en el
  alijo. Opciones nuevas: `objetos` (acabar o cargar) y `mismaVez` (varias opciones que comparten su «una vez por descanso»). Una regla
  con `usos` a null manda ahora sobre los usos leídos del texto. Cambiar deshace el objeto; el nuevo se hace desde su plano.
- **Soul of Artifice**: los objetos o la infusión que se gastan acaban solos. En 2024, varios a la vez son los más antiguos.
- **Mystic Focus** en `recetaKi`. **Mote of Potential** en `mota.ts`: va escrita en el efecto de la Inspiración (CD y CAR del bardo).
- **A mano:** la salvación contra la mota que estalla la pide el Máster (la tirada dice CD y daño); Magical Inspiration (2014, opcional).
- Sin SQL. `objetosArtifice.test.ts`.

### 2027-01-03 · Ronda 128 del repaso: la concentración fallada espera

- `domain/concentracionFallada.ts`: al fallar la salvación, si quien se concentra tiene algo suyo que cambie la tirada, el conjuro no acaba hasta que lo decide. Se lee del registro
  (`concentracion` en la entrada de la tirada, o la petición con «pedir confirmación»); no hay acción nueva. Botones en la tarjeta y en el aviso de la Mesa (`ui/ConcentracionFallada.tsx`).
- Mind Sharpener (2014 y 2024) y Single-Minded Focus (Scholar's Anchoring Bangle) en `respuestasRasgo.ts`, solo para esa salvación.
- Arreglo: `AtajosTirada` contaba las entradas del registro al revés, y con más de 15 no salía ningún botón en las tiradas nuevas (`esReciente`).
- A mano: Ring of Dedicated Focus (sus dados de golpe), las criaturas que se concentran y lo que un compañero pueda hacer por él antes de que elija.

### 2027-01-03 · Ronda 127 del repaso: los objetos mágicos se lanzan como un conjuro

- `domain/poderesLanzables.ts`: tabla de 99 poderes de objeto (2014 y 2024) con su forma, su alcance y lo que dejan. Los dados, la CD y los usos son los del objeto.
  `rasgoHabilidadObjeto` los devuelve ya como lanzables; en los listados siguen siendo rasgos. `equipo: 'magico'`: no es un conjuro, pero su daño es mágico.
- `contraataque.ts`: Sword of Answering (10), Ruin's Wake (3), Khrusor, Rod of Retribution, Sapphire Buckler, Shield of the Uven Rune, The Bloody End, Dazzling y Radiant Weapon, Repulsion Shield.
- Aviso del golpe: Chattering, Skyblinder Staff (`atajosTirada.ts`) y Atlas of Endless Horizons (`proteger.ts`).
- A mano: a quién no le vale (solo vampiros, solo elementales…), las cargas de más, la resistencia que ignora la Sword of Answering, la ceguera del Skyblinder y el salto del Atlas.
- Siguen como tarjeta: los que untan el arma, los que van «al impactar», las auras que duran y la Tentacle Rod.

### 2027-01-03 · Ronda 126 del repaso: reacciones de los objetos mágicos

- **Al recibir un golpe** (`proteger.ts`, `objeto: true`): Gloves of Missile Snaring (2014 y 2024, solo arma a distancia), los 8 Orb of Shielding, los 10 Absorbing Tattoo
  (`hace: 'inmune'` y `cura`), Guardian Emblem, Shadowfell Brand Tattoo, Jester's Mask, Pariah's Shield y Ruidium Shield. Gastan usos o cargas del objeto (`gastarAtajo`).
- **+5 a la CA** (`atajosTirada.ts`): Medal of the Horizonback (hasta su turno) y Quarterstaff of the Acrobat.
- **Salvaciones y tiradas** (`respuestasRasgo.ts`): Ring of Evasion, Scarab of Protection, Staff of Charming, Jewel of Three Prayers, Astromancy Archive y Wheel of Stars.
- `DetalleGolpe.ataque.conjuro`: el ataque es de conjuro, no de arma. `e2e/artifice.e2e.ts`: infundir y crear objetos con dos personas conectadas.
- A mano: el salto de Jester's Mask, a quién va el daño de Ruidium Shield, Ascendant Scaled Ornament (no se sabe el tipo del dragón), que el escarabajo se deshaga sin cargas, y
  Mind Sharpener y Scholar's Anchoring Bangle (la concentración se pierde al momento de fallar). Sin hacer: los objetos que devuelven el golpe (Sword of Answering, Rod of Retribution…).

### 2027-01-03 · Ronda 125 del repaso: el artífice crea los objetos de sus planos

- **Replicate Magic Item, 2014 y 2024:** cada plano de la ficha hace su objeto del compendio y lo deja en el inventario (`planoDe` y
  `crearDePlano` en `domain/infusiones.ts`, acción `infundir` con `crea`, sin SQL). Si va sobre un arma o una armadura, se elige cuál.
- Cuentan en el mismo máximo que las infusiones: al pasarse desaparece el más antiguo, y lo que hubiera dentro de una bolsa se queda
  con quien la llevaba. También desaparece el de un plano que se cambia por otro.
- A mano: gastar el objeto corriente en 2014, Charge, Drain y Transmute Magic Item (2024), y el 1d4 de días tras morir.

### 2027-01-03 · Ronda 124 del repaso: las infusiones del artífice de 2014

- **14 de las 16 infusiones** solo dejaban una nota («ponlo en el editor del objeto»). Ahora se usan desde la ficha: la ventana
  (`ui/Infundir.tsx`) enseña los objetos sin magia que la admiten, propios o del alijo, y el objeto se queda con su mejora, sus
  cargas, sus poderes y su sintonía (`domain/infusiones.ts`, acción `infundir`, sin SQL).
- Cada una, en un solo objeto; al pasar del máximo de su nivel acaba la más antigua. Al acabar, el objeto vuelve a como era y a
  su pila. Con el nivel 10 sube a +2, y la que se deja de conocer al subir desaparece.
- A mano: los guanteletes de Arcane Propulsion Armor (van como nota), la luz de Radiant Weapon, contar el homúnculo en el
  máximo, y los días que duran tras morir. Una infusión que lleva otro la acaba él o el Máster.

### 2027-01-02 · Ronda 123 del repaso: opciones que no hacían nada

- **Eldritch Smite** (2014 y 2024) tiene receta en `rasgosAuto.ts` (`castigo.pacto`): solo espacios de pacto, 1d8 más 1d8 por nivel,
  derriba si es Enorme o menor (`condicionHasta`), una vez por turno. Sale también en la tarjeta del ataque (`Chat.tsx`), que ahora
  enseña un botón por castigo y abre la ventana con la criatura golpeada marcada.
- **Maneuvering Attack** avisa del movimiento del aliado. Que el arma sea la del pacto lo comprueba la mesa.

### 2027-01-02 · Ronda 122 del repaso: cinco rasgos de subclase que no hacían nada al usarlos

Mirados todos los rasgos de clase y subclase (nivel 20, las dos ediciones) que hablan de acción, reacción, dados, teletransporte o PV temporales y no tenían botón ni efecto.

- `efectosSubclase.ts`: Spellfire Burst (daño radiante o de fuego, o PV temporales; Honed Spellfire lo mejora), Travel Along the Tree (60 o 150 pies, en Furia, y llevar a otros), Ingenious Movement y Aura of Malevolence (el daño del tipo de Dread Allegiance).
- Vigilant Defender (caballero 18, 2014): un ataque de oportunidad en cada turno ajeno sin gastar la reacción (`vigilante` en `pasivasNivel.ts`).

A mano: que el viaje de 150 pies sea una vez por Furia, que Aura of Malevolence no haga caso de la resistencia, convertir espacios en puntos con Mystic Focus, el pergamino de Master Scrivener, Mote of Potential y Magical Inspiration.

### 2027-01-02 · Ronda 121 del repaso: rasgos de subclase que solo estaban escritos

Cotejadas las pasivas de dotes, opciones y rasgos de clase y subclase (nivel 20, las dos ediciones) con su texto, y el área de los conjuros.

- **Siempre puesto** (`pasivasNivel.ts`): Gift of the Sea (nadar 40), Aquatic Affinity, Second-Story Work (trepar), Psychic Defenses (ventaja), Necromancy Spellbook (resistencia), Dance Virtuoso, Land's Stride (ventaja contra plantas) y las dos habilidades de Arcane Archer Lore 2024.
- **Se elige**: Bestial Soul tras cada descanso (`RESISTENCIAS_RASGOS`, como la piedra del transmutador) y Lunar Empowerment, que sigue a la fase lunar (`decisiones.ts`).
- **Se enciende**: Mortal Bulwark da visión verdadera y ventaja contra seres de otros planos (`apuntar.ts`); el destierro al impactar queda en nota. Steady Aim ya no dice «velocidad 0» al asesino de 2024 de nivel 9.
- **Competencias**: «You gain a X and a Y, and you have proficiency with them» (Assassin's Tools, Channeler).
- Gust of Wind mide 10 pies de ancho, no 5.

A mano: Control Water sigue sin área (su cubo de 100 pies pediría la salvación del remolino a todos); la luz de la luna llena de Lunar Empowerment; Mantle of Whispers, Accursed Specter y las ventajas de Wondrous Alteration.

### 2027-01-02 · Ronda 120 del repaso: lo que dejan los conjuros de control
- Cotejo de las condiciones y de las salvaciones repetidas que nombra cada texto con su regla. Lo que faltaba: Command (cinco órdenes, y «Otra» en 2014), Imprisonment (cinco prisiones), Symbol (ocho glifos en 2014, seis en 2024) y Antipathy/Sympathy.
- Symbol y Antipathy/Sympathy pedían la salvación al lanzarlos. Ahora dejan un botón (`accionesActivas.ts`, `modo`: solo el de la forma elegida) para cuando alguien los active.
- A mano: las capas de Prismatic Wall, la tabla de Reality Break, la enfermedad de Contagion 2014 (se tira la salvación; el efecto lo pone el Máster) y cuándo repite la salvación quien se aleja de Antipathy/Sympathy.

### 2027-01-02 · Ronda 119 del repaso: lo que dan los conjuros de mejora
- Cotejo en los dos sentidos del `efecto` de cada conjuro con su texto, y de los que llevan el mismo en las dos ediciones. En `efectosConjuro.ts`: Mind Blank, Stoneskin 2024, Heroes' Feast 2024, Feign Death 2024, Gaseous Form, Wind Walk, Spider Climb y Freedom of Movement 2024.
- Enhance Ability y Ceremony pasan a elegirse por formas (`modosConjuro.ts`). Las que cambian con la edición van en `SEGUN_TEXTO`, que mira el texto del conjuro guardado; ahí está también Plane Shift. La ventaja de Enhance Ability era solo un aviso: ahora entra en la tirada.
- A mano: los PV temporales de Enhance Ability no se van al acabar; la boda de Ceremony vale solo a 30 pies; en Heroes' Feast 2014, «immune to poison» se queda en la condición.
- Prueba: `conjurosMejora.test.ts`.

### 2027-01-02 · Ronda 118 del repaso: los 965 conjuros contra su texto
- Cotejo de dados, salvación, característica, concentración y espacios mayores con la descripción: los números cuadran (lo que no trae el JSON ya estaba en `espacioMayor.ts` y `efectosConjuro.ts`).
- Faltaba lo que seis conjuros dejan hacer después y solo estaba en su nota. En `accionesActivas.ts`: Mordenkainen's Faithful Hound (ataque en 2014, salvación en 2024), Dispel Evil and Good (`acaba`: con uno de sus botones se acaba el conjuro), Fount of Moonlight, Holy Aura, Control Water (el remolino) y Swift Quiver (`daAtaques`: dos ataques ya pagados; en 2024 también al lanzarlo).
- Plane Shift: dos formas en 2014 (`modosConjuro.ts`, `SOLO_SI`); en 2024 solo viaja. El expulsado lleva un efecto indefinido con `fuera`: lo quita el Máster.
- A mano: el tipo de criatura que afecta a Dispel Evil and Good y Holy Aura, lo que atrae y atrapa el remolino, y si se está a 5 pies del perro. «Romper hechizo» quita una condición cada vez.

- **2027-01-02 · Ronda 117 del repaso general: bonos de números.** Cotejados con su texto los bonos a CA, salvaciones, pruebas, velocidad,
  PV y conjuros de los objetos mágicos, en los dos sentidos: `TABLA` y `UNA_SALVACION` de `pasivasObjeto.ts`. Como nota: la CD de ki del
  Dragonhide Belt (cada rasgo de monje calcula la suya) y la competencia de Bracers of Archery. Sin SQL.
- **2027-01-02 · Ronda 116 del repaso general: munición cargada.** `domain/municion.ts`: `Personaje.municion` (ids), acción
  `cargar-municion`, y `ataqueCon` suma su bono, sus notas y sus efectos. `anotar-tirada` gasta una; la tirada guarda una copia
  (`RefAtaque.municion`) para que el daño no cambie si era la última. Un paquete «Arrows (20)» pasa a unidades al cargarlo. Lo de cada
  munición mágica, en `pasivasObjeto.ts`. A mano: recuperar la mitad tras el combate y las balas de Althemone. Pruebas:
  `municion.test.ts` y `municion.e2e.ts`. Sin SQL.
- **2027-01-02 · Ronda 115 del repaso general: daño y defensas que el importador no leyó.** Cotejado el texto de los 1.783 objetos mágicos
  con sus `modificadores` y `danosExtra`, en los dos sentidos. Lo que faltaba, en la `TABLA` de `pasivasObjeto.ts`; lo leído de más, en
  `LEIDO_DE_MAS`. A mano: los poderes al azar de Moonblade y el 1d6 de Hazirawn sin sintonizar. Sin SQL.
- **2027-01-02 · Ronda 114 del repaso general: armas mágicas que hacen salvar.** Once entradas nuevas en `pasivasObjeto.ts`.
  `EfectoAtaque` lleva `dura`, `repite` y `porTurno`, que `salvarEfecto` pasa a la condición; `salvacion.exito` sale en el registro al
  superar. `sobra` quita a Orcsplitter la inmunidad mal leída. A mano:
  «una vez hasta el amanecer» del Ruinous Flail y las cargas del Stonemaker. Sin SQL.
- **2027-01-01 · Ronda 113 del repaso general: el veneno de un golpe, con «Que salve».** `salvarEfecto` (`domain/trasGolpe.ts`) admite
  el daño ya tirado (`dano` en `salvar-efecto`): entero al fallar, mitad o nada al superar, con las defensas del objetivo. Si el efecto
  ya se tiró a mano en la tarjeta, no se pide otra vez. Pruebas: `golpesDeClase.test.ts` y `mesa-topple.e2e.ts`. Sin SQL.
- **2027-01-01 · Ronda 112 del repaso general: golpes que hacen salvar.** Acción `salvar-efecto` (`trasGolpe.ts`): los efectos de un ataque con
  salvación y CD, sin daño propio (Topple, el lobo en Forma salvaje, Nine Lives Stealer…), tienen «Que salve» en la tarjeta y encima de la
  barra. El objetivo la tira con sus bonos y recibe la condición o el empujón si falla; sin condición conocida, su tarjeta lo dice. Los que hacen
  daño según salga siguen tirándose desde la tarjeta. Prueba en `golpesDeClase.test.ts` y `e2e/mesa-topple.e2e.ts`. Sin SQL.
  Mirado sin fallos: 18.700 textos, la Mesa a 1100×480, 10.000 clics al azar y cuánto tarda en abrirse (1,4 s con 12 Mb/s).
- **2027-01-01 · Ronda 111 del repaso general: datos a medias.** Un personaje sin clases en una sola campaña local tiraba la lista entera
  (`resumenDe` lee lo guardado sin migrar). `normalizar` (objetos.ts) rellena ahora también personajes, criaturas, criaturas en mesa,
  tiendas y notas a los que les falte algo, sin tocar lo que está bien. Abiertas las 12 secciones y la Mesa con nueve campañas
  incompletas: sin errores. Sin SQL.
- **2027-01-01 · Ronda 110 del repaso general: la hora.** Un ordenador con el reloj mal puesto veía agotados (o eternos) los avisos con
  tiempo: devolver un golpe, los ataques de oportunidad, el reloj del turno; y sus mensajes se colocaban fuera de sitio en el registro.
  `store/horaServidor.ts` lee la cabecera `Date` de cada respuesta de Supabase y, si difiere más de 2 s, corrige `Date.now`. Sin la
  cabecera no toca nada. «Última vez…» va por días del calendario: lo de anoche es «ayer». Sin SQL. Sin comprobar contra el servidor
  real (desde la nube no se llega): si no dejara leer la cabecera, todo sigue como antes.
- **2027-01-01 · Ronda 109 del repaso general: limpieza.** Fuera unas 215 reglas de CSS de 114 clases que ya no ponía ninguna pantalla
  y 20 funciones o tablas que no usaba nadie. Comparados los estilos y las cajas de 18 pantallas antes y después: iguales. Mirado sin
  fallos: sesión larga (la memoria no crece), Atrás y recargar entre el Cofre y la Mesa, y que toda acción que no se puede diga por
  qué. Sin SQL ni novedad: no se nota al jugar.
- **2027-01-01 · Ronda 108 del repaso general: deshacer.** Unas 5.000 acciones al azar, cada una deshecha y rehecha, comparando la
  campaña entera. `reaccionarPv` quitaba «inconsciente» al deshacer un golpe aunque ya lo estuviera de antes (`alDeshacer`), y
  `motivoCambiado` tomaba `ultimoDueno`, que lo pone la app sola, por un cambio de otra persona. Sin SQL.
- **2027-01-01 · Ronda 107 del repaso general: investigación y Atlas a la vez.** Editar una pieza, un cordel o una marca mandaba todos
  sus campos, así que quien guardaba después borraba lo del otro. Ahora solo lo tocado (`loCambiado`, `domain/loCambiado.ts`, que
  compara con `igualDatos`). Si los dos cambian el mismo texto, sigue quedando el último. Regla en `interfaz.md`. Sin SQL.
- **2027-01-01 · Ronda 106 del repaso general: editar sin pisar a los demás.** El editor de tiendas guardaba las existencias de cuando
  se abrió: lo comprado volvía al estante y lo vendido por la party desaparecía. Ahora, `generoAlDia` (`domain/tiendaEditor.ts`). El
  editor de criaturas guardaba la ficha entera: `sobreLoDeAhora` (`domain/loCambiado.ts`) pone solo lo tocado. Personajes, objetos,
  rasgos y conocidos ya lo hacían. Queda igual el taller del Máster, que se guarda solo y lo lleva una persona. Sin SQL.
- **2027-01-01 · Ronda 105 del repaso general: fotos que no se abren.** La ficha, el diario, el bestiario, el taller de criaturas, el
  detalle de un objeto y los iconos de conjuro no decían nada si el navegador no sabía abrir la imagen (HEIC, archivo estropeado):
  ahora avisan con `useAbrirImagen` (`ui/archivoImagen.ts`; su prueba impide `prepararImagen` a secas). `ui/soltarArchivos.ts`: soltar
  un archivo fuera de las zonas que lo aceptan ya no lo abre en lugar de la app. Además, lo que cambiaba mientras subía la imagen se perdía al llegar
  (el nombre de la campaña, un objeto, una criatura del bestiario, las compras de una tienda al ponerle fondo): ahora se pone sobre
  lo último. Mirado sin fallos: almacenamiento del navegador lleno (ya avisaba), copias `.json` que no valen y atajos de teclado con Ctrl, escribiendo o con ventanas. Sin SQL.
- **2027-01-01 · Ronda 104 del repaso general: la sección se recuerda.** `ui/seccion.ts`: la sección del Cofre va en `sessionStorage`
  (una por ventana) y en el historial del navegador. Recargar, también cuando la web se recarga sola por una versión nueva, deja
  donde se estaba, y Atrás va a la anterior; con una ventana abierta no cambia nada, para no perder lo escrito. Al salir de la
  campaña se olvida: se sigue entrando por la vista grupal. Prueba: `cofre-ventanas`, «al recargar». Sin SQL.
- **2027-01-01 · Ronda 103 del repaso general: buscar sin tildes.** Diez buscadores (inventario, diario, bestiario, conjuros de la
  ficha y del editor, cofres y sus categorías, tiendas, recursos y conjuros de una criatura) distinguían las tildes: «pocion» no
  encontraba «Poción». Ahora comparan con `norm` y `sinAcentos` (`domain/texto.ts`), como los demás. Mirado sin fallos: doble clic
  al guardar y escribir en seis editores mientras otra ventana cambia la campaña. Sin SQL.
- **2027-01-01 · Ronda 102 del repaso general: las casillas de número.** Cada tecla se corregía al momento contra el mínimo y el
  máximo: borrar un 1 y poner 5 daba 15; con un mínimo de 5, 10 daba 50; y costaba escribir un negativo. `EntradaNumero`
  (`ui/EntradaNumero.tsx`) enseña lo que se escribe y se corrige al salir; la usan todas (`EntradaNumero.test.ts` no deja otra).
  Con valores vacíos, negativos y enormes, lo guardado ya era válido. Sin SQL.
- **2027-01-01 · Ronda 101 del repaso general: datos largos y espectador.** `overflow-wrap: break-word` en `body` (`sistema.css`): los
  enlaces largos parten en vez de salirse; donde el texto va en una fila flexible hace falta `anywhere` o `min-width: 0`. El nombre
  de la campaña se corta a 345 px con puntos. El espectador entra al combate mirando a quien actúa (`EsqueletoMesa`) y sin reloj de
  turno (`BarraMano`). Medido con 3.000 mensajes, 600 objetos, 250 criaturas y 120 documentos: sin parones. Sin SQL.
- **2027-01-01 · Ronda 99 del repaso general: jugadores al azar contra el servidor local.** Con un objeto sin identificar en manos de
  un personaje (al jugador le llega sin `fichaId`), la app le ponía ficha en cada acción y el servidor rechazaba **todo** lo de los
  demás. Ahora `sincronizarBiblioteca` no toca los `limitado` sin ficha y `cambiosDeAccion` (`tablas.ts`) manda de un jugador solo lo
  que cambia su acción, no lo que se pone al día al leer; el DM sí lo guarda. `ocultar-ficha` y el editor respetan los ejemplares
  ajenos (`loSuyo`, `acciones.ts`). Sin rechazos en hechizos, rasgos, tiendas, tratos, cofres y deshacer. Sin SQL.
- **2027-01-01 · Ronda 98 del repaso general: barrido del compendio y de la multiclase.** Experto pedía siempre dos pericias y quien
  se quedaba sin competencias libres (pícaro y bardo) no podía subir: `tocanExperto` (`decisiones.ts`) pide las que queden, también
  ninguna; en el nivel 1 sigue pidiendo todas. `useCerrarFuera` (`Menu.tsx`) devuelve el foco al botón si se abrió con el teclado.
  Barridos de una vez, sin más fallos: 1.343 criaturas con 5.947 acciones, los 2.280 objetos (equipar, sintonizar, usar) y 320
  personajes multiclase al azar (subir, rehacer, bajar, exportar). Sin SQL.
- **2027-01-01 · Ronda 97 del repaso general: pruebas al azar del combate.** `azarCombate.test.ts`: 260 acciones seguidas sobre un
  combate con mapas, criaturas, efectos, muerte y descansos; revisa el orden, el turno, los PV, repetir, las tablas y deshacer.
  Encontró dos fallos de `eliminar-personaje`: el puesto se quedaba en la iniciativa (ahora sale si lo borra el Máster; si es su
  jugador no, porque `turnos_permitidos` rechazaría la baja) y lo suelto conservaba su casilla en el alijo. Sin fallos: los 2.816
  lanzamientos y 1.324 usos de rasgo de un barrido de todo el compendio, y unos 950 clics por las once pantallas. Sin SQL.

- **2027-01-01 · Ronda 95 del repaso general: la ficha ajena y la tienda en pantallas pequeñas.** Los botones de la ficha de otro
  que siempre acababan en «Eso es de…» ya no se pintan o salen desactivados, también para el espectador: `useAccionesRasgo`
  devuelve `ajena`, y `TiroAtaque`/`TiroDano` pintan un `.tiro.quieto`. Daño, curar, efectos, descansar y dar objetos a otro
  siguen, porque están permitidos. Las ventanas de tienda y su editor se adaptan con `@container tienda` (`tiendas.css`), por el
  ancho de la ventana y no de la pantalla: en el Cofre no cambian. En el editor de objetos del móvil, `.ed-sec` no encogía y los
  iconos iban en 15 columnas fijas (`mesa.css`). Sin SQL.

- **2027-01-01 · Ronda 94 del repaso general: los pendientes de las tiendas.** La cesta se guarda en `sessionStorage` por tienda
  y personaje (`leerCesta` en `cestaTienda.ts`). Al salir de la tienda, el trueque del jugador que siga vacío se cancela
  (`VentanaTienda.tsx`), sin aviso ni resumen (`truequeSinUsar`). Si el Máster cierra la tienda, al jugador se le dice, en el
  cofre y en la Mesa. «Tirar Persuasión» usa `tiradaDeValor`. El veredicto de una tirada de tienda ya no usa la animación `pop`,
  que es de ventanas centradas. Prueba nueva en `tiendas-servicios.e2e.ts`; `mesa-forcejeo.e2e.ts` esperaba en la pantalla
  que no era. Sin SQL.

- **2026-12-28 · Peso y carga, opcional por campaña** (rama `cofre/peso-opcional`, sin SQL ni versión nueva del modelo). Encargo de la dueña. Herramienta
  `peso` (`domain/herramientas.ts`), encendida por defecto, también en las campañas de antes. Apagada: `limiteCargaDe` (`reglas.ts`) no pone tope al mover,
  crear objetos, recibir monedas ni en el equipo inicial; `monedasPesan` es falso; y la variante `carga` no cuenta, porque la necesita (`requiere`; lo elegido
  se guarda). No se pinta ningún peso: grupal, individual, bolsas, tarjeta y editor de objetos, Despensa, Estadísticas, Biblioteca, Compendio, creador y
  «Ordenar por peso». Los pesos siguen guardados. El tablero lo nota solo, porque la velocidad sale de `hoja()`. Prueba: `pesoOpcional.test.ts`, en 2014 y 2024.
  La carga máxima es FUE × 15 lb en las dos ediciones; los tramos de la variante se siguen aplicando a las dos, como antes.
- **2026-12-28 · Ronda 91 del repaso general** (rama `claude/project-thread-q8ut4l`, sin SQL). Pendientes menores de `docs/auditoria/2026-12-26`: lo comprado en
  una tienda y lo recuperado de la biblioteca se junta con la pila igual que ya se llevaba (`juntarConSuPila`, `objetos.ts`); el valor en la Biblioteca lleva
  su moneda (`ValorPo`); lo explorado de antes de «Borrar lo explorado» se quita de `localStorage` (`olvidarVueltas`, `VisionMesa.tsx`); el nombre
  accesible de una criatura escondida, para el Máster, es el de verdad. Las tiendas en pantalla no se han tocado: están en el PR 258.
- **2026-12-26 · Auditoría jugable con el Máster y cinco jugadoras (rama `cofre/auditoria-jugable`).** Tres sesiones de una
  campaña de prueba con seis navegadores a la vez contra el Supabase local (arnés y guiones en `e2e/auditoria/`; matrices de
  cobertura y registros de fallos en `docs/auditoria/2026-12-26/`). Arreglado: volver desde otro navegador pide el personaje en
  vez de quedarse en «ya lo lleva otro» (`Dialogos.tsx`, e2e `otro-navegador`); iniciativas a la vez que se perdían y avisos
  de quien se adelanta (`sincroTablas.ts`, tras un rechazo se baja lo nuevo y se repite o se explica); dar apilables a quien ya
  tiene (`reglas.ts` `moverObjeto` con `intocable`); contador de cantidad; peticiones y trueques colgados; editor de criatura
  que perdía lo escrito; botones de espectador; foco de los menús. Sin SQL. Propuesto sin aplicar (necesita SQL y permiso):
  `aplicar_accion` que conteste «choque» antes que «permiso», y que una acción de monedas no deje escribir otros campos de la
  ficha ajena. Dudas de diseño para la dueña en el registro.
- **2026-12-26 · Mejora integral de la Tienda (rama `cofre/tienda-mejoras`).** Ocho mejoras pedidas por la dueña, sin SQL.
  Ventana única para escaparate y trueque (`tiendas/VentanaTienda.tsx`: las dos caras montadas, conserva búsqueda, cesta y
  desplazamiento). Rareza con nombre y color (`RarezaTienda.tsx`, reutiliza `GemaRareza`). Resumen animado al acabar un trato,
  compra o servicio (`domain/resumenTrato.ts` + `ResumenTrueque.tsx`, solo visual y después de la acción; cubre cerrado,
  rechazado, cancelado y fallos con su causa). Fondo de la tienda (`Tienda.fondoUrl`, lo pone el Máster en el editor o en el
  escaparate; en campañas sin almacén de imágenes solo caben imágenes diminutas). Editor: vaciar (todo, estantería o
  trastienda; `domain/tiendaEditor.ts`), descripción de servicios, objeto nuevo con el editor completo (`CrearObjetoTienda.tsx`,
  `EditorObjeto` en modo `ficha`). Tiradas de habilidad (`domain/tiradasTienda.ts`, acciones `configurar-tiradas-tienda`,
  `reiniciar-tiradas-tienda`, `tirar-en-tienda`, `resolver-tiradas-tienda`): d20 contra CD o d100 contra %, habilitadas por
  personaje, límite de intentos, descuento o recargo automático (`Tienda.efectos`) y texto; lo secreto en la fila
  `<tienda>~tiradas` que no llega a los jugadores; la tirada del jugador va en un Trato suyo y la resuelve la app del Máster
  (`ResolverTiradasTienda`). Probado con Máster y jugadora a la vez en campañas locales de princesas.

- **2026-12-26 · Rasgos de clase, dotes y especies (rama `cofre/rasgos-dotes`).** Siete fallos de la revisión de reglas:
  lo «una vez por turno» gastado en el turno de otro (Ataque furtivo en una reacción, Colossus Slayer, Forma lunar) ya acaba al
  final de ese turno: `conTurno` (`duracionTurno.ts`) ata `ESTE_TURNO` al turno en curso. Ataque temerario por edición
  (`rasgosAuto.ts`; nuevo objetivo `ataque:fue`). War Caster y Eldritch Mind dan ventaja en la salvación de concentración
  (`salv:concentracion`, también en fichas antiguas por su texto). Suerte del mediano en las salvaciones de muerte. Visión del
  tiefling abisal 2024 (60) y del kithkin de Lorwyn (ninguna): `visionDelTexto` en `scripts/5etools/razas.ts` y corrección al leer
  fichas guardadas (`elegirRaza.ts`). Sharpshooter 2024 ya no quita desventajas a una jabalina lanzada. Polearm Master: el golpe
  con el otro extremo sale como ataque propio de 1d4 contundente (`hoja.ts`, id `…:extremo`). Sin SQL.

- **2026-12-26 · Repaso general, ronda 87.** Lo que quedaba de la 86: el creador, subir de nivel, el homebrew y las demás ventanas que se
  bajan al abrirlas (15 sitios) tumbaban la página entera si se abrían por primera vez sin conexión. Ahora van con `ventanaDiferida`
  (`ui/pantallaDiferida.tsx`): avisa, se puede cerrar y se abre sola al volver. El chat se baja por adelantado. Ojo: `pantallaDiferida.tsx`
  no puede importar `Confirmar` de forma normal (ciclo: la web en blanco), por eso lo pide con `import()`. Sin SQL.

- **2026-12-26 · Repaso general, ronda 86.** Cortes de conexión con Máster y jugador a la vez (Supabase local, tres parejas): lo cambiado
  no se pierde ni se duplica. Fallo encontrado: una pantalla abierta por primera vez sin conexión se quedaba en «No se pudo abrir»
  hasta recargar (`React.lazy` guarda el fallo). Ahora se abre sola al volver (`ui/pantallaDiferida.tsx`). Las ventanas más usadas
  (detalle y editor de objeto, lanzar, usar rasgo, descanso, ficha, tiendas, conocidos) se bajan por adelantado: 61 kB más, en
  segundo plano. `BarreraErrores` ya no ofrece «Volver a intentarlo» cuando solo vale recargar. Sin SQL.

- **2026-12-26 · Repaso general, ronda 85.** Clics al azar en homebrew, taller de criaturas, Mesa fuera del combate, creador y secciones
  (unos 2.000): un arreglo, en homebrew «Le falta» repetía la misma línea con dos rasgos sin nombre (`homebrew/Taller.tsx`). Máster y
  jugador tocando a la vez contra el Supabase local (cuatro parejas, unos 1.000 pasos): nada pendiente de guardar y las pantallas
  del Cofre iguales antes y después de recargar. Sin SQL.

- **2026-12-26 · Repaso general, ronda 84.** Unos 2.500 clics al azar en el Cofre (DM y jugador, ocho personajes): un fallo. Escribir un
  nivel con decimales (1,5) en un lanzador rompía la ficha en pantalla: `espaciosMax` buscaba una fila que no existe. Ahora
  `Numero` (`ui/camposEditor.tsx`) se queda con el entero si no lleva `paso`, y `espaciosMax` y `preparadosMax` redondean abajo.
  Después, 0, −3, 1,5, 999999 y vacío en unos 340 campos (ficha, creador, objetos, criaturas, tiendas): sin fallos. Sin mirar: los
  editores de homebrew y el taller de criaturas del Máster. Sin SQL.

- **2026-12-26 · Repaso general, ronda 83.** Imágenes subidas desde Safari: su `toBlob`/`toDataURL` no sabe hacer WebP y daba un PNG
  sin comprimir. Ahora `formatoGuardado` (`domain/imagenes.ts`) elige JPEG, o PNG si la imagen tiene huecos transparentes
  (`ui/interaccion.tsx`). Retroceso quita la selección de la Biblioteca (la tecla «Supr» del Mac). Tres frases con el singular mal.
  Probado imitando en Chromium lo que hace Safari; en un Safari de verdad, no. Las imágenes ya subidas no cambian. Sin SQL.

### 2026-12-26 · Objetos mágicos: 6 fallos de la revisión de reglas
- `pasivasObjeto.ts`: `nombreOriginal` reconoce los «sobre base» por su `forma` (antes/después + arma o armadura de la lista `BASES`): «Berserker Battleaxe» → `berserker axe`. Lo usan `de`, `pideSoloEsta` y `vaSinCompetencia`. Sin campo nuevo: vale con los objetos de antes.
- `requisitoSintonia.ts` (nuevo): lee «Requires attunement by…» de la descripción; `alternarSintonia` bloquea con motivo si no cumple clase, lanzador, raza o Belt of Dwarvenkind. Alineamiento, gremios, marcas… no bloquean (la ficha no los sabe). Magic Item Savant (artífice 14) y Use Magic Device (pícaro 2014) se lo saltan.
- `hoja.ts`: `escudos` (los de la mano, también sin sintonizar) y `caDistancia` (Arrow-Catching Shield). `Actor.caDistancia` y `caPorAlcance` (apuntar.ts) para los ataques a distancia de criaturas (`ataqueCriatura.ts`, `desviar.ts`). El ataque de un PJ contra otro PJ (`contraCa`) no sabe si es a distancia: no lo suma.
- `tiendas.ts`: `precioVentaPc` usa el precio por rareza si falta (pociones, pergaminos y lo mágico).
- Ranura nueva `brazales` (DMG 2014, «one pair of bracers»): `ranuraDe` y `migrar` (`brazalesAparte`, sin subir `VERSION_MODELO`) pasan a ella lo que lleva «guantes» y se llama bracers/bracelet. El importador ya la pone; el compendio se regenerará en otro momento (no hay `fuentes/5etools` aquí).
- Prueba: `objetosMagicosArreglos.test.ts`. Rama `cofre/objetos-magicos`.

### 2026-12-27 · Ronda 82: toda la carpeta e2e y tiendas con servicios

- `e2e/` entera pasada sobre `main` (50 pruebas). Tres de `mesa-fichas` estaban anticuadas, no la web: las criaturas llegan al mapa con el nombre
  escondido, el cajón sigue abierto al volver de una pantalla del Máster y el motivo de una tirada suelta ya no lleva «otra» delante.
- Escaparate: con cuatro servicios o más van en columnas; en una sola, los objetos a la venta quedaban fuera de la vista.
- Mirado sin fallos: fichas de nivel 20 con 70 conjuros, la Mesa con 30 escenas y 50 criaturas (escritorio y tableta), partidas guardadas a las que les
  falta un campo, y lo que tarda cada pantalla con 450 objetos.
- Sin hacer: `primerNombre` llama «Doña» a «Doña Escolástica». Las bolsas privadas guardan ese nombre, así que cambiarlo pide una migración.

### 2026-12-27 · Ronda 81: grupos grandes y nombres largos

- Mirado el Cofre con ocho personajes, nombres de 40 letras, 140 objetos de más y monedas de seis cifras. Estadísticas: con siete o más, `main` lleva
  `multitud` (barras y tablas más juntas; antes se pisaban y se salían). Despensa: la lista de hambre se desplaza; los últimos quedaban fuera del
  lienzo, sin forma de llegar. «¿Quién eres?» parte los nombres largos.
- El aviso de cofres a la vista se esconde con cualquier ventana abierta (`body:has(.velo)`), no solo con una tienda.
- Ficha, inventario, escenas y turnos con unas 8.000 acciones al azar (guion temporal): sin fallos al repetir, deshacer o recargar.

### 2026-12-27 · Ronda 80: deshacer con más gente jugando

- `motivoCambiado` (`deshacer.ts`) solo miraba si había cambiado lo mismo que se deshace. Si entretanto se tocaba otra cosa, deshacer podía dejar dos
  armas en la misma ranura, un arma a dos manos con secundaria, cuatro sintonías, o marcas, piezas y cordeles sin su mapa, tablero o pieza.
  Ahora `motivoSinSitio` y `motivoColgado` lo paran con su motivo. Vale para la barra y para el reductor, porque los dos pasan por ahí. Sin SQL.
- Encontrado deshaciendo al azar y fuera de orden en el inventario, el Atlas, la Investigación, los conocidos, los documentos y los cofres (guion temporal).

### 2026-12-27 · Ronda 79: tiendas y ficha con acciones al azar

- `azarTiendas.test.ts`: compras, tratos, trueques con ayudas, servicios y reposición al azar. El dinero, las existencias y los objetos cuadran; repetir,
  deshacer y pasar por tablas da lo mismo. De paso, `responder-trato` ya no acepta poner precio a una llamada a la trastienda ni a una ayuda.
- Ficha al azar (PV, espacios, efectos, descansos, reloj, peticiones; guion temporal): un fallo. Con el máximo rebajado, `cambiarPv` restaba de los PV
  guardados (52) y no de los que se ven (26): los primeros 26 de daño no hacían nada. Ahora resta de los que se ven. Los guardados se siguen
  conservando si nadie te pega, para no perderlos al quitarte un objeto un momento. `actorDe` y el descanso enseñan ya los mismos. Sin SQL.

### 2026-12-27 · Ronda 78: rehacer y bajar niveles con dos clases

Medido: unos 680 personajes de nivel 11 con dos clases al azar en las dos ediciones; cada nivel rehecho con lo mismo sale igual, y bajar
hasta el 1 no deja nada. Un fallo, de la ronda 77: a quien tenía guardado el truco del arquero arcano o de la Senda del gigante como nota, rehacer
un nivel anterior al 3 le pedía el conjuro y se paraba. `conTrucoDeNota` (`conjurosRasgo.ts`) lo lee como conjuro elegido. Sin SQL.

### 2026-12-27 · Ronda 77: personajes creados al azar

Medido: 614 personajes rellenados al azar en el asistente (todas las razas, trasfondos y dotes de las dos ediciones, niveles 1 a 5),
y los rasgos de las 194 subclases con y sin niveles de otra clase. Lo que salió:
- `opcionDeMas` (`decisiones.ts`, antes `habilidadRepetida`): mira lo que da la opción (`OpcionClase.modificadores`), no su frase.
  Bloquea la habilidad ya elegida en otro menú del nivel (Blessings of Knowledge), el Experto sin competencia o ya tenido (Scholar,
  Deft Explorer), la herramienta, el terreno y el enemigo repetidos, y en «si ya la tenías» (Royal Envoy, Arcane Archer Lore de 2024) deja solo
  lo que toca. `faltaEnNivel` lo comprueba también al volver atrás. Lo guardado de antes no se toca.
- Trucos de Arcane Archer Lore (2014 y 2024) y Giant Power: de nota a conjuro de verdad (`conjurosRasgo.ts`, filtro `de`). Quien ya
  lo eligió conserva su nota y lo añade desde el compendio.
- `pendientes` avisa si un conjuro elegido ya lo da la subclase, y el aviso de conjuro repetido dice cuál es.
A mano: el arquero arcano de 2024 que ya tenía Arcanos **y** Naturaleza elige una de las dos habilidades; la otra se añade en la ficha. Sin SQL.

- **2026-12-25 · Repaso general, ronda 76** (rama `claude/project-thread-q8ut4l`, sin SQL). Conjuros en multiclase, en 2014 y 2024.
  - `carDeClase.ts` (nuevo): con qué característica lanza cada clase y cada conjuro. De qué clase es lo dicen los niveles guardados y su
    `origen`; no se guarda nada. `hoja.conjurosPorCar` lleva la CD y el ataque de cada una, y `bonosDeHoja` los usa.
  - Conjuros apuntados a mano o de antes de guardar los niveles: `conCarDeLista` (al abrir la ficha) apunta la de la única clase que lo
    tiene en su lista. Si pueden ser de dos, se quedan con la de la ficha; al elegirlos en «Elegir conjuros» van con la clase de la pestaña.
  - Preparados: cada clase con su modificador (`modDeClase`). Una `caracteristicaConjuros` puesta a mano sigue mandando.
  - Los conjuros de raza y de dote cuentan ya lo que suman objetos y efectos a la CD y al ataque. Ojo: las varas «of your warlock spells»
    suman a todos los conjuros, no solo a los de su clase (como antes).
- **2026-12-25 · Repaso general, ronda 75** (rama `claude/project-thread-q8ut4l`, sin SQL). Personajes con dos o tres clases, al azar.
  - `vaAparte` (`conjuros.ts`): el conjuro que da la raza, una dote o un rasgo sin espacios (una vez al día o solo ritual) no cuenta como ya
    aprendido. Antes tapaba el de la subclase (81 combinaciones de raza y subclase de 2014) y no dejaba aprenderlo con la clase, ni en la
    ficha ni al subir. Un personaje guardado recibe el de su subclase al abrirse.
  - 299 personajes multiclase subidos, bajados y rehechos (unos 4200 niveles), sin atascos.
- **2026-12-25 · Repaso general, ronda 74** (rama `claude/project-thread-q8ut4l`, sin SQL). Buscando fallos con acciones al azar.
  - `azar.test.ts` (nuevo, semilla fija): inventario, monedas, vida y descansos; nada se pierde ni se duplica, repetir da lo mismo, las
    tablas guardan lo mismo y deshacer lo deja igual. Aparte, sin quedarse en el repositorio: tiendas, trueques, Atlas, investigación, conocidos y cofres, sin fallos.
  - Las 194 subclases con elecciones, del 1 al 20 y bajando cada nivel: ninguna se atasca. Arreglado en `rehacerNivel.ts` y `conjurosGratis.ts`
    (`sinGratisDe`): Magic Initiate dos veces, lanzamientos gratis de un rasgo que se pierde y el Raise Dead de Refined Reanimation.
  - `prepararDescanso`: los PV del aviso salen de la ficha después de descansar (el largo puede dejar la saciedad a 0, que parte los PV).
  - Criaturas: las 1343 cotejadas con 5etools (vida, CA, velocidad, sentidos, salvaciones, competencias), sin diferencias. Ojo: regenerarlas hoy
    perdería el daño de Homunculus Servant, Steel Defender (EFA) y Reanimated Companion (RHW), y añadiría un Cat Skeleton: el importador va por detrás de los JSON.
- **2026-12-27, ronda 73 del repaso: equipo inicial, conjuros y razas contra 5etools.** Sin SQL. Regenerado el compendio entero en una carpeta aparte y
  comparado con el del repositorio: solo faltaban las herramientas que eligen los enanos de 2014, el humano de la Marca de Creación y el sátiro. El
  monje de 2024 no elegía herramienta ni instrumento (`artesanoOInstrumento` en `equipoInicial.ts`). El equipo del artífice de 2024, cotejado: está
  bien. Etherealness, Geas, Gate Seal e Immovable Object con un espacio mayor, en `espacioMayor.ts`.
  A mano: Dueling Ground (2024) con más participantes y la CD y el peso de Immovable Object, que siguen en el texto.

- **2026-12-27, ronda 72 del repaso: razas, trasfondos y equipo contra su texto.** Sin SQL. Los trasfondos de Ravenloft con «A Dark Gift feat of
  your choice» no daban ninguna dote: ahora se elige (`dotesDeTrasfondo` en `creador.ts`; la elegida, en `Borrador.doteOrigen.doteId`). Los Dark
  Gifts tienen su propio tipo, «Don oscuro»; antes salían como dracomarcas. Genie Touched no traía su dote en 5etools: se lee del texto. Las
  habilidades a elegir de un trasfondo de 2014, solo las de su lista (`habilidadesAElegir`). Armas, armaduras y las 187 razas, cotejadas sin
  fallos. A quien ya tenga uno de esos trasfondos, la dote se le añade a mano desde el compendio.

- **2026-12-27, ronda 71 del repaso: los objetos mágicos contra su texto.** Sin SQL. Unos 70 no daban algo que dicen siempre (CA, ataques y CD de conjuro,
  resistencias, inmunidades, ventajas, velocidades): están en la `TABLA` de `pasivasObjeto.ts`, así que cambian también los ya repartidos.
  «Velocidad de nado igual a la de caminar» no se entendía y no hacía nada. Dos inmunidades distintas ya no se toman por la misma. Una prueba
  nueva lee los textos de todos y avisa si falta uno; los que lo dan a ratos (con carga, transformado, según se elija) van en `A_RATOS`.
  A mano: las cargas de Soul Coin y la última carga de Staff of Fate.

- **2026-12-25, Las pantallas del Máster salen encima del tablero.** Sin SQL. Rama `cofre/mesa-ventanas`. Antes, abrir
  Mapas, Recursos, Fichas, Bestiario, Compendio, PNJ o Cofres desde la tira de la Mesa quitaba el tablero y solo se volvía
  con el botón «Tablero». Ahora `Mesa.tsx` deja `EsqueletoMesa` siempre montado y pinta la pantalla encima
  (`PantallaEncima`, `.mesa-pantalla` en `mesa.css`), con «Volver al tablero ✕» arriba y Escape. Mientras está abierta,
  los atajos del tablero se callan (`VENTANA` en `teclasMesa.ts`, también en `teclasBarra.ts` y la D de `CombateMesa`).
  Probado en local «Pocahontas»: el mismo lienzo, con su zoom, al cerrar.
- **2026-12-25, Vercel sin vistas previas.** `vercel.json`: `"**": false, "main": true`. Ayer y hoy, 94 de las 150
  publicaciones del cupo gratis (100 al día) fueron vistas previas que nadie abría, y `main` se quedó horas sin publicar.
  Las ramas se siguen guardando en GitHub igual. Para volver a tenerlas, se quita esa línea (con el sí de la dueña).
- **2026-12-25, Fallos de personaje (revisión de reglas).** Sin SQL. Rama `cofre/fallos-personaje`.
  - Enano de 2014 con armadura pesada sin la FUE: sin −10 pies (`sinFrenoPesada` en `pasivasRaza.ts`, por el rasgo
    «Your speed is not reduced by wearing heavy armor», no por el nombre). Prueba en `usosRaza.test.ts`.
  - Nivel 19 de 2024 (Epic Boon): es la mejora de siempre con los dones dentro (`donEpico` en `gananciaDeNivel`); la
    elección «Epic Boon» solo de dones ya no sale. Pruebas en `progresion.test.ts` y `avanceNivel.test.ts`.
  - Custom Lineage y tieflings variantes del SCAG: `enUna` en la elección (curado en `curadoAumentosRaza.ts` y a mano en
    `razas.json`, igual que haría el importador; no se regeneró porque no hay `fuentes/5etools` en este PC).
  - 2014: habilidad repetida por raza y trasfondo → `repetidasDeOrigen` y `Borrador.sustitutas`, con su bloque en el
    trasfondo; la sustituta va en el rasgo del trasfondo. Prueba en `competenciasEquipo.test.ts`.
  - Armas cuerpo a cuerpo lanzadas: sin el +2 de Tiro con arco (`rasgosTiroConArco`) y Ataque furtivo solo si son sutiles.
  - Bárbaro + monje: la Defensa sin armadura de la primera clase (`hoja.ts`).
- **2026-12-25, Medir con un área (encargo de la dueña).** Sin SQL. Rama `cofre/areas-medir`.
  - Medir (M) tiene una fila de formas al lado del botón: línea (la regla de siempre), círculo, cuadrado, cono y haz
    (`ui/mesa/MedirArea.tsx`, la geometría en `domain/medirArea.ts`, con las plantillas de `areasMesa.ts`). Funciona como
    la regla: se arrastra, los demás la ven por el canal efímero (`regla` con `forma` opcional; un navegador antiguo la
    pinta como regla) y al soltar se borra. Ilumina a quien queda dentro con la regla de plantillas de la campaña; el cono
    y el haz salen del borde de la casilla de partida y no cuentan a quien está en ella.
  - Decidido por la dueña: igual que la regla (todos la usan, todos la ven, se borra al soltar). Dejar un área puesta en
    el mapa: idea apuntada, sin pedir.
  - Prueba: `medirArea.test.ts` y un paso nuevo en `e2e/mesa-movimiento.e2e.ts` (dos navegadores).

- **2026-12-25, siete fallos del tablero (rama `cofre/tablero-fallos`).** Sin SQL. Cada uno reproducido antes de tocarlo (`e2e/mesa-fallos-tablero.e2e.ts`, pruebas de dominio).
  - `activar-escena` y `retirar-de-escena` conservan `mesa.pausa` (`conPausa`, `accionesMesa.ts`).
  - Pincel: `trozosPincel` (`niebla.ts`) aligera y parte en trozos de ≤ `VERTICES_MAX` puntos seguidos; `useDibujoForma` manda uno por trozo (niebla y figuras). El trazo deja de crecer a 2000 puntos.
  - `Lienzo.ts`: soltar Espacio cuenta aunque el foco esté en un campo, y perder la ventana (`blur`) la da por soltada.
  - `CapaFichas.tsx`: si la ficha arrastrada desaparece (otra escena, escondida, quitada), se acaba el arrastre (teclas, clic derecho y ruta efímera).
  - `usoTablero.ts`: el reloj del letrero «El Máster os lleva a…» va en una referencia; antes un cambio de la escena en sus 3 s lo dejaba montado e invisible.
  - `Deshacer.tsx`: Ctrl+Z / Ctrl+Y ignoran `e.repeat`.
  - `useVentanaPrincipalMesa` (`store/ventanas.ts`): de las pestañas con la Mesa, solo la principal vigila (`vigiaMesa.ts`).
- **2026-12-25, repaso general, ronda 29: las pociones hacen algo.** Sin SQL.
  - De las 85 pociones, elixires y aceites oficiales que no son de curación, ninguna hacía nada al usarla: se gastaba y ya. Ahora su efecto está en
    `pociones.ts`, por nombre y edición, así que vale para las que ya están en las mochilas. Lo puesto a mano en el objeto manda.
  - Hacen su efecto: fuerza de gigante, resistencias, invulnerabilidad, velocidad, heroísmo, volar, trepar, invisibilidad, crecer y encoger, forma gaseosa, pugilismo,
    tamaño gigante, los dos alientos (con botón en la barra), curar condiciones y agotamiento, y el daño del veneno. Se pueden dar a otro.
  - En nota: la salvación del veneno, los conjuros que lanzan (Animal Friendship, Dominate…), el aceite de afilado y las que son solo narrativas.
  - Beber una poción cuesta la adicional en 2024 y la acción en 2014 (`costeObjeto`); antes se leía del texto y fallaba en muchas.
  - El chat no enseña las entradas `accion` (`seEnsena`): lo automático que se apuntaba así (al caer un enemigo, recursos caseros, vida robada, auras, Forma salvaje)
    no se veía. Ahora son `mensaje` con `emote`, como las reacciones.
  - Las pociones de resistencia y la granada de humo enseñaban una marca del importador en vez de su texto. Corregido en los datos y en `importar-5etools.ts`.
- **2026-12-25, repaso general, ronda 20 (Cofre y Mesa): apuntar y fichas ajenas.** `PeticionObjetivo.impide` (`apuntarMesa.tsx`): el
  clic en alguien que no vale dice por qué y se sigue eligiendo (antes el arma cancelaba el ataque, y Agarrar, Empujar, Derribar y
  Ayudar aceptaban a cualquiera del mapa). Los rasgos y las criaturas del Máster siguen dejando elegir a cualquiera: `llega` solo
  colorea. La ficha de otro, para un jugador o un espectador, no ofrece editar, subir de nivel, imagen, crear conjuros ni homebrew
  (`motivoSinPermiso`; `editorPersonajeCtx.tsx` avisa si se llega por otro lado). Un solo nombre: ronda, conjuro y puntos de golpe,
  también en los importadores. `totalEnPo` redondea a céntimos. Sin SQL. Rama `claude/project-thread-q8ut4l`.
- **2026-12-25, repaso general, ronda 19 (Cofre): subir de nivel y editar la ficha.** Entrar en bardo como multiclase pide su
  instrumento (`DecisionesNivel.herramientas`, se guarda en `NivelGanado.herramientas` y se quita al bajar); no bloquea. El aviso de
  requisitos usa `motivosMulticlase` (también las clases que ya tiene). `CLASES_EQUIPO` lleva las herramientas fijas de pícaro, druida
  y artífice, comprobadas contra el compendio: valen para fichas ya creadas. `guardarPersonaje` redondea hacia abajo nivel,
  características y PV. `pvFijos` propone los PV al crear a mano. `cuantos(n, uno, varios)` en `texto.ts` para los plurales («1 objeto»).
  Sin SQL. Rama `claude/project-thread-q8ut4l`.
- **2026-12-25, repaso general, ronda 18 (Cofre): el resto de clases en el creador.** `herramientasOrigen.ts`: las herramientas,
  instrumentos y juegos que dejan elegir clase (bardo, monje, artífice; bardo también en multiclase) y trasfondo (64) tienen menú y
  llegan a `competencias.herramientas`; no bloquean, como los idiomas. House Agent (ERLW) daba todas las herramientas de las trece
  casas: ahora se eligen dos (la lista no filtra por casa, y la tercera de Lyrandar se añade al editar). `scripts/equipoClases.ts`:
  equipo del artífice y 5d4 PO del monje de 2014; el del artífice de 2024 sale de una wiki que cita el libro, sin cotejar con el
  impreso. `crearPersonajeGuiado` deja en el alijo lo que pasa de la carga máxima (antes daba «Sobrepeso» y no creaba) y
  `pesoEntradaKg` cuenta lo de dentro de los paquetes. `listaCon` (`texto.ts`) pone «e» o «y». Prueba:
  `e2e/creador-completo.e2e.ts`. Los personajes ya creados no cambian. Sin SQL. Rama `claude/project-thread-q8ut4l`.
- **2026-12-25, repaso general, ronda 17 (Cofre): el asistente entero.** Solo 28 de los 166 trasfondos (los de los dos Manuales)
  tenían equipo inicial y los demás decían «no trae». `scripts/equipoTrasfondos.ts` lo saca del texto «Equipment: …» para otros 136
  (queda Custom Background, que toma el de otro; lo que no tiene ficha va como texto, y «Arcane Focus (Crystal or Wand)» de Spellfire
  Initiate también). `principalesDe` (`multiclase.ts`) da las características del Manual: el dato `principal` de 2014 decía FUE para el
  monje. `baseDeMetodo` reparte la matriz según la clase. Trasfondos por libro y «N decisiones pendientes» como botón. Prueba:
  `e2e/creador-completo.e2e.ts`. Los personajes ya creados no cambian. Sin SQL. Rama `claude/project-thread-q8ut4l`.
- **2026-12-25, repaso general, ronda 16 (Cofre): la primera vez.** Con la campaña sin personajes, Individual salía en blanco y
  el inventario grupal era solo el alijo a toda pantalla: `SinPersonajes` (`ui/SinPersonajes.tsx`) ofrece crear uno e invitar
  (también en Estadísticas). En un móvil el Cofre sale ilegible; `AvisoMovil` (`ui/AvisoMovil.tsx`), fuera del lienzo, lo dice y
  lleva al tablero. Recorrido con dos navegadores: crear campaña, entrar por el enlace, crear a mano y verlo en la Mesa. Prueba:
  `e2e/campana-vacia.e2e.ts`. Sin SQL. Rama `claude/project-thread-q8ut4l`.
- **2026-12-25, repaso general, ronda 15 (Cofre y Mesa): campañas grandes.** `MasAlLado` (`ui/MasAlLado.tsx`) cuenta los que
  quedan fuera en una fila que se desplaza de lado: inventario grupal con 5 o más personajes e iniciativa larga. `iniciales`
  (`ui/piezas.tsx`) deja los números enteros (L12) y el token usa la misma. Cabecera de la columna y Estadísticas con 6 o más.
  Medido sin nube con 7 personajes, 1.700 objetos, 600 mensajes y 50 criaturas: casi todo responde en menos de 0,3 s; pasar el
  turno, medio segundo. Sin SQL. Rama `claude/project-thread-q8ut4l`.
- **2026-12-25, repaso general, ronda 14 (Cofre): teclado.** A los objetos solo se llegaba con el ratón. Ahora `props(o)` de
  `useInteraccion` (`ui/interaccion.tsx`) los hace enfocables: una parada de tabulador por rejilla, flechas entre casillas
  (`ui/flechasCasillas.ts`), Intro o espacio como el clic, tecla de menú y + / −. Solo responde con el foco puesto desde el
  teclado. Mirados sin fallos: botones sin nombre en Cofre y Mesa, y toda la carpeta `e2e/`. Prueba:
  `e2e/inventario-teclado.e2e.ts`. Sin SQL. Rama `claude/project-thread-q8ut4l`.
- **2026-12-25, repaso general, ronda 13 (Cofre y Mesa): lo que no carga.** Las imágenes con repuesto (inicial, icono) van con
  `Imagen` o `useImagen` (`ui/Imagen.tsx`); las sueltas que fallan se esconden (`data-rota`). El compendio de las ventanas que
  lo esperan sale de `useCompendio` (`ui/useCompendio.tsx`), con «Reintentar» y otra petición al volver la conexión. Sin
  conexión no se recarga la página por «versión nueva». Los cofres de botín aguantan el almacenamiento lleno. La música ya
  avisaba bien. Prueba: `e2e/sin-carga.e2e.ts`. Sin SQL. Rama `claude/project-thread-q8ut4l`.
- **2026-12-25, repaso general, ronda 11 (Cofre).** Lo que se escribe en el diario sin guardar se guarda en memoria
  (`aMedias`, `ui/Diario.tsx`): se recupera al volver de otra pantalla, y abrir otra página pregunta antes. Al recargar la web sí
  se pierde. `useCerrarSinPerder` también en las piezas de Investigación, las marcas del Atlas y el editor de rasgos. Mirados sin
  fallos: compra y trueque como jugadora, encuentros preparados y creador de PNJ a 1180 px. Sin SQL. Rama
  `claude/project-thread-q8ut4l`.
- **2026-12-25, repaso general, ronda 10 (Cofre).** Los editores que solo guardan con su botón (personaje, objeto, conjuro,
  conocido o PNJ, tienda y el creador cuando es de un PNJ) preguntan antes de cerrarse con cambios: `useCerrarSinPerder`
  (`ui/preguntar.tsx`). Un editor nuevo de ese tipo lo usa también. «Cancelar» no pregunta. Reglas de la mesa en una columna en
  el móvil; título del editor de tiendas fijo, con la cruz fuera de la lista. Mirados sin fallos: entrada, espectador, Mesa en
  móvil, Ataque múltiple de un dragón de 2014 y exportar el grupo en texto. Sin SQL. Rama `claude/project-thread-q8ut4l`.
- **2026-12-25, repaso general, ronda 9 (Cofre y Mesa).** El aviso flotante sube con la tarjeta de lo pendiente cuando se
  apunta un conjuro (`monedas.css`, `.lz-tira`); la casilla de un conjuro ya no dice su nivel dos veces al lector de pantalla;
  textos al día en Configuración y en Herramientas. Mirados sin fallos: Ajustes entero, taller homebrew, bestiario, criaturas,
  Recursos y Fichas a 1180 px, y conjuros de área, de daño y de salvación en la Mesa. Sin SQL. Rama `claude/project-thread-q8ut4l`.
- **2026-12-25, repaso general, ronda 8 (Cofre y Mesa).** Doce botones `.btn` sin tipo salían blancos (las tarjetas de
  `mesa/CombateMesa.tsx` y la selección de `Biblioteca.tsx`); `estilos.test.ts` ya no deja que haya ninguno. Cofres de botín:
  acciones en una fila, «Quitar» en `peligro-sec` y los tipos de cofre se parten en la tableta. Fuera la regla suelta
  `.btn.peligro` de `cofres.css`, que cambiaba el texto de todos los botones de borrar. Mirados sin fallos: salvación de
  muerte, Forma salvaje, Diario y Conocidos. Sin SQL. Rama `claude/project-thread-q8ut4l`.
- **2026-12-25, repaso general, ronda 7.** La clase en femenino en la ficha perdía reglas: las expresiones de `domain/` buscan
  «Pícaro», «Monje»… Ahora `clasesDeRegla` (`domain/reglas.ts`) da siempre el nombre del manual (`claseEnRegla`, `catalogo.ts`), y
  pasan por ahí también los espacios, los requisitos de `avanceNivel.ts`, `conjurosOtorgados.ts` y el compendio de criaturas.
  `claseEnFemenino.test.ts` compara las 12 clases con todas sus subclases a nivel 20, en 2014 y 2024. Además, con multiclase
  la cabecera de la subida ya no enseña los espacios de la tabla de la clase nueva. Sin SQL. Rama `claude/project-thread-q8ut4l`.
- **2026-12-25, repaso general, ronda 6.** La clase de la ficha puede ir en femenino («Maga») y cuatro sitios la comparaban
  por el nombre literal: «Tu magia» al subir (`subida/Magia.tsx`) sumaba Maga 5 y Mago 6. Ahora `clasesAlSubir` y `entradaDe`
  (`domain/progresion.ts`), y los idiomas de clase por `datosClase` (`domain/idiomas.ts`). Solo se veía mal: lo que se guarda
  al subir ya iba bien. Sin SQL. Rama `claude/project-thread-q8ut4l`.

### 2026-12-25 · Retoques en las tiendas
Repaso en bucle, ronda 4 (rama `claude/project-thread-q8ut4l`, sin SQL). Mirados la tienda y el trueque como jugadora, el homebrew, la
despensa, las estadísticas, el bestiario y los cajones de la Mesa.
- `truequeVacio` (`domain/tiendas.ts`): sin nada en las ofertas, «Aceptar el trato» se apaga. Es solo de la pantalla: el reductor no cambia.
- `Precio` del escaparate con `fmtNum`; las zonas sin género de la escena, con el borde difuminado; el nombre del espectador, entero.

### 2026-12-24 · Preguntas con el aspecto del juego
Repaso en bucle, ronda 2 (rama `claude/project-thread-q8ut4l`, sin SQL).
- Los 18 `confirm`/`prompt` del navegador pasan a `preguntar()` (`ui/preguntar.tsx`, que pinta `Confirmar.tsx` desde `App.tsx`), por encima de
  cualquier otra ventana. La carpeta de escenas se escribe en el propio cajón. `src/estilos.test.ts` falla si vuelve uno.
- Con `useEscape`: las ventanas del Atlas y de Investigación y la tienda del creador (Escape cerraba el creador entero).
- Atlas: el resumen de la marca va en su menú, el nombre de quien la puso ya no sale en minúsculas y el zoom arranca con su valor real.
- Tiendas: la ficha de lo que está a la venta (`enVenta` en `Tooltip.tsx`) no dice «Alijo de la party» ni «Sin equipar».
- Casillas, listas y números del navegador en oscuro (`color-scheme` en `sistema.css`); candados con `CANDADO`, no el emoji; los pasos del
  creador reparten el hueco (`cw-progreso`); el zoom del Atlas, en el mismo orden que el de Investigación.
- Queda: la web dice «DM» y «Máster» a partes iguales en sus textos; elegir uno es decisión de la dueña.

### 2026-12-25 · Homebrew: personaje entero en el creador y cada pieza probada en el mapa
Rama `claude/project-thread-4ahne0`. **Sin SQL.** Un «Mago de sangre» de nivel 5 creado hasta el final en 2014 y en 2024, y las piezas de
`piezasCaseras` que se usan, probadas en la Mesa (en combate las de golpe).
- **Dado de golpe:** al cambiarlo, `conDadoGolpe` (`clasesCaseras.ts`) rehace PV máximos, actuales y los de cada nivel; respeta lo tirado, lo retocado y a quien está a 0.
- **Equipo inicial** (`equipoComo`): el de la clase del manual que se elija, por `claseDelEquipo` (`equipoInicial.ts`). Las copiadas del manual lo traen puesto.
- **Al impactar:** los `golpes` van también con los ataques propios (`ataquesNaturales`) y su condición o empujón pasa por `alImpactar`
  (`golpesHomebrew`, `trasGolpe.ts`): pide la salvación y la deja sola. Una por golpe; si hay más de una salvación, las otras se quedan en la tarjeta.
- **Daños condicionales:** `extrasOfrecidos` (`furtivo.ts`) los ofrece como casillas junto a «Tirar daño», en la Mesa (`SiguePaso`) y en el registro. Antes solo salían con el clic derecho de la ficha.
- «Gastar los puntos que quieras» no iba contra nadie: ahora marca a su objetivo.
- **Queda a mano:** la condición de los objetos con salvación sigue siendo texto en la tarjeta (Topple, desde la ronda 112, con un botón). Que un daño
  sea «una vez por turno» lo lleva quien juega: la app no cuenta si ya lo usó.

### 2026-12-24 · Clases, subclases y rasgos homebrew del jugador
Rama `claude/project-thread-4ahne0`. **Sin SQL** (va en `Personaje.clasesCaseras` y `subclasesCaseras`, con `cambiar-ficha`). La pantalla se hizo
sin hoja previa en `diseno/`: la dueña la ve en las capturas del PR.
- **Reglas:** `tiposCasero`, `formulaCasera`, `clasesCaseras`, `rasgosCaseros`, `recetaCasera`, `piezasCaseras`, con `clasesCaseras.test.ts` en las dos
  ediciones. La clase casera entra en el catálogo como una más (`conCaseras`), así que creador, subida, bajada, rehacer y multiclase son los de siempre.
  Sus acciones salen como receta de `rasgosAuto`: barra, objetivos, áreas y salvaciones.
- **Pantalla:** `src/ui/homebrew/` (`Taller` la clase, `EditorRasgo` el rasgo, `VentanaHomebrew` desde la ficha, `ConHomebrew` para abrir el taller
  desde el creador y la subida) y `styles/homebrew.css`. Los iconos del juego se guardan como `bg3:<archivo>` en `icono`, porque su dirección cambia en cada publicación.
- **Dos modos** (`modo`): `entera` gana lo escrito; `poco` pide en cada subida qué se gana en ese nivel.
- **Una casera no hereda por su nombre** lo de una del manual (`clasesDeRegla`; `cuentaComo` si se quiere), y un rasgo suyo llamado «Colmillos» no toca el ataque desarmado.
- **Segunda ronda (encargo de la dueña):** clase con o sin subclases (`sinSubclases`), cada una con su icono; ambientación de clase y subclase (`Ambientacion`,
  `ambientacionCasera`, `Ambiente.tsx`, `CamposAmbiente.tsx`); página propia en el compendio con su tabla de veinte niveles (`tablaCasera`).
- **Recursos que se llenan jugando** (`ganaRecursos.ts`): compara el estado antes y después de cada acción (turno, daño, caída de un enemigo, combate) al final de
  `aplicarAccion`. Sin azar, y lo apunta en el registro. Un jugador solo llena lo de otro si la acción ya lo tocaba o es `terminar-turno`, que es lo que deja el servidor.
- **Partir del manual, discreto por encargo** (`manualACasera.ts`, `DelManual.tsx`): los rasgos copiados conservan su nombre en inglés, que es por donde la app los
  automatiza; si se renombran, dejan de hacer lo suyo y el editor lo avisa.
- **Queda a mano:** un rasgo que no encaje en ninguna pieza se queda en su texto;
  las razas, los trasfondos y los conjuros homebrew no tienen taller (el conjuro ya se crea a mano en su editor).

### 2026-12-24 · Una insignia para cada subclase
- Las 194 subclases de las dos ediciones llevan su insignia: 131 dibujos, 58 de BG3 y 73 hechos con ChatGPT a su estilo. La de 2014 y la de
  2024 comparten la suya. Están en `src/assets/subclases` (192 px) y las reparte `ui/iconosSubclase.ts`; fuera los alias prestados de `iconosAlias.ts`.
- Se ven al elegir subclase (creador y subida de nivel), en el compendio de clases, junto a la clase en la ficha y el inventario grupal
  (`ui/clases.tsx`) y en el medallón de la barra (`mesa/MedallonClase.tsx`). Sin subclase, el emblema de la clase.
- «War Magic» es subclase del Mago y rasgo del Caballero arcano: por el nombre solo gana el rasgo; la subclase va con `esSubclase`.
- Corte: tipo `subclases` de `scripts/iconos/cortar.ts` (acabado «macizo»: quita el negro de fuera y conserva el de dentro).
- Falta: lo que pidan cambiar los jugadores en Discord (#ideas-para-cofre). Los originales grandes siguen en el ChatGPT de la dueña; lo que
  hay sale de capturas a más tamaño del que se pinta. Rama `claude/project-thread-dzeacj`. Sin SQL.

### 2026-12-24 · Botones con una sola forma
Lo decidió la dueña: esquinas cortadas en los botones con texto, las etiquetas de filtro y los buscadores, en las dos webs; redondos, solo los de un icono.
- `--corte` (5 px) y `--corte-s` (4 px; con 9 y 6 estorbaban a la vista, lo dijo la dueña) en `sistema.css`, con `corner-shape: bevel`, que corta también el borde y la sombra. Donde el navegador
  no lo conoce (Firefox antes del 165, Safari antes del 27.3, según caniuse), esquinas casi rectas.
- Antes había tres formas: píldoras de una docena de medidas, cuadrados (Crear tienda, Compendio, tiradas) y las placas de la ficha.
- Las pestañas y los selectores en tira siguen siendo rectos. Las insignias que solo informan (contadores, CD, edición, estado) siguen redondeadas: no se pulsan.
- Regla en `.claude/rules/interfaz.md` y prueba en `src/estilos.test.ts`.
- **Falta:** ver el Atlas y el escaparate de una tienda con contenido.
- Rama `claude/project-thread-q8ut4l`. Sin SQL.

### 2026-12-24 · Todas las dotes de 2014 y 2024
Encargo de la dueña: repaso de las 303 (106 de 2014 y 197 de 2024) y dejarlas usables. Rama `claude/project-thread-3efs86`. Sin SQL.
Una por una, con lo que se elige, los usos, los botones y lo que queda a mano: `docs/creador/COBERTURA-DOTES.md`, que se genera
(`scripts/cobertura-dotes.ts`) y cuya prueba falla si una dote se queda solo descrita o si suben las parciales.
- **Datos:** requisitos, usos, conjuros y elecciones corregidos en `scripts/5etools/curadoDotes.ts` y `curadoConjurosDote.ts`.
- **Reglas:** `efectosDotes.ts` (lo que se pulsa), `pasivasDote.ts` (lo que va solo), `atajosDano.ts` (repetir o cambiar un daño ya
  tirado), `elegirDote.ts` (lo que se elige en la ficha o en cada descanso). `dotePrueba.ts` monta un personaje con cualquier dote.
- **Pantallas:** un solo menú de dote al crear, al subir y en la ficha (`EleccionDote.tsx`); los conjuros de una dote, en una tabla
  con icono, nombre y datos (`VentanaConjuros.tsx`), que usan también las razas y la subida.
- **Segunda pasada:** Superior Technique pide su maniobra (`piden` en `EleccionOpcionDote`). `pagosDote.ts`: el espacio de Potent
  Dragonmark y el ritual rápido de Ritual Caster (2024) salen al lanzar, junto a los espacios; Potent Dragonmark tiene además
  siempre preparados los conjuros de su marca, que antes no ponía. `conjurosDeDote.ts`: concentración de Child of the Sun, Enclave
  Magic y Boon of Revelry, Hunter's Mark de Greater Mark of Finding, monstruosidades con Mark of Handling (antes salía «no le
  afecta»). La resistencia del familiar se elige en la ficha. Quedan 60 parciales (eran 69).
- **Tercera pasada, el mapa:** `OpcionRasgo` gana `empuje` (o se lee del texto, `empujeDeTexto` en `empuje.ts`), `teleporta`, `cambiaSitio`,
  `pide` (la acción común ya pagada, que se abre sola: `store/accionPagada.ts`), `quitaAgotamiento`, `tambienDana` y `alDano`. Vale para
  dotes, razas, maniobras y los rasgos de clase con salvación que salen por receta (Storm's Fury, Wrath of the Sea). Lo aplica el
  Máster con un clic; con el familiar, solo. Shield Master: «Interponer el escudo» devuelve el daño de la salvación de DES superada.
  Quedan 33 parciales; Chef (las dos), Orcish Fury y Boon of Spell Recall ya tenían su botón y estaban mal contadas.
- **Sin empuje con botón todavía:** Open Hand Technique, Marid's Surge, Brutal Strike, Blade Flourish y Thunderbolt Strike, que no salen por
  receta.
- **A mano:** la montura, dónde está el familiar y las trampas. La forma de Boon of Fluid Forms la pone
  el Máster. Quien ya tenía Superior Technique añade su maniobra desde el compendio. En fichas antiguas con Magic Initiate repetido no
  se sabe qué lista se usó, así que no se bloquea.

### 2026-12-24 · Repaso general de la página
Recorridas las doce pantallas del Cofre y sus ventanas, y la Mesa, como DM y como jugador, midiendo lo cortado, lo tapado y lo lento.
- **Fondo en espejo.** El `backdrop-filter` del velo, con el lienzo escalado, repetía el fondo del revés. Quitado (`app.css`, `mesa.css`);
  el velo es algo más oscuro.
- **Foco en las ventanas** (`useEscape`, `ui/Dialogos.tsx`): entra al abrirse, Tab no se sale y vuelve al cerrar. Vale para toda ventana con
  `aria-modal="true"` que use `useEscape`.
- **Compendio por tandas** (`FilasCompendio`, `ui/Compendio.tsx`): 60 filas y las demás al bajar. Medido con el procesador a un cuarto: abrir
  los objetos mágicos pasa de unos 930 a 300 ms de código, y buscar en ellos de 400 a 155.
- **Animaciones con el mismo nombre:** `latido` y `cw-entra` estaban definidas dos veces y una pisaba a la otra (el punto de «Conectando…» no
  parpadeaba).
- **Pantallas vacías** con icono y botón: `PantallaVacia` (`ui/piezas.tsx`) en tiendas, bestiario, conocidos, PNJ, cofres y diario.
- **Sitio:** «Añadir» de condiciones y efectos, iconos dentro de los `.btn`, ventana de «Apuntar a alguien», CD de conjuros bajo el dado.
- **Pruebas:** `e2e/cofre-ventanas.e2e.ts` y dos reglas nuevas en `src/estilos.test.ts`.
- **Falta:** sin mirar con contenido: Atlas y el escaparate de una tienda.
- Rama `claude/project-thread-q8ut4l`. Sin SQL.

### 2026-12-24 · Sacar el personaje o el grupo en texto, para una IA
Encargo de la dueña. Siempre completo, sin versión resumida; solo se ahorra la descripción de los conjuros oficiales y la de los
objetos sin equipar (decidido por ella ese día). Rama `claude/project-thread-ch2893`. Sin SQL.
- **Dominio:** `exportarIA.ts` escribe el texto (`exportarPersonaje`, `exportarGrupo`) y `poderGrupo.ts` mide al grupo. Los números
  salen de `hoja`; las cuentas de dificultad, de `dificultad.ts`. `desglose` pasa de `ui/desglose.ts` a `domain/describir.ts`.
- **Interfaz:** `ExportarIA.tsx` (la ventana, se carga al abrirla) y `exportarIACtx.tsx` (quién puede: cada jugador el suyo; el Máster,
  cualquiera y el grupo). Botones en la ficha, el menú de cada columna de Grupal, bajo los retratos, y en Grupo y Encuentros de la Mesa.
- **Textos:** `cargarTextosReglas` trae el compendio sin los objetos, solo al abrir la ventana, para completar los rasgos que la ficha
  guarda cortados a 4000 letras. Sin conexión van los de la ficha, y se dice.
- **Límites:** el daño por ronda del grupo cuenta solo armas, sin conjuros, adicionales ni daño condicional, y el texto lo avisa. Un
  rasgo escrito a mano sin descripción sale con su nombre y una nota.

**2026-12-23 · Los conjuros al subir de nivel, con el menú del creador** (rama `claude/project-thread-zrl6uh`, sin SQL).
- **Paso «Conjuros»** (`domain/magiaNivel.ts`, `ui/creador/subida/Magia.tsx`): junta los nuevos de la clase, los de los lanzadores de un tercio, los del «Savant» del
  mago de 2024, los Secretos mágicos adicionales del bardo y los cambios de conjuro. Cada cosa que se aprende es un hueco con lo que admite y `casar` reparte. «Cambiar
  algo» queda para invocaciones, metamagia, estilos… `magiaNivel.test.ts` completa el nivel solo con este menú en todas las clases y subclases (la primera
  de cada clase, en los 20 niveles; las demás, en una muestra), también olvidando uno.
- **Piezas comunes** (`ui/creador/piezasConjuros.tsx`): tarjeta, ficha y filtros, que usan el creador, la subida y «Elegir conjuros». Buscar mira en todos los niveles.
- **Mago de 2024** (`progresion.ts`, `conjurosRasgo.ts`): libro de 6 conjuros y 2 por nivel, antes solo tantos como preparados. Sus 8 escuelas suman uno en los
  niveles 5, 7, 9, 11, 13, 15 y 17, y esos van al libro sin contar como siempre preparados. Los niveles guardados de antes se rehacen sin pedir lo que falta (`deAntes`).
- **Rasgos que eligen conjuro** (`marcaDeRasgo`): bloquean lo que ya se tiene; Dominio de conjuros y Conjuros insignia avisan si no está en el libro.
- **Detalles**: avisos y títulos en español, las invocaciones repetidas dicen su truco, las características que bajan salen en rojo y al bajar se ve lo que vuelve.
- **Invocaciones de un truco** (`domain/trucoInvocacion.ts`): Agonizing Blast, Repelling Blast y Eldritch Spear de 2024 piden el truco (de brujo, que sepa y que valga) y se
  repiten con otro. Los niveles de antes, sin truco apuntado, siguen con Eldritch Blast. True Strike no se ofrece: su daño es el del arma. El alcance de Eldritch Spear es nota.
- **Lo que pide lo elegido** (`pide` en `Selector.tsx`): los puntos de una dote o un don y el truco de una invocación salen encima de la lista, no debajo.
- **Habilidades a elegir** (`habilidadesAElegir` en `compendio.ts`): la lista sale del texto de cada raza, dote o trasfondo; antes 5 dotes y una veintena de razas ofrecían
  las 18. Vale en el creador, la subida y el compendio. Una elección de antes que no esté en la lista se conserva. Keen Mind y Observant de 2024 dan Experto si ya
  se tenía (`conExpertoSiYa`), y la pericia de Skill Expert y Prodigy solo ofrece lo que se sabe (`periciasDeDote`).
- **Nivel 20** (`SubirNivel.tsx`): la cinta pedía la clase siguiente, que ya no hay, y tumbaba la web tras guardar el nivel. Con la pantalla final ya no se calcula.
- **Orden y repetidas**: lo que decide los conjuros de la subclase va antes que ellos (`pasosDeNivel`); `habilidadRepetida` bloquea en los menús de competencias lo que ya se tiene.
- **Multiclase** (`cambiosNivel.ts`): solo sale lo que dio esa clase, según `NivelGanado.nuevos`, y nada en su primer nivel. Un personaje sin niveles guardados sigue
  filtrándose por la lista de la clase. Recorridas las 26 clases como segunda clase, de 1 a 3.
- **Bajar sin niveles guardados** (`bajadaDe`): los dudosos se filtran por lo que daba ese nivel (trucos, conjuros, opciones, mejora) y el Experto se va solo, porque lleva su nivel.
- **Cambiar lo elegido**: rehechos sin tocar nada todos los niveles de las 194 subclases (algunas, solo hasta donde llega el rellenador de pruebas): la ficha queda igual.
- **[5.5e] Conjuros que ya tenía y ahora le da la clase** (`conjurosDeMas`, `conjurosDados`): ese hueco se vuelve a llenar, como pide el manual. Quien lo perdió antes lo recupera
  con «Cambiar lo elegido» en ese nivel. El creador ya no deja coger los que dan los rasgos de la clase (Divine Smite, Words of Creation).
- **Recorrido**: cada subclase de las dos ediciones, subida en el navegador en uno de sus niveles hasta confirmar. La subida se abre en el Cofre, que es lienzo de escritorio:
  en un móvil en vertical sale entera pero demasiado pequeña.
- **Queda a mano**: un mago de 2024 creado antes no recibe solo los conjuros que le faltaban en el libro; se añaden con «Elegir conjuros» o rehaciendo el nivel.

**2026-12-22 · Los PV siguen a la Constitución** (rama `claude/project-thread-1nfbvr`, sin SQL).
- **Regla** (decidido por la dueña: la del manual): subir el modificador de CON da 1 PV por cada nivel que ya se tiene. Al subir, bajar y rehacer niveles ya se
  cumplía; ahora lo fija `domain/personajes.test.ts` en las dos ediciones, con la mejora y con una dote.
- **Editor a mano** (`cambiarConstitucion` en `domain/personajes.ts`, `ui/EditorPersonaje.tsx`): cambiar la CON mueve los PV máximos y los actuales. Se respeta el número
  de PV escrito a mano en la misma edición, y en un personaje nuevo no se toca. Cambiar el nivel a mano sigue sin mover los PV.
- **Subida de nivel** (`PasoVida`): lo que da la CON se dice aparte de lo que dan rasgos u objetos.

**2026-12-23 · Los conjuros de cada raza, en una tabla dentro de su descripción del creador** (sin SQL).
- `tablaOtorgados` (`domain/conjurosOtorgados.ts`) los ordena por nivel de personaje y `ui/creador/TablaConjurosRaza.tsx` los pinta con las piezas de
  `TablasRasgo.tsx`. Sale en todas las variantes de 2014 y de 2024 que traen conjuros, también antes de elegirlas. Un truco a elegir abre los posibles.
- En ese paso, `ConjurosDeEntrada` lleva `soloElegir`: los fijos ya no se repiten como cartas y queda solo lo que se decide.
- La tabla enseña lo que dice `conjuros` de `razas.json`, ya corregido en la entrada de abajo. Rama `claude/project-thread-p1hh1e`.

**2026-12-23 · Lo que da la raza por nivel, en la ficha y al subir** (rama `claude/project-thread-vruezo`, sin SQL). Recorridas las 187 entradas de `razas.json`, 2014 y 2024.
Pruebas: `avanceRaza.test.ts`, `conjurosOtorgados.test.ts`, `scripts/5etools/curadoConjurosRaza.test.ts`.
- **Subir de nivel:** paso «Tu raza» / «Tu especie» / «Tus dotes» (`avanceRaza.ts`, `creador/subida/Origen.tsx`) con los conjuros y rasgos que llegan. Bajar de nivel los quita.
- **Característica de lanzamiento:** se guarda en el rasgo de la raza (`carConjuros`) y la usan todos sus conjuros. Se elige en el creador, en el compendio o, si falta, al
  subir; se cambia en Rasgos (`SelectorCarConjuros`).
- **Datos:** usos, niveles y «también con tus espacios» corregidos con el texto (`curadoConjurosRaza.ts`), y el aumento duplicado de 14 subrazas de 2014
  (`curadoAumentosRaza.ts`), con las dos habilidades del dhampir y el reborn, y las de más de tres semielfos del SCAG. Los dos corren también en el importador.
- **Personajes de antes:** `conjurosAlDia` repara sus conjuros al abrir la ficha (`FichaAlDia.tsx`). Los aumentos de más ya guardados no se tocan solos: se corrigen con un botón (2026-12-23, «Remate de las razas», en ESTADO-MESA).
- El truco que se cambia tras un descanso largo (alto elfo y Lorwyn de 2024, khoravar): `cambiarTrucoRaza` y `creador/TrucoDeRaza.tsx`. La ficha lo deja cambiar una vez por descanso largo.
- El verdan es pequeño hasta el nivel 5 (`conTamanoDeNivel`).

**2026-12-22 · Los tres huecos que quedaban en el creador** (rama `claude/project-thread-51vbrg`, sin SQL). Pruebas: `variantesTasha.test.ts`. Auditoría: 3 → 0.
- **Explorador 2014:** el compendio pone juntos el rasgo del manual y el de Tasha que lo sustituye, y la ficha se quedaba con los dos. Ahora se elige uno (`sinRasgos` y `soloRasgo` en
  `decisiones.ts`); lo que cambia en los niveles siguientes, en `variantesTasha.ts`. Una ficha de antes con los dos no pierde nada.
- Las dos «Deft Explorer Improvement» se llamaban igual y la del nivel 10 no llegaba: toman el nombre de lo que dan, Roving y Tireless (`conMejorasDeft`).
- **Primal Knowledge 2014** (niveles 3 y 10): `opcional` en la regla: se ofrece y no cuenta como pendiente. En 2024 sigue siendo obligatorio.
- **Replicate Magic Item 2014:** una carta por objeto en el menú de infusiones (`conReplicas`, `planesArtifice.ts`). A la ficha va la infusión, no el objeto: se añade a la mochila a mano.
- De paso: el idioma de cada enemigo predilecto se contaba dos veces, y Roving de 2024 no daba trepar ni nadar.
- **Se queda como nota:** el agotamiento que quita Tireless en un descanso corto; que la habilidad de Deft Explorer sea una en la que ya eres competente (lo dice la carta, no lo impide).

**2026-12-22 · Las tablas de conjuros que se eligen, con iconos y en la etapa Conjuros** (sin SQL). La dueña vio la tabla del Alma divina como texto
con barras. La causa: solo se leían las tablas «nivel | conjuros», y muchas pantallas no pasaban el catálogo.
- `domain/tablasTexto.ts` separa cualquier tabla de un texto y `ui/TablasRasgo.tsx` la pinta (creador, subida, ficha, compendio). Una prueba recorre
  todo el compendio y falla si una tabla de conjuros se queda en texto o nombra un conjuro que no existe.
- `domain/eleccionConjuros.ts` y `ui/creador/EleccionConjuros.tsx`: Divine Soul, Genie, Lunar Sorcery, Circle of the Land (2014 y 2024) y Vestige. La
  regla lleva `enConjuros` en `decisiones.ts`: el creador la pide en Conjuros; la subida, en su sitio; un personaje de antes, en «Elegir conjuros».
- Llegan a la ficha los de Lunar Sorcery y Circle of the Land 2014, el truco de Scion of the Three y las resistencias de Elemental Gift y Nature's Ward.
  Las listas de marcas, gremios y Strixhaven se suman a los elegibles (`listasDeOrigen`).
- Arreglado: `faltaConjuros` contaba los conjuros de rasgo, que se eligen en Clase, y la etapa Conjuros no se podía terminar con ellos.
- Falta: el daño extra de Genie's Wrath sigue como texto; cambiar el conjuro de la afinidad por otro de clérigo se hace a mano. Al subir de nivel
  también (`elegiblesAlSubir` cuenta lo elegido y las listas de origen). Rama `claude/project-thread-o08p4h`.

**2026-12-22 · La subida de nivel, rehecha** (rama `claude/project-thread-1nfbvr`, sin SQL).
- **Pantalla** (`ui/creador/SubirNivel.tsx`, `ui/creador/subida/`, `styles/subirNivel.css`): cinta de 20 niveles con lo que trae cada uno, un paso por decisión, la ficha
  a la derecha cambiando mientras se elige, resumen y pantalla final con lo que ha cambiado. Color y frase propios de cada clase. Elegir es siempre
  `Selector` (cartas con icono, buscador y detalle); los puntos, `EscudosMejora` (seis escudos). El creador usa las mismas piezas. Botón de
  subir bajo la cabecera de la ventana individual, que se enciende al llegar a los PX.
- **Reglas** (`domain/cambiosNivel.ts`): al subir se puede dejar una cosa y coger otra donde el manual lo permite: invocaciones, metamagia, maniobras, estilos, trucos y
  conjuros conocidos, según la clase y la edición. `domain/avanceNivel.ts` saca los pasos y compara la ficha de antes y la de después.
- **Iconos** (`ui/iconosAlias.ts`): cada opción de clase, dote y subclase tiene el suyo.
- **Medido:** las 26 clases (2014 y 2024) subidas en el navegador a los niveles 3, 4, 10 y 19, mitad como Máster y mitad como jugador: 104 subidas; lo elegido
  sale en la ficha.
- **Ampliado el mismo día:** se cambia también lo aprendido con Eldritch Adept, Fighting Initiate y Metamagic Adept, una pericia del bardo de 2014 y los conjuros
  propios de Aberrant Mind y Clockwork Soul (`HabilidadPj.enLugarDe` evita que vuelva el que salió). El artífice de 2024 elige sus planos al crear y al subir
  (`domain/planesArtifice.ts`): a la ficha va el plano, en nota; el objeto creado se añade a mano a la mochila. La auditoría baja de 8 huecos a 3.
- **Falta:** un artífice de 2024 creado antes de este cambio no recibe los planos de los niveles que ya tenía (solo los nuevos).
- **Iconos de las características:** los oficiales con su marco (`src/assets/bg3/car-*.webp`, de bg3.wiki; decidido por la dueña), con `iconoCar`.

**2026-12-22 · Las cifras, con una sola letra y a la misma altura** (`src/styles/cifras.css`, `src/styles/fuentes/`, sin SQL). A la dueña le molestaba que en
«52» cada cifra saliera a un nivel: Alegreya las trae de estilo antiguo. Ahora los dígitos son de Eczar en toda la web, los tokens y los dados
3D, sin tocar las pantallas: son caras de las letras de siempre que solo valen para 0-9. Vigilado en `cifras.test.ts`.
Rama `claude/project-thread-kap0no`.

**2026-12-22 · Repaso de las instrucciones tras las ocho fases** (sin SQL, nada cambia para los jugadores).
- `docs/ARQUITECTURA.md`: el índice nombra ya todos los módulos de `src/domain/` (faltaban 66). La skill `automatizar-reglas` dice en qué tabla va
  cada tipo de rasgo o conjuro y las trampas encontradas. Hoja de ruta: lo hecho, resumido; lo que queda, por orden.
- `src/instrucciones.test.ts`: falla si estos documentos nombran un archivo, función u orden que no existe, o si falta un módulo en el índice.
- `playwright.config.ts` usa solo el navegador de la nube si está: `npm run test:e2e` funciona allí sin configuración aparte.

**2026-12-22 · Iconos de la barra cortados** (`src/styles/barraMano.css`, sin SQL). La fase 4 partió la regla de `.bm-ic-btn` y los botones de rasgos, conjuros y
objetos se quedaron sin tamaño ni fondo propios. Vuelve a su sitio.

**2026-12-22 · Fase 7, niveles** (rama `claude/project-thread-uznvu0`, PR #117, sin SQL).
- Cada nivel subido con el compendio guarda qué se eligió y qué dejó en la ficha (`Personaje.niveles`, opcional; lo escribe `aplicarNivel`). Con
  eso, `domain/rehacerNivel.ts` baja un nivel, o cambia lo elegido en uno anterior y vuelve a subir los de después: lo que sale igual conserva
  su id, sus usos y lo editado. Si algo de después ya no encaja, dice en qué nivel y no cambia nada.
- Un personaje de antes no lo guarda: bajar quita lo que el compendio dice de ese nivel y pide marcar lo que se eligió; «Cambiar lo elegido» solo
  vale para los niveles que suba desde ahora.
- Quién puede: regla de mesa `rehacerNiveles` (por defecto, solo el Máster). Se comprueba en el navegador, no en el servidor.
- Subir en una clase nueva da sus competencias de multiclase (`nivelEnFicha`), que antes solo daba el creador.
- Prueba: todas las clases y subclases de 2014 y 2024 suben a 20 y bajan a 1, y la ficha queda igual en cada nivel. Así salió que
  ningún mago podía llegar a 18 ni el clérigo de lo arcano de 2024 a 17: dos menús del mismo rasgo compartían id (`conjurosRasgo.ts`).

**2026-12-22 · Instrucciones nuevas.** `AGENTS.md` es la única lista de reglas y `CLAUDE.md` la importa; reglas por zona en
`.claude/rules/`, skill `entregar`, `docs/ARQUITECTURA.md` y `docs/HOJA-DE-RUTA.md`. El README queda para personas. Lo caducado (HANDOFF,
TRASPASO, hojas de los dos PC, FASE3-TABLAS…) pasa a `docs/archivo/`. Fuera los códigos de campaña de los documentos: el
repositorio es público. Sin cambios en la app, sin SQL y sin novedad. Rama `claude/project-thread-uznvu0`.

**2026-12-21 · Forma salvaje pulida, círculos y Polimorfar** (rama `claude/project-thread-xuesrw`; **sin SQL**). Encargo de la
dueña, por partes. (1) **Forma salvaje**: la ventana sale con lo que puede tomar por edición, nivel y círculo, filtro
2014/2024 y «Editar» (`formasExtra`, `formasOcultas`; «Sin límites» si el Máster deja). (2) **Otros círculos**
(`circulosDruida.ts`, `recetasCirculo.ts`): Forma estelar, Entidad simbiótica, Halo, Esporas extendidas, Ira del mar, Ayuda
de la tierra, Santuario, Espíritu de fuego salvaje y Compañero salvaje, con iconos de BG3 (`iconosBg3.ts`). (3) **Conjuros
que transforman** (Polimorfar, en masa, Formas animales, Cambio de forma, Polimorfar verdadero; 9 fichas): reglas en
`transformaciones.ts` (se reconocen por el nombre, valen los ya copiados en una ficha); el efecto lleva la ficha
(`EfectoTemporal.forma`) y `sincronizarPolimorfos` (`polimorfar.ts`, en el reductor) transforma y devuelve, también a las
criaturas (`Instancia.forma`). Para leer la ficha de una criatura, siempre `plantillaDe` de `plantilla.ts`, que da la de la
forma; `plantillaPropia` es la suya. Ventana: `ui/ElegirForma.tsx`. Capturas: `scripts/captura-formas.ts`. Falta: convertir
en objeto y objeto en criatura (los lleva la mesa), y poner solos en el mapa el espíritu de fuego salvaje y el familiar.
Novedad 2026-12-21-2345.

**2026-12-21 · Razas ordenadas por libro y variantes en bloques** (rama `claude/project-thread-r6bbre-raza`, encima de la
parte 2; **sin SQL**). Parte 3 del encargo de ventanas, solo presentación en `ui/creador/PasoOrigen.tsx`: la galería de
razas usa `Carta.grupo` por libro (`LIBROS`, básico PHB/XPHB primero; un grupo de variantes va al libro básico si alguna
sale en él), y `Variantes` agrupa por familia del nombre («Chromatic (Black)» → bloque Chromatic, carta «Black») o por
libro, con la resistencia pintada con `DANO`/`Glifo`. Los nombres de libro en `LIBROS` son abreviados; RHW, LFL y EFA son
2025 y conviene revisarlos.

**2026-12-21 · Las opciones de los rasgos, también en la mesa** (rama `claude/project-thread-r6bbre-rasgos`, encima de la
parte 1; **sin SQL**). Parte 2 del encargo de ventanas: `ui/OpcionesRasgo.tsx` con `OpcionesAlUsar` (sale de
`RasgoPiezas.tsx`, ahora con `CartasEleccion`) y `DialogoOpcionRasgo`, que abre la barra de la mesa (**zona PC 1**:
`BarraMano.tsx`, `usarRasgo`) al pulsar un rasgo de `REGLAS_USO` sin receta; antes, desde la barra no se podía elegir
opción. Gasta un uso si el rasgo los tiene (casilla). `opcionesUso.ts`: `textoDeUso` y `resumenDeUso` (dados + primera
frase). Novedad `2026-12-21-1810`.

**2026-12-21 · Elegir al lanzar: formas y tipos de daño** (rama `claude/project-thread-r6bbre`; **sin SQL**). Encargo de la
dueña: ventanas de habilidades, opciones de hechizo y raza, con elecciones donde falten y menos clics. Parte 1, conjuros:
`DatosConjuro.modos` (formas de lanzarlo; `domain/modosConjuro.ts`, `conModo`) y `DatosConjuro.condiciones` (las de la
forma elegida); `EleccionLanzamiento.modo` y la forma/lo elegido en la tarjeta (`detalles`) y en el texto. Datos en
`scripts/5etools/eleccionesConjuro.ts` (parches encima de la conversión; el importador los aplica al final y
`npx tsx scripts/aplicar-elecciones.ts` los aplica al JSON que hay): 45 conjuros (6 con formas, tipo de daño en 9,
característica en Hex y Contagion 2024, criatura de los Summon). UI: `ui/CartasEleccion.tsx` (cartas comunes con icono de
daño, abreviatura de característica o glifo; `useUltimaEleccion` recuerda lo elegido por conjuro en el navegador) en
`LanzarConjuro.tsx`. Pruebas en `modosConjuro.test.ts` y el repaso de todo el compendio de `lanzamiento.test.ts` mira cada
forma. Novedad `2026-12-21-1800`.

**2026-12-21 · Tiendas: servicios, historial, rebajas y reposición** (rama `claude/project-thread-m8t7hy`; **sin SQL**).
Servicios (`Servicio` en `domain/tiendas.ts`, acción `contratar-servicio`: queda un trato; al aceptarlo, curación deja los
PV al máximo e identificar quita el `acceso: 'limitado'`), historial (`historialTratos`, `tiendas/Historial.tsx`), rebajas
(`Tienda.rebajas`: % por categoría, por personaje o de todo, sumado a la reputación con `pctPara`; en la trastienda valen
las de su tienda) y reposición diaria (`Articulo.repone` y `Tienda.repuestaDia`; la app del Máster manda
`reponer-tiendas` desde `SincronizarTrueques` cuando el reloj pasa de día). Pruebas en `tiendas.test.ts` y
`e2e/tiendas-servicios.e2e.ts`.

**2026-12-21 · Rediseño de la pantalla de las tiendas** (rama `claude/project-thread-67shee`, de main 5377aa9; **sin SQL**;
**sin publicar en main**: falta el sí de la dueña). Encargo de la dueña: tienda más cómoda, ordenada e intuitiva con la
estética de la página. (1) **Lista** (`ui/Tiendas.tsx`): por ciudad, con la reputación de cada una; tarjeta con la escena en
miniatura (`MiniEscena` de `tiendas/Escena.tsx`), el vendedor, la frase y cuántos artículos hay de cada categoría.
(2) **Escaparate** (`tiendas/Escaparate.tsx`): la escena en pequeño (320 px de alto) con el vendedor al lado; pestañas de
categoría con cuántos quedan (y la trastienda: si está cerrada, la pestaña llama a la puerta como la zona), buscador y
orden; el género en tarjetas con nombre en el color de su rareza, existencias y precio con la reputación (tachado el de
antes, en rojo si no te llega); lo agotado al final. **Cesta** en vez de Ctrl+clic: un clic añade, cantidades por línea,
total, «te quedará / te falta» y «Comprar» (una compra por fila: tienda y trastienda; lógica en `domain/cestaTienda.ts`,
pruebas en `cestaTienda.test.ts`). Fuera la bolsa del jugador del escaparate (para vender, el trueque). (3) **Escaparate |
Trueque** como pestañas de la cabecera (`PestanasTienda`), en lugar de la lengüeta del borde y de «Volver al escaparate».
El cofre se pinta en un lienzo de 1920 px escalado: nada de medidas para móvil (las media queries de pantalla no sirven
ahí). Ojo, choque de nombres: la Mesa también usa el prefijo `esc-` (`esc-lista`, `esc-caras`, `esc-hueco`…); las clases
nuevas de la tienda van con otros nombres. (4) **Ficha flotante** (`ui/Tooltip.tsx`, a petición de la dueña: tardaba en
quitarse): `.tt-grupo` ya no atrapa el ratón (`pointer-events: none`) y la espera al salir baja de 200 a 60 ms; antes, al
apartar el ratón hacia la tarjeta se quedaba abierta y tapaba las ranuras vecinas. Si la tarjeta no cabe, la rueda sobre
la ranura desplaza su `.to-cuerpo`. Novedad 2026-12-21-1900.

**2026-12-21 · Cierre del bloque 2 de la auditoría** (rama `claude/project-thread-obg92w`; **SQL `28` aplicado con el sí de
la dueña**). Repaso de las cinco preguntas del bloque 2 de `docs/auditoria/INFORME.md` contra el código y el servidor: casi
todo ya estaba hecho por la hoja de ruta del VTT (detalle en el informe, «Cierre del bloque 2»). Lo que quedaba: (1)
`leer_party` devolvía el estado entero de una campaña en tablas (notas del DM, mensajes y bolsas privadas) a quien supiera
el código: ahora falla y pide recargar; `resumen_parties` ya no da las notas del DM. (2) <campaña-C> y <campaña-D> pasadas a tablas.
(3) `eliminar-personaje` acaba lo que mantenía con concentración en otros y cancela sus peticiones pendientes (por eso
entra en `tablas_tocan_otros`). Pruebas en `acciones.test.ts`. Decidido no hacer: tiradas en el servidor (entre amigos no
hace falta; se retoma si se pide).

**2026-12-21 · SQL 27 aplicado** (sin rama de código). Comprobado en Supabase: `25-cofres` (2026-12-10) y
`26-cofres-llaves` (2026-12-13) ya estaban aplicados aunque aquí no constaba. `27-iniciativa` aplicado hoy con el sí de la
dueña (migración `27-iniciativa`); comprobado que `turnos_permitidos` es la nueva (con el combate empezado y la regla
`antes`, el jugador no mueve su puesto; sin empezar sí; la primera tirada tarde sí). Numeración 02–27 sin repetidos; el PR #43
trae `22-tienda-completa.sql`, que choca con `22-investigacion`: renumerar a `29` antes de fusionarlo (el `28` es `28-cerrar-una-fila`).

**2026-12-20 · La antorcha en el token** (rama `cofre/antorcha-token`, de main e1f7053; **sin SQL**: `Objeto.apagada` va
dentro del objeto; sin publicar). Encargo de la dueña: hueco en el token del tablero para ponerse la luz y encenderla y
apagarla sin quitarla. `domain/luzMano.ts` (`esLuzDeMano`, `lucesEnMano`, `lucesEnMochila`, `motivoLuz`, `aplicarLuz`,
`gastoEncender`) y la acción `luz-mano` (poner en la mano libre `cuerpoACuerpo` 1 encendida, encender, apagar, guardar;
encender gasta acción 2014 / adicional 2024). `reglas.ts` `ranuraPorNombre`: antorcha, lámpara, linternas y vela van a
`cuerpoACuerpo` (prueba de `ranuraPrendas` ajustada: la linterna ya no es «nada»); `compararEquipo.ts`: van a la otra
mano, como el escudo. `vision.ts` `lucesDeActor`: no alumbra si `apagada`. UI `ui/mesa/HuecoLuz.tsx` en
`CapaFichas.tsx` (**zona PC 1**) y `.mf-luzbtn` en `mesa.css`. Probado en local «Prueba Moana» (2024). Novedad
`2026-12-20-1823`.

**2026-12-18 · Forma salvaje, paso 3 (lo que se paga con sus usos)** (misma rama `cofre/forma-salvaje-2`; **sin SQL**;
sin publicar). `formasDruida.ts`: `pagaConForma` (Compañero salvaje, Forma estelar, Espíritu de fuego salvaje, Entidad
simbiótica, Ira del mar: `usar-habilidad` gasta el uso de Forma salvaje), `cambiarUsosForma`, `usosFormaDe` y los canjes
2024 (`CanjeForma`, `motivoCanje`, `aplicarCanje`; acción `forma-canje`): Resurgimiento salvaje (espacio → uso sin usos;
uso → espacio de nivel 1 una vez por descanso largo) y Mago de la naturaleza (Archidruida 20). `Personaje.formaCanjes`
(se borra en el descanso largo, `permitirCambioForma`). `conjuros.ts`: `darEspacio` (lo usa también `rasgosAuto.ts`).
**Toca zona PC 1:** `BarraMano.tsx` (contador y menú de esos rasgos). Probado en local «Prueba Mérida» (nivel 5 2024 con
Forma estelar de prueba). Novedad `2026-12-18-1830`.

**2026-12-18 · Forma salvaje, paso 2 (Luna y acciones de bestia)** (rama `cofre/forma-salvaje-2`, de main 1010932; **sin
SQL**; sin publicar). `formaSalvaje.ts`: `habilidadesDeForma` (acciones de la bestia sin tirada de ataque como rasgos
`forma:<id>` para la barra, con salvación y daño), `lunaDesde`, `lanzaEnForma` (Beast Spells 18: `motivoNoLanzar`),
`ataqueFormaMagico` (Primal Strike 2014; `aplicar.ts`, `danoMagico`), `puedeCurarseEnForma`. Acción nueva `forma-curar`
(Combat Wild Shape 2014: espacio, 1d8/nivel validado, adicional) y su botón en `ui/FormaSalvaje.tsx`. `hoja.ts`: Luna 2024
6 (casilla «(radiante)» de cada ataque y +SAB a salvaciones de CON) y 14 (2d10 radiante una vez por turno). **Toca zona
PC 1:** `BarraMano.tsx` (acciones de la bestia en la rejilla) y `aplicar.ts`. Probado en local «Prueba Mérida» (2024: león
con Rugido en la barra y su tarjeta); la curación con espacios solo con pruebas automáticas. Novedad `2026-12-18-1256`.

**2026-12-18 · Forma salvaje a lo BG3 (paso 1)** (rama `cofre/forma-salvaje`, sale de `cofre/bestiario-5etools` con main
1554152; **sin SQL**: la forma va dentro del personaje, `e_personajes.datos`; **PUBLICADO en main** 1010932, PR #93, 2026-12-18 con su sí; aviso al PC 1 en INC-15). `domain/formaSalvaje.ts`
(reglas: usos, gasto, transformar/volver, PV de la bestia en 2014 con el daño que sobra en `recibirDano`, temporales en
2024, `sincronizarFormas` antes de `reaccionarPv` en `aplicarAccion`) y `domain/formasDruida.ts` (qué formas valen, formas
conocidas de 2024 con un cambio tras cada descanso largo). La hoja (`hoja.ts`) calcula con `conCuerpoDeForma`: FUE/DES/CON,
CA, velocidades, sentidos, salvaciones y habilidades de la bestia si son mejores, sus pasivas y sus ataques como
`naturales` (`ataquesDeBestia`); sin armas ni conjuros (`motivoNoLanzar`). Acciones nuevas `forma-salvaje` y
`formas-conocidas` (permiso: su jugador). Receta `forma-salvaje` en `rasgosAuto.ts` (usos por edición). Ventana
`ui/FormaSalvaje.tsx` (desde `DialogoRasgo`). **Toca zona PC 1 (avisar al publicar):** `actor.ts` (token y defensas de la
bestia), `barraMano.ts` (`esAccionDeBarra`), `BarraMano.tsx` (ataques de la bestia y casilla para volver),
`PanelGrupo.tsx`, `economia.ts` (Ataque múltiple de la bestia), `barraMano.css`. Arreglo del compendio en pantallas
estrechas (`compendioCriaturas.css`). Probado en local «Prueba Mérida» (druida 4 de la Luna, 2014 y 2024). Paso 2
pendiente: curarse con espacios (Combat Wild Shape 2014) y acciones de bestia sin tirada de ataque (Whirlwind).
Novedad `2026-12-18-1207`.

**2026-12-17 · Limpieza de reglas por texto** (rama `claude/busy-pascal-qjf5ox`; **sin SQL**; **publicado en main el
2026-12-18 con el sí de la dueña**). El último punto de la auditoría (detalle en `docs/auditoria/INFORME.md`). `ClaveIcono` al dominio;
`tiradaDeValor` sin deducir la salvación del motivo; ventaja en salvaciones de muerte con `aplicaA: ['salv:muerte']`
(arregla Durable 2024, que nunca funcionaba; compendio y scripts al día); `norm` y la tabla nombre → característica en
`texto.ts`. Quedan a propósito la curación por texto como reserva y los rasgos por nombre. Novedad 2026-12-17-2340.
Con esto el bloque 1 de la auditoría queda cerrado.

**2026-12-17/18 · Compendio de criaturas (4 bloques)** (rama `cofre/bestiario-5etools`, de main 8072490; **sin SQL**;
**PUBLICADO en main** (fe8676f, PR #91, 2026-12-17 con su sí; aviso al PC 1 en INC-14)). `scripts/importar-criaturas.ts` traduce 5etools (oficial, 2014 y 2024 aparte; necesita `fuentes/5etools`
con `data/bestiary`) a la ficha estructurada; cada bloque es un JSON en `src/data/criaturas/` que la herramienta nueva
**Compendio** de la Mesa (`ui/mesa/CompendioCriaturas.tsx`, dentro de la herramienta `bestiario`) carga al abrirse:
bestias, invocaciones (Summon…, con nivel y lanzador: `fichaInvocada`), compañeros (de clase, con nivel de clase,
competencia y modificador; familiares, monturas, no muertos), conjuradas (Conjure…/Summon Demon/Infernal Calling) y
los dos Monster Manual. 1343 criaturas. Los conjuros de su magia van por referencia (`resolverConjuros`). Imágenes
enlazadas a 5etools. **Toca combate (zona PC 1, avisar):** Ataque múltiple de criaturas (`ataquesPorAccion`,
`multiataque`; `economia.ts`/`ataqueCriatura.ts`), `AtaqueCriatura.impacto` (condición al impactar, editable en el
taller), `recargaGrupo` (recarga compartida), usos de conjuros innatos por instancia (`lanzadorCriatura.ts`) y, sobre el agarre
nuevo de `mesa/comodidad-4`, `DetalleCondicion.escapeCd`: soltarse de un agarre de criatura usa su «escape DC» del libro
(`forcejeo.ts`).
Novedad `2026-12-17-2059`.

**2026-12-17 · Fallos visuales en PC** (rama `cofre/bugs-visuales`, de main 69747b7; **sin SQL**; publicado en main con el sí de la dueña).
Recorrido con robot (13 secciones × 3 tamaños × DM/jugadora + ~45 ventanas). Arreglado: el aviso de la Mesa sin
escena (`.mesa-tv-aviso.chico`) pasa arriba porque la cresta de acciones lo tapaba (zona PC 1: avisar; entró en main por error dentro de d403806 de `cofre/optimizacion-1`, una sesión que trabajaba en la misma carpeta); el buscador de
la barra mide 160 px y no encoge (se lee «Buscar objetos…»); la ayuda del chat se acorta a «Mensaje o tirada: 1d20+5».
El dado flotante que pisa la esquina de los paneles se queda como está (decisión de la dueña). Novedad `2026-12-17-1835`.

**2026-12-17 · Espacios de más con puntos de hechicería** (rama `claude/busy-pascal-qjf5ox`; **sin SQL**; **publicado en main
el 2026-12-17 con el sí de la dueña**). El punto que quedaba de la auditoría: crear espacio ya no exige uno gastado. `espaciosCreados`
(tipos.ts) se suma en `espaciosConExtra`, se gasta el primero en `gastarEspacio` y se borra con el descanso largo;
`aplicarRasgo` recupera uno gastado si lo hay y si no crea uno. Opciones por nivel mínimo de hechicero (`NIVEL_CREAR`).
Pips violeta (`.esc-pip.creado`). Pruebas en `rasgosAuto.test.ts`. Novedad 2026-12-17-1724. Queda de la auditoría solo
la limpieza de reglas por texto.

**2026-12-17 · Optimización, tanda 1** (rama `cofre/optimizacion-1`, de main 4fc82dd; **sin SQL**; sin publicar).
Del análisis de optimización del 2026-12-17 (informe fuera del repo), lo rápido y seguro, un commit por paso:
tiradas recientes y ocultas en su contexto (`useTiradas` en `store/cofre.tsx`) y presencia sin repintar si no cambia;
en una fila, pestaña escondida no baja versiones y los clics esperan 300 ms para subir juntos (también en tablas, lo de
la pestaña); `FichaAlDia` apunta en el navegador la huella del personaje con `__COMPILACION__` (define en
`vite.config.ts`) y no baja el compendio si ya está al día (Individual tras recargar: 637→6 kB); niebla y visión
difuminadas una vez en la textura (`Lienzo.difuminar`, captura igual: diferencia 0,13/255); `area-respira`,
`ins-conc` y `latido-critico` con opacidad/escala (`AreaMesa.tsx` lleva una capa `area-fija-respira`); limpieza de
imágenes solo del Máster y una vez por sesión (`puedeLimpiar`); `sincronizarBiblioteca` con un Set. **Para el PC 1:**
se tocaron `tablero/Lienzo.ts`, `ui/mesa/AreaMesa.tsx`, `styles/mesa.css` y `hudInfo.css`. No hecho: `token.cayendo`
(el brillo sigue la silueta) y bajar el tope de caras de los dados (un juego completo ya usa ~70). Novedad
2026-12-17-1848. 1637 unitarias, build y 19 e2e en verde.

**2026-12-17 · Resto de la auditoría** (rama `claude/busy-pascal-qjf5ox`; **sin SQL**; **publicado en main el 2026-12-17
con el sí de la dueña**). Repaso de los hallazgos del bloque 1 que no estaban en «Arreglos aplicados» (estado de cada uno en
`docs/auditoria/INFORME.md`). Ya estaban hechos: multiclase, Furia con DES y el azar único. Arreglados: el tiempo del
descanso pasa a todos y baja las condiciones; 2024 sin descanso corto a 0 PV; crítico con más de 20 dados (`ajustarAMesa`,
la media al modificador); mitad por salvación sobre el total (`mitadDelTotal`, también en ataques de criaturas); Acelerar
×2 (`velocidadDoble`, compendio 2014 y 2024 y scripts) y Ayuda con PV actuales; herramienta `carga`. Quedan: espacios
extra de hechicería (M) y la limpieza de reglas por texto (M). Pruebas en `src/domain/auditoriaResto.test.ts`. Novedad
2026-12-17-1658.

**2026-12-17 · Lo que quedaba de la auditoría** (rama `claude/busy-pascal-qjf5ox`; **sin SQL**; **publicado en main el
2026-12-17 con el sí de la dueña**). Los dos puntos de «No se pudo / queda» de `docs/auditoria/INFORME.md`: (1) el daño negativo de las
armas ya estaba arreglado desde el 2026-12-02 (`minimo: 0` en `tiradaDano`), solo faltaba apuntarlo; (2) curar a mano a
un muerto: `curaAMuerto` en `store/areas/combate.ts` avisa y no manda la acción desde el panel de vida, la ficha y la
Mesa (`cambiarPvActor`); fuera el aviso propio de `Individual.tsx`. e2e nuevo `e2e/curar-muerto.e2e.ts`. Novedad
2026-12-17-1619.

**2026-12-17 · Flecos de las tiendas** (rama `claude/busy-pascal-qjf5ox`, de main 9b64528; **sin SQL**; **publicado en main
el 2026-12-17 con el sí de la dueña**). (1) **La CD de la trastienda no llega al jugador**: el requisito entero va en la fila de la
trastienda (`requisitoCompleto`) y en la tienda queda sin la CD (`requisitoPublico`, `repartirRequisito` en
`guardar-tienda`; al reenviar la tienda sin CD desde el escaparate, la CD se queda). La tirada pedida ya no la lleva
(`puerta` sin `cd`): el Máster la saca con `cdDeLlamada` (las llamadas de antes la llevan aún). Puerta y escaparate: el
jugador ve «tirada de Persuasión»; el Máster, la CD. Las tiendas guardadas antes la llevan en la tienda hasta que el
Máster las vuelva a guardar. (2) **Lo vendido pasa a los estantes** (`reponer` en `cerrarTrato` y `cerrarTrueque`, con
lo de los compañeros): se junta con lo mismo (ficha o nombre y rareza) o sale nuevo con `precioSugeridoPo` y `quedan`;
lo oculto o sin identificar (`acceso`) se va como antes. El servidor ya dejaba al jugador cambiar `articulos` al
responder un trato. (3) **El cierre con objetos de compañeros sigue pidiendo la web del Máster abierta**: sin SQL no
hay arreglo (el jugador no puede tocar objetos ni monedas de otro personaje en el servidor), y la ayuda ya depende de
esa web para copiarse al trueque. Pruebas: `tiendasEscaparate.test.ts` (+2), 1614 unitarias, build y
`probar:tablas --local` (2 comprobaciones nuevas: la CD y los estantes). Novedad 2026-12-17-1352. Sin probar a mano en
el navegador.

**2026-12-17 · Doble clic para equipar y quitar** (rama `claude/busy-pascal-qjf5ox`, de main 6bd0393; **sin SQL**; **publicado en main
el 2026-12-17 con el sí de la dueña**). Parte 2 del encargo «Comparar con lo equipado». Doble clic en un objeto que se equipa y no se
gasta: se pone en su hueco y lo que había vuelve a la mochila (`moverObjeto`, como al arrastrar). Hueco: el que se
compara (armas a la mano principal, escudo a la otra, anillos al primer dedo libre o al primero); del alijo, al
personaje del jugador que mira (el Máster sin personaje: lo de siempre). Si pide sintonía y es suyo, la pide también
(con tres sintonizados sale el diálogo de cuál quitar); del alijo no, porque al cambiar de dueño se pierde. Lo que se
gasta (pociones, comida, cargas) sigue como antes (usar / sintonizar); las bolsas no se equipan.
Doble clic en lo puesto que no se gasta: se quita a la mochila (la sintonía se queda; maldito, avisa y no se
mueve). El doble clic de las sintonías de la vista individual sigue desintonizando. `domain/compararEquipo.ts` (`huecoAlEquipar`) + 4
pruebas; `ui/Dialogos.tsx` (`doble`), la ayuda del tooltip (`Tooltip.tsx`, «Doble clic: equipar» / «quitar») y la ventana de
atajos (`Atajos.tsx`); e2e nuevo `e2e/equipar-doble-clic.e2e.ts`. Novedad 2026-12-17-1035. 1612 unitarias, build y los
18 e2e en verde con equipar; con quitar, repetido solo el e2e nuevo (en verde). Del alijo no sale «Equipado: …»: avisa el movimiento, como al arrastrar.

**2026-12-16 · Latencia en PC, 2ª vuelta** (rama `cofre/latencia-2`, de main 57a341a; **sin SQL**; sin publicar).
Medido en PC (1600×900, 10 Mb/s, CPU ×2) con campaña local «Moana Latencia». El registro de novedades (216 kB) ya no se
baja al entrar en la campaña: el punto de Ajustes sale de los nombres de archivo (`virtual:ids-novedades` en
`vite.config.ts`) y el registro se trae al abrir Ajustes. Los `Intl` (números, fechas, orden del compendio) se crean al
usarlos. Campaña: 1166→1101 kB; revisita 936→777 ms. **Propuesto, sin autorizar:** letras de Google en la propia web
(~245 kB de otro servidor que frenan el primer pintado), partir el CSS (98 kB br, todo de golpe), portada sin cargar
la app entera, sombras con `filter` en ~145 iconos (cuesta pintar; cambio visual).

**2026-12-14 · Comparar con lo equipado** (rama `cofre/comparar-equipo`, de main da67e71; **sin SQL**; publicado en
main el 2026-12-14 con el sí de la dueña). Encargo de la dueña, parte 1 de 2: al pasar el ratón por un objeto que se
equipa, junto a su tarjeta sale la de lo que ya lleva el personaje en ese hueco, con el rótulo «Equipado» (como BG3).
`domain/compararEquipo.ts` (`equipadosAComparar`: armas con la mano principal, escudo con la otra, anillos los dos;
del alijo o de una tienda, con el personaje del jugador que mira; de un compañero, con lo suyo) + 4 pruebas;
`ui/Tooltip.tsx` (las tarjetas juntas en `.tt-grupo`, a la derecha de la ranura o a la izquierda si no caben);
novedad 2026-12-14-1918. 1607 pruebas y build en verde; probado en local («Mulán», como jugadora) con capa, espada,
escudo, anillo, corona y el hacha de un compañero, sin errores. Parte 2, sin hacer: doble clic para equipar (sin
quitar el doble clic de pociones y consumibles). Hablado y aparcado (la dueña lo consulta con el grupo): poner una
antorcha a la ficha del tablero; hoy una antorcha no se puede equipar (sin `ranuraEquipo`) y el menú de la ficha no
tiene luz.

**2026-12-14 · Tiendas con escaparate, trastienda y trueque** (rama `cofre/tiendas-escaparate`, de main 1ba8c80;
**publicado en main el 2026-12-14 con el sí de la dueña**; **sin SQL**: lo que pide permisos lo resuelve la web del Máster, como los cofres). Encargo de la dueña
(p1) con hoja de diseño aprobada (`diseno/Tiendas.dc.html`, 3 diseños sin personas dibujadas). Por fases:
1. **Crear tienda** (`ui/tiendas/CrearTienda.tsx`, CSS `tn-`): ciudad, vendedor escrito (nombre, oficio, imagen),
   frase, diseño (taller de piedra, puesto de mercado, torre arcana), objetos de la Biblioteca primero y del compendio
   2014/2024 debajo (se guardan en la Biblioteca a la vista; `bib-crear` con `aLaVista`), crear objeto (secreto → solo
   trastienda), volcar carpeta/etiqueta, 14 plantillas (`domain/plantillasTienda.ts`), precio por rareza
   (`precioSugeridoPo`). Tienda + trastienda + reputación en una sola acción `guardar-tienda`. Las tiendas de antes →
   «Taller de piedra», ciudad en blanco.
2. **Reputación por ciudad** en `party.reglas.tiendas` (`reputacion-tiendas`; regla de mesa editable: +25/0/−10/−20 %).
   **Escaparate** (`Escaparate.tsx`, `Escena.tsx`, CSS `esc-`): zonas por categoría que se encienden solo con objetos,
   ficha flotante con precio final, «Comprar» con Ctrl+clic (= `responder-trato` respuesta `comprar`, al precio
   marcado, se cierra en el acto) y «Añadir a personajes conocidos» sin duplicar.
3. **Trastienda** en su propia fila (`${id}~trastienda`, `de`): no llega al jugador mientras está cerrada; marca
   pública `conTrastienda`. Llamar a la puerta (`pedir-trastienda`, un Trato con `puerta`), el Máster abre / niega /
   pide tirada (`PuertaTrastienda.tsx`; por defecto Persuasión CD 15) y la puede volver a cerrar.
4. **Trueque** de cuatro zonas (`Trueque.tsx`, CSS `tq-`): Trato con `trueque {pcDm, pcJug, aceptaDm, aceptaJug}`;
   `abrir-trueque`, `cambiar-trueque` (quita las aceptaciones), cierre al aceptar el último. Fuera la cesta y el
   regateo de antes (`VentanaTienda`); los tratos viejos se responden en la lista de Tiendas.
5. **Ayuda de compañeros**: fila propia del compañero (Trato con `ayuda`, id `${trueque}~${pj}`, `ayudar-trueque`)
   con «Para el trato» o «Véndelo por mí». `SincronizarTrueques` (montado en App en **las dos webs**; toca `App.tsx`)
   lanza `sincronizar-trueques`: apunta en la tienda quién trata (`truecan`, lo ven los compañeros), copia las ayudas
   al trueque (`trueque.ayudas`, con su dueño) y cierra los trueques con ayudas (el jugador no puede mover objetos de
   otro personaje en el servidor). Lo vendido por un compañero se le paga a él.
6. **Tablero de investigación**: datos en `domain/tiendasTablero.ts`, pedido a la Mesa arriba.
Pruebas: `tiendasEscaparate.test.ts` (19), 1603 unitarias, build, `probar:tablas --local` (con un 2.º jugador para la
ayuda); en el navegador, sin nube, con la copia local «Mulán» (Mulán, Ariel, Rapunzel, Bella) como Máster y jugadoras:
crear, comprar, trastienda, trueque (120 po 5 pp → 116 po 5 pp) y ayuda (Mulán pasa y vende, el Máster cierra).
Novedad 2026-12-14-1619. Sabido: lo vendido en un trueque se va de la party (no pasa a los estantes); la CD de la
trastienda la ve el jugador; con objetos de compañeros, el Máster tiene que tener la web abierta para que se cierre.

**2026-12-11 · Adiós a Tesoro: bolsa de monedas** (rama local `cofre/bolsa-monedas`, de main 06fb7ea + 680d0bc;
publicada después en main, 00bf4f4; **sin SQL** ni migración: el dinero sigue en `personaje.monedas` y `party.tesoro`, la bolsa es cómo se ve).
Encargo de la dueña con hoja de diseño aprobada (`diseno/Bolsa-monedas.html`). Fuera la pestaña Tesoro (`ui/Monedas.tsx`
borrado, `Pestana` sin 'monedas') y la herramienta 'tesoro' (`IdHerramienta`; plantilla «Solo inventario» sin nada).
Nuevo `ui/BolsaMonedas.tsx` (+ `styles/bolsaMonedas.css`): ventana flotante única (`abrirBolsaMonedas`) con monedas,
total en po, cambio de divisa (`cambioDivisa`: lo que no llega a una moneda se queda), «Juntar monedas»
(`juntarMonedas`, sin electro), pasar (también arrastrando una moneda a un `data-drop` «pj:…»/«alijo»), historial por
bolsa (`registroMonedas[].mov`, `historialDe`; lo de antes sale en la común como «Historial anterior»), reparto de la
común (`cambiosReparto`, solo el Máster) y «Resumen de la party» (lo ven todos). Se abre desde la ficha (pie), la
cabecera de cada columna de Grupo, el alijo y el contador de arriba (se queda, ahora «Bolsa común»). Permisos como
antes (`motivoAccion` 'monedas'): cada jugador la suya, el Máster todas, de la común saca cualquiera. Regla de mesa
nueva `monedasPesan` ('no' por defecto, también en las campañas que ya existen: decisión de la dueña) en
`domain/reglasMesa.ts` y su ejemplo en `ui/ReglasMesa.tsx`; `pesoPersonajeKg` solo cuenta las monedas con ella. Textos
«tesoro común» → «bolsa común» (tiendas, trato, cofres, baja de personaje). Ajustes › «Reglas de la partida» →
«Configuración de la partida» con apartados, y el fallo de que no se podía desplazar: alto máximo medido al hueco que
le queda (`BotonConfiguracion`, también en la Mesa, que se abre hacia arriba). **Toca zona de la Mesa** por encargo
directo: `App.tsx`, `ui/Configuracion.tsx`, `domain/reglasMesa.ts`, `ui/ReglasMesa.tsx`, `ui/CofresEnJuego.tsx`
(un texto). Pruebas: `bolsaMonedas.test.ts` (19, incluida la migración: cada bolsa = lo que había y el viaje por las
tablas no cambia ni una moneda ni el historial), 1567 unitarias, build, `probar:tablas --local`; a mano en la campaña
local «Prueba Rapunzel» como DM y como jugadora (Mulán): pasar arrastrando, cambio 135 pc → 13 pp + 5 pc, juntar,
reparto, peso, permisos; el total de la party (97 385 pc) no cambia. Novedad 2026-12-11-1902. Aviso: en main falla
`sqlCadena.test.ts` (dos SQL con el número 26: `26-iniciativa` y `26-cofres-llaves`), no es de esta rama.

**2026-12-11 · Iniciativa completa en el tablero** (rama local `cofre/iniciativa`, de main d1925ec; publicada después en main, e73c112).
**SQL nuevo `26-iniciativa.sql` (renumerado a `27-iniciativa.sql` el 2026-12-13: chocaba con `26-cofres-llaves`); aplicado el 2026-12-21 con el sí de la dueña** (redefine `turnos_permitidos`).
Toca zona de la Mesa (`ui/mesa/CombateMesa.tsx`, `TokenAmpliado.tsx`) por encargo directo de la dueña: cierra INC-12
n.º 2 (jugador cambia su iniciativa en combate: ahora regla de mesa + servidor), n.º 3 (Mayús + Z en retrato oculto) y
la parte a) del n.º 1 (el navegador del Máster pasa solo el turno que cae en quien no puede actuar). Hecho: desglose de
cada iniciativa (`domain/iniciativaDetalle.ts`, `PuestoIniciativa.detalle`, el reductor comprueba que cuadra), rasgos por
edición (`domain/iniciativaRasgos.ts`, en `hoja.iniciativaRasgos`), opciones al tirar (ventaja/desventaja/normal,
opcionales, elecciones, circunstancial), a mano con d20 o total, repetir, ajustes del Máster, intercambio (Alerta 2024),
`rondaFija` (cambiar a mitad de ronda cuenta desde la siguiente), reglas de mesa `empateIniciativa` e
`iniciativaJugadores` (copiada en `encuentro.permisoJugadores` para el servidor), `siFalta` y bloqueo de doble tirada,
ventana `ui/mesa/VentanaIniciativa.tsx` y confirmación propia `ui/Confirmar.tsx` para terminar el combate. Pruebas:
1530 vitest (23 nuevas en `iniciativaCompleta.test.ts`), build, `probar:tablas --local` (4 nuevas) y 17 e2e en verde;
probado a mano en la campaña local «Prueba Mérida». Pendiente: el sí de la dueña para subir/publicar; INC al PC 1 para
el SQL 26 (sin él, el servidor deja corregir en combate a quien se salte la pantalla, como antes).

**2026-12-07 · Fase 0 del análisis de campaña completa** (rama `claude/fervent-ptolemy-ub0kh5`, sesión en la nube, sin
publicar; sin SQL). Plan en `docs/hoja-de-ruta/ANALISIS-CAMPANA-COMPLETA.md` (§5 bis). La dueña aprueba el **SRD 5.2**
(monstruos como fichas de criatura y objetos mágicos como plantillas de la Biblioteca): apuntado en `DECISIONES.md`,
README, `PC2-COFRE.md` y `TRASPASO.md`. Hecho: (1) **C-1, cuota con bloqueo**: `motivoCuota` y `CuotaLlena`
(`domain/imagenes.ts`), frenada en `prepararImagen`/`prepararRecurso`/`publicarImagen` (`store/areas/ficha.ts`) antes de
subir y sin el respaldo de meterla en la campaña como texto; `usoImagenes` (sincro.ts) pagina de 1000 en 1000; el
rechazo silenciado en `main.tsx` (ya avisa en el pie). (2) `atlas.css` e `investigacion.css` se importan desde su
pantalla (CSS principal 595 → 557 kB); el diálogo del Atlas pasa de `.at-dialogo` a `.at-ventana`, que ensanchaba la
ventana de atajos. (3) Ramas revisadas: 5 ya están en `main` (borrarlas pide permiso). C-4 ya estaba hecho. Pruebas:
1372 unitarias, build y comprobación en local (Atlas, investigación y atajos, sin errores). Novedad 2026-12-07-1100.
Falta: pasar <campaña-C> y <campaña-D> a tablas y cerrar `leer_party` (🔒, PC 1 según INC-4); C-9 (JS principal 1074 kB),
confirmando antes que el PC 1 no tiene trabajo sin subir.

**2026-12-06 · Fallos visuales del tablero, segunda vuelta** (rama `cofre/tablero-visual-2`, sale de `main` 28c4c7d,
sin publicar; sin SQL). Pedido de la dueña: Telaraña y Esc, y buscar más. Telaraña blanca (`colorPropioConjuro` en
glifos.tsx, usado en LanzarConjuro y en el haz). Esc/clic derecho al colocar el área de nada más elegir el conjuro cierra
el diálogo (`ponerArea(alAbrir)`); desde «Colocar el área en el mapa», vuelve al diálogo. Encontrado y arreglado: iniciales
del token por encima del velo de vida (token.css); el «+N» de insignias bajaba sobre el token (`.mf-ins` max-content con
sitio para 4); nombres de fichas montados al alejar (`.mf-placa` máx. 1,5 × la ficha, con «…»); iconos de la barra
encendidos tras un clic (`:focus-within` → `:has(:focus-visible)`). Pruebas: 1368, build, 13 e2e. Novedad 2026-12-06-1240.

**2026-12-06 · Fallos visuales del tablero: áreas, salvaciones y capas** (rama `cofre/tablero-visual`, sale de `main`
2fe7019, sin publicar; sin SQL). Encargo de la dueña («encuentra bugs visuales en el tablero, habilidades y
automatización y soluciónalos»). Buscados con fotos en local «Prueba Moana» (semilla + 3 lobos, ogro y 14 conjuros de
área en Tiana). Arreglado: (1) Guardianes espirituales y los que «designate creatures to be unaffected»: al ponerlos, la
plantilla iluminaba y contaba a los suyos y el diálogo los marcaba (tiraban y recibían daño al lanzarlo): `sinLosSuyos` y
`designaInafectados` (areasMesa.ts) en `ponerArea` (LanzarConjuro.tsx) y `PedidoArea.soloContrarios` (AreaMesa.tsx).
(2) Salvación de criatura con el nombre dos veces («Ogro 1 · Salvación… · Ogro 1»): fuera del motivo (salvaciones.ts).
(3) La tira de Movimiento tapaba la primera fila de la barra de una criatura: `.bm-izq` estirada (barraMano.css).
(4) Criatura metida «escondida»: su menú decía «Esconder» y «Enseñar» no la enseñaba (solo miraba la ficha):
`alternarEscondidas` (CapaFichas.tsx) cuenta la instancia y la enseña también. (5) Con el menú de un área abierto, su
ayuda y su rótulo lo tapaban: InfoHud no abre la ayuda de un control con `aria-expanded`, rótulo escondido y menú más
ancho (mesa.css). (6) Cabecera del diálogo de lanzar con el coste descolocado (chat.css) y «Colocar el área en el mapa»
en dos líneas (hudInfo.css). Pruebas: 1368 unitarias, build y 13 e2e. Novedad 2026-12-06-1218. Nota: las rondas 1–13
del tablero ya están publicadas (main 35bfc8c, PR #55) y las reglas de mesa también (main 2fe7019): donde abajo dice
«sin publicar», ya lo están.

**2026-12-06 · Reglas de mesa «critico» y «descansos» aplicadas, y rango de crítico del 20 al 1** (rama
`cofre/reglas-mesa`, sale de `main` 35bfc8c, sin publicar; sin SQL). Con el sí de la dueña. `dadosCriticos` y
`formulaCritica` aceptan la regla de la mesa (`mesa`), que solo manda si el ataque no tiene crítico propio; la usan
`tiradaDano`, `tiradaDeEfecto`, `prepararTiradaHab` (con `opciones.mesa`), el registro (Chat.tsx), TirarArma, los rasgos
(rasgosAuto, UsarRasgo) y las criaturas (`formulaCritica` de ataqueCriatura.ts). Textos «dados dobles» → `textoCritico`.
Descansos: `segundosDescanso` en `descansarEfectos` (uso.ts) y en el reloj de `descansar` (acciones.ts); la ventana dice
la duración (`textoDescanso`). El hambre sigue yendo por descanso, no por tiempo. Rango de crítico: `RANGOS_CRITICO`
del 20 al 1 en un desplegable (`SelectorRango`), `CRITICO_MIN = 1` en hoja.ts (antes tope 15) y validaciones a 1–20; un
1 natural es crítico si el rango llega al 1. Pruebas: `reglasMesaCofre.test.ts` (13), 1367 unitarias, build; a mano en
local «Prueba Ariel» (copia de la semilla): crítico 1d8+13, descanso corto heroico 08:00 → 08:05, arma con crítico 12–20
(un 17 natural sale «¡Crítico!»). Novedad 2026-12-06-1114.

**2026-12-06 · Tablero, ronda 13: Ctrl+Z con la navegación plegada** (rama `cofre/tablero-ronda-13`, sobre la 12, sin
publicar). `useAtajosDeshacer` (Deshacer.tsx) aparte de los botones; la Mesa lo pone siempre y sus `BotonesDeshacer`
van con `atajos={false}` (sin doble deshacer). En el cofre, como antes. `captura-barra.ts --deshacer` (37 → 44 PV).

**2026-12-06 · Tablero, ronda 12: Evasión contra acciones de criatura** (rama `cofre/tablero-ronda-12`, sobre la 11,
sin publicar). `prepararAtaqueCriatura`: con salvación de DES a mitad y `evasionDe`, nada al superar y mitad al fallar;
«Evasión» en la fila del objetivo.

**2026-12-06 · Tablero, ronda 11: Evasión** (rama `cofre/tablero-ronda-11`, sobre la 10, sin publicar). Texto del
compendio (clases.json, Evasion 2014/2024 de pícaro y monje). `DanoPendiente.car` (al lanzar y al repetir un área);
`evasionDe` (rasgo «Evasion»/«Evasión» del personaje, no en 2024 si incapacitado; habilidad en la ficha de la criatura)
y `factorDano` en `prepararDanoConjuro`; la nota dice «(Evasión)». No toca el daño de los ataques de criatura con
salvación (ataqueCriatura.ts, alientos): hecho en la ronda 12.

**2026-12-06 · Tablero, ronda 10: Guardianes espirituales sin herir a los suyos** (rama `cofre/tablero-ronda-10`, sobre
la 9, sin publicar). Regla del texto oficial (2014: «designate any number of creatures you can see to be unaffected»;
2024: «designate creatures to be unaffected»). `AreaEnMapa.excluyeAliados` (al lanzar, si la descripción lo dice) y
`dentroDeArea` quita a los del bando de quien lo lanza (`afiliacionDe`: party y aliados juntos; neutral, solo él).

**2026-12-06 · Tablero, ronda 9: rondas y tiradas pedidas** (rama `cofre/tablero-ronda-9`, sobre la 8, sin publicar).
`AvisoTuTurno` (CombateMesa.tsx) también saca «Ronda N» al subir la ronda (a todos) y «Ronda N · Tu turno».
`RotulosSalvacion`: la respuesta a una `pedida` con CD (no oculta) saca «Salva»/«Supera»/«Falla» sobre quien tira. Visto:
entrar en un área en tu propio turno ya sale en pendientes (se calculan en directo); falta solo si te empujan dentro.

**2026-12-06 · Tablero, ronda 8: ataques de criatura a la vista** (rama `cofre/tablero-ronda-8`, sobre la 7, sin
publicar). `RotulosSalvacion` lee la primera línea de `cambios` de cada objetivo (ataqueCriatura.ts la escribe:
«¡Crítico!», «Impacta», «Falla», «Pifia») y saca su rótulo. Pendiente: los ataques con arma de los personajes no dicen
a quién atacan (el impacto se confirma a mano), así que no tienen rótulo. `captura-barra.ts --critico`.

**2026-12-06 · Tablero, ronda 7: haces de conjuro** (rama `cofre/tablero-ronda-7`, sobre la 6, sin publicar).
`HacesConjuro` (AreaMesa.tsx): por cada tarjeta de lanzamiento nueva (no repeticiones), un haz SVG de la ficha de quien
lanza (`criatura` o `quien`) a cada objetivo visible de la escena, o al centro del `estallido`; color con
`colorDeTarjeta` (estallido, tipo de daño, curación, dorado). `captura-barra.ts --haz` (lobo lejos, Rayo de fuego).

**2026-12-06 · Tablero, ronda 6: la party en las áreas de control** (rama `cofre/tablero-ronda-6`, sobre la 5, sin
publicar). `LanzarConjuro.elegibles`: en una zona entra la party si hay daño o salvación. `prepararLanzamiento`: el bloque
de «aliados atrapados» va antes de los efectos; `partyFalla` (los de la party que fallan en una zona) recibe la marca y
las condiciones de `condicionesConjuro.ts` como las criaturas.

**2026-12-06 · Tablero, ronda 5: caer, concentración y altura** (rama `cofre/tablero-ronda-5`, sobre la 4, sin
publicar). `GolpesPv`: «¡Cae!» al pasar a 0 PV y «Pierde X» / «Ahora: Y» cuando cambia `FichaVista.concentra`. Áreas en
3D: `dentro(p, x, y, z)` con `z` = altura de la ficha en casillas (esfera: radio contando la altura; cilindro: hasta
`alto`, que ahora guarda la plantilla circular; cubo: hasta su lado; línea: media anchura; cono: según se abre).
`pillaFicha` usa `Huella.altura`; `dentroDeArea` añade el alto a los cilindros puestos antes.

**2026-12-06 · Tablero, ronda 4: condiciones de los conjuros de control** (rama `cofre/tablero-ronda-4`, sobre la 3,
sin publicar). `condicionesConjuro.ts`: lista cerrada comprobada en el compendio (Hold Person/Monster, Cause Fear, Crown
of Madness, Tasha's Hideous Laughter con repetición al final del turno; Hypnotic Pattern, Fear, Dominate ×3, Entangle
sin ella). `PlanLanzamiento.condiciones` → `aplicarLanzamiento` las pone con `DetalleCondicion.lanzamientoId`.
`quitarEfectosSi` y `pasarTiempo` quitan las condiciones de los lanzamientos cuyos efectos se van (`sinCondicionesDe`);
`aplicarSalvacionCondicion` al superar quita la marca del lanzamiento en ese actor (y con ella el resto de sus
condiciones). Fuera a propósito: Ceguera/Sordera, castigos, Destierro, Dormir 2024, Asesino fantasmal, Encantar.

**2026-12-06 · Tablero, ronda 3: salvaciones a la vista y áreas bajo el ratón** (rama `cofre/tablero-ronda-3`, sobre
la 2, sin publicar). `RotulosSalvacion` (GolpesPv.tsx) escucha el registro y, por cada objetivo con salvación de una
tarjeta de lanzamiento nueva, `emitirRotulo` → el `GolpesPv` de esa ficha saca «Salva»/«Falla». `AreaMesa`: el contexto
gana `resaltar`; el asa de `AreaFija` al pasar el ratón ilumina a los de `dentroDeArea` (reusa `vivo` con `resalte`, sin
redibujar) y su nombre dice cuántos. `captura-barra.ts --area`.

**2026-12-06 · Tablero, ronda 2: caídos, efectos nuevos y curación en área** (rama `cofre/tablero-ronda-2`, sobre la
ronda 1, sin publicar). `Token.muerte` (cayendo: corazón que late; estable: azul; muerto: calavera), calculado con
`muerteDeActor` (fichasVista.ts, de `estadoMuerte`; criatura a 0 PV = muerta) en el mapa, la iniciativa, el grupo y la
barra. `useNuevas` en `FilaInsignias`: la insignia nueva destella (`.ins.nueva`). `LanzarConjuro`: plantilla para aliados
con esfera o cilindro a distancia (Curar heridas en masa), marca hasta `vista.maximo` con la party primero; color verde
para curaciones (y su estallido).

**2026-12-06 · Tablero, ronda 1: áreas y efectos visuales** (rama `cofre/tablero-ronda-1`, subida, sin publicar). Bucle de
mejoras pedido por la dueña. `motivoNoLanzar` ya no limita a N los conjuros `enemigo` cuyo área apunta (`areaApunta`: no
«radio»/«emanación», que suelen ser la luz o el estallido de un conjuro de un objetivo); `LanzarConjuro` solo abre la
plantilla contra enemigos con esas áreas. `AreaEnMapa.alcancePies` para recolocar con alcance. Visual: `GolpesPv.tsx`
(cifra flotante y destello en `FichaMapa` al cambiar pv/temp, según `modoVida`) y `EstallidosArea` (AreaMesa.tsx) con
`TarjetaLanzamiento.estallido` para áreas sin duración. Ambos con `useAnimaciones` (Ajustes) y reduce-motion.
`captura-barra.ts`: `--tablero`, `--golpe N`, `--estallido`. Propuestas que cambian reglas, sin hacer: salvación de la
party en áreas de control sin daño, «excluir aliados» en Guardianes, Evasión, entrar/acabar turno en un área.

**2026-12-06 · Barra de mano con iconos de BG3** (rama `cofre/barra-iconos-bg3`, PUBLICADO en main 5171a6e). Revisión visual pedida
por la dueña tras el paso 5. Las acciones comunes salen de `MovimientoBarra` (ya solo pies y velocidades, flotando encima
de las armas como la cresta) y van como iconos en la rejilla (`useAccionesComunes`, ids `comun:<id>`, grupo acciones);
las de ataque (Empujar, Agarrar) rellenan los huecos de `Armas` (`repartoComunes`). Criaturas: sección «Comunes» en
`BarraCriatura`. `CostesIcono` usa los iconos de acción de BG3 (`IconoAccion.tsx`); `MedallonClase` el emblema de la
ficha (`emblemaDe` en `clases.tsx`, imagen del bucket público). Fijos nuevos en `iconosBg3.json`: esquivar →
patient-defence, agarrar → grappled-condition (BG3 no tiene esas acciones). `scripts/captura-barra.ts`: fotos de la
barra con la party de princesas (necesita `cofre-local`).

**2026-12-06 · Barra de acciones, paso 5: concentración automática** (rama `cofre/concentracion-auto`, PUBLICADO en main 4dbc9ae).
`automatizacion.ts`: `danosConcentracion(antes, después)` (quien se concentra, recibe daño, PV temporales incluidos, y
sigue en pie) y `reaccionarPv` también para criaturas (a 0 PV o incapacitada pierde la concentración). En el almacén,
`combate.trasAccion` (enganchado en `alHacer` de `cofre.tsx`, solo en el navegador que hizo la acción): tras
`dano-conjuro`, `ataque-criatura`, `conjuro-criatura`, `area-en-turno` y `resolver-turno`, la salvación de todos; tras
`cambiar-pv` y `aplicar-dano`, solo la de las criaturas (los personajes ya la tenían). Respeta el automatismo
`concentracion` (apagado / confirmar). La CD usa la edición de la campaña (es de la mesa, según la regla de la casa).
Texto oficial en `condiciones.json` (Concentración 2014 y 2024). Pruebas `concentracionAuto.test.ts`; a mano en
«Prueba Cenicienta» (Garra de una criatura → salvación sola, CD 10). Pendiente: Rayo abrasador y parecidos (varias
fuentes) hacen una sola salvación con el daño sumado.

**2026-12-05 · Barra de acciones, paso 4: medallón de clase** (rama `cofre/conteo-recursos`, publicada en `main` 175ae8f el 2026-12-06; zona del PC 1
con el sí de la dueña). `ui/mesa/MedallonClase.tsx`: escudo con el dibujo de la clase de más nivel (`ICONO_CLASE`,
game-icons.net CC BY, no BG3) abajo a la derecha del token de la barra (a la izquierda está el botón de viaje y arriba,
las insignias del token); ficha informativa con todas las clases. `claseDe` exportado de `ui/clases.tsx`. Solo en la
barra de mano: los tokens del mapa no llevan medallón (proponer si se quiere).

**2026-12-05 · Barra de acciones, paso 3: Ataque extra y acciones por edición** (rama `cofre/conteo-recursos`, publicada en `main` 175ae8f el 2026-12-06; zona del PC 1 con el sí de la dueña). `economia.ts`: `ataquesPorAccion` (Extra Attack/Ataque extra o
adicional = 2, «(2)»/Two Extra Attacks = 3, «(3)»/Three = 4, Thirsting Blade = 2), `atacando`, `gastarAtaque` (otra
acción al pasarse). `accionesComunes.ts`: Empujar/Agarrar `ataque: true` (un ataque de Atacar; 2024 sin tirada, CD 8 +
FUE + competencia en el registro), `adicionalDe` (solo con Acción astuta / Nimble Escape), `comunesDe` por edición del
actor: Buscar, Preparar, Usar un objeto (2014), Utilizar, Estudiar, Influir (2024). Texto de reglas: Ataque extra y
Acción astuta en `clases.json`; Empujar/Agarrar 2024 como opción del Golpe desarmado en `clases.json` (Monk) y
`dotes.json` (Grappler); el texto básico de 2014 (Shoving/Grappling) no está en el compendio local. Pendiente: Paso del
viento (gasta ki) y el monje 2024 con DES para la CD. Pruebas en `costesBarra.test.ts`; a mano en «Prueba Cenicienta».

**2026-12-05 · Barra de acciones, paso 2: costes y oscurecido** (rama `cofre/conteo-recursos`, publicada en `main` 175ae8f el 2026-12-06; zona del
PC 1 con el sí de la dueña). `domain/costesBarra.ts` (qué cuesta cada icono y si falta: solo en combate, cuenta varias
del mismo) y `ui/mesa/CostesIcono.tsx` (marcas: acción círculo verde, adicional triángulo naranja, reacción rombo
violeta; formas propias, no de BG3). Puesto en `BarraMano.tsx` (rasgos, conjuros, objetos, armas: no se oscurecen
mientras dura la acción de Atacar), `MovimientoBarra.tsx` (acciones comunes) y `BarraCriatura.tsx`. Pruebas
`costesBarra.test.ts`; visto en local «Prueba Cenicienta».

**2026-12-05 · Barra de acciones, paso 1: conteo de recursos** (rama `cofre/conteo-recursos`, publicada en `main` 175ae8f el 2026-12-06). La dueña
pidió (2026-12-05) revisar la barra y pasarla a «a lo BG3» en 5 pasos; **toca zona del PC 1 con su sí**
(`tiposMesa.ts` `DESHACIBLES_MESA` += `accion-comun`). Hecho: acción `atacar-arma` (`gastarPorAtaque`, contador
`economia.ataques`: el primer ataque del turno gasta la acción y los demás van dentro); `gastar-conjuro` (no ritual),
`usar-habilidad` (delta < 0) y `usar-objeto` (`costeObjeto`: «As a Bonus Action» → adicional, si no, acción) gastan
en combate; `costeHabilidad` usa `rasgoDe` (conjuros de objetos); la Oleada (efectos que dan acciones «hasta el inicio de
su turno») acaba aunque `turnos` esté apagado; `Encuentro.cumbre`: rehacer turnos ya jugados tras volver atrás no
recupera nada. Pruebas en `conteoRecursos.test.ts`; a mano en local «Prueba Cenicienta». Siguen: paso 2 (oscurecer
iconos por coste), 3 (acciones comunes por edición + Ataque extra), 4 (icono de clase en el token), 5 (concentración
automática con conjuros y criaturas). Visto: Ctrl+Z en la Mesa solo va con el panel de navegación abierto.

**2026-12-05 · Búsqueda de fallos, quinta y sexta ronda** (rama `cofre/arreglos-fallos-5`, publicada en `main` con el sí
de la dueña). Pantallas: atajo +/− solo con la casilla en pantalla y sin diálogo; borrador del creador por campaña;
`blur` en el arrastre de bolsas; cajón sin atajos 10-12; reparto marca personajes nuevos; color de Estadísticas al
cerrar. Lógica: `aplicarCura` rechaza dados de golpe ya gastados; la promesa `tras` falla (`AccionNoHecha`) si la acción
no se hace al parar los dados; `dados/mesa.ts` suelta caras (>150). Propuesto: `esperarTirada` se rinde a los 15 s con
colas largas; `anotarTirada` no avisa si se rechaza. Revisión de permisos del servidor hecha: hallazgos dichos a la
dueña en el chat (no se escriben aquí). Sin SQL.

**2026-12-05 · Búsqueda de fallos, cuarta ronda** (rama `cofre/arreglos-fallos-4`, publicada en `main` con el sí de la
dueña). `nombreDeActor` (`reglas.ts`): firma con el nombre entero si otro personaje empieza igual (`personajeDelJugador`
y `actorDe` lo usan); espectador con nombre de personaje pasa a «X (espectador)»; `setRol` vacía tiradas y mensajes
locales; el reloj conserva el mes por su nombre al cambiar de año. Fallos de la Mesa encontrados: en
`cofre/incidencias` (INC nueva). Propuesto: crítico con más de 20 dados no se comparte (`MAX_DADOS`). Sin SQL.

**2026-12-05 · Búsqueda de fallos, tercera ronda** (rama `cofre/arreglos-fallos-3`, publicada en `main` con el sí de la
dueña). Inventario: bolsa llena al soltar en casilla, sintonía al dividir, `privadaPara` en `editarObjeto`, `leerCopia`
valida y `importarCampana` no se queda colgada. Combate: `tirarSalvacion` falla sola FUE/DES con las condiciones que lo
dicen; agotamiento 2024 en criaturas (salvación y ataque); avisos de caducidad con dueño (`avisosVisibles` esconde los
de criaturas ocultas); deshacer curación a 0 PV devuelve las salvaciones de muerte. **Para el PC 1 si la dueña lo
pide:** la tarjeta de ataque de una criatura oculta sale en el chat de todos (`ui/mesa/accionesCriatura.ts`).
Pendiente de decidir: crítico a 0 PV = 2 fallos; deshacer daño no devuelve la concentración. Sin SQL.

**2026-12-05 · Búsqueda de fallos, segunda ronda** (rama `cofre/arreglos-fallos-2`, publicada en `main` con el sí de
la dueña). Petición de objeto sin identificar con su aspecto; «Traer» del tablero de investigación respeta
`ocultaPara`/`soloPara`; `eliminar-criatura` y `encuentro` protegidos como `editar-criatura`; `tocaVisibilidad` con
`igualDatos`; Caballero sobrenatural y Embaucador arcano lanzan con INT (`hoja.ts`); subir de nivel con la edición del
personaje (`useCatalogo(p)`). Pendiente de decidir: característica por clase en multiclase (los conjuros no guardan su
clase) y preparados 2014 por clase; **para el PC 1 si la dueña lo pide:** lo secreto del tablero de investigación
viaja entero en las filas (`nivelFila` sin caso `investigacion`, SQL 22). Sin SQL.

**2026-12-05 · Tiendas: la vuelta en las monedas de la campaña** (rama `cofre/tiendas-vuelta`, publicada en `main` con
el sí de la dueña). `cobroEn`/`deltaPago` (`domain/tiendas.ts`) reciben `monedasActivas`: la vuelta y lo que paga la
tienda van en oro, plata y cobre si la campaña los usa; lo que no llega a la más pequeña se lo queda la tienda. Sin SQL.

**2026-12-05 · Búsqueda de fallos** (rama `cofre/arreglos-fallos`, publicada en `main` con el sí de la dueña). Comparar
datos sin orden de claves (`domain/igual.ts`, `igualDatos`; el jsonb del servidor reordena), reparto convirtiendo sin
perder monedas, no vender malditos equipados, líneas repetidas de trato sumadas, «NaN %» en Monedas. Sincronización:
**aviso al PC 1**: `abrirCanalMesa` (`store/mesa.ts`) espera a que se cierre el canal `mesa:<código>` anterior antes de
abrir otro (se quedaba muerto al entrar); en tablas, `leerTodo` ignora lotes con versión vieja y `recargar` sigue
enviando lo pendiente si falla; `turnoRol` en `sesion.ts`. Pendiente de decidir: vuelta de tiendas en monedas que la
campaña no usa; orden de listas en tablas (`diferencias` no compara `o`: ordenar/duplicar escenas, quizá SQL); dos
pestañas comparten la cola de pendientes; salir mientras se comparte una campaña local. Sin SQL.

**2026-12-05 · La web abre más deprisa** (rama `cofre/latencia`, publicada en `main` con el sí de la dueña). Iconos de
BG3 fuera del archivo principal (`assetsInlineLimit` en `vite.config.ts`; 636 → 354 kB gzip), `monedasDe` pasa a
`domain/monedas.ts`, monedas en WebP sin pérdida y `vercel.json` con caché de un año para `/assets` (antes Vercel lo
servía todo con `max-age=0`). Medido en local, móvil con 4G lento: primer pintado ~4,9 s → ~3,4 s. **Aviso al PC 1:**
no volváis a meter imágenes en el código principal; las de `src/assets/bg3` ya no se incrustan. Propuesto, sin hacer:
partir el CSS, compendio por categorías, consultas en paralelo al abrir campaña. Sin SQL.

**2026-12-05 · Tablero de investigación, fase 3** (misma rama, subida, sin PR, **sin publicar: INC-9**). Retratos vivos;
traer páginas del Diario y lugares del Atlas; día de la campaña en cada pista y línea del tiempo; zonas de tinta.
Detalle en `TABLERO-INVESTIGACION.md` §5. Con esto el plan del tablero está completo.
- **SQL esperando permiso:** el mismo `22`, ahora también deja a un jugador mover y agrandar una zona de otro. Sin aplicar.
- Pruebas: 25 en `investigacion.test.ts`; 1 comprobación más en `probar-tablas` (todo bien); 1291 unitarias y build en
  verde. e2e: 11 bien y 2 mal en `mesa-fichas.e2e.ts` (bestiario del Máster en la Mesa), que **también fallan en `main`
  limpio**: son del PC 1, no del tablero. A mano en «Prueba Mérida».

**2026-12-05 · Tablero de investigación, fase 2** (rama `cofre/tablero-investigacion`, subida, sin PR, **sin publicar:
INC-9**). Estados Teoría / Confirmado / Descartado; modo secreto del Máster; pistas a medias y para quién; revelación con
el lacre estampándose y apunte en el registro; aviso de quién mueve un pergamino. Detalle en
`TABLERO-INVESTIGACION.md` §5.
- **SQL esperando permiso:** el mismo `22-investigacion.sql`, ahora también con `revelada` entre lo que solo cambia el
  Máster. Sigue sin aplicar.
- Pruebas: 22 en `investigacion.test.ts`; 2 comprobaciones más en `probar-tablas` (todo bien); 1288 unitarias y build en
  verde. A mano en la campaña local «Prueba Mérida» como Máster y como Mérida. El aviso de quién mueve solo se ve con
  servidor: no probado a mano.

**2026-12-03 · Tablero de investigación, fase 1** (rama `cofre/tablero-investigacion`, subida, sin PR). Estilo «mesa de
pergamino» elegido por la dueña (fantasía de rol, nunca detective moderno) y ocho añadidos para las fases 2 y 3 (ver
`TABLERO-INVESTIGACION.md`). Hecho: varios tableros con cinta de color; imágenes (también con Ctrl+V), notas, pistas,
sellos sueltos y fichas de la campaña; sello de lacre con color y dibujo; cordel de sello a sello con color, a trazos y
etiqueta; atar y crear de un gesto; clic derecho; bloquear; doble clic para verlo en grande; «Abrir su ficha».
- **SQL esperando permiso:** `supabase/22-investigacion.sql` (tabla `e_investigacion`; redefine `tablas_nombres`,
  `estado_de_tablas`, `aplicar_accion` y `pasar_a_tablas` desde el 21). Lo aplica el PC 1 con el sí de la dueña cuando
  esté en `main`. Sin él, en las campañas en tablas no se guarda nada del tablero; en las locales y en las de una fila, sí.
- Pruebas: 15 en `investigacion.test.ts`; 9 comprobaciones nuevas en `probar-tablas` (en verde contra el servidor
  local); 1251 unitarias, build y 13 e2e en verde. A mano en la campaña local «Prueba Mérida» como Máster y como Aldric.
- Falta: fases 2 (estados, ocultos del Máster, revelar por partes y a quién, revelación con animación, aviso de quién
  mueve) y 3 (retratos vivos, zonas de tinta, fecha de la campaña, arrastrar desde Diario y Atlas).

**2026-12-02 · Tablero de investigación: plan** (rama `cofre/tablero-investigacion`, solo documentos). Encargo de la
dueña con cuatro partes (elementos y varios tableros, chinchetas con color e icono, hilos, colaboración y control del
DM). Decidido: va en el Cofre y lo hace el PC 2 (era C2 del PC 1). Plan por fases en `TABLERO-INVESTIGACION.md`.
Antes de programar, enseñar a la dueña cómo se verá. SQL nuevo cuando toque (el siguiente libre tras el 21).

**2026-12-02 · C-7, segunda vuelta: regateo en directo** (rama `cofre/tiendas-trato`, sale de main, sin publicar).
Pedido por la dueña: (1) al vender, el jugador puede no poner precio (`Trato.sinPrecio`) y el Máster dice cuánto da;
(2) ventanita flotante `ui/TratoEnDirecto.tsx` en todo el cofre que se abre sola a quien le toca responder, con aviso;
botones «De acuerdo» / «No hay trato»; (3) toda tienda con vendedor (`limpiarTienda` lo exige) y su retrato en la
cabecera. Además el trato cerrado guarda los nombres de lo vendido (`Trato.vendido`). Sin SQL nuevo (sigue haciendo
falta el 21, INC-8). Novedad `2026-12-02-2130`. Probado en la campaña local «Prueba Jasmín». **Falta:** la ventanita
no sale en la Mesa (zona del PC 1): proponer.

**2026-12-02 · C-7: tiendas y trueque** (rama `cofre/tiendas`, sale de `cofre/pnj-registro`). Diseño enseñado y
decidido por la dueña: la tienda vende una lista de objetos (de la biblioteca o del compendio) con precio y existencias;
se paga con las monedas del personaje o con el tesoro común, a elegir; las ofertas se guardan y esperan al Máster; lo
que vende un jugador se paga a la mitad de su valor por defecto (editable por tienda).
- `domain/tiendas.ts` (tiendas, tratos, precio justo en pc, `deltaPago` con cambio) y `accionesTiendas.ts`
  (`guardar-tienda`, `borrar-tienda`, `proponer-trato`, `responder-trato`, `borrar-trato`): al aceptar el último, las
  monedas, los objetos (los comprados se crean; los vendidos se quitan), las existencias y el trato cambian en la misma
  acción, y con tablas en la misma transacción de `aplicar_accion`. Los tratos no se deshacen. Tablas nuevas `tiendas`
  (la cerrada, solo para el DM) y `tratos` (para el DM y quien trata).
- `ui/Tiendas.tsx`: pestaña «Tiendas» (herramienta `tiendas`, grupo Mundo), editor del Máster con buscador de la
  biblioteca y el compendio, cesta con venta, «Tirar Persuasión» (va al registro), oferta y tarjetas de trato con
  aceptar, rechazar, contraofertar u ofrecer otro precio.
- **SQL esperando permiso:** `supabase/21-tiendas.sql` (necesita el 20). Lo aplica el PC 1. Sin él, en las campañas
  en tablas no se guardan tiendas ni tratos.
- Pruebas: 5 en `tiendas.test.ts`; 6 comprobaciones nuevas en probar-tablas (en verde contra el servidor local);
  1185 pruebas y build en verde. A mano en «Aurora»: tienda con una poción del compendio, Ariel tira Persuasión y
  ofrece 40 po, el Máster contraoferta 45, Ariel acepta: paga 45 po, recibe la poción, quedan 2 y sale en el registro.
- Falta (para proponer): avisar al Máster con un punto en la pestaña cuando llega una oferta; el clic en el PNJ
  vendedor del mapa (lo pone el PC 1, B8); paquetes del compendio (se venden como un objeto, sin su contenido).

**2026-12-02 · C-5: registro de PNJ** (rama `cofre/pnj-registro`, sin subir). Diseño enseñado y aprobado por la dueña
(la party apunta personas ella misma, como en su bestiario; las relaciones con alguien que la party no conoce se
esconden; región y facción en texto libre con sugerencias; pestaña «Personajes conocidos»).
- **Del Máster** (Mesa › PNJ, `ui/Pnj.tsx`): cada PNJ guarda `datos` (cargo, región, facción, estado, actitud, relaciones,
  notas) y `notasDm` (lo secreto). Un PNJ puede no tener ficha de juego (`via: 'simple'`) y recibirla después con el
  asistente o a mano sin perder lo apuntado (`conRegistro`). Filtros por región y facción. Sigue en la tabla `pnj`.
- **De la party** (cofre › «Personajes conocidos», `ui/Conocidos.tsx`): `domain/conocidos.ts` y `accionesConocidos.ts`,
  tabla nueva `conocidos`. Un jugador apunta personas firmadas con su personaje, cambia lo que se sabe y escribe notas;
  borra solo lo suyo. «Pasar a la party» (`conocidoDesdePnj`, como `datosParaParty`) con partes a elegir y para toda la
  party o solo algunos personajes (`loVen`, como el diario). Las relaciones apuntan al id del PNJ del Máster, así que
  aparecen solas cuando la party conoce a los dos (`relacionesVisibles`). Formulario común en `ui/registroPnj.tsx`.
- Pruebas: 18 en `conocidos.test.ts`; 11 comprobaciones nuevas en `probar-tablas` (en verde contra el servidor local);
  1180 unitarias, build y los 12 e2e en verde. A mano en la campaña local «Blancanieves» como Máster y como las
  jugadoras Blancanieves y Rapunzel (lo que el Máster enseña solo a una no le llega a la otra).
- **SQL esperando permiso:** `supabase/20-pnj-registro.sql` (tabla `e_conocidos`; redefine `tablas_nombres`,
  `nivel_fila`, `estado_de_tablas`, `aplicar_accion` y `pasar_a_tablas`; deja guardar PNJ sin ficha de juego). Lo aplica
  el PC 1 (INC-5) cuando esté en `main`. **Sin él**, en las campañas en tablas no se puede guardar en «Personajes
  conocidos» ni crear un PNJ sin ficha; en las locales y en las de una sola fila, sí.
- Falta (propuesto, sin hacer): enlazar un PNJ con estadísticas a su criatura del bestiario para ponerlo en el mapa sin
  copiarlo (hoy «Llevar al bestiario» hace una copia, como antes); el tablero de relaciones con hilos es C2.

**2026-12-02 · C-6, grupo C: conjuros a elegir de clases y subclases** (rama `cofre/huecos-conjuros`, sale de
`cofre/huecos-subclase`). La dueña eligió C1 y C2; C3 (la magia entera del Caballero arcano, el Embaucador arcano y las
Artes místicas, que hoy no tienen espacios ni conjuros) queda como tarea aparte por decidir.
- **C1:** `conjurosRasgo.ts` (`CONJUROS_RASGO`: Arcano místico 2014 y 2024, Conjuros insignia, los ocho «Savant» de
  2024, Secretos mágicos adicionales, Descubrimientos mágicos, trucos de Saber primigenio, Estudiante de lo arcano,
  Iniciado arcano, Acólito de la naturaleza, Truco extra del Círculo de la Tierra, Ilusión menor). Usa el sistema de
  conjuros de razas y dotes (`conjurosOtorgados.ts`): `Ganancia.conjurosRasgo`, `DecisionesNivel.conjurosRasgo`, lo
  que falta en `faltaEnNivel` y los rasgos de conjuro en `aplicarNivel`; un bloque por rasgo en cada nivel del asistente.
  Más las habilidades que van con esos rasgos (Saber primigenio, Acólito, Estudiante de lo arcano) y el Druídico del
  Colegio de la Luna.
- **C2:** `SECRETOS_MAGICOS` (seleccionConjuros.ts): el bardo de 2014 desde el nivel 10 ve aparte los conjuros de todas
  las clases. Es más permisivo que el manual (que lo limita a los conjuros nuevos de los niveles 10, 14 y 18).
- Auditoría 80 → 50 (rasgos con elección sin menú 49 → 19: las opcionales y raras del grupo E, Conjuros del vestigio
  y C3). 5 pruebas en `conjurosRasgo.test.ts`; 1179 pruebas y build en verde; a mano en «Aurora» (brujo de nivel 11:
  «Arcano místico (nivel 6)»). Sin probar a mano: elegir el conjuro y verlo en la ficha (lo cubren las pruebas del
  dominio). Pendiente de proponer: que los «Savant» sumen un conjuro gratis cada vez que se gana un nivel de espacio.

**2026-12-02 · C-6: rasgos de clase y subclase que se eligen sin menú, grupos A, B y D** (rama `cofre/huecos-subclase`,
sale de `cofre/huecos-herramientas`, sin subir). La dueña agrupó los 121 y eligió A (habilidades y herramientas) y B
(idiomas), y apartar D.
- **D (51):** se eligen en la mesa al usarlos o al descansar (Acción astuta, Tercer ojo, tierra del Círculo…):
  `ELIGE_AL_USAR` en auditoriaCompendio.ts, cuentan aparte como los que solo eligen a quién afectan.
- **A:** 33 reglas nuevas en `REGLAS_TEXTO` (decisiones.ts) con `habOpc`, `pericOpc`, `artesanoOpc`, `JUEGOS`,
  `trucoOpc`, `siYaLaTenia` y `UN_IDIOMA` (la opción «un idioma» lleva la nota que cuenta idiomas.ts). Los trucos de
  dos (Arquero arcano, Poder del gigante) quedan en el rasgo con su texto: para lanzarlos se añaden desde el compendio.
  Primal Knowledge y Deft Explorer de 2014 son opcionales (Tasha) y no se imponen (con menú desde el 2026-12-22).
- **B:** `IDIOMAS_SUBCLASE` en idiomas.ts (por `subclaseId`).
- Auditoría 154 → 80 (rasgos con elección sin menú 121 → 49: quedan C, conjuros, y E, raros u opcionales). Pruebas
  nuevas (bardo del Saber y Cerebro con el asistente); 1174 pruebas y build en verde; a mano en «Aurora» (Maestro de
  batalla 2024: los dos menús, «Listo» al elegir).

**2026-12-02 · C-6, parte 3: herramientas, armas y pericias a elegir** (rama `cofre/huecos-herramientas`, sale de
`cofre/huecos-idiomas`, sin subir). `eleccionesDeNotas` (compendio.ts) lee las notas «N herramientas/armas a elegir»,
«Pericia en una habilidad…» y «Competencia en A, B o C, a elegir»; `Eleccion` guarda `herramientas`, `armas`,
`pericias` y `habilidadesNota`; `modsDeNotas` los pasa a la ficha (notas «Competencia con …» que ya lee
competenciasEquipo.ts, y modificadores de pericia y habilidad). Sin elegir no falla: la nota sigue como antes. Menús en
«Tu elección» (raza y dote de origen) y en la dote al subir de nivel (`EleccionDeEntrada`). Arreglo: los linajes
élficos de 2024 ofrecían cualquier habilidad; ahora solo Perspicacia, Percepción o Supervivencia. Auditoría 177 → 154
(las notas «a elegir» quedan en 0). 3 pruebas en `eleccionesNotas.test.ts`; 1172 pruebas y build en verde; a mano en
«Aurora» (elfa del bosque y Crafter). Falta: el Compendio («Añadir a la ficha» una dote suelta) aún no pide estas
elecciones; Crafter debería limitar a herramientas de artesano. Con esto, las tres partes de lo primero de C-6 (tamaño,
idiomas, herramientas) están hechas; lo siguiente de C-6 son los 123 rasgos de clase que piden elegir sin menú.

**2026-12-02 · C-6, parte 2: idiomas** (rama `cofre/huecos-idiomas`, sale de `cofre/huecos-tamano`, sin subir).
`domain/idiomas.ts` (`idiomasDe`): la ficha guarda solo los elegidos (`Personaje.idiomas`); los fijos salen de lo que es
el personaje, así los de antes los tienen sin tocar nada. Reglas comprobadas con permiso de la dueña en D&D Beyond
(2024: «Choose Languages», Común y dos de la tabla estándar; 2014: rasgo «Languages» de cada raza) y en el compendio
(Druidic, Thieves' Cant, Deft Explorer, Favored Enemy). Los de raza y trasfondo de 2014 se leen del compendio con
`scripts/idiomas-origen.ts` → `idiomasOrigen.ts` (70 razas, 67 trasfondos); las 66 razas de 2014 sin ese rasgo
(Mordenkainen y posteriores) usan la regla de esos libros, Común y otro a elegir (no está en las reglas gratuitas). Las
notas «Aprende N idiomas a elegir» de dotes también cuentan. Asistente: bloque «Idiomas» en el trasfondo (no bloquea:
avisa). Ficha: fila «Idiomas» y aviso de los que faltan en Estadísticas › Desglose (el bloque pasa a «Competencias e
idiomas»), y elección en el editor de la ficha. Auditoría 203 → 177. 6 pruebas en `idiomas.test.ts`; 1169 pruebas y
build en verde; a mano en «Aurora» (asistente y pícaro hecho a mano). Sin SQL. Pendiente de mirar: en 2024 los dos
idiomas base deberían ser de la tabla estándar y hoy se puede marcar uno raro; Explorador hábil opcional de 2014 no
suma sus dos idiomas.

**2026-12-02 · C-6, parte 1: tamaño a elegir** (rama `cofre/huecos-tamano`, de `main` 82bfafc, sin subir). Orden de
C-6 decidido por la dueña: tamaño → idiomas → herramientas y pericias, cada parte en su rama. Las 41 razas con la nota
«Tamaño a elegir: pequeño o mediano» piden el tamaño en «Tu elección» del paso de Origen (`tamanosAElegir` y
`tamanoDeRaza` en `compendio.ts`; `Eleccion.tamano`; `creador.ts` lo pone en la ficha; sin elegir, el de la raza). La
auditoría deja de contarlas: 244 → 203 huecos. Prueba nueva en `progresion.test.ts` (aasimar 2024 pequeño o mediano);
1163 pruebas y build en verde; a mano en la campaña local «Aurora» (2024). Los personajes ya creados cambian su tamaño en
el editor de la ficha, como antes. Sin SQL.
Decidido para la parte 2 (idiomas): fila «Idiomas» en Estadísticas (el bloque pasa a «Competencias e idiomas»), el
asistente los pide, y en los personajes ya creados se rellenan solos los fijos de raza y trasfondo con aviso de los
«a elegir». Permiso para leer las reglas de idiomas en D&D Beyond.

**2026-12-02 · Atlas visible y en el servidor** (hecho en el PC 1, a petición de la dueña). `cofre/atlas` sin `pronto` (encendido por defecto; el DM lo apaga en Herramientas), con su novedad, fusionada en `main` (`d077a11`). Aplicados en el servidor el `18-tiradas-criatura` y el `19-atlas` (migraciones `18-tiradas-criatura` y `19-atlas`): `e_atlas` existe, `tablas_nombres` lleva `atlas` y `estado_de_tablas('<campaña-principal>')` sigue dando sus 5 personajes. Siguen pendientes las fases 2 a 5 de `ATLAS.md`.

**2026-12-01 · Atlas, fase 1: mapa y marcadores** (rama `cofre/atlas`; encargo y estado por fase en
[`ATLAS.md`](ATLAS.md)). **Hecho en el PC 1** por decisión de la dueña. Herramienta opcional `atlas` (grupo «Mundo y
botín», aún `pronto: true`): pestaña «Atlas» en el cajón del cofre, varios mapas (la imagen va a Recursos, carpeta
«Atlas»), visor con el lienzo de la Mesa tal cual (zoom con la rueda, +/−, pellizco, «Centrar»), marcas del mismo tamaño
a cualquier zoom con icono, color y estado, secretas del DM, mover, borrar, deshacer y un «/me» en el registro.
Dominio puro en `domain/atlas.ts` y `accionesAtlas.ts` (14 pruebas en `atlas.test.ts`). Probado a mano en una campaña
local como DM y como jugador, con pulsación larga táctil simulada. 1128 pruebas y build en verde.
**SQL esperando permiso:** `supabase/19-atlas.sql` (tabla `e_atlas`; redefine `tablas_nombres`, `estado_de_tablas`,
`aplicar_accion` y `pasar_a_tablas` desde el 17). Sin aplicarlo, el Atlas solo guarda en campañas locales: no se puede
quitar `pronto` antes. Con el 19 en el servidor de este PC (`npm run probar:tablas`, PGlite) la prueba de dos clientes
pasa: el DM sube mapa y marca secreta, el jugador marca y el DM lo ve, y saltándose la pantalla el jugador no sube mapas,
no pone secretas, no firma con otro, no cambia las del DM ni vuelve secreta la suya. Falta: fases 2 a 5.

**2026-12-01 · Encargo de la dueña: fluidez del tablero** (rama `cofre/fluidez-tablero`, publicada el 2026-12-01). **Es código de
la Mesa (del PC 1)**: la dueña pidió el 2026-12-01 que lo hiciera el PC 2, empezando por el PC. Cuatro pasos, un commit
cada uno:
- **Mapa a demanda** (`tablero/Lienzo.ts`): PixiJS sin reloj continuo (`autoStart: false`); cada cambio llama a
  `pintar()`, que junta los de un fotograma; con pings se sigue dibujando para animarlos.
- ~~Punteros ajenos fuera de React~~: descartado al fusionar, porque el PC 1 quitó los punteros del tablero
  (`mesa/arreglos-fichas`); en esos archivos se quedó su versión.
- **Relectura de 30 s** (`store/sesion.ts`, `siCambia`): si rol, cuentas o propiedad no cambian, se deja el valor de
  antes; ya no se repinta todo ni se reenvía la presencia.
- **Arrastrar fichas** (`CapaFichas.tsx`): durante el arrastre las fichas se mueven con `style.translate`
  (`arrastreVivo`); React solo se entera al empezar y al soltar (con Alt, al cambiar de casilla el fantasma).
Medido en Chromium sin pantalla, 21 fichas: con la Mesa quieta, 0 dibujos del mapa (antes ≈160/s) y 0 repintados en
35 s (antes 3); arrastrar 60 pasos, 5 repintados y 1,0 s (antes 65 y 6,1 s). Tras fusionar con `main` (asas, fichas de cualquier
tamaño): 1114 pruebas, build y los 10 e2e en verde; medición repetida, mismo resultado (arrastre 6 repintados). Falta: medir en tableta y móvil de verdad; quedan propuestos
(sin autorizar) los demás hallazgos del análisis de fluidez (punteros a saltos, tamaño del lienzo con la barra, sombras
de las fichas, gestos táctiles sobre fichas, mapas grandes, botones pequeños en móvil).

**2026-12-01 · C-4: restos de la auditoría** (rama `cofre/restos-auditoria`, publicada el 2026-12-01). Revisado cuáles seguían:
- **Daño negativo** (`Chat.tsx`, `TirarArma.tsx`): ya no pasa. `tiradaDano` lleva `minimo: 0` y `total` lo aplica
  por parte (prueba en `ataques.test.ts`). Nada que hacer.
- **Dos generadores de azar:** arreglado. `uso.ts` y `descanso.ts` ya no usan `Math.random` por defecto; tiran con
  `azar` (el de la mesa) salvo que una prueba pase su generador. El tipo de `uso.ts` pasa a `TiradaUso`. Prueba nueva
  `unMotorDeDados.test.ts`.
- **Lógica duplicada:** arreglado. `domain/texto.ts` (`sinAcentos`, `norm`) sustituye 16 copias idénticas;
  abreviaturas desde `ABREV_CAR` (4 copias fuera); `domain/conPersonaje.ts` (4 copias fuera). Las variantes que
  hacen otra cosa (slugs, claves) se quedan.
- **Reglas colgadas de textos:** sin tocar, a propuesta de la dueña. `tiradaDeValor` ya acepta `salvacion`
  explícito (la expresión regular solo es el respaldo); la curación de pociones sale del texto «Recuperas…» porque
  los objetos del compendio no traen ese dato aparte (hace falta un campo en los datos); la ventaja de la salvación
  de muerte por texto y los rasgos reconocidos por nombre necesitan lo mismo. `ClaveIcono` sigue importado de
  `ui/` (solo es un tipo, no pesa nada en la web).
1082 pruebas en verde y build bien. Sin cambios visibles: sin novedad.

**2026-12-01 · Encargo de la dueña: mapas, escenas y cuadrícula** (rama `cofre/mapas-escenas`, sin subir). **Es
código de la Mesa (del PC 1)**: la dueña pidió el 2026-12-01 que lo hiciera el PC 2. Hecho: cajón de escenas sin la
clase `.esc` (era la de cada fila: se volvía semitransparente y crecía sin tope, y «Escena nueva» quedaba fuera),
«Escena nueva» arriba, carpetas plegables (`leerPlegadas`, en `localStorage` por campaña); «Cuadrícula de la escena»
sale del engranaje del mapa a un panel propio (`PanelEscena` en `ui/mesa/AjustesCuadricula.tsx`) que se abre con un
engranaje junto a los «⋯» de cada escena; color de cuadrícula y fondo en `#rrggbb` (`Cuadricula.color`, `fondo`;
los nombres de antes siguen valiendo), lienzo en casillas enteras (`Cuadricula.ancho`/`alto`, `tableroDe`; el mapa ya
no se estira al mundo: va a su tamaño arriba a la izquierda y se corta con una máscara si el lienzo es menor);
alinear con varias referencias (`domain/alineacion.ts`: mínimos cuadrados, zonas centro y esquinas, avisos de casillas
no cuadradas o dibujo irregular); escena principal (`Escena.principal`, id fijo `principal`; `nuevaCampana` nace con
ella y el Máster la crea al abrir la Mesa en las de antes con `asegurar-principal`; `retirar-de-escena`; no se borra,
no se esconde, sin carpeta). Sin SQL nuevo (todo va en los datos de la escena y en la fila `mesa`). Pruebas: 1080
unitarias, las 4 de dos navegadores (la del tablero comprueba ahora que la principal pasa por el servidor de mentira),
y a mano en la campaña local «Tiana». **Al publicar**: la primera vez que el Máster abra la Mesa de cada campaña real
se creará su escena principal (una escritura en la campaña).

**2026-12-01 · C-3 publicada:** `cofre/huecos-combate-4` unida a main con el sí de la dueña (PR #18, 1445d1c), Vercel correcto. Al traer main chocaron dos novedades con id `2026-11-30-1900`: la del Cofre pasa a `2026-11-30-1905`.

**2026-12-01 · C-3 punto 3: los huecos de combate que quedan** (rama `cofre/huecos-combate-4`, sin subir). Con
«Al usarlo, elige» (`opcionesUso.ts`): la extensión de la Furia de 2024 (tres formas), Know Your Enemy (siete, se pulsan
dos), Spell Breaker, Splintered Summons y Gravity Well (**falta: tablero** para mover 5 pies). Las pasivas de daño
admiten varias escuelas o una lista de conjuros (`si.escuelas`, `si.conjuros`; el lanzamiento pasa el nombre del
conjuro): Guided Precision del Cartógrafo con su lista, y las modificaciones del compañero del Reanimador como menú
(`REGLAS_TEXTO`, niveles 5 y 9; Arcane Conduit da INT a evocación y nigromancia). Script nuevo
`scripts/5etools/mecanicasCuradas.ts` para poner `MECANICAS_RASGOS` en clases.json sin 5etools. De paso: las notas
«Competencia con armas marciales cuerpo a cuerpo que no sean…» y «…a distancia» se leían como todas las marciales
(arreglado, con prueba). Probado sin nube (campaña «Mulán» 2024, bárbara hecha con el creador) como Máster y jugadora:
la Furia enseña las tres opciones y la elegida llega al registro. Auditoría 251 → 244, combate 9 → 3. **Quedan 3, y
por qué:** Strange Modifications y Macabre Modifications (Reanimador: lo del compañero) y Circle Forms (Luna 2024: CA y
PV temporales en forma salvaje) necesitan que la app modele compañeros y forma salvaje; está por proponer.

**2026-11-30 · C-3.2: competencias con armas, armaduras y herramientas** (rama `cofre/huecos-combate-4`, sin subir lo
nuevo; la dueña eligió hacerlo completo). `domain/competenciasEquipo.ts`: salen de la clase (la primera entera,
`CLASES_EQUIPO`, comprobada contra el compendio; las demás, la multiclase de `multiclase.ts`), del rasgo «Competencias
de…» del creador, de las notas «Competencia con…» de razas, dotes y opciones, de las frases «gain proficiency/training
with…» de los rasgos de clase y subclase, del nombre de la raza (2014) y la subclase escritos a mano, y de lo añadido a
mano (`Personaje.competencias.armas/armaduras/herramientas`). Sin clase conocida, competente con todo (como antes). En
la hoja: arma sin competencia no suma el bonificador ni su maestría; armadura sin competencia, desventaja en FUE y DES y
aviso de que no lanza conjuros; escudo sin entrenamiento en 2024 no suma a la CA (en 2014, armadura sin competencia).
El creador guarda las herramientas fijas del trasfondo. Menús (`REGLAS_TEXTO`): armas kensei (3, 6, 11, 17) y Camino
del pincel, arma (2014) o habilidad (2024) del Hojacantante, herramientas extra de los artífices (8) y del Reanimador.
Armas de monje (`domain/armasMonje.ts`, 2014 y 2024): DES y dado de Artes marciales sin armadura ni escudo; las kensei,
con Parada ágil, Disparo kensei y Golpe certero. Editor: chips «fija» y añadir a mano; Desglose: «Competencias de
equipo». Probado sin nube (campaña «Ariel», maga enana «Jasmine» hecha a mano) como Máster y como jugadora.
Reglas comprobadas en D&D Beyond (reglas básicas 2014 «Equipment»: Armor/Weapon Proficiency; 2024 «Rules Glossary»: Armor
Training). Auditoría 264 → 251, combate 13 → 9. **Ojo al publicar:** los personajes que ya existen pasan a usar estas reglas; un
personaje hecho a mano sin subclase escrita puede salir «sin competencia» (el Brom de ejemplo, clérigo con cota de
mallas): se arregla escribiendo su subclase o marcándolo en el editor. **Falta:** Jolt to Life del Reanimador (curación
y salvación, sigue en texto), Sharpen the Blade (a mano), la dote Weapon Master de 2014 (4 armas a elegir: a mano en el
editor), y las herramientas e idiomas a elegir de clases, razas y trasfondos (C-6).

**2026-11-30 · C-3.1: maestría con armas de 2024** (rama `cofre/huecos-combate-4`, sin subir lo nuevo). Elección
«Weapon Mastery» con menú en las 5 clases (`scripts/5etools/maestrias.ts`, también en el importador): cuántas por nivel
de la columna de la tabla (bárbaro 2/3/4, guerrero 3/4/5/6, los demás 2) y qué armas (bárbaro cuerpo a cuerpo, pícaro
sencillas + marciales sutiles o ligeras). Cada maestría es un rasgo `maestria:<arma>`; `Objeto.armaBase` dice qué arma
es (lo pone el compendio y la plantilla del editor; si falta, el nombre en inglés o en español del manual). En la
tarjeta de ataque (`domain/maestrias.ts`, `hoja.ts`): Topple con salvación de CON y CD, Graze con su daño al fallar,
Vex/Sap/Slow/Push/Cleave/Nick como texto en su momento. De paso: los efectos de ataque ya tiran un daño fijo sin dados.
Probado sin nube (campaña «Mulán», guerrera orca 2024 hecha en el creador) como Máster y como jugadora.
Cambiar de arma tras un descanso largo: botón «Cambiar de arma» en el rasgo (`ui/CambiarMaestria.tsx`, carga aparte;
`cambioDeMaestrias`/`cambiarMaestria`), con el menú del creador; bárbaro y guerrero «una», los demás «todas» (la app no
cuenta los descansos). Probado como Máster y como jugadora. **Falta:** la dote Weapon Master y Tactical Master del
guerrero (nivel 9), y **falta: tablero** para Push y Cleave. Auditoría: combate 18 → 13.

**2026-11-30 · Probado a mano «Al usarlo, elige»** (sin nube, campaña local «Rapunzel», 2024): pícaro 2024 de nivel 5
(Thief) hecho con el creador. Como Máster y como jugadora, la tarjeta de Cunning Strike ofrece Poison, Trip y
Withdraw y cada botón deja en el registro la opción con su texto; sin errores en la consola. También probado Strike of
the Giants (campaña «Ariel», 2014): menú al añadir la dote desde el compendio y tarjeta con salvación de CON CD 14 y
1d6 de frío. Visto al probar: las opciones del pícaro daban la CD solo como texto; arreglado con el sí de la dueña: Golpe
astuto y Golpes taimados llevan su salvación con la CD calculada (8 + DES + competencia; Rapunzel, CD 15).

**2026-11-30 · C-3 empezada: huecos de combate 24 → 18** (rama `cofre/huecos-combate-4`, subida a GitHub, sin fusionar en main; un commit por
paso). Hecho, en las dos ediciones donde aplica:
- **Strike of the Giants**: al coger la dote (creador, subida de nivel o compendio) se elige el golpe (menú de 6); la
  tarjeta ofrece en «Al usarlo, elige» solo ese, con sus dados y su salvación (CD 8 + competencia + FUE o CON).
- **Transmuter's Stone** (2014 y 2024): selector en la ficha con los beneficios de su edición (resistencias, visión,
  velocidad, salvaciones de CON; en 2024 las de CON van siempre). Avisa de que va a quien lleve la piedra.
- **Con dados o tabla**, en `REGLAS_USO`: Wild Surge (tabla d8), Arcane Abjuration (SAB y tabla de VD), Spell
  Bombardment (el dado que se repite) y Guardian Coil (1d8/2d8).
Quedan 18: sin dados, propuestos a la dueña para reclasificar (extensión de la Furia 2024, Know Your Enemy, Spell
Breaker, Splintered Summons, Gravity Well); maestría con armas 2024 (5), competencias de armas y herramientas (4, con
C-6) y 4 de compañero o forma salvaje: propuestos, sin hacer. **Falta: tablero** para Stone Strike y Gravity Well
(empujar). Sin SQL.

**2026-11-30 · Espacio de criaturas con «occupies»** (rama `cofre/espacio-ocupa`, subida a GitHub, sin fusionar en main). `espacioCriatura`
(`domain/actor.ts`) toma la medida pegada a «occupies/ocupa» y no la primera «A by B» del texto («5 by 30 ft. line…
occupies a 20-by-20-foot space» → 20 × 20), con su prueba en `actor.test.ts`. Novedad `2026-12-01-2100` (al publicar; era `2026-11-30-1800`).
**Falta: tablero**: redondear al múltiplo de 5 los espacios que no lo son. Sin SQL.

**2026-11-30 · C-1 empezada: foto de las campañas antes de pasarlas a tablas** (rama `cofre/servidor-al-dia`).
`scripts/foto-campana.ts`: de cada copia descargada saca un `.md` legible (personajes con nivel, PV, monedas, conjuros,
rasgos e inventario con lo que hay en cada bolsa; alijo) y compara antes/después objeto a objeto (todo, no solo lo del
`.md`). La comparación es la misma del ensayo (`scripts/comparar-estados.ts`). Probado con la campaña de princesas.
Las copias y las fotos van FUERA del repositorio y se borran al acabar C-1. Esperando a la dueña: acceso al servidor
(Supabase) desde este PC, las copias descargadas y de quién son <campaña-B>, <campaña-C> y <campaña-D>. Sin SQL aplicado.

**2026-11-30 · Hoja de ruta creada.** El ordenador aún no está preparado: empieza por `PC2-COFRE.md` §0.
