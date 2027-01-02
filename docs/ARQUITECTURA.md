# Arquitectura

Cómo está hecho el proyecto y cómo se añade cada cosa. Las reglas están en [`AGENTS.md`](../AGENTS.md); aquí no se repiten.
Comprobado contra el código el 2026-12-22. Si algo no cuadra, manda el código: corrige este documento.

## 1. De un clic a los demás jugadores

```
pantalla (src/ui) → useCofre() → área del store (src/store/areas) → b.hacer(cuerpo)
  → accion(): le pone id, fecha y quién            (domain/acciones.ts)
  → motivoAccion(): ¿puede?                        el mismo permiso en pantalla y reductor
  → aplicarAccion(): estado nuevo, puro            falla con ErrorAccion si ya no vale
  → cambiosDeAccion(): qué filas y campos cambian  (domain/tablas.ts)
  → aplicar_accion en Supabase: permiso y versión  (supabase/, la última que la define)
  → tiempo real → los demás leen sus filas, filtradas por fila_para
```

- El estado se ve al momento en quien lo hace; si el servidor lo rechaza, se vuelve atrás y se avisa.
- **Tres canales:** el persistente (tablas), la presencia (quién está, con qué personaje y en qué escena) y lo efímero
  (arrastres, señales). Los dos últimos van por `store/mesa.ts` y `domain/presencia.ts`, y no se guardan.
- Sin Supabase, las campañas viven en `localStorage` (`cofre:local:<id>`).
- **Una pantalla que se baja al abrirla** va con `pantallaDiferida`, y una ventana con `ventanaDiferida` (`ui/pantallaDiferida.tsx`), no con `lazy` a secas: sin conexión avisa y se abre al volver.
- **La hora** es la del servidor: `store/horaServidor.ts` corrige `Date.now()` si el reloj del ordenador se aparta más de 2 s. Compara fechas
  entre navegadores con `Date.now()`, nunca con `new Date()`.
- **Dos ventanas del mismo navegador** (jugar en dos pantallas: `ui/DosPantallas.tsx`) se hablan por `store/ventanas.ts`, sin servidor.
  Lo que la app hace sola, y lo que suena, va solo en la principal (`useVentanaPrincipal`); lo que se guarda en un módulo y la persona
  espera ver igual en las dos (el objetivo, el modo de la tirada) se copia por ahí.
- **Roles** (`roles.ts`), **dueños de personaje** (`propiedad.ts`) y **niveles de acceso** (`acceso.ts`: ninguno, limitado,
  observador, dueño).

## 2. Módulos por tema (`src/domain/`)

Cada archivo empieza explicando qué hace: `head -5` antes de abrirlo. Aquí están todos; uno nuevo se apunta en su tema
(lo comprueba `src/instrucciones.test.ts`).

| Tema | Módulos |
|---|---|
| Modelo y acciones | `tipos`, `tipos*` · `acciones`, `accionesMesa`, `accionesTiendas`, `accionesCofres`, `accionesAtlas`, `accionesConocidos`, `accionesBiblioteca`, `accionesInvestigacion` · `deshacer` · `tablas`, `acceso`, `visibilidad`, `roles`, `propiedad` · `copia` · `conPersonaje` (cambiar uno sin tocar los demás) |
| Campaña | `campanas` · `herramientas` (qué sistemas hay) · `reglasMesa` (gusto del Máster) · `automatismos` (qué se deja hacer a la app) · `automatizacion` (0 PV, concentración, muerte) · `ediciones` · `reloj`, `calendario`, `descanso` |
| Piezas comunes | `dados` (el único motor) · `texto`, `igual` (comparar), `loCambiado` (un editor manda solo lo que ha tocado, para no pisar a quien edita lo mismo a la vez) · `describir` (modificadores y desgloses en palabras) · `distancias` · `catalogo` (tablas de 5e) · `filtros`, `buscador` · `imagenes`, `nombresBg3` |
| Ficha | `hoja` (todos los números) · `efectos` · `habilidades` (rasgo o conjuro de una ficha) · `ataques`, `desarmado`, `armasMonje`, `maestrias`, `estilosCombate` · `condiciones` · `resistenciaVariable`, `resistenciaMagica` · `competenciasEquipo`, `infusiones` (las del artífice de 2014, puestas en un objeto) · `herramientasManual` (nombres en español e inglés), `herramientasOrigen` (las que dejan elegir la clase y el trasfondo), `idiomas`, `idiomasOrigen` (generado) · `personajes` (perfil y dinero), `alineacion` |
| Rasgos: lo que se usa | `rasgosAuto` (`recetaDe`, `prepararRasgo`, `aplicarRasgo`) · `usoTexto` → `recetaTexto` (coste, usos y dados leídos del texto) · `efectosRasgo` (niveles 1 a 6), `efectosNivel` (7 a 20), `efectosOrigen` (razas y opciones), `efectosDotes` (dotes), escritos con `piezasRasgo` · `opcionesUso` (elegir al usar) · `usosRaza` (los de raza, separados de su texto), `formasAasimar` (las formas de la Revelación celestial y su aura), `elegirRaza` (lo que una raza deja elegir: al crear, al subir de nivel y en la ficha), `elegirDote` (lo que una dote deja elegir en la ficha y en cada descanso), `aumentosDeAntes` (corrige el aumento de más de catorce razas en personajes antiguos) · `maniobras`, `disparosArcanos`, `metamagia`, `trucosArma` (Booming Blade y los que atacan con el arma) · `evocador`, `adivino` (Expert Divination), `unaVez` (lo que suma a una sola tirada de un conjuro con varios rayos), `furtivo`, `marcas` · `circulosDruida`, `recetasCirculo`, `formaSalvaje`, `formasDruida` · `teletransporte` |
| Rasgos: lo que va solo | `pasivasClase`, `pasivasNivel`, `pasivasRaza` (leídas del texto de la raza), `pasivasDote` (dotes) · `opcionesSubclase` (los botones de la opción elegida en una subclase: tótem, tormenta, cazador), `efectosSueltos` (rasgos de cualquier nivel que solo dejaban su texto: elixires, Tercer ojo, volver de 0 PV…), `efectosSubclase` (los que dan nombre a su subclase: doble ilusorio, santuario del Crepúsculo, los genios), `efectosElegidos` (los que se eligen cada vez: Golpe astuto, mano abierta, floreos, magia salvaje; y los que se pagan con ki o Canalizar divinidad), `mejorasDeRasgo` (los que mejoran a otro rasgo o le dan un objetivo más, y los que tiran en la tabla de su texto), `disipar` (acabar con lo que alguien lleva encima: Dispel Magic, Remove Curse, y la prueba de Counterspell), `nivelEfectivo` (los que suben un nivel el conjuro que se lanza), `invisibles` (la invisibilidad que da la acción de una criatura o un objeto, leída de su texto), `devolverGolpe` (el daño que recibe quien golpea a Fire Shield o a un azer), `zonasOpacas` (oscuridad, niebla y muros que tapan la vista), `dobles` (los de Mirror Image ante un ataque), `conjurosPuestos` (los que hay sobre la party, para acabar con uno), `mediaCobertura` (la que da un rasgo a su alrededor), `conjurosPagados` (los que se pagan con ki, hechicería o Canalizar divinidad), `conjurosGratis` (cuántas veces lanza un conjuro sin gastar espacio), `sobrecanalizar` (Overchannel: daño al máximo y lo que cuesta), `rasgosCriatura` (lo que hacen solos los rasgos del bestiario, leído de su texto), `aguante` (la salvación del zombi que cae), `accionTexto` (lo que deja una acción de criatura, leído de su texto en inglés o en español: condición, duración, repetición, daño por turno y área), `golpeTexto` (el daño que hace siempre y el que solo hace a veces, leído de su «Hit»), `embestida` (los pies que ha corrido en línea recta), `rafagaTexto` y `rafagas` (lo que estalla al morir y las auras del turno), `golpesDeRasgo` (el daño que un rasgo suma a un golpe, una vez por turno: Golpe divino, Divine Fury…; lo ofrece `furtivo`), `opcionesMapa` (lo que cambia un ataque según quién esté al lado) · `sol` (la escena soleada, sus casillas a la sombra y quién es sensible), `pasivasTexto`, `textoReparado` (textos de rasgos que los personajes guardaron mal copiados) · `mecanicasRasgo` · `pasivas` (interruptores junto a la barra) y `preferencias` (lo que cada uno deja decidido) · `iniciativaRasgos` · `inspiracionHeroica` |
| Conjuros | `conjuros` (espacios) · `carDeClase` (con qué característica lanza cada clase y cada conjuro) · `pagosDote` (los que paga una dote: Potent Dragonmark, ritual rápido) · `conjurosDeDote` (lo que la dote cambia en el conjuro que da) · `lanzamiento` (preparar y aplicar) · `efectosConjuro` (qué deja cada uno) · `dadosVitales` (los que gastan dados de golpe) · `espacioMayor` (lo que ganan con un espacio de nivel mayor: daño, objetivos, rayos y duración) · `accionesActivas` (lo que permite cada turno) · `modosConjuro` · `alcances`, `areasMesa` · `medirArea` (las áreas de Medir: círculo, cuadrado, cono y haz sin lanzar nada) · `pisadas` (qué áreas pisa quien se mueve y cuántos pies) · `probabilidadConjuro` · `condicionesConjuro` · `trasDanoConjuro` · `invocaciones` · `companeros` (los de clase: qué ficha trae cada rasgo y qué cuesta mandarla) · `transformaciones`, `polimorfar` · `conjurosFicha`, `conjurosOtorgados`, `conjurosRasgo`, `conjurosSubclase`, `eleccionConjuros` (la afinidad, el genio, la tierra), `tablasTexto` (las tablas de un texto), `conjurosObjeto`, `lanzadoresTercio` · `creadorConjuro` |
| Homebrew del jugador | `tiposCasero` (cómo se escribe una clase, una subclase o un rasgo casero) · `formulaCasera` (fórmulas que suben solas: «1d6\|5:2d6», «pb», «@clave») · `clasesCaseras` (la clase casera como una más del catálogo; guardar, copiar, importar) · `rasgosCaseros` (sus pasivas, usos y números en la ficha) · `piezasCaseras` (las piezas ya hechas del editor de rasgos) · `ambientacionCasera` (papeles y preguntas de su ficha) · `ganaRecursos` (los recursos que se llenan jugando) · `manualACasera` (partir de una clase, subclase o rasgo del manual) · `recetaCasera` (sus acciones, como receta de `rasgosAuto`: barra, objetivos y salvaciones). Se guarda en `Personaje.clasesCaseras`; quien busque una clase por su nombre usa `clasesDeRegla`, que no cuenta las caseras. La pantalla, en `src/ui/homebrew/`: `Taller` y `EditorRasgo` |
| Crear y subir de nivel | `creador` · `progresion`, `rehacerNivel` (bajar y cambiar), `avanceRaza` (los conjuros y rasgos que la raza y las dotes dan a ese nivel), `cambiosNivel` (la invocación, metamagia, truco o conjuro que se deja al subir), `trucoInvocacion` (el truco de las invocaciones del brujo de 2024), `magiaNivel` (el paso «Conjuros»: qué se aprende, qué se olvida a cambio y en qué hueco cabe cada uno), `planesArtifice` (los planos del artífice de 2024 y los objetos de Replicate Magic Item de 2014, leídos de sus tablas), `variantesTasha` (los rasgos del explorador que sustituyen a otro), `avanceNivel` (pasos de cada clase y cómo queda la ficha) · `decisiones` (elecciones escondidas en el texto) · `subclases`, `multiclase` · `origenCaracteristicas`, `tiradasCaracteristicas`, `tasha` · `seleccionConjuros`, `equipoInicial` |
| Combate | `actor` (personaje o criatura, por igual) · `encuentro` (instancias), `encuentrosPreparados` (los que monta el Máster antes de jugar), `combateMesa`, `dificultad` · `iniciativa*`, `turnos`, `porTurno`, `duracionTurno`, `resumenTurno` · `economia` (con `magiaDeGuerra`: lanzar y atacar en el mismo turno), `accionesComunes` · `aplicar`, `guardas` (lo que para el daño antes que los PV) · `alCaer` (lo que se gana al dejar a un enemigo a 0 PV) · `salvaciones`, `salvacionesPendientes`, `pedidas`, `tiradasHoja` (lo que tira un personaje con su hoja: iniciativa, pruebas, salvaciones y habilidades) · `oportunidad`, `forcejeo`, `agarres`, `pruebasActor`, `empuje`, `esconderse` · `otroAtaque` (el segundo golpe de Cleave y Horde Breaker), `siguePaso` |
| Responder a una tirada | `ventanaRespuesta` (el golpe que espera) · `reacciones`, `misReacciones` · `proteger` (restar daño, hacer que falle, quitar el crítico) · `desviar` (el golpe que acaba en otro) · `contraataque` · `respuestasRasgo`, `concentracionFallada` · `mota` (la de la Inspiración del bardo de la Creación) · `inspiracionMagica` (ese dado en curas y daño de conjuros) · `pruebasHerramienta` (tirar con las herramientas en las que es competente) · `atajosTirada`, `atajosDano` (los botones sobre el daño ya tirado), `ajustesTirada`, `mejorasAtaque` (cambiar una tirada hecha) · `efectosAtaque`, `trasGolpe`, `golpesDeClase` (lo que pasa al impactar o fallar) · `ajenas` (parte lo que hace un jugador y toca a otro, para que el servidor no lo rechace) |
| Criaturas | `fichaCriatura`, `ataqueCriatura`, `divide` (las que se parten en dos al recibir daño cortante o de relámpago), `replica` (las reacciones que devuelven el golpe), `secuelas` (lo que deja un golpe hasta un turno o mientras dure una maldición o una condición: frena, sin reacción, desventaja), `corrosion` (lo que corroe armas y armaduras), `defensaCriatura` (a quién se ataca con desventaja y a quién no le afecta un conjuro), `magiaConAccion` (la magia de una acción: Divine Aid, Hellfire Spellcasting), `maximoCriatura` (Aid, Heroes' Feast y lo que drena cambian sus PV máximos), `areaCriatura` (la forma y el alcance de un aliento, para apuntarlo), `accionLegendaria` (la que lanza un conjuro, usa otra acción o tira Percepción), `ayudaCriatura` (la que cura, da PV temporales o anima a los suyos), `caPropia` (la que le sube la CA), `drenaje` (el golpe que baja los PV máximos y cura a quien lo da), `lanzadorCriatura`, `plantilla`, `monstruo`, `ataqueEscrito` (el ataque que dice un texto) · `multiataque` (qué ataques combina, leído de su texto) y `serieMultiataque` (cómo va el que está haciendo) · `bestiario`, `compendioCriaturas` · `resistenciaLegendaria` · `companeroReanimado` |
| Tablero | `escenas`, `fichas`, `fichasVista`, `figuras`, `mesaPaneles`, `ventanasHoja` (dónde y cómo está cada hoja de personaje abierta) · `piezas` (los objetos del mapa: imágenes sueltas que las reglas no ven, guardadas como fichas) · `momentos` (una escena en varios estados que se cambian con un clic: filas ocultas de `escenas`) · `cosasMapa` (cofres, vendedores y botín puestos en el mapa) · `movimiento`, `alcanceMovimiento`, `caida` (daño por altura, planear y frenarla) · `apuntar`, `objetivos` · `niebla`, `muros`, `vision`, `visionMesa`, `explorado`, `luzMano` · `barraMano`, `costesBarra` · `hudMesa`, `insignias`, `vidaToken` · `presencia`, `ventanas` (el tablero y el cofre en dos ventanas del mismo navegador) · `musica` (listas de YouTube del Máster y lo que suena para todos) |
| Objetos | `reglas` (mover, carga, sintonía) · `requisitoSintonia` (quién puede sintonizarse) · `objetos` (y `VERSION_MODELO`) · `uso` · `raciones` (las del compendio son comida: 4 de saciedad) · `habilidadesObjeto`, `poderesObjeto`, `objetosMagicos` · `pociones` (lo que hace cada poción oficial al beberla) · `municion` (la que tiene cargada un personaje: suma lo suyo y cada disparo gasta una) · `consumibles`, `poderesLanzables` (lo que se tira o envenena a otro: ácido, red, bomba, venenos) · `pasivasObjeto` (lo que hace siempre un objeto mágico oficial y su copia no trae) · `resumenObjeto`, `compararEquipo` · `contenedores`, `peticiones` · `monedas` · `biblioteca*`, `cofres` (con las categorías del Máster) · `surtidoCompendio` (llenar la biblioteca con un tipo de objeto) · `tiendas*`, `plantillasTienda`, `cestaTienda`, `tiendaEditor` (vaciar el género y objetos nuevos del editor de tiendas), `tiradasTienda` (tiradas de habilidad que pone el Máster en una tienda; lo secreto en una fila aparte), `resumenTrato` (lo entregado y lo recibido al acabar un trato) |
| Mundo y registro | `diario`, `recursos`, `pnj`, `conocidos`, `atlas`, `investigacion`, `tablasAleatorias` · `registro` (el chat y las tiradas), `records` |
| Compendio | `compendio` (fichas y añadirlas), `compendioEfectos` · `auditoriaCompendio` |
| Sacar para una IA | `exportarIA` (el personaje o el grupo entero en texto) · `poderGrupo` (cuánto puede el grupo, en números) |
| Solo pruebas | `subirPrueba` (`subirHasta()`: sube nivel a nivel por el motor real) · `heroePrueba` (`heroe()`: un personaje de esa clase, nivel y subclase con sus rasgos reales) · `dotePrueba` (`con()` monta un personaje con una dote y `usar()` la usa) · `coberturaDotesPrueba` (qué hace la app con cada dote y qué queda a mano; escribe `docs/creador/COBERTURA-DOTES.md` con `scripts/cobertura-dotes.ts`) |

Pantallas grandes de la Mesa: `TableroLienzo` (mapa), `CapaFichas`, `PiezasMesa` (los objetos del mapa y soltar imágenes), `BarraMano` (barra), `apuntarMesa` (apuntar), `CombateMesa`
(cinta y turnos), `VentanaRespuesta` (reaccionar a un golpe), `AlGusto` (interruptores y reacciones), `vigiaMesa` (lo que hace solo
el navegador del Máster), `InfoHud` (fichas informativas), `HojasMesa` y `HojaPersonaje` (las hojas de personaje en ventanas,
con `store/hojasMesa` y `arrastrarVentana`), `criatura/` (barra y taller de criaturas).

Subir de nivel, en el Cofre: `SubirNivel` (la ventana) y `creador/subida/` (la cinta de niveles, los pasos, la vista de la ficha, el final y el
color y la frase de cada clase). Lo que se elige se pinta con `piezasCreador`, las mismas piezas del creador;
los conjuros, con `piezasConjuros` (tarjeta, ficha y filtros), que comparten el creador, la subida y «Elegir conjuros» de la ficha.

## 3. Recetas

**Una acción nueva**
1. Su cuerpo en `CuerpoAccion` (o en el `acciones*.ts` de su zona, y su nombre en el `tipos*.ts`).
2. Permiso en `motivoAccion` o en `SOLO_DM`.
3. Su caso en el reductor: puro; los ids nuevos salen del de la acción (`conIdsDe`) o vienen dentro.
4. `DESHACIBLES*` si un clic de más se puede deshacer.
5. Función en su área del store.
6. ¿Puede un jugador cambiar con ella algo de otro? Sus efectos, vida y estados van solos detrás (`ajenas.ts`); cualquier otra cosa, `tablas_tocan_otros`, con SQL.
7. Prueba: lo hace, no lo hace quien no puede, y repetirla da lo mismo.

**Un rasgo, una dote, una raza o un conjuro que haga algo**: skill `automatizar-reglas`
(`.claude/skills/automatizar-reglas/SKILL.md`, §3). Dice en qué tabla va cada caso.

**Una tabla nueva `e_x`**: `NombreTabla`, `TABLAS`, `CON_ORDEN`, `repartir` y `juntar` en `tablas.ts`; `nivelFila` en `acceso.ts`; y en el
SQL la tabla, `tablas_nombres`, `nivel_fila`, `estado_de_tablas`, `pasar_a_tablas` y las reglas de `aplicar_accion`.

**Una herramienta de campaña**: `HERRAMIENTAS` con `lema`, `incluye` y `sinElla`; `ASPECTO` en `ui/Herramientas.tsx`; la pestaña en
`PESTANAS` (`ui/Marco.tsx`, Cofre) o `HERRAMIENTAS_MESA` (`ui/mesa/Mesa.tsx`); y `usa(estado, id)`.

**Una regla de mesa**: `reglasMesa.ts` (tipo, valor por defecto, opciones) y su ejemplo animado en `ui/ReglasMesa.tsx`. Sale sola en el
asistente de campaña y en Ajustes.

**Un campo guardado que cambia de forma**: sube `VERSION_MODELO` (`objetos.ts`), migra en `migrar` y prueba con un estado viejo.

## 4. Probar

| Qué | Con qué |
|---|---|
| Reglas | Vitest junto al módulo, con los JSON reales y `generar` para fijar los dados |
| Permisos del servidor | `npm run probar:tablas`: PGlite con los SQL de `supabase/` y tres usuarios |
| Dos navegadores | `npm run test:e2e -- e2e/<archivo>`: Máster y jugadora contra el servidor local |
| Estas instrucciones | `src/instrucciones.test.ts`: que exista lo que nombran y que el índice de §2 esté completo |
| A ojo | la app sin nube, `scripts/captura.ts` (una pantalla), `scripts/captura-barra.ts` (la Mesa con cualquier clase, subclase, nivel y conjuro), o una campaña local hecha desde la consola: |

```js
const { estadoInicial } = await import('/src/data/semilla.ts');
const e = estadoInicial(); e.party = { ...e.party, nombre: 'Prueba' };
localStorage.setItem('cofre:local:prueba', JSON.stringify({ estado: e, actualizado: Date.now() }));
localStorage.setItem('cofre:campanas-locales', JSON.stringify(['prueba']));
localStorage.setItem('cofre:rol:prueba', JSON.stringify({ tipo: 'dm' }));   // o { tipo: 'jugador', personajeId: 'aldric' }
```

## 5. Peso y publicación

- Vercel tiene un tope diario de publicaciones y cada push a cualquier rama gastaba una. Desde el 2026-12-25 solo publica `main`:
  ninguna rama saca vista previa (`git.deploymentEnabled` en `vercel.json`), para que el hueco le quede a la web. Se prueba en local.
- Vercel construye `main`. Los trozos del código están repartidos por lo que cambia junto (`vite.config.ts`): lo nuevo de `domain/`,
  `store/` o las tablas de iconos cae solo en el suyo. Si Rollup avisa de «Circular chunk», la web puede romperse al abrir.
- Pantallas grandes, el creador y el compendio se cargan aparte con `import()`.
- Imágenes de campaña: WebP, hasta 8000 px, 200 MB por campaña con bloqueo.
