# Diario de la Mesa

El tablero y las herramientas del Máster. Es un registro de lo hecho, no una lista de tareas (esa es
`docs/HOJA-DE-RUTA.md`). Lo escribe quien hace el cambio. Lo más nuevo, arriba. «PC 1» y «PC 2» son los dos ordenadores con
los que se trabajó hasta diciembre de 2026.
Cada entrada: fecha, tarea, qué se hizo y dónde, qué falta, rama o PR, y si hay SQL esperando permiso.

## Pide al Cofre
(Lo que la Mesa necesita que cambie el PC 2.)
- **Aviso (2026-12-28, `mesa/hoja-en-tablero`)**: la hoja del tablero usa piezas del Cofre. `Individual.tsx` exporta `Equipo`, `Inventario` y `BarraCarga` (sacada
  de `Inventario`) y `ponerPestanaFicha`: quien cambie su CSS en `individual.css`, que mire también la hoja (`hojaMesa.css` los recoloca). Sin SQL.
- **Aviso (2026-12-18, `mesa/repaso-magicos`)**: los conjuros de los objetos se lanzan enteros. Toca `conjuros.ts` (`opcionesDe`, `lanzarConjuro`),
  `habilidadesObjeto.ts`, `hoja.ts` (golpe desarmado), `tipos.ts`, `catalogo.ts`, `FichaConjuros.tsx`, `Individual.tsx`, `LanzarConjuro.tsx` y `Habilidades.tsx`. Sin SQL.
  Segunda parte: poderes de objetos en la ficha y el registro (`FichaRasgos.tsx`, `ListaRasgos.tsx`, `RasgoPiezas.tsx`), conjuro a elegir (`ElegirBase.tsx`,
  `Compendio.tsx`, `Cofres.tsx`, `CrearTienda.tsx`), `acciones.ts` (`usar-habilidad`), `reacciones.ts`, `economia.ts`, `uso.ts` y el nuevo `poderesObjeto.ts`. Sin SQL.
- **Aviso (2026-12-18, `mesa/objetos-magicos`)**: objetos mágicos de 5etools en el compendio (encargo directo de la dueña). Toca archivos del
  Cofre: `domain/compendio.ts` (categoría `magico`; `esObjeto` vale para las dos), `hoja.ts` (CA sin armadura o sin escudo), `habilidadesObjeto.ts`
  (hasta 20 por objeto), `plantillasTienda.ts`, `Compendio.tsx`, `CompendioPortada.tsx`, `compendioPiezas.tsx`, `tiendas/CrearTienda.tsx`,
  `compendio.css` y `sistema.css`. Nuevos: `domain/objetosMagicos.ts` y `ui/ElegirBase.tsx`. Sin SQL.
- **Aviso (2026-12-17, `mesa/comodidad-3`)**: la Mesa ha tocado archivos comunes. `App.tsx` (monta `BuscadorRapido`),
  `Atajos.tsx` (E y la lista), `chatCtx.ts`, `PanelChat.tsx` y `Chat.tsx` (`escribir` y `foco`; ↑ y ↓ en el campo),
  `Dados.tsx`, `dados/mesa.ts` y `preferencias.ts` (el ritmo de los dados), `criatura/BarraCriatura.tsx` y
  `sistema.css`. Si el Cofre añade una pantalla, sale sola en el buscador (`PESTANAS`). También `TirarArma.tsx`,
  `store/historial.ts`, `domain/ataqueCriatura.ts` (`reaccion`) y `monedas.css` (los avisos, más arriba). Sin SQL.
- **Aviso (2026-12-17, `mesa/comodidad`)**: la Mesa ha tocado archivos comunes o del Cofre. `Inicio` (`inicio.css` y
  `App.tsx`): la lista de campañas usa el lienzo compacto en pantallas pequeñas; el Cofre, no. `BarraCriatura.tsx`
  (apuntar en el mapa), `Atajos.tsx`, `store/historial.ts` (`aplicar-dano` sin `tiradaId` se deshace),
  `domain/deshacer.ts`, `dados.css`, `monedas.css`, `chat.css` (el botón de los dados y los avisos en la Mesa) y
  `vite.config.ts` (la web de desarrollo no abría: vigilaba la carpeta de novedades como si fuera un módulo). Sin SQL.
- **Aviso (2026-12-10, `mesa/salvaciones-pendientes`)**: la Mesa ha tocado archivos del Cofre. Automatismo nuevo
  `cadaUnoSuSalvacion` (encendido por defecto): `prepararLanzamiento`/`prepararRepeticion` (lanzamiento.ts),
  `rasgosAuto.ts` y `ataqueCriatura.ts` ya no tiran las salvaciones de los objetivos: dejan
  `ResultadoObjetivo.pendiente` (falla/supera calculados, o el golpe que espera a una reacción) y
  `DanoPendiente.atrapados[].pendiente`; lo resuelve la acción `salvar-pendiente` (`domain/salvacionesPendientes.ts`).
  Acción `mejorar-ataque` (`domain/mejorasAtaque.ts`). En la interfaz: `Chat.tsx` (filas pendientes y botones de
  mejora), `FilasTarjeta.tsx`, `Aplicar.tsx` (daño directo al objetivo), `Pedidas.tsx` (botón dorado) y `chat.css`
  (`.btn-oro`). Las pruebas del modo viejo fijan `salvacionesPedidas: () => false` con `vi.mock`. Sin SQL.
- **Aviso (2026-12-09, `mesa/b5-objetivos`, M-6)**: la Mesa ha tocado, pequeño y compatible, archivos del Cofre. La
  entrada `tirada` del registro y `ExtraTirada` llevan `cobertura?: Record<id, número>`; `contraCa` acepta esa cobertura
  (cuarto parámetro) y la suma a la CA; `useTirarArma().atacar` acepta `{ objetivos, cobertura }` y devuelve la entrada;
  `TiroAtaque` acepta `alAtacar`; `store/objetivo.ts` admite varios objetivos (`useObjetivos`, `alternarObjetivo(id, mas)`);
  `FilaImpacto` (Chat.tsx) enseña la cobertura; T y Mayús + T en `Atajos.tsx`. Sin SQL.
- **Aviso (2026-12-03, `mesa/areas-persistentes`)**: la Mesa ha tocado reglas del Cofre. `EfectoTemporal.area` (el área que
  deja un conjuro en el mapa; se va con el efecto), `ResultadoObjetivo.salvacion` (la salvación con su dado, ya no va en
  `cambios`), `GolpeObjetivo` en las tiradas de daño y en `TarjetaLanzamiento.golpes`, la acción `mover-area`,
  `prepararRepeticion` (lanzamiento.ts), `tiposCriatura.ts` (Inmovilizar persona solo a humanoides) y, en `rasgosAuto.ts`,
  `EleccionRasgo.criaturas` (Golpe aturdidor, Expulsar… tiran la salvación de cada criatura). Sin SQL.
- **Aplicar dos reglas de mesa** (elegidas por la dueña el 2026-11-30; `domain/reglasMesa.ts`, en `party.reglas.mesa`):
  - `descansos` (normal, heroico o realista): en `acciones.ts`, acción `descansar`, el tiempo que avanza el reloj
    (`8 * 3600 : 3600` hoy) tiene que salir de `segundosDescanso(reglasMesaDe(e).descansos, tipo)`.
  - `critico` (doblar o máximo + tirada): donde se tira el daño de un crítico (`dados.ts` / `ataques.ts`), usar
    `danoCritico(reglasMesaDe(e).critico, caras, primera, segunda)`.
  Cuando estén, quitar las dos de `REGLAS_SIN_APLICAR` en `reglasMesa.ts` (la pantalla deja de avisar).
- **Aviso (2026-12-02, `mesa/efectos-hud`)**: la Mesa ha tocado reglas del Cofre para los efectos y las acciones de más.
  `Economia.accion/adicional/reaccion` pueden ser número (cuántas gastadas; `true` = una): usad `agotadoRecurso` o
  `recursoDe` en vez de mirar si son verdaderas. Modificadores nuevos `acciones`, `adicionales`, `reacciones`.
  `EleccionLanzamiento.criaturas` (efectos a criaturas) y `EfectoTemporal.iconoUrl`. Receta `oleada` en `rasgosAuto.ts`.

## Diario

- **2027-01-03 · Ronda 164 del repaso general: lo que protege a las criaturas.** Once criaturas tenían rasgos pasivos que solo se leían. `domain/defensaCriatura.ts`
  lee del texto la desventaja de quien las ataca (Displacement, Blurred Movement, Diabolic Ward, Antimagic Shell; `contraObjetivo`), con lo que la apaga, y los conjuros de un
  personaje que no les hacen nada (Limited Magic Immunity, Reflective Carapace, Aura of Invulnerability, Greater Magic Resistance; `inmuneA` en `lanzamiento.ts`). También Skewer,
  Rolling Charge (`golpeTexto.ts`) y Freeze (`trasHerida`). Si a ningún elegido le afecta, la tarjeta lo dice y no pide el daño. A mano: el conjuro que refleja el tarrasque (6 en
  1d6), los aliados dentro del aura del Hollyphant, apagar esa aura, lo que suelta la concha del Flail Snail, y Displacement si quien le da es otra criatura. Sin SQL.
- **2027-01-03 · Ronda 163 del repaso general: la magia que una criatura de 2024 lanza con una acción suya.** «Hellfire Spellcasting (Recharge 4–6)», «Magic
  of the Spider Queen», el Charm del vampiro, el Slow del gólem… venían como rasgo y sus conjuros no llegaban a la ficha (11 criaturas); Divine Aid (3/Day) y Protective Magic daban
  sus usos a cada conjuro en vez de al total, y Divine Aid costaba lo que tarda el conjuro y no la adicional. `magiaConAccion.ts` dice qué gasta cada una (cotejado con las fichas de 2025 en aidedd.org; Deva, Solar, Priest Acolyte,
  Protective Magic y Psionic Defense, por analogía) y `plantillaDe` la convierte en acción, también en las guardadas; los conjuros que faltaban llegan con «Poner al día» (`conjurosQueFaltan`). El diablo de la sima lanza
  dos con la misma acción (`SEGUNDO`). También Dominate Person de la súcubo y el Slow de Mother Lorinda. **A mano:** Legend Lore de la Fate Hag y Plane Shift del Riffler.
  De paso: al abrir otro conjuro mientras se colocaba un área, la del primero se quedaba en el mapa (`PedidoArea.senal`).
- **2027-01-03 · Ronda 162 del repaso general: rasgos de criatura de 2014 que se usan.** 5etools trae como rasgo lo que en 2014 se hace con la
  acción adicional o al empezar el turno, y no tenía botón. `SE_USA` de `plantilla.ts` lo convierte en acción al leer la ficha (vale para las guardadas):
  Reckless (`unTurno` y `aCambio` en `ayudaCriatura.ts`: su ventaja acaba con el turno y la de quien la ataca dura hasta su siguiente turno), Aggressive y Rampage
  (se mueve; Rampage ofrece el mordisco), Superior y Aquatic Invisibility, Divine Eminence (3d6 más en sus golpes; el espacio se quita a mano) y Petrifying Gaze (la medusa
  repite la salvación). **Solo se anuncian:** Ethereal Jaunt, Ignited Illumination y Stony Lethargy. Consume Life pide la salvación; la muerte y la cura, a mano.
  Pruebas en `rasgosQueSeUsan.test.ts`; visto con dos navegadores con Berserker, Gnoll y Basilisk.
- **2027-01-03 · Ronda 161 del repaso general: recoger la munición.** Cada disparo de munición corriente cargada en combate se apunta en `Personaje.disparada` (`gastarMunicion`) y al terminar sale a su jugador `TarjetaMunicion` encima de la barra: la mitad hacia abajo (`porRecoger`, `recogerMunicion`, acción `recoger-municion`). La mágica no cuenta, aunque la que falla el golpe seguiría siéndolo: a mano. Fuera de combate no se apunta. Visto con dos navegadores, sin rechazos.
- **2027-01-03 · Ronda 160 del repaso general: lo que corroe el equipo.** `corrosion.ts` lee del texto qué acción corroe la armadura (Black Pudding, Gray Ooze, Rust Monster, Noggle Ransacker) y qué rasgo corroe el arma que da (`conCorrosion`, en la tarjeta del ataque). Se guarda en `Objeto.corrosion` y lo cuentan la hoja y la ventana del objeto, con «Quitar la corrosión». Destruido (`destruido`, `reglas.ts`): se desequipa y no se puede volver a equipar, no se borra. Antennae, en dos acciones (`scripts/5etools/antenas.ts`). A mano: un montón de armas iguales equipado (cantidad mayor que 1), la munición que se pierde (ya no se recupera ninguna), Destroy Metal y el material del escudo si no lo dice. Visto con dos navegadores: armadura, espada y botón.
- **2027-01-03 · Ronda 159 del repaso general: poner al día las criaturas del bestiario.** La del bestiario es una copia, así que los arreglos del compendio (rondas 156 a 158) no le llegaban y solo cabía borrarla. `atrasoDe` y `puestaAlDia` (`compendioCriaturas.ts`) comparan por nombre y tipo; el Compendio de criaturas avisa arriba de cuáles están atrasadas y cada ficha tiene «Poner al día». Conserva lo del Máster salvo el contenido de las acciones que cambian. Visto en el navegador como DM a 1500 y 1180 px. Sin probar: con la nube y con una ficha ya puesta en el mapa.
- **2027-01-03 · Ronda 158 del repaso general: lo que dejan los golpes de criatura más de un turno.** 22 acciones más en `secuelas.ts`: maldiciones (momias, Blue Slaad, Lamia, Sphinx of Secrets, Sahuagin Baron) hasta quitarlas, una hora o un descanso; Weakening Breath con su salvación repetida (`salvacion` del efecto); y lo que cuelga de una condición (`mientrasCondicion`: veneno del Pit Fiend y del Bearded Devil, agarre del Roper, hechizo del Aboleth), que `soltarSecuelas` quita al acabar cualquier acción. `maldicion` en el efecto para Remove Curse. Como nota: lo que bajan los PV máximos cada 24 horas y «except by magical means» de las ratas enfermas. Siguen a mano: la armadura que corroen los cienos y el Rust Monster, las enfermedades por fases y el segundo efecto del Arc Lightning. De paso, el tipo de daño de las criaturas lleva su tilde.
- **2027-01-03 · Ronda 157 del repaso general: lo que dejan los golpes de criatura hasta un turno.** `src/domain/secuelas.ts` lee 67 acciones de las dos ediciones: velocidad, reacciones, ataques de oportunidad, no recuperar PV, CA, desventaja en ataques, pruebas, salvaciones o concentración, y ventaja contra el objetivo. Salen al impactar, al fallar la salvación o siempre («Failure or Success»), también si la tira el jugador o si el golpe espera reacciones (`DetalleGolpe.secuelas`). Solo en combate. `actorDe` da ya las inmunidades a condiciones de un personaje, no solo las de su forma. Quedan como nota: «o acción o acción adicional», la resta a la siguiente salvación (Befuddling Ray). Sin hacer: lo que dura más de un turno (Weakening Breath, maldiciones), la segunda parte del Arc Lightning y «against the lampad».
- **2027-01-03 · Ronda 156 del repaso general: siete criaturas recuperan sus ataques.** El importador se dejaba los de «(Yuan-ti Form Only)» en los Malison (tomaba «Type 1» por una versión como «Fiend») y el golpe de una acción que además elige un efecto: Greatsword del Warrior Commander y Scimitar del Pirate Admiral. Corregido en `scripts/5etools/criaturas.ts` y puesto en los JSON con `scripts/aplicar-ataques-perdidos.ts` (números leídos de aidedd.org, porque 5etools no está en el contenedor; cuadran con su característica y competencia). Con eso se entiende el Ataque múltiple de todo el compendio. Las criaturas ya guardadas en una campaña siguen con la ficha de antes: hay que volver a traerlas. Falta el texto de cabecera de Animal Spirit (Animal Lord sin tipo) y de Discordant Screams (Echo of Demogorgon).
- **2027-01-03 · Ronda 155 del repaso general: las criaturas devuelven el golpe.** `src/domain/replica.ts` lee del texto las trece reacciones que contestan a quien hiere o acierta a la criatura: con salvación (Magical Backlash, Price of Defiance, Hellish Rebuke del Oread), con uno de sus ataques (Unbridled Fury, Berserk Lashing, Vicious Reprisal, Fanged Rebuke, Reflexive Antennae; al azar entre las que tenga cerca si lo dice) y el ataque gratis de Riposte y Counterattack cuando hacen fallar el golpe (`libre` en la elección). Le salen al Máster en `TarjetaReplica` (`SiguePaso.tsx`). Siguen a mano las que son un área (Fiendish Blood, Explosive Retribution) y las que hacen fallar el ataque con una salvación (Jinx, Warding Charm). El Greatsword del Warrior Commander se recuperó en la 156.
- **2027-01-03 · Ronda 154 del repaso general: las que se parten en dos.** Split del Ochre Jelly y del Black Pudding (`divide.ts`), en las dos
  ediciones: con daño cortante o de relámpago, aunque sean inmunes, o al quedar a la mitad en 2024, al Máster le sale el aviso encima de la
  barra. La segunda sale a su lado, en su iniciativa, las dos con la mitad de los PV y un tamaño menos (`Instancia.dividida`). Las
  condiciones y los efectos se quedan en la primera.
- **2027-01-03 · Ronda 153 del repaso general: los ataques de conjuro sin daño.** Un ataque se reconocía por su arma o por el daño que lleva
  detrás, así que Ray of Enfeeblement, Contagion y Plane Shift de 2014 se quedaban sin «Impacta / Falla», sin gastar lo que acaba al
  atacar y sin reacciones de criaturas, y un 20 natural no dejaba su efecto. Ahora todo pregunta a `ataqueTirado` (`efectosAtaque.ts`).
  Ray of Enfeeblement y Witch Bolt de 2014 acaban si fallan (`acabaSiFalla`); el Witch Bolt de 2024 y Vampiric Touch siguen, como dice su texto.
- **2027-01-03 · Ronda 152 del repaso general: los PV máximos de las criaturas.** `maximoCriatura.ts`: después de cada acción, el campo `pvMax`
  de la criatura se pone al día con lo que le dan sus efectos (Aid, Heroes' Feast, drenajes, Harm) y `pvMaxEfectos` recuerda lo ya
  contado, así que lo que el Máster le ponga a mano se queda. Ray of Enfeeblement de 2014 deja a la mitad el daño de sus armas de
  Fuerza (en un personaje sigue como nota). Lo de «hasta un descanso» acaba también en las criaturas. Antes, 60 subclases, unos 95
  conjuros y clics al azar como jugadora contra el servidor local: ningún rechazo.
- **2027-01-03 · Ronda 151 del repaso general: cualquier acción de un jugador se parte.** `ajenas.ts` ya no lleva una lista de cinco acciones: parte todas las que no están en
  `tablas_tocan_otros`, salvo las que mueven monedas u objetos (`ENTERAS`). Faltaba, por ejemplo, caerse o pisar un área al moverse y quedar a 0 con un conjuro mantenido en
  una criatura: se rechazaba el movimiento entero. Con dos navegadores y el servidor delante, una jugadora ayuda, esquiva, empuja, derriba, agarra, da una poción, prepara y
  acaba su turno sin ningún rechazo. Sin SQL.
- **2027-01-03 · Ronda 150 del repaso general: lo que un jugador mueve con otra acción.** Repasadas las acciones de las pruebas del dominio contra los permisos del servidor
  (como jugador, comparando las filas que cambia cada una). Salió otro hueco: un jugador solo mueve su ficha con `mover-fichas`, así que cambiarse con el eco
  (`cambiar-con-invocada`) o con el familiar (`usar-rasgo`, Tag Team) se rechazaba entero. Ahora su ficha va detrás con `mover-fichas` (`ajenas.ts`), igual que la altura de
  algo que lo levanta. La ficha de otro que levante un conjuro la sigue moviendo el Máster, pero el conjuro ya no se pierde. Sin SQL.
  Pruebas: `companeros.test.ts`, `ajenas.test.ts` y el eco en `e2e/mesa-lo-ajeno.e2e.ts`.
- **2027-01-03 · Ronda 149 del repaso general: lo que un jugador hace y toca a otro.** El servidor solo deja a un jugador escribir en lo ajeno con las acciones de
  `tablas_tocan_otros`, y `anotar-tirada` no está: su ataque a alguien con una marca de un solo uso (Vex, Guiding Bolt), un crítico con Vex, Sap o Slow o un 1 con
  Studied Attacks se rechazaba entero y desaparecía. Igual Protection de 2024 (`ajustar-tirada`) y una salvación que le cortaba la concentración
  (`salvar-pendiente`). `ajenas.ts` parte esas acciones: la suya, y detrás lo del otro con acciones que el servidor admite. Sin SQL. Pruebas: `ajenas.test.ts`
  (compara la lista con el SQL) y `e2e/mesa-lo-ajeno.e2e.ts`. Además, la tarjeta del ataque de una criatura invocada decía «+0» antes de lanzarlo.
- **2027-01-03 · Ronda 148 del repaso general: Máster y jugadora a la vez.** `e2e/mesa-reaccion-criatura.e2e.ts` juega con dos navegadores lo de las rondas 146 y 147:
  ella ataca y confirma, el Máster usa Uncanny Dodge, el daño propuesto entra a la mitad, y su Steel Defender da desventaja al golpe de vuelta. Sacó un fallo de la
  147: `CombateMesa` no pintaba `TarjetaReaccion` si no había otra tarjeta. Arreglado. Sin SQL.
- **2027-01-03 · Ronda 147 del repaso general: la reacción de la criatura, a tiempo.** Jugando como jugadora salió que, al confirmar «Impacta» (o con un
  crítico), al Máster se le iba el botón de la reacción. `sirveTrasImpactar` (`reacciones.ts`) la deja hasta que entra el daño; la que sube la CA o da desventaja,
  hasta que se tira. `golpesParaReaccionar` la saca también encima de la barra (`TarjetaReaccion`, `SiguePaso.tsx`), sin botón dorado para que la tecla D no la gaste.
  La propuesta de daño de un jugador dice lo que quitará la reacción. Sin SQL. Sin probar con dos navegadores a la vez.
- **2027-01-03 · Ronda 146 del repaso general: reacciones de criaturas que cambian el golpe.** `cambioDeGolpe` (`reacciones.ts`) lee del bloque si una
  reacción parte el daño (Uncanny Dodge de Performer, Scout Captain y Giant Dragonfly; Toxic Escape), le resta un dado (Deflect Missile del Stone Giant 2024) o da
  desventaja (Limited Foresight). Lo que quita va en el ataque (`menosDano`) y lo cuenta `aplicar.ts`; el botón de daño avisa (`avisoReaccion`). El dado viaja en la
  acción (`dado`). Steel Defender: atajo `defensor` en `atajosTirada.ts`; su reacción se apunta con una marca en su dueño, porque un jugador no puede escribir en la
  criatura sin SQL. Quedan a mano: Jinx y Warding Charm (salvación de quien ataca), Elemental Absorption, Protection del Shield Guardian, el ataque de Riposte y
  Counterattack, Sticky Shield, redirecciones (Redirect Attack, Loyal Bodyguard) y los demás ataques cuerpo a cuerpo de Defensive Stance. Solo cuenta contra ataques de
  personajes: entre criaturas, no. Sin SQL.
- **2027-01-03 · Ronda 145 del repaso general: criaturas que animan a los suyos.** `ayudaCriatura.ts` lee también el efecto que deja la acción (`animo`): ventaja en ataques, salvaciones o pruebas, el d4 de Leadership y Battlefield Inspiration, y no quedar hechizado ni asustado (Bolster de 2014). Hacen efecto 12 acciones de las dos ediciones. En Bolster de 2024 los PV temporales son solo para ella (`soloElla`). **Queda a mano:** que el aliado oiga a quien grita, el final de Leadership si queda incapacitado y las ventajas contra un solo enemigo (Limited Foresight, Marked as Prey).
- **2027-01-03 · Ronda 144 del repaso general: moverse con una acción.** Las 93 acciones, reacciones y legendarias del bestiario que mueven a la criatura no hacían esa parte. `movimientoDeCriatura` (`teletransporte.ts`) lee cuánto, si va antes o después de lo demás y si provoca; la barra pide la casilla antes (`pulsarCasilla`, con `alAcabar` de `store/teletransporte.ts`) y `accionesCriatura.ts`, después. Si la acción solo mueve y se cancela, no se gasta. Rampage pasa por `queHaceLegendaria` y paga con la adicional. **Queda a mano:** los ataques de oportunidad que provoque (lo avisa el cartel), los pies que cuesta un Leap, ir en línea recta y las criaturas por las que pasa (Engulf, Trampling Charge).
- **2027-01-03 · Ronda 143 del repaso general: los golpes que drenan.** Las 28 acciones del bestiario que bajan los PV máximos «tanto como el daño» o curan a quien las hace solo hacían su daño. `drenaje.ts` lo lee del texto: el golpe lo lleva en su detalle (`DetalleGolpe.drena`), así que cuenta con las reacciones que lo bajan, y con salvación pendiente va en su rama (`Consecuencia.drena`). En un personaje es un efecto hasta el descanso largo; dos mordiscos se suman. **Queda a mano:** los PV máximos de una criatura, las bajadas con dados propios (Energy Drain del demilich, Barbed Tail, Tentacle del dybbuk) y las de cada 24 horas, y la muerte al llegar a 0 de máximo.
- **2027-01-03 · Ronda 142 del repaso general: acciones de criaturas que no son un ataque.** Las curas del bestiario y de los invocados (Healing Touch, Heal Self, Repair, Divine Power celestial, Psychic Drain de 2024) y los PV temporales con dados se leían como daño sin tipo y **herían** al objetivo: ahora `ayudaCriatura.ts` lee qué dan y a quién, y `noSonDano` (en `leerAccion`) descarta horas, criaturas que llegan y PV máximos. Teletransporte: `saltoDeCriatura` (`teletransporte.ts`) y la casilla se pide en `accionesCriatura.ts`, también con sus conjuros. Acciones comunes: `comunesDeCriatura` abre el menú desde la casilla. CA propia: `caPropia.ts`. **Queda a mano:** Telekinetic Thrust de 2014 (su 1d6 por 10 pies se aplica siempre una vez) y las reducciones de PV máximos.
- **2027-01-03 · Ronda 141 del repaso general: la luz y las criaturas.** `luzDe` y `luzDondeEsta` (`visionMesa.ts`) dicen qué luz le da a una ficha; `null` si la escena no tiene la visión encendida. Con eso: Light Sensitivity (`sol.ts`, 6 criaturas), el daño de empezar el turno al sol (`quemaElSol`, sale en `porTurno.ts`), la Regeneration de los vampiros de 2014, que se frena al sol, y Shadow Stealth (esconderse como adicional en `accionesComunes.ts`, +6 en `monstruo.ts`; sin visión encendida lo decide la mesa). Queda en nota: la resistencia de Living Shadow (3 dragones), el agua corriente de los vampiros y el destierro del Yeth Hound. Prueba: `luzCriaturas.test.ts`.
- **2027-01-03 · Ronda 139 del repaso general: efectos en criaturas.** Comparados los modificadores que dejan los conjuros con lo que
  lee una instancia. `actor.ts`: velocidades que no tenía, que fijan o que igualan a la de caminar (`velocidadCon`), CA fija o de otra
  fórmula (`caCon`) y Death Ward (`herir`). `vision.ts`: sentidos de un efecto. `iniciativa.ts` y `esconderse.ts`: bonos, dados, ventaja
  y desventaja. `ataqueCriatura.ts`: ataques con Fuerza (`atacaConFuerza`). Darkvision venía en metros (18) del compendio: su regla pone
  los pies de cada edición. A mano: Aid y Heroes' Feast no suben los PV máximos de una criatura. Prueba: `efectosEnCriatura.test.ts`.
- **2027-01-03 · Ronda 134 del repaso general: un combate desde la tableta.** Nueva clase `sin-lado` en `.mesa-tv` (compacto y menos de
  900 de ancho; incluye a `estrecha`): el Registro no se abre solo, los mandos del turno van debajo de los retratos y los letreros,
  debajo de ellos. En tableta tumbada con el Registro abierto se corren la iniciativa, el paso siguiente, la tira del conjuro y los
  avisos (`hud.css`). Jugado con pantalla táctil emulada: Fireball, Fire Bolt, Misty Step y el mordisco de una criatura.
- **2027-01-03 · Ronda 133 del repaso general: los avisos en compacto.** `.avisos-flot.abajo` tenía el ancho de escritorio (1180 px desde
  la izquierda): a 390 px caía entero fuera de la pantalla y a 820 se cortaba. Ahora, en `.lienzo.compacto`, va centrado en el mapa y en
  las líneas que pida (`monedas.css`). Jugado un turno con el dedo (apuntar, mover, mantener pulsado) a 820 y 390 sin más fallos.
  Medidos también el taller de criaturas, las categorías de cofre, los encuentros y la hoja.
- **2027-01-03 · Ronda 132 del repaso general: las pantallas del Máster en tableta y móvil.** `.dialogo.cr` (criatura y PNJ) tenía la
  imagen a 640 px fijos: ahora 36 % en compacto y miniatura arriba en vertical. Compendio de criaturas: la lista se queda con el hueco
  mientras no hay ninguna elegida; cofres, `fit-content(40%)`; bestiario, `auto-fill`. `.lienzo` lleva `overflow: clip`: con `hidden`
  se desplazaba por dentro al enfocar un campo. Medido a 820 × 1180, 390 × 844, 1180 × 820 y 844 × 390. Sin probar en aparatos de verdad.
- **2027-01-03 · Ronda 131 del repaso general: la tableta en vertical.** El modo compacto agrandaba el diseño sin tope hasta que el alto
  fuera 720: a 820 × 1180 salía a 1,64, un móvil ampliado. `ESCALA_MAX_COMPACTO` (1,15, `ui/lienzo.ts`) lo limita y el sitio de sobra
  va al mapa. Móvil y tableta apaisada, igual que antes, salvo las grandes (1366 × 1024 táctil, de 1,42 a 1,15). De paso, medidas las
  ventanas de usar un rasgo con más opciones en escritorio, tableta y móvil: nada cortado. Sin probar en una tableta de verdad.
- **2027-01-01 · Ronda 100 del repaso general: a la vez y con cortes.** Máster y dos jugadores mandando acciones al azar a la vez, con
  respuestas perdidas, contra el servidor local: sin repetidos, dinero negativo ni pantallas distintas. Con un corte, el tablero no
  decía nada: ahora `useAvisoConexion` (`ui/avisos.ts`) avisa a los 4 s y al volver, y `SinConexion` (`Mesa.tsx`) sale en la tira solo
  mientras dura (el código sigue sin ir en ella). `useFalloLienzo` (`TableroLienzo.tsx`, Mesa y Atlas) distingue no poder bajar el
  lienzo de no poder pintarlo y lo vuelve a probar al volver. Prueba: `dos-clientes`, «un corte de conexión se avisa». Sin SQL.
- **2027-01-01 · Ronda 96 del repaso general: botones que no se alcanzaban.** Recorrido automático de las ventanas de la Mesa a 390, 844 y
  1180 px, midiendo qué queda cortado sin poder desplazarse. En el registro, `.rs-registro > .hab-editor` no se desplazaba y «Añadir»
  quedaba fuera también a 1920. `ListaMenu` (`Menu.tsx`): el menú de un botón se corre a los lados si se sale y desplaza lo que lo
  rodea hasta verse entero. En compacto: la barra `.mesa-top` a 390 (sin textos), `.dialogo.vo` con la imagen arriba, las tablas
  de `.est-quien-tira` apiladas, `.est-detalle` en dos columnas y `.herr-cartas` con las columnas que quepan. Casos nuevos en
  `mesa-movil.e2e.ts` y `mesa-hoja.e2e.ts`. Sin SQL.

- **2026-12-30 · La hoja del tablero, pulida** (rama `mesa/pulir-hoja`, sin SQL; encargo de la dueña: «pule este ultimo trabajo sobre la ficha mini de personaje»).
  - Bloque reducido: nombre entero (recortado a 230 px), cuenta también la iniciativa que espera el combate (`porTirarDe`, `HojasMesa.tsx`) y, con el teclado, el foco
    lo sigue. La fila sale de `.hm-capa` y va por debajo de los cajones: en tableta tapaba el panel del Grupo. Hoja y bloque asoman con una animación de 0,16 s.
  - Varias hojas nuevas: cada una acaba por encima de la barra (`marcoInicial`). El equipo mide 580 px de mínimo y el inventario entra sin desplazar en el tamaño de salida.
  - Pestaña Hoja: lo que le afecta, con su nombre (`conNombre` en `FilaInsignias`); «Competencia» cabe en la ventana estrecha; en tableta el dado no tapa «Ficha completa».
  - Tiradas: las causas que hacen lo mismo, en una línea (`avisosComunes`, `tiradasHoja.ts`). Inventario: lo que lleva y lo que puede llevar (`BarraCarga`, también en el Cofre).
  - Una condición escrita a mano sale neutra y no en rojo (`insigniasDe`): la app no sabe si es buena o mala.
  - Falta: tableta de verdad, Safari y Firefox.
- **2026-12-30 · Ronda 93 del repaso general** (rama `claude/project-thread-q8ut4l`, sin SQL). En la barra de mano, los PV temporales van encima de la cifra: a su
  lado los tapaba el medallón de la clase (`.bm-quien .token-cifra small`, `barraMano.css`). El nombre recortado de la hoja se lee entero al pasar el ratón.
  Hoja del tablero mirada con nombre largo, tres clases, sin clase, a 0 PV y con trece condiciones, a 1920, 844 y 390 px: aguanta.
- **2026-12-29 · Ronda 92 del repaso general** (rama `claude/project-thread-q8ut4l`, sin SQL). Repaso de la hoja del tablero y de «Peso y carga» (PR 267 y 268).
  La hoja sale la primera vez entre la línea de iniciativa y la barra (`marcoInicial`, `ventanasHoja.ts`); tras pulsar un botón con el ratón, el foco se
  queda en la hoja (`soltarBoton`, `HojasMesa.tsx`; `enHoja`, `teclasMesa.ts`): Escape la cierra e Intro no pasa el turno. En tableta, el dado no tapa las
  monedas (`.hm-inv`). El Grupo ya no dice «abrir su hoja» en las ajenas. «Peso y carga» apagada, mirada en las doce pantallas del Cofre: sin restos.
- **2026-12-28 · La hoja de personaje, en una ventana sobre el tablero** (rama `mesa/hoja-en-tablero`, sin SQL ni versión nueva del modelo; encargo de la dueña con
  capturas de Roll20 y BG3; diseño aprobado: `diseno/HojaPersonaje.dc.html`).
  - Se abre con un clic en el Grupo o en el retrato de la barra de mano, con doble clic en el token o con Ctrl + K. Cada jugador la suya, el Máster todas, el espectador
    ninguna (`motivoAbrirHoja`). Antes, desde la Mesa, un jugador podía abrir la ficha de otro; en el Cofre sigue pudiendo.
  - Varias a la vez, se arrastran y se estiran por los ocho lados, y con doble clic en la cabecera se reducen a un bloque (`ventanasHoja.ts`, `store/hojasMesa.ts`,
    `HojasMesa.tsx`, `arrastrarVentana.ts`). Sitio, tamaño, pestaña y orden de las habilidades, por navegador. En compacto, casi a pantalla completa.
  - Pestañas (`HojaPersonaje.tsx`): Hoja, con de dónde sale cada número (`cuentas` en `InfoHud`); Inventario, el del Cofre con buscador; Tiradas. Los conjuros, los rasgos
    y los recursos abren la ficha completa de siempre (`FichaEnMesa`) por su pestaña.
  - Tiradas (`tiradasHoja.ts`, también para Ctrl + K): con la acción `anotar-tirada` de siempre, ventaja o desventaja elegidas junto a las de la hoja; las pedidas se
    contestan desde ahí, y la iniciativa entra en el orden si el combate la espera. Si la tira el Máster por un personaje, consta (`Tirada.por`).
  - Regla de mesa nueva `tiradasMaster`: a la vista (por defecto) u ocultas. No afecta a las pedidas ni a la iniciativa.
  - Pruebas: `tiradasHoja.test.ts`, `ventanasHoja.test.ts` y `e2e/mesa-hoja.e2e.ts`. Falta: probarla con dos navegadores reales y en una tableta de verdad.
- **2026-12-27 · Ronda 90 del repaso general** (rama `claude/project-thread-q8ut4l`, sin SQL). El aviso de «cofre a la vista» en el móvil tapaba la tira
  de herramientas y su botón de plegar quedaba fuera de la pantalla; en tableta partía sus botones. Ahora cabe (`cofres.css`), y con un cajón abierto
  espera, como con una ventana. «Al combate» ya no mete a las criaturas a 0 PV de un combate anterior (`actoresParaCombate`, `caidas`). El espectador
  deja de ver en la ficha y en la Despensa los botones que no puede usar (vida, descansos, condiciones, efectos, comer).
- **2026-12-27 · Ronda 89 del repaso general** (rama `claude/project-thread-q8ut4l`, sin SQL). Con una luz en la otra mano (D-4), el arma a dos manos se
  seguía ofreciendo en el ataque de oportunidad y en el Riposte: al pulsarla se iba la tarjeta sin atacar. `armasOportunidad` y `alcanceCuerpo` ya miran
  `bloqueo`: queda el golpe desarmado, a 5 pies. Repasados los PR 259 a 263 (suite, e2e entera y clics al azar), sin más fallos.
- **2026-12-26 · Repaso de los cofres personalizables** (rama `claude/project-thread-q39vdn`, sin SQL; encargo de la dueña: «pule lo que acabas de hacer»).
  - Fallo: «siempre una poción» salía vacío si la biblioteca no tenía pociones, y traerlas después no llegaba a los cofres ya hechos. Ahora el tipo que falta
    se trae solo (`useSurtir`, `cofresLineas.tsx`), llega a los cofres (`sorteosDeTipo`, `tambien`) y, si aun así una línea fija se quedó sin nada, se tira al abrir (`seQuedoSinNada` en `alDia`).
  - Fallo: tras «Traer del compendio», cambiar el tipo de esa línea dejaba el aviso y quitaba el botón. Y «Abrir para todos» del taller no usaba `alAbrir`, como el mapa y el aviso.
  - Rendimiento: `cofres.ts` guarda la biblioteca indexada por fuente y rareza (`indiceDe`, `fuenteDe`); 300 tiradas con 2.000 fichas, de 316 a 25 ms. El cálculo ya no se repite con cada cambio de la partida.
  - Pantalla: cofre nuevo de una categoría desde el cajón del mapa (`useCrearCofre`), «Sale el» en la misma fila, y el aviso de cofres a la vista ya no tapa el taller.
  - Visto con una campaña guardada de antes (cofre a la vista, abierto, con llave y plantilla). El compendio sigue sin materiales, comida ni llaves.
- **2026-12-26 · Repaso de los momentos y los objetos del mapa** (rama `claude/project-thread-8beffg`, sin SQL; encargo de la dueña). Fallos: cambiarle la
  imagen a un momento ya enseñado se la dejaba ver a la party en Recursos (`sinEstrenar`); la cuadrícula a medio ajustar se guardaba en el otro
  momento si se cambiaba enseguida (`asentar`, en `usoTablero.ts`); cancelar «Otro momento» mientras subía la imagen lo creaba igual; el que sale de
  copia no traía los objetos que solo salían en el de ahora (`fichasConCopia`); lo que asomaba por el borde del lienzo no lo tapaba la niebla.
  Nuevo: «Traer al frente» y «Enviar al fondo» (`pieza.orden`). Fluidez: lo que se arrastra va fuera del estado de React (`crearMano`, en
  `PiezasMesa.tsx`), mover una ficha ya no recoloca los objetos, y las flechas mantenidas se guardan y se deshacen de una vez.
- **2026-12-26 · Momentos de una escena** (rama `claude/project-thread-8beffg`, sin SQL). Segunda parte de «mapas que cambian»: el mismo sitio
  en varios estados, que el Máster cambia con un clic. Cada momento lleva imagen, cuadrícula, muros, luces, terreno, sombra, sol, figuras y
  visión; las fichas, la niebla, lo explorado y las puertas abiertas son de la escena. `domain/momentos.ts`: el que está puesto vive en la
  escena, y los demás en filas ocultas de `e_escenas` con `momentoDe` (como los encuentros preparados). Acciones `crear-`, `editar-`,
  `cambiar-` y `borrar-momento`, solo del Máster y con deshacer. El mapa de un momento sin enseñar no le llega a la party
  (`mapasSinEstrenar`, en `tablas.ts`), y un objeto puede salir solo en algunos (`pieza.momentos`). En pantalla, `MomentosMesa.tsx`: tira de
  miniaturas arriba a la izquierda, «Preparar» sin que se vea y la ventana de crear o cambiar. Se crean desde el menú de la escena o
  soltando la imagen («Otro momento»). Otra resolución con la misma forma se escala sola y la cámara no se mueve (`encajeDe`, en
  `tablero/vista.ts`); el lienzo funde las dos imágenes. Pruebas: `momentos.test.ts` y `e2e/mesa-momentos.e2e.ts` (Máster y jugadora).
  Límites: mientras se prepara no se ven las fichas; un muro nuevo no aparta a quien tenga encima; sin probar en una tableta de verdad.
- **2026-12-26 · Objetos del mapa** (rama `claude/project-thread-8beffg`, sin SQL; encargo de la dueña). Primera parte de «mapas que
  cambian»; eligió «objetos y momentos» en vez de capas clásicas. El Máster suelta una imagen sobre el mapa y elige si es un objeto o una
  escena nueva. El objeto se arrastra libre (Mayús lo centra en su casilla), se estira y se gira con las asas (Mayús: sin proporción, de 45
  en 45), y con clic derecho se esconde, se bloquea, se renombra, se duplica, se quita o pasa a tapar las fichas (un tejado).
  Reglas en `domain/piezas.ts`: es una fila de `e_fichas` con `pieza` y un actor que no existe (`pieza:<id>`), así que el servidor ya no deja
  moverlo a un jugador ni le manda el escondido, y las reglas no lo ven (`fichasDeEscena` lo aparta). Acciones `poner-pieza`, `editar-pieza` y
  `quitar-pieza`, que se deshacen; duplicar una escena copia sus objetos. Los del suelo los pinta el lienzo (`ponerPiezas`, bajo la
  cuadrícula, la luz y la niebla); los que tapan, `PiezasMesa.tsx`, con los velos de las fichas. Cajón «Objetos del mapa» (`CajonObjetos.tsx`).
  La imagen se guarda en Recursos como «Otro», que solo ve el Máster. Bloqueado, el ratón lo atraviesa: se suelta desde el cajón.
  Pruebas: `piezas.test.ts` y `e2e/mesa-objetos.e2e.ts` (Máster y jugadora). Queda: probarlo en una tableta de verdad; con visión en la
  oscuridad (en gris), los objetos salen en color. La segunda parte, los momentos, justo encima.
- **2026-12-26 · Categorías de cofre del Máster** (rama `claude/project-thread-q39vdn`, sin SQL; encargo de la dueña). Los cinco cofres de serie siguen como
  predeterminados; el Máster crea los suyos o retoca aquellos: nombre, imagen (cerrado y abierto), porcentaje de cada rareza y lo que llevan
  siempre. Lo que se añade a una categoría llega a sus cofres sin abrir (`sorteosDeTipo`: solo se tiran las líneas nuevas o cambiadas). Un cofre suelto
  también puede tener su imagen, y cada línea su probabilidad (`prob`).
  - Dominio: `cofres.ts` (`TipoCofre`, `categoriaDe`, `vistaCofre`, `alDia`), `accionesCofres.ts` (`guardar-tipo-cofre`, `borrar-tipo-cofre`),
    `surtidoCompendio.ts`. Pantalla: `CategoriasCofre.tsx`, `cofresLineas.tsx` (piezas comunes), `ImagenCofre.tsx`. Pruebas en `categoriasCofre.test.ts` y `probar:tablas`.
  - Las categorías van en `Estado.cofres` y en `e_cofres` con `clase: 'tipo'`, siempre solo para el Máster: léelas con `cofresDe` y `tiposCofreDe`, nunca
    `estado.cofres` a pelo. A la party le llega `aspecto` (nombre e imagen), que el reductor copia en cada cofre.
  - El sorteo reparte el porcentaje de cada rareza entre sus objetos: antes pesaba cada objeto, y con muchos legendarios salían de más.
  - Falta: los objetos al azar salen de la biblioteca, no directamente del compendio (hay un botón que trae hasta 40 de un tipo). Una categoría propia no tiene «mejora sorpresa».
- **2026-12-25 · Niebla y oscuridad «naturales» y conjuros que no delatan** (rama `cofre/niebla-natural`, sin SQL; encargo de la dueña).
  Antes, una ficha se veía o no según el **centro** de cada casilla: con media ficha en la niebla desaparecía entera, un punto de niebla
  en el centro la escondía, y con la visión una ficha medio a oscuras salía entera y brillante. Ahora `algunPuntoDeFicha` (`niebla.ts`)
  mira 5×5 puntos por casilla: basta una décima a la vista (`asomaDeLaNiebla`, `fichaVista` en `vision.ts`) y desde ahí se puede usar.
  Lo que sigue tapado no se pinta: al velo de la niebla (`mascaraVisible`) se suma el de la visión (`mascaraVision`, `visionMesa.ts`:
  lo que ve cada ojo sin muros, con luz, visión en la oscuridad, vista ciega y vibración), anidados en `CapaFichas.tsx` (`velos`).
  Conjuros de área: el cartel «N criaturas dentro» y el diálogo solo cuentan y ofrecen lo que se ve (`cuantosVe` en `AreaMesa.tsx`,
  `laVe` en `LanzarConjuro.tsx`); el área sigue dando a todos (decisión de la dueña) y lo que el Máster tiene escondido (ficha o
  instancia `oculta`) sale en el registro y en los dados como «Criatura desconocida» (`sinNombresOcultos`, `encuentro.ts`, usado al
  preparar lanzamiento, daño, repeticiones y salvaciones pendientes). La rueda pulsada mueve el mapa al colocar un área (antes
  `AreaMesa` se comía el `pointerdown`). Pruebas: `niebla.test.ts`, `vision.test.ts`, `visionMesa.test.ts`, `criaturaDesconocida.test.ts`.
  Queda: el Máster también lee «Criatura desconocida» en esas líneas del registro; los ataques sueltos (no de área) no se han tocado.
**2026-12-25 · Cinco botones fuera de la tira** (rama `claude/project-thread-0wz6zv`, sin SQL; encargo de la dueña, para Máster y jugador).
- Quitados de `Mesa.tsx` y `EsqueletoMesa.tsx`: diario, atajos de teclado, deshacer/rehacer, reloj y código de la campaña. Los cuatro del cofre siguen
  en su barra y su menú; los atajos, en Ajustes y con ?; Ctrl+Z y Ctrl+Y siguen valiendo en el tablero.
- Consecuencia: en el tablero ya no se ve si se ha perdido la conexión, y en tableta o móvil no hay deshacer sin ir al cofre.

**2026-12-25 · Sin imagen, se ve el token** (rama `claude/project-thread-b9y556`, sin SQL; encargo de la dueña).
- 470 de las 1343 criaturas del compendio solo traen token, y en el bestiario salía la calavera. `Imagen.tsx`: `ImagenRetrato` (carta) y
  `RetratoFicha` (ficha) enseñan el token entero si no hay imagen o no se puede bajar. Lo usan `Bestiario.tsx` (Máster y party) y `Pnj.tsx`; también
  el tablero de investigación. El token pasa ahora a la party con lo básico (`CAMPOS_BASICOS`); las criaturas pasadas antes lo reciben al
  volver a pasarlas. Prueba: `e2e/bestiario-token.e2e.ts`.

- **2026-12-27, ronda 70 del repaso: los usos de los rasgos contra la tabla de su clase.** `usosRepetidos.test.ts` compara las clases, nivel a nivel, con
  su tabla: espacios, conjuros preparados, furias, canalizar, ki… `esSubidaDeOtro` (`usoTexto.ts`): «Bardic Inspiration (d8)» y «Action Surge (two uses)» de
  2014 no llevan cuenta ni botón propios, y a la ficha guardada se le quitan al subir o al ajustar sus usos. El lector entiende «1d4 long rests», «he or
  she finishes» y «or you cast…»; `reponeAlLanzar` (`conjuros.ts`) devuelve Benign Transposition de 2014 al conjurar. Las invocaciones, dotes y
  razas se han mirado igual y no falta ninguna. También se han pulsado botones al azar en todo el Cofre sin que se rompa. Sin SQL.

**2026-12-25 · Combates simulados contra criaturas del compendio y homebrew** (rama `claude/project-thread-oblfjx`, sin SQL; encargo de la dueña).
- Se han jugado 355 combates con el reductor (60 de los últimos 195, con criaturas homebrew) y varios en el navegador, como Máster y como jugador.
- `accionTexto.ts` (nuevo) lee del texto, en inglés o en español, qué condición deja una acción, cuánto dura, si la salvación se repite, de qué
  otra cuelga, el daño por turno y el área. Lo usan `ataqueCriatura.ts`, `actor.ts`, `turnos.ts` y `porTurno.ts`, así que vale para las fichas ya guardadas.
- Petrificar en dos pasos (gorgón, basilisco): `Consecuencia.siCae` en `salvacionesPendientes.ts`. El tragado queda libre al caer quien traga (`forcejeo.ts`).
- Veneno con salvación, aparte del golpe. Rayos del contemplador de 2014 uno a uno y Multiattack de las homebrew (`plantilla.ts`, `multiataque.ts`).
- Mesa: iconos por nombre de acción (`criatura/iconosAccion.ts`), volar por defecto si apenas anda (`modoHabitual`), aviso al pasar turno con una
  salvación sin tirar (`mesa/avisoPasar.ts`) y duración de la condición en la ficha informativa.
- Queda a mano: el ataque adicional de Pounce y Trampling Charge, que Dive Attack compruebe el vuelo, Reckless, Rampage, Aggressive, Petrifying Gaze,
  Confusing Gaze, el Berserk de los gólems, el sol y el agua bendita del vampiro; y Mirror Image o Blade Ward cuando quien ataca es otro personaje.

**2026-12-25 · «Usar dos pantallas» cuando el navegador bloquea la ventana** (rama `claude/project-thread-c16zpd`, sin SQL; a la dueña no le abría).
- `abrirOtraVentana` (`store/ventanas.ts`) prueba con una ventana suelta y, si no sale, con una pestaña. Si tampoco, `DosPantallas.tsx` ofrece un
  enlace y copiar la dirección. Esa dirección lleva `?abrir=<campaña>`: entra sola si este navegador ya jugaba en ella (`deOtraVentana`, `sesion.ts`).
- La causa en su PC no está confirmada (lo más probable, una extensión). Prueba: `e2e/dos-pantallas.e2e.ts`, con `window.open` bloqueado.

- **2026-12-25 · Criatura desconocida.** Menú de la ficha (Máster): «Esconder su nombre» / «Revelar su nombre». La instancia pasa a llamarse
  «Criatura desconocida N» (`camposNombreOculto`, `encuentro.ts`; campo `desconocida` con su N) y ese nombre sale solo en el mapa, la iniciativa, el chat y la barra.
  No se guarda el de verdad: al revelar vuelve el de su plantilla con su `numero` (`nombreRevelado`), así que no hace falta esconder un campo en el servidor.
  El Máster ve el nombre real en la placa, a trazos (`FichaVista.nombreReal`). Duplicar una desconocida da otra.
  **Por defecto, escondidas** (decisión de la dueña): las que el Máster suelta en el mapa y las de un encuentro guardado salen ya desconocidas
  (`prepararInstancias(…, { desconocida: true })`); las invocaciones de los jugadores, no. Un encuentro guardado con nombre propio lo conserva. Prueba: `criaturaDesconocida.test.ts`. Sin SQL.
  Queda: los jugadores aún pueden cruzarla con el bestiario mirando los datos del navegador, como hasta ahora con las demás.

**2026-12-25 · Vuelve la música de la mesa** (rama `cofre/musica-vuelve`, sin SQL; encargo de la dueña: «vuelve a poner la música»).
- `git revert` de `5fcf771`: vuelven el botón (grupo «Consultar», tras el Diario), el reproductor de `App.tsx`, la música por combate y por escena,
  la acción `musica` y la herramienta de campaña. Las listas guardadas en `party.musica` vuelven a usarse. La tira cuenta 20 botones (`mesa.css`;
  ya había entrado «dos pantallas»). La entrada de abajo, «Fuera la música», queda como historia.
  Se fusiona el 2026-12-25: la dueña primero pidió quitarla (PR 171) y luego se arrepintió; la novedad lleva id nuevo para salir la primera.

- **2026-12-27, ronda 69 del repaso: más rasgos del bestiario y la sorpresa.** En `rasgosCriatura.ts`: `trasHerida` (Regeneration frenada y Fear
  of Fire, como efecto de la criatura hasta el final de su próximo turno; lo pone `herir` en combate), `noSeCura` (enjambres), `pieFirme` (Sure-Footed),
  `armasMagicas`, `sentidoAgudo` (Keen…, casilla en «Tirar por una criatura», sin marcar) y `porSorpresa` (Assassinate y Ambusher de 2014).
  `sorpresaDe` (`apuntar.ts`) dice si el objetivo no ha tenido turno o está sorprendido, y vale también para el Assassinate del pícaro en las dos
  ediciones. Surprise Attack suma su daño (`danosDeRasgo`). La regeneración que pide al menos 1 PV ya no se ofrece a 0. A mano: el agua bendita y el
  sol del vampiro, Slippery, Axiomatic Mind. Sin SQL.

- **2026-12-27, ronda 68 del repaso: lo que estalla al morir y las auras de las criaturas.** `domain/rafagaTexto.ts` lee el rasgo (Death
  Burst, Death Throes, Stench, Fire Aura, Fear Aura, Barbed Hide…: 69 en los JSON) y `comoAccion` lo convierte en una acción con área y salvación, que
  resuelve `ataqueCriatura.ts` con `rafaga: true` (no gasta nada). `domain/rafagas.ts`: a quién pilla, quién es inmune por haberla superado (se mira
  en el registro) y cuándo toca. Al morir lo apunta `herir` en `Instancia.explota`; las auras salen al ver cambiar el turno, sin campos nuevos en el
  encuentro (el SQL no deja a un jugador escribirlos al terminar su turno). Lo saca la ventana del Máster (`vigiaMesa.ts`): sin ella abierta, no sale.
  Las condiciones de una salvación de criatura ya pueden durar y repetirse (`SalvacionCriatura.duracion`, `repite`). A mano: Petrifying Gaze,
  Confusing Gaze y Stony Lethargy (la criatura elige), Horrific Appearance, las nubes de Cinder Hulk y Smoke Mephit 2014, Animated Breath,
  Weight of Sorrow, Poison Weird y la tabla del d8 de Gibbering (sale su texto). Sin SQL.

- **2026-12-27, ronda 67 del repaso: el daño de las criaturas según cómo peguen.** `domain/golpeTexto.ts` lee el «Hit: …» de cada
  ataque: `danoDelGolpe` quita de la ficha lo que era con condición (goblins 2024, a dos manos), pone lo que se perdía (Death Knight,
  Erinyes, los orcos de Gruumsh) y devuelve lo condicional, que `prepararAtaqueCriatura` suma o cambia si toca. Si el primer daño no es el
  del texto, manda lo escrito a mano. `embestidaDe`: Charge, Pounce, Trampling Charge y las de 2024, con su daño, derribo o salvación.
  `domain/embestida.ts`: al mover en su turno se apunta `economia.recta`, el origen del tramo recto. `danosDeRasgo`: Martial Advantage, Sneak
  Attack (una vez por turno, `turnoHecho['extra:…']`) y Wounded Fury. A mano: el ataque adicional de Pounce y Trampling Charge, el
  empujón de la embestida del minotauro 2014, que el Dive Attack exige ir volando, y la embestida fuera de combate. Sin SQL.

- **2026-12-26 · Repaso, ronda 66: los rasgos de las criaturas.** `rasgosCriatura.ts` nuevo: lee la frase del rasgo en el texto de la ficha (`rasgosDe`, `actor.ts`; vale también para la bestia de una forma). Hacen su efecto
  Pack Tactics (57), Blood Frenzy, Bloodied Fury y Frenzy, Wounded Fury (la ventaja), Terror Frenzy, Grappler, Poor Depth Perception, Aura of Authority y Marshal Undead 2024 (`contraObjetivo` y `prepararSalvacion`), Flyby y Agile
  (`avisosOportunidad`), Avoidance (`evasionDe`), Absorption (daño directo, por tipos, de área y de otra criatura) y Relentless 2014. Undead Fortitude: el golpe apunta la CD en `Instancia.aguanta` y la tira la ventana del Máster
  (`aguante.ts`, acción `aguantar-golpe`). Flyby: si nadie ha elegido velocidad, vuela quien vuela más de lo que anda. A mano: los 2d6 de más de Wounded Fury, Marshal Undead 2014 (contra expulsar), Fear of Fire y Aversion to Fire,
  Displacement, Diabolic Ward, Reckless, Charge y Pounce, Death Burst, y las auras al empezar el turno (Stench, Fire Aura). Sin SQL.

- **2026-12-26 · Repaso, ronda 65: devolver el golpe.** `devolverGolpe.ts` nuevo: `represaliasContra` (lo que recibe quien da a alguien) y `conRepresalias` (al atacar un personaje, los dados viajan en la tarjeta y
  `trasGolpe.ts` los aplica si impacta). Efectos con `devuelve`: Fire Shield, Armor of Agathys (se va con sus PV temporales), Shadow of Moil, Death Armor, Llamas de Phlegethos y la Represalia de la magia salvaje de 2014;
  Shadowmoor Hexer. Las criaturas que queman a quien las golpea (balor, azer, remorhaz, elemental de fuego, salamandra, pudin negro…) se leen de su texto en `disparosDe`. A mano: Animated Breath (según su forma), Holy Aura,
  tocarlas sin atacar, el cuento del vengador del bardo y Reaper's Scream. Sin SQL.

- **2026-12-26 · Repaso, ronda 64: zonas en las que no se ve.** `zonasOpacas.ts` nuevo: Darkness, Maddening Darkness, Dark Star, Hunger of Hadar, Fog Cloud, Cloudkill, Stinking
  Cloud, Incendiary Cloud, Sleet Storm y los muros opacos tapan la vista por dentro y de lado a lado. Entra por `veA` (`visionMesa.ts`), así que vale para atacar, los ataques de oportunidad
  y esconderse, también sin la visión de la escena encendida. Vista ciega, siempre; visión verdadera, Devil's Sight y los diablos, solo en la oscuridad mágica; `area.veDentro` para la de Eyes of the
  Dark y Shadow Arts 2024. `conAreaDeEspacio` (`espacioMayor.ts`): el área que crece con el espacio. Shadow of Moil. A mano: las fichas de dentro se siguen viendo en la pantalla, el humo de
  Pyrotechnics, Storm of Vengeance desde el quinto asalto y el daño de Shadow of Moil a quien te golpea. Sin SQL.

- **2026-12-26 · Ronda 63 del repaso: la invisibilidad no hacía nada** (`claude/project-thread-q8ut4l`). `Invisibility`, `Greater Invisibility` y
  `Mislead` solo dejaban una nota. Ahora ponen el estado, atado al conjuro (`lleva` y `aparte` en `efectosConjuro.ts`), y `acabarAl` (`uso.ts`)
  lo quita solo a quien ataca o lanza; si era el último, acaba la concentración. `invisibles.ts` lee la de las criaturas y los objetos; la que
  5etools apunta como rasgo («casts Invisibility on itself») pasa a acción en `plantilla.ts`, y el acechador invisible nace con ella. `dobles.ts`:
  Mirror Image ante el ataque de una criatura. También Expeditious Retreat, Blade Ward 2024, Feign Death y el 1d4+1 de Time Stop.
  A mano: Mirror Image y Blade Ward cuando ataca un personaje, Cloak of Invisibility 2014 (cuenta minutos), quitarse el anillo, el plano etéreo de
  Blink, los ataques de Swift Quiver. Sin SQL.

- **2026-12-25 · Ronda 62: Dispel Magic, Remove Curse y rasgos que solo dejaban texto.** `disipar.ts`: los dos conjuros gastaban el espacio y no hacían nada. Ahora se marca a uno y se acaban los conjuros que lleva
  (`conjurosSobre`): solos hasta el nivel 3 o el del espacio, y los demás con su prueba contra 10 + nivel. Solo en él: a los demás les sigue. El nivel sale de la tarjeta del registro o de la ficha de quien lo
  lanzó; si no se sabe, se dice. La prueba usa la hoja (`pruebaDeConjuro`), también en Counterspell 2014, con Improved Abjuration y Spell Breaker. `nivelEfectivo.ts`: Split Enchantment y Empowered
  Transmutation (2024). Tactical Master, tres interruptores (`pasivas.ts`). `revela` en una opción: Hunter's Sense y Know Your Enemy 2024. Además Hidden Paths, Distant Strike, Exceptional Training, Unfailing
  Inspiration y Tipsy Sway. A mano: acabar con el conjuro de un área o de un objeto, el turno perdido al acabar Haste, Dispel Magic como acción adicional (Spell Breaker) y Rage beyond Death. Sin SQL.

- **2026-12-25 · Ronda 61: rasgos que mejoran a otro, y las tablas.** `mejorasDeRasgo.ts` (`REGLAS_MEJORA`), unos 27 rasgos de nivel 3 a 17 que solo dejaban su texto: Psionic Strike, Telekinetic Thrust y Adept,
  Team Tactics, Ferocious Charger, Ancestral Protectors, Master of Hexes, Order's Wrath, Thunderbolt Strike, Benign Transposition… `tabla` en una opción (`rasgosAuto.ts`): lo que sale es la fila de la tabla que
  lleva dentro el texto, y la tarjeta la enseña (Wild Magic Surge, Tales y Spirits from Beyond); con Controlled Chaos, Controlled Surge o Mystical Connection, dos tiradas que no se suman. `objetivosDeRasgo`: un
  objetivo más en el conjuro (Reaper, Split Enchantment 2014, Moon Fire). Aparte: Death Strike ×2 (`atajosDano.ts`), Protective Bond (`proteger.ts`), Psi-Bolstered Knack (`respuestasRasgo.ts`) e Improved Armorer
  (`hoja.ts`). `DESCRIPCION_MAX` pasa de 4000 a 6000: las dos tablas de Wild Magic Surge se cortaban, y `conSubclasesAlDia` completa las fichas ya guardadas. A mano: que otros vinculados reciban el
  daño, la resistencia de Expansive Bond, Tactical Master y Empowered Transmutation. Sin SQL.

- **2026-12-25 · Ronda 60: lo que se elige cada vez ya hace su efecto.** `efectosElegidos.ts` (`REGLAS_ELEGIDAS`, tras `REGLAS_SUBCLASE`), 18 rasgos. Salían en cartas de `opcionesUso.ts` que solo dejaban
  texto: Cunning Strike (con Envenom Weapons), Devious Strikes, Open Hand Technique (2014 y 2024), Wild Surge y Unstable Backlash, Bolstering Magic, Infectious Fury, Blade Flourish, Rallying Surge,
  Elemental Rebuke, Stalker's Flurry 2024, Gravity Well, Heart of the Storm, Lunar Phenomenon y Spell Breaker 2014. Y su botón solo gastaba: Moon's Inspiration (con Eventide's Splendor), Blessing of
  Moonlight, Destructive Wrath, One with the Blade y Radiant Sun Bolt, que además es un ataque de la hoja (`ARMAS_SUBCLASE`). El Ataque furtivo se ofrece también con los dados que deja Golpe astuto
  (`furtivoAstuto`). En el daño ya tirado (`atajosDano.ts`): Deft Strike, Destructive Wrath y Spell Bombardment; en la prueba, Magical Guidance; al recibir un golpe, Perfected Bond. Interruptor
  «Empowered Strikes» (monje 2024): golpes sin armas de fuerza. `efectoMio`: lo que un golpe deja en quien lo da. En la ficha, las cartas ya no salen si el botón de usar tiene esas opciones.
  **A mano:** que Golpe astuto siga a un Ataque furtivo y su kit de venenos, el 2d6 de Envenom Weapons al repetir la salvación y su resistencia, el tamaño en Trip, lo que suma el dado al empujón de
  Mobile Flourish, +1 a la CA de los aliados en Wild Surge, los 5 puntos de Lunar Phenomenon, partir el golpe del draco (Perfected Bond), Empowered Healing, Combat Inspiration 2024 y Magical Ammunition. Sin SQL.

- **2026-12-25 · Ronda 59: conjuros que se pagan con una reserva de la clase.** `conjurosPagados.ts`: Shadow Arts (2014 y Darkness de 2024), Searing Arc Strike, Empty Body (Astral Projection), War God's
  Blessing 2024 y Eyes of the Dark 2014 dejaban su texto y un botón que solo gastaba. Ahora `conConjurosDeSubclase` pone los conjuros como innatos con su precio en el coste («2 Ki», «1 Foco», «1
  Canalizar», «2 Hechicería») y `conjuros.ts` lo cobra (`precioDe`, `reservaParaConjuro`), también en fichas de antes. `topeDePrecio`: más ki, más nivel (disciplinas de los cuatro elementos y Searing Arc
  Strike). Minor Illusion de los monjes de la Sombra y Darkness del hechicero de las sombras faltaban en la ficha. Psionic Sorcery (2014 y 2024) es un pago más al lanzar (`pagosDote.ts`, `psionica`), detrás
  de los espacios. La barra y el libro dicen cuántas veces quedan.
  **A mano:** ver dentro de esa Darkness y moverla (va en la tarjeta), que Burning Hands vaya justo tras Atacar, y volver a usar Telekinetic Master con un dado psiónico. Sin SQL.

- **2026-12-25 · Ronda 58: rasgos de subclase cuyo botón solo gastaba el uso.** `efectosSubclase.ts` (`REGLAS_SUBCLASE`, tras `REGLAS_SUELTAS` en `reglaEfecto`), 18 rasgos: Invoke Duplicity
  (con Improved Duplicity y Trickster's Transposition), Twilight Sanctuary, Elemental Smite, Knowledge of the Ages, Guarded Mind, Elemental Affinity 2014, Wind Soul, Universal Speech, Telepathic
  Speech, Awakened Mind 2024, Cloak of Shadows 2024, Inspiring Movement, Hold the Line, Aura of Conquest, Smite of Protection, Deflecting Shroud, Power Surge y Modify Magic 2024. `mediaCobertura.ts`:
  Twilight Shroud, Fortified Position y Smite of Protection dan media cobertura en `apuntar.ts` (no se suma a la de un muro) y +2 a salv. DES como aura. Land's Stride quita el terreno difícil
  pintado y el de otras criaturas (`dificilDe`), no el de los conjuros. Una opción con `coste: 0` ya no dice «gasta 1 uso».
  **A mano:** dónde está el duplicado (no tiene ficha), lanzar conjuros desde él, el turno en que se reparte el santuario, la prueba para soltarse del Dao, el aliado de Inspiring Movement, ganar
  oleadas de Power Surge, la ventaja contra plantas de Land's Stride y la competencia con herramientas de Knowledge of the Ages.
  **Vistos y sin hacer:** Radiant Sun Bolt, el daño de fuerza de Empowered Strikes y Exceptional
  Training, Envenom Weapons y Moon's Inspiration. Sin SQL.

- **2026-12-25 · Ronda 57: textos del compendio con el libro en el sitio del nombre.** `una()` (`scripts/5etools/texto.ts`) leía mal qué parte de `{@classFeature}`,
  `{@subclassFeature}` y `{@card}` es el texto: 14 rasgos de 2024 decían «EFA», «RHW», «FRHoF» o «XPHB» y las dos barajas (Deck of Wonder, Deck of Many More Things) no nombraban
  sus cartas. Corregido el importador y, en los JSON, **solo** esos textos, el de Smoke Grenade y el requisito de Druidic y Blessed Warrior. Los personajes ya creados lo leen bien con
  `textoReparado.ts`. Trinquete en `datos.test.ts`.
  **Ojo al regenerar:** volver a escribir `hechizos`, `objetos`, `magicos` y `razas` enteros hoy cambia cientos de campos que no tocan: Prayer of Healing 2024 volvería a 6 objetivos con
  modificador (`curado2024.ts` no le gana a `lanzamientos.ts`), las linternas mágicas saldrían con icono de espada y volvería la nota «Sabe Común» a las razas. Comparar antes de guardar. Sin SQL.

- **2026-12-25 · Ronda 56: choques entre los PR 209 a 212 y los rasgos.** `puedeRitual` dejaba sin ritual a Pact of the Chain (2014) y Strixhaven Mascot:
  arreglado por el origen del conjuro. Los que dicen «only as a ritual» se leen de la frase (`soloRitualDeFrase`, `conjurosSubclase.ts`) y llevan `soloRitual`: Spirit Seeker,
  Spirit Walker, Animal Speaker, Nature Speaker y Knightly Envoy, que no daban ningún conjuro. Ritual Caster (2014) y Book of Ancient Secrets ya no ofrecen espacios.
  `percibeInvisible` (`visionMesa.ts`): vista ciega, visión verdadera y Ver invisibilidad valen en `leVe` y quitan la desventaja contra un invisible. Pruebas: `rituales.test.ts` y
  `percibir.test.ts`. A mano: la ventaja de quien ataca siendo invisible no se quita sola si su objetivo lo percibe. Sin SQL.

- **2026-12-25 · Ronda 55: rasgos siempre puestos que la app no aplicaba.** Comparada la ficha con y sin cada rasgo a nivel 20. Hacen ya su
  efecto 19 (prueba: `pasivasSueltas.test.ts`). Overchannel (2014 y 2024) es botón de la barra: el próximo conjuro de nivel 1 a 5 sale al máximo y
  cobra su daño desde la segunda vez (`sobrecanalizar.ts`); en un conjuro de ataque también se ofrece en la tirada de daño, y ahí el daño que cuesta se
  tira a mano. Solos: Silver Tongue, Ear for Deceit (2014), Inescapable Destruction, Grave Power, Grave Touched (2024), Song of Rest (2014),
  Hunter's Rime (2024), Grasping Tentacles, Mighty Summoner, Fancy Footwork (2014), Leading Evasion (2024). Al atacar: Unerring Accuracy y Eye for Weakness (2014).
  Botones sin coste: Tactical Shift, Instinctive Pounce, Relentless Avenger, Rallying Cry y Drunken Technique. La app no comprueba que vayan con lo
  suyo (Second Wind, Furia, el ataque de oportunidad, la Ráfaga), que el conjuro de Overchannel sea de mago, ni que una criatura invocada con Mighty
  Summoner golpee como mágica. A mano: Improved Warding Flare, Dread Incarnate, Envenom Weapons, Bestial Fury, Magical Inspiration, Order's Wrath,
  Thunderbolt Strike, Guardian Spirit, Empowered Transmutation, Spellfire Burst. Arreglo: el rótulo «¡Crítico!» o «Pifia» sobre el objetivo no salía
  con conjuros de ataque (`GolpesPv.tsx`); hacía fallar a veces la e2e `mesa-objetivos`. Sin SQL.

**2026-12-25 · Siete reglas de combate revisadas** (`cofre/reglas-combate`, sin SQL; pruebas en `reglasCombate.test.ts`)
- **Crítico a 0 PV = dos fallos:** el daño lleva `critico` desde el ataque de criatura (`danosDe`/`esCritico`, `ventanaRespuesta.ts`) y desde la tirada de daño de un personaje (`danoCritico`, `aplicar.ts`) hasta `recibirDano`.
- **Inconsciente cae derribado** y sigue así al despertar (`conDerribado`, `condiciones.ts`); `contraObjetivo` trata al inconsciente como derribado aunque nadie lo marque.
- **Sorpresa 2014:** sin reacción hasta que pase su puesto en la primera ronda (`sorprendidoSinReaccion`, `economia.ts`: el máximo de reacciones es 0).
- **Iniciativa de criaturas:** desventaja por lo que estorba a las pruebas (envenenado, asustado, agotamiento 2014) y −2 por nivel de agotamiento 2024 (`bonoIniciativa`).
- **Regeneración a 0 PV:** el trol no se salta su turno (`regeneraACero`, `iniciativa.ts`).
- **Un solo bando:** `hostiles` sale de `afiliacionDe` (`hudMesa.ts`, `delLadoDeLaParty`): los «no agresivos» y lo invocado pelean con la party.
- **«Que te vea»:** `leVe` (`visionMesa.ts`) en los avisos de oportunidad, en `puedeAtaqueOportunidad` y en la desventaja por enemigo pegado.

**2026-12-26 · Conjuros que un rasgo deja lanzar gratis** (repaso general, ronda 54, sin SQL)
- `conjurosDeFrase` solo entendía «una vez» o «dos veces» y solo si la frase decía «always prepared». Lo demás va en `conjurosGratis.ts`, con sus veces y su descanso, y sube con el nivel y la característica (`ajustarUsosPorNivel`).
- **Con espacios o gratis:** Misty Wanderer, Steps of the Fey, Star Map (2014 y 2024), Mapping Magic, Grasping Tentacles, Phantasmal Creatures (sin espacio, la criatura sale con la mitad de PV), Natural Recovery 2024 y Conjuros insignia.
- **Solo con los usos del rasgo** (conjuro aparte, `innato`): Restorative Reagents, Chemical Mastery, Superior Atlas, Refined Reanimation, Voice of Death, Telekinetic Master 2014, Shapechanger 2014, Consult the Spirits y Walker in Dreams (un uso para todos).
- **Arreglado:** Hunter's Mark del explorador de 2024 se quedaba en 2 usos; son 3, 4, 5 y 6 a los niveles 5, 9, 13 y 17.
- Fey Reinforcements trae a su feérico, con o sin concentración, como Dragon Companion.
- **A mano:** Mantle of Majesty, Ethereal Step, Bewitching Magic, Dispelling Recovery, Mind Magic, Divine Intervention 2024, Waxing and Waning y el Suggestion de Read Thoughts; Shapechanger 2014 no limita la bestia a VD 1.

**2026-12-26 · El daño que un rasgo suma al golpe** (repaso general, ronda 53, sin SQL)
- **Salen en la tarjeta del golpe** («+ 1d8 radiante», `golpesDeRasgo.ts`): Divine Strike (los 9 dominios de 2014), Blessed Strikes (2014 y 2024), Elemental Fury, Divine Fury (2014 y 2024), Frenzy 2024, Dreadful Strikes (2014 y 2024), Frigid Explorer, Genie's Wrath, Dread Ambusher 2014, Circle of Mortality 2024, Ancient Might, Body of the Astral Self, Elemental Epitome, Assassinate 2024 y Grave Touched. Lifedrinker de 2014 suma siempre con el arma del pacto.
- **Una vez por turno de verdad:** al sumarlo en combate deja su marca y no se vuelve a ofrecer (`marcasDeExtras`); también el Ataque furtivo, Colossus Slayer y los demás. Si el tipo se elige, se suma uno (`grupo`).
- **Arreglado:** los daños de marca que se eligen (Favored Foe) no se ofrecían nunca. Con ellos van Slayer's Prey y Planar Warrior.
- **En la barra y con efecto:** Brutal Strike (los cuatro efectos y 2d10 al 17), Arcane Jolt (4d6 al 15), Gathered Swarm con Mighty Swarm, Elemental Cleaver (2d6 al 14) y Arms of the Astral Self, que no dejaba su estado. Antes estaban fijos en `opcionesUso.ts`, sin crecer con el nivel.
- **Furia:** alcance de Giant's Havoc y Demiurgic Colossus, y su bono al lanzar; Battering Roots; Mindless Rage; Fanatical Focus; PV temporales de Vitality of the Tree y Reckless Abandon. Además, Chemical Mastery y los PV temporales de Restorative Reagents.
- **A mano:** Blessed Strikes de 2014 y Circle of Mortality con conjuros, el tipo de daño del arma imbuida, el segundo efecto de Brutal Strike al 17, Life-Giving Force, Instinctive Pounce y el daño doble de Death Strike.

**2026-12-26 · Rasgos que solo dejaban su texto** (repaso general, ronda 52, sin SQL)
- De 567 rasgos de clase con botón a nivel 20, 168 decían «deja su texto en el registro». Quedan unos 75: los que piden hablar con el Máster (telepatía, detectar, ilusiones) y los de «a mano».
- **En la barra y con efecto** (`efectosSueltos.ts`): Experimental Elixir, The Third Eye, Spirit Totem, Strength of the Grave y Power of Shadow, Soul of Artifice, Insightful Fighting, Eye for Detail, Fast Hands, Tempestuous Magic, Skirmisher, Wings Unfurled, Adjust Density, Blessing of the Forge, Clockwork Cavalcade, Telekinetic Movement, Master Transmuter, Frenzy de 2014 y Arcane Charge.
- **En los botones comunes:** Vanish (esconderse) y Master of Tactics (ayudar, a 30 pies). **En la tarjeta de la tirada:** Countercharm de 2024, Chronal Shift y Restore Balance.
- `furtivo.ts`: Rakish Audacity, la marca de Insightful Fighting, y las criaturas de la party cuentan como aliadas.
- `lemaDeRasgo` (`misReacciones.ts`): lo que la app ofrece sola dice qué hace. El ataque de War Priest de 2024 se leía mal y gastaba la acción.
- **A mano:** maldiciones y agotamiento de Master Transmuter, el d20 de Engaño contra Insightful Fighting, las curas del unicornio, el agotamiento al acabar Frenzy, Hunter's Sense y Know Your Enemy (el jugador no recibe las defensas del enemigo), Arcane Armor, Weapon Bond, Lunar Empowerment.
- `captura-barra.ts`: `--ligero`.

**2026-12-26 · El segundo ataque de Cleave y de Horde Breaker** (repaso general, ronda 51, sin SQL)
- `otroAtaque.ts`: con el primero resuelto, `siguePaso.ts` ofrece otro contra cada enemigo a 5 pies de él y a su alcance. No gasta nada; `Economia.otros` apunta que ya se hizo este turno. El daño de Cleave va sin el modificador positivo (`RefAtaque.sinMod`).
- Solo en combate, en su turno y con las fichas en el mapa. Con el gasto de acciones sin automatizar, la app no recuerda que ya se usó.
- `captura-barra.ts`: `--lobo2 x,y`, maestrías en `--rasgos` («Greataxe (Cleave)») y esperas en `--clic` («4000ms»).

**2026-12-26 · Opciones de subclase que no hacían nada** (repaso general, rondas 49 y 50, sin SQL)
- La opción elegida se guarda como «Título: Opción» (`REGLAS_TEXTO`), y muchas eran solo texto. Ahora: pasivas en `pasivasNivel.ts`, botones en `opcionesSubclase.ts`, lo que depende del mapa en `opcionesMapa.ts`.
- **Hace su efecto:** tótem 2014 (oso, alce, águila, lobo; oso de carga; oso y águila de nivel 14), Aspect of the Wilds 2024, Storm Soul (mar), Shielding Storm, cazador en las dos ediciones (Colossus Slayer, Escape the Horde, Multiattack Defense; Steel Will y Evasion de 2014).
- **En la barra:** Rage of the Wilds, Power of the Wilds y Rage of the Gods (2024), que se tomaban por la Furia y gastaban sus usos; Storm Aura y Raging Storm; el águila de nivel 3 y el alce, el tigre y el lobo de nivel 14; Superior Hunter's Prey (2024).
- `EfectoTemporal.mientras`: un efecto que se va cuando acaba otro del mismo personaje (`acabarLoQueDepende`).
- **Nota:** el salto del tigre, la vista del águila, el «Grande o menor» al derribar. **A mano:** las dos competencias del Aspecto de la bestia: tigre.
- Ronda 49: la muestra de un rasgo homebrew empieza en el nivel del personaje, y letra y botones del editor de personaje y del taller de criaturas.

**2026-12-26 · Otros 19 objetos mágicos** (repaso general, ronda 47, sin SQL)
- En `TABLA` de `pasivasObjeto.ts`: daño de más a un botón (Staff of Striking y el de Devlin, Bloodaxe, Corpse Slayer, Lightbringer, Woodcutter's Axe, Waythe, las dos Backbiting), al sacar un 20 (Fane-Eater, Vicious +1), iniciativa (Weapon of Warning 2024, Scorpion Armor), ventajas y defensas (Dragonguard, Mind Carapace, Obsidian Flint, Bracers of Celerity, Amulet of Protection from Turning) y el aviso de Mage Breaker.
- Periapt of Wound Closure: `tirarDadosGolpe` cura el doble; en 2024 una salvación de muerte fallida cuenta como un 10. En 2014, estabilizarse al empezar el turno queda en nota.
- Ronda 48: cada carga del bastón es un botón de 1d6 (hasta tres, las que le queden) y se resta al tirar el daño (`CONDICION_CARGA`, `idCargasGolpe`).
- A mano: el Sigilo de Scorpion Armor y Serpent Scale (sus datos no traen la armadura), Defender, Moonblade, escoba y alfombra voladoras, munición de Slaying.

**2026-12-26 · Arcane Vigor, mithral y cota élfica** (repaso general, ronda 46, sin SQL)
- `dadosVitales.ts`: Arcane Vigor (2024) se lanza con un dado de golpe o con todos los que deje el espacio, cura con el modificador y los gasta, del más grande al más pequeño. Sin dados, lo dice y no gasta el espacio.
- `datosArmadura` (`pasivasObjeto.ts`): el mithral quita la desventaja en Sigilo y la Fuerza mínima, también en armaduras ya guardadas. `vaSinCompetencia`: Elven Chain de 2014.
- Sigue a mano: elegir un número intermedio de dados con espacios altos, y el dado de golpe del aliado en Wither and Bloom.

**2026-12-26 · El daño que espera a las salvaciones, y repaso del creador** (repaso general, ronda 45, sin SQL)
- «Tirar el daño» sobre la barra caducaba a los 3 minutos de lanzar, aunque aún faltaran salvaciones: con salvación dura 15 (`VIGENCIA_ESPERA`).
- Creador: nombres largos en dos líneas, enlace a la clase en Conjuros sin clase, y el Resumen ya no enseña un «1» suelto.
- Recorridos a mano el creador (Mago 2024, Clérigo 2014) y la subida de nivel buscando botones que se mueven: ninguno.

**2026-12-26 · Botones que se movían al pulsarlos** (repaso general, ronda 44, sin SQL)
- **Bandeja de dados:** «Tirar» salía al elegir el primer dado y la bandeja, anclada abajo, crecía: dos clics en el d20 daban 1d20 + 1d100. Ahora está
  siempre, abajo del todo y pegado (`.dados-tirar`). En móvil apaisado medía 20 px de alto: su tope era un porcentaje del botón redondo, no del lienzo (`--alto`).
- `e2e/mesa-movil.e2e.ts` daba la tira de 20 px por buena: ahora pide alto, «Tirar» a la vista y que la fila no se mueva al pulsarla.
- **Encuentros y Criaturas:** `useBuscarCompendio` congela la lista de cada búsqueda y la traída se queda en su fila, con cuántas van; el buscador de un
  encuentro va encima de las que ya lleva. **Despensa:** los botones de saciedad, arriba de la fila.
- Un `title` que solo son indicaciones («Clic: añadir…») salía dos veces en su ficha (`fichaDeTitulo`).

**2026-12-26 · La Mesa en el móvil y el daño que lanza el Máster** (repaso general, ronda 43, sin SQL)
- Al Máster no le salía «Tirar el daño» sobre la barra si lanzaba por un personaje o repetía un área suya: solo en el registro. `marcarLanzado`
  (`store/ataquesPropios.ts`) apunta también conjuros, rasgos y áreas.
- **Registro:** lo que se abre solo tras lanzar o usar algo pasa por `chat.ensenar()`, que en la Mesa de un móvil no lo abre (ocupaba toda la pantalla).
- Móvil en vertical: los iconos de estado iban encima del botón de la acción; ahora, en su fila. La tira de lanzar se apilaba en tres pisos en
  tableta. Avisos y cartel del área, por debajo de la iniciativa y de los mandos del Máster.
- Mirados sin fallos, en vertical y apaisado, los cajones del Máster (pinceles, escenas, criaturas, botín, más, vista y ajustes). Con Chromium a esos tamaños, no con un teléfono.

**2026-12-26 · Cuatro conjuros que se resolvían a mano** (repaso general, ronda 42, sin SQL)
- **Melf's Acid Arrow** ofrece la mitad del daño al fallar (`falloMitad`), con lo que suba el espacio. **Goodberry** deja diez bayas con su botón (acción en 2014,
  adicional en 2024). **Guardian of Faith** tiene su zona: avisa a los enemigos que se acercan a 10 pies (y en 2024, a los que empiezan ahí su turno).
  **Power Word Fortify** reparte los 120 PV temporales a partes iguales entre los elegidos (`reparte`).
- Un daño sin dados ya no espera a la mesa de dados (`lanzarDados`): tardaba hasta 15 segundos.
- A mano: quitar al guardián cuando sume 60 de daño, repartir Fortify de otra forma, y Ray of Enfeeblement (restar un dado al daño no está en el motor).

**2026-12-26 · Áreas que solo salvan una vez** (repaso general, ronda 41, sin SQL)
- Hypnotic Pattern, Faerie Fire, Entangle, Confusion, Slow, Weird, Fear y otros (las dos ediciones) pedían otra salvación al empezar cada turno dentro de su área,
  aunque su texto no lo dice. Ahora su área lleva `cuando: 'mano'` (`seRepite`, `areasMesa.ts`): no avisa sola, pero su icono sigue dejando «Tirar para los de
  dentro» (sirve para hacer estallar Delayed Blast Fireball). Los conjuros caseros siguen como estaban: su texto no se puede leer.

**2026-12-26 · Áreas que esperan y la explosión de Ice Knife** (repaso general, ronda 40, sin SQL)
- Los conjuros cuyo texto solo da a quien entra o empieza (o acaba) el turno dentro no tocan a nadie al ponerlos en combate (`esperaDentro`, `areasMesa.ts`; la
  lista, en `areaEspera.test.ts`). Fuera de combate no hay turnos: siguen tirando al lanzarlos. Las emanaciones de 2024 se quedan como estaban: su texto no
  dice si aparecer sobre alguien es «entrar» en su casilla.
- **Ice Knife** (las dos ediciones): 1d10 si impacta y, siempre, 2d6 de frío con salvación de DES al objetivo y a quien tenga a 5 pies (`explota`, `efectosConjuro.ts`).
- Diez conjuros de área sin plantilla ya la tienen (`areaSuelta`, `alcances.ts`): el compendio no leía su forma de decirlo.
- Lo que sale de quien lanza nunca le pilla a él (`AreaMesa.tsx`); los de «each creature of your choice» dejan fuera a los suyos, como Spirit Guardians
  (`designaInafectados`). Incluir a un aliado a propósito, a mano.
- A mano: Fire Storm y Grave Ground (sus cubos se colocan sueltos), y la explosión de Thunder Step.

**2026-12-25 · Shillelagh, Grease y textos al día** (repaso general, ronda 39, sin SQL)
- **Shillelagh** cambia el arma en la ficha y en la barra (`garroteDe`, `trucosArma.ts`): clava o bastón, 1d8 (2024: 1d10, 1d12 y 2d6 a los niveles 5, 11 y 17)
  y la característica de conjuros si es mejor que la Fuerza; la del propio truco si lo da una dote o una raza. El arma se elige sola: la de la mano principal.
- **Grease**, en 2014 y 2024: terreno difícil, y quien falla (al ponerla, al entrar o al acabar su turno) cae derribado. Antes solo lo decía el texto.
- Cloud of Daggers, Moonbeam, Cloudkill, Incendiary Cloud, Thunderwave, Thorn Whip, Witch Bolt, Warding Bond y Heat Metal decían que había que hacer a mano lo que
  la app ya hacía; ahora dicen solo lo que queda (mover el área).
- Un cuadrado o un cubo se encaja con sus lados en las líneas (`aRejilla`): la ronda 37 dejaba centrarlo en una casilla y uno de 10 pies pillaba 3 × 3.
- A mano: que el daño de Shillelagh sea de fuerza (2024), y que acabe al soltar el arma.

**2026-12-25 · Áreas lanzadas sin nadie dentro** (repaso general, ronda 38, sin SQL)
- Un conjuro cuya área se queda en el mapa (Spirit Guardians, Moonbeam…) ya no pide «tirar su daño» si al lanzarlo no hay nadie dentro: a quien entre le sale
  su aviso, y fuera de combate está «Tirar para los de dentro» en su icono. Los instantáneos y los que se lanzan sin mapa siguen como estaban.

**2026-12-25 · Avisos de área con un toque y terreno difícil limpio** (repaso general, rondas 36 y 37, sin SQL)
- «Tirar salvación» y «Tirar daño» del aviso de un área ponían su tarjeta y pedían otro toque para lo mismo. Ahora tiran a la primera (`alSalir` en
  `BotonPendiente` y `TarjetaPaso`). Si hay algo que decidir antes (Absorber elementos), espera como hasta ahora. El daño tras una salvación sigue con su botón.
- Un área que se pone suelta (esfera, cilindro, cubo) se encaja en el centro o la esquina de una casilla (`plantillaDe`): antes quedaba donde cayera el puntero y
  pillaba una casilla de más por un lado y no por el otro.
- El terreno difícil se dibuja como una sola mancha con borde solo por fuera (`trazadoZonas`), sin una raya por fila ni doble rayado donde se pisan dos zonas.

**2026-12-25 · Áreas que se mueven encima de alguien** (repaso general, ronda 35, sin SQL)
- Los conjuros que dicen «whenever the Emanation enters a creature's space» o parecido (12 de 2024 y Whirlwind de 2014, `tocaAlLlegar`) avisan a quien les cae
  encima: al andar quien los lleva (Spirit Guardians, por cada casilla del camino) o al moverlos por el mapa (Moonbeam, donde acaban: el camino no se cuenta).
  Una vez por turno, y no a quien ya le tocó al lanzarlo en ese turno. Se apunta en el área (`AreaEnMapa.barrido`): quien la mueve solo puede escribir en lo suyo.
- El asa de un área que va con quien la lanza está en su borde de arriba: en el centro tapaba su ficha y no se podía agarrar para andar.

**2026-12-25 · Entrar y andar por un área** (repaso general, ronda 34, sin SQL)
- Módulo nuevo `domain/pisadas.ts`: al mover una ficha en combate apunta en quien se mueve (`turnoHecho`: `entra:` y `pies:`) las áreas que pisa por el camino.
  Va en el actor y no en su ficha del mapa porque el servidor solo deja a un jugador cambiar el sitio de esta. Teletransportarse no pisa nada.
- **Spike Growth** (2014 y 2024) hacía 2d4 a los de dentro al lanzarlo y otra vez al empezar su turno, sin moverse. Ahora no hace nada quieto: cobra 2d4 por
  cada 5 pies que se anda dentro (`ReglaConjuro.porPies`), de una vez y sumado, y también a quien empujan. Es terreno difícil.
- Quien **cruza** un área que dice «enters the area» (Moonbeam, Web, Cloudkill, Insect Plague, Spirit Guardians… `tocaAlEntrar`) recibe el aviso aunque acabe fuera,
  una vez por turno, y también a quien meten en ella fuera de su turno. Abrojos, bolas, trampa de caza y Snare avisan solos al pisarlos.
- A mano: notar los pinchos camuflados. Las áreas puestas antes de este cambio siguen como estaban.

**2026-12-25 · Healer's Kit, abrojos, bolas y trampa de caza** (repaso general, ronda 33, sin SQL)
- `domain/consumibles.ts`: el Healer's Kit estabiliza y gasta uno de sus diez usos (los de la unidad abierta van en `cargas`; `usosQueQuedan`). En quien no
  está a 0 PV avisa y no gasta. Caltrops, Ball Bearings y Hunting Trap, en 2014 y 2024, dejan su área puesta (`soloAlEntrar`, `AreaEnMapa.cuando: 'entrar'`):
  no le pasa nada a nadie al ponerla ni al empezar el turno dentro.
- Un daño fijo sin dados (los abrojos: 1) ya se puede tirar en lo que se lanza (`prepararTiradaHab`, `prepararDanoConjuro`).
- **A mano:** al entrar alguien hay que pulsar el área («Tirar para los de dentro»), también en los conjuros; ir a mitad de velocidad para no salvar (2014);
  el 1 de daño por cada intento fallido de soltarse de la trampa; recoger la trampa o los abrojos. Atar con Manacles, Rope o Chain sigue siendo texto.

**2026-12-25 · La Mesa en un móvil apaisado** (repaso general, ronda 32, sin SQL)
- A 844 × 390 el lienzo compacto se encogía al 54 % y la barra, en dos filas, ocupaba el 31 % del alto. Ahora el diseño baja hasta 560 de alto
  (`ALTO_APAISADO`, `ui/lienzo.ts`: 70 %) y, con `esApaisado`, la Mesa lleva la clase `.apaisada`: barra en una fila (`altoBarra(…, unaFila)`, 20 % del alto).
- En `.apaisada`: registro a todo el alto y sus herramientas juntas, la iniciativa y el paso siguiente se corren con el registro abierto, el total de
  los dados a un lado, la bandeja de dados en dos columnas y la ficha a tamaño legible (arrastrando, como en vertical).
- El candado y las filas de la barra no salen, igual que en vertical. Tableta y vertical, sin cambios.
- Prueba: `e2e/mesa-movil.e2e.ts` (móvil apaisado). **Sin mirar:** un móvil de verdad; las pantallas completas del Máster (Bestiario, Recursos) en apaisado.

- **2026-12-25, repaso general, ronda 31: objetos mágicos que solo eran texto.** Sin SQL.
  - De 1783 fichas, 597 no aplicaban nada. Repasadas las de los manuales, Tasha, Xanathar y Fizban con algo fijo: 40 van en `pasivasObjeto.ts`, por nombre. Lo que
    el objeto ya lleve manda, y no se guarda nada en él.
  - Modificadores (`modsDeObjeto`, dentro de `modsDe`), daño de más y efectos al atacar (`conPasivas`, en la hoja y en la ficha del objeto).
  - «Velocidad de … igual a la de caminar» era una nota en 20 objetos: ahora es una velocidad.
  - Cloak of Displacement se apaga al recibir daño en combate y vuelve al empezar el turno (`trasDano`). La armadura de adamantina, solo contra críticos de criaturas.
  - A mano: Ring of Regeneration, Staff of Striking, Arrow of Slaying, Defender, Moonblade, el aura del Holy Avenger en los aliados, el enemigo jurado del Oathbow, y si
    el objetivo es de los que no valen (constructo, muerto viviente).

- **2026-12-25, repaso general, ronda 30: el equipo que se tira o se aplica.** Sin SQL.
  - Medido: Acid, Alchemist's Fire, Holy Water, Oil, Net y Bomb (2024), Antitoxin, Basic Poison, los venenos del DMG y los 22 pergaminos de protección no hacían nada.
  - Lo que va contra otro, en `consumibles.ts`, por nombre y edición: se lanza como un conjuro que gasta una unidad (`DatosConjuro.equipo`: no cuenta
    como truco, ni para la metamagia, ni se contrarresta). En 2014, ataque con Destreza sin competencia y acción; en 2024, salvación y en lugar de un ataque.
  - Lo que se usa uno mismo (Antitoxin, Basic Poison, pergaminos, Keoghtom's Ointment de 2014), en `pociones.ts`.
  - A mano: el +5 de fuego del aceite, que el agua bendita solo dañe a infernales y muertos vivientes, quitar el veneno básico al hacer su daño, las 4d6 horas de
    Torpor, el inhalado de Burnt Othur, verter aceite en el suelo, bolas, abrojos y trampas de caza, y el Healer's Kit (10 usos).

- **2026-12-25, repaso general, ronda 28: los conjuros con un espacio mayor.** Sin SQL.
  - Comparados todos los conjuros a su nivel y a nivel 9 con su texto, en 2014 y 2024. Lo que no subía está en `espacioMayor.ts`, por nombre y edición.
  - Daño: Frost Fingers, Chaos Bolt y Spirit Shroud (2014); Festering Blast, Grave Ground, Negative Energy Flood, Transfix, Wither and Bloom y
    Conjure Minor Elementals (2024). Chaos Bolt fallaba en `formulaLanzada`, que no subía fórmulas con dos clases de dado.
  - Objetivos (2024): Tasha's Hideous Laughter, Freedom of Movement, Gaseous Form y Spider Climb. Rayos: Spellfire Flare y Jim's Magic Missile.
  - Duración: Hex, Hunter's Mark, Bestow Curse, Dominate Beast, Person y Monster, Major Image, Mass Suggestion, Planar Binding, Magic Circle y
    Animal Messenger. Bestow Curse desde el nivel 5 y Major Image (6 en 2014, 4 en 2024) dejan de pedir concentración.
  - A mano: Geas e Immovable Object (sin duración en los datos), Etherealness, Dueling Ground y los que crecen de radio (Fog Cloud, Confusion…).

- **2026-12-25, repaso general, ronda 27: a quién va cada rayo.** Sin SQL.
  - Conjuros que reparten (Scorching Ray, Eldritch Blast, Blade of Disaster y Magic Missile; `rayosDeConjuro`, `repartirRayos` en `lanzamiento.ts`): en el mapa,
    cada toque manda uno y se puede repetir (`EleccionLanzamiento.rayos`); el sello de la ficha dice cuántos. Si se lanza antes, los que faltan se
    reparten. Antes, con dos elegidos para tres rayos ninguno llevaba objetivo, y Eldritch Blast no dejaba elegir a más de uno.
  - Magic Missile contra varios hacía `3d4+3` a cada uno; ahora, una parte del daño por objetivo con sus dardos (`solo`, como Prismatic Spray).
  - Hechizo gemelo sobre un ataque (Ray of Frost) tira un ataque a cada uno; antes, uno sin objetivo. Con Eldritch Blast de nivel 5 o más ya no se ofrece.
  - Lo que la app deja elegido sola (el único enemigo) no se quita al tocarlo: el primer toque manda.
- **2026-12-25, repaso general, ronda 26: rasgos que suman, curan o devuelven solos.** Sin SQL.
  - Suman a una tirada de sus conjuros (`MECANICAS_SUBCLASE`, `mecanicasRasgo.ts`): Alchemical Savant y Arcane Firearm (2014 y 2024), Spiritual Focus
    (2014), Empowered Channeling (2024) y Enhanced Bond. Van por el id del rasgo: valen para personajes ya creados.
  - Lo que suma a «una tirada de daño» iba en cada rayo de Scorching Ray (Empowered Evocation y parecidos): ahora lo lleva el primer daño que se
    tire (`unaVez.ts`, `ParteSiguiente.unaVez`). Eldritch Blast con Agonizing Blast sigue sumando en cada uno, como dice su texto.
  - Expert Divination (`adivino.ts`): devuelve el espacio gastado más alto que permita.
  - Al dejar a un enemigo a 0 PV (`alCaer.ts`, tras cada acción, como `ganaRecursos.ts`): Dark One's Blessing (en 2024, también si cae a 10 pies por
    otro), Touch of Death, Grim Harvest, la cura de Hexblade's Curse y Boon of Bloodshed. No cuenta lo invocado por la party ni corregir la ficha.
  - Límite: si el golpe lo aplica un jugador y gana algo **otro** personaje, solo se le da con las acciones que el servidor deja tocar a otros;
    con el daño que aplica el Máster, siempre.
  - A mano: Overchannel (decidir antes de tirar y daño que crece con cada uso), y al caer un enemigo, los que gastan reacción o eligen: Keeper of
    Souls, Divine Reaper, Soul Drinker, Master of Hexes y Tokens of the Departed.
- **2026-12-25, repaso general, ronda 25: atacar y lanzar en el mismo turno.** Sin SQL.
  - Mano secundaria: gastaba un ataque de la acción de Atacar u otra acción, aunque la ficha decía «acción adicional». Ahora, tras atacar
    en su turno, gasta la adicional; con la maestría Nick, nada, una vez por turno (`economia.ts`, `pagoAparte`; `costesBarra.ts`, `conArma`).
  - Booming Blade, Green-Flame Blade y True Strike de 2024 tiraban un ataque de conjuro. Ahora el siguiente ataque con arma va incluido y
    lleva sus dados, la nota de moverse, la llama o la característica de lanzar (`trucosArma.ts`).
  - Un truco en lugar de un ataque (Bladesinging en las dos ediciones, College of Valor, Eldritch Knight y Mystic Arts de 2024; Improved War
    Magic, un conjuro de nivel 1 o 2 por dos) y atacar con la adicional tras lanzar (War Magic, Improved War Magic y Battle Magic de
    2014; Battle Magic y Song of Victory de 2024): `magiaDeGuerra.ts`.
  - A mano: el segundo ataque de Cleave; que el conjuro sea de la lista que pide el rasgo si hay multiclase; Improved Mystic Fighting Style
    (conjuro en lugar de dos golpes de la Ráfaga); Telekinetic Master; el daño radiante a elegir de True Strike.
  - Un efecto de un solo golpe dice «en el próximo impacto», y lo que dura este turno, «hasta el final de este turno».
**2026-12-25 · Repaso general, ronda 24** (sin SQL).
- **Preparar** (`vaPreparada`, `economia.ts`): fuera de su turno, `gastar(…, 'accion')` se paga con la reacción y quita lo preparado; la barra lo
  enseña con el punto de la reacción. Un arma es un solo ataque (el Ataque extra es «on your turn»). A una criatura ya no la frena «ya ha gastado su acción».
- **Mago evocador** (`evocador.ts`, 2014 y 2024): Sculpt Spells (los de su lado que pilla el área, hasta 1 + nivel, nunca él mismo) y Potent Cantrip
  (mitad al superar; en 2024, también al fallar el ataque, con `EfectoAtaque.mitad`). Va por el nombre del rasgo: vale para personajes ya creados.
- **Paso «fallo»** (`siguePaso.ts`): el daño de un ataque fallado (Graze, Potent Cantrip) sale sobre la barra.
- **Sin efecto todavía** (medido buscando su nombre en `src/domain`): Overchannel, Share Spells, Psychic Spells, Split Enchantment y Tenacious Spell.
**2026-12-25 · Repaso general, ronda 23** (sin SQL).
- **Reacciones de criatura de 2024** (`disparoDeTexto`, `reacciones.ts`): se lee la parte «Trigger: … Response:»; antes casi ninguna avisaba.
- **Parry y parecidas** («adds N to its AC against»): solo se ofrecen si con +N el ataque falla (cuerpo a cuerpo y sin 20 natural), y al usarlas
  la CA extra queda en ese ataque (`masCa` en la entrada `tirada`) y su impacto se corrige si aún no hay daño. Las demás dejan su Response en el registro.
- **Barra con el dedo** (`RejillaBarra.tsx`): un objeto se usa con dos toques en 3 s, y el primero lo dice. No depende de `dblclick`.
- Revisado sin fallos: un turno de jugadora (atacar, rasgos, pociones, Preparar), y que incapacitar o matar a quien se concentra le corta el conjuro.
**2026-12-25 · Repaso general, ronda 22** (sin SQL).
- **Acciones legendarias que remiten a otra cosa** (`accionLegendaria.ts`): 2024 «uses Spellcasting to cast Fear» abre el conjuro a su nivel;
  «makes one Claw or Tail attack» y «uses Dreadful Glare» usan esa acción (menú si hay varias); 2014 «Detect» tira Percepción. Antes solo salía su
  nombre en el registro. Pagan la legendaria, no la acción (`conAccion` en el plan del conjuro, `con` en el del ataque). Vale para criaturas guardadas.
- **«Can't take this action again until the start of its next turn»** se cumple (`legendarias.hechas`). Devolver la casilla a mano la deja repetir.
- Seis legendarias que 5etools guarda con su magia (Fear del dragón blanco, Dread Command…) salían como pasivas; `resolverConjuros` las pone en su
  sitio con su conjuro. Solo en las que se añadan desde ahora.
- **Queda en nota:** las que se mueven, se teletransportan o hacen daño sin ataque ni salvación escritos (Psychic Drain, Deathly Teleport) y dos
  ataques a la vez (Chomp del contemplador). Y unas 15 de 2024 con recarga que lanzan un conjuro (Slow del gólem): el dato no dice si gastan acción o adicional.
- «Fuera de su turno» ya no tapa el movimiento (`.bm-sobre`); «falla» va debajo del porcentaje para no pisar la ficha de al lado.

**2026-12-25 · Repaso general, ronda 21** (sin SQL).
- **Alientos y explosiones de criatura en el mapa:** `areaCriatura.ts` lee forma, tamaño y alcance de la acción; `BarraCriatura.tsx` los apunta con
  `usePedirArea`. Los que la rodean abren la lista con los de cerca marcados. Clic derecho: usar o elegir de la lista.
- **Daño una vez para todos** en lo que no lleva tirada de ataque (`danosContra`, `ataqueCriatura.ts`); antes, una tirada por objetivo.
- **Recarga** (`usarRecarga`, `porTurno.ts`): el d6 se pide al empezar su turno siguiente, nunca en el mismo.
- **Conjuros de criatura a su nivel** (`conSuNivel`, `lanzadorCriatura.ts`): 56 conjuros del compendio dicen «level 9 version» y tiraban a nivel base.
  Vale para criaturas guardadas. Los innatos enseñan sus usos y ya no salen «sin espacios».
- La tarjeta del registro lleva el nombre de la criatura (escondida, solo para el Máster). Lanzar sin nadie elegido avisa una vez (`LanzarConjuro.tsx`).
- **Espectador:** sin rejilla vacía en la Mesa ni botones de añadir y descansar en el Cofre.

- **2026-12-25, repaso general, ronda 20:** apuntar a alguien fuera de alcance ya no cancela el ataque. Contado en `ESTADO-COFRE.md`.

**2026-12-25 · El tablero en una pantalla y el cofre en otra** (encargo de la dueña; rama `claude/project-thread-c16zpd`, sin SQL).
- «Usar dos pantallas» (`ui/DosPantallas.tsx`), en el menú del cofre y al pie de la tira de la Mesa: abre el otro lado en su ventana. Con las dos
  abiertas, el botón de viaje trae delante la otra en vez de cambiar esta, y lo del diario o el compendio se abre en la del cofre (`irA`, `App.tsx`).
- `store/ventanas.ts` y `domain/ventanas.ts`: las ventanas del mismo navegador se hablan por un `BroadcastChannel`; un Web Lock dice cuándo se cierra
  una (el aviso de despedida se pierde a veces). Pasan por ahí el objetivo, el modo de la tirada, las tiradas ocultas, el rol y, sin nube, cada acción.
- Lo que la app del Máster hace sola (abrir cofres, cerrar trueques) y el sonido, solo en la ventana principal (`useVentanaPrincipal`).
- `guardarCola` (`sincro.ts`) ya no borra lo que otra ventana tenía sin enviar. Pruebas: `ventanas.test.ts`, `sincro.test.ts`, `e2e/dos-pantallas.e2e.ts`.
- Falta: probarlo con dos monitores de verdad y en Firefox y Safari. La ventana hay que arrastrarla a mano. Deshacer es de cada ventana.

**2026-12-25 · Fuera la música de la mesa** (DESHECHO el mismo día: ver «Vuelve la música») (rama `claude/project-thread-4vkpd0`, sin SQL; encargo de la dueña: «lo de la música quítalo todo»).
- **Qué se quitó:** el botón de la tira, las listas de YouTube, la música automática (combate y escenas), el reproductor de `App.tsx`, la acción
  `musica` y la herramienta de campaña. Entró con el PR 150 (y retoques posteriores). La tira cuenta 18 botones (`mesa.css`). Se queda `--riel-abajo`, que
  arreglaba otra cosa. El sonido de abrir cofres (`sonidoCofre.ts`) no era parte de esto y sigue.
- **Datos:** las listas ya guardadas siguen en `party.musica`, sin uso; no se han borrado. Prueba en `herramientas.test.ts`: una campaña que las tenga
  se abre igual.

**2026-12-25 · Un mapa que no carga ya no quita el tablero** (repaso general, ronda 12; rama `claude/project-thread-q8ut4l`, sin SQL).
- `Lienzo.ts`: `bajarImagen` reintenta un corte de red dos veces; si no hay manera, `mapaFallido` y el tablero sigue sin imagen.
  `onFallo` queda solo para cuando no se puede crear el lienzo (sin WebGL). `TableroLienzo` avisa con `onSinMapa` y reintenta al
  volver la conexión; el aviso con «Reintentar» (`.mesa-tv-sinmapa`) sale en la Mesa y en el Atlas. Prueba: `e2e/mesa-mapa-caido.e2e.ts`.
- `ui/Inicio.tsx`: crear campaña pregunta antes de cerrarse con algo escrito (`Preguntas` también está en la pantalla de inicio).

**2026-12-24 · Tira de la Mesa ordenada** (rama `cofre/mesa-orden`, sin SQL; propuesta con maqueta, la dueña eligió la opción B «compacta» y sin teclas nuevas).
- **Grupos por momento** (`EsqueletoMesa.tsx`): «Mover y medir» (todos) · «Pintar el mapa» · «Montar la escena» · «Los jugadores» (Máster) · «Consultar» · pie
  (Vista del mapa, Atajos de teclado, deshacer, hora, campaña, ajustes). Jugador: tres grupos.
- **`PincelesMaster`**: niebla, muros y luces, figuras, terreno difícil y sombra en un botón con fila (`useMenuMesa('pinceles')`, `useCerrarFuera`); abrirla
  suelta el pincel puesto; el botón enseña el pincel y su paleta sale a su lado. La sombra sin sol sale apagada (`aria-disabled`) y dice cómo encenderla.
  Terreno difícil y sombra siguen sin tecla (decisión de la dueña).
- **Sin repetidos:** `PieCajon` al final de los cajones (Todos los mapas · Bestiario y Compendio de criaturas · Cofres de botín), por `pantallas` desde `Mesa.tsx`;
  «Preparar la partida» → «Más del Máster» (Recursos, Fichas, PNJ). «Elegir el mapa…» y los atajos salen de la vista del mapa (`AjustesMapa` → `VistaMapa`).
- **Letreros:** `ItemIcono` pinta un `Letrero` de verdad (nombre, ayuda y `kbd` con la tecla) en vez del `data-tip`; los de Diario y Música siguen con `data-tip`.
  Iconos únicos: Niebla nube, Ver como jugador ojo, Seguid mi cámara cámara con un ojo, Recursos `UI.biblioteca`, Atajos teclado. Lista de atajos con los nombres de la tira.
- `--boton` cuenta 19 botones: medido a 1366 × 768 sin nube, 28 px (antes 25); deshacer sigue en 17 px.
- E2E adaptados: `mesa-tira` (fila de pinceles, N sin abrirla, pie del cajón), `mesa-niebla`, `mesa-figuras`, `mesa-vision`, `mesa-movil`, `mesa-fichas`, `mesa-caida-sol`.

**2026-12-24 · Empujar cuando dos casillas valen igual** (rama `claude/project-thread-3efs86`, sin SQL; lo preguntó la dueña).
- `planEmpuje` redondeaba con `Math.round`, que no trata igual los dos lados: con el otro a dos al frente y una al lado, 5 pies salían en
  diagonal hacia la derecha y rectos hacia la izquierda. Ahora redondea igual hacia los ocho lados, y `planesEmpuje` (`empuje.ts`) da los dos
  sitios si hay empate y no acaban en la misma casilla. `BotonEmpuje.tsx` enseña un botón por sitio, con su vista previa. Prueba: `empuje.test.ts`.
- **Regla e interpretación:** los manuales dan los pies, la cuadrícula (5 pies por casilla, también en diagonal) y que en diagonal no se cruza la
  esquina de una pared. No dicen qué casilla toca en un empate, ni que un empuje se pare ante otra criatura: eso último lo decide la app y el
  Máster lo corrige moviendo la ficha. El 5-10-5 no cambia los empujes (la dueña, 2026-12-24).

**2026-12-24 · Menús de la tira que se pisaban** (rama `cofre/mesa-menus`, sin SQL; sale de la revisión del tablero en PC que pidió la dueña).
- **Uno solo abierto:** pieza nueva `ui/mesa/menuMesa.ts`, la única cuenta de qué está abierto junto a la tira (cajones de escenas, criaturas y botín,
  el bloque de una criatura, «Preparar la partida», ajustes del mapa, diario, música y paletas de niebla, muros y figuras). `useMenuMesa(id)` para
  lo que solo se abre y cierra; `useMenuLigado` para lo que ya lleva su estado (la herramienta del mapa y el bloque): si se abre otro menú, se apaga;
  `useCerrarFuera` cierra con Escape y clic fuera, y escucha Escape antes que los atajos del mapa (el primero cierra, el siguiente suelta lo elegido;
  dentro de un campo de texto, Escape es del campo). Prueba: `menuMesa.test.ts`. Los cajones (`EsqueletoMesa.tsx`), `MenuPreparar` (`Mesa.tsx`) y
  `BotonMusica` ya no llevan su propio estado ni su propio oyente de teclas.
- **Diario de la tira** (`BotonDiario`): Escape, clic fuera y uno a la vez; vacío, `PantallaVacia` con «Escribir el primero» / «Escribir la primera
  nota», que lleva al diario del cofre (`onDiario` de `Mesa`, desde `App.tsx`). Quien solo mira lo lee, sin el botón de escribir.
- **Bloque de la criatura:** Escape lo cierra aunque la criatura esté elegida (antes lo soltaba `CapaFichas` y se comía la tecla) y se cierra al
  cambiar de escena.
- **Avisos:** `mesa.css`: «Elige a quién…» baja bajo la cinta de movimiento parado en combate; «Lo que toca» sube encima de la tira de lanzar
  (`.mesa-tv:has(.lz-tira)`, comprobado por medidas, sin poder ver los dos a la vez de verdad); `hud.css`: con el Registro abierto la cinta de
  iniciativa se centra en el hueco libre y se desplaza dentro (antes, con 16 combatientes, los últimos quedaban debajo).
- **Botones apagados con su porqué** (`title`): «Al mapa»/«Otra vez» y el «+» de `CajonEncuentros`, «Usar esta alineación» (`AjustesCuadricula`, con
  el motivo de la referencia si lo hay), «Al mapa» del dinero (`CajonBotin`) y «Llevar a los marcados» (`CajonEscenas`).
- **Probado:** sin nube con campañas locales de princesas, como Máster y como jugadora, con clics y teclas de verdad. Sin tocar orden, iconos ni nombres de la tira
  ni los atajos de `CapaFichas`, `CombateMesa` y `Lienzo` (otras sesiones).

**2026-12-24 · Atajos y botones de la Mesa en PC** (rama `cofre/atajos-mesa`, sin SQL; tanda 1 de la revisión del tablero en PC del mismo día).
- **Pieza común:** `ui/mesa/teclasMesa.ts` (`callarAtajo`, `tapado`, `useSoltarFocoTrasClic`) y `tablero/teclas.ts` (`escribiendo`, `espacioEsDelMapa`). Un
  atajo de la Mesa se calla si se escribe, si va con Ctrl/Alt, si la tecla está mantenida (salvo las flechas) o si hay una ventana (`aria-modal`) o un cajón
  de la tira (`.mesa-tv-cajon`) encima. Pruebas en `teclasMesa.test.ts`.
- **Espacio y Intro ya no repiten el último botón:** `useSoltarFocoTrasClic` (montado en `Mesa.tsx`) quita el foco al botón pulsado con el ratón, salvo
  dentro de una ventana o de una ventanita del mapa que escucha sus teclas (`.mf-flotante`: cuántas criaturas, altura). `Lienzo.ts` quita al navegador
  el Espacio (ni baja la página ni pulsa el botón), salvo en un botón al que se llegó con Tab (`:focus-visible`).
- **Fichas tapadas:** `CapaFichas.tsx` (flechas, Supr, C, H, Ctrl+A, T) y `CombateMesa.tsx` (Intro, F) miran `tapado()`; Esc sigue soltando lo elegido
  (`DECISIONES-TABLERO`). Supr con varias fichas avisa «Ctrl + Z las devuelve» (no se pide confirmación: propuesta para la dueña). Al alinear la
  cuadrícula (va en un cajón) Intro ya no pasa el turno ni las flechas mueven la ficha.
- **Mantenida:** Intro, H, T, C, M, V, N, W, G y Mayús+Z ya no repiten. **N/W/G** con las dependencias `esDm` y `escenaId` (antes, tras crear la primera escena, N no hacía nada).
- **Lista de atajos (`Atajos.tsx`):** Mayús+Z, grupo nuevo «Preparar el mapa (Máster)» con la niebla, alinear la cuadrícula y poner criaturas.
- **Probado** sin nube en «Prueba Bella» (4 princesas + 2 lobos, en combate) como Máster y como jugadora: pausa y «Seguid mi cámara» + Espacio/Intro, Supr/H/flechas
  con Criaturas abierto, Supr + Ctrl+Z, M mantenida, Intro mantenida, lista. **Sin probar en el navegador:** N tras crear la primera escena y alinear la cuadrícula (solo código y prueba).

**2026-12-24 · Música de la mesa** (rama `cofre/musica-mesa`, sin SQL; encargo de la dueña, que vio antes la maqueta).
- **Qué hace:** botón con dos corcheas en la tira (grupo «Consultar», `BotonMusica`, `ui/mesa/MusicaMesa.tsx`). El Máster crea listas, pega enlaces de
  YouTube (el nombre lo pregunta a YouTube, oEmbed), las ordena arrastrando y pone, pausa, sigue, salta o para. La canción que suena lleva «parar» en su fila y pulsar «Sonando ahora» vuelve a su lista (pedido de la dueña). El jugador solo ve el botón cuando suena
  algo: canción, silencio y su volumen (localStorage `cofre:musica:volumen`).
- **Cómo se sincroniza:** `domain/musica.ts`, acción `musica` (solo DM). Va en `party.musica` (fila `ajustes`), así que no pide SQL. Lo que suena es
  «canción + `inicio`» (la hora del Máster en el segundo 0): cada navegador calcula el segundo y se corrige si se desvía más de 3 s. Al acabar una
  canción, el navegador del Máster pide la siguiente (`trasDe` evita saltar dos con dos pestañas); tras la última, vuelve a la primera.
- **Música automática** (pedido de la dueña, «seguimos con la música»): en el panel, «Al empezar un combate» y «En la escena …» (la del grupo, `escenaDe`).
  `musica.combate`, `musica.escenas` y `musica.antes`; `musicaAutomatica()` decide y lo lanza el navegador del Máster (`ReproductorMusica`) al cambiar
  `encuentro.activo` o la escena. Al acabar el combate vuelve a lo de antes por su segundo (`volver`), o a la lista de la escena; si el Máster cambió la
  música durante el combate, no se toca. Una escena sin lista no cambia nada.
- **Reproductor:** API de YouTube (`youtube-nocookie.com`), escondido y montado en `App.tsx` para que siga sonando en el cofre. Hasta el primer clic
  en la página, el botón late y sale «Activar música». Herramienta de campaña `musica` (encendida por defecto).
- **Arreglo de paso:** con la barra de mano escondida la tira bajaba hasta el fondo y tapaba la moneda de viaje: ahora termina en
  `--riel-abajo` (`max(--barra, 82px)`; 66 en compacto). La tira cuenta 22 botones.
- **Falta / no probado:** un vídeo que no deja incrustarse (sale el aviso, pero no se probó con uno real); el aviso «Activar música» (el navegador de
  pruebas ya cuenta como tocado); las e2e `mesa-tira` y `mesa-movil` (el puerto del servidor de prueba lo usaba otra sesión). 

**2026-12-24 · Encuentros preparados del Máster** (rama `claude/project-thread-51vbrg`, sin SQL).
- **Qué hace:** pestaña «Encuentros» en el cajón Criaturas (`CajonEncuentros.tsx`). Se copian las criaturas del mapa con su sitio (o las elegidas, en su
  menú: «Guardar como encuentro») o se hace a mano desde el bestiario y el compendio. «Al mapa» las saca: en su escena, cada una en su casilla; en otra, la
  formación entera en el centro de la vista. Se puede marcar que entren en el combate y qué criaturas salen escondidas.
- **Dificultad:** `dificultad.ts` (ya estaba hecho y sin usar), con 2014 (umbrales y multiplicador por número) y 2024 (presupuesto de PX). Se marca quién no
  viene. Las criaturas amigas («no agresiva») no cuentan.
- **Dónde se guarda:** en la tabla de escenas, con el campo `encuentro` y sin `visible` (`encuentrosPreparados.ts`): el servidor no se lo manda a los
  jugadores y no hace falta SQL. `escenasDe` los aparta: para listar escenas, siempre con ella y nunca con `estado.escenas`.
- **Queda a mano:** los refuerzos por oleadas, y 2014 aconseja no contar para el multiplicador los monstruos muy por debajo del resto: la app los cuenta
  todos. Sin probar en un iPad de verdad.

**2026-12-24 · La tira del Máster, al día con lo publicado** (rama `claude/project-thread-5ynnjj`, sin SQL; recoge `cofre/hud-master`, PR 126).
- **En la tira:** «Botín y tiendas» (cajón `CajonBotin`) y, con el sol puesto en la escena, «Pintar la sombra». Los dos estaban en las pestañas que la tira quita.
- **Cabe siempre:** en el PC los botones encogen (`--boton`, `mesa.css`) hasta cinco filas de barra; antes el engranaje caía sobre ella. En el móvil,
  Ajustes ya no se sale por la derecha. Al añadir un botón, sube la cuenta de `--boton`. Pruebas: `e2e/mesa-tira.e2e.ts` y `e2e/mesa-movil.e2e.ts`.
- **Falta:** probarla en una tableta de verdad.

**2026-12-22 · HUD del Máster: tira de herramientas a la izquierda** (rama `cofre/hud-master`, PC 2, sin SQL). Fuera la
pestaña de navegación y la del lápiz: `EsqueletoMesa` pinta una tira fija (`.mesa-riel`, `--riel` en `.mesa-tv`) por grupos:
escenas, criaturas y «Preparar la partida» (`MenuPreparar` en `Mesa.tsx`: las pantallas de `HERRAMIENTAS_MESA` menos el
tablero); medir, terreno, niebla, muros y figuras; ver como jugador, seguid mi cámara y parar el movimiento (antes en el menú
de ajustes del mapa); diario y buscador; y al pie ajustes del mapa (ya no arriba a la derecha), deshacer, reloj, campaña y
ajustes. Quitados de la Mesa: «Ir al cofre» (ya está la moneda), el registro repetido del lápiz y el cambio de identidad.
En tableta la tira se desplaza y lo que abre sale fijo a su lado. El cajón de Criaturas busca también en el compendio y «Al
mapa» la añade al bestiario y la pone. Arreglos: el registro deja ver la cápsula de la barra, los cajones no tapan el
movimiento, Esc no cierra el cajón si hay un diálogo encima (`hayDialogoAbierto`). e2e de la Mesa al día. Al juntar main
(la mano y la flecha de las herramientas): las dos van en la tira; el letrero «herramienta encendida · Soltar» se quita,
porque la tira ya enseña cuál está encendida y la flecha la suelta.
**2026-12-23 · Remate de las razas** (rama `claude/project-thread-mr0nr7`, sin SQL). Pruebas: `remateRazas.test.ts` y `sol.test.ts`.
- **Elegir lo de la raza al crear y al subir de nivel** (`elegirRaza.ts`, `DecisionesNivel.deRaza`, `CartasDeRaza`): Simic Hybrid (una a nivel 1 y otra a nivel 5), Draconblood,
  Ravenite y los cuatro linajes de semielfo del SCAG. En estos, solo Skill Versatility pide dos habilidades y solo Drow Magic y Cantrip dan conjuros (`razaConVariante`).
- **Lo de cada descanso largo** (habilidad, armas o truco): un cambio por descanso. Se puede corregir mientras el reloj de la campaña no avance; el Máster, siempre (`motivoTrasDescanso`).
- **Aumentos de más** (`aumentosDeAntes.ts`, `creador/AumentoDeMas.tsx`): en el rasgo de raza de un personaje antiguo de las catorce, lo que suma, lo que da el manual y un botón. No cambia nada solo, ni aparece si el aumento se tocó a mano.
- **Sol por zonas** (`Escena.sombra`, «Visión y luz» › «Pintar la sombra»): a la sombra no cuenta. El drow de Lolth la sufre también si el sol le da a su objetivo. Percepción con desventaja
  al buscar, en el registro (con casilla para quitarla si no es con la vista) y en las tiradas pedidas. Criaturas: también en las pruebas y salvaciones que diga su texto.
- **Feather Fall** (`caida.ts`): se lanza al caer (reacción y espacio), o vale el que ya tenga puesto. **Rabbit Hop y Swiftstride**: el botón del registro mueve la ficha sin provocar.
- **De paso:** «Buscar» y «Esconderse» fuera de combate tiraban un d20 sin ventajas, desventajas ni dados de ayuda (Guidance): ahora los llevan.
- **Falta:** la Percepción pasiva no baja al sol. Los semielfos de linaje creados antes con cuatro habilidades se quedan así. Animal Enhancement enseña usos aunque no se haya elegido Acid Spit.

**2026-12-23 · Lo que faltaba del botín y las tiendas del mapa** (rama `claude/project-thread-51vbrg`, sin SQL). Encargo de la dueña: pulir lo último.
Pruebas: `cosasMapa.test.ts` y `probar-tablas.ts`.
- **Monedas en el suelo:** un objeto del suelo con `monedas`. Acciones `soltar-monedas` y `coger-monedas` (de una bolsa y a una bolsa); nunca
  van al inventario ni a la biblioteca. Al borrar la escena, las que se veían van a la bolsa común; las que nadie había visto se van con ella.
- **Botín de criaturas:** «2d6 po», «monedas de plata»… caen como monedas (`monedaEscrita`).
- **Tienda en una criatura:** `enCriatura` en la tienda, con `poner-cosa` e `instanciaId`. Se enlaza soltando la tienda encima o en el menú de
  la ficha › «Su tienda». Caída, los jugadores ya no pueden entrar.
- **Tableta:** `mantenerDedo.ts` manda el clic derecho al mantener el dedo donde el navegador no lo hace (Safari), en toda la web. Una ficha sin
  mover ya no lo toma por un punto intermedio. Botones más grandes con `pointer: coarse`.
- **Arreglado de paso:** la bolsa de monedas de la hoja no se abría en la Mesa; el aviso de los cofres tapaba la tienda y la hoja.
- **No se hace:** comprobar los 5 pies en el servidor. Ninguna otra distancia se comprueba allí (se confía entre amigos) y pedía SQL nuevo.
- **Falta:** probarlo en una tableta de verdad (está probado con el dedo simulado de Chromium, no con Safari).

**2026-12-23 · Botín y tiendas en el mapa** (rama `claude/project-thread-51vbrg`, sin SQL). Pruebas: `cosasMapa.test.ts` y `probar-tablas.ts`.
- **Suelo:** un objeto puede ser de una casilla (`Propietario` `suelo`, `tipos.ts`). Se deja y se coge con `mover-objeto`, así que el
  permiso, el historial y deshacer son los de siempre. Se deja con clic derecho en el objeto › «Dejar en el suelo» (`interaccion.tsx`).
- **Cofres y tiendas:** campo `mapa` (acción `poner-cosa`). El cofre del mapa ya no sale en el aviso de arriba: se abre en él.
- **Pantalla:** `CosasMesa.tsx` (lo del mapa), `CajonBotin.tsx` (pestaña del Máster), `TiendaEnMesa.tsx` (la tienda y sus avisos, en la
  Mesa), `TarjetaCofre.tsx` y `abrirCofre.ts` (comunes con el aviso de los cofres).
- **Botín de una criatura:** derrotada, clic derecho › «Dejar su botín en el suelo» (`dejar-en-suelo`); tira las cantidades y sale una vez.
- **Secreto:** lo de una escena preparada no llega a los jugadores (`conSitio` y `cofreALaVista`, `visibilidad.ts`). Lo que tapa la niebla
  no se pinta, pero sí llega al navegador, como las fichas.
- **A 5 pies en combate** (`motivoAlcance`): lo comprueba la app, no el servidor. No gasta la interacción gratuita con un objeto.
- **Al borrar una escena,** lo del suelo va al alijo; si la party no la veía, escondido.

**2026-12-23 · Habilidades y pasivas de todas las razas** (rama `claude/project-thread-nc1ak6`, sin SQL). Encargo de la dueña. Las 187 entradas de `razas.json`, 2014 y 2024.
Pruebas: `rasgosRaza.test.ts` (con el trinquete: cada rasgo de cada raza es botón, pasiva, conjuro o texto con su motivo) y `revelacionCelestial.test.ts`.
- **Aasimar** (`formasAasimar.ts`, `ui/RevelacionAasimar.tsx`): una carta por forma. El aura del resplandor (`EfectoTemporal.aura`) hace su daño en `alCambiarTurno`; el sudario pide la salvación
  a los no aliados a 10 pies. Transformado, el mismo botón suma el daño a quien se acaba de dañar o termina la forma.
- **Área** (`OpcionRasgo.area`): los alientos se apuntan en el mapa como un conjuro. Un rasgo con `radio` sale con las criaturas de cerca ya marcadas.
- **Pasivas** (`pasivasRaza.ts`): se leen del texto de la raza, así que valen para personajes de antes y no hay que regenerar datos. Lo que el compendio ya trae no se repite.
- **Lo que se elige en la ficha** (`elegirRaza.ts`, `ui/ElegirDeRaza.tsx`): Simic, Draconblood, Ravenite, semielfos del SCAG y la habilidad de tras el descanso. Se guarda en `opcionElegida`.
- **Tras el descanso** (`elegirRaza.ts`): además de la habilidad, las armas o herramientas de githyanki, elfo astral, eladrin, elfo marino y shadar-kai. Lo elegido da la competencia (`equipoDelDescanso`).
- **Caerse** (`caida.ts`, ventana «Altura»): 1d6 por cada 10 pies, hasta 20d6, y derribado si hay daño. Planear (hadozee), Manta Glide (Simic) y Slow Fall (monje). Viaja dentro de `mover-fichas`: sin SQL.
- **Sol** (`sol.ts`, `Escena.sol`, interruptor en Visión y luz): desventaja al atacar para razas y criaturas sensibles. Vale para toda la escena, no por zonas.
- **Lethargy Resilience** y los rasgos que vuelven tras 1d4 descansos largos (`dadoDeDescansos` en `uso.ts`): se tira el dado y se cuentan los descansos.
- Lo que quedó a mano aquí (sol en Percepción y criaturas, Zancada, Feather Fall) lo hizo el «Remate de las razas».
  La app no comprueba que se haya descansado antes de cambiar lo elegido.
- Con dos navegadores: `e2e/mesa-caida-sol.e2e.ts`.

**2026-12-22 · Ataque múltiple como una sola acción** (rama `claude/project-thread-51vbrg`, sin SQL). Pruebas: `multiataque.test.ts`.
- **`multiataque.ts`** lee el texto del Multiattack y saca sus maneras de hacerlo, con huecos («Bite + Claw + Claw», «Rend + Roar»). Se entiende en todo el compendio menos en el Yuan-ti Malison
  (Type 3) de 2024, cuyo ataque no está en su ficha. Vale para las criaturas ya guardadas, porque lee su texto. Si no se entiende, manda `ataquesPorAccion`.
- **`economia.multi`** lleva lo que ha hecho: cada ataque sale las veces que dice el libro y el que ya no cabe se apaga. Los conjuros que puede cambiar por un ataque van dentro (2024).
- **`SerieMultiataque.tsx`:** la tira de encima de la barra. Cada clic en el mapa hace el siguiente, con cola mientras ruedan los dados; «Los 3 a…» con uno marcado o uno solo al alcance.
- **Arreglado:** 77 fichas del compendio mal contadas (`scripts/aplicar-multiataque.ts`; el importador lo aplica también). «Dos de esto o dos de lo otro» contaba cuatro, y otras se quedaban en uno.
- **A mano:** las condiciones del texto («si acierta con los dos», «mientras vuela», «el segundo tiene desventaja», la forma de los licántropos). En forma salvaje se cuenta el total, sin mirar cuál es
  cada ataque. Los conjuros se lanzan desde su casilla, no desde la tira. Un Multiattack escrito en español usa el número de su ficha.

**2026-12-22 · Conjuros con tabla, segunda salvación y destierro** (rama `claude/project-thread-51vbrg`, sin SQL). Pruebas: `conjurosTabla.test.ts`.
- **Fuera del mapa** (`EfectoTemporal.fuera`, `enOtroPlano` en `fichas.ts`): la ficha no se borra; `fichasVivas` la salta y solo la ven, atenuada, el Máster y su jugador. Al acabar el
  efecto vuelve donde estaba. Lo usan Banishment, Maze, Banishing Smite, Temporal Shunt, el rayo violeta, Hurl Through Hell (2014 y 2024) y Banishing Arrow.
- **Segunda salvación** (`Consecuencia.luego`, `salvacionesPendientes.ts`): Whirlwind, Fuerza tras fallar Destreza, solo a Grandes o menores. No espera el daño, que decide la primera.
- **Tablas** (`ReglaConjuro.tabla` y `rayos`, `efectosConjuro.ts`; se tiran en `lanzamiento.ts`): Nathair's Mischief, que se repite al empezar el turno de quien lo lanza y cambia el suelo
  (`AreaEnMapa.tabla`); Prismatic Spray, un rayo por criatura con su daño (`soloPartes`), y con un 8, dos.
- **Librarse con una prueba** (`EfectoTemporal.zafar`): Phantasmal Force con Investigación; Maze, CD 20, con Inteligencia (2014) o Investigación (2024). Acaba el conjuro entero.
- **Bones of the Earth:** dos formas en `modosConjuro.ts`, al aire libre (sube 30 pies) o contra un techo (6d6 y apresado).
- **A mano:** en Banishment, si es de otro plano y dura el minuto, no vuelve: el Máster quita la ficha. Si su casilla está ocupada al volver, se mueve. Whirlwind y Nathair's Mischief se
  mueven arrastrando el área; de Whirlwind, además, subir 5 pies por turno y salir lanzado. La caída de los pilares y su terreno difícil al romperse. El daño de Phantasmal Force no
  comprueba que sea una vez por turno.

**2026-12-22 · La Mesa en el móvil y las ventanas que faltaban por mirar** (sin SQL). Encargo de la dueña: buscar más fallos visuales.
- **Ajustes y Diario del menú, en tableta y móvil:** el cajón de navegación se desplaza por dentro y recortaba lo que se abre a su lado; se
  pulsaba y no salía nada. Ahora son `position: fixed` (respecto al lienzo). Lo que se abra al lado de un cajón con desplazamiento, igual.
- **`UsarRasgo`:** los espacios de conjuro (Castigo divino…) salían con el botón blanco del navegador, en cualquier pantalla. Llevan `.lz-sin`.
- **Móvil:** `.panel.lz`, `.editor` y el asistente caben en el lienzo; `FichaEnMesa` va a `ESCALA_MOVIL` y se arrastra (encogida del todo no se
  leía); el menú de una escena no se sale; la bandeja de dados, encima del registro; la iniciativa, en dos filas; las herramientas del Máster
  empiezan tras su barra y acaban antes de la pestaña del registro. Todo al final de `mesa.css`.
- **Diario:** el botón de los dados tapaba «Guardar».
- Prueba: `e2e/mesa-movil.e2e.ts`. Sin mirar: los pasos de dentro del asistente en un móvil.

**2026-12-22 · Fuera el «±» y repaso de fallos visuales** (rama `claude/project-thread-bdfyt0`, sin SQL). Encargo de la dueña.
- **«±»:** quitado de las tarjetas (`AjustarTirada.tsx` pasa a `AtajosTirada.tsx`, solo los atajos de rasgos, en su fila). La acción
  `ajustar-tirada` se queda: la usan los atajos, `VentanaRespuesta` y `SalvarPendiente`. Sin botón a mano, el Máster no puede cambiar una tirada
  ya hecha, y lo que ningún atajo cubre se suma de cabeza.
- **Iconos del token:** todos (también la CA) dentro de `.mf-encima` (`CapaFichas.tsx`), en px de un token de 120 y escalados con él. Antes unos
  iban con `--iz` (1 / zoom) y al alejar se comían el token. Prueba `e2e/mesa-iconos-token.e2e.ts` a siete zooms y `src/estilos.test.ts`.
- **Choques de clases:** `.br` del Compendio pintaba una caja opaca en la esquina de todos los marcos; `.co-lista`, `.co-barra` y `.esc-nota`
  también chocaban. Renombradas, y `src/estilos.test.ts` falla si dos zonas definen la misma clase.
- **Alturas:** `--alto` (App.tsx) en vez de `vh`. En compacto, `FichaEnMesa` se encoge entera y las herramientas acaban donde el lienzo.
- Barra de mano: `.bm-vel` y `.bm-clase` se apartan de la cifra de vida (en compacto, la velocidad va a la derecha del token). Prueba en `e2e/mesa-iconos-token.e2e.ts`.
- Menú de descansos por encima de Investigación y el Atlas (`.retratos:has(.menu)`); los estados de la barra se apartan del registro.

**2026-12-22 · Reacciones sueltas** (rama `claude/project-thread-51vbrg`, sin SQL). Las seis salen en el aviso del golpe, con botón. Pruebas: `reaccionesSueltas.test.ts`.
- **Instinctive Charm** (`domain/desviar.ts`, nuevo). El navegador del Máster deja tirada la salvación de Sabiduría y calculado el golpe contra cada destino
  posible. 2014: se decide antes de saber si acierta y va a la criatura más cercana; si supera la salvación, no se repite con ella. 2024: tras acertar, el mago elige a
  quién, y lanzar un encantamiento con un espacio devuelve el uso (`conjuros.ts`).
- **`proteger.ts`:** Armor of Hexes (con la maldición puesta, 1d6: con 4 o más falla), Cutting Words sobre el daño, y Sentinel at Death's Door de 2014, que deja el
  crítico en golpe normal. La de 2024 sigue partiendo el daño.
- **`contraataque.ts`:** Soul of Vengeance (2014 al atacar, 2024 acierte o falle, con el Voto de enemistad puesto) y Mage Slayer de 2014 cuando alguien a 5 pies lanza un conjuro.
  Mage Slayer da además ventaja contra los conjuros de quien está a 5 pies (2014, `resistenciaMagica.ts`) y desventaja al mantener la concentración (2014 y 2024, `golpesDeClase.ts`).
- **Arreglado de paso:** si una reacción hacía fallar el golpe (también Escudo), la salvación «solo si impacta» seguía pendiente. Y «can't use this feature on it again» se leía como un
  uso por descanso en Hypnotic Gaze, Read Thoughts y Planar Wanderer (`usoTexto.ts`).
- **A mano:** los ataques de conjuro de las criaturas, que no esperan reacciones. De Instinctive Charm: sin mapa o con dos a la misma distancia (2014) decide el Máster, igual que lo que el golpe hace
  además de daño al nuevo blanco y la Resistencia legendaria contra esa salvación. En 2014 el aviso no dice si acierta, pero el registro ya enseña la tirada. La ventaja de
  Mage Slayer necesita mapa. Cutting Words no baja el daño de un conjuro con salvación desde el aviso.

**2026-12-22 · Razas, dotes y opciones que solo se gastaban** (rama `claude/project-thread-uznvu0`, sin SQL). De 61 a 8, contadas en `origenUsable.test.ts`.
- **Inspiración heroica** (`domain/inspiracionHeroica.ts`), que la app no llevaba: es un efecto. La dan Musician, el humano de 2024 al descansar, el Campeón de 2024 al
  empezar su turno y el Máster. Se gasta en la tarjeta de la tirada (`atajosTirada.ts`) o al fallar un ataque (`mejorasAtaque.ts`): 2024 repite el d20; 2014, ventaja.
- **Solos, sin botón.** `pasivasNivel.ts` (`evitaCaer`): Death Ward, Gift of the Protectors y Boon of Misty Escape. `hoja.ts`: el arma del pacto y Hex Warrior.
  `apuntar.ts`: Grappler y la CA solo cuerpo a cuerpo (`ca:cac`). `accionesComunes.ts`: Keen Mind y Observant 2024. `economia.ts`: el aliento y Commander's
  Strike cuestan un ataque. `atajosTirada.ts`: Warlike Familiar; Protection y Defensive Duelist 2024 duran hasta el siguiente turno.
- **Con botón** (`efectosOrigen.ts`): los alientos, Vampiric Bite, Shapechanger, Shape Self, Eerie Token, Mind Link 2024, Musician, Pact of the Blade, Gaze of Two
  Minds, las maniobras que faltaban y las dotes de Forgotten Realms. Una opción de un rasgo puede tener su propio gasto (`OpcionRasgo.recurso`).
- **Siguen como nota (8):** Dexterous Feet, Mind Link, Cartomancer, Planar Wanderer (los portales), Elemental Attunement, Far Scribe y Shape the Flowing River de
  2014, y Boon of Fluid Forms de 2024.
- **A mano:** la tirada del rival al inmovilizarlo con Grappler 2014, el nuevo blanco de Cloud Rune y la ventaja de la mordida del dhampir 2014 a media vida.
  Battle Ready y Shillelagh aún no cambian la característica del arma.
- `scripts/captura-barra.ts`: `--heroica` y `--pulsa "texto"`.

**2026-12-22 · Rasgos de nivel 7 a 20 que solo dejaban su texto** (rama `claude/project-thread-uznvu0`, sin SQL). De 39 a 22, medida aproximada.
- **Solos, sin botón.** `domain/golpesDeClase.ts`: Eldritch Strike en las dos ediciones y las maestrías Vex, Sap y Slow al impactar con un arma en combate;
  Studied Attacks 2024 al fallar; Magical Ambush, escondido (en 2024 también Invisible). La desventaja al salvar contra tus conjuros es `contra.salvaPeor`. `descanso.ts`: Celestial
  Resilience, para él y los cinco primeros que descansan con él (elegir a quién, a mano). `companeros.ts`: PV temporales de Durable Summons.
  `ventanaRespuesta.ts`: Vengeful Ancestors devuelve lo que para Spirit Shield.
- **En la tarjeta de la tirada.** Un 1 natural se salva con Stroke of Luck, Living Legend y Master Duelist (`mejorasTrasPifia`). Drunkard's Luck, Convergent
  Future (solo si la app sabe el número: una salvación o un ataque contra la party; gasta agotamiento), Supreme Sneak 2014 y Steady Eye.
- **Con botón.** Flurry of Healing and Harm (la cura gasta uno de los golpes de la Ráfaga), Strength before Death (turno entero; el orden de iniciativa no
  cambia), Cleansing Touch 2014, Restoring Touch 2024, Shadow Step y el mejorado, Curving Shot, Masterful Shots, Echo Avatar, Infectious Inspiration,
  Master's Flourish y Unstable Backlash (la tabla de Wild Surge). Patient Defense 2024 da PV temporales desde el 10.
- **Metamagia 2024:** dos opciones con Sorcery Incarnate y una gratis por turno con Arcane Apotheosis, con Hechicería innata activa.
- **Arreglo:** al anularse ventaja y desventaja después de tirar contaba el d20 que valía; ahora, el primero que salió.
- **Siguen en texto:** Spell-Storing Item (las dos), Visions of the Past, Master of Nature, Improved Duplicity, Shadow Martyr, Exceptional Training, Perfected
  Bond, Spell Thief, Unerring Eye, Misdirection, Lunar Empowerment, Fathomless Plunge, Sanctuary Vessel, Limited Wish, Arcane Abeyance, Eventide's Splendor y
  Vestige Recovery. Hidden Paths, Arcane Charge y Shadow Walk (las dos) ya eligen casilla en el mapa. Fuera de esa cuenta: la resistencia de Durable Summons 2024, Focused
  Strike 2024 y Eye for Weakness (Insightful Fighting no hace nada aún).

**2026-12-22 · Compañeros de clase en el mapa** (rama `claude/project-thread-uznvu0`, sin SQL).
- `domain/companeros.ts`: qué ficha trae cada rasgo, con qué números, cuánto dura, qué cuesta mandarla y qué le cambian los rasgos altos. Artífice (Eldritch
  Cannon y Steel Defender en las dos ediciones, Homunculus Servant 2014, Reanimated Companion 2024), Animating Performance 2014, Tentacle of the Deeps 2014,
  Vestige Companion y Semblance of Life 2024, Wild Companion en las dos, Summon Wildfire Spirit y Fungal Infestation 2014, Ranger's Companion 2014, Primal
  Companion en las dos, Drake Companion 2014, Manifest Echo 2014, Hound of Ill Omen 2014, Beasts of Ill Omen y Dragon Companion 2024. Y sobre los conjuros: Pact of
  the Chain, Investment of the Chain Master y Undead Thralls (`rasgosDeInvocador`).
- El cañón, el tentáculo y el eco no tienen ficha en ningún libro: están en `FICHAS_DE_RASGO`, con los números de su rasgo. Los del cañón de 2024 no los
  trae el compendio: salen de dnd2024.wikidot.com.
- Dar la orden gasta la acción, la adicional o un ataque (`pagoOrden`, economia.ts). El compañero entra en combate detrás de su dueño, le sigue a la escena activa, si
  cae se lleva su efecto y con un descanso largo recupera PV y usos (acción `descansar-invocadas`, de la ventana del Máster). Acción `cambiar-con-invocada`:
  cambiarse de sitio con el eco o el vestigio. `apuntarArma` mide desde el eco si su dueño no llega.
- Arreglado de paso: el daño de las bestias invocadas no sumaba su característica (el lobo hacía 2d4 en vez de 2d4 + 2), y los rasgos marcados «sin acción»
  (`sinAccion`) la gastaban igual en combate.
- A mano: Invoke Duplicity (la ilusión), lanzar conjuros desde el sitio del compañero, media cobertura junto al cañón, Guardian Coil, Shadow Martyr, Blazing
  Revival, deshacer el eco si acaba el turno a más de 30 pies, ataques de oportunidad desde el eco. Al subir de nivel hay que volver a traerlo para que
  tome los números nuevos.

**2026-12-22 · Luz tras los muros, la mano y las herramientas del mapa** (rama `claude/project-thread-oyi8on`, sin SQL).
- **Luz al otro lado de un muro**: la capa de luz se pintaba entera y solo la tapaba el velo, así que asomaba por el borde difuminado del muro y por lo ya
  explorado (velado, no negro). Ahora, para quien mira como jugador, la luz y su tinte se recortan a lo que ven sus ojos (`enVista`, `tablero/Lienzo.ts`);
  lo explorado queda igual de tenue haya la luz que haya (`veloExplorado`, `visionMesa.ts`). El Máster las sigue viendo todas.
- **La mano** (V, para todos): el izquierdo arrastra el mapa, también desde encima de una ficha (`arrastrarDesde(e, mano)`). La rueda pulsada y Espacio, igual.
- **Soltar una herramienta**: la flecha de la columna, clic derecho sin nada a medias, Esc, o el letrero que sale con el cajón cerrado.
- **Muros** (`MurosMesa.tsx`): a clics o arrastrando; el clic derecho deja una esquina y sigue. **Luces**: se agarran por donde se pinchan, sin imán (Mayús
  lo pone), desde cualquier pestaña menos la goma, y alumbran mientras se mueven (`luzEnMano`). Paleta por pestañas y luces hechas (`LUCES_HECHAS`).

**2026-12-22 · El escudo de la CA, entero en la barra** (`barraMano.css`, sin SQL). Más hueco entre el token y las armas (`.bm-izq`) y el token por encima
(`.bm-quien`): el escudo y el medallón sobresalen por la derecha.

**2026-12-22 · Fase 8, rasgos de nivel 7 a 20** (rama `claude/project-thread-uznvu0`, PR #117, sin SQL).
- Los que se usan: `domain/efectosNivel.ts`, con las piezas de `piezasRasgo.ts`. Los que están siempre puestos: `domain/pasivasNivel.ts` (tabla `PASIVAS`,
  objetos sintonizados, no caer a 0 PV, regeneración, devolver el golpe). De los que tenían botón y solo dejaban texto, quedan 39 de 114 (medida
  aproximada: por el nombre del rasgo en el código).
- `domain/resistenciaMagica.ts`: Magic Resistance y sus parecidas dan ventaja al salvar contra conjuros. Antes no la aplicaba nadie: 109 fichas del
  Manual de monstruos la llevan. La resistencia «daño de los conjuros» (`DANO_CONJUROS`, actor.ts) solo cuenta con daño de un conjuro.
- Modificadores nuevos: `minimoD20` y `sinVentajaContra` (Trance of Order). Opciones de rasgo nuevas: `resucita` y `destruye` (por valor de desafío).
- Cambian una tirada: Flash of Genius, Peerless Skill, Stroke of Luck, Supernatural Defense, Living Legend, Shared Resilience, Homing Strikes.
- **Falta**: Studied Attacks, Eldritch Strike, Master Duelist, Drunkard's Luck, Convergent Future, Celestial Resilience, Strength before Death, Arcane
  Apotheosis, Flurry of Healing and Harm y los que mueven un compañero o un eco. El daño de Holy Nimbus y el susto de Avenging Angel a quien
  empieza el turno cerca salen como nota. Relentless Rage tira la salvación, pero la CD que sube la lleva la mesa. Homing Strikes y Peerless
  Skill de 2024 gastan el dado aunque el ataque siga fallando: se devuelve a mano.

**2026-12-22 · Fase 6, razas, dotes y opciones** (rama `claude/project-thread-uznvu0`, PR #117, sin SQL).
- La regla de cada una, por nombre y edición, en `domain/efectosOrigen.ts` (unas 70), con las piezas de `piezasRasgo.ts`. Las que cambian una
  tirada ya hecha, en `respuestasRasgo.ts`. Los rasgos de raza se separan del texto de la raza en `usosRaza.ts`, también los que no se agotan.
- «Un ataque como acción adicional o reacción» se lee del texto (`ataquesQueDa`, `recetaTexto.ts`) y deja un ataque suelto en
  `Economia.sueltos`, que se gasta antes que la acción.
- `objetivoUnico` (`recetaTexto.ts`): lo que alcanza a una sola criatura se pulsa en el mapa, sin ventana.
- La CD faltaba en quien no lanza conjuros: maniobras (Fuerza o Destreza), runas (Constitución), disciplinas (Sabiduría) y dotes (la
  característica que suben). Las disciplinas elementales gastan ki al lanzar su conjuro.
- Trinquete en `origenUsable.test.ts`: lo que aún solo gasta su acción (narrativo, o ya resuelto por otro lado).
- Queda a mano: la app no comprueba que el ataque suelto se haga con el arma que pide el rasgo; Commander's Strike (ataca otro); la mitad de
  velocidad si se supera Golpe aturdidor en 2024.

**2026-12-22 · Fase 5, conjuros a medias** (rama `claude/project-thread-uznvu0`, PR #117, sin SQL).
- La regla de cada conjuro, por nombre y edición, en `domain/efectosConjuro.ts` (qué deja al fallar, al superar y al impactar, su suelo y su
  área). Se aplica al lanzar (`conReglaConjuro`), así que vale para los conjuros aprendidos antes. Lo que se puede repetir cada turno,
  en `domain/accionesActivas.ts`. Las formas que no trae el compendio, en `domain/modosConjuro.ts`.
- Invocaciones (`domain/invocaciones.ts`): las pone y las quita la ventana del Máster (`useVigiaMesa`), porque un jugador no puede crear
  criaturas en el servidor. Cuentan como de la party, con sus ataques en la barra de quien las trae.
- Teletransporte de 24 rasgos y razas más los conjuros (`domain/teletransporte.ts`). Muros dibujados con dos clics (`AreaMesa.tsx`).
  Áreas al acabar el turno (`AreaEnMapa.cuando` y `fin`). Librarse de lo que apresa (`DetalleCondicion.zafar`, `forcejeo.ts`).
- Conjuros que miran los PV (Sleep y Color Spray 2014, Power Word Kill, Divine Word), robo de vida, Harm y Warding Bond
  (`domain/trasDanoConjuro.ts`).
- Queda a mano, y la tarjeta lo dice: lo narrativo; la mitad al fallar de Melf's Acid Arrow; los 10 pies junto a Wall of Fire.

**2026-12-22 · Fase 4, pasivas y reacciones al gusto** (rama `claude/project-thread-uznvu0`, PR #117, sin SQL).
- Interruptores (`domain/pasivas.ts`): Great Weapon Master y Sharpshooter de 2014 (−5/+10), Great Weapon Master de 2024 (competencia
  al daño, encendido de serie; no cuenta en los ataques de reacción) y golpe no letal para todos (`aplicar.ts`, `noquear`).
- `Personaje.pasivas` y `Personaje.reacciones`, con la acción `preferencias-pj` (`domain/preferencias.ts`). La lista de cada uno sale de los
  mismos catálogos que ofrecen las reacciones (`domain/misReacciones.ts`). «Sola» la usa el navegador del Máster (`automaticaDe`).
- `domain/proteger.ts`: 23 reacciones que restan, parten o se quedan con el daño, propio o de un aliado.
- `domain/contraataque.ts`: 12 contraataques. Salen con el golpe ya resuelto y durante 45 s (`TarjetaLanzamiento.ataques`).
- `domain/guardas.ts`: Arcane Ward, Projected Ward y Bastion of Law paran el daño antes que los PV temporales.
- Tiro sin estorbos de Sharpshooter, Crossbow Expert, Gunner y Spell Sniper en `apuntar.ts`. Atajos nuevos: alas, grito, cola, segunda.
- Pantalla: `mesa/AlGusto.tsx` (junto a las armas) y `mesa/VentanaRespuesta.tsx`. Pruebas: `alGusto.test.ts`.
- Falta: Soul of Vengeance y Mage Slayer; que Sentinel at Death's Door de 2014 quite el crítico; Cutting Words sobre el daño; Armor of
  Hexes e Instinctive Charm. Guardian Coil no mira dónde está el tentáculo. Cada uno responde una sola vez a cada golpe.

**2026-12-22 · Fase 3, rasgos de nivel 1 a 6 con efecto real** (rama `claude/project-thread-uznvu0`, PR #117, sin SQL).
- `domain/efectosRasgo.ts`: tabla por nombre y edición que se pone encima de la receta leída del texto. 84 rasgos de nivel 1 a 6
  (50 de 2014 y 34 de 2024): estados propios, marcas, aliados, recuperar, quien falla la salvación y dados para otra tirada.
- `OpcionRasgo` gana `marca`, `varios`, `unico`, `repone`, `efectoFallo`, `duracionFallo`, `soloTipos`, `condicionYo` y `acabaAl`.
- `EfectoTemporal.contra` (ventaja, crítico y daño de `lanzadorId` contra quien lo lleva) lo leen `apuntar.ts` y `marcas.ts`;
  `acabaAl` quita el efecto al atacar o al lanzar (`acabarAl`).
- Las marcas se ponen pulsando en el mapa (`useElegirMarcado`); sin mapa, en la ventana del rasgo.
- Pruebas: `efectosRasgo.test.ts`, con los personajes de `heroePrueba.ts`.
- Falta: Arcane Ward, Projected Ward y Bastion of Law (absorber daño, con la fase 4); compañeros e invocaciones en el mapa;
  Storm Aura, Adjust Density, Elemental Affinity de 2014 e Insightful Fighting. Emboldening Bond recuerda el +1d4, no lo suma.
  El límite por descanso largo de Harness Divine Power sale escrito, no se cuenta.

**2026-12-22 · Fase 2, lanzar sin ventana** (rama `claude/project-thread-uznvu0`, PR #117, sin SQL).
- `LanzarConjuro.tsx` sale como tira (`.lz-tira`) encima de la barra si quien lanza tiene ficha a la vista y el conjuro no pide
  elegir nada más (forma, tipo, transformación). «Más» la pasa al diálogo de siempre, que es el mismo componente.
- `apuntarMesa.tsx`: la petición de objetivo admite varios (`varios`), a uno mismo (`conmigo`), un rótulo por ficha (`rotulo`) y
  saber que se ha dejado (`alDejar`). `dueno` permite renovarla sin que cuente como dejarla.
- `domain/probabilidadConjuro.ts`: acertar el ataque o fallar la salvación, con la misma preparación que la tirada
  (`prepararSalvacion`, separada de `tirarSalvacion`). La de salvación contra criaturas, solo el Máster (sin decidir con la dueña).
- También sale la probabilidad de cada ficha al apuntar un arma.
- Falta: las criaturas y los conjuros con `elige` o formas siguen con ventana cuando piden algo más.

**2026-12-22 · Fase 1, todo lo que se usa, en la barra** (rama `claude/project-thread-uznvu0`, PR #117, sin SQL).
- `domain/usoTexto.ts` lee del texto en inglés de cada rasgo su acción, usos, recarga, reserva de la que se paga, dados y
  salvación (`CURADO` corrige por su nombre los que se leerían mal). `domain/recetaTexto.ts` lo convierte en receta con los
  números del personaje; es lo último que mira `recetaDe`, así que las recetas hechas a mano mandan.
- Lo que se paga con otro rasgo (`RecetaRasgo.paga`) baja de esa reserva. Reservas de dados: Healing Light, Balm of the Summer
  Court, Warrior of the Gods y Psionic Power (sus poderes de 2014, como opciones).
- `HabilidadPj.usosTexto` marca los usos leídos del texto: suben con el nivel. Los puestos a mano no se tocan.
- La barra y la ficha usan con un clic lo que no pide elegir nada (`usoDirecto`).
- Trinquete en `recetaTexto.test.ts`: 23 rasgos nombran una acción y se quedan fuera, mirados uno a uno.
- Arreglado de paso: sin tiendas, `SincronizarTrueques` mandaba `reponer-tiendas` en bucle desde la web del Máster (`tocaReponer`).
- Falta: el efecto de cada rasgo más allá de dados, PV temporales y condición (fase 3); dotes y razas (fase 6).

**2026-12-21 · M-7, lo explorado guardado en la campaña** (rama `claude/project-thread-8gfhfy-fase4`, **sin SQL**). Fase 4.
- `domain/explorado.ts`: `Personaje.explorado` (por escena: vuelta `v` = `vision.reinicio`, casillas en filas y tramos
  «y:x0-x1,x2;…», fecha). Un mapa entero de 200 × 200 ocupa menos de 2 KB. Se quedan las 24 escenas más recientes.
- Acción `explorar` (`accionesMesa.ts`): el jugador guarda lo de su personaje; se **suma** a lo que había (dos dispositivos
  no se pisan). No se deshace ni sale en el registro. No hace falta SQL: la fila del personaje ya la escribe su jugador
  (`aplicar_accion`, regla de `personajes`); comprobado en `probar-tablas.ts`.
- `useExploradas` (`VisionMesa.tsx`): sigue con el localStorage, suma lo del personaje (de otro dispositivo) y guarda lo
  nuevo a los 4 s de pararse la ficha. El Máster mirando como jugador sigue solo en su navegador.
- Pruebas: `explorado.test.ts` (6); 1876 unitarias y los e2e de visión, tablero y movimiento en verde. `probar:tablas`:
  falla «un navegador viejo aún puede leerla», igual sin este cambio (viene de main).

**2026-12-21 · M-7, las reglas que dependen de ver** (rama `claude/project-thread-8gfhfy-fase3`, sin SQL). Fase 3.
- `veA` (`visionMesa.ts`): si una ficha ve a otra con los ojos, la luz y los sentidos de la escena (muros, luces, visión en
  la oscuridad, vista ciega, vibración); null sin la visión encendida o si no están en la misma escena. No mira condiciones.
- `contraObjetivo` (`apuntar.ts`), y con él armas, conjuros, criaturas y oportunidad: atacar a quien no ves, desventaja
  («no ve a X»); a quien no te ve, ventaja («X no le ve»). No se repite lo que ya dicen cegado, invisible o escondido.
- Esconderse (`esconderse.ts`): `quienLeVe` (2014) ya no descubre a alguien con un enemigo tras un muro o a oscuras.
  `aLaVistaDe`: al esconderse en combate, el aviso dice quién le ve («lo decide la mesa»); a un jugador solo le nombra a
  los que él también ve. No impide esconderse.
- Coste: `veA` ~0,4 ms por llamada en un mapa de 500 tramos (la primera, ~30 ms, hace los polígonos de las luces).
- Pruebas: `visionMesa.test.ts` (+4); 1868 unitarias y los e2e de objetivos, reacciones, forcejeo, oportunidad y visión en verde.

**2026-12-21 · M-7, la luz con su color y la visión en la oscuridad en gris** (rama `claude/project-thread-8gfhfy`, sin SQL). Fase 2.
- `tablero/Lienzo.ts`: dos texturas más en la visión. **Tinte**: la zona de cada luz (y más su parte brillante) con su color,
  difuminada y sumada (`add`) encima de la oscuridad; de noche entera, en penumbra a la mitad, de día nada (`ALFA_TINTE`). Una
  luz sin color es cálida, como ya decía `Luz.color` (`COLOR_LUZ_DEFECTO` en `vision.ts`): antorchas y *Luz* incluidas.
  **Gris**: de noche, lo que solo alcanza la visión en la oscuridad (sin luz que llegue ni vista ciega) enseña una copia del
  mapa sin color (`imagenGris`, los mismos trozos con `ColorMatrixFilter.desaturate`) con esa zona de máscara. Solo con mapa;
  el tablero vacío no tiene color que quitar. Las fichas son HTML y siguen a color.
- Probado: e2e de visión, tablero y fichas en verde; a mano, una escena de noche con un mapa de colores, visión en la
  oscuridad y dos luces (cálida y fría). La antorcha del token (PR #97) ya enciende su luz por `lucesDeActor` (`luzMano.test.ts`).

**2026-12-21 · M-7, rendimiento de la visión** (rama `claude/project-thread-8gfhfy`, sin SQL). Encargo de la dueña (fase 1 del remate de M-7).
- `domain/muros.ts`: `poligonoVisible` y `bloqueado` miraban todos los muros en cada rayo (cuadrático: 500 tramos, ~23 ms por
  ojo; 1000, ~75 ms). Con 24 muros o más usan un índice por celdas (se hace una vez por lista de muros, sentido y puertas
  abiertas) y cada rayo deja de mirar en cuanto sabe dónde se para: 500 tramos, ~3,5 ms; 1000, ~4 ms. El resultado es
  **idéntico** al de antes: `poligonoVisibleLineal` y `bloqueadoLineal` se quedan como referencia y las pruebas comparan los
  dos con mapas al azar (tipos, puertas, diagonales, medias casillas, esquinas).
- Los polígonos se guardan (512, los últimos) por una huella del contenido de los muros: el mismo punto da **el mismo array**,
  aunque el estado llegue copiado del servidor. `mismoCampo` (`visionMesa.ts`) lo aprovecha: `CapaFichas` sigue con el campo
  de antes si sale igual, así que una tirada, la vida o una ficha ajena sin luz ya no repintan la visión ni recalculan lo
  explorado.
- `tablero/vista.ts`, `mismaVista`, en `usoTablero.ts`: abrir una puerta o tocar la niebla cambian la escena pero no la vista;
  antes `ponerEscena` repintaba cuadrícula, fondo, niebla y visión enteras. `Lienzo.pintarVision` repinta solo el velo cuando
  solo cambia lo explorado (justo después de cada movimiento). Medido en el e2e de visión: abrir la puerta, de 3 repintados a 1.
- Pruebas: `muros.test.ts` (+3), `visionMesa.test.ts` (+2), `tablero.test.ts` (+2); 1864 unitarias y los e2e en verde.

**2026-12-21 · SQL 27 aplicado** (sin rama de código). `27-iniciativa` aplicado con el sí de la dueña (migración
`27-iniciativa`): el servidor ya aplica la regla de mesa `iniciativaJugadores` (INC-12 n.º 2). `25` y `26` ya lo estaban
(2026-12-10 y 2026-12-13). Detalle en `ESTADO-COFRE.md` (Servidor).

**2026-12-17 · Comodidad, décima vuelta: lo que quedaba suelto** (rama `mesa/comodidad-4`, sin SQL).
- **Traductor** (`ui/traductor.ts`, reporte de Discord del 12-12): React escribía en el texto original, que Google deja fuera de la
  página; ahora se sigue qué `<font>` lo tapa y se pone un texto **nuevo** en su sitio (Google no vuelve a traducir un nodo por el que
  ya pasó). Comprobado con el script de Google de verdad; `e2e/traductor.e2e.ts` usa uno de mentira que hace lo mismo.
- **Agarres** (`domain/agarres.ts`, `presasTrasMover` en `forcejeo.ts`): la presa va detrás, moverse cuesta el doble (`Lastre`) y el
  agarre se acaba si los separan o quien agarra cae. Lo hace la ventana del Máster en la Mesa (`ui/mesa/vigiaMesa.ts`): **con la del
  Máster cerrada o en el Cofre no pasa**. El arrastre se deshace con el movimiento (`mover-fichas.arrastradas`).
- **Esconderse** (`domain/esconderse.ts`): `Economia.escondido`; se acaba por lo que hay en el registro (`escondido`, economia.ts). La
  Percepción pasiva de 2014 la mira la ventana del Máster, que es quien la sabe. **Preparar**: `Economia.preparada`.
- Toca del Cofre: `tipos.ts`, `economia.ts`, `insignias.ts`, `store/historial.ts`, `glifos.tsx`, `traductor.ts`.
- Límites: un personaje empujado mueve él su ficha; esconderse no mira muros ni luz (lo decide la mesa).

**2026-12-17 · Comodidad, novena vuelta: las acciones comunes hacen lo que dicen** (rama `mesa/comodidad-3`, sin SQL).
- `domain/forcejeo.ts` (Empujar, Derribar, Agarrar, Soltarse) y `domain/pruebasActor.ts`: 2014, prueba enfrentada; 2024, salvación
  contra CD 8 + FUE + competencia. El otro queda `pendiente` en la tarjeta (`PendienteObjetivo.prueba`) y quien lo lleva lo resuelve
  con su botón: **el servidor no deja que un jugador escriba en una criatura ni mueva fichas ajenas** con `accion-comun`, así que el
  resultado lo aplica siempre el Máster. En el acto, solo si lo hace el Máster con «Cada uno tira su salvación» apagado.
- Ayudar: `Economia.ayuda` {id, objetivo}; la lee `contraObjetivo` (que ahora recibe `atacante`) y se gasta cuando un ataque del
  registro lleva ese `ayuda`. Nadie escribe en la fila de quien ayudó.
- Límites: a una criatura agarrada por un personaje la suelta el Máster; el agarre no se acaba solo si quien agarra cae incapacitado
  o se aleja, ni arrastra a la presa; un personaje empujado mueve él su ficha. Prueba: `e2e/mesa-forcejeo.e2e.ts`.

**2026-12-17 · Comodidad, octava vuelta: cómo está el objetivo** (rama `mesa/comodidad-3`, sin SQL).
- `contraObjetivo` (`domain/apuntar.ts`) dice qué da el objetivo a quien le ataca; lo usan armas, conjuros
  (`contraConjuro`), oportunidad y criaturas. `modoConMapa` recibe las fuentes sueltas: una ventaja y dos desventajas, normal.
- `esquiva` (`domain/economia.ts`): `economia.esquivando` no lo leía nadie. También da ventaja en DES (hoja y criaturas).
- `criticoSiImpacta` en la entrada de la tirada. Las criaturas miran alcance largo, enemigo pegado y cobertura.
- `siguePaso` y la confirmación sola valen también para los conjuros de ataque (`store/ataquesPropios.ts`, `useTirarSiguiente`).
- `LanzarConjuro`: objetivo ya marcado, distancias y aviso de fuera de alcance. Ha tocado archivos comunes con el Cofre
  (`Chat.tsx`, `TirarArma.tsx`, `LanzarConjuro.tsx`, `hoja.ts`).
- Falta: con varios rayos a menos objetivos, no se sabe a quién va cada uno y se tiran como siempre.

**2026-12-17 · Comodidad, séptima vuelta: el suelo y el panel del Grupo** (rama `mesa/comodidad-3`, sin SQL).
- Derribado: `levantarse`, `derribado` y `costePie` (`domain/movimiento.ts`); `rutaPor` y `alcanzables` aceptan `arrastra`.
  El botón está en `MovimientoBarra.tsx`.
- `PanelGrupo`: alto según la party, debajo de las pestañas; se esconde con un cajón o un bloque abiertos y vuelve solo.
- `Lienzo.montar`: al cambiar de tamaño se conserva el centro de la cámara.
- Menú de la ficha: «Mitad». `alCombate` suelta la selección si eran varias.

**2026-12-17 · Comodidad, sexta vuelta: oportunidad de un clic** (rama `mesa/comodidad-3`, sin SQL).
- `domain/oportunidad.ts`: el aviso del registro lleva `oportunidad: { atacante, objetivo }` y de ahí sale la tarjeta
  (`TarjetaOportunidad`, `SiguePaso.tsx`). Se va al gastar la reacción, en su turno, a los 90 s o si vuelve a su alcance.
  Un ataque de criatura como reacción: `EleccionAtaqueCriatura.reaccion`; con arma, quinto parámetro de `atacar`.
- Flechas y arrastre van por la misma función (`irA`, `CapaFichas.tsx`): muros, pies gastados y oportunidad.
- `store/historial.ts`: `moverse` justo después de `mover-fichas` se une a ese paso (`gasto`); Ctrl + Z deshace los dos.
- `domain/resumenTurno.ts` (dos fotos del estado) y `useResumenTurno`. `sinEnemigos` (`combateMesa.ts`).
- Un botón que la tecla D no deba pulsar: clase `sin-tecla`.
- Prueba de dos navegadores: `e2e/mesa-oportunidad.e2e.ts`.

**2026-12-17 · Comodidad, quinta vuelta: alcance, buscador y ataques con menos clics** (rama `mesa/comodidad-3`, sin SQL).
- Hasta dónde llega: `domain/alcanceMovimiento.ts` (`alcanzables`, `manchaDe`) y `AlcanceMovimiento` en
  `ui/mesa/Senalado.tsx`. A un jugador no le descubre nada que no vea (niebla, oscuridad); el Máster atraviesa muros.
- El ratón une listas y mapa: `store/senalado.ts`. `DistanciaSenalado` y `LuzSenalado` se repintan solos, sin la capa.
- Buscador (Ctrl + K): `ui/BuscadorRapido.tsx`, `domain/buscador.ts` y `ui/mesa/mandoMesa.ts` (lo que el tablero deja
  hacer desde fuera: fichas que ve quien mira, centrar, abrir escena).
- `unicoEnemigoAlAlcance` (`domain/apuntar.ts`): solo armas que no se lanzan ni disparan y enemigos que se ven.
- Tecla D (`EncimaBarra`): el botón se elige con `BOTON_QUE_TOCA`; si una tarjeta nueva usa otra clase, añadirla ahí.
- Dados: `Mesa.apurar` cambia el ritmo con los dados en el aire; en ráfaga se acortan las pausas.
- Pruebas de punta a punta de la Mesa (fichas, movimiento, objetivos, reacciones, tablero), en verde.

**2026-12-17 · Comodidad, cuarta vuelta: esperar el turno y los refuerzos** (rama `mesa/comodidad-2`, sin SQL).
- `turnosHasta` (`domain/combateMesa.ts`): turnos que faltan, sin contar las criaturas escondidas. Lo pinta el reloj de
  `BarraMano.tsx` (`.bm-espera`). `AvisoTuTurno` cambia el título de la pestaña si no se está mirando.
- `CapaFichas.tsx`: `cuantasAlTeclear` y `refuerzos` (entran al combate cuando ya están en el estado, no antes).
- Al empezar el combate la cámara se acerca; el Máster que entra con uno en marcha, también (si sigue el turno).
- `.btn.peq` no tenía estilo en ningún sitio; ahora sí, solo en la Mesa.
- La tanda anterior (`mesa/comodidad`) está publicada: PR 85.

**2026-12-17 · Comodidad de la Mesa, en tres vueltas** (rama `mesa/comodidad`, sin SQL).
- El paso siguiente, encima de la barra: `domain/siguePaso.ts` (impacto, daño, aplicar, conjuro; caduca a los 3 min) y
  `ui/mesa/SiguePaso.tsx`. Al Máster, además, lo que proponen los jugadores. El botón principal no cambia de sitio.
- Teclas de la barra: `ui/mesa/teclasBarra.ts` (1…0, Mayús + n armas, objetos dos veces).
- La barra del Máster sigue a la ficha elegida: `store/enMano.ts`, válido para el turno en que se eligió.
- Menú de la ficha: vida escrita (`leerVida`) y condiciones, también para varias; su tamaño ya no depende del zoom.
- Las criaturas apuntan en el mapa (`pedirObjetivo`); la pregunta se ve arriba (`PreguntaObjetivo`) y lleva una ×.
- Un jugador entra centrado en su ficha; el Máster, en móvil o tableta y con combate, en quien actúa.
- Móvil en vertical: clase `estrecha` (lienzo de menos de 620 px) y todos los diálogos caben en el lienzo compacto.
- Sin probar con un móvil de verdad (solo con el tamaño y el táctil simulados).

**2026-12-11 · Una sola barra de mano para personajes y criaturas** (rama `mesa/barra-criaturas`, sin SQL; bug de
raul.07 en #bugs-y-errores: la parte de abajo salía rara con un lobo elemental).
- `ui/mesa/RejillaBarra.tsx`: la rejilla común (cresta, insignias, rejilla editable con candado, cápsula con botones
  extra `BotonControl`, `CasillaComun`, tipo `Celda`). `BarraMano.tsx` solo construye las casillas del personaje.
- `ui/criatura/BarraCriatura.tsx`: `ArmasCriatura` (ataques en las casillas de armas, mínimo 4; Empujar/Agarrar en los
  huecos) y `CentroCriatura` (acciones, adicionales, reacciones, legendarias, pasivas y comunes en acciones; conjuros
  con sus espacios y las legendarias `.bm-leg` en la cresta; Ficha/Anunciar/Reponer en la cápsula). Fuera la barra
  `.bcr` y sus estilos (queda `.bcr-objetivos`, el diálogo de objetivos).
- La colocación de una criatura se guarda por ficha del bestiario (`useQuienBarra().clave` = `criatura:<id>`).
- `e2e/mesa-reacciones.e2e.ts` busca la Garra en el grupo «Ataques» de la barra. 1497 pruebas y 17 e2e en verde.

**2026-12-10 · P3 tercera tanda (metamagia) y P4 (respuesta casera)** (rama `mesa/p4-homebrew`, sin SQL).
- `domain/metamagia.ts`: opciones que valen por conjuro, coste por edición, `aplicarMetamagia` (cambia el conjuro y
  dice qué hacer) y `potenciar`. `EleccionLanzamiento.metamagia`/`transmutarA`; `PlanLanzamiento.metamagia` (los puntos
  se gastan en `lanzar-hechizo`; Acelerado gasta la adicional). `tirarSalvacion` admite una desventaja (Intensificado),
  también en la salvación pendiente (`PendienteObjetivo.desventaja`). Diálogo: fila `.lz-meta` en `LanzarConjuro.tsx`.
- P4: `RespuestaRasgo` (`mecanicas` de un rasgo) → `atajoCasero` en `atajosTirada.ts` (con `leerCantidad`: «1d4+prof»,
  «car», «nivel»). Editor: `ui/EditorRespuesta.tsx`, montado en `CamposHabilidad` (Habilidades.tsx), no en criaturas.
- Presagio: `HabilidadPj.dadosGuardados`, se tiran en `prepararDescanso` (largo) y se gastan con un `GastoAtajo` `dado`.
  Aguante incansable en `recibirDano` (automatizacion.ts). Hechizo buscador, atajo.
- Arreglo: los atajos genéricos (Presagio, Buscador, caseros) quedaban detrás del `return` de «contra el golpe» y solo
  salían en la ventana.
- **Aviso al Cofre**: toca `tipos.ts` (`RespuestaRasgo` en `MecanicaRasgo`, `HabilidadPj.dadosGuardados`,
  `DanoPendiente.potenciado` y `atrapados[].cuidado`), `Habilidades.tsx` (la línea del editor), `descanso.ts`
  (Presagio), `automatizacion.ts` (Aguante incansable), `salvaciones.ts` (desventaja opcional), `economia.ts`
  (`cuentaGasto` exportada) y `mecanicasRasgo.ts` (`describirRespuesta`).

**2026-12-10 · P3, segunda tanda y repaso de reacciones** (rama `mesa/p3-reacciones`, sin SQL). Repaso completo en
`REPASO-REACCIONES.md`.
- `domain/atajosTirada.ts` pasa a ser una tabla: cada atajo dice cuándo sale, su ajuste y su `uso` (`UsoAtajo`:
  gastos de usos, puntos, marca o espacio, y la reacción). Nuevos: Púas plateadas, Doblar la suerte, Augurio cósmico,
  Indomable, Alma de diamante, Pies afortunados, Momento de presciencia, Destello protector, Esquiva sombría, Guarda
  entrópica, Protección, Duelista defensivo, Defensa gloriosa, Desvío arcano, Maniobra protectora, Escudo rúnico.
- `quienesPueden` abre la ventana también a quien tiene un atajo que haría fallar el golpe (aliados incluidos);
  `respuestas` admite `'atajo'`. `VentanaRespuesta.tsx` enseña los atajos (hook `useTirarAtajo` en `AjustarTirada.tsx`).
- Salvación pendiente fallada con atajos propios: se para y ofrece repetir (`SalvarPendiente.tsx`); la acción
  `salvar-pendiente` lleva `atajo`, `nota` y `absorber` (Absorber elementos ante alientos y áreas).
- Ventana: `aguante`, `hadozee` y `contragolpe` restan su tirada, como Desviar.
- **Aviso al Cofre**: toca `reacciones.ts` (tres reacciones nuevas; los rasgos con `usosMax` gastan un uso y sin usos
  no se ofrecen), `ui/SalvarPendiente.tsx` (la salvación fallada y Absorber), `salvacionesPendientes.ts`
  (`Consecuencia.partes`, el daño por tipos antes de defensas) y `ataqueCriatura.ts` (rellena `partes`).

**2026-12-10 · P3, primera tanda: Suerte, Inspiración bárdica y Palabras cortantes** (rama `mesa/p2-ajustes`, sin SQL).
- `domain/atajosTirada.ts`: `atajosPara` (qué botón sale en qué tirada) y `gastarAtajo`. La acción `ajustar-tirada` lleva
  un `atajo` opcional: el ajuste y su gasto van juntos (y se deshacen juntos). Solo el dueño gasta sus recursos.
- Los botones salen junto al «±» en las 15 últimas entradas del registro. Pendiente de P3: Escudo bien hecho,
  Indomable, Alma de diamante, Presagio con sus dos d20, metamagia y seguir en pie a 0 PV.

**2026-12-10 · P2: modificar una tirada ya hecha** (rama `mesa/p2-ajustes`, sin SQL).
- `domain/ajustesTirada.ts` (piezas puras y `ajustarEnRegistro`), acción `ajustar-tirada` (cualquiera que vea la
  tirada; deshacible), `ui/mesa/AjustarTirada.tsx` (el «±» en `TarjetaTirada`, en sus filas de daño y en el ataque de
  un golpe de criatura que espera). Estilos en `chat.css`.
- **Aviso al Cofre**: `Chat.tsx` monta `AjustarTirada`; la nota del ajuste va en `nota` de la entrada (como
  `mejorasAtaque.ts`) y en `gasto` de la tarjeta de criatura.

**2026-12-10 · P1 del análisis de automatizaciones: ventana de respuesta** (rama `mesa/p1-ventana`, sin SQL). Ver
`docs/hoja-de-ruta/ANALISIS-AUTOMATIZACIONES.md`.
- `domain/ventanaRespuesta.ts`: el ataque de criatura queda pendiente (`TarjetaLanzamiento.espera`) si algún objetivo
  puede usar Escudo (solo si +5 lo haría fallar), Esquiva asombrosa, Desviar proyectiles o Absorber elementos. Con
  respuesta de todos o a los 15 s, el navegador del Máster lo aplica solo (`resolver-ventana`). Sin nadie que pueda, se
  aplica en el acto como antes. Respeta el automatismo «Reacciones».
- `ataqueCriatura.ts`: `anunciarAtaqueCriatura` / `resolverAtaqueCriatura`; el plan guarda el detalle por objetivo.
- Acciones `responder-ventana` (jugador, solo su personaje) y `resolver-ventana` (Máster, deshacible).
- UI: `ui/mesa/VentanaRespuesta.tsx` (un clic por reacción, «Nada», barra de tiempo); en el registro, «Aún sin aplicar»
  con «Aplicar ya» para el Máster (`Chat.tsx`, `EsperaGolpe`).
- Pruebas: `ventanaRespuesta.test.ts` (9) y `e2e/mesa-reacciones.e2e.ts`.
- Segunda ronda: modos del automatismo «Reacciones» (`confirmar` = «Siempre»: `EsperaRespuesta.alMaster`, solo
  «Aplicar ya»); Resistencia legendaria (`domain/resistenciaLegendaria.ts`, acción `resistencia-legendaria`, deshacible;
  botón en `FilasSalvacion` vía la prop nueva `extra`). Falta: P2 (Suerte, Palabras cortantes…).
- Al fusionar con `mesa/salvaciones-pendientes`: las salvaciones con botón dorado se quedan; **los ataques a quien puede
  reaccionar ya no quedan «pendientes» (`tipo: 'ataque'`)**: los lleva la ventana (más reacciones, un clic, se aplica
  sola). Mientras espera, la tarjeta no guarda `golpes` (se calculan de `espera`); al resolver, se suman a los de las
  salvaciones tiradas mientras. Falta: Absorber elementos con «Cada uno tira su salvación» encendido (hoy solo se
  ofrece cuando la app tira las salvaciones).
- **Aviso al Cofre**: `tipos.ts` gana `TarjetaLanzamiento.espera?` (al final) y `Chat.tsx` la enseña. En `reacciones.ts`,
  `reaccionesDe` y las de criatura miran `modoAutomatismo(...) === 'apagado'` en vez de `!automatico(...)` (el modo
  «Preguntando» de Reacciones ya no las apaga). `FilasTarjeta.tsx`: `FilasSalvacion` acepta `extra`. Usa `usarReaccion`
  de `reacciones.ts` sin cambiarlo.
**2026-12-10 · Cada uno tira su salvación** (rama `mesa/salvaciones-pendientes`, sin SQL). Pedido por la dueña.
- Áreas de conjuro, rasgos con salvación y acciones de criatura contra la party dejan cada salvación **pendiente**: botón
  dorado al jugador (registro y encima de la barra del tablero) y al Máster para sus criaturas; «pendiente» al lado de
  cada nombre en la tarjeta; el daño de un conjuro espera a todas (el Máster puede tirar las que falten).
- El golpe de una criatura a quien tiene una reacción a «te atacan» (Escudo…) espera a «Recibir el golpe», contra la CA
  que tenga entonces. Botones dorados para gastar Inspiración bárdica, Ataque preciso o Golpe guiado en un ataque que
  falla por poco (`mejorasAtaque.ts`). Con objetivo marcado, el daño va directo a él (`Aplicar.tsx`).
- Pruebas: `salvacionesPendientes.test.ts` (7); 1438 en verde. Probado en una campaña local sin nube.
- Falta: Suerte y otras repeticiones de tirada; la mitad del daño de Esquiva asombrosa sigue siendo texto; la pausa
  por reacción solo está en acciones de criatura sin salvación.

**2026-12-09 · M-6, ronda 1: apuntar con armas en el tablero** (rama `mesa/b5-objetivos`, sin SQL). Sigue el diseño ya
aprobado (`diseno/Combate.dc.html` §1 y §4: elegir objetivo en el mapa y tirar; las puntas del color de quien apunta).
- `domain/apuntar.ts`: pies entre fichas (con altura), alcance del arma (cuerpo a cuerpo; normal y largo si se lanza o
  dispara; más allá del largo no se tira), desventaja por distancia y por un enemigo en pie a 5 pies al disparar,
  **cobertura por muros** con la regla de esquinas del DMG (media +2, tres cuartos +5, total no se apunta; los muros de
  terreno, media como mucho; las criaturas en medio no cubren todavía) y la **probabilidad de acertar** (bono con sus
  dados, crítico ampliado, ventaja y desventaja). 16 pruebas.
- `store/objetivo.ts`: varios objetivos (la API de uno sigue igual). En el mapa, T sobre una ficha (Mayús + T añade; T
  en el vacío los quita); `CapaFichas` pinta las puntas (`.mf-diana`).
- `ui/mesa/apuntarMesa.tsx`: el clic en un arma de la barra va contra el objetivo marcado o pide elegirlo en el mapa
  (fichas a las que no llega, apagadas; Esc o clic derecho lo dejan). La ficha del arma dice contra quién, a cuántos pies,
  la cobertura, la desventaja y el % (solo si quien mira ve la CA: el Máster, o contra un personaje). `ResolverAtaques`
  confirma «Impacta»/«Falla» solo si se conoce la CA y el objetivo no tiene reacción a «te atacan» (Escudo…); si la
  tiene, queda la tarjeta de siempre. `RotulosSalvacion` saca el rótulo sobre la ficha.
- Pruebas: `apuntar.test.ts`, `objetivos.test.ts` (cobertura) y `e2e/mesa-objetivos.e2e.ts`; las 15 de punta a punta y
  las 1431 unitarias en verde.
- Falta de M-6: la **ventana de reacción** en el momento (Escudo, Contrahechizo, ataque de oportunidad) con preferencia
  preguntar/siempre/nunca; objetivos para los ataques de rasgos; números flotantes con su propio interruptor; invocaciones
  y formas ligadas a quien las invoca; que las criaturas en medio den media cobertura.

**2026-12-09 · M-7: la pantalla de muros, puertas, visión y luz** (rama `mesa/b6-vision`, fusionada en main con el sí de la dueña; **SQL 24 aplicado** el 2026-12-09 con el sí de la dueña, migración `24-puertas`: los jugadores ya abren puertas en las campañas en tablas).
- La dueña aprobó `diseno/Vision.dc.html` sin contestar las tres preguntas: van las propuestas (lo explorado se recuerda
  velado en cada navegador y el Máster lo borra; visión compartida apagada al empezar; las escenas de antes, sin visión).
- `tablero/Lienzo.ts`: capa `vision` (bajo la niebla) con dos texturas a poca resolución: la luz (oscuridad de la escena
  con las luces y la visión en la oscuridad borradas) y lo que no se ve (negro; lo explorado, velado). El Máster la ve
  al 40 %; mirando como jugador, opaca.
- `domain/visionMesa.ts`: `campoMesa` (los ojos de quien mira: los suyos; compartida o Máster, los de todo el grupo),
  `cruzaMuro`/`pasoContraMuro`, recortes de luz (radio y cono) y lo explorado (`casillasVistas`). `fichasParaVer` esconde
  a un jugador las fichas que no ven sus ojos. `mover-fichas` lleva `ruta` opcional y `motivoAccionMesa` para a los
  jugadores en los muros (también sin la visión encendida). `AjustesVision.reinicio` borra lo explorado; `CambiosVision`
  deja apagar la compartida con `false`.
- `ui/mesa/MurosMesa.tsx`: herramienta «Muros y luces» (W): tipos de muro, puertas (normal, llave, secreta; clic en un
  muro lo vuelve puerta), goma, luces del Máster con su panel (radios, color, cono, apagar, quitar) y los medallones de
  las puertas para todos. `ui/mesa/VisionMesa.tsx`: «Visión y luz» en los ajustes del mapa y lo explorado (localStorage).
- Pruebas: `visionMesa.test.ts` (8) y `e2e/mesa-vision.e2e.ts` (la jugadora abre la puerta con el SQL 24 en el Supabase
  de mentira). Falta mirar a mano el tinte de color de las luces (no se pinta, solo su radio) y el rendimiento en mapas
  con muchos muros.

**2026-12-09 · M-7 empezado: motor de muros, visión y luz, y su hoja** (rama `mesa/b6-vision`, **SQL 24 sin aplicar**).
- `domain/muros.ts`: muros en casillas con los tipos de Foundry (normal, terreno, invisible, etéreo, ventana), puertas
  (normal, con llave, secreta), qué para cada uno (paso, vista, luz), `bloqueado`, `tramoBloqueado` (para la ruta de
  las fichas), el polígono de visión (`poligonoVisible`, rayos a los extremos; el terreno para a partir del segundo),
  dibujar en cadena e imantar. Las puertas abiertas van aparte, en `Escena.abiertas`.
- `domain/vision.ts`: luz de la escena (día, penumbra, oscuridad o según el reloj), luces del Máster, **luces sacadas
  del inventario** (objetos equipados por nombre o por su descripción «bright light in a N-foot radius…», y efectos de
  *Luz*, *Luz del día*, *Llama continua*, *Producir llama*), sentidos de la hoja o del texto de la criatura,
  `campoDeVision`, `vistoEn` (brillante, tenue, gris, no) y `fichaVista` (con el sentido de la vibración).
- Escena: `muros`, `abiertas`, `luces` y `vision` (`{ ambiente?, compartida? }`; sin ella, todo como hasta ahora).
  Acciones `poner-muros`, `quitar-muros`, `puerta` (también los jugadores: solo puertas normales de su escena),
  `poner-luces`, `quitar-luces` y `editar-escena` con `vision`; todas se deshacen.
- `supabase/24-puertas.sql` (el 23 es del PR #60): `aplicar_accion` desde el 22, con una excepción: un jugador cambia
  solo `abiertas` de una escena a la vista, y solo puertas normales. **Pide permiso para aplicarlo**; sin probar aún con
  `probar-tablas --local`.
- Hoja `diseno/Vision.dc.html` **esperando el «sí» de la dueña** y sus respuestas (niebla de exploración recordada,
  visión compartida por defecto, escenas de antes sin visión).
- Falta (tras la hoja): pintar muros, puertas, oscuridad y luces en `tablero/Lienzo.ts`; la paleta de muros y luces;
  el menú «Visión y luz» de la escena; esconder fichas no vistas en `fichasVista.ts`; la ruta que se para en los muros
  (y comprobarlo en `motivoAccionMesa` de `mover-fichas`); niebla de exploración (B6.6); novedad y e2e.
- `muros.test.ts` y `vision.test.ts` (32 pruebas); `npm test` 1405 en verde y build limpio.

**2026-12-09 · Terminar turno en las campañas en tablas** (rama `mesa/terminar-turno`, **SQL 23 sin aplicar**).
- El servidor rechazaba «terminar-turno» de un jugador: desde «rehacer turnos» (`b66a270`) `pasarTurno` guarda `cumbre` en el encuentro y `turnos_permitidos` (10-turnos.sql) no la aceptaba. `supabase/23-turnos-cumbre.sql` la añade; nada más cambia.
- El DM ya podía pasar cualquier turno (barra de mano, cinta de iniciativa, Intro): queda atado con una prueba en `iniciativa.test.ts` y una comprobación en `probar-tablas.ts` («el DM pasa el turno de un jugador»). El botón de la barra de mano del DM dice de quién es el turno que pasa.
- `npm run probar:tablas`: todo bien (antes fallaban 2). Falta aplicar el 23 en Supabase, con permiso.

**2026-12-09 · Revisión y arreglos de fichas de criatura** (rama `mesa/fichas-criatura`, sin SQL).
- Las acciones y conjuros de criatura se rechazan si quien los usa está a 0 PV o tiene una condición que le incapacita; se vuelve a comprobar al aplicar la acción.
- Los críticos automáticos por paralizado/inconsciente requieren fichas a 5 pies según la geometría del tablero y la altura.
- El editor permite marcar ataques de criatura como mágicos; los conjuros de curación y los PV temporales alcanzan también a criaturas aliadas.
- Las defensas distinguen ataques no mágicos y armas no plateadas, incluidos sus bypass al aplicar daño; las que no tienen icono mantienen el indicador y texto accesible.
- El conteo de criaturas ya en el mapa usa un índice por instancia y solo se recalcula si cambian fichas, instancias o escena.
- Añadir fichas al combate resuelve los nombres con un índice actor→nombre, sin buscar de nuevo entre todas las fichas por cada actor.
- El E2E comprueba el cajón del bestiario con 24 filas: límites, separación de la pestaña y scroll real en 1279×720, 480×720 y 360×640; también que el contador se actualiza al poner fichas.
- Verificación: TypeScript, build de producción, `npm test` (141 archivos, 1264 pruebas), `npm run probar:tablas` y Playwright (13 de 13 E2E, cinco archivos) pasan. Vite avisa de chunks >500 kB: `index` pesa 1,44 MB (632 kB gzip); `mesa`, 566 kB (147 kB gzip), contiene Three/Cannon para los dados y se importa aparte al abrir la bandeja o llegar la primera tirada. Clases y conjuros también se cargan bajo demanda. El editor se comprobó en 1600×1000 y 1280×720 (bordes, scroll y columnas); el cajón del bestiario, en 1279×720, 480×720 y 360×640; también movimiento, niebla, tablero, dos clientes, permisos, secretos, tiradas y creación/publicación de criaturas. El fallo local inicial de sesión era el mock de navegador sin `window.localStorage`; se corrigió y la integración ahora pasa.
- Pendiente conocido: `condicionUso` sigue siendo una indicación textual para el DM.
- Pendiente de rendimiento: reducir el entry común de 1,44 MB requiere revisar más imports de UI compartidos; las partes de Three/Cannon, clases y conjuros ya están diferidas.

- **2026-12-04 · Defensas con «frío»** (`mesa/defensas-frio`). `leerDefensas` (`domain/fichaCriatura.ts`) troceaba con `\b`,
  que no ve las vocales con tilde como letras: la «o» de «frío» contaba como la conjunción y el frío caía en «Otras». Ahora
  separa con límites `\p{L}` y quita el relleno de delante («inmune al frío y al fuego»). El combate no estaba afectado
  (`actor.ts` ya usaba `\p{L}`). Sin SQL.
- **2026-12-03 · Áreas que se quedan y salvaciones visuales** (`mesa/areas-persistentes`). Los conjuros de área con duración
  dejan su plantilla en el mapa dentro del efecto de quien los lanza (`mesa/AreaMesa.tsx`, `AreasFijas`): se arrastra por
  su asa, se vuelve a poner, se repite sobre quien está dentro (`repetirArea`) o se acaba. Guardianes espirituales va con
  su ficha. Tarjeta: filas de salvación (token, d20, CD, sello) y de daño (vida antes/después; la de criaturas, solo DM) en
  `ui/FilasTarjeta.tsx`; sin «Aplicar» cuando el daño ya llegó solo; recuadro del daño con el borde entero. Rasgos con
  salvación eligen criaturas en `UsarRasgo.tsx`. Tipo de criatura en `domain/tiposCriatura.ts`. Falta: avisar solo al
  empezar el turno dentro de un área (hoy es el botón «Tirar para los de dentro»).

**2026-12-02 · Plantillas de área y salvaciones automáticas** (rama `mesa/salvaciones-area`; sin SQL).
- **Plantillas** (`domain/areasMesa.ts` + `ui/mesa/AreaMesa.tsx`): cono, línea, cubo (personal pegado a quien lanza) y
  círculo, en casillas; quién queda dentro según `reglasMesa.plantillas` (centro, mitad, cualquiera). El diálogo de
  lanzar las pide solo al abrirse en el tablero; fichas dentro brillan y fuera se apagan; Esc o clic derecho cancelan.
- **Salvaciones** (`lanzamiento.ts`): cada criatura en `criaturas` tira la suya (`tirarSalvacion`, con su token) al
  lanzar; sale en la tarjeta; el daño de la tarjeta le llega según la salvación (`atrapados` admite criaturas;
  `aplicarDanoConjuro` usa `danarActor`); el efecto o la marca, solo a quien falla. Una zona («punto») admite criaturas.
- Insignias sobre tokens sin aro de color (`FilaInsignias sinTono`); en Grupo se queda.
- Falta: el tipo de criatura no se comprueba; los rasgos con salvación (recetas) aún no tiran solos la de la criatura.

**2026-12-02 · Efectos, objetivos, fichas informativas y acciones de más (HUD a lo BG3)** (rama `mesa/efectos-hud`; sin
SQL). Encargo de la dueña con tres referencias de BG3 (fichas de «Hamstring Shot» y «Guiding Bolt», casillas de acción).
- **Insignias** (`domain/insignias.ts` + `ui/mesa/Insignias.tsx`): una sola lista de lo que afecta a cada actor
  (concentración del lanzador, efectos con el icono de su conjuro, condiciones, agotamiento) para el token del mapa
  (`CapaFichas`, sustituye a `mf-conds` y al anillo `mf-conc`), Grupo, barra de mano e iniciativa. Nunca iniciales.
  Clic derecho: quitar el efecto o dejar la concentración.
- **Ficha informativa** (`ui/mesa/InfoHud.tsx`, `styles/hudInfo.css`): sustituye a los `title` del navegador en todo el
  tablero (lo que aún tenga `title` pasa solo a una ficha compacta). Conjuros, armas, rasgos, objetos, acciones comunes,
  recursos de acción y efectos: rango de daño (`rangoFormula`), dados y tipo, propiedades con icono, coste en el pie.
- **Catálogo de iconos propios** (`ui/glifos.tsx`): unos 80 glifos SVG con el estilo de los iconos de conjuro (acciones
  básicas, rasgos de clase y raza, categorías, tipos de daño, propiedades). `IconoRasgo` decide el icono de cualquier
  rasgo y se usa también en las fichas y el registro.
- **Objetivos** (`LanzarConjuro.tsx`, `UsarRasgo.tsx`): tokens reales con halo del bando, sin el borde blanco;
  `candidatosObjetivo` (`hudMesa.ts`) da la party y las criaturas del combate o de la escena de quien lanza.
- **Recursos de acción con cuenta** (`economia.ts`): `maximoRecurso` = 1 + modificadores `acciones`/`adicionales`/
  `reacciones` + lo concedido en el turno; `gastar` cuenta (una sigue siendo `true`). `EconomiaActor` las pinta como la
  referencia (1, 2, 3, 4 y cifra desde 5). Acelerar ya da la acción de verdad; receta de Oleada de acción.
- Tocado en archivos del Cofre (pequeño y compatible, ver «Pide al Cofre»): `lanzamiento.ts`, `economia.ts`,
  `reacciones.ts`, `rasgosAuto.ts`, `uso.ts`, `tipos.ts`, `catalogo.ts`, `describir.ts`, `hechizos.json` y `scripts/bg3`
  (Haste), y el icono de reserva de `RasgoPiezas`, `FichaRasgos`, `FichaConjuros`, `Chat` y `TirarArma`.
- Falta: el tipo de criatura (Hold Person solo a humanoides) no se comprueba; un conjuro contra enemigos pone su marca
  al lanzarlo y, si el objetivo se salva, se quita a mano.

**2026-12-02 · Rediseño del HUD del tablero** (rama `mesa/hud-tablero`; sin SQL). Encargo de la dueña con boceto y BG3
como referencia de calidad.
- **Iniciativa** (`CintaIniciativa` en `ui/mesa/CombateMesa.tsx`, `styles/hud.css`): flota sin caja; placa con la tirada y
  filo de afiliación (`domain/hudMesa.ts`, `afiliacionDe`: party azul, aliado verde = actitud «no agresiva», enemigo rojo
  = «agresiva», neutral amarillo = «desconocida» o sin plantilla). Quien actúa, más grande, con luz y marca. Al cambiar de
  turno se deslizan (FLIP con Web Animations, `useDeslizar`). Mandos del Máster: cambiar orden (arrastrar; guarda con
  `reordenarIniciativa` + `fijarIniciativa`, cada uno toma la tirada del hueco), volver, avanzar y terminar.
- **«Tu turno»** (`AvisoTuTurno`): letrero de 1,9 s solo para el jugador al que le toca.
- **Grupo** (`ui/mesa/PanelGrupo.tsx`): pestaña del borde izquierdo en espejo del Registro (cerrada de entrada,
  se recuerda en `cofre:mesa:grupo-abierto`); sustituye a la columna fija de tokens. Condiciones, agotamiento y efectos
  en cuadritos con tono (`tonoEfecto`) y su detalle al pulsarlos (reglas de la condición por edición).
- **Barra de mano**: cresta centrada sobre la rejilla; fondo y nombre de cada zona (`Zonas`), asa en los separadores.
  Fuera el botón del cofre de la derecha.
- **Botón de viaje** (`ui/BotonViaje.tsx`): abajo a la izquierda en las dos webs (cofre en la Mesa, moneda en el cofre).
- `Token`: `bando` acepta las cuatro afiliaciones (solo tiñe el aro del disco; la imagen no se toca).
- Falta / no probado: la tableta va bien salvo la cresta, que roza el texto del movimiento a 1180 px; la actitud del
  bestiario solo tiene tres valores, así que «aliado» y «neutral» salen de «no agresiva» y «desconocida».

**2026-12-02 · M-5 hecho: la niebla del Máster → MÍNIMO JUGABLE** (rama `mesa/b6-niebla`; sin SQL). Hoja
`diseno/Niebla.dc.html` aprobada; las escenas nuevas empiezan **despejadas** (la dueña).
- **Pintada en el lienzo** (`tablero/Lienzo.ts`, `ponerNiebla`): los trazos en orden en una textura a ¼ (los que destapan,
  con `erase`), estirada encima del mapa; al jugador, opaca y difuminada; al Máster, translúcida (0,55).
- **Fichas tapadas fuera para el jugador** (`fichasVista.ts`, con `asomaDeLaNiebla`): su propia ficha la ve siempre.
  «Ver como jugador» (ya existía) también tapa la niebla.
- **Paleta y dibujo** (`ui/mesa/NieblaMesa.tsx`): ojo en las herramientas del mapa o tecla N; tapar/destapar, rectángulo
  (Ctrl: a la cuadrícula), polígono (doble clic, Intro o la primera esquina; Retroceso, Esc), círculo, pincel ([ y ]);
  Mayús, lo contrario; tapar y destapar todo con confirmación. En tableta la paleta sube desde su botón.
- Pruebas: `niebla.test.ts`, `fichasVista.test.ts` y `e2e/mesa-niebla.e2e.ts` (Máster y jugadora). Probada también a
  1024×768 táctil. Novedad `2026-12-02-1300`. B1–B4 y B6.1 marcadas ✅ en `ANALISIS.md`.
- Falta (con la dueña): una partida de prueba con la campaña real cuando el PC 2 la haya pasado a tablas (C-1), y
  probarla en una tableta de verdad. Siguiente: M-6 (B5, objetivos y áreas).

**2026-12-02 · M-5 empezado: dominio de la niebla y su hoja** (rama `mesa/b6-niebla`, desde `main` con M-4 dentro;
**sin SQL**: la niebla va en la fila de la escena, que solo escribe el Máster).
- `domain/niebla.ts`: trazos (rectángulo, círculo, polígono, pincel) que tapan o, con `quita`, destapan, en casillas;
  el último que cubre un punto manda (`tapadoEn`); «Tapar todo» / «Destapar todo» (`nieblaEntera`); un trazo nuevo se
  come los que cubre del todo; límites (500 trazos, 12 000 números); `fichaALaVista` (se ve si asoma una casilla).
- Acciones `niebla-trazo` y `niebla-entera` en `accionesMesa.ts` (solo el Máster, se deshacen). Campo `Escena.niebla`.
- Hoja `diseno/Niebla.dc.html` **esperando el «sí» de la dueña** (y su respuesta: ¿escenas nuevas despejadas o
  tapadas?). Falta: pintarla en el lienzo (translúcida al Máster, opaca y suave al jugador), esconder las fichas
  tapadas al jugador, la paleta, «Ver como jugador», la novedad y la prueba con dos clientes.

**2026-12-02 · M-4 hecho: el combate en el tablero** (rama `mesa/b4-combate`, con `main` al día y M-3 ya dentro; PR abierto;
**sin SQL**: el encuentro es la fila `party/encuentro` de siempre y solo la escribe el Máster). Hoja
`diseno/CombateMesa.dc.html` aprobada por la dueña.
- **Empezar** (`ui/mesa/CapaFichas.tsx`): «Al combate» en la barrita y el menú de la selección, y la tecla C. Acción
  nueva `al-combate` (y `fuera-del-combate`, `reloj-turno`) en `accionesMesa.ts`: los actores quedan en
  `Encuentro.esperando` hasta que tienen iniciativa (`esperandoDe` en `combateMesa.ts` los quita en cuanto entran
  en el orden; no hace falta tocar el motor).
- **La cinta** (`ui/mesa/CombateMesa.tsx`, sale de `EsqueletoMesa.tsx`): los que esperan en gris con «?»; el
  Máster tiene «Tirar las criaturas» (agrupando iguales) y «Empezar», y con clic derecho en un retrato: tirar,
  tirar sorprendido, poner a mano o sacar del combate. La jugadora a la que le falta tiene su retrato brillando y el
  botón «Tirar iniciativa». Clic en un retrato centra su ficha (`centroDeActor`; si no la ve, un aviso). La guarida
  (solo el Máster) va en el 20 y avisa al cruzarla. El reloj, bajo el retrato activo. Menú de «Ronda»: seguir el
  turno (en este navegador), reloj (30 s a 5 min, en `Encuentro.reloj`) y terminar el combate.
- **Al cambiar de turno** (`useTurnoEnMesa`): la cámara va a la ficha nueva; Intro termina el turno o lo pasa (el
  Máster; Mayús + Intro, atrás) y F centra en quien actúa. **Espacio no**: ya mueve el mapa en el lienzo.
- **Encima de la barra** (`EncimaBarra`): las tarjetas de lo pendiente (`pendientesPara`) con su botón; en tableta,
  bajo la cinta (la barra compacta crece hacia arriba).
- **La barra de mano**: la economía con lo gastado apagado (`EconomiaActor`) y, en el turno de una criatura, su bloque
  (`BarraCriatura`: acciones con sus dados, legendarias, reacciones y «Anunciar conjuro»).
- **Toca archivos compartidos o del Cofre** (poco, avisar al PC 2): `Encuentro` en `tipos.ts` (`esperando` y `reloj`,
  al final), `resolverPendiente` en `store/areas/combate.ts` (tira y resuelve el daño continuo, la regeneración y las
  recargas: la acción `resolver-turno` existía, pero nadie la llamaba) y el grupo «En la Mesa: combate» de
  `ui/Atajos.tsx`.
- Pruebas: 1137 (8 en `combateMesa.test.ts`) y build. Probado a mano sin nube (campaña local en el navegador) como
  Máster y como jugadora: al combate con C y con el menú, tirar criaturas agrupadas, tirar y poner a mano, guarida
  en su sitio y su aviso, empezar, cámara centrada (comprobado con las medidas), Intro, reloj, recarga desde la
  tarjeta, bloque del dragón en la barra; la jugadora sin guarida y con su «Tirar iniciativa».
- **No probado / falta**: e2e con dos navegadores; tableta de verdad; que la cámara no siga si acabas de moverla tú
  (de la hoja; ahora sigue siempre que «Seguir el turno» esté puesto). **Fallo de antes, de M-3**: en tableta, en el
  turno de una criatura, la fila de movimiento y acciones comunes se sale por encima de la barra (siete botones en
  dos columnas); queda para M-9.
- **Pregunta abierta**: el reloj, ¿regla de la mesa o, como ahora, en el menú de la ronda?

**2026-12-02 · M-4 empezado: dominio del combate en el tablero y su hoja** (rama `mesa/b4-combate`, desde
`mesa/b3-movimiento`, que espera su PR; sin subir; **sin SQL**).
- `domain/combateMesa.ts` (puro, 6 pruebas en `combateMesa.test.ts`): `actoresParaCombate` (de las fichas elegidas a
  actores, sin repetir, separando los que ya están en el orden), `centroDeActor` (adónde va la cámara; nada si quien
  mira no ve la ficha), `pendientesPara` (lo pendiente del turno que resuelve cada uno: el Máster todo, el jugador lo
  suyo), la **guarida** (`criaturasConGuarida` por el nombre de sus habilidades, `huecoGuarida` en el 20 perdiendo
  empates, `cruzaGuarida` para el aviso al pasar turno, con vuelta de ronda) y `tiempoRestante` del reloj del turno.
- **Hoja `diseno/CombateMesa.dc.html`, esperando el visto bueno de la dueña**: «Al combate» en el menú de la
  selección (C), la cinta con los que faltan por tirar, «Tirar las criaturas» y «Empezar»; «Tirar iniciativa» del
  jugador en su barra; clic en un retrato centra su ficha; aro dorado en la ficha activa y la cámara la sigue
  («Seguir el turno»); marca y aviso de la guarida solo para el Máster; reloj opcional que no pasa el turno; lo
  pendiente del turno como tarjetas encima de la barra de mano; economía con `IconoAccion`; la barra de mano de una
  criatura con su bloque clicable, legendarias, reacciones y «Anunciar conjuro»; atajos (C, Espacio, F).
- **Pregunta abierta**: el reloj, ¿regla de la mesa o solo en el menú de la ronda?
- Falta toda la pantalla (tras el visto bueno).

**2026-12-02 · M-3 y el Atlas en `main`; SQL 18 y 19 aplicados.** Fusiones locales (`7cb2b8a`, `d077a11`) con el sí de la dueña, tras 1143 pruebas y el build sobre el resultado. Servidor: ver `ESTADO-COFRE.md` (Servidor). Este PC ya tiene `gh` instalado, pero falta que la dueña termine `gh auth login`.

**2026-12-02 · M-3 hecho: mover y medir** (rama `mesa/b3-movimiento`, sin subir; **sin SQL**). Hoja
`diseno/Movimiento.dc.html` aprobada por la dueña.
- **Arrastrar una ficha** (`ui/mesa/CapaFichas.tsx`, dibujos en `ui/mesa/Trazos.tsx`): la ruta paso a paso con su coste
  y, en combate, «25 de 30 pies» y en rojo lo que se pasa. Clic derecho o P dejan un punto intermedio, Retroceso lo
  quita y Esc cancela. Aviso de ataque de oportunidad (alcance en rojo latiendo, ✕ y su etiqueta). Al soltar, en
  combate, gasta los pies (`moverse` de siempre) y apunta en el registro quién puede hacer el ataque de oportunidad (el
  de un escondido, solo para el Máster). Contra el borde del lienzo no se cuenta la ruta.
- **Para los demás**, por el canal efímero (`presencia.ts`: `arrastre`, `regla`, `fin-trazo`; se repite cada segundo y
  se borra a los 3 s sin noticias): el fantasma y la ruta con su color, y la regla con su nombre.
- **Regla** (M, o «Medir» en las herramientas del mapa) y **pincel de terreno difícil** del Máster (Mayús borra), con
  una capa que recoge el ratón (`.mt-captura`). El terreno se guarda en `Escena.dificil` con `editar-escena`
  (`motivoDificil`, como mucho 2000 trozos) y todos lo ven rayado.
- **Barra de mano** (`ui/mesa/MovimientoBarra.tsx`): en combate, lo que queda con su tira, con qué velocidad se mueve
  (la ruta cuenta con esa) y las siete acciones comunes. Acción nueva `accion-comun` (`domain/accionesComunes.ts`, en
  `accionesMesa.ts`): gasta la acción (clic derecho: la adicional, en las que un rasgo lo permite), apunta `carreras`,
  `retirado` o `esquivando` y lo deja en el registro. Esconderse, Empujar y Agarrar tiran su prueba. Nada de esto toca
  el servidor: el jugador ya escribe su personaje y crea filas del registro.
- **Toca archivos compartidos o del Cofre** (poco): `Economia` en `tipos.ts` (tres campos opcionales que se borran
  al empezar el turno, como lo demás) y el grupo «En la Mesa: mover y medir» en `ui/Atajos.tsx`. Avisar al PC 2.
- Pruebas: 1129, build, `e2e/mesa-movimiento.e2e.ts` nueva (fantasma, punto intermedio y regla entre dos navegadores) y
  `mesa-fichas` y `mesa-tablero`. Lo de combate se probó a mano sin nube (jugadora y Máster): una copia no trae el
  combate y aún no hay botón para empezarlo (M-4), así que no entra en la e2e.
- **No probado**: en una tableta de verdad (el punto intermedio con un segundo dedo de la hoja no está hecho: en
  táctil, por ahora, no hay forma de dejarlo).
- **Fusionada en `main`** (`7cb2b8a`, 2026-12-02) con el sí de la dueña, junto con el Atlas; sin PR (este PC aún no tiene sesión en `gh`).

**2026-12-01 · M-3 empezado: el dominio del movimiento y su hoja de diseño** (rama `mesa/b3-movimiento`, desde
`main`, sin subir; sin SQL: el terreno difícil va dentro de la escena, que el servidor no mira).
- `domain/movimiento.ts` (puro, `movimiento.test.ts` con 13 pruebas): `rutaPor`/`rutaDeFicha` (paso a paso por la
  cuadrícula, puntos intermedios, diagonales con la regla de la mesa y su cuenta entre tramos, medias casillas para
  las diminutas, terreno difícil al doble según lo que pisa la huella), `restanteDe` (velocidad × carreras menos
  `economia.pies`), `velocidadesDe`, `ultimoPasoAlcanzable` y el **aviso de ataque de oportunidad**
  (`avisosOportunidad`: enemigos en pie con la reacción libre de cuyo alcance sale; `alcanceCuerpo` de las armas de
  la hoja o del texto del bloque, «reach 10 ft.» o «alcance 10 pies»; Retirarse los quita; los escondidos, solo al
  Máster). Sin bandos en la campaña: personajes contra criaturas (`hostiles`).
- `Escena.dificil` (rectángulos en casillas) en `escenas.ts`.
- **Hoja `diseno/Movimiento.dc.html`, esperando el visto bueno de la dueña**: ruta con coste y lo que queda, rojo al
  pasarse, puntos intermedios (clic derecho o P), aviso de AO, pincel de terreno difícil, movimiento y acciones
  comunes en la barra de mano, regla (M) para todos y el fantasma en directo para los demás.
- 1127 pruebas en verde. Falta toda la pantalla (tras el visto bueno).

**2026-12-02 · Alinear con bloques de 3 × 3** (rama `mesa/arreglos-fichas`; sin SQL). A petición de la dueña: cada
referencia es un bloque fijo de 3 × 3 casillas (`CASILLAS_REFERENCIA` en `alineacion.ts`; el cálculo con varias
referencias no cambia), el recuadro sale cuadrado al arrastrar y con Alt + flechas, y fuera los campos de casillas.
Clic derecho (`contextmenu` del lienzo, `cancelarReferencia`) borra la que se está marcando, también a medio arrastrar.
Con la clase `alineando` en `.mesa-tv-mapa`, el lienzo lleva la flecha del ratón y la capa de fichas no recibe clics.
Pasos del panel reescritos.

**2026-12-01 · Asas de Roll20 y publicación** (rama `mesa/arreglos-fichas`). Fusionada en `main` (`0eb9ed1`) con el sí
de la dueña, tras juntar los PR 19 y 22 del PC 2 (traen `18-tiradas-criatura.sql`, **sin aplicar**: pide su sí). Después,
a petición suya («deja de añadir ventanas innecesarias»): fuera el cuadro «Tamaño»; al elegir una sola ficha, el Máster
ve un marco con ocho asas para estirarla (medias casillas; la esquina contraria fija; la medida en pies encima) y un
asa de giro arriba a la derecha (Mayús: 45°; doble clic: derecha). `Ficha.giro` (0 a 359, `giroNormal`) y
`editar-fichas` con `x`/`y` (solo con una ficha) para estirar desde la izquierda o arriba en una sola acción. `Token`
gira solo `.token-cuerpo`; la cifra sale de él y no gira. La barrita baja 26 px de pantalla para no tapar la placa.

**2026-12-01 · Segunda tanda de M-2: tamaño de fichas, pociones a caídos y HUD** (rama `mesa/arreglos-fichas`, al día
con `main` tras el PR 21 del PC 2; sin SQL). Detalle en `INCIDENCIAS.md` (INC-7, puntos 11 a 18).
- **Tamaño de ficha (Máster):** `Ficha.tam` en casillas (de 0,5 a `TAM_MAX` = 20, en medias casillas; `motivoTam`),
  editable con `editar-fichas` (`cambios.tam`, null lo quita) y usado por `casillasDe`, así que mover, la caja,
  colocar y el lienzo ya lo respetan. El servidor no cambia: el DM escribe cualquier campo y el jugador solo x, y y
  altura. Cuadro «Tamaño» (`ElegirTamano` en `CapaFichas.tsx`) en la barrita y el clic derecho.
- **Escalado sin repetir los fallos:** el token se pinta a `LADO_TOKEN` en el lado corto y con `ancho`/`alto`
  propios (`Token`: `--tw`/`--th`, clase `llena` con `object-fit: fill`), y se escala entero. La CA y la cifra se
  miden siempre con el lado corto: no se deforman. Con imagen llena el hueco (antes al 92 % y encajada).
- **Condiciones de las fichas:** fuera del escalado, a `min(24px · 1/zoom, lado/3)`: lo mismo en pantalla a
  cualquier zoom, sin comerse el token.
- **Curar a 0 PV:** el dominio cura bien a 0 PV. Lo que fallaba: una poción solo curaba a quien la llevaba (no se
  podía dar a un caído), y curar a un muerto (3 fallos o daño masivo) no hacía nada sin avisar. `PlanUso.objetivoId`
  y `prepararUso(…, objetivoId)` en `uso.ts`; en la barra, menú «Bebértela tú / Dársela a…». Con un muerto avisa y no
  gasta la poción; la ficha (`Individual.tsx`) avisa también. **Toca código del Cofre:** `uso.ts`,
  `store/areas/inventario.ts`, `Individual.tsx`, `Menu.tsx`.
- **HUD:** columna del grupo más grande (74 px), con relleno para el escudo, el aro y el brillo, y libre de la tira
  de efectos de la barra; salvaciones de muerte junto al retrato de un caído (`MuerteEnColumna`); los cuadros junto a
  las fichas (`useDentroDelMapa`) y los menús flotantes (`ListaMenu`) se corren para no salirse de la pantalla.

**2026-12-01 · Arreglos de M-2: fichas, Shift+Z, pantallazos y fuera los punteros** (rama `mesa/arreglos-fichas`,
desde `main` con este diario; sin SQL). Detalle de cada fallo en `INCIDENCIAS.md` (INC-7, rama `cofre/incidencias`).
- **Fichas del mapa:** el token se pinta siempre a 120 px (`LADO_TOKEN` en `CapaFichas.tsx`) y se escala entero a su
  casilla. Antes `Token` llevaba mínimos en px (`.token-ca` 18×21, cifra 11 px) que, con casillas pequeñas y zoom,
  hacían el escudo casi tan grande como el token. Las condiciones van dentro del token escalado (40 px de 120, tres
  como mucho y un «+N»); antes iban con `1 / zoom` y se quedaban en 18 px de pantalla.
- **Mayús + Z:** `tokenApuntado` (`TokenAmpliado.tsx`) solo buscaba `.token[data-actor]` y el token del mapa no lo
  llevaba. Ahora mira también `.mf[data-actor]` y la única ficha elegida; una escondida no se enseña.
- **Pantallazos:** no había ninguna barrera de errores, así que cualquier fallo al pintar dejaba la página en blanco.
  Causa más probable: ~20 `lazy()` sin `catch` (lanzar conjuro, usar rasgo, detalle, descanso, chat…) que fallan si
  se publica con la página abierta (los trozos cambian de nombre). Ahora `ui/versionNueva.ts` recarga sola la página
  con `vite:preloadError` (una vez por minuto como mucho) y `ui/BarreraErrores.tsx` envuelve la app, la Mesa, cada
  cajón, la barra de mano y la capa de fichas. En local no se reprodujo ningún otro fallo (recorridos todos los
  botones de cajones, fichas, menú, barrita, bloque y barra de mano, como Máster y como jugadora).
- **Punteros de los demás, quitados** (la dueña: la web iba peor). Fuera el aviso `puntero` del canal efímero, su
  dibujo en `Lienzo.ts`, `anotarPuntero` y sus pruebas. Los pings y «Seguid mi cámara» siguen.

**2026-12-01 · Arreglos en `main` y SQL 17 aplicado.**
- `mesa/arreglos-mapa` fusionada en `main` (`c6c3e3e`) con el sí de la dueña.
- **Servidor:** `17-fichas.sql` aplicado (migración `17-fichas`), también con su sí.
- Nota del archivo: lleva `nivel_fila` dos veces, por un fallo del script que lo generó. La segunda versión (con
  `fichas`) es la que vale y la única que se aplicó. Quitar la primera en el próximo SQL que la redefina.

**2026-12-01 · M-2 fusionado; mapas, espectador y rasgos desde la barra** (rama `mesa/arreglos-mapa`).
- `mesa/b2-fichas` fusionada en `main` (`32b5254`) con el sí de la dueña. **El `17-fichas.sql` sigue sin aplicar**:
  hasta entonces el servidor rechaza poner fichas en las campañas en tablas.
- **Mapas vacíos para los jugadores:** 22 de 23 mapas de la campaña real estaban como «Nadie» en Recursos, así que
  su fila no llegaba a los jugadores. La dueña pidió quitar la opción entera:
  - un recurso de tipo «mapa» lo ve siempre toda la party (`esMapa` en `diario.ts`, al guardar, al importar y en
    las columnas de la tabla);
  - el editor de Recursos ya no ofrece esconderlo;
  - el Máster enseña los de antes al abrir la Mesa (acción `ensenar-mapas`, una vez por sesión).

  **Toca archivos del Cofre** (`diario.ts`, `recursos.ts`, `Recursos.tsx`): avisar al PC 2.
- **Espectador:** ve siempre la escena con más personajes (`escenaDelEspectador` en `escenas.ts`; con empate, la del
  grupo).
- **Rasgos desde la barra de mano:**
  - los que tienen receta (`recetaDe`) abren su diálogo, como en el cofre, y gastan el uso y ponen su efecto;
  - «Gastar un uso» sumaba en vez de restar (pasaba `+1`);
  - las armas de los rasgos (`hoja.naturales`: Bestia, Cuchilla psíquica…) salen junto a las armas.

  Probado en el navegador sin nube con un bárbaro de la Bestia: Furia de 3 a 2 usos, efecto puesto, +2 al daño y
  mordisco, garras y cola en la barra.
- Pruebas: 1106, build y e2e `mesa-fichas` y `mesa-tablero`.

**2026-12-01 · INC-6 respondida: `cofre/mapas-escenas` del PC 2 frente a M-2** (respuesta en `cofre/incidencias`).
- **Servidor:** el `16-escenas.sql` ya estaba aplicado (hoy, migración `16-escenas`, con el sí de la dueña). Se ha
  vuelto a comprobar: `e_escenas` existe, `tablas_nombres` lleva `escenas` (y aún no `fichas`) y ninguna campaña tiene
  una escena con id `principal`. El servidor no mira dentro de `datos` y al DM le deja escribir cualquier fila de una
  tabla conocida, así que acepta la escena principal y los campos nuevos de la cuadrícula tal cual. El `17-fichas.sql`
  no cambia nada de eso.
- **Choques:** `mesa/b2-fichas` y `cofre/mapas-escenas` tocan 7 archivos a la vez. Git junta solo `escenas.ts`,
  `accionesMesa.ts` y `mesa.css`, y choca en `tiposMesa.ts`, `Lienzo.ts`, `TableroLienzo.tsx` y `EsqueletoMesa.tsx`.
  Son choques de «los dos añaden», sin nada contrario. Las fichas van en casillas desde el origen de la cuadrícula
  (`pxCasilla` y `rejilla.dx/dy`), así que el mapa sin estirar no las mueve.
- **Hecho, con el sí de la dueña:**
  - `cofre/mapas-escenas` fusionada en `main` (`de60e37`). Antes pasaron 1080 pruebas y el build.
  - `mesa/b2-fichas` puesta al día. Los 4 choques se resolvieron juntando los dos lados.
  - Las fichas caen siempre dentro del lienzo de la escena (`limitesLienzo` y `dentroDelLienzo` en `fichas.ts`).
  - El tope de seguridad de `fichas.ts` ahora se llama `POSICION_MAX`.
  - Resultado: 1099 pruebas, build, `mesa-fichas` y `mesa-tablero` (e2e) y `probar-tablas --local`, todo en verde.
- Falta: subir `mesa/b2-fichas`, el PR de M-2 y, tras fusionarlo, el `17-fichas.sql` (con permiso).

**2026-12-01 · M-2 hecho: fichas en el mapa, y la selección de M-1d** (rama `mesa/b2-fichas`, sin subir). **SQL
`17-fichas.sql` escrito, sin aplicar** (va con el PR, con permiso).
- **Fichas** (`domain/fichas.ts`): un personaje o una instancia puesto en una escena, en casillas (media casilla para
  las diminutas), con altura, escondida (capa del Máster) y bloqueada; un actor, una vez por escena. Lo demás sale del
  actor (`actor.ts`), así que la vida, las condiciones y el tamaño van solos.
- **Acciones** en `accionesMesa.ts`: `poner-fichas` (las criaturas del bestiario entran numeradas y con sus PV en la
  misma acción), `mover-fichas`, `editar-fichas`, `quitar-fichas`, `duplicar-fichas` (Alt + arrastrar: otra instancia,
  «Lobo 3») y `pausar-mesa` (`pausa` en la fila `mesa`). Todo del Máster menos mover: un jugador solo la de su
  personaje, sin bloqueo ni pausa; también deshace lo que movió. Borrar una escena se lleva sus fichas; duplicar una
  escena todavía no copia sus fichas.
- **Tablas**: `e_fichas` en `tablas.ts`, `acceso.ts` y `deshacer.ts`; la escondida, la de una escena preparada o la
  de una criatura oculta no se manda a los jugadores. De una criatura «solo de vista» los jugadores reciben ahora
  `tokenUrl` y `espacio` (lo pedía la hoja de ruta). Probado con `fichas.test.ts` (13) y
  `scripts/probar-tablas.ts --local` (8 comprobaciones nuevas, todo bien).
- **Hoja de diseño** `diseno/Fichas.dc.html`, aprobada por la dueña el mismo día.
- **Pantalla** (M-2 y la selección de M-1d), según la hoja:
  - `ui/mesa/CapaFichas.tsx`: las fichas van en HTML encima del lienzo, en una capa que sigue la cámara
    (`TableroLienzo`, prop `capa`; `Lienzo.observarCamara`), con el mismo `Token.tsx`, del tamaño de lo que ocupan, con
    placa, condiciones (sus iconos), anillo de concentración, altura con sombra, candado (solo el Máster) y escondidas a
    media opacidad y rayadas. Arrastrar cae en la casilla (media para las diminutas); Alt + arrastrar duplica
    criaturas. Elegir: clic, Mayús + clic y la caja, que dibuja el lienzo (`OyentesLienzo.caja`: con el ratón, el botón
    izquierdo hace caja y el mapa se mueve con el de en medio, la barra espaciadora o el dedo). Barrita bajo lo elegido
    (esconder, bloquear, altura, duplicar, quitar), menú del clic derecho, cuadrito de altura y atajos (flechas, Supr,
    H, Esc, Ctrl + A). Doble clic: la hoja del personaje (`onVerFicha`) o el bloque de la criatura.
  - `ui/mesa/CajonCriaturas.tsx`: cuarta pestaña del borde, «Criaturas» (solo el Máster), con buscador; se arrastran
    al mapa o «Al mapa» las pone en el centro de la vista; al soltar, cuántas y si entran escondidas (la instancia
    oculta). Y `PanelCriatura`, el bloque del doble clic. Los personajes se arrastran desde la columna del grupo.
  - «Parar el movimiento» en el engranaje del Máster y una cinta para todos.
  - Lo que se pinta de cada ficha, puro y probado: `domain/fichasVista.ts` (`fichasVista.test.ts`).
- **Regla de mesa nueva** `vidaMonstruos` (barra por defecto, cifras o nada) en `reglasMesa.ts`, con su ejemplo
  animado; `modoVida` (`vidaToken.ts`) la aplica en las fichas, la iniciativa, la barra de mano y el token ampliado.
- Probado sin nube (`dev-sin-nube`): poner lobos y personajes, mover, caja, barrita, menú, bloque, altura, duplicar,
  esconder y la pausa; como jugador, sin lo escondido, la vida a cuartos, mueve la suya y no la de otra ni parado.
  `e2e/mesa-fichas.e2e.ts` (Máster y jugadora contra el Supabase local) y las otras cuatro pasan. 1040 pruebas y build
  en verde; paquete principal 731 kB.
- **No probado**: Alt + arrastrar con el ratón de verdad (la herramienta del navegador no manda Alt al arrastrar; el
  botón «Duplicar» sí) y en una tableta de verdad (M-1g sigue pendiente).
- Falta: el PR (con el permiso de la dueña para subir) y, tras fusionarlo, aplicar `17-fichas.sql` (con permiso).

**2026-12-01 · B1 fusionado y SQL 16 aplicado.** PR #17 (`mesa/b1-escenas`) fusionado en `main` con el «sí» de la dueña
(commit `9c7b550`). `16-escenas.sql` aplicado en el servidor con permiso (migración `16-escenas`); comprobado: tabla
`e_escenas` con RLS, las cinco funciones nuevas, una escena preparada no le llega a un jugador y
`estado_de_tablas('<campaña-principal>')` sigue dando sus 5 personajes. Ya se pueden crear escenas en las campañas en tablas.
- Falta de B1: M-1d (con M-2) y M-1g (tableta de verdad, la dueña). Siguiente: M-2 en `mesa/b2-fichas`.

**2026-11-30 · B1 subido para su PR, y el servidor de C-1 hecho por el PC 1** (INC-4 en `cofre/incidencias`).
- `mesa/b1-escenas` (con `mesa/b1-lienzo` dentro) al día con `main`: 1024 pruebas y build en verde. Subida a GitHub
  con permiso de la dueña para abrir el PR; **sin fusionar**.
- **Servidor:** aplicados `02`, `10`, `11` y `15` y pasadas a tablas `<campaña-principal>` y `<campaña-B>` (detalle en INC-4). El
  tablero ya se puede probar con la campaña real en tablas, **pero solo cuando esté el `16-escenas.sql`**. Va después
  de fusionar el PR, con permiso. Hasta entonces, crear escenas en una campaña en tablas falla en el servidor
  («fila no válida»).
- Sigue faltando de B1: M-1d (con las fichas, M-2) y M-1g (medir en una tableta de verdad).

**2026-11-30 · M-1b, M-1c y M-1f con pantalla** (misma rama `mesa/b1-escenas`; la dueña aprobó la hoja
`diseno/Tablero.dc.html` y eligió las reglas candidatas: entran **crítico y descansos**; flanqueo, PV de monstruos,
iniciativa por grupos y carga variante, no).
- **Cajón de escenas** (`ui/mesa/CajonEscenas.tsx`): tercera pestaña del borde, solo para el Máster. Carpetas, orden
  arrastrando por el asa, la del grupo en latón, las preparadas en cursiva, caras de quién está en cada una; menú
  (llevar al grupo, llevar a algunos, cambiar, duplicar, esconder o poner a la vista, borrar con confirmación) y
  diálogo de escena nueva con el mapa de Recursos. El Máster abre una escena solo para él (cinta «Estás viendo…»);
  el jugador llevado a otra ve un letrero; en la columna del grupo, sello con la escena de quien no está con el grupo.
  Las caras salen de `estado.mesa` (no de la presencia: no ha hecho falta tocar `store/sesion.ts` para eso).
- **Cuadrícula en el engranaje** (`ui/mesa/AjustesCuadricula.tsx`): casilla, desplazamiento, grosor, opacidad y color
  con vista previa al momento y guardado medio segundo después; «Alinear con el mapa» (rectángulo en el lienzo,
  flechas, Intro); soltar una imagen sobre el tablero la guarda en Recursos y abre «Escena nueva». Soltar no se ha
  podido probar a mano (el navegador de pruebas no arrastra archivos del disco).
- **Reglas de la mesa** (`ui/ReglasMesa.tsx`): tercer paso del asistente de campaña y sección en Ajustes › Reglas de la
  partida, con ejemplos animados. Crítico y descansos: ver «Pide al Cofre».
- Fuera de la Mesa, lo justo: `hacerMesa` en `store/cofre.tsx`, un parámetro opcional `reglasMesa` en `crearCampana`
  (`store/sesion.ts`), el paso nuevo en `ui/Inicio.tsx` y la sección en `ui/Configuracion.tsx`.
- **Pruebas de dos navegadores**: Playwright descargado (con permiso); arreglado que en Windows no lanzaban `npx`.
  Pasan las 4 (`dos-clientes` y `mesa-tablero`). 1024 pruebas y build en verde; paquete principal 723 kB.
- **Falta de B1**: M-1d (selección; con las fichas, M-2) y M-1g (medir en tableta de verdad). Y el PR: este ordenador
  no tiene `gh`; las ramas `mesa/b1-lienzo` y `mesa/b1-escenas` están solo aquí. **SQL 16 sin aplicar** (va con el PR).

**2026-11-30 · M-1b, M-1c, M-1e y M-1f: todo lo que no espera a la hoja de diseño** (rama `mesa/b1-escenas`, que
sale de `mesa/b1-lienzo`; sin PR: falta `gh`). **SQL `16-escenas.sql` escrito, sin aplicar** (pide permiso).
- **Escenas (M-1b)**: `domain/escenas.ts` (carpetas, orden, preparadas o a la vista, escena del grupo y jugadores
  llevados a otra) y sus acciones en `accionesMesa.ts`: crear, editar, duplicar, borrar, ordenar y activar; todas del
  Máster y deshacibles. Tabla `escenas` y fila `party/mesa` en `tablas.ts`, `acceso.ts` y `deshacer.ts`. Los nombres de
  las acciones del tablero pasan a `tiposMesa.ts` (rompía un ciclo de imports con `deshacer.ts`).
  `supabase/16-escenas.sql`: `e_escenas` y `tablas_nombres`, `nivel_fila`, `estado_de_tablas`, `aplicar_accion` y
  `pasar_a_tablas` rehechas desde su última versión (las preparadas no salen del servidor; solo el DM toca escenas y
  la fila `mesa`). Probado con `scripts/probar-tablas.ts --local` (5 comprobaciones nuevas) y `escenas.test.ts`.
  En la Mesa, cada uno ya ve su escena (`ui/mesa/usoTablero.ts`); **falta la pantalla**: el cajón de escenas y el
  diálogo, a la espera del visto bueno de `diseno/Tablero.dc.html` §1. Tampoco va aún la escena de cada uno en la
  presencia (`store/sesion.ts` la manda a null): llega con el cajón, que la necesita para las caras.
- **Cuadrícula (M-1c)**: cada escena guarda casilla, desplazamiento, grosor, opacidad y color (`cuadriculaDe`), y
  `alinearCon` saca la casilla de un rectángulo marcado; el lienzo la dibuja. **Falta la pantalla** (§2) e importar
  arrastrando (§2c).
- **Puntero y ping (M-1e)**: avisos `puntero`, `ping` y `camara` en el canal efímero (`domain/presencia.ts`); el lienzo
  dibuja los punteros ajenos y anima los pings (Alt + clic o dedo quieto; Mayús + Alt + clic del Máster centra a
  todos). En el engranaje del Máster: «Seguid mi cámara» y «Ver como jugador». Arreglado de paso que un aviso del
  tablero borraba el «está escribiendo…» del chat.
- **Reglas de mesa (M-1f)**: `domain/reglasMesa.ts` (diagonales 5 o 5-10-5; plantillas centro, mitad o cualquiera),
  coste de diagonales y casillas de un círculo según la regla, acción `reglas-mesa` en `party.reglas.mesa`. **Falta la
  pantalla** (§3) y que la dueña diga qué candidatas entran.
- **Selección (M-1d)**: sin hacer; no hay nada que seleccionar hasta las fichas (M-2). Se hará con ellas.
- `e2e/mesa-tablero.e2e.ts`: Máster y jugadora (escena del grupo, la preparada no llega, puntero, ping y cámara).
  **No se ha podido ejecutar**: falta descargar el navegador de Playwright (`npx playwright install chromium`, pide
  permiso). De paso, arreglado `scripts/supabase-local/servidor.ts`, que en Windows no arrancaba desde la línea de
  órdenes (la ruta con `\`).
- 1023 pruebas y build en verde; paquete principal 717 kB, lienzo aparte 303 kB.

**2026-11-30 · M-1a hecho: el lienzo** (rama `mesa/b1-lienzo`, sin PR todavía: falta `gh` en este ordenador). Sin SQL.
- **PixiJS 8.23** en `package.json`. Se carga aparte (`import()` diferido desde `ui/mesa/TableroLienzo.tsx`): trozo
  `Lienzo-*.js` de 255 kB; el paquete principal sigue en 710 kB. La prueba de `prueba/pixi-lienzo` no se ha traído:
  se ha rehecho limpia.
- **`src/tablero/`**: `camara.ts` (zoom en el cursor, arrastre, centrar, encuadrar; pura), `mosaicos.ts` (trozos de
  2048 px), `capas.ts` (capas fijas: mapa, cuadrícula, dibujo, fichas, notas, niebla, Máster al 50 % solo para él,
  puntero), `vista.ts` (lo que el lienzo necesita de una escena; `vistaDeMapa` para un mapa de Recursos) y `Lienzo.ts`
  (la clase PixiJS: mapa en mosaicos, cuadrícula de un píxel a cualquier zoom, rueda, arrastre, un dedo y pinza).
  Pruebas en `tablero.test.ts`.
- **En la Mesa**: el lienzo llena el hueco de `EsqueletoMesa.tsx`; la cuadrícula del menú de ajustes la pinta él (se
  quitó la de CSS) y hay «Ver el mapa entero». Sin WebGL sale un aviso. La resolución es `escala × devicePixelRatio`
  porque el lienzo de la app está escalado con CSS.
- Probado sin nube (`dev-sin-nube`): tablero vacío, mapa de 5000 × 3000 en 6 mosaicos, zoom, arrastre, cuadrícula,
  capa del Máster oculta al jugador, en 1024 × 768 (compacto) y 1600 × 900. En desarrollo, `window.__tablero` es el
  lienzo (para probar un mapa con `__tablero.ponerEscena(...)`).
- Falta de B1: escenas (M-1b, con SQL), cuadrícula configurable e importar mapa (M-1c), selección (M-1d), puntero y
  ping (M-1e), reglas de mesa (M-1f), medir en tableta de verdad (M-1g). «Centrar en mi ficha» espera a las fichas (M-2).

**2026-11-30 · M-0 hecho** (rama `preparacion/dos-ordenadores`, fusionada en `main`). Preparado el repositorio para
trabajar desde dos ordenadores a la vez:
- **Novedades**: cada entrada nueva en su propio archivo de `src/ui/novedades/` (`AAAA-MM-DD-HHMM.ts`, ver `LEEME.md`);
  las de antes, congeladas en `src/ui/novedades.ts`. `novedades.test.ts` comprueba nombres, orden y que no se repiten.
- **Estado por bloque**: este archivo y `ESTADO-COFRE.md`. El párrafo Estado de `docs/vtt/ANALISIS.md` §3 queda
  congelado a esta fecha.
- **SQL**: `src/domain/sqlCadena.test.ts`. Desde el `16`, números sin repetir y, quien redefine una función entera,
  lo dice (`-- redefine <función> desde <archivo>.sql`) y parte de la última versión.
- **Acciones del tablero**: `src/domain/accionesMesa.ts` (vacío, ya enchufado en `acciones.ts` y `deshacer.ts`), para
  que la Mesa no toque `acciones.ts`.
- Borrados los prompts viejos de `docs/vtt/` (PROMPT-A2, PROMPT-CUENTA-1, PROMPT-CUENTA-2, PROMPT-LISTADO-A): ya
  estaban cumplidos.

Siguiente: M-1 (B1, escenas y lienzo).
