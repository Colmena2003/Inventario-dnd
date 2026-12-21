# Creador de personajes por pestañas + subida de nivel — PLAN DE TRABAJO (para el agente)

> Documento de reanudación. Lo lee Claude, no el usuario. Al retomar: leer §0 (estado), luego la fase en curso.
> Actualizar §0 al terminar cada paso. No reexplorar lo que está en §2: ya está verificado (2026-11-14).

## 00000000. HUECOS DE COMBATE DE LA AUDITORÍA (2026-12-21, rama claude/project-thread-2rscnl)
La auditoría pasa de 48 a 45 huecos y de 3 a 0 de combate. Reanimador (artífice 2024): las modificaciones elegidas en el creador
(`OpcionFija.enCompanero` en decisiones.ts) cambian la ficha del compañero en `fichaInvocada` (`domain/companeroReanimado.ts`;
`DatosLanzamiento.opciones`, que también entra en `claveEnBestiario`); Improved Reanimation (9) sube el Death Burst. Circle Forms (Luna 2024)
ya lo aplicaba formaSalvaje.ts: la auditoría lo excusa en `APLICADO_EN_SU_MODULO`. Arreglado `MECANICA` (ponía `w+` en vez de `\w+`).
Siempre preparados (0 en la auditoría): Spell Mastery y Magical Mastery en `CONJUROS_RASGO`; la auditoría ya no cuenta los que tienen menú ahí; Vestige Spells
elige dominio (`REGLAS_TEXTO`) y `conConjurosDeSubclase` pone su tabla (`DOMINIO_VESTIGIO`). Huecos: 38.
Lanzadores de un tercio en `lanzadoresTercio.ts` (tablas a mano) → `CONJUROS_RASGO` con `porNivel`. Explorador 2014: enemigo y terreno en `REGLAS_TEXTO`.
Usos por competencia de dotes y opciones: `usosPorCompetenciaDe` (usosRaza.ts) en `ajustarUsosPorNivel`, marca `HabilidadPj.usosPb`; dotesYRazasCuradas.ts también aplica OPCIONES_CURADAS. Huecos: 21.
Magical Tinkering pasa a ELIGE_AL_USAR. Huecos: 27 (7 rasgos: las «Versatility» y Primal Knowledge/Deft Explorer opcionales de Tasha, y Replicate Magic Item).
Superior Modifications (15): tercera modificación con su menú (regla de Refined Reanimation). Pendiente: elegir la modificación al crear el compañero (RAW) y no en la ficha.
Dotes que dan opciones de clase (Fighting Initiate, Metamagic Adept, Eldritch Adept): `EleccionOpcionDote.deClase` (+ `cuantas`, `car`) en curadoDotes.ts; `rasgosDeOpcionesDote` pone cada opción como rasgo (`origen` = la dote) y sus conjuros fijos con `conCaracteristica`, en `base` (creador), `conDote` (progresión) y `anadirEntrada` (compendio: `opcionesClase` y `conjurosDeOpcion`). Huecos: 18.
Recordatorios (curadoOpciones.ts) para 9 opciones solo texto: 3 infusiones, 2 disciplinas elementales, Gaze of Two Minds (2014 y 2024), Relentless Hex y Voice of the Chain Master. Huecos: 9.
Lessons of the First Ones (2024): `EntradaOpcion.eligeOpcion` con `deDote`; `doteDeOpcion` da la dote de origen elegida y `Eleccion.doteOpcion` lo que pide ella (`DoteDeLaOpcion` en piezasCreador.tsx); desde el compendio solo las dotes sin elecciones. Huecos: 8.

## 00000001. CONJUROS QUE TRANSFORMAN (2026-12-21, rama claude/project-thread-xuesrw)
Las 9 fichas (Polymorph, Mass Polymorph, Animal Shapes, Shapechange, True Polymorph) dejan de ser nota «para la mesa»: `domain/transformaciones.ts` les pone objetivos,
salvación y `transforma` al lanzarlas (`conModo`), sin tocar hechizos.json. Rasgos que gastan Forma salvaje: `recetasCirculo.ts`. La auditoría sigue en 8 huecos.

## 0000000. OBJETOS MÁGICOS DE 5ETOOLS (2026-12-18, rama mesa/objetos-magicos)
Apartado `magico` del compendio (`magicos.json`, 1783 fichas). Importador `scripts/5etools/magicos.ts` (`--escribir magicos`; necesita objetos.json y
hechizos.json ya generados); dibujos con `scripts/iconos/magicos.ts` (5etools-img → 384 px webp → bucket `compendio/magicos/`, URLs en `scripts/iconos/magicos.json`).
Solo se aplica lo que el texto dice sin condiciones (`CONDICIONAL`); lo demás se queda en la descripción y la ficha va «parcial» o «texto».
Variantes («+1 Weapon», Flame Tongue): `bases` + `forma`; `domain/objetosMagicos.ts` (`conBase`, `hallarConBase`, `hallarObjetos`) y `ui/ElegirBase.tsx`.
`Modificador.sinArmadura`/`sinEscudo` valen en `ca`; `hasta`, también en `caBase`. Los poderes van en `Objeto.habilidades` (máximo 20).
Conjuros de objeto (repaso, rama mesa/repaso-magicos): `HabilidadObjeto.conjuro` innato → `rasgoDeHabilidadObjeto` da un conjuro entero, `opcionesDe` ofrece un nivel por carga
(`DatosConjuro.subeConUsos`) y `lanzarConjuro` gasta en el objeto (`usarHabilidadObjeto`). Su texto se lee del compendio al lanzar. Golpe desarmado: `ataque:desarmado`, `dano:desarmado`.
Poderes del texto (`scripts/5etools/poderesTexto.ts`): cada párrafo que se activa (acción, adicional, reacción, cargas o «can't be used again until…») → `HabilidadObjeto` con coste,
usos, dados, salvación, área y lo que pone (`alUsar`), devuelve (`recuperaEspacio`), sube (`paraSiempre`: manuales) o gasta (`consume`: pergaminos). Los hace `domain/poderesObjeto.ts`.
Conjuro a elegir (`eligeConjuro`: Spell Scroll, Enspelled, Spellwrought Tattoo): `conConjuro`, `ElegirConjuro` y `VentanaBase`. Las reacciones de objetos salen de `rasgosConObjetos`.
Pendiente: unas 400 fichas de solo texto, los Spell Gem y Ring of Spell Storing (guardan conjuros), subir la característica que elijas (Book of Vile Darkness).
Los objetos añadidos antes se completan con «Poner al día con el compendio» en «Ver ficha» (`alDiaConCompendio`, `ui/AlDiaObjeto.tsx`).

## 000000. AUTOMATIZACIONES BG3 (2026-12-18, rama mesa/automatizar-bg3)
Rasgos pasivos de clase en `domain/pasivasClase.ts` (reconocidos por nombre o final del compendioId, valen para fichas viejas): crítico mejorado/superior,
Sentido del peligro, Alma de diamante, Mente escurridiza, Campeón primigenio, Cuerpo y mente, velocidades (Movimiento rápido/sin armadura/Deambular),
media competencia (Aprendiz de mucho, Atleta excepcional), auras de paladín según el mapa (`auras`, `piesEntre` sin pasar por la hoja), Crítico brutal y
Ataques salvajes (`critExtra`), Castigo divino mejorado, Pureza corporal, Talento fiable y Suerte del mediano (`Valor.ajusteD20`, aplicado por
`crearTirada` vía `ajusteDados`/`generadorCon`), Armas a dos manos (`AtaqueArma.ajusteDados`), Ataque furtivo como extra condicional + botón en la
tarjeta (`furtivo.ts`), Castigo divino desde la tarjeta, recetas `revelacion` y `temerario`. `Modificador.condicion` = danoExtra a elegir al tirar.
Pendiente: Adepto elemental (falta menú para elegir el tipo de daño), Atacante salvaje, Cruce de ediciones revisado otra vez (actor, descanso, concentración).

## 00000. CUARTA ITERACIÓN (2026-11-17) — LEER PRIMERO
Antes de tocar nada del creador/compendio: skill `automatizar-reglas` + `npx tsx scripts/auditoria.ts`. Backlog legible en
`docs/creador/PENDIENTE-AUTOMATIZAR.md` (492 huecos al cerrar: 98 notas «a elegir» —tamaño 41, idiomas 25—, 247 rasgos
que piden elegir sin menú, 147 entradas solo texto). `auditoriaCompendio.test.ts` es un trinquete: lo nuevo falla, lo resuelto se tacha con `--actualizar`.
Hecho: conjuros de raza/dote/opción de clase estructurados (`conjurosOtorgados.ts` dominio + importador, `ConjurosDeEntrada` UI con ventana de cartas;
`Eleccion.conjuros`; `DatosConjuro.caracteristica` y `bonosDeHoja(hoja, conjuro)`; `conjurosAlDia` en `aplicarNivel`), dote de raza
(`EntradaRaza.dote`, `Borrador.doteRaza`), lista del Iniciado fijada por el trasfondo 2024 (`listaDelTrasfondo`), razas agrupadas con mini menú
de variantes (`Variantes` en PasoOrigen), dracónidos de Fizban con color/aliento (`conColorDraconido`, `curadaDraconidoFtd`), `REGLAS_TEXTO` con
opciones fijas (`conFijas`: linaje dracónico 2014 + afinidad, afinidad 2024 con resistencia, esencia del guardián dracónico) pintadas con `EleccionEnCartas`.
SubirNivel ahora pasa `antes={p}` (el Experto al subir no reconocía competencias). Siguiente lógico: «Tamaño a elegir» e idiomas/herramientas a elegir.

## 0000. TERCERA ITERACIÓN (2026-11-15, noche) — LEER PRIMERO
Hecho: aumentos de origen unificados en `domain/origenCaracteristicas.ts` (2014 fijos / 2014+Tasha reparto libre incl. razas MPMM / 2024 trasfondo entre sus 3 / 2024+Tasha entre las 6;
las elecciones se hacen en la etapa Características, no en Origen; `origenDe(b,cat)` en creador.ts, `pendientes().caracteristicas` avisa del reparto). `Borrador.tasha` vale en las dos ediciones.
Causa del fallo original: la vista previa descartaba el rasgo entero de raza/trasfondo si faltaba cualquier elección (`rasgoParcial` en creador.ts lo arregla).
Tienda rehecha (`Cantidad` en Tienda.tsx, clases `cw-cant/cw-comprar/cw-linea-*`; ojo: `cw-paso` es el contenedor de cada etapa, no reutilizar). Monedas: hoja en `scripts/iconos/monedas`
(`recortar.cjs` → `src/assets/monedas/{ppt,po,pe,pp,pc}.png`), componentes `Moneda` (piezas.tsx) y `Dinero/Precio/ValorPo/TextoConMonedas` (ui/Dinero.tsx). Electro = Luna del puerto; el Tachón de latón de la hoja no se usa.

## 000. SEGUNDA ITERACIÓN (2026-11-15, tarde) — LEER PRIMERO
Hecho y probado (`npm test` 527 verdes, build limpio, comprobado en dev-sin-nube): Tasha (`tasha.ts`, `Borrador.tasha/bonosTasha`, `Personaje.tasha`; solo 2014),
decisiones encadenadas (`decisiones.ts`: REGLAS_TEXTO para espíritu totémico/tormenta/cazador + Experto; `HabilidadPj.origen`), multiclase al crear
(`Borrador.extras`, `multiclase.ts`, `recorridoCompleto`, tercio de lanzador en conjuros.ts), tiradas (suma/reinicio), conjuros como compendio
(`seleccionConjuros.ts`, nivel de conjuro máximo final al crear a nivel N), paquetes plegables, oro tirado a mano (`EleccionEquipo.modoOro`), tienda compacta,
estados de etapa (completa/pendiente/atención/bloqueada/noAplica).
NO se subió VERSION_MODELO: solo hay campos opcionales nuevos (tasha, origen), los personajes antiguos siguen válidos.
Huecos de datos documentados: elecciones por uso/descanso (Rage of the Wilds), terreno del Círculo de la Tierra, idiomas y herramientas elegibles (la ficha no los modela),
conjuros de Caballero Sobrenatural/Embaucador Arcano (solo sus espacios; no hay lista ni cupos en los datos), tablas de competencias de multiclase 2024 escritas a mano,
requisitos de multiclase en tabla propia (2024 no los trae). Requisitos y Experto se evalúan con las puntuaciones finales. SubirNivel no usa aún los requisitos.

## 00. REDISEÑO VISUAL COMPLETO (2026-11-15) — LEER PRIMERO

Encargo del usuario: asistente visual a pantalla casi completa con Origen · Clase · Características · Conjuros · Equipo · Resumen,
edición 2014/2024 por personaje, clase por niveles, 4d6 «Te sientes con suerte», tienda, editor manual renovado.
Estado: TODO HECHO y verificado (sin commitear). `npm test` 503 verdes, `npm run build` limpio, probado en `dev-sin-nube`
(2014: guerrero humano nivel 5 con 4d6, reparto, equipo, tienda, crear; 2014 con conjuros de 2024; 2024 con reparto de trasfondo; editor manual con retrato y rasgos).
- Dominio: `Personaje.edicion/edicionConjuros/descripcion` (tipos.ts), `edicionPj/edicionConjurosPj` (ediciones.ts; hoja.ts usa `edicionPj`),
  `tiradasCaracteristicas.ts`, `equipoInicial.ts` (elecciones de equipo, oro en PC, saldo, monedas) con `equipoInicial.json` generado por
  `node scripts/5etools/equipoInicial.cjs` (53 entradas; no toca el importador), `creador.ts` (Borrador con `edicion`, `edicionConjuros`, `nivel`,
  `niveles[]`, `tiradas/asignadas`, `inicial`, `equipo` = compras, `po` = oro extra, `equipoListo`; `recorrido`, `etapas`, `progreso`, `catalogoDeBorrador`,
  `conEdicion`, `pasosAplicables`; `equiparLoQueSePueda` pone armadura/escudo/armas en su ranura al crear).
- Tests: progresion.test.ts, tiradasCaracteristicas.test.ts, equipoInicial.test.ts.
- Store: `publicarImagen(dataUrl)` (la imagen se guarda como data-URL en el borrador y se sube UNA vez al crear/guardar: sin imágenes huérfanas).
- UI `src/ui/creador/`: Creador (marco, progreso, edición, lateral), RetratoPj (también en el editor manual), PasoOrigen/Clase/Caracteristicas/Conjuros/
  Equipo/Resumen, Tienda, PanelRasgos (editor manual), piezasCreador (Galeria, FichaEntrada, DecisionMejora, CartaObjeto…). Estilos: `asistente.css` (`cw-*`);
  `creador.css` solo conserva lo que usa SubirNivel.
- Decisiones: la edición vive en el personaje (opcional; sin ella cuenta la de la party); la subclase no vuelve a pedirse en niveles posteriores al de
  desbloqueo (el pendiente queda en ese nivel); las tiradas 4d6 también salen en la bandeja 3D como tirada privada con el dado menor como modificador
  negativo; el equipo inicial «txt» (sin ficha, p. ej. insignia de rango) va a la descripción del personaje.
- Pendiente / mejoras posibles: SubirNivel aún usa el catálogo de la party (no `p.edicion`); Esc dentro de la tienda cierra todo el creador (el borrador
  se conserva); multiclase al crear y «bajar de nivel» siguen sin hacerse (F8); la tirada de PV al subir usa Math.random local.
- Hooks: el entorno exige «hechos» antes de la primera edición/creación de cada archivo (GateGuard); no es un fallo.

## 0. ESTADO (actualizar siempre)

2026-11-30 · Huecos de combate (C-3, rama `cofre/huecos-combate-4`): dote con opción que se elige al cogerla
(`EntradaDote.eligeOpcion`, `Eleccion.opcion`, `HabilidadPj.opcionElegida`; menú `ElegirOpcionDote` en creador,
subida y compendio) para Strike of the Giants, cuyo golpe sale en «Al usarlo, elige» con dados y salvación
(`OpcionUso.salvacion`, `cdDe`, `cdOpcion`). `ResistenciaVariable` admite `beneficios` y `comun` (Transmuter's Stone
de 2014 y 2024, `modsVariables`). REGLAS_USO: Wild Surge, Arcane Abjuration, Spell Bombardment, Guardian Coil.
Combate 24 → 18.

2026-11-29 (b) · Huecos de combate (A2.12): opciones de clase con receta en `rasgosAuto.ts`. Maniobras
(`domain/maniobras.ts`: `leerManiobra` del texto, receta `superioridad` con dados por nivel y CD 8 + comp + FUE/DES),
Disparo arcano (`domain/disparosArcanos.ts`: `leerDisparo` por edición y nivel, receta `disparo-arcano`, CD de INT) y
metamagia (`costeMetamagia`, opciones con coste en la receta `hechiceria`). Las opciones salen de los rasgos que tiene
el personaje (`esManiobra`, `esOpcionDisparo`, `esMetamagia`). El compendio las marca `parcial` con
`automatizacionOpcionReceta` (importador `scripts/5etools/opciones.ts` y `scripts/5etools/opcionesConReceta.ts` para lo ya
importado). Auditoría: 523 → 444 (79 resueltos); de combate, 222 → 158. Quedan: «Resistencia a un daño a elegir» (8,
pide menú en el creador), 98 rasgos de clase con elección, infusiones, runas, disciplinas y dotes sueltas.

2026-11-29 · Alcances guardados (A2.7 de docs/vtt/ANALISIS.md). `EntradaConjuro.alcancePies` y `DatosConjuro.alcancePies`
(`Alcance` de `domain/alcances.ts`): el importador (`scripts/5etools/conjuros.ts`) lo calcula con `leerAlcance` y
`scripts/5etools/alcancesConjuros.ts` lo ha puesto en los 965 de `hechizos.json` (266 con área; trinquete en
`alcances.test.ts`). Las pantallas usan `alcanceDe` (lo guardado o, en conjuros hechos a mano, el texto). Armas:
`alcanceArma` (cuerpo, normal y largo en pies) y `AtaqueArma.alcancePies` en la hoja. Auditoría sin cambios (523).

2026-11-24 (b) · Más mecánicas de subclase. `ArmaRasgo.dado = 'artes-marciales'` (dado del monje) y `dadoDesde` (por nivel de la
clase del rasgo: `nivelDeRasgo`, que lo saca del `compendioId`). Brazos astrales en el catálogo; desarmado.ts ya no imita el arma de un
rasgo que la trae (`sinArma`). Armorer: `REGLAS_TEXTO` «Modelo de armadura» 2014/2024 con `OpcionFija.mecanicas` y `modificadores`;
`OpcionFija.descripcion` es opcional (si falta, el párrafo del rasgo o el rasgo aparte del mismo nombre y nivel); `esRasgoDeOpcion` evita
que los modelos de 2024 entren todos a la ficha. Modificadores de rasgo: `RasgoClase.modificadores` (catálogo `MODIFICADORES_RASGOS`),
copiados por `conSubclase`/`conSubclasesAlDia`; `caBase` admite `sumaCars` y `sinEscudo`; `pvNivel` de un rasgo de subclase cuenta el
nivel de esa clase (`ModActivo.nivelClase`). Hechos: Danza (CA + golpe con dado de Inspiración), Resiliencia dracónica 2014/2024 (CA y PV),
Genie's Splendor. Auditoría `sin-mecanica` ahora también mira CA y PV de subclase; quedan 6 (Circle Forms 2024, Circle of Mortality,
Guided Precision, Reanimator). Sin hacer: Elemental Attunement (tipo de daño elegido al activar).

2026-11-24 · Rasgos de subclase separados y mecánicas de rasgo. Importador (`scripts/5etools/clases.ts`, `rasgosSubDe`): las
`refSubclassFeature` del primer nivel del texto van como rasgos propios con su nivel (825 → 1293 rasgos de subclase); el de entrada
sin texto propio se cae. Mecánicas: `MecanicaRasgo = ArmaRasgo | DisparadorRasgo` (tipos.ts) en `RasgoClase.mecanicas` y
`HabilidadPj.mecanicas`; motor puro `domain/mecanicasRasgo.ts` (`armasDeRasgos`, `pasivasCuracion`, `pasivasDano`,
`describirMecanica`). Datos curados a mano en `scripts/5etools/mecanicasRasgos.ts` (clave «id subclase|rasgo inglés», 18 rasgos) y,
para lo que depende de una elección, en `OpcionFija.mecanicas` de `REGLAS_TEXTO` (Afinidad elemental 2014/2024). La hoja calcula
`h.naturales` (ataques con id `natural:<habId>:<armaId>`, resueltos en TirarArma `ataqueDeRef`); `prepararLanzamiento` y
`vistaLanzamiento` aplican los disparadores y la tarjeta lleva `pasivas`. `REGLAS_TEXTO` apuntan ya al rasgo separado (Totem Spirit,
Storm Aura, Hunter's Prey, Dragon Ancestor, Drake Companion) con `antes` para las fichas viejas (`origenesDeRegla`). Fichas antiguas:
`conSubclasesAlDia` (subclases.ts) recorta el bloque si empieza igual y añade lo separado; lo llama `creador/FichaAlDia.tsx` (antes
ConjurosDeClaseAlDia), montado ahora en Individual.tsx para todas las pestañas. Auditoría: tipo nuevo `sin-mecanica` (quedan 9:
Armorer 2014/2024 —depende del modelo elegido—, Circle of Mortality, Guided Precision, Reanimator); las claves «rasgo-con-eleccion» se
movieron del rasgo de entrada a su rasgo separado (98 → 119, mismos huecos contados por rasgo; uno real nuevo: Draconic Gift).
Pendiente natural: Arms of the Astral Self (dado de artes marciales), Hex Warrior, Symbiotic Entity, armas del Armorer por modelo.

2026-11-24 · Siempre preparados en la ficha: `conConjurosDeSubclase` (conjurosSubclase.ts) pone las tablas no ampliadas de la subclase
(73 subclases) y las frases «you always have the X spell prepared» de rasgos de clase y subclase (`conjurosDeFrase`, 18 rasgos, con sus
lanzamientos gratis), marcados con `fuente` + `origen` (no cuentan para el cupo). Se llama al final de `aplicarNivel` y, para fichas
antiguas, desde `creador/FichaAlDia.tsx` (antes ConjurosDeClaseAlDia) (acción `cambiar-ficha` vía `ponerFichaCalculada`). Auditoría: tipo nuevo
`siempre-preparado`; quedan 6, todos a elegir (Spell Mastery, Signature Spells, Magical Discoveries, Magical Mastery, Vestige Patron).
Objetos: `Objeto.conjuros` / `espaciosExtra` / `usosConjuros` (conjurosObjeto.ts), derivados de los objetos activos, nunca copiados.

2026-11-23 · Elegir conjuros desde la ficha: `domain/conjurosFicha.ts` (`planesDeFicha` reconstruye el `RecorridoClase` de cada clase
del personaje con `gananciaDeNivel` y reutiliza `planDeConjuros`; lo de la ficha cuenta como elegido salvo `origen` y siempre preparados),
acción `aprender-conjuros` (`aprenderConjuros` en conjuros.ts: añadir+quitar en una tanda, deshacible), UI `creador/ElegirConjurosFicha.tsx`
(carga diferida desde FichaConjuros; reutiliza `Tarjeta` de PasoConjuros; clases `.ecf-*` en asistente.css).

| Fase | Qué | Estado |
|---|---|---|
| F1 | Dominio `progresion.ts` (qué da cada nivel + aplicarlo) + tests | HECHO (progresion.test.ts) |
| F2 | Dominio `creador.ts` (borrador, validación, construir) + tests | HECHO (mismo test, 7 casos; suite 481 verde) |
| F3 | Store: `crearPersonajeGuiado`, `subirNivel` en `cofre.tsx` | HECHO (`idsFijos()` da ids repetibles) |
| F4 | UI asistente por pestañas (`src/ui/creador/`) + `creador.css` | HECHO (Creador.tsx, piezasCreador.tsx) |
| F5 | UI subida de nivel (`SubirNivel.tsx`) + enganche en Individual/Editor | HECHO (`useEditorPersonaje().subir(p)`; botón sutil siempre visible) |
| F6 | Herramienta de campaña `creador` + novedades + verificación en navegador sin nube | HECHO (novedad 2026-11-14f; probado en dev-sin-nube: guerrero 2014 creado y subido a 3 con Champion) |
| F7 | Equipo inicial estructurado (importador 5etools) | pendiente (posterior) |
| F8 | Crear a nivel N, multiclase con requisitos, retroceder nivel | pendiente (posterior) |

Última sesión: 2026-11-14 (F1–F6 hechas, nada commiteado). Siguiente: F7 (equipo estructurado) o F8.
Pendientes menores vistos al probar: (a) la tirada de PV de la subida usa Math.random local, no la bandeja 3D
(`lanzarDados`); (b) rasgos de clase con «Fighting Style» quedan como texto además de la opción elegida; (c) no
hay tests de UI. `subirNivel` ya sube pvActual lo mismo que el máximo de la hoja (CON de raza incluida).
Histórico — antes de F4 el paso era: F4, crear `src/ui/creador/Creador.tsx` + pasos; la API real es
`creador.ts` (`Borrador`, `PASOS`, `pendientes`, `elegidoDe`, `vistaPrevia`, `habilidadesDeClase`, `habilidadesDeOrigen`,
`ESTANDAR`, `costePuntos`, `PUNTOS_COMPRA`, `baseDeMetodo`) y `progresion.ts` (`catalogoDe`, `gananciaDeNivel`,
`faltaEnNivel`, `esDeDotes`, `fichaDeOpcion`, `clasesParaSubir`). Store: `crearPersonajeGuiado(b, cat)`, `subirNivel(pjId, cat, claseId, d)`.
Nota: `subclases.ts` exporta ahora `slug`.

## 1. Objetivo

Sustituir el alta manual (`EditorPersonaje.tsx`, que se queda como «edición avanzada») por un asistente tipo
ficha 2024 de Roll20: pestañas Clase → Origen (trasfondo + especie/raza) → Características → Conjuros → Equipo →
Resumen, todo leído del compendio (5etools) y de la edición de la party. Y un menú «Subir de nivel» que usa el
mismo motor: PV, rasgos nuevos, subclase, mejora/dote, opciones de clase, conjuros.

Principio: **un solo motor** (`progresion.ts`). Crear = personaje base + `aplicarNivel(…, 1)`. Subir = `aplicarNivel(…, n+1)`.

## 2. Hechos verificados del código (no volver a buscarlos)

- Stack: React 18 + Vite + vitest. Dominio puro en `src/domain/*.ts` (funciones `(Estado, …) => Estado`), store en
  `src/store/cofre.tsx` (`cambiar(op)` repite la op sobre el último estado: las ops deben ser **puras y repetibles**;
  los ids se generan FUERA con `nuevoId('h')` de `reglas.ts`).
- `Personaje` (`tipos.ts:290`): `clases: {clase, nivel, subclase?, subclaseId?}[]`, `fue…car` = puntuaciones BASE,
  `pvMax` = base **con la CON base ya incluida**; `hoja.ts` solo suma `(mod.con_total − mod(p.con)) × nivel`. ⇒ las
  mejoras de característica deben ir como `Modificador {objetivo:'car:x', valor, hasta:20}` dentro de un rasgo
  (`HabilidadPj.modificadores`), NO tocando `p.con`; así los PV retroactivos salen solos.
- `competencias: {salvaciones, habilidades, pericia}` en el personaje; `hoja.ts` además deduce salvaciones de
  `datosClase(p.clases[0].clase)` (catalogo.ts, por regex del nombre en español) y lee `compHab`/`compSalv`/`pericia`
  de los modificadores de sus rasgos.
- Compendio: `cargarCompendio()` (`src/data/compendio/index.ts`, lazy, cacheado) → `EntradaCompendio[]`.
  Tipos en `domain/compendio.ts`. Cuentas: clases 13+13, razas 136/51, trasfondos 96/70, dotes 106/197,
  opciones 151/66, conjuros 521/444, objetos 254/243 (2014/2024). Texto en inglés, etiquetas en español.
- `EntradaClase`: `nombre` (español, el que usa la ficha), `ingles`, `dadoGolpe`, `salvaciones`,
  `competencias.habilidades {elige, de[]}` (de vacío = todas), `nivelSubclase` (2014: brujo/clérigo/hechicero 1,
  druida/mago 2, resto 3; 2024: todos 3), `rasgos: RasgoClase[] {nombre, nivel, descripcion, deSubclase?, mejora?}`,
  `subclases[] {id, nombre, corto, fuente, rasgos[], elecciones?, conjuros?}`,
  `elecciones: EleccionClase[] {nombre, tipo[], porNivel{nivel: totalAcumulado}, opciones: OpcionClase[]}`,
  `conjuros {caracteristica, progresion, trucos?[20], preparados?[20], conocidos?[20]}`, `equipo?: string[]` (solo 2014,
  texto inglés «(a) x or (b) y»; **2024 no tiene equipo** → F7), `multiclase?` (solo 2014, texto «FUE 13 o DES 13»).
  - `tipo` de elección: `dote:FS`, `dote:FS:R`, `dote:EB` ⇒ las opciones son DOTES (buscar `EntradaDote` por nombre+versión);
    `EI`, `MM`, `PB`, `AI`, `FS:F`… ⇒ `EntradaOpcion` (buscar por nombre+versión). Si no aparece: rasgo de texto con `OpcionClase`.
  - Niveles de mejora: 4,8,12,16,19 (guerrero +6,14; pícaro +10). En 2024 el 19 es «Epic Boon» (elección `dote:EB`), ojo a no duplicar con `mejora`.
  - `conjuros`: 2024 todas con `preparados`; 2014: bardo/brujo/hechicero/explorador con `conocidos`, mago/clérigo/druida/paladín/artífice sin nada (preparan: `preparadosMax` en `conjuros.ts`; mago: libro 6 + 2/nivel).
- `EntradaRaza`: `padre?`, `velocidad`, `tamano`, `modificadores`, `eleccion?` (reparto), `eligeHabilidades?`. 2014 PHB: las
  razas con subraza solo existen como subraza (no hay «Elf» suelto); 2024: linajes como entradas separadas («Elf (Drow Lineage)»).
  Conjuros de raza: solo nota de texto («Conjuros: X. Añádelos desde el compendio»).
- `EntradaTrasfondo`: `habilidades[]`, `eligeHabilidades?`, `modificadores`, `herramientas?`, `idiomas?`,
  2024: `eleccion {opciones:3 car, puntos:3, maxCada:2}` y `dote {nombre, id?}` (3 de 70 sin id).
- `EntradaDote`: `tipoDote` (2024: Origen/General/Estilo de combate/Don épico/Dracomarca; 2014 sin tipo), `prerrequisito?` (texto),
  `eleccion?`, `eligeHabilidades?`, `repetible?`. Mejora de característica: `dote:ability-improvement` (2014) y
  `dote:ability-score-improvement-2024`.
- `EntradaConjuro.clases`: nombres en español (`Mago`, `Clérigo`…) = `EntradaClase.nombre`.
- Reutilizar: `rasgoDeEntrada(x, id, eleccion)` (compendio.ts:440) convierte dote/raza/trasfondo/opción/conjuro en `HabilidadPj`
  (lanza Error si falta el reparto); `anadirEntrada` para objetos (crea objeto + biblioteca + contenido de packs);
  `conSubclase`/`rasgosQueFaltan`/`idRasgoSubclase` (subclases.ts); `ajustarUsosPorNivel` (rasgosAuto.ts: reconoce por
  nombre inglés «second wind», «rage», «lay on hands», «bardic inspiration», «channel divinity», «sneak attack», «ki/focus points», «sorcery points/font of magic» y pone usos);
  `espaciosMax`/`pacto`/`preparadosMax` (conjuros.ts); `edicionDe` (ediciones.ts); `usa(e,'…')` (herramientas.ts);
  `pxSiguienteNivel` (reglas.ts); `validarPersonaje`/`guardarPersonaje` (personajes.ts).
- UI reutilizable: `.velo` + `section.panel.editor` (editor.css; 1920×1080 fijo), `Campo`, `Numero`, `Seccion`
  (EditorObjeto.tsx), `Esquinas`, `Icono` (piezas.tsx), `UI` (iconos.ts), `useEscape` (Dialogos.tsx),
  `Emblema` de clase (CompendioClases.tsx), `Dibujo` (compendioPiezas.tsx), `EtiquetaEdicion` (Edicion.tsx),
  `IconoAccion.tsx` para acción/adicional/reacción. Entrada actual: `EditorPersonajeProvider` (App.tsx:218) con
  `useEditorPersonaje().nuevo()/editar(p)`; lo llaman Grupal.tsx:75, Individual.tsx:125 (botón `.fx-subir` línea ~148), Marco.tsx:202.
- Reglas del proyecto (memoria): estética medieval (tokens `--fx-*` de ficha.css, placas de esquina cortada, números en
  Alegreya, Cinzel solo títulos); distancias en pies; toda pantalla/sistema nuevo = herramienta opcional en
  `HERRAMIENTAS` + `ASPECTO` en ui/Herramientas.tsx; cada cambio visible = entrada arriba en `src/ui/novedades.ts`
  (id fecha, hoy va por `2026-11-14e` → siguiente `2026-11-14f`); iconos de acción siempre `IconoAccion`.
- Pruebas en navegador: SOLO con `preview_start {name:'dev-sin-nube'}` (puerto 5174, ya está en `.claude/launch.json`).
  Nunca clicar en `dev` (campaña real). Campañas locales en `localStorage` `cofre:local:<id>`.
- Git: hay cambios sin commitear ajenos a esto (auditoría de reglas en domain/*). No commitear salvo que lo pidan.

## 3. Arquitectura

```
src/domain/progresion.ts   motor: gananciaDeNivel(), aplicarNivel(), planSubida(), subirNivel()
src/domain/creador.ts      Borrador, métodos de características, pendientes(), construirPersonaje(), crearPersonajeGuiado()
src/domain/*.test.ts       vitest con los JSON reales (como subclases.test.ts)
src/store/cofre.tsx        crearPersonajeGuiado(b) y subirNivel(pjId, decisiones): generan ids fuera y llaman al dominio
src/ui/creador/Creador.tsx        marco: cabecera, pestañas con estado (completa/pendiente), pie Anterior/Siguiente/Crear, panel resumen
src/ui/creador/PasoClase.tsx      rejilla de clases (emblema), detalle: dado, salvaciones, habilidades a elegir, rasgos nivel 1, elecciones nivel 1, subclase si nivel 1
src/ui/creador/PasoOrigen.tsx     trasfondo (reparto 2024, dote de origen) + especie/raza (agrupada por padre), habilidades a elegir
src/ui/creador/PasoCaracteristicas.tsx  estándar / compra por puntos / manual; muestra base + bonos = total y mod
src/ui/creador/PasoConjuros.tsx   trucos y conjuros de la lista de la clase, con contador y filtro por nivel/escuela
src/ui/creador/PasoEquipo.tsx     líneas del manual con (a)/(b), añadir del compendio, oro inicial
src/ui/creador/PasoResumen.tsx    hoja resultante (hoja()) + lista de pendientes; botón Crear
src/ui/creador/piezasCreador.tsx  Tarjeta elegible, ElegirN (chips con contador), Reparto de puntos, ListaCompendio con buscador
src/ui/creador/SubirNivel.tsx     diálogo de subida (pasos condicionales según Ganancia)
src/styles/creador.css
```

### 3.1 `progresion.ts`

```ts
interface Catalogo { clases: EntradaClase[]; dotes: EntradaDote[]; opciones: EntradaOpcion[]; conjuros: EntradaConjuro[]; razas; trasfondos; objetos }
catalogoDe(lista: EntradaCompendio[], edicion): Catalogo        // filtra por versión
interface EleccionDote { doteId: string; reparto?; habilidades? }
interface Ganancia {                // lo que da el nivel `nivel` de esa clase
  nivel: number; pvDado: number; pvFijo: number;               // fijo = dado/2+1 (nivel 1 de personaje: dado entero)
  rasgos: RasgoClase[];                                        // sin deSubclase ni mejora
  eligeSubclase: boolean; subclases: SubclaseCompendio[];
  rasgosSubclase: RasgoClase[];                                // si ya tiene subclase
  mejora: boolean;                                             // elige dote (ASI incluida)
  elecciones: { eleccion: EleccionClase; nuevas: number; deSubclase?: boolean }[];   // porNivel(n) − porNivel(n−1)
  conjuros: { trucos: number; conjuros: number; nivelMax: number; modo: 'preparados'|'conocidos'|'libro'|'lista' } | null;  // cuántos NUEVOS
}
interface DecisionesNivel {
  pv?: number;                         // tirada; sin él, fijo
  subclaseId?: string;
  mejora?: EleccionDote;
  elecciones?: Record<string /*nombre elección*/, { nombre: string; dote?: EleccionDote }[]>;
  conjuros?: string[];                 // ids del compendio
  habilidades?: Habilidad[];           // solo nivel 1 de la primera clase
}
gananciaDeNivel(cat, clase, nivel, p?: Personaje): Ganancia
faltaEnNivel(g: Ganancia, d: DecisionesNivel, cat): string[]          // mensajes en español; vacío = completo
aplicarNivel(p, cat, clase, nivel, d, ids: () => string, opciones?: {primerNivelPj?: boolean}): Personaje   // puro
```
Ids de origen (para no duplicar y poder deshacer): rasgo de clase `clase:<slug-ingles>-<ed>:<slug-nombre>` (usar el `id` de la
entrada + `:` + slug); subclase: `idRasgoSubclase`; opción elegida: `compendioId` de la opción/dote; mejora:
el rasgo se llama «Mejora de característica (nivel N)» o el nombre de la dote.
`aplicarNivel` NO sube `p.clases[i].nivel` más de uno; busca la clase por `claseDelCompendio`; si no está, la añade (multiclase).
PV: `pvMax += pv ?? pvFijo` + `modificador(p.con)`; `pvActual += lo mismo`.

### 3.2 `creador.ts`

```ts
type Metodo = 'estandar' | 'puntos' | 'manual';
interface Borrador {
  nombre: string; color: string; imagenUrl?: string;
  claseId?: string; nivel1: DecisionesNivel;
  razaId?: string; raza?: Eleccion;
  trasfondoId?: string; trasfondo?: Eleccion; doteOrigen?: Eleccion;    // 2024: dote del trasfondo
  metodo: Metodo; base: Record<Caracteristica, number>;
  equipo: { compendioId: string; cantidad: number }[]; monedasPo?: number;
}
borradorVacio(e): Borrador
ESTANDAR = [15,14,13,12,10,8]; costePuntos(v) (8→0 … 13→5, 14→7, 15→9), PUNTOS = 27
type Paso = 'clase'|'origen'|'caracteristicas'|'conjuros'|'equipo'|'resumen'
pendientes(b, cat, edicion): Record<Paso, string[]>
construirPersonaje(e, b, cat, ids): { personaje: Personaje; objetos: EntradaObjeto[] }   // lanza Error con el primer pendiente
crearPersonajeGuiado(e, b, cat, { id, ids, actor }): Estado      // añade personaje (id fijado fuera) + anadirEntrada de cada objeto + ajustarUsosPorNivel
```
Orden de construcción: `personajeVacio` → nombre/color → base → clase (clases:[{clase: nombre, nivel: 0}]) → raza
(`rasgoDeEntrada`, fija raza/velocidad/tamaño) → trasfondo (+ dote de origen 2024 si `dote.id`) → `aplicarNivel(…,1)` →
`competencias.salvaciones = clase.salvaciones`, `competencias.habilidades = nivel1.habilidades` → `pvActual = hoja().pvMax.total`.
Habilidades duplicadas entre clase/raza/trasfondo: `pendientes` avisa (no bloquea en 2014: «elige otra»; sí bloquea repetir dentro de la misma lista).

### 3.3 UI

- `Creador.tsx`: `section.panel.editor.creador` a pantalla casi completa. Columna izquierda: pestañas verticales tipo
  marcapáginas (placa de esquina cortada, sello ✓ dorado si completa, punto ámbar con nº de pendientes). Centro: paso.
  Derecha (380px): «Así queda la hoja» en vivo (usar `construirPersonaje` en try/catch con versión tolerante
  `vistaPrevia(b)` que ignora pendientes).
- Borrador en `useState` + guardado en `sessionStorage` (`cofre:creador:<campaña>`) para no perderlo al cerrar; botón «Empezar de cero».
- Pie: «Anterior», «Siguiente», y «Crear personaje» solo activo sin pendientes (title con el primero).
- Entrada: `useEditorPersonaje().nuevo()` abre el Creador si `usa(estado,'creador')`; dentro, enlace «Crear a mano» → editor antiguo.
- Subida: botón «Subir de nivel» en la cabecera de Individual (siempre, no solo con PX; con PX suficientes va destacado)
  y en EditorPersonaje. Diálogo con pasos solo si hay algo que decidir: Clase (si multiclase o varias) → PV (fijo / tirar con
  la bandeja `lanzarDados` / a mano) → Subclase → Mejora o dote → Opciones → Conjuros → Resumen «Ganas: …».

## 4. Fases detalladas (criterio de hecho)

- **F1** `progresion.ts` + `progresion.test.ts`: guerrero 2024 nivel 1 da Fighting Style(elección ×1)/Second Wind/Weapon Mastery; nivel 3
  pide subclase; nivel 4 mejora; brujo 2014 nivel 2 da 2 invocaciones; mago 2024 nivel 1: 3 trucos + 4 conjuros nivelMax 1;
  aplicarNivel dos veces no duplica rasgos; PV fijo correcto; mejora +2 CON sube pvMax de la hoja por nivel.
- **F2** `creador.ts` + test: construir guerrero humano 2014 y maga elfa 2024 completos; pendientes por paso; compra por puntos.
- **F3** store: firmas `crearPersonajeGuiado(b: Borrador): string | null`, `subirNivel(pjId, claseId, d: DecisionesNivel): string | null`
  (permiso con `sinPermiso`, catálogo con `cargarCompendio()` ya resuelto → pasar el `Catalogo` como argumento desde la UI).
- **F4** UI creador. `npm run build` limpio (tsc estricto) + prueba en `dev-sin-nube`.
- **F5** UI subida.
- **F6** `HERRAMIENTAS` += `creador` (grupo personajes, porDefecto true) + `ASPECTO`; `novedades.ts` `2026-11-14f`; captura de prueba.
- **F7** importador: `scripts/5etools/clases.ts` exportar `equipoInicial` estructurado (5etools `startingEquipment.defaultData`,
  también 2024) → `PasoEquipo` con opciones A/B que crean objetos de verdad. Datos crudos en `fuentes/5etools/` (gitignored; comprobar que existe).
- **F8** crear a nivel N (encadenar `aplicarNivel` dentro del asistente), requisitos de multiclase (parsear `multiclase`),
  competencias reducidas al multiclasear, «bajar de nivel» (quitar por compendioId), conjuros de raza/subclase siempre preparados,
  sustituir rasgos que escalan («Extra Attack (2)» reemplaza a «Extra Attack»), idiomas y herramientas como datos (hoy son notas).

## 5. Huecos de datos conocidos (decidir al llegar, no bloquear)

- Equipo 2024 ausente; equipo 2014 solo texto → v1: mostrar texto + añadir del compendio a mano + oro.
- Idiomas/herramientas/competencia con armas y armaduras: no hay modelo en `Personaje` → v1: van en el texto del rasgo «Competencias de clase».
- Prerrequisitos de dotes: texto libre → v1: se muestran, no se validan.
- Rasgos de clase repetidos por escalado → v1: se añaden todos.
- Razas 2014 con subraza: agrupar en la UI por `padre`.
