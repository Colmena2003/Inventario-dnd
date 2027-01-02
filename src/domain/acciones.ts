// Cambios con nombre (docs/vtt/ANALISIS.md, A1.4). Cada cosa que alguien hace en la mesa es una acción: un objeto de
// datos con su tipo, lo que hace falta para repetirla y quién la hace. Se puede guardar en el navegador, mandar al
// servidor y repetir sobre otro estado (si otro jugador guardó antes) con el mismo resultado:
//   · los dados ya van tirados dentro de la acción (los planes de preparar/aplicar: uso.ts, descanso.ts, lanzamiento.ts…);
//   · los ids nuevos salen del id de la acción (conIdsDe), así que repetirla crea los mismos objetos y rasgos;
//   · lo que depende del compendio (crear con el asistente, subir de nivel, añadir una ficha) se calcula al hacerlo y
//     la acción lleva el resultado (`cambiar-ficha`), no el catálogo entero.
// `aplicarAccion` es el reductor: comprueba el permiso (`motivoAccion`) sobre el estado al que se aplica y llama a
// las reglas del dominio, que no cambian. Si la acción ya no vale, lanza un ErrorAccion con el motivo.

import { secuelas, soloLoSuyo } from './ajenas';
import type { PagoDote } from './pagosDote';
import { crearDePlano, infundir, infusionesAlDia, motivoCrear, motivoInfundir, quitarInfusion } from './infusiones';
import { cargarMunicion, gastarMunicion, motivoCargar, recogerMunicion } from './municion';
import { trasDanoConjuro } from './trasDanoConjuro';
import { gastoForma, nivelDruida, puedeCurarseEnForma, recargaForma, sincronizarFormas, transformar, usosForma, volverDeForma, type Incapacita } from './formaSalvaje';
import { sincronizarCirculos } from './circulosDruida';
import { ajustarMaximos } from './maximoCriatura';
import { soltarSecuelas } from './secuelas';
import { cambiarForma, motivoCambio, sincronizarPolimorfos } from './polimorfar';
import { cambiarPreferencias, motivoPreferencias, type Preferencias } from './preferencias';
import { aplicarCanje, cambiarConocidas, cambiarUsosForma, motivoCanje, motivoConocidas, motivoNoForma, pagaConForma, permitirCambioForma, usosQuedan, usosQueGasta, type CanjeForma } from './formasDruida';
import { crearCriatura, editarCriatura, eliminarCriatura, registrarEncuentro } from './bestiario';
import { cambiarImagenFicha, olvidarFicha, recuperarFicha, registrarEnBiblioteca, sincronizarBiblioteca } from './biblioteca';
import { acabarFuriaConPesada, acabarLoQueDepende, aplicarSalvacionMuerte, fijarSalvacionesMuerte, reaccionarPv, type PlanMuerte } from './automatizacion';
import { cambiarEstiloDados, QUIEN_DM, total, type EstiloDados, type Tirada } from './dados';
import { aprenderConjuros, gastarEspacio, gastarPacto, lanzarConjuro, prepararConjuro } from './conjuros';
import { rasgoDe } from './conjurosObjeto';
import { aplicarDanoConjuro, aplicarLanzamiento, type PlanDano, type PlanLanzamiento } from './lanzamiento';
import { ajustarUsosPorNivel, aplicarRasgo, cambiarEdicionYUsos, type PlanRasgo } from './rasgosAuto';
import { aplicarDescanso, gastarDadoGolpe, type PlanDescanso } from './descanso';
import { edicionDeActor, edicionPj, type Edicion } from './ediciones';
import { esTrucoDeArma } from './trucosArma';
import { condicionDe, reglaDe } from './condiciones';
import { cambiarHerramientas, usa, type SeleccionHerramientas } from './herramientas';
import {
  cambiarOcultaFicha, cambiarPrivada, nombreReservado, puedeVerContenido, puedeVerOculto, repararContenedores, vaciarBolsa, type QueHacerContenido,
} from './contenedores';
import { borrarHabilidad, colocarHabilidad, guardarHabilidad, usarHabilidad } from './habilidades';
import { deIdHabilidadObjeto } from './habilidadesObjeto';
import { aplicarUsoEntero, usarPoderObjeto } from './poderesObjeto';
import { cancelarPeticion, pedirObjeto, resolverPeticion } from './peticiones';
import { sumarCombate, sumarTirada, sumarUso } from './records';
import { motivoCrearDeLaNada, motivoSinPermiso, SOLO_DM_CREAR, type Rol } from './roles';
import { anotar, vaciarRegistro } from './registro';
import { cambiarCantidad, conCambiosObjeto, crearObjeto, editarObjeto, eliminarObjeto, validarObjeto } from './objetos';
import { cambiarPv, eliminarPersonaje, guardarPersonaje, validarPersonaje } from './personajes';
import {
  alternarSintonia, atrapado, cambiarSaciedad, comer, conIdsDe, moverObjeto, nuevoId, motivoMaldito, ordenarInventario, type Destino, type OrdenInventario,
} from './reglas';
import { aplicarMonedas, cambiarMonedasCampana, creaMonedas, type Bolsa, type Cambio, type ClaveMoneda } from './monedas';
import { acabarAl, aplicarEfecto, editarEfecto, pasarTiempo, quitarEfecto, terminarConcentracion, type PlanUso } from './uso';
import { colorAreaEfecto, resolverAreaEnTurno, type Plantilla } from './areasMesa';
import { moverAreaPisando } from './pisadas';
import { anotarEfecto, ataqueTirado, confirmarImpacto } from './efectosAtaque';
import { cambiarDatosCampana, type DatosCampana } from './campanas';
import { cambiarCondicionesActor, curarActor, danarActor, descansarCondiciones, esActor, fijarPvTemporalesActor, instancia, pasarTiempoCondiciones } from './actor';
import {
  anadirInstancias, editarInstancia, quitarInstancias, retirarDerrotadas, validarCamposInstancia, type CamposInstancia,
} from './encuentro';
import { aplicarSalvacionCondicion, conTurno } from './turnos';
import { trasFallar } from './golpesDeClase';
import { aplicarAlImpactar, conGolpeEspera, golpeTirado, motivoSalvarEfecto, salvarEfecto, trasAtacar, trasDanoArma } from './trasGolpe';
import { aplicar, descartar, deshacer, proponer, validarPeticion, type PeticionAplicacion } from './aplicar';
import { pedir, responder, validarPedida, type DatosPedida } from './pedidas';
import { usarLegendaria } from './monstruo';
import { sumarPx } from './dificultad';
import { aplicarLuz, edicionLuz, gastoEncender, motivoLuz, type ModoLuz } from './luzMano';
import { apuntarConjuroTurno, conjuroTurnoDe, cuentaGasto, gastar, gastarPorAtaque, gastarPorHabilidad, gastarMetaGratis, gastarPorObjeto, limpiarEconomia, moverse, darAtaques, hacerComunes, type ConArma, type Recurso } from './economia';
import { gastarAtajo } from './atajosTirada';
import { cogerMonedas, motivoAlcance, soltarMonedas, type SitioMapa } from './cosasMapa';
import { borrarDocumento, guardarDocumento, motivoBorrarDocumento, motivoDocumento, validarDocumento } from './diario';
import { avanzarReloj, fijarReloj } from './reloj';
import { reglasMesaDe, segundosDescanso } from './reglasMesa';
import { cambiarAutomatismo, type IdAutomatismo, type ModoAutomatismo } from './automatismos';
import { validarCalendario } from './calendario';
import { alCaer } from './alCaer';
import { ganarRecursos } from './ganaRecursos';
import { motivoCambiado, motivoDeshacer, restaurar, type CambioDeshacer } from './deshacer';
import { esAccionMesa, motivoAccionMesa, reducirMesa, type CuerpoAccionMesa } from './accionesMesa';
import { sincronizarDefensas } from './fichaCriatura';
import { esAccionAtlas, motivoAccionAtlas, reducirAtlas, type CuerpoAccionAtlas } from './accionesAtlas';
import { esAccionConocidos, motivoAccionConocidos, reducirConocidos, type CuerpoAccionConocidos } from './accionesConocidos';
import { esAccionTiendas, motivoAccionTiendas, reducirTiendas, type CuerpoAccionTiendas } from './accionesTiendas';
import { esAccionBiblioteca, motivoAccionBiblioteca, reducirBiblioteca, type CuerpoAccionBiblioteca } from './accionesBiblioteca';
import { esAccionCofres, motivoAccionCofres, reducirCofres, type CuerpoAccionCofres } from './accionesCofres';
import { esAccionInvestigacion, motivoAccionInvestigacion, reducirInvestigacion, type CuerpoAccionInvestigacion } from './accionesInvestigacion';
import { marcarPorTurno, resolverPorTurno, usarRecarga, type PorTurno } from './porTurno';
import { usarContrahechizo, usarReaccion, usarReaccionCriatura, type PlanContrahechizo } from './reacciones';
import { CAMPOS_OBJETO_LIMITADO, cambiarVisibilidad, tocaVisibilidad } from './visibilidad';
import {
  empezarCombate, motivoIniciativaJugador, pasarTurno, ponerIniciativa, quitarDeIniciativa, terminarCombate, validarPuestos,
} from './iniciativa';
import type {
  AspectoObjeto,
  Calendario, Criatura, DetalleCondicion, Documento, EntradaRegistro, Estado, FormaDeConjuro, FormaSalvaje, HabilidadPj, Instancia, Monedas, Objeto, Personaje, PlantillaEfecto, Propietario, PuestoIniciativa,
} from './tipos';
import { igualDatos } from './igual';

/** Quién hace la acción: su rol en la mesa, el nombre con el que firma y, con cuentas, su usuario. */
export interface Quien {
  rol: Rol | null;
  /** Nombre con el que firma: el del personaje, «DM» o el del espectador. */
  actor: string;
  /** Usuario anónimo de Supabase, si hay cuentas (el servidor no se fía de él: mira su sesión). */
  usuario?: string;
}

/** Datos de un personaje que cambian: `null` quita el campo. */
export type CamposPersonaje = { [K in keyof Personaje]?: Personaje[K] | null };

/**
 * Lo que cada acción lleva para poder repetirse. Ojo: ningún campo puede llamarse `id`, `fecha` ni `quien`, que son
 * los de la propia acción (se pisarían al crearla).
 */
export type CuerpoAccion =
  // ── Inventario ──
  | { tipo: 'mover-objeto'; objetoId: string; destino: Destino; cantidad?: number; desde?: Propietario }
  // Cargar unas flechas, virotes o balas: suman lo suyo y cada disparo gasta una (municion.ts)
  | { tipo: 'cargar-municion'; objetoId: string; si: boolean }
  /** Tras el combate, la mitad de lo disparado vuelve con él (o lo deja). */
  | { tipo: 'recoger-municion'; personajeId: string; dejar?: true }
  | { tipo: 'sintonizar'; objetoId: string; sustituir?: string }
  /** La luz de la mano desde el token (luzMano.ts): ponerla en la mano libre (encendida), encenderla, apagarla o guardarla. */
  | { tipo: 'luz-mano'; personajeId: string; objetoId: string; modo: ModoLuz; entrada?: EntradaRegistro; sinGasto?: true }
  | { tipo: 'crear-objeto'; objeto: Objeto }
  /** `campos` y `quitar`: solo lo que se ha tocado (objetos.ts, cambiosObjeto); sin ellos, `objeto` entero (las de antes). */
  /** Una infusión del artífice (infusiones.ts) en un objeto, o el objeto que hace uno de sus planos (`crea`); sin `habilidadId`, acaba la que tiene. */
  | { tipo: 'infundir'; personajeId: string; objetoId: string; habilidadId?: string; dano?: string; crea?: Objeto; entrada?: EntradaRegistro }
  | { tipo: 'editar-objeto'; objeto: Objeto; campos?: Partial<Objeto>; quitar?: (keyof Objeto)[] }
  | { tipo: 'eliminar-objeto'; objetoId: string; contenido?: QueHacerContenido }
  | { tipo: 'vaciar-bolsa'; bolsaId: string }
  | { tipo: 'bolsa-privada'; bolsaId: string; para: string | null }
  | { tipo: 'ocultar-ficha'; fichaId: string; objetoId?: string; para: string | null }
  /** A1.3 (visibilidad.ts): el DM oculta un objeto, lo deja sin identificar (con su aspecto) o a la vista de solo algunos. */
  | { tipo: 'visibilidad-objeto'; objetoId: string; acceso: 'ninguno' | 'limitado' | null; loVen: string[] | null; aspecto?: AspectoObjeto | null }
  /** El DM identifica un objeto: la party ve lo que es de verdad. */
  | { tipo: 'identificar-objeto'; objetoId: string }
  | { tipo: 'cantidad'; objetoId: string; cantidad: number }
  | { tipo: 'ordenar'; propietario: Propietario; orden: OrdenInventario; dentroDe?: string }
  | { tipo: 'usar-objeto'; plan: PlanUso; nombre: string; entrada?: EntradaRegistro; tirada?: Tirada }
  | { tipo: 'comer'; personajeId: string; objetoId: string }
  | { tipo: 'saciedad'; ids: string[]; delta: number }
  | { tipo: 'recuperar-ficha'; fichaId: string; propietario: Propietario; cantidad: number }
  | { tipo: 'olvidar-ficha'; fichaId: string }
  | { tipo: 'imagen-ficha'; fichaId: string; url?: string }
  // ── Peticiones ──
  | { tipo: 'pedir-objeto'; peticion: { id: string; objetoId: string; destino: Destino; cantidad: number; solicitante: string; autor: string } }
  | { tipo: 'resolver-peticion'; peticionId: string; aceptar: boolean }
  | { tipo: 'cancelar-peticion'; peticionId: string }
  // ── Monedas ──
  | { tipo: 'monedas'; cambios: Cambio[]; descripcion: string }
  /** Monedas en el suelo del mapa (cosasMapa.ts): se sacan de una bolsa y se dejan en una casilla, o se cogen de ella. */
  | { tipo: 'soltar-monedas'; bolsa: Bolsa; monedas: Monedas; sitio: SitioMapa; objetoId: string }
  | { tipo: 'coger-monedas'; objetoId: string; bolsa: Bolsa }
  // ── Ficha ──
  | { tipo: 'cambiar-ficha'; personajeId: string; nuevo?: Personaje; campos?: CamposPersonaje; objetos?: Objeto[]; ajustarUsos?: boolean; propio?: boolean }
  | { tipo: 'eliminar-personaje'; personajeId: string }
  | { tipo: 'imagen-personaje'; personajeId: string; url: string }
  | { tipo: 'condiciones'; personajeId: string; anadir?: string[]; quitar?: string[]; detalle?: DetalleCondicion }
  | { tipo: 'agotamiento'; personajeId: string; nivel: number }
  | { tipo: 'estilo-dados'; personajeId: string; estilo: EstiloDados }
  | { tipo: 'guardar-habilidad'; personajeId: string; habilidad: HabilidadPj; /** Solo estos campos (el editor): no pisa lo demás */ campos?: (keyof HabilidadPj)[] }
  | { tipo: 'borrar-habilidad'; personajeId: string; habilidadId: string }
  | { tipo: 'colocar-habilidad'; personajeId: string; habilidadId: string; destinoId: string; lado: 'antes' | 'despues' }
  | { tipo: 'usar-habilidad'; personajeId: string; habilidadId: string; delta: number }
  | { tipo: 'gastar-conjuro'; personajeId: string; habilidadId: string; con: { nivel: number; pacto?: boolean; ritual?: boolean; gratis?: boolean; dote?: PagoDote } }
  | { tipo: 'preparar-conjuro'; personajeId: string; habilidadId: string; si: boolean }
  | { tipo: 'aprender-conjuros'; personajeId: string; anadir: HabilidadPj[]; quitar: string[] }
  | { tipo: 'espacio'; personajeId: string; nivel: number; delta: 1 | -1 }
  | { tipo: 'dado-golpe'; personajeId: string; caras: number; delta: 1 | -1 }
  // ── Combate y vida ──
  // En estas y en `condiciones` y `agotamiento`, `personajeId` puede ser también una criatura en combate (actor.ts).
  // Con `tipoDano`, el daño pasa por sus resistencias, inmunidades y vulnerabilidades
  | { tipo: 'cambiar-pv'; personajeId: string; delta: number; tipoDano?: string; magico?: boolean }
  | { tipo: 'pv-temporales'; personajeId: string; n: number }
  | { tipo: 'aplicar-efecto'; ids: string[]; efecto: PlantillaEfecto & { id: string } }
  | { tipo: 'editar-efecto'; personajeId: string; efectoId: string; cambios: PlantillaEfecto }
  | { tipo: 'quitar-efecto'; personajeId: string; efectoId: string }
  /** Mueve el área que un conjuro ha dejado en el mapa (areasMesa.ts): la de quien lo lanza. */
  | { tipo: 'mover-area'; actorId: string; efectoId: string; plantilla: Plantilla }
  /** Cambia el color de un área que se queda en el mapa (areasMesa.ts). */
  | { tipo: 'color-area'; actorId: string; efectoId: string; color: string }
  | { tipo: 'terminar-concentracion'; personajeId: string }
  | { tipo: 'pasar-tiempo'; segundos: number }
  // El DM pone el reloj de la campaña en un día y una hora (reloj.ts)
  | { tipo: 'fijar-reloj'; dia: number; hora: number; minuto?: number }
  | { tipo: 'descansar'; plan: PlanDescanso; tiradas?: { tirada: Tirada; entrada: EntradaRegistro }[] }
  // `sinGasto`: con «pedir confirmación» (A5.7), quien lo usa ha dicho que no gasta su acción
  | { tipo: 'usar-rasgo'; plan: PlanRasgo; entrada: EntradaRegistro; sinGasto?: true }
  /**
   * Forma salvaje (formaSalvaje.ts): se transforma en la bestia de `forma` (copiada del compendio al pulsar) o, con
   * `forma: null`, vuelve a su forma. Gasta un uso del rasgo y, en combate, su acción o su adicional.
   */
  | { tipo: 'forma-salvaje'; personajeId: string; habilidadId: string; forma: Omit<FormaSalvaje, 'pvPropio' | 'pvMax'> | null; entrada?: EntradaRegistro; sinGasto?: true }
  /** [2014] Combat Wild Shape (Luna): transformado, gasta un espacio y recupera `tirada` (1d8 por nivel). Su adicional. */
  | { tipo: 'forma-canje'; personajeId: string; canje: CanjeForma; entrada?: EntradaRegistro }
  | { tipo: 'forma-curar'; personajeId: string; nivel: number; pacto?: true; tirada: Tirada; entrada?: EntradaRegistro; sinGasto?: true }
  /** [2024] Sus formas conocidas de Forma salvaje: las claves del compendio de criaturas (formasDruida.ts). */
  // `extra` y `ocultas`: las que se añade o se quita a mano. `libre`: sin el cupo ni el cambio por descanso largo (el Máster lo permite)
  | ({ tipo: 'preferencias-pj'; personajeId: string } & Preferencias)
  | { tipo: 'formas-conocidas'; personajeId: string; claves: string[]; extra?: string[]; ocultas?: string[]; libre?: true; entrada?: EntradaRegistro }
  /** Otra forma con el conjuro que ya mantiene (Cambio de forma, Formas animales): una acción (polimorfar.ts). */
  | { tipo: 'cambiar-forma'; lanzadorId: string; formas: Record<string, FormaDeConjuro>; entrada?: EntradaRegistro; sinGasto?: true }
  | { tipo: 'lanzar-hechizo'; plan: PlanLanzamiento; entrada?: EntradaRegistro; sinGasto?: true }
  | { tipo: 'dano-conjuro'; entradaId: string; personajeId?: string; entradas: EntradaRegistro[]; plan: PlanDano }
  | { tipo: 'salvacion-muerte'; plan: PlanMuerte }
  | { tipo: 'marcar-muerte'; personajeId: string; cambio: { exitos?: number; fallos?: number } }
  // ── Registro y récords ──
  | { tipo: 'anotar'; entrada: EntradaRegistro }
  // `regla`: la tira la app por una regla (la salvación de concentración del herido), no quien pulsa
  | { tipo: 'anotar-tirada'; entrada: EntradaRegistro; tirada: Tirada; objeto?: string; rasgo?: string; regla?: boolean }
  | { tipo: 'confirmar-impacto'; entrada: EntradaRegistro; atacante?: string }
  // Quien ataca le pide la salvación de un efecto de su golpe (Topple) al objetivo (trasGolpe.ts)
  | { tipo: 'salvar-efecto'; ataqueId: string; efectoId: string; /** Su daño, ya tirado. */ dano?: Tirada }
  | { tipo: 'vaciar-registro' }
  | { tipo: 'reiniciar-records'; de?: string }
  // ── Bestiario ──
  | { tipo: 'crear-criatura'; datos: Omit<Criatura, 'id' | 'creada' | 'actualizada'> }
  | { tipo: 'editar-criatura'; criaturaId: string; datos: Omit<Criatura, 'id' | 'creada' | 'actualizada'> }
  | { tipo: 'eliminar-criatura'; criaturaId: string }
  | { tipo: 'encuentro'; criaturaId: string; abatida: boolean }
  // ── Criaturas en combate (encuentro.ts; solo el DM) ──
  | { tipo: 'crear-instancias'; instancias: Instancia[] }
  | { tipo: 'quitar-instancias'; ids: string[] }
  | { tipo: 'editar-instancia'; instanciaId: string; campos: CamposInstancia }
  | { tipo: 'retirar-derrotadas' }
  | { tipo: 'legendaria'; instanciaId: string; delta: 1 | -1 }
  // ── El diario (diario.ts; solo el DM) ──
  | { tipo: 'guardar-documento'; documento: Documento }
  | { tipo: 'borrar-documento'; documentoId: string }
  // ── Economía de acción (economia.ts) ──
  | { tipo: 'gastar'; actorId: string; recurso: Recurso; gastado: boolean }
  // Atacar con un arma en combate: el primer ataque del turno gasta la acción de Atacar (economia.ts, gastarPorAtaque)
  | { tipo: 'atacar-arma'; personajeId: string; nombre: string; con?: ConArma }
  // Una reacción del catálogo (reacciones.ts): la gasta, con su espacio y su efecto, y lo anota
  | { tipo: 'usar-reaccion'; personajeId: string; habilidadId: string; entrada: EntradaRegistro; efectoId: string }
  /** A2.9: Contrahechizo contra el conjuro de la entrada `entradaId`, ya resuelto (reacciones.ts, prepararContrahechizo). */
  | { tipo: 'contrahechizo'; personajeId: string; habilidadId: string; entradaId: string; plan: PlanContrahechizo }
  /** Una criatura en combate usa una reacción de su bloque (solo el DM). */
  | { tipo: 'reaccion-criatura'; instanciaId: string; habilidadId: string; /** El ataque al que responde (Parry). */ ataqueId?: string; /** Lo que ha salido en el dado que pide. */ dado?: number }
  /** A3.4 (porTurno.ts): resuelve lo de su turno (daño continuo, regeneración, recarga) con la tirada ya hecha. */
  | { tipo: 'resolver-turno'; actorId: string; clave: string; tirada: Tirada | null; aplicar: boolean }
  /** Resuelve el área en la que empieza su turno: con su tarjeta (salvación y daño) o «sin efecto». */
  | { tipo: 'area-en-turno'; actorId: string; clave: string; entrada?: EntradaRegistro; suelo?: 'todos' | null }
  /** La criatura ha usado una acción que se recarga con el d6. */
  | { tipo: 'usar-recarga'; instanciaId: string; habilidadId: string }
  /** El DM marca a mano lo que le pasa a una criatura en cada turno. */
  | { tipo: 'marcar-por-turno'; instanciaId: string; lista: PorTurno[] }
  /** El DM anuncia que una criatura lanza un conjuro: sale su tarjeta y, a quien pueda, el Contrahechizo. */
  | { tipo: 'anunciar-conjuro'; instanciaId: string; nombre: string; nivel: number }
  | { tipo: 'moverse'; actorId: string; pies: number }
  // PX al acabar el encuentro (dificultad.ts): cuántos a cada uno
  | { tipo: 'repartir-px'; porPersonaje: Record<string, number> }
  // ── Iniciativa y turnos (iniciativa.ts) ──
  // Los puestos llevan la iniciativa ya tirada. Un jugador tira o fija la de sus personajes; el DM, la de cualquiera
  // `siFalta`: solo si aún no la tienen (el primer «Tirar»: un doble clic o una reconexión no la tira dos veces)
  | { tipo: 'iniciativa'; puestos: PuestoIniciativa[]; siFalta?: boolean }
  | { tipo: 'quitar-de-iniciativa'; ids: string[] }
  | { tipo: 'empezar-combate' }
  // `desde`: de quién era el turno, para no pasarlo dos veces si otro ya lo ha pasado
  | { tipo: 'cambiar-turno'; dir: 1 | -1; desde: string | null }
  | { tipo: 'terminar-turno'; actorId: string }
  | { tipo: 'terminar-combate' }
  // La salvación que repite una condición al inicio o al final del turno (turnos.ts), ya tirada. `turno`: el
  // `turnoDesde` del turno en que se tira. Con `entrada` y `tirada`, se anota (la de una criatura escondida, no)
  // ── Aplicar desde el registro (aplicar.ts): el DM aplica y deshace; un jugador propone ──
  // `entradaId`: la entrada del registro que la anota (la de la propuesta, si se confirma una)
  | { tipo: 'aplicar-dano'; entradaId: string; peticion?: PeticionAplicacion }
  | { tipo: 'proponer-aplicacion'; entradaId: string; peticion: PeticionAplicacion }
  | { tipo: 'deshacer-aplicacion'; entradaId: string }
  | { tipo: 'descartar-aplicacion'; entradaId: string }
  // ── Tiradas pedidas por el DM (pedidas.ts) ──
  | { tipo: 'pedir-tirada'; entradaId: string; datos: DatosPedida }
  // La tirada ya hecha con la hoja de ese personaje
  | { tipo: 'responder-tirada'; entradaId: string; personajeId: string; tirada: Tirada }
  | { tipo: 'salvar-condicion'; actorId: string; clave: string; exito: boolean; turno?: number; entrada?: EntradaRegistro; tirada?: Tirada; /** El daño que recibe al fallarla (Asesino fantasmal). */ dano?: Tirada }
  // ── Campaña (solo el DM) ──
  | { tipo: 'edicion'; edicion: Edicion }
  | { tipo: 'monedas-campana'; activas: ClaveMoneda[] }
  | { tipo: 'datos-campana'; datos: DatosCampana }
  | { tipo: 'portada'; url?: string }
  | { tipo: 'herramientas'; seleccion: SeleccionHerramientas }
  | { tipo: 'automatismo'; cual: IdAutomatismo; si?: boolean; modo?: ModoAutomatismo }
  | { tipo: 'calendario'; calendario: Calendario }
  // ── Deshacer y rehacer lo propio (deshacer.ts, A5.5) ──
  // `cambios`: la huella de la acción que se deshace (al revés, si se rehace); `entrada`: su nota en el registro
  | { tipo: 'deshacer'; cambios: CambioDeshacer[]; entrada: EntradaRegistro }
  // ── El tablero (Listado B): en su propio archivo, accionesMesa.ts ──
  | CuerpoAccionMesa
  // ── El Atlas (herramienta atlas): en su propio archivo, accionesAtlas.ts ──
  | CuerpoAccionAtlas
  // ── El registro de PNJ de la party (C-5): en su propio archivo, accionesConocidos.ts ──
  | CuerpoAccionConocidos
  // ── El tablero de investigación (C2): en su propio archivo, accionesInvestigacion.ts ──
  | CuerpoAccionInvestigacion
  // ── Tiendas y trueque (C-7): accionesTiendas.ts ──
  | CuerpoAccionTiendas
  // ── La biblioteca del Máster (carpetas, etiquetas, en lote): accionesBiblioteca.ts ──
  | CuerpoAccionBiblioteca
  // ── Los cofres de botín: accionesCofres.ts ──
  | CuerpoAccionCofres;

export type TipoAccion = CuerpoAccion['tipo'];

// Ningún cuerpo puede llevar `id`, `fecha` ni `quien`: `accion()` los pisaría con los de la acción (ya pasó una vez).
// Si alguno los lleva, esta línea no compila.
type ChoqueConAccion = Extract<CuerpoAccion, { id: unknown } | { fecha: unknown } | { quien: unknown }>;
const sinChoques: [ChoqueConAccion] extends [never] ? true : never = true;
void sinChoques;

/** Una acción con nombre: lo que hace, quién y cuándo. Solo datos: se puede guardar como JSON. */
export type Accion = CuerpoAccion & { id: string; fecha: number; quien: Quien };

/** Una acción que ya no vale. `permiso`: no la deja hacer el rol de quien la hizo (no es un choque con otro jugador). */
export class ErrorAccion extends Error {
  constructor(motivo: string, readonly permiso = false) {
    super(motivo);
    this.name = 'ErrorAccion';
  }
}

/** Crea una acción con id y fecha. */
export function accion(cuerpo: CuerpoAccion, quien: Quien, ahora = Date.now()): Accion {
  return { ...cuerpo, id: crypto.randomUUID(), fecha: ahora, quien } as Accion;
}

// ── Permisos ──────────────────────────────────────────────────

export const ESPECTADOR = 'Modo espectador: solo puedes mirar';
export const SIN_ROL = 'Elige quién eres para poder cambiar cosas';

/** Lo que solo hace el DM, con el motivo para los demás. */
const SOLO_DM: Partial<Record<TipoAccion, string>> = {
  edicion: 'Solo el DM cambia las reglas de la partida',
  'monedas-campana': 'Solo el DM decide qué monedas hay en la campaña',
  'datos-campana': 'Solo el DM cambia los datos de la campaña',
  portada: 'Solo el DM cambia la portada de la campaña',
  herramientas: 'Solo el DM elige las herramientas de la campaña',
  automatismo: 'Solo el DM decide qué hace la app sola',
  calendario: 'Solo el DM elige el calendario de la campaña',
  'vaciar-registro': 'Solo el DM vacía el registro de toda la party',
  'crear-instancias': 'Solo el DM mete criaturas en el combate',
  'quitar-instancias': 'Solo el DM saca criaturas del combate',
  'editar-instancia': 'Solo el DM cambia las criaturas del combate',
  'retirar-derrotadas': 'Solo el DM saca criaturas del combate',
  legendaria: 'Solo el DM lleva las acciones legendarias',
  'repartir-px': 'Solo el DM reparte los PX',
  'fijar-reloj': 'Solo el DM cambia el día y la hora de la campaña',
  'quitar-de-iniciativa': 'Solo el DM cambia el orden de iniciativa',
  'empezar-combate': 'Solo el DM empieza el combate',
  'cambiar-turno': 'Solo el DM pasa los turnos de los demás',
  'terminar-combate': 'Solo el DM termina el combate',
  'aplicar-dano': 'Solo el DM aplica el daño: propónselo',
  'deshacer-aplicacion': 'Solo el DM deshace lo aplicado',
  'visibilidad-objeto': 'Solo el DM decide quién ve un objeto',
  'reaccion-criatura': 'Las criaturas las lleva el DM',
  'usar-recarga': 'Las criaturas las lleva el DM',
  'marcar-por-turno': 'Las criaturas las lleva el DM',
  'anunciar-conjuro': 'Las criaturas las lleva el DM',
  'identificar-objeto': 'Solo el DM identifica los objetos',
  // D1: lo que no sale de ningún sitio lo crea el Máster (roles.ts)
  'recuperar-ficha': SOLO_DM_CREAR,
};

const objeto = (e: Estado, id: string) => e.objetos.find((o) => o.id === id);
const personaje = (e: Estado, id: string) => e.personajes.find((p) => p.id === id);
const esDm = (rol: Rol | null) => rol?.tipo === 'dm';

/** Tirar o confirmar por alguien: por su personaje (o cualquiera, el DM); como DM, solo el DM. */
function motivoPorQuien(e: Estado, rol: Rol | null, quien: string | undefined, soloDm: string): string | null {
  if (quien === QUIEN_DM || !quien) return esDm(rol) ? null : soloDm;
  return motivoSinPermiso(e, rol, { personajeId: quien });
}

/**
 * Por qué quien hace la acción no puede hacerla sobre este estado (null si puede). Es la misma regla para la pantalla
 * (que la pregunta antes de mandar nada) y para el reductor (que la vuelve a mirar al repetirla sobre el estado nuevo).
 */
export function motivoAccion(e: Estado, a: CuerpoAccion & { quien: Quien }): string | null {
  const { rol } = a.quien;
  // Quien entra en la campaña puede crear su propio personaje aunque aún no haya dicho quién es
  if (a.tipo === 'cambiar-ficha' && a.nuevo && a.propio) return null;
  if (!rol) return SIN_ROL;
  if (rol.tipo === 'espectador') return ESPECTADOR;
  if (esAccionMesa(a)) return motivoAccionMesa(e, a, rol);
  if (esAccionAtlas(a)) return motivoAccionAtlas(e, a, rol);
  if (esAccionConocidos(a)) return motivoAccionConocidos(e, a, rol);
  if (esAccionTiendas(a)) return motivoAccionTiendas(e, a, rol);
  if (esAccionBiblioteca(a)) return motivoAccionBiblioteca(e, a, rol);
  if (esAccionCofres(a)) return motivoAccionCofres(e, a, rol);
  if (esAccionInvestigacion(a)) return motivoAccionInvestigacion(e, a, rol);
  const soloDm = SOLO_DM[a.tipo];
  if (soloDm) return esDm(rol) ? null : soloDm;
  const pj = (personajeId: string) => motivoSinPermiso(e, rol, { personajeId });
  const obj = (id: string) => { const o = objeto(e, id); return o ? motivoSinPermiso(e, rol, { objeto: o }) : null; };
  switch (a.tipo) {
    case 'mover-objeto': {
      const m = obj(a.objetoId);
      if (m || rol.tipo !== 'jugador') return m;
      // Del suelo se coge, y en él se deja, lo que se tiene al lado (cosasMapa.ts)
      for (const p of [objeto(e, a.objetoId)?.propietario, a.destino.propietario]) {
        const lejos = p?.tipo === 'suelo' ? motivoAlcance(e, rol.personajeId, p) : null;
        if (lejos) return lejos;
      }
      return null;
    }
    case 'sintonizar': case 'cargar-municion': case 'cantidad': case 'eliminar-objeto':
      return obj(a.objetoId);
    case 'recoger-municion': return pj(a.personajeId);
    case 'infundir': {
      const m = pj(a.personajeId) ?? obj(a.objetoId);
      const p = e.personajes.find((x) => x.id === a.personajeId);
      if (m || !a.habilidadId) return m;
      const h = p?.habilidades?.find((x) => x.id === a.habilidadId);
      return !p ? 'Ese personaje ya no está' : a.crea ? motivoCrear(e, p, h, esDm(rol)) : motivoInfundir(e, p, h, a.objetoId, esDm(rol), a.dano);
    }
    case 'luz-mano': {
      const m = pj(a.personajeId) ?? obj(a.objetoId);
      return m ?? motivoLuz(e, a.personajeId, a.objetoId, a.modo);
    }
    case 'vaciar-bolsa': case 'bolsa-privada':
      return obj(a.bolsaId);
    case 'editar-objeto':
      return obj(a.objeto.id);
    case 'ocultar-ficha':
      return a.objetoId ? obj(a.objetoId) : null;
    case 'usar-objeto':
      return obj(a.plan.objetoId);
    case 'comer':
      return pj(a.personajeId) ?? obj(a.objetoId);
    case 'ordenar':
      return a.propietario.tipo === 'personaje' ? pj(a.propietario.id) : null;
    case 'pedir-objeto':
      return rol.tipo === 'jugador' ? null : 'Solo un jugador pide objetos';
    // El diario: el DM, todo; un jugador, sus notas (diario.ts)
    case 'guardar-documento':
      return motivoDocumento(e, rol, a.documento);
    case 'borrar-documento':
      return motivoBorrarDocumento(e, rol, a.documentoId);
    case 'resolver-peticion': {
      const p = (e.peticiones ?? []).find((x) => x.id === a.peticionId);
      return p ? pj(p.dueno) : null;
    }
    case 'monedas': {
      // Añadir monedas que no salen de ningún sitio, solo el Máster (D1)
      if (rol.tipo !== 'dm' && creaMonedas(a.cambios)) return motivoCrearDeLaNada(rol);
      // Se puede dar a cualquiera y sacar del tesoro común, pero no sacar monedas de otro personaje (de ninguna bolsa)
      for (const c of a.cambios) {
        if (c.bolsa === 'tesoro' || !Object.values(c.delta).some((n) => n < 0)) continue;
        const m = pj(c.bolsa.personajeId);
        if (m) return m;
      }
      return null;
    }
    case 'soltar-monedas': {
      const m = a.bolsa === 'tesoro' ? null : pj(a.bolsa.personajeId);
      return m ?? (rol.tipo === 'jugador' ? motivoAlcance(e, rol.personajeId, a.sitio) : null);
    }
    case 'coger-monedas': {
      // Las puede dar a cualquiera, como las de la bolsa común; en combate, con ellas al lado
      const m = obj(a.objetoId);
      const p = objeto(e, a.objetoId)?.propietario;
      return m ?? (rol.tipo === 'jugador' && p?.tipo === 'suelo' ? motivoAlcance(e, rol.personajeId, p) : null);
    }
    case 'cambiar-ficha':
      // Crear un personaje (para otro jugador o para uno mismo) lo puede cualquiera que juegue
      return a.nuevo ? null : pj(a.personajeId);
    case 'condiciones': case 'agotamiento':
      // A una criatura en combate se las pone cualquiera que juegue (el conjuro de un jugador la paraliza), como el daño
      return instancia(e, a.personajeId) ? null : pj(a.personajeId);
    case 'eliminar-personaje': case 'imagen-personaje': case 'estilo-dados':
    case 'guardar-habilidad': case 'borrar-habilidad': case 'colocar-habilidad': case 'usar-habilidad': case 'gastar-conjuro':
    case 'preparar-conjuro': case 'aprender-conjuros': case 'espacio': case 'dado-golpe': case 'marcar-muerte':
      return pj(a.personajeId);
    case 'salvacion-muerte':
      return pj(a.plan.personajeId);
    case 'usar-rasgo':
      return pj(a.plan.personajeId);
    case 'forma-salvaje': {
      const m = pj(a.personajeId);
      const p = e.personajes.find((x) => x.id === a.personajeId);
      if (m) return m;
      // La de un conjuro (Polimorfar) no se deja con Forma salvaje: se acaba con el conjuro
      if (p?.forma?.conjuro) return `${p.forma.conjuro.nombre} lo ha convertido en ${p.forma.ficha.nombre}: vuelve al acabarse el conjuro`;
      if (!a.forma) return null;
      return p ? motivoNoForma(e, p, a.habilidadId, a.forma) : 'Ese personaje ya no está';
    }
    case 'forma-canje': {
      const m = pj(a.personajeId);
      if (m) return m;
      const p = e.personajes.find((x) => x.id === a.personajeId);
      return p ? motivoCanje(e, p, a.canje) : 'Ese personaje ya no está';
    }
    case 'forma-curar': {
      const m = pj(a.personajeId);
      const p = e.personajes.find((x) => x.id === a.personajeId);
      if (m) return m;
      if (!p || !puedeCurarseEnForma(p)) return 'Solo un druida del Círculo de la Luna (2014) transformado se cura así';
      // [5e] 1d8 por nivel del espacio, sin modificador
      const d = a.tirada.dados;
      if (a.tirada.quien !== p.id || d.length !== a.nivel || d.some((x) => x.tipo !== 'd8') || a.tirada.modificador) return 'La tirada no es la de ese espacio';
      return null;
    }
    case 'preferencias-pj': return pj(a.personajeId) ?? (personaje(e, a.personajeId) ? motivoPreferencias(a) : 'Ese personaje ya no está');
    case 'formas-conocidas': {
      const m = pj(a.personajeId);
      const p = e.personajes.find((x) => x.id === a.personajeId);
      return m ?? (!p ? 'Ese personaje ya no está' : a.libre ? null : motivoConocidas(p, a.claves, null));
    }
    case 'mover-area': case 'color-area':
      // La de un personaje, su jugador (o el DM); la de una criatura, el DM
      return instancia(e, a.actorId) ? (esDm(rol) ? null : 'Las criaturas las lleva el DM') : pj(a.actorId);
    case 'cambiar-forma': return pj(a.lanzadorId) ?? motivoCambio(e, a.lanzadorId, a.formas);
    case 'lanzar-hechizo':
      // Basta con poder manejar a quien lanza: el conjuro sí cambia a sus objetivos, aunque sean de otro jugador
      return pj(a.plan.lanzadorId);
    case 'dano-conjuro':
      return a.personajeId ? pj(a.personajeId) : null;
    case 'descansar':
      // Cada uno gasta solo los dados de golpe de los personajes que maneja
      return a.plan.curas.map((c) => pj(c.personajeId)).find(Boolean) ?? null;
    case 'anotar-tirada':
      return a.regla ? null : motivoPorQuien(e, rol, a.tirada.quien, 'Solo el DM tira como DM');
    case 'confirmar-impacto':
      return motivoPorQuien(e, rol, a.atacante, 'Solo el DM decide este ataque');
    case 'salvar-efecto':
      return motivoPorQuien(e, rol, e.registro?.find((x) => x.id === a.ataqueId)?.quien, 'Solo el DM decide este ataque');
    case 'iniciativa': {
      if (esDm(rol)) return null;
      if (a.puestos.some((p) => p.tipo !== 'personaje' || instancia(e, p.id))) return 'Solo el DM tira la iniciativa de las criaturas';
      const m = a.puestos.map((p) => pj(p.id)).find(Boolean);
      if (m) return m;
      // Lo que sumó o restó el Máster no lo quita el jugador al corregir la suya
      for (const p of a.puestos) {
        const ya = e.encuentro?.orden.find((x) => x.id === p.id)?.detalle?.ajustes ?? [];
        const ahora = p.detalle?.ajustes ?? [];
        if (ya.some((x) => !ahora.some((y) => y.motivo === x.motivo && y.valor === x.valor))) return 'Los ajustes que puso el Máster solo los quita el Máster';
      }
      return motivoIniciativaJugador(e, a.puestos.map((p) => p.id));
    }
    case 'terminar-turno':
      return esDm(rol) ? null : pj(a.actorId);
    case 'usar-reaccion': case 'contrahechizo':
      return pj(a.personajeId);
    case 'resolver-turno': case 'area-en-turno':
      if (instancia(e, a.actorId)) return esDm(rol) ? null : 'Las criaturas las lleva el DM';
      return pj(a.actorId);
    case 'atacar-arma':
      return pj(a.personajeId);
    case 'gastar': case 'moverse':
      if (instancia(e, a.actorId)) return esDm(rol) ? null : 'Las criaturas las lleva el DM';
      return pj(a.actorId);
    // La salvación de concentración que se pide al jugador (A5.7): la puede pedir quien maneja a ese personaje
    case 'pedir-tirada':
      if (esDm(rol)) return null;
      return a.datos.concentracion && a.datos.a.length === 1 && !a.datos.oculta ? pj(a.datos.a[0]) : 'Solo el DM pide tiradas a la party';
    case 'responder-tirada': {
      if (esDm(rol)) return null;
      const x = (e.registro ?? []).find((y) => y.id === a.entradaId);
      if (x?.tipo === 'pedida' && x.oculta) return 'Esta tirada la hace el DM';
      return pj(a.personajeId);
    }
    case 'descartar-aplicacion': {
      if (esDm(rol)) return null;
      const ap = (e.registro ?? []).find((x) => x.id === a.entradaId);
      return ap?.quien && ap.quien !== QUIEN_DM ? pj(ap.quien) : 'Solo el DM o quien la propuso la descarta';
    }
    case 'salvar-condicion':
      // Las criaturas tiran sus salvaciones con el DM; cada personaje, su jugador
      if (instancia(e, a.actorId)) return esDm(rol) ? null : 'Solo el DM tira por las criaturas';
      return pj(a.actorId);
    // Deshacer: poder cambiar a mano todo lo que se restaura (los demás personajes, las criaturas, el reloj: el DM)
    case 'deshacer':
      return motivoDeshacer(e, rol, a.cambios);
    case 'reiniciar-records':
      if (!a.de || a.de === QUIEN_DM) return esDm(rol) ? null : a.de ? 'Solo el DM limpia sus récords' : 'Solo el DM limpia los récords de toda la party';
      return pj(a.de);
    default:
      // El resto lo puede cualquiera que juegue: daño y curación, efectos, el tiempo, el chat, el bestiario…
      return null;
  }
}

/** Apunta en su turno el conjuro lanzado (no las acciones de uno ya lanzado ni el equipo), si se lleva la cuenta de lo gastado. */
function apuntarLanzado(antes: Estado, e: Estado, plan: PlanLanzamiento, quiere: boolean): Estado {
  const p = antes.personajes.find((x) => x.id === plan.lanzadorId), h = p && rasgoDe(antes, p, plan.habilidadId);
  if (!h?.conjuro || h.conjuro.repite || h.conjuro.equipo || plan.conAccion || !cuentaGasto(e, plan.lanzadorId, quiere)) return e;
  return apuntarConjuroTurno(e, plan.lanzadorId, conjuroTurnoDe(h, h.conjuro.nivel > 0 ? plan.nivel : 0, !!plan.metamagia?.acelerado));
}

/**
 * Qué objetos puede retocar de paso quien hace la acción (ponerles ficha de biblioteca, ocultarlos con ella): todos, el DM; un
 * jugador, los que puede tocar y los que nacen con ella. Cambiar de paso uno de otro haría que el servidor la rechazara.
 */
const loSuyo = (antes: Estado, rol: Rol | null) => (esDm(rol) ? undefined : (o: Objeto) => !antes.objetos.some((x) => x.id === o.id) || !motivoSinPermiso(antes, rol, { objeto: o }));

// ── Reductor ──────────────────────────────────────────────────

/** Para los resultados de las reglas que devuelven { ok, estado } o { ok: false, motivo }. */
function resultado(r: { ok: true; estado: Estado } | { ok: false; motivo: string }): Estado {
  if (!r.ok) throw new ErrorAccion(r.motivo);
  return r.estado;
}

/** Junta los cambios de una ficha: los campos a `null` se quitan. */
export function conCampos(p: Personaje, campos: CamposPersonaje): Personaje {
  const r: Record<string, unknown> = { ...p };
  for (const [k, v] of Object.entries(campos)) {
    if (k === 'id') continue;
    if (v === null || v === undefined) delete r[k];
    else r[k] = v;
  }
  return r as unknown as Personaje;
}

/** Los campos que cambian de una ficha a otra (lo que guarda el editor: no pisa lo que otro haya cambiado mientras). */
export function camposCambiados(antes: Personaje, despues: Personaje): CamposPersonaje {
  const r: Record<string, unknown> = {};
  const a0 = antes as unknown as Record<string, unknown>;
  const d0 = despues as unknown as Record<string, unknown>;
  for (const k of new Set([...Object.keys(a0), ...Object.keys(d0)])) {
    if (k === 'id') continue;
    if (!igualDatos(a0[k], d0[k])) r[k] = d0[k] === undefined ? null : d0[k];
  }
  return r as CamposPersonaje;
}

type CambioFicha = Extract<CuerpoAccion, { tipo: 'cambiar-ficha' }>;

/**
 * Lo que una regla que depende del compendio le ha hecho a un personaje (crearlo, subirlo de nivel, añadirle una ficha):
 * sus campos cambiados (o el personaje entero, si es nuevo) y los objetos nuevos. Es lo que lleva `cambiar-ficha`.
 */
export function fichaCambiada(antes: Estado, despues: Estado, personajeId: string): Pick<CambioFicha, 'nuevo' | 'campos' | 'objetos'> {
  const a = personaje(antes, personajeId);
  const d = personaje(despues, personajeId);
  if (!d) throw new ErrorAccion('Ese personaje ya no existe');
  const ya = new Set(antes.objetos.map((o) => o.id));
  const objetos = despues.objetos.filter((o) => !ya.has(o.id));
  return { ...(a ? { campos: camposCambiados(a, d) } : { nuevo: d }), ...(objetos.length ? { objetos } : {}) };
}

const enTurnoDe = <T extends PlantillaEfecto>(ef: T, e: Estado): T => ({ ...ef, duracion: conTurno(ef.duracion, e) });

/** Aplica la acción sin las comprobaciones comunes. */
function reducir(e: Estado, a: Accion): Estado {
  if (esAccionMesa(a)) return reducirMesa(e, a);
  if (esAccionAtlas(a)) return reducirAtlas(e, a);
  if (esAccionConocidos(a)) return reducirConocidos(e, a);
  if (esAccionTiendas(a)) return reducirTiendas(e, a);
  if (esAccionBiblioteca(a)) return reducirBiblioteca(e, a);
  if (esAccionCofres(a)) return reducirCofres(e, a);
  if (esAccionInvestigacion(a)) return reducirInvestigacion(e, a);
  const actor = a.quien.actor;
  switch (a.tipo) {
    case 'mover-objeto': {
      // Si otro jugador ya lo ha movido, el movimiento se descarta: no se le quita a quien lo cogió
      if (a.desde && !igualDatos(objeto(e, a.objetoId)?.propietario, a.desde)) throw new ErrorAccion('Otro jugador lo ha movido antes');
      // Un jugador no junta lo que da con las pilas de otro personaje (no puede cambiar sus filas): llega aparte
      const rolM = a.quien.rol;
      return moverObjeto(e, a.objetoId, a.destino, actor, a.cantidad, rolM?.tipo === 'jugador' ? (x) => motivoSinPermiso(e, rolM, { objeto: x }) !== null : undefined);
    }
    case 'cargar-municion': {
      const motivo = motivoCargar(e, a.objetoId);
      if (motivo) throw new ErrorAccion(motivo);
      return cargarMunicion(e, a.objetoId, a.si);
    }
    case 'recoger-municion': return recogerMunicion(e, a.personajeId, a.dejar);
    case 'sintonizar': return resultado(alternarSintonia(e, a.objetoId, a.sustituir));
    case 'infundir': {
      const p = personaje(e, a.personajeId), h = p?.habilidades?.find((x) => x.id === a.habilidadId);
      if (a.habilidadId && (!p || !h)) throw new ErrorAccion('Esa infusión ya no está en la ficha');
      const mal = a.crea && validarObjeto(e, a.crea);
      if (mal) throw new ErrorAccion(mal);
      const x = p && h && a.crea ? registrarEnBiblioteca(crearDePlano(e, p, h, a.crea, a.fecha, actor), a.crea.id) : p && h ? infundir(e, p, h, a.objetoId, a.fecha, a.dano) : quitarInfusion(e, a.objetoId);
      return a.entrada ? anotar(x, a.entrada) : x;
    }
    case 'luz-mano': {
      const x = aplicarLuz(e, a.personajeId, a.objetoId, a.modo, actor);
      // [5e] Encenderla (también al ponerla) gasta la acción (2014) o la adicional (2024) en combate; apagarla, nada
      const enciende = a.modo === 'poner' || a.modo === 'encender';
      const g = enciende && cuentaGasto(x, a.personajeId, !a.sinGasto) ? gastar(x, a.personajeId, gastoEncender(edicionLuz(e, a.personajeId))) : x;
      return a.entrada ? anotar(g, a.entrada) : g;
    }
    case 'crear-objeto': case 'editar-objeto': {
      const antes = objeto(e, a.objeto.id);
      // Una edición con `campos` cambia solo eso, sobre el objeto como esté ahora: no pisa lo que otro haya hecho mientras
      // estaba abierto el editor (llevarse unas cuantas de la pila, cambiarlo de dueño…). Sin `campos`, el objeto entero
      const o = a.tipo === 'editar-objeto' && a.campos && antes ? conCambiosObjeto(antes, { campos: a.campos, quitar: a.quitar }) : a.objeto;
      const motivo = validarObjeto(e, o);
      if (motivo) throw new ErrorAccion(motivo);
      if (a.tipo === 'crear-objeto' && antes) return e; // ya creado (la acción repetida)
      // Quién ve un objeto lo decide el DM (A1.3); de uno sin identificar, un jugador solo cambia lo que ve de él
      if (!esDm(a.quien.rol)) {
        if (tocaVisibilidad(antes, o)) throw new ErrorAccion('Solo el DM decide quién ve un objeto y si está identificado', true);
        const campos = a.tipo === 'editar-objeto' ? a.campos : undefined;
        const quitar = a.tipo === 'editar-objeto' ? a.quitar : undefined;
        if (antes?.acceso === 'limitado' && (!campos || Object.keys(campos).some((k) => !CAMPOS_OBJETO_LIMITADO.includes(k)) || quitar?.length)) {
          throw new ErrorAccion('Aún no sabéis qué es: el DM tiene que identificarlo', true);
        }
      }
      if (a.tipo === 'editar-objeto') {
        if (!antes) throw new ErrorAccion('El objeto ya no existe');
        // Cualquiera puede maldecir lo suyo; levantar la maldición de algo ya equipado (atrapado) es cosa del DM
        if (!o.maldito && atrapado(antes) && !esDm(a.quien.rol)) throw new ErrorAccion('Solo el DM puede levantar la maldición de un objeto equipado', true);
      }
      const r = a.tipo === 'crear-objeto' ? crearObjeto(e, o, actor, o.id) : editarObjeto(e, o, actor);
      const conFicha = registrarEnBiblioteca(r, o.id);
      // Marcarlo oculto o visible en el editor cambia su ficha de la biblioteca
      const cambiaOculto = a.tipo === 'crear-objeto' ? !!o.ocultoPara : (antes?.ocultoPara ?? null) !== (o.ocultoPara ?? null);
      const fichaId = objeto(conFicha, o.id)?.fichaId;
      return cambiaOculto && fichaId ? cambiarOcultaFicha(conFicha, fichaId, o.ocultoPara ?? null, loSuyo(e, a.quien.rol)) : conFicha;
    }
    case 'eliminar-objeto': {
      const o = objeto(e, a.objetoId);
      if (atrapado(o)) throw new ErrorAccion(motivoMaldito(o!));
      return eliminarObjeto(e, a.objetoId, a.contenido);
    }
    case 'vaciar-bolsa': {
      const b = objeto(e, a.bolsaId);
      if (!b) throw new ErrorAccion('Esa bolsa ya no existe');
      if (!puedeVerContenido(e, actor, b)) throw new ErrorAccion(`Es privada: solo ${nombreReservado(e, b.privadaPara)} puede vaciarla`, true);
      return vaciarBolsa(e, a.bolsaId, actor);
    }
    case 'bolsa-privada': {
      const b = objeto(e, a.bolsaId);
      if (!b?.contenedor) throw new ErrorAccion('Esa bolsa ya no existe');
      if (!puedeVerContenido(e, actor, b)) throw new ErrorAccion(`Solo ${nombreReservado(e, b.privadaPara)} puede cambiar su privacidad`, true);
      return cambiarPrivada(e, a.bolsaId, a.para);
    }
    case 'ocultar-ficha': {
      const f = (e.biblioteca ?? []).find((x) => x.id === a.fichaId);
      if (!f) throw new ErrorAccion('Ese objeto no está en la biblioteca');
      if (!puedeVerOculto(e, actor, f.ocultaPara)) throw new ErrorAccion(`Solo ${nombreReservado(e, f.ocultaPara)} puede volver a mostrarlo`, true);
      return cambiarOcultaFicha(e, a.fichaId, a.para, loSuyo(e, a.quien.rol));
    }
    case 'visibilidad-objeto': case 'identificar-objeto': {
      const o = objeto(e, a.objetoId);
      if (!o) throw new ErrorAccion('Ese objeto ya no existe');
      if (a.tipo === 'identificar-objeto') {
        if (o.acceso !== 'limitado') return e;
        return cambiarVisibilidad(e, o.id, { acceso: null, loVen: o.loVen ?? null });
      }
      if (a.loVen?.some((id) => !personaje(e, id))) throw new ErrorAccion('Ese personaje ya no está en la party');
      return cambiarVisibilidad(e, o.id, { acceso: a.acceso, loVen: a.loVen, aspecto: a.aspecto });
    }
    case 'cantidad': return cambiarCantidad(e, a.objetoId, a.cantidad);
    case 'ordenar': return ordenarInventario(e, a.propietario, a.orden, a.dentroDe);
    case 'usar-objeto': {
      // En combate, usarlo gasta su acción (o su adicional, si lo dice su texto): se mira antes de gastarlo
      const x = gastarPorObjeto(aplicarUsoEntero(e, a.plan), a.plan.personajeId, objeto(e, a.plan.objetoId));
      // Sin dados que caigan también queda dicho en el registro
      if (!a.tirada || !a.entrada) return { ...(a.entrada ? anotar(x, a.entrada) : x), records: sumarUso(x.records, a.plan.personajeId, 'objeto', a.nombre) };
      const y = anotar(x, a.entrada);
      return { ...y, records: sumarTirada(y.records, a.tirada, { objeto: a.nombre }) };
    }
    case 'comer': {
      const nombre = objeto(e, a.objetoId)?.nombre ?? '';
      const r = resultado(comer(e, a.personajeId, a.objetoId, usa(e, 'hambre')));
      return { ...r, records: sumarUso(r.records, a.personajeId, 'objeto', nombre) };
    }
    case 'saciedad': return cambiarSaciedad(e, a.ids, a.delta);
    case 'recuperar-ficha': return resultado(recuperarFicha(e, a.fichaId, a.propietario, a.cantidad, actor));
    case 'olvidar-ficha': return resultado(olvidarFicha(e, a.fichaId));
    case 'imagen-ficha': return cambiarImagenFicha(e, a.fichaId, a.url);
    case 'pedir-objeto': return pedirObjeto(e, a.peticion);
    case 'resolver-peticion': return resolverPeticion(e, a.peticionId, a.aceptar, actor);
    case 'cancelar-peticion': return cancelarPeticion(e, a.peticionId);
    case 'monedas': return resultado(aplicarMonedas(e, a.cambios, actor, a.descripcion));
    case 'soltar-monedas': return resultado(soltarMonedas(e, a, actor));
    case 'coger-monedas': return resultado(cogerMonedas(e, a, actor));
    case 'cambiar-ficha': {
      let r = e;
      if (a.nuevo) {
        if (personaje(e, a.nuevo.id)) return e; // ya creado (la acción repetida)
        const motivo = validarPersonaje(e, a.nuevo);
        if (motivo) throw new ErrorAccion(motivo);
        r = guardarPersonaje(e, a.nuevo, true);
      } else if (a.campos) {
        const p = personaje(e, a.personajeId);
        if (!p) throw new ErrorAccion('Ese personaje ya no existe');
        const nuevo = conCampos(p, a.campos);
        const motivo = validarPersonaje(e, nuevo);
        if (motivo) throw new ErrorAccion(motivo);
        r = infusionesAlDia(guardarPersonaje(e, nuevo, false), p.id);
        // Al subir de nivel, las reservas que dependen de él (Imposición de manos…) se ponen al día
        if (a.ajustarUsos) r = ajustarUsosPorNivel(r, p.id);
      }
      if (a.objetos?.length) {
        const ya = new Set(r.objetos.map((o) => o.id));
        r = repararContenedores({ ...r, objetos: [...r.objetos, ...a.objetos.filter((o) => !ya.has(o.id))] });
      }
      return r;
    }
    // Lo que mantenía con concentración en otros acaba con él (la acción toca a otros: tablas_tocan_otros, SQL 28)
    case 'eliminar-personaje': {
      const sin = eliminarPersonaje(terminarConcentracion(e, a.personajeId), a.personajeId, a.fecha);
      // También sale de la iniciativa (si era su turno, pasa al siguiente). Si lo borra su jugador, no: el orden solo lo cambia el
      // Máster (27-iniciativa.sql) y el servidor rechazaría la baja entera; su puesto vacío se salta solo
      return esDm(a.quien.rol) ? quitarDeIniciativa(sin, [a.personajeId], a.fecha) : sin;
    }
    case 'imagen-personaje': return { ...e, personajes: e.personajes.map((p) => (p.id === a.personajeId ? { ...p, imagenUrl: a.url } : p)) };
    case 'condiciones':
      // Añadir y quitar (no la lista entera): dos que marcan a la vez condiciones distintas conservan las dos
      if (!esActor(e, a.personajeId)) throw new ErrorAccion('Ese personaje ya no existe');
      return cambiarCondicionesActor(e, a.personajeId, {
        anadir: a.anadir, quitar: a.quitar,
        detalle: a.detalle && { ...a.detalle, desde: a.detalle.desde ?? a.fecha, ...(a.detalle.duracion ? { duracion: conTurno(a.detalle.duracion, e) } : {}) },
      });
    case 'agotamiento':
      if (!esActor(e, a.personajeId)) throw new ErrorAccion('Ese personaje ya no existe');
      return cambiarCondicionesActor(e, a.personajeId, { agotamiento: a.nivel });
    case 'estilo-dados': return cambiarEstiloDados(e, a.personajeId, a.estilo);
    case 'guardar-habilidad': return guardarHabilidad(e, a.personajeId, a.habilidad, a.campos);
    case 'borrar-habilidad': return borrarHabilidad(e, a.personajeId, a.habilidadId);
    case 'colocar-habilidad': return colocarHabilidad(e, a.personajeId, a.habilidadId, a.destinoId, a.lado);
    case 'usar-habilidad': {
      // Gastar un uso a mano en combate también gasta lo que cuesta el rasgo; devolverlo no toca la acción (se deshace)
      // La de un objeto gasta sus usos (o sus cargas) en el propio objeto
      // Lo que se paga con Forma salvaje (Forma estelar, Compañero salvaje…) gasta (o devuelve) un uso de ella
      const paga = (personaje(e, a.personajeId)?.habilidades ?? []).find((h) => h.id === a.habilidadId);
      const x = deIdHabilidadObjeto(a.habilidadId) ? usarPoderObjeto(e, a.personajeId, a.habilidadId, a.delta)
        : paga && pagaConForma(paga) ? cambiarUsosForma(e, a.personajeId, Math.sign(a.delta))
        : usarHabilidad(e, a.personajeId, a.habilidadId, a.delta);
      return a.delta < 0 ? gastarPorHabilidad(x, a.personajeId, a.habilidadId, true, e) : x;
    }
    case 'gastar-conjuro': {
      // Lanzarlo a mano (sin el lanzamiento automático) también gasta su acción; como ritual no (tarda 10 minutos más)
      const x = lanzarConjuro(e, a.personajeId, a.habilidadId, a.con);
      return a.con.ritual ? x : gastarPorHabilidad(x, a.personajeId, a.habilidadId, true, e);
    }
    case 'atacar-arma': {
      if (!personaje(e, a.personajeId)) throw new ErrorAccion('Ese personaje ya no está en la party');
      return gastarPorAtaque(e, a.personajeId, true, a.con);
    }
    case 'preparar-conjuro': return prepararConjuro(e, a.personajeId, a.habilidadId, a.si);
    case 'aprender-conjuros': return aprenderConjuros(e, a.personajeId, a.anadir, a.quitar);
    case 'espacio': return a.nivel === 0 ? gastarPacto(e, a.personajeId, a.delta) : gastarEspacio(e, a.personajeId, a.nivel, a.delta);
    case 'dado-golpe': return gastarDadoGolpe(e, a.personajeId, a.caras, a.delta);
    case 'cambiar-pv': {
      if (!esActor(e, a.personajeId)) throw new ErrorAccion('Ese personaje ya no existe');
      if (a.delta >= 0) return curarActor(e, a.personajeId, a.delta);
      const x = danarActor(e, a.personajeId, -a.delta, { tipo: a.tipoDano, magico: a.magico }).estado;
      // Lo que recibe un personaje cuenta en sus récords de combate
      const p0 = personaje(e, a.personajeId), p1 = personaje(x, a.personajeId);
      const recibe = p0 && p1 ? (p0.pvActual + (p0.pvTemporales ?? 0)) - (p1.pvActual + (p1.pvTemporales ?? 0)) : 0;
      return recibe > 0 ? { ...x, records: sumarCombate(x.records, a.personajeId, 'recibido', recibe) } : x;
    }
    case 'pv-temporales':
      if (!esActor(e, a.personajeId)) throw new ErrorAccion('Ese personaje ya no existe');
      return fijarPvTemporalesActor(e, a.personajeId, a.n);
    // Un «hasta su próximo turno» apunta en qué turno se puso (turnos.ts)
    case 'aplicar-efecto': return aplicarEfecto(e, a.ids, enTurnoDe(a.efecto, e));
    case 'editar-efecto': return editarEfecto(e, a.personajeId, a.efectoId, enTurnoDe(a.cambios, e));
    case 'quitar-efecto': return quitarEfecto(e, a.personajeId, a.efectoId);
    case 'mover-area': return moverAreaPisando(e, a.actorId, a.efectoId, a.plantilla);
    case 'color-area': return colorAreaEfecto(e, a.actorId, a.efectoId, a.color);
    case 'terminar-concentracion': return terminarConcentracion(e, a.personajeId);
    case 'pasar-tiempo': return avanzarReloj(pasarTiempoCondiciones(pasarTiempo(e, e.personajes.map((p) => p.id), a.segundos).estado, a.segundos).estado, a.segundos);
    case 'fijar-reloj': return fijarReloj(e, a.dia, a.hora, a.minuto ?? 0);
    case 'descansar':
      return (a.tiradas ?? []).reduce(
        (x, { tirada, entrada }) => ({ ...anotar(x, entrada), records: sumarTirada(x.records, tirada, { rasgo: 'Dados de golpe' }) }),
        // [5e] Un descanso corto dura 1 hora y uno largo, 8: el reloj de la campaña avanza
        avanzarReloj(
          // Al descansar se ponen al día los usos: los rasgos raciales de usos limitados de los personajes de antes
          // pasan a tener su contador (usosRaza.ts)
          // y las condiciones con duración de tiempo también bajan (pasar-tiempo hace lo mismo)
          // [2024] Tras un descanso largo, el druida puede cambiar una de sus formas conocidas (formasDruida.ts)
          (a.plan.tipo === 'largo' ? (x: Estado) => permitirCambioForma(x, a.plan.hechos) : (x: Estado) => x)(a.plan.hechos.reduce((x, id) => ajustarUsosPorNivel(x, id), descansarCondiciones(
            // Quien descansa largo en forma salvaje vuelve antes a la suya: el descanso le cura a él, no a la bestia
            pasarTiempoCondiciones(aplicarDescanso(a.plan.tipo === 'largo' ? a.plan.hechos.reduce((x, id) => volverDeForma(x, id), e) : e, a.plan), segundosDescanso(reglasMesaDe(e).descansos, a.plan.tipo)).estado,
            a.plan.hechos, a.plan.tipo,
          ))),
          segundosDescanso(reglasMesaDe(e).descansos, a.plan.tipo),
        ),
      );
    case 'forma-salvaje': {
      const p = e.personajes.find((x) => x.id === a.personajeId);
      if (!p) throw new Error('Ese personaje ya no está');
      const ed = edicionPj(e, p);
      // [5e] Volver a su forma: una acción adicional en las dos ediciones
      if (!a.forma) {
        if (!p.forma) return e;
        const x = volverDeForma(e, p.id);
        const g = cuentaGasto(x, p.id, !a.sinGasto) ? gastar(x, p.id, 'adicional') : x;
        return a.entrada ? anotar(g, a.entrada) : g;
      }
      const h = (p.habilidades ?? []).find((x) => x.id === a.habilidadId)!;
      const gasta = usosQueGasta(a.forma.clave);
      const max = h.usosMax ?? usosForma(nivelDruida(p), ed);
      const conUso: Estado = { ...e, personajes: e.personajes.map((x) => (x.id !== p.id ? x : {
        ...x, habilidades: (x.habilidades ?? []).map((y) => (y.id !== h.id ? y : { ...y, usosMax: max, usos: Math.max(0, usosQuedan(p, h, ed) - gasta), recarga: y.recarga ?? recargaForma(ed) })),
      })) };
      const x = transformar(conUso, p.id, a.forma, nuevoId('ef'));
      const g = cuentaGasto(x, p.id, !a.sinGasto) ? gastar(x, p.id, gastoForma(p, ed)) : x;
      const conTarjeta = a.entrada ? anotar(g, a.entrada) : g;
      return { ...conTarjeta, records: sumarUso(conTarjeta.records, p.id, 'rasgo', h.nombre) };
    }
    case 'preferencias-pj': return cambiarPreferencias(e, a.personajeId, a);
    case 'formas-conocidas': {
      const x = cambiarConocidas(e, a.personajeId, a);
      return a.entrada ? anotar(x, a.entrada) : x;
    }
    case 'forma-canje': {
      const x = aplicarCanje(e, a.personajeId, a.canje);
      return a.entrada ? anotar(x, a.entrada) : x;
    }
    case 'forma-curar': {
      const conEspacio = a.pacto ? gastarPacto(e, a.personajeId, 1) : gastarEspacio(e, a.personajeId, a.nivel, 1);
      const curado = cambiarPv(conEspacio, a.personajeId, total(a.tirada)).estado;
      const g = cuentaGasto(curado, a.personajeId, !a.sinGasto) ? gastar(curado, a.personajeId, 'adicional') : curado;
      const x = a.entrada ? anotar(g, a.entrada) : g;
      return { ...x, records: sumarTirada(x.records, a.tirada, { rasgo: 'Combat Wild Shape' }) };
    }
    case 'usar-rasgo': {
      const { plan } = a;
      const hecho = aplicarRasgo(e, plan, a.fecha);
      const x = anotar(plan.sinAccion ? hecho : plan.recurso ? (cuentaGasto(hecho, plan.personajeId, !a.sinGasto) ? gastar(hecho, plan.personajeId, plan.recurso) : hecho) : gastarPorHabilidad(hecho, plan.personajeId, plan.habilidadId, !a.sinGasto), a.entrada);
      const usos = sumarUso(x.records, plan.personajeId, 'rasgo', plan.nombre);
      return { ...x, records: plan.tirada ? sumarTirada(usos, plan.tirada, { rasgo: plan.nombre }) : usos };
    }
    case 'cambiar-forma': {
      const x = cambiarForma(e, a.formas);
      const g = cuentaGasto(x, a.lanzadorId, !a.sinGasto) ? gastar(x, a.lanzadorId, 'accion') : x;
      return a.entrada ? anotar(g, a.entrada) : g;
    }
    case 'lanzar-hechizo': {
      const { plan } = a;
      // La metamagia gasta sus puntos; con Acelerado, la acción adicional en vez de la del conjuro
      const conMeta = plan.metamagia ? gastarAtajo(aplicarLanzamiento(e, plan), plan.metamagia.uso) : aplicarLanzamiento(e, plan);
      const lanzado = plan.metamagia?.gratis ? gastarMetaGratis(conMeta, plan.lanzadorId) : conMeta;
      const x = plan.metamagia?.acelerado
        ? (cuentaGasto(lanzado, plan.lanzadorId, !a.sinGasto) ? gastar(lanzado, plan.lanzadorId, 'adicional') : lanzado)
        : gastarPorHabilidad(lanzado, plan.lanzadorId, plan.habilidadId, !a.sinGasto, e);
      // El ataque con arma de un truco como Booming Blade va incluido en él (trucosArma.ts)
      const conSuAtaque0 = esTrucoDeArma(plan.nombre, edicionDeActor(e, plan.lanzadorId)) ? darAtaques(x, plan.lanzadorId, 1) : x;
      // Queda apuntado para los conjuros que lance después en este turno (Hechizo acelerado, acción adicional de 2014)
      const conSuAtaque = apuntarLanzado(e, conSuAtaque0, plan, !a.sinGasto);
      const sinSuyos = acabarAl(plan.corre ? hacerComunes(conSuAtaque, plan.lanzadorId, ['correr']) : conSuAtaque, plan.lanzadorId, 'lanzar', plan.id);
      const conTarjeta = a.entrada ? anotar(sinSuyos, a.entrada) : sinSuyos;
      const records = plan.dados.reduce((rec, t) => sumarTirada(rec, t, { rasgo: plan.nombre }), sumarUso(conTarjeta.records, plan.lanzadorId, 'rasgo', plan.nombre));
      return { ...conTarjeta, records };
    }
    case 'dano-conjuro': {
      const dado = aplicarDanoConjuro(e, a.entradaId, a.entradas, a.plan);
      const r = trasDanoConjuro(e, dado, {
        entradaId: a.entradaId, clave: a.entradas[0]?.id ?? a.entradaId, fecha: a.fecha, ids: a.plan.danos.map((x) => x.personajeId), superan: new Set(a.plan.golpes.filter((x) => x.supera).map((x) => x.personajeId)),
      });
      return r === e ? e : { ...r, records: a.plan.tiradas.reduce((rec, { tirada }) => sumarTirada(rec, tirada, {}), r.records) };
    }
    case 'salvacion-muerte': return aplicarSalvacionMuerte(e, a.plan);
    case 'marcar-muerte': return fijarSalvacionesMuerte(e, a.personajeId, a.cambio);
    case 'anotar': {
      const x = anotar(e, a.entrada);
      // Los rasgos de personaje cuentan en sus récords. Mostrar una descripción desde el tablero solo crea la tarjeta.
      return a.entrada.tipo === 'habilidad' && !a.entrada.soloMostrar ? { ...x, records: sumarUso(x.records, a.entrada.quien, 'rasgo', a.entrada.habilidad.nombre) } : x;
    }
    case 'anotar-tirada': {
      // Si ya estaba (el mismo efecto tirado desde otra pantalla, o la acción repetida), ni se anota ni suma otra vez
      const x = anotarEfecto(e, conGolpeEspera(e, a.entrada));
      if (x === e) return e;
      const r = { ...(a.entrada.tipo === 'tirada' && !a.entrada.respondeA ? gastarMunicion(x, a.entrada.ataque) : x), records: sumarTirada(e.records, a.tirada, { objeto: a.objeto, rasgo: a.rasgo }) };
      // Un ataque (el de un arma lleva `ataque`; el de un conjuro, su daño detrás) gasta lo que acaba al atacar; el que no hace daño (Ray of Enfeeblement) solo lleva lo que deja
      return a.entrada.tipo === 'tirada' && (ataqueTirado(a.entrada) || (!a.entrada.respondeA && a.entrada.siguiente))
        ? trasFallar(golpeTirado(aplicarAlImpactar(trasAtacar(r, a.entrada.quien, a.entrada.objetivos), a.entrada.id, a.fecha), a.entrada.id), a.entrada.id)
        // El daño también dice que el ataque dio: lo que deja al impactar llega ya
        : a.entrada.tipo === 'tirada' ? trasDanoArma(aplicarAlImpactar(r, a.entrada.respondeA, a.fecha), a.entrada) : r;
    }
    case 'confirmar-impacto': return a.entrada.tipo === 'impacto' ? trasFallar(golpeTirado(aplicarAlImpactar(confirmarImpacto(e, a.entrada), a.entrada.respondeA, a.fecha), a.entrada.respondeA), a.entrada.respondeA) : e;
    case 'salvar-efecto': {
      const motivo = motivoSalvarEfecto(e, a.ataqueId, a.efectoId);
      if (motivo) throw new ErrorAccion(motivo);
      return salvarEfecto(e, a.ataqueId, a.efectoId, a.fecha, a.dano);
    }
    case 'vaciar-registro': return vaciarRegistro(e);
    case 'reiniciar-records': {
      if (!a.de) return { ...e, records: {} };
      const { [a.de]: _fuera, ...resto } = e.records ?? {};
      return { ...e, records: resto };
    }
    // La que apunta un jugador está a la vista y sin notas del DM
    // Lo que apunta un jugador va siempre al bestiario de la party (bestiario.ts, `libroDe`): el del Máster es solo suyo
    case 'crear-criatura': return resultado(crearCriatura(e, esDm(a.quien.rol) ? a.datos : { ...a.datos, acceso: undefined, notasDm: undefined, libro: 'party' }, actor, a.fecha));
    case 'editar-criatura': {
      // Lo que solo decide el DM (qué ve la party, sus notas) no lo cambia ni lo borra un jugador al editarla
      const antes = (e.bestiario ?? []).find((c) => c.id === a.criaturaId);
      if (!esDm(a.quien.rol) && antes && (antes.acceso ?? 'observador') !== 'observador') throw new ErrorAccion('Esa criatura solo la cambia el DM', true);
      const datos = esDm(a.quien.rol) ? a.datos : { ...a.datos, acceso: antes?.acceso, notasDm: antes?.notasDm, libro: antes?.libro, origen: antes?.origen };
      return resultado(editarCriatura(e, a.criaturaId, datos));
    }
    case 'eliminar-criatura':
    case 'encuentro': {
      // Como al editarla: lo del bestiario que la party no ve (el del Máster) no lo borra ni lo cuenta un jugador
      const antes = (e.bestiario ?? []).find((c) => c.id === a.criaturaId);
      if (!esDm(a.quien.rol) && antes && (antes.acceso ?? 'observador') !== 'observador') throw new ErrorAccion('Esa criatura solo la cambia el DM', true);
      return a.tipo === 'eliminar-criatura' ? eliminarCriatura(e, a.criaturaId) : registrarEncuentro(e, a.criaturaId, a.abatida);
    }
    case 'crear-instancias': {
      const sinPlantilla = a.instancias.find((i) => i.criaturaId && !(e.bestiario ?? []).some((c) => c.id === i.criaturaId));
      if (sinPlantilla) throw new ErrorAccion('Esa criatura ya no está en el bestiario');
      return anadirInstancias(e, a.instancias);
    }
    case 'quitar-instancias': return quitarInstancias(quitarDeIniciativa(e, a.ids, a.fecha), a.ids);
    case 'editar-instancia': {
      if (!instancia(e, a.instanciaId)) throw new ErrorAccion('Esa criatura ya no está en el combate');
      const motivo = validarCamposInstancia(a.campos);
      if (motivo) throw new ErrorAccion(motivo);
      return editarInstancia(e, a.instanciaId, a.campos);
    }
    case 'retirar-derrotadas': {
      const fuera = (e.instancias ?? []).filter((i) => i.pvActual <= 0).map((i) => i.id);
      return retirarDerrotadas(quitarDeIniciativa(e, fuera, a.fecha), a.fecha);
    }
    case 'legendaria': return usarLegendaria(e, a.instanciaId, a.delta);
    case 'guardar-documento': {
      const m = validarDocumento(e, a.documento);
      if (m) throw new ErrorAccion(m);
      return guardarDocumento(e, a.documento, a.fecha);
    }
    case 'borrar-documento': return borrarDocumento(e, a.documentoId);
    case 'gastar': return gastar(e, a.actorId, a.recurso, a.gastado);
    case 'usar-reaccion': return usarReaccion(e, a.personajeId, a.habilidadId, a.entrada, a.efectoId);
    case 'contrahechizo': return usarContrahechizo(e, a.personajeId, a.habilidadId, a.entradaId, a.plan, { id: `c-${a.id}`, fecha: a.fecha, autor: a.quien.actor });
    case 'area-en-turno': return resolverAreaEnTurno(e, a.actorId, a.clave, a.entrada, a.suelo);
    case 'resolver-turno': return resolverPorTurno(e, a.actorId, a.clave, a.tirada, a.aplicar, { id: `t-${a.id}`, fecha: a.fecha, autor: a.quien.actor });
    case 'usar-recarga': return usarRecarga(e, a.instanciaId, a.habilidadId);
    case 'marcar-por-turno': return marcarPorTurno(e, a.instanciaId, a.lista);
    case 'reaccion-criatura': return usarReaccionCriatura(e, a.instanciaId, a.habilidadId, { id: `r-${a.id}`, fecha: a.fecha, autor: 'DM' }, a.ataqueId, a.dado);
    case 'anunciar-conjuro': {
      const i = instancia(e, a.instanciaId);
      if (!i) throw new ErrorAccion('Esa criatura ya no está en el combate');
      const nombre = a.nombre.trim().slice(0, 80);
      if (!nombre || !Number.isInteger(a.nivel) || a.nivel < 0 || a.nivel > 9) throw new ErrorAccion('Di qué conjuro y de qué nivel');
      return anotar(e, {
        id: `l-${a.id}`, fecha: a.fecha, autor: i.nombre, quien: QUIEN_DM, tipo: 'lanzamiento',
        lanzamiento: { habilidadId: '', nombre, tipo: 'utilidad', nivel: a.nivel, nivelEspacio: a.nivel, tiradas: [], objetivos: [], criatura: i.id },
      });
    }
    case 'moverse': return moverse(e, a.actorId, a.pies);
    case 'repartir-px': {
      const v = Object.entries(a.porPersonaje);
      if (!v.length || v.some(([id, n]) => !personaje(e, id) || !Number.isInteger(n) || n < 0 || n > 1_000_000)) throw new ErrorAccion('Reparto de PX no válido');
      return sumarPx(e, a.porPersonaje);
    }
    case 'iniciativa': {
      const motivo = validarPuestos(a.puestos);
      if (motivo) throw new ErrorAccion(motivo);
      if (new Set(a.puestos.map((p) => p.id)).size !== a.puestos.length) throw new ErrorAccion('Hay un participante repetido');
      if (a.puestos.some((p) => !esActor(e, p.id))) throw new ErrorAccion('Ya no está en el combate');
      if (a.siFalta) {
        const ya = a.puestos.find((p) => e.encuentro?.orden.some((x) => x.id === p.id));
        if (ya) throw new ErrorAccion('Ya tenía iniciativa: no se ha vuelto a tirar');
      }
      return ponerIniciativa(e, a.puestos);
    }
    case 'quitar-de-iniciativa': return quitarDeIniciativa(e, a.ids, a.fecha);
    case 'empezar-combate': return resultado(empezarCombate(e, a.fecha));
    case 'cambiar-turno': return resultado(pasarTurno(e, a.dir, a.desde, a.fecha));
    case 'terminar-turno':
      if (!e.encuentro?.activo || e.encuentro.turno !== a.actorId) throw new ErrorAccion('Ya no es su turno');
      return resultado(pasarTurno(e, 1, a.actorId, a.fecha));
    case 'aplicar-dano': case 'proponer-aplicacion': {
      if (a.peticion) { const m = validarPeticion(a.peticion); if (m) throw new ErrorAccion(m); }
      const rolQ = a.quien.rol;
      const base = { id: a.entradaId, fecha: a.fecha, autor: actor, ...(rolQ?.tipo === 'dm' ? { quien: QUIEN_DM } : rolQ?.tipo === 'jugador' ? { quien: rolQ.personajeId } : {}), tipo: 'aplicacion' as const };
      if (a.tipo === 'proponer-aplicacion') return proponer(e, base, a.peticion);
      const r = aplicar(e, base, a.peticion);
      const hecha = (r.registro ?? []).find((x) => x.id === a.entradaId);
      if (r === e || hecha?.tipo !== 'aplicacion' || hecha.cura) return r;
      return trasDanoConjuro(e, r, { entradaId: hecha.respondeA ?? hecha.tiradaId, clave: a.entradaId, fecha: a.fecha, ids: hecha.objetivos.map((x) => x.id) });
    }
    case 'deshacer-aplicacion': return deshacer(e, a.entradaId);
    case 'pedir-tirada': {
      const m = validarPedida(e, a.datos);
      if (m) throw new ErrorAccion(m);
      // La de concentración la puede pedir el propio jugador (A5.7): sale a su nombre
      const rolQ = a.quien.rol;
      const autor = rolQ?.tipo === 'jugador' ? { autor: actor, quien: rolQ.personajeId } : { autor: 'DM', quien: QUIEN_DM };
      return pedir(e, { id: a.entradaId, fecha: a.fecha, ...autor }, a.datos);
    }
    case 'responder-tirada': {
      const x = responder(e, a.entradaId, a.personajeId, a.tirada);
      // En los récords, como cualquier tirada (las del DM a ciegas, no: el jugador no la ha visto)
      const oculta = (e.registro ?? []).some((y) => y.id === a.entradaId && y.tipo === 'pedida' && y.oculta);
      return x === e || oculta ? x : { ...x, records: sumarTirada(x.records, a.tirada, {}) };
    }
    case 'descartar-aplicacion': return descartar(e, a.entradaId);
    case 'salvar-condicion': {
      if (!esActor(e, a.actorId)) throw new ErrorAccion('Ya no está en el combate');
      const x = aplicarSalvacionCondicion(e, a.actorId, a.clave, a.exito, a.turno, a.dano);
      return a.entrada ? { ...anotar(x, a.entrada), records: sumarTirada(x.records, a.tirada!, {}) } : x;
    }
    case 'terminar-combate': return limpiarEconomia(terminarCombate(e));
    case 'edicion': return cambiarEdicionYUsos(e, a.edicion);
    case 'monedas-campana': return resultado(cambiarMonedasCampana(e, a.activas, actor));
    case 'datos-campana': return cambiarDatosCampana(e, a.datos);
    case 'portada': return { ...e, party: { ...e.party, imagenUrl: a.url } };
    case 'herramientas': return cambiarHerramientas(e, a.seleccion);
    case 'automatismo': return cambiarAutomatismo(e, a.cual, a.modo ?? a.si ?? true);
    case 'calendario': {
      const m = validarCalendario(a.calendario);
      if (m) throw new ErrorAccion(m);
      return { ...e, party: { ...e.party, calendario: a.calendario } };
    }
    case 'deshacer': {
      // Solo si nadie ha tocado después lo que se restaura: nunca se pisa lo de otro
      const m = motivoCambiado(e, a.cambios);
      if (m) throw new ErrorAccion(m);
      return anotar(restaurar(e, a.cambios), a.entrada);
    }
  }
}

/**
 * Ejecuta `f` con `Date.now()` parado en la hora de la acción: las reglas apuntan cuándo se creó o cambió algo con
 * `Date.now()`, y repetir la acción no debe cambiar esas horas. Solo dura lo que `f` (que no espera a nada).
 */
function conHoraDe<T>(fecha: number, f: () => T): T {
  const real = Date.now;
  Date.now = () => fecha;
  try { return f(); } finally { Date.now = real; }
}

/**
 * El reductor: aplica la acción al estado. Comprueba antes el permiso de quien la hace y, después de cada cambio,
 * la biblioteca apunta los objetos nuevos, ninguna bolsa queda dentro de otra y caer a 0 PV o levantarse tiene sus
 * consecuencias, venga de donde venga. Lanza ErrorAccion si ya no vale (el estado no se toca).
 */
/** [2014] Vuelve de la forma al quedar inconsciente; [2024], al quedar incapacitado (también inconsciente). */
const incapacitaForma: Incapacita = (p, ed) => p.condiciones.some((c) => {
  const id = condicionDe(c);
  return !!id && (ed === '2014' ? id === 'inconsciente' : !!reglaDe(id, ed).mecanica?.incapacitado);
});

const CON_DEFENSAS: ReadonlySet<string> = new Set(['crear-instancias', 'editar-criatura', 'poner-fichas', 'duplicar-fichas', 'reglas-mesa']);

export function aplicarAccion(e: Estado, a: Accion): Estado {
  return soloLoSuyo(e, aplicarEntera(e, a), a);
}

/** Lo que le llega a otros por lo que ha hecho un jugador, en acciones que el servidor le deja (ajenas.ts). Van detrás de la suya. */
export const secuelasDe = (e: Estado, a: Accion): CuerpoAccion[] => {
  const entera = aplicarEntera(e, a), partida = soloLoSuyo(e, entera, a);
  return entera === partida ? [] : secuelas(a, entera, partida, (x, c, n) => probarAccion(x, { ...c, id: `${a.id}-${n}`, fecha: a.fecha, quien: a.quien } as Accion));
};

/** La acción con todo lo que hace, también a quien no lleva quien la manda. */
function aplicarEntera(e: Estado, a: Accion): Estado {
  const motivo = motivoAccion(e, a);
  if (motivo) throw new ErrorAccion(motivo, true);
  try {
    // Todo dentro de conIdsDe y con la hora de la acción: también las fichas de biblioteca que se crean al ponerla al
    // día. Así repetirla sobre el mismo estado da exactamente el mismo resultado
    return conHoraDe(a.fecha, () => conIdsDe(a.id, () => {
      const hecho = reducir(e, a);
      // Lo que mete, cambia o enseña criaturas pone al día lo que los jugadores ven de sus defensas (fichaCriatura.ts)
      const conDefensas = hecho !== e && CON_DEFENSAS.has(a.tipo) ? sincronizarDefensas(hecho) : hecho;
      if (conDefensas === e) return e;
      const despues = ajustarMaximos(soltarSecuelas(conDefensas));
      // Quien está en forma salvaje y cae a 0, queda incapacitado o se le acaba la forma, vuelve a la suya antes de
      // que el 0 tenga consecuencias (en 2014 recupera sus PV: formaSalvaje.ts)
      const listo = sincronizarBiblioteca(repararContenedores(acabarLoQueDepende(acabarFuriaConPesada(reaccionarPv(e, sincronizarCirculos(e, sincronizarPolimorfos(e, sincronizarFormas(e, despues, incapacitaForma)), (p) => incapacitaForma(p, '2024')), a.tipo === 'deshacer')))), undefined, loSuyo(e, a.quien.rol));
      // Otra vez: al acabar una concentración se va lo que daba el conjuro
      return alCaer(e, ganarRecursos(e, ajustarMaximos(soltarSecuelas(listo)), a), a);
    }));
  } catch (err) {
    if (err instanceof ErrorAccion) throw err;
    throw new ErrorAccion((err as Error)?.message || 'La acción ya no vale');
  }
}

/** Aplica la acción; si ya no vale, deja el estado como estaba. */
export function probarAccion(e: Estado, a: Accion): Estado {
  try { return aplicarAccion(e, a); } catch { return e; }
}

/** Una acción leída de fuera (la cola del navegador): tiene la forma mínima para pasar por el reductor. */
export function esAccion(x: unknown): x is Accion {
  const a = x as Partial<Accion> | null;
  return !!a && typeof a === 'object' && typeof a.tipo === 'string' && typeof a.id === 'string' && typeof a.fecha === 'number'
    && !!a.quien && typeof a.quien === 'object' && typeof a.quien.actor === 'string';
}
