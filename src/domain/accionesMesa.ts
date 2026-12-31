// Las acciones del tablero (Listado B de docs/vtt/ANALISIS.md: escenas, fichas en el mapa, niebla, dibujo…).
//
// Viven aquí y no en acciones.ts para que el bloque Mesa (docs/archivo/PC1-MESA.md) las añada sin tocar el
// archivo que cambia el bloque Cofre: acciones.ts solo las enchufa (tipo, permiso, reductor y deshacer), una línea en
// cada sitio. Cada acción nueva:
//   1. su cuerpo en `CuerpoAccionMesa` (solo datos; ningún campo puede llamarse `id`, `fecha` ni `quien`);
//   2. su nombre en `TIPOS_ACCION_MESA` de tiposMesa.ts (si falta, no compila);
//   3. su permiso en `motivoAccionMesa` (y en el SQL: aplicar_accion, con la regla de docs/hoja-de-ruta);
//   4. lo que hace en `reducirMesa`, puro y repetible (los ids, de la acción; nada de Math.random ni Date.now);
//   5. en `DESHACIBLES_MESA` de tiposMesa.ts si se puede deshacer.

import { resolverAguante } from './aguante';
import { apuntarRecta } from './embestida';
import { cambiarSitio, descansarInvocadas, motivoCambiar, motivoPedirMover, pedirMover, quitarInvocadas, traerInvocadas } from './invocaciones';
import { ErrorAccion } from './acciones';
import { cambiarMusica, type CambioMusica } from './musica';
import { gastarAccionActiva } from './conjuros';
import { rasgoDe } from './conjurosObjeto';
import { economiaDe, enTurnoDeCombate, gastarPorHabilidad, moverse } from './economia';
import {
  conCambios, escena, escenaDe, escenasDe, ID_PRINCIPAL, limpiarMesa, motivoCuadricula, motivoDificil, motivoNombreEscena, motivoVision, nombreCopia, NOMBRE_PRINCIPAL, principalDe,
  type CambiosEscena, type Escena, type MesaEscenas,
} from './escenas';
import { motivoPreparado, preparado, preparadosDe, type DatosEncuentro } from './encuentrosPreparados';
import { conMuros, limpiarAbiertas, motivoMuro, motivoMuros, motivoPuertaJugador, MUROS_DE_GOLPE, sinMuros, type Muro } from './muros';
import { LUCES_MAX, motivoLuces, motivoLuz, type LuzEscena } from './vision';
import { cruzaMuro } from './visionMesa';
import { decodificar, juntarExplorado, motivoExplorado } from './explorado';
import { conFigura, editarFigura, quitarFiguras, type CambiosFigura, type FiguraMesa } from './figuras';
import { actorDe } from './actor';
import { aplicarCaida, type PlanCaida } from './caida';
import { esMapa, guardarDocumento, validarDocumento } from './diario';
import { conImagen, fichasConCopia, fichasSinMomento, guardarEn, momento, MOMENTOS_MAX, momentosDe, momentosTodos, motivoNombreMomento, NOMBRE_INICIAL, ponerMomento, sinEstrenar, type Momento } from './momentos';
import { anadirInstancias, camposNombreOculto, editarInstancia, prepararInstancias } from './encuentro';
import {
  aMedia, ficha, fichaALaVista, FICHAS_DE_GOLPE, FICHAS_POR_ESCENA, fichasDe, fichasDeEscena, motivoAltura, motivoMover, motivoTam, giroNormal, motivoPosicion,
  nombreFicha, type CambiosFichas, type Ficha, type MovimientoFicha, type NuevaFicha,
} from './fichas';
import { armarPieza, conCambiosPieza, datosPieza, motivoPieza, ordenNuevo, pieza, PIEZAS_POR_ESCENA, piezasDeEscena, type CambiosPieza, type NuevaPieza } from './piezas';
import { conTrazo, hayNiebla, motivoNiebla, motivoTrazo, nieblaEntera, type TrazoNiebla } from './niebla';
import { motivoReglasMesa, reglasMesaDe, type ReglasMesa } from './reglasMesa';
import type { Rol } from './roles';
import { DESHACIBLES_MESA, TIPOS_MESA, type NombreAccionMesa } from './tiposMesa';
import type { Documento, EntradaRegistro, Estado, Instancia, Objeto } from './tipos';
import { accionComun, hacerAccionComun, type ExtraComun, type IdComun } from './accionesComunes';
import { quitarDeIniciativa, reordenarConRegla, SIN_ENCUENTRO } from './iniciativa';
import { salenDelCombate } from './combateMesa';
import { anunciarAtaqueCriatura, aplicarAtaqueCriatura, encenderPasiva, reponerCriatura, resolverAtaqueCriatura, type PlanAtaqueCriatura } from './ataqueCriatura';
import { usarResistenciaLegendaria } from './resistenciaLegendaria';
import { ajustarEnRegistro, type AjusteEnRegistro } from './ajustesTirada';
import { gastarAtajo, type UsoAtajo } from './atajosTirada';
import { absorberEnSalvacion, notaEnObjetivo, responderVentana, yaRespondio, type EsperaRespuesta, type RespuestaVentana } from './ventanaRespuesta';
import { aplicarConjuroCriatura, fijarEspaciosCriatura } from './lanzadorCriatura';
import type { PlanLanzamiento } from './lanzamiento';
import { registrarEnBiblioteca } from './biblioteca';
import { enSuelo, type SitioMapa, type TipoCosa } from './cosasMapa';
import { cofresDe } from './cofres';
import { sumar } from './monedas';
import { apuntarPisadas, barrerAlAndar } from './pisadas';
import { crearObjeto, validarObjeto } from './objetos';
import { anotar } from './registro';
import { motivoResolver, resolverPendiente } from './salvacionesPendientes';
import type { SalvacionTirada } from './tipos';
import { aplicarMejora, type IdMejora } from './mejorasAtaque';
import { criticoDe, type Tirada } from './dados';
import { trasFallar } from './golpesDeClase';
import { aplicarAlImpactar, golpeTirado } from './trasGolpe';

/** Lo que lleva cada acción del tablero. */
export type CuerpoAccionMesa =
  // ── Escenas (B1, escenas.ts) ──
  | { tipo: 'crear-escena'; escenaId: string; nombre: string; carpeta?: string; mapaId?: string; visible?: boolean }
  | { tipo: 'editar-escena'; escenaId: string; cambios: CambiosEscena }
  | { tipo: 'duplicar-escena'; escenaId: string; copiaId: string }
  | { tipo: 'borrar-escena'; escenaId: string }
  /** El orden nuevo de las escenas (las que no estén en la lista quedan detrás, como estaban). */
  | { tipo: 'ordenar-escenas'; orden: string[] }
  /**
   * Lleva al grupo a una escena (sin `personajes`: a todos, y nadie se queda en otra) o solo a esos personajes. Con
   * `escenaId` null y personajes, los devuelve a la escena del grupo. Una escena preparada pasa a estar a la vista.
   */
  | { tipo: 'activar-escena'; escenaId: string | null; personajes?: string[] }
  /** Crea la escena principal si la campaña aún no la tiene (las de antes; las nuevas ya nacen con ella). */
  | { tipo: 'asegurar-principal' }
  /** Enseña a toda la party los mapas que estaban escondidos (de antes de quitar esa opción: diario.ts, esMapa). */
  | { tipo: 'ensenar-mapas' }
  /** Retira a esos personajes de la escena en la que estén: vuelven a la escena principal. */
  | { tipo: 'retirar-de-escena'; personajes: string[] }
  // ── Reglas de mesa (reglasMesa.ts, M-1f): las que se pasen; las demás se quedan como estaban ──
  | { tipo: 'reglas-mesa'; reglas: ReglasMesa }
  // ── Encuentros preparados del Máster (encuentrosPreparados.ts) ──
  /** Lo crea o lo deja como dice. Sacarlo al mapa es `poner-fichas`. */
  | { tipo: 'guardar-preparado'; preparadoId: string; nombre: string; datos: DatosEncuentro }
  | { tipo: 'borrar-preparado'; preparadoId: string }
  // ── Fichas (B2, fichas.ts) ──
  /**
   * Pone fichas en una escena. Las criaturas del bestiario se sueltan con sus instancias ya preparadas (encuentro.ts,
   * prepararInstancias: numeradas y con sus PV), que entran en la campaña con la misma acción.
   */
  | { tipo: 'poner-fichas'; escenaId: string; fichas: NuevaFicha[]; instancias?: Instancia[] }
  | { tipo: 'mover-fichas'; movs: MovimientoFicha[]; /** Van detrás de quien las agarra: se deshace con ese movimiento, no aparte. */ arrastradas?: true; /** Se teletransporta: ni muros ni movimiento (teletransporte.ts). */ teleporta?: true;
    /** Se cae desde donde estaba (caida.ts): el daño ya tirado y su tarjeta. */ caida?: { plan: PlanCaida; entrada: EntradaRegistro } }
  | { tipo: 'editar-fichas'; fichaIds: string[]; cambios: CambiosFichas }
  /** Quita las fichas del mapa; las criaturas siguen en la campaña (se retiran desde el combate). */
  | { tipo: 'quitar-fichas'; fichaIds: string[] }
  /** Alt + arrastrar: copias de criaturas del bestiario, cada una con su instancia nueva («Lobo 4»). */
  // ── Objetos del mapa (piezas.ts) ──
  | { tipo: 'poner-pieza'; escenaId: string; pieza: NuevaPieza }
  | { tipo: 'editar-pieza'; piezaId: string; cambios: CambiosPieza }
  | { tipo: 'quitar-pieza'; piezaId: string }
  // ── Momentos de una escena (momentos.ts) ──
  /**
   * Uno nuevo, copia de lo que hay puesto y con esa imagen; no se enseña. El primero que se crea guarda además lo que ya
   * había, con `inicialId`. Un mapa recién subido va aquí (`documento`) y no aparte: suelto, la party lo vería un instante.
   */
  | { tipo: 'crear-momento'; escenaId: string; momentoId: string; inicialId: string; nombre: string; mapaId?: string; documento?: Documento }
  | { tipo: 'editar-momento'; momentoId: string; nombre?: string; mapaId?: string; documento?: Documento }
  /** Pone ese momento en la escena: lo ven todos los que estén en ella. */
  | { tipo: 'cambiar-momento'; momentoId: string }
  | { tipo: 'borrar-momento'; momentoId: string }
  | { tipo: 'duplicar-fichas'; copias: { fichaId: string; copiaId: string; x: number; y: number }[] }
  /** Para el movimiento de los jugadores (o lo vuelve a dejar). */
  | { tipo: 'pausar-mesa'; pausa: boolean }
  /** La música de la mesa (musica.ts): listas, canciones y lo que suena para todos. */
  | { tipo: 'musica'; cambio: CambioMusica }
  /** Las criaturas de un conjuro (invocaciones.ts): salen al mapa, se van, y quien las trajo pide moverlas. */
  | { tipo: 'traer-invocadas'; personajeId: string; efectoId: string }
  | { tipo: 'quitar-invocadas'; ids: string[] }
  /** Su dueño ha descansado: recupera sus PV (lo hace la ventana del Máster). */
  | { tipo: 'descansar-invocadas'; personajeId: string; efectoId: string }
  /** Un zombi que ha caído tira para quedarse a 1 PV (aguante.ts): lo hace la ventana del Máster. */
  | { tipo: 'aguantar-golpe'; actorId: string; supera: boolean; entrada: EntradaRegistro }
  /** Se cambia de sitio con su compañero (el eco, el vestigio). */
  | { tipo: 'cambiar-con-invocada'; personajeId: string; habilidadId: string; actorId: string }
  | { tipo: 'mover-invocada'; personajeId: string; actorId: string; x: number; y: number }
  // ── Movimiento (B3, movimiento.ts y accionesComunes.ts) ──
  /** Correr, retirarse, esquivar…: gasta la acción (o la adicional) y queda en el registro. */
  | { tipo: 'accion-comun'; actorId: string; comun: IdComun; adicional?: boolean; entrada: EntradaRegistro; extra?: ExtraComun }
  // ── Combate en el tablero (B4, combateMesa.ts) ──
  /** Mete esos actores en el combate, a la espera de su iniciativa (los que ya están se ignoran). */
  | { tipo: 'al-combate'; actorIds: string[] }
  /** Los saca de la espera (del orden de iniciativa se sacan con su acción de siempre). */
  | { tipo: 'fuera-del-combate'; actorIds: string[] }
  /** El reloj de cada turno, en segundos; null lo quita. */
  | { tipo: 'reloj-turno'; segundos: number | null }
  // ── Niebla manual (M-5, niebla.ts) ──
  /** Un trazo más: tapa o, con `quita`, destapa. */
  | { tipo: 'niebla-trazo'; escenaId: string; trazo: TrazoNiebla }
  /** «Tapar todo» o «Destapar todo». */
  | { tipo: 'niebla-entera'; escenaId: string; tapada: boolean }
  // ── Figuras de color (B7, figuras.ts) ──
  /** Una figura nueva, encima de las demás. */
  | { tipo: 'figura-poner'; escenaId: string; figura: FiguraMesa }
  /** Cambia el color, la opacidad o el borde de una figura. */
  | { tipo: 'figura-editar'; escenaId: string; figuraId: string; cambios: CambiosFigura }
  /** Borra esas figuras o, sin ids, todas las de la escena. */
  | { tipo: 'figura-quitar'; escenaId: string; figuraIds?: string[] }
  // ── Muros, puertas y luces (M-7, muros.ts y vision.ts) ──
  /** Pone muros (o cambia los que ya tengan ese id: tipo, puerta, sitio). */
  | { tipo: 'poner-muros'; escenaId: string; muros: Muro[] }
  /** Quita esos muros (con `todos`, todos los de la escena). */
  | { tipo: 'quitar-muros'; escenaId: string; muroIds: string[]; todos?: boolean }
  /** Abre o cierra una puerta. Los jugadores también, si no tiene llave ni es secreta y están en esa escena. */
  | { tipo: 'puerta'; escenaId: string; muroId: string; abierta: boolean }
  /** Pone luces en la escena (o cambia las que ya tengan ese id). */
  | { tipo: 'poner-luces'; escenaId: string; luces: LuzEscena[] }
  | { tipo: 'quitar-luces'; escenaId: string; luzIds: string[] }
  /**
   * Guarda lo que ha explorado un personaje en una escena (explorado.ts), en su fila: se suma a lo que ya tenía. Lo manda
   * el navegador de su jugador cada pocos segundos mientras se mueve. No se deshace ni sale en el registro.
   */
  | { tipo: 'explorar'; personajeId: string; escenaId: string; reinicio: number; celdas: string }
  // ── Fichas de criatura (fichaCriatura.ts, ataqueCriatura.ts, lanzadorCriatura.ts) ──
  /** Una criatura usa una acción de su ficha: el ataque, el daño, las salvaciones y lo que gasta, ya tirados. */
  | { tipo: 'ataque-criatura'; plan: PlanAtaqueCriatura; entrada: EntradaRegistro; espera?: { hasta: number; quienes: EsperaRespuesta['quienes']; alMaster?: boolean } }
  /** Un objetivo responde a un golpe que espera (ventanaRespuesta.ts): su reacción, o nada. */
  | ({ tipo: 'responder-ventana' } & RespuestaVentana)
  /** Aplica el golpe que esperaba, con lo que hayan cambiado las reacciones (lo hace el navegador del Máster). */
  | { tipo: 'resolver-ventana'; entradaId: string }
  | { tipo: 'resistencia-legendaria'; entradaId: string; actorId: string }
  | ({ tipo: 'ajustar-tirada'; atajo?: UsoAtajo } & AjusteEnRegistro)
  /** Una criatura lanza un conjuro de su ficha (el lanzamiento de siempre, con sus espacios). */
  | { tipo: 'conjuro-criatura'; plan: PlanLanzamiento; entrada?: EntradaRegistro }
  /** Enciende o apaga una pasiva que el Máster activa a mano. */
  | { tipo: 'pasiva-criatura'; instanciaId: string; habilidadId: string; encendida: boolean }
  /** Marca a mano los espacios gastados de un nivel. */
  | { tipo: 'espacios-criatura'; instanciaId: string; nivel: number; gastados: number }
  /** Le devuelve sus espacios, sus usos, sus recargas y sus legendarias (un descanso largo, o empezar de nuevo). */
  | { tipo: 'reponer-criatura'; instanciaId: string }
  // ── Lo que espera en una tarjeta (salvacionesPendientes.ts) ──
  /**
   * Un objetivo resuelve lo que le pedía la tarjeta: su salvación, ya tirada (`salvacion`), o el golpe que esperaba a
   * que decidiera si reaccionaba (sin `salvacion`: se compara con su CA de ahora).
   */
  /** `atajo`: lo que ha gastado para repetir o mejorar la salvación (Indomable, Suerte…); `nota`, lo que dice la tarjeta. */
  | {
    tipo: 'salvar-pendiente'; entradaId: string; actorId: string; salvacion?: SalvacionTirada; atajo?: UsoAtajo; nota?: string;
    /** Antes de tirarla, Absorber elementos (ventanaRespuesta.ts): su línea del registro y el id del efecto. */
    absorber?: { entrada: EntradaRegistro; efectoId: string };
  }
  /** Quien ataca gasta un recurso (Ataque preciso, Inspiración bárdica…) y suma lo tirado a su ataque aún sin resolver. */
  | { tipo: 'mejorar-ataque'; entradaId: string; personajeId: string; mejora: IdMejora; tirada: Tirada }
  // ── Cofres, vendedores y botín en el mapa (cosasMapa.ts) ──
  /** Pone (o mueve) un cofre o el vendedor de una tienda; con `sitio` null, lo quita del mapa (el cofre o la tienda siguen). */
  | { tipo: 'poner-cosa'; cosa: TipoCosa; cosaId: string; sitio: SitioMapa | null; /** La tienda la lleva esa criatura: su ficha es la vendedora. */ instanciaId?: string }
  /** Deja objetos nuevos en una casilla. `instanciaId`: son el botín de esa criatura, que ya no lo vuelve a soltar. */
  | { tipo: 'dejar-en-suelo'; sitio: SitioMapa; objetos: Objeto[]; instanciaId?: string };

export type TipoAccionMesa = CuerpoAccionMesa['tipo'];

// Las listas de nombres viven en tiposMesa.ts (sin imports, para no hacer un ciclo con deshacer.ts). Si un cuerpo de
// aquí no está allí, o al revés, esta línea no compila.
const mismosTipos: [TipoAccionMesa] extends [NombreAccionMesa] ? ([NombreAccionMesa] extends [TipoAccionMesa] ? true : never) : never = true;
void mismosTipos;
export { DESHACIBLES_MESA, TIPOS_MESA };

/** Lo que solo hace el Máster, con el motivo para los demás. */
const SOLO_DM_MESA: Partial<Record<TipoAccionMesa, string>> = {
  'crear-escena': 'Solo el Máster prepara las escenas',
  'editar-escena': 'Solo el Máster prepara las escenas',
  'duplicar-escena': 'Solo el Máster prepara las escenas',
  'borrar-escena': 'Solo el Máster prepara las escenas',
  'ordenar-escenas': 'Solo el Máster prepara las escenas',
  'activar-escena': 'Solo el Máster lleva al grupo a otra escena',
  'asegurar-principal': 'Solo el Máster prepara las escenas',
  'ensenar-mapas': 'Solo el Máster comparte los mapas',
  'retirar-de-escena': 'Solo el Máster lleva al grupo a otra escena',
  'reglas-mesa': 'Solo el Máster elige las reglas de la mesa',
  'guardar-preparado': 'Solo el Máster prepara encuentros',
  'borrar-preparado': 'Solo el Máster prepara encuentros',
  'poner-fichas': 'Solo el Máster pone fichas en el mapa',
  'editar-fichas': 'Solo el Máster esconde, bloquea, estira y gira las fichas',
  'quitar-fichas': 'Solo el Máster quita fichas del mapa',
  'duplicar-fichas': 'Solo el Máster pone fichas en el mapa',
  'poner-pieza': 'Solo el Máster pone objetos en el mapa',
  'editar-pieza': 'Solo el Máster mueve y cambia los objetos del mapa',
  'quitar-pieza': 'Solo el Máster quita objetos del mapa',
  'crear-momento': 'Los momentos de una escena los prepara el Máster',
  'editar-momento': 'Los momentos de una escena los prepara el Máster',
  'cambiar-momento': 'Solo el Máster cambia el momento de la escena',
  'borrar-momento': 'Los momentos de una escena los prepara el Máster',
  'pausar-mesa': 'Solo el Máster para el movimiento',
  'musica': 'Solo el Máster pone la música',
  'traer-invocadas': 'Solo el Máster pone criaturas en el mapa',
  'descansar-invocadas': 'Solo el Máster cura a las criaturas',
  'aguantar-golpe': 'Solo el Máster tira por las criaturas',
  'quitar-invocadas': 'Solo el Máster quita criaturas del mapa',
  'al-combate': 'Solo el Máster mete a alguien en el combate',
  'fuera-del-combate': 'Solo el Máster saca a alguien del combate',
  'reloj-turno': 'Solo el Máster pone el reloj del turno',
  'niebla-trazo': 'Solo el Máster pinta la niebla',
  'niebla-entera': 'Solo el Máster pinta la niebla',
  'figura-poner': 'Solo el Máster dibuja en el mapa',
  'figura-editar': 'Solo el Máster dibuja en el mapa',
  'figura-quitar': 'Solo el Máster dibuja en el mapa',
  'poner-muros': 'Solo el Máster pone los muros',
  'quitar-muros': 'Solo el Máster pone los muros',
  'poner-luces': 'Solo el Máster pone las luces de la escena',
  'quitar-luces': 'Solo el Máster pone las luces de la escena',
  'ataque-criatura': 'Las criaturas las lleva el Máster',
  'resolver-ventana': 'Las criaturas las lleva el Máster',
  'resistencia-legendaria': 'Las criaturas las lleva el Máster',
  'conjuro-criatura': 'Las criaturas las lleva el Máster',
  'pasiva-criatura': 'Las criaturas las lleva el Máster',
  'espacios-criatura': 'Las criaturas las lleva el Máster',
  'reponer-criatura': 'Las criaturas las lleva el Máster',
  'poner-cosa': 'Solo el Máster pone cofres y vendedores en el mapa',
  'dejar-en-suelo': 'Solo el Máster deja botín nuevo en el mapa',
};

export function esAccionMesa<A extends { tipo: string }>(a: A): a is Extract<A, CuerpoAccionMesa> {
  return TIPOS_MESA.has(a.tipo);
}

/**
 * Por qué este rol no puede hacer la acción del tablero (null si puede). acciones.ts ya ha descartado al espectador y a
 * quien no ha elegido rol.
 */
export function motivoAccionMesa(e: Estado, a: CuerpoAccionMesa, rol: Rol): string | null {
  const soloDm = SOLO_DM_MESA[a.tipo];
  if (soloDm && rol.tipo !== 'dm') return soloDm;
  if (a.tipo === 'accion-comun') {
    if (!accionComun(a.comun)) return 'Esa acción no existe';
    if (rol.tipo === 'dm') return null;
    if (!e.personajes.some((p) => p.id === a.actorId)) return 'Las criaturas las lleva el Máster';
    return rol.tipo === 'jugador' && rol.personajeId === a.actorId ? null : 'Solo haces las acciones de tu personaje';
  }
  // P2: cualquiera ajusta una tirada que ve (Palabras cortantes sobre la de una criatura, Inspiración en la de otro); queda
  // en la nota quién lo hizo y el Máster lo puede deshacer
  if (a.tipo === 'ajustar-tirada' && rol.tipo !== 'dm') {
    const x = (e.registro ?? []).find((y) => y.id === a.entradaId);
    const t = x?.tipo === 'tirada' ? x.tirada : x?.tipo === 'lanzamiento' ? x.lanzamiento.tiradas.find((y) => y.tirada.id === a.tiradaId)?.tirada : undefined;
    if (t?.privada) return 'Esa tirada no la ves';
    if (a.atajo && !(rol.tipo === 'jugador' && rol.personajeId === a.atajo.personajeId)) return 'Solo gastas los recursos de tu personaje';
  }
  if (a.tipo === 'responder-ventana' && rol.tipo !== 'dm') {
    return rol.tipo === 'jugador' && rol.personajeId === a.actorId ? null : 'Solo respondes por tu personaje';
  }
  if (a.tipo === 'salvar-pendiente') return motivoResolver(e, a.actorId, rol) ?? (a.atajo && a.atajo.personajeId !== a.actorId ? 'Solo gastas los recursos de tu personaje' : null);
  if (a.tipo === 'mejorar-ataque') return rol.tipo === 'dm' || (rol.tipo === 'jugador' && rol.personajeId === a.personajeId) ? null : 'Solo gastas los recursos de tu personaje';
  if (a.tipo === 'mover-invocada') {
    return rol.tipo === 'dm' || (rol.tipo === 'jugador' && rol.personajeId === a.personajeId) ? motivoPedirMover(e, a.actorId, a.personajeId) ?? (rol.tipo === 'jugador' && fichasDe(e).some((f) => f.actorId === a.actorId && cruzaMuro(e, f, a)) ? 'Hay un muro en medio' : null) : 'Solo mueves lo que has invocado tú';
  }
  if (a.tipo === 'cambiar-con-invocada') {
    const p = e.personajes.find((x) => x.id === a.personajeId);
    return rol.tipo === 'dm' || (rol.tipo === 'jugador' && rol.personajeId === a.personajeId) ? motivoCambiar(e, a.personajeId, p && rasgoDe(e, p, a.habilidadId), a.actorId) : 'Solo te cambias de sitio con lo tuyo';
  }
  if (a.tipo === 'explorar') {
    if (rol.tipo !== 'dm' && !(rol.tipo === 'jugador' && rol.personajeId === a.personajeId)) return 'Solo guardas lo que explora tu personaje';
    return motivoExplorado(a.celdas, a.reinicio);
  }
  if (a.tipo === 'puerta' && rol.tipo !== 'dm') {
    const x = escena(e, a.escenaId);
    const motivo = motivoPuertaJugador(x?.muros?.find((m) => m.id === a.muroId));
    if (motivo) return motivo;
    if (rol.tipo !== 'jugador' || escenaDe(e, rol.personajeId)?.id !== a.escenaId) return 'Solo abres las puertas de la escena en la que estás';
    return null;
  }
  if (a.tipo === 'mover-fichas') {
    const quien = { esDm: rol.tipo === 'dm', personajes: rol.tipo === 'jugador' ? [rol.personajeId] : [] };
    for (const m of a.movs) {
      const f = ficha(e, m.fichaId);
      if (!f) continue; // ya no está: lo dice el reductor
      const motivo = motivoMover(e, f, quien);
      if (motivo) return motivo;
      // Los muros paran a los jugadores (M-7); el Máster los atraviesa
      if (!quien.esDm && !a.teleporta && cruzaMuro(e, f, m, m.ruta)) return 'Hay un muro en medio';
    }
    // Quien cae es la ficha que se mueve, y nadie más
    const c = a.caida?.plan;
    if (c && (a.movs.length !== 1 || a.movs[0].fichaId !== c.fichaId || ficha(e, c.fichaId)?.actorId !== c.actorId)) return 'Esa caída no es de esa ficha';
  }
  return null;
}

const fichaQueExiste = (e: Estado, id: string): Ficha => {
  const f = ficha(e, id);
  // Los objetos del mapa tienen sus acciones (piezas.ts): estas redondean a media casilla y miran al actor
  if (!f || f.pieza) throw new ErrorAccion('Esa ficha ya no está en el mapa');
  return f;
};

const ponerFichas = (e: Estado, fichas: Ficha[]): Estado => {
  const { fichas: _fuera, ...sin } = e;
  return fichas.length ? { ...sin, fichas } : sin;
};

/**
 * D-2: las criaturas quitadas del mapa salen del combate con la misma pieza que retirarlas desde la cinta
 * (`quitarDeIniciativa`: si era su turno, pasa al siguiente) y dejan de esperar a tirar. Queda dicho en el registro: lo que
 * todos veían, para todos; lo escondido, solo para el Máster. Ctrl+Z lo devuelve todo con la ficha (es una sola acción).
 * `antes`: el estado con las fichas aún puestas, para saber qué se veía.
 */
function sacarAlQuitar(antes: Estado, e: Estado, ids: string[], a: { fecha: number; id?: string; quien?: { actor: string } }): Estado {
  let r = quitarDeIniciativa(e, ids, a.fecha);
  const enc = r.encuentro;
  if (enc?.esperando) {
    const esperando = enc.esperando.filter((id) => !ids.includes(id));
    const { esperando: _fuera, ...resto } = enc;
    r = { ...r, encuentro: esperando.length ? { ...resto, esperando } : resto };
  }
  const seVeia = (id: string) => fichasDe(antes).some((f) => f.actorId === id && fichaALaVista(antes, f));
  const nombres = (xs: string[]) => xs.map((id) => actorDe(antes, id)?.nombre ?? 'Una criatura').join(', ');
  const autor = a.quien?.actor || 'DM';
  const base = a.id ?? String(a.fecha);
  const vistas = ids.filter(seVeia), escondidas = ids.filter((id) => !seVeia(id));
  const nota = (xs: string[]) => `saca del combate a ${nombres(xs)} al quitar ${xs.length === 1 ? 'su ficha' : 'sus fichas'} del mapa`;
  if (vistas.length) r = anotar(r, { id: `${base}:fuera-combate`, fecha: a.fecha, autor, quien: 'dm', tipo: 'mensaje', emote: true, texto: nota(vistas) });
  if (escondidas.length) r = anotar(r, { id: `${base}:fuera-combate-dm`, fecha: a.fecha, autor, quien: 'dm', tipo: 'mensaje', emote: true, para: 'dm', texto: nota(escondidas) });
  return r;
}

function comprobarPosicion(x: number, y: number) {
  const m = motivoPosicion(x, y);
  if (m) throw new ErrorAccion(m);
}

function comprobarCuantas(n: number) {
  if (n < 1) throw new ErrorAccion('No hay ninguna ficha');
  if (n > FICHAS_DE_GOLPE) throw new ErrorAccion(`Como mucho ${FICHAS_DE_GOLPE} fichas de golpe`);
}

/** Fichas en una escena nueva o con más: que no se pase del máximo. */
function comprobarCabenEn(e: Estado, escenaId: string, mas: number) {
  if (fichasDeEscena(e, escenaId).length + mas > FICHAS_POR_ESCENA) {
    throw new ErrorAccion(`Una escena aguanta ${FICHAS_POR_ESCENA} fichas: quita alguna antes`);
  }
}

const existe = (e: Estado, id: string): Escena => {
  const x = escena(e, id);
  if (!x) throw new ErrorAccion(momento(e, id) ? 'Eso es de toda la escena: hazlo con el momento puesto, no mientras lo preparas' : 'Esa escena ya no existe');
  return x;
};
/** La escena, o el momento que se prepara: lo que es de cada uno (imagen, cuadrícula, muros, luces…) se cambia igual. */
const escenaOMomento = (e: Estado, id: string): Escena => momento(e, id) ?? existe(e, id);
const existeMomento = (e: Estado, id: string): Momento => {
  const x = momento(e, id);
  if (!x || !escena(e, x.momentoDe)) throw new ErrorAccion('Ese momento ya no existe');
  return x;
};
/** Con el mapa que llega en la misma acción ya en Recursos. */
function conDocumento(e: Estado, d: Documento | undefined, fecha: number): Estado {
  if (!d) return e;
  const m = validarDocumento(e, d);
  if (m) throw new ErrorAccion(m);
  return guardarDocumento(e, d, fecha);
}
/** Los momentos en los que sale un objeto son de su escena. */
function comprobarMomentos(e: Estado, escenaId: string, ids: string[] | undefined) {
  if (!ids?.length) return;
  const hay = new Set(momentosDe(e, escenaId).map((m) => m.id));
  if (!ids.every((id) => hay.has(id))) throw new ErrorAccion('Ese momento ya no existe');
}
const recursoDe = (e: Estado) => (id: string | undefined) => (id ? (e.documentos ?? []).find((d) => d.id === id) : undefined);

/** El mapa de una escena tiene que ser una imagen de Recursos que siga ahí. */
function comprobarMapa(e: Estado, mapaId: string | undefined) {
  if (!mapaId) return;
  const d = (e.documentos ?? []).find((y) => y.id === mapaId);
  if (!d?.recurso || !d.imagenUrl) throw new ErrorAccion('Ese mapa ya no está en Recursos');
}

const conMesa = (e: Estado, m: MesaEscenas | undefined): Estado => {
  const { mesa: _fuera, ...sin } = e;
  return m && Object.keys(m).length ? { ...sin, mesa: m } : sin;
};

/** Mover al grupo o a alguien de escena no quita «Parar el movimiento». */
const conPausa = (antes: MesaEscenas, m: MesaEscenas): MesaEscenas => (antes.pausa ? { ...m, pausa: true } : m);

/** La escena principal recién hecha: sin mapa, a la vista y con su id fijo (dos pestañas del Máster no la duplican). */
const conPrincipal = (fecha: number): Escena => ({ id: ID_PRINCIPAL, nombre: NOMBRE_PRINCIPAL, visible: true, principal: true, creada: fecha, actualizada: fecha });

/**
 * Lo que había puesto en una escena que se borra: lo del suelo va al alijo (nada se pierde) y los cofres y las tiendas
 * dejan de estar en el mapa. Si la party no veía la escena, lo suyo llega al alijo oculto: aún no lo ha encontrado.
 */
function vaciarMapa(e: Estado, escenaId: string, seVeia: boolean): Estado {
  const sin = <T extends { mapa?: SitioMapa }>(l: T[] | undefined): T[] | undefined =>
    (l?.some((c) => c.mapa?.escenaId === escenaId) ? l.map((c) => { if (c.mapa?.escenaId !== escenaId) return c; const { mapa: _m, ...r } = c; return r as T; }) : l);
  const enElla = (o: Objeto) => o.propietario.tipo === 'suelo' && o.propietario.escenaId === escenaId;
  const cofres = sin(e.cofres), tiendas = sin(e.tiendas);
  // Las monedas que la party veía van a la bolsa común; las que no había encontrado se van con la escena
  const tesoro = e.objetos.filter((o) => seVeia && enElla(o) && o.monedas && o.acceso !== 'ninguno').reduce((s, o) => sumar(s, o.monedas!), e.party.tesoro);
  return {
    ...e, ...(cofres ? { cofres } : {}), ...(tiendas ? { tiendas } : {}), party: tesoro === e.party.tesoro ? e.party : { ...e.party, tesoro },
    objetos: e.objetos.some(enElla)
      ? e.objetos.filter((o) => !(o.monedas && enElla(o))).map((o) => (enElla(o) ? { ...o, propietario: { tipo: 'alijo' as const }, posicion: undefined, ...(seVeia ? {} : { acceso: 'ninguno' as const }) } : o))
      : e.objetos,
  };
}

/** Aplica la acción del tablero al estado. Lanza ErrorAccion si ya no vale. */
export function reducirMesa(e: Estado, a: CuerpoAccionMesa & { fecha: number; id?: string; quien?: { actor: string } }): Estado {
  const lista = escenasDe(e);
  // Los encuentros preparados y los momentos guardados van detrás, en la misma lista: cambiar las escenas no los toca, ni al revés
  const poner = (soloEscenas: Escena[], encuentros: Escena[] = preparadosDe(e), momentos: Escena[] = momentosTodos(e)): Estado => {
    const { escenas: _fuera, ...sin } = e;
    const escenas = [...soloEscenas, ...encuentros, ...momentos];
    return escenas.length ? { ...sin, escenas } : sin;
  };
  switch (a.tipo) {
    case 'crear-escena': {
      if (escena(e, a.escenaId)) throw new ErrorAccion('Esa escena ya existe');
      const m = motivoNombreEscena(a.nombre, a.carpeta);
      if (m) throw new ErrorAccion(m);
      comprobarMapa(e, a.mapaId);
      const base: Escena = { id: a.escenaId, nombre: '', creada: a.fecha, actualizada: a.fecha };
      return poner([...lista, conCambios(base, { nombre: a.nombre, carpeta: a.carpeta, mapaId: a.mapaId, visible: !!a.visible }, a.fecha)]);
    }
    case 'editar-escena': {
      const x = escenaOMomento(e, a.escenaId);
      // Un momento nunca está a la vista por su cuenta: se enseña con `cambiar-momento`
      if (x.momentoDe && (a.cambios.visible !== undefined || a.cambios.carpeta !== undefined)) throw new ErrorAccion('Un momento va siempre con su escena');
      // La principal está siempre a la vista y suelta, arriba del todo
      if (x.principal && a.cambios.visible === false) throw new ErrorAccion('La escena principal está siempre a la vista: es adonde vuelven los jugadores');
      if (x.principal && a.cambios.carpeta) throw new ErrorAccion('La escena principal va siempre arriba, fuera de las carpetas');
      const m = motivoNombreEscena(a.cambios.nombre, a.cambios.carpeta);
      if (m) throw new ErrorAccion(m);
      if (a.cambios.mapaId) comprobarMapa(e, a.cambios.mapaId);
      const mg = motivoCuadricula(a.cambios.cuadricula) ?? motivoDificil(a.cambios.dificil) ?? motivoDificil(a.cambios.sombra, 'sombra') ?? motivoVision(a.cambios.vision);
      if (mg) throw new ErrorAccion(mg);
      // La escena en la que está alguien no puede volver a quedar preparada: los jugadores dejarían de verla
      const m2 = e.mesa ?? {};
      if (a.cambios.visible === false && (m2.activa === x.id || Object.values(m2.jugadores ?? {}).includes(x.id))) {
        throw new ErrorAccion('Hay jugadores en esa escena: llévalos a otra antes de esconderla');
      }
      const otraImagen = !!x.momentoDe && a.cambios.mapaId !== undefined && (a.cambios.mapaId || undefined) !== x.mapaId;
      return conEscena(e, conCambios(otraImagen ? sinEstrenar(x) : x, a.cambios, a.fecha));
    }
    case 'duplicar-escena': {
      const x = existe(e, a.escenaId);
      if (escena(e, a.copiaId)) throw new ErrorAccion('Esa escena ya existe');
      // La copia sale preparada, justo detrás de la original (y la copia de la principal es una escena más)
      const { visible: _v, principal: _p, ...resto } = x;
      const copia: Escena = { ...resto, id: a.copiaId, nombre: nombreCopia(x.nombre, lista.map((y) => y.nombre)), creada: a.fecha, actualizada: a.fecha };
      const i = lista.findIndex((y) => y.id === x.id);
      // Las criaturas y los personajes no se copian (están donde están); los objetos del mapa son del decorado: sí
      const suyos = momentosDe(e, x.id), nuevoId = new Map(suyos.map((m, n) => [m.id, `${copia.id}-momento-${n + 1}`]));
      const momentos = suyos.map((m) => ({ ...m, id: nuevoId.get(m.id)!, momentoDe: copia.id }));
      if (copia.momento) copia.momento = nuevoId.get(copia.momento);
      const piezas = piezasDeEscena(e, x.id).map((p, n) => armarPieza(copia.id, {
        ...datosPieza(p), piezaId: `${copia.id}-pieza-${n + 1}`, momentos: p.pieza.momentos?.flatMap((id) => nuevoId.get(id) ?? []),
      }, a.fecha));
      return ponerFichas(poner([...lista.slice(0, i + 1), copia, ...lista.slice(i + 1)], undefined, [...momentosTodos(e), ...momentos]), [...fichasDe(e), ...piezas]);
    }
    case 'borrar-escena': {
      if (existe(e, a.escenaId).principal) throw new ErrorAccion('La escena principal no se puede borrar: es adonde vuelven los jugadores');
      const quedan = lista.filter((y) => y.id !== a.escenaId);
      // Sus fichas se van con ella (los personajes y las criaturas siguen en la campaña)
      const sinFichas = ponerFichas(poner(quedan, undefined, momentosTodos(e).filter((m) => m.momentoDe !== a.escenaId)), fichasDe(e).filter((f) => f.escenaId !== a.escenaId));
      const sinEscena = vaciarMapa(sinFichas, a.escenaId, !!existe(e, a.escenaId).visible);
      return conMesa(sinEscena, limpiarMesa(e.mesa, new Set(quedan.map((y) => y.id))));
    }
    case 'ordenar-escenas': {
      const pos = new Map(a.orden.map((id, i) => [id, i]));
      const ordenadas = [...lista].sort((x, y) => (pos.get(x.id) ?? Infinity) - (pos.get(y.id) ?? Infinity));
      return poner(ordenadas);
    }
    case 'activar-escena': {
      const destino = a.escenaId ? existe(e, a.escenaId) : null;
      // Llevar a alguien a una escena preparada la pone a la vista
      const conVista = destino && !destino.visible ? poner(lista.map((y) => (y.id === destino.id ? conCambios(y, { visible: true }, a.fecha) : y))) : e;
      const m = e.mesa ?? {};
      if (!a.personajes) {
        if (!destino) throw new ErrorAccion('Elige a qué escena llevar al grupo');
        return conMesa(conVista, conPausa(m, { activa: destino.id }));
      }
      const jugadores = { ...(m.jugadores ?? {}) };
      for (const pj of a.personajes) {
        if (!e.personajes.some((p) => p.id === pj)) throw new ErrorAccion('Ese personaje ya no existe');
        // Llevarlo a la escena del grupo es lo mismo que devolverlo con todos
        if (!destino || destino.id === m.activa) delete jugadores[pj];
        else jugadores[pj] = destino.id;
      }
      return conMesa(conVista, conPausa(m, { ...(m.activa ? { activa: m.activa } : {}), ...(Object.keys(jugadores).length ? { jugadores } : {}) }));
    }
    case 'ensenar-mapas': {
      const docs = e.documentos ?? [];
      if (!docs.some((d) => esMapa(d) && d.compartido !== 'todos')) return e;
      return { ...e, documentos: docs.map((d) => (esMapa(d) && d.compartido !== 'todos' ? { ...d, compartido: 'todos' } : d)) };
    }
    case 'asegurar-principal':
      return principalDe(e) ? e : poner([conPrincipal(a.fecha), ...lista]);
    case 'retirar-de-escena': {
      // Hace falta la principal para volver a ella (en una campaña de antes, se crea ahora)
      const base = principalDe(e) ? e : poner([conPrincipal(a.fecha), ...lista]);
      const principal = principalDe(base)!;
      const m = e.mesa ?? {};
      const jugadores = { ...(m.jugadores ?? {}) };
      // Si el grupo está en la principal (o en ninguna), basta con devolverlo con todos
      const grupoEnPrincipal = !m.activa || m.activa === principal.id || !escena(base, m.activa);
      for (const pj of a.personajes) {
        if (!e.personajes.some((p) => p.id === pj)) throw new ErrorAccion('Ese personaje ya no existe');
        if (grupoEnPrincipal) delete jugadores[pj];
        else jugadores[pj] = principal.id;
      }
      // Si ya no queda nadie en la escena del grupo, el grupo entero está en la principal
      if (!grupoEnPrincipal && e.personajes.length && e.personajes.every((p) => jugadores[p.id] === principal.id)) return conMesa(base, conPausa(m, { activa: principal.id }));
      return conMesa(base, conPausa(m, { ...(m.activa ? { activa: m.activa } : {}), ...(Object.keys(jugadores).length ? { jugadores } : {}) }));
    }
    case 'reglas-mesa': {
      const m = motivoReglasMesa(a.reglas);
      if (m) throw new ErrorAccion(m);
      const reglas = e.party.reglas ?? {};
      const r = { ...e, party: { ...e.party, reglas: { ...reglas, mesa: { ...(reglas.mesa ?? {}), ...a.reglas } } } };
      // Con combate: los empates se reordenan con la regla nueva y el servidor sabe qué puede cambiar cada jugador
      if (!r.encuentro) return r;
      const conOrden = reordenarConRegla(r);
      return { ...conOrden, encuentro: { ...conOrden.encuentro!, permisoJugadores: reglasMesaDe(conOrden).iniciativaJugadores } };
    }
    case 'guardar-preparado': {
      const m = motivoPreparado(a.nombre, a.datos);
      if (m) throw new ErrorAccion(m);
      if (escena(e, a.preparadoId)) throw new ErrorAccion('Eso es una escena, no un encuentro');
      const ya = preparado(e, a.preparadoId);
      const { notas, faltan, escenaId, criaturas } = a.datos;
      const x: Escena = {
        id: a.preparadoId, nombre: a.nombre.trim(), creada: ya?.creada ?? a.fecha, actualizada: a.fecha,
        encuentro: { criaturas, ...(escenaId ? { escenaId } : {}), ...(faltan?.length ? { faltan } : {}), ...(notas?.trim() ? { notas } : {}) },
      };
      const todos = preparadosDe(e);
      return poner(lista, ya ? todos.map((y) => (y.id === x.id ? x : y)) : [...todos, x]);
    }
    case 'borrar-preparado': {
      if (!preparado(e, a.preparadoId)) throw new ErrorAccion('Ese encuentro ya no está');
      return poner(lista, preparadosDe(e).filter((y) => y.id !== a.preparadoId));
    }
    case 'poner-fichas': {
      existe(e, a.escenaId);
      comprobarCuantas(a.fichas.length);
      comprobarCabenEn(e, a.escenaId, a.fichas.length);
      // Las criaturas nuevas, de una plantilla del bestiario que siga ahí
      const nuevas = a.instancias ?? [];
      for (const i of nuevas) {
        if (!i.criaturaId || !(e.bestiario ?? []).some((c) => c.id === i.criaturaId)) throw new ErrorAccion('Esa criatura ya no está en el bestiario');
      }
      const conCriaturas = nuevas.length ? anadirInstancias(e, nuevas) : e;
      const fichas = [...fichasDe(conCriaturas)];
      const ids = new Set(fichas.map((f) => f.id));
      for (const n of a.fichas) {
        if (ids.has(n.fichaId)) throw new ErrorAccion('Esa ficha ya existe');
        if (!actorDe(conCriaturas, n.actorId)) throw new ErrorAccion('Ese personaje o criatura ya no está en la campaña');
        comprobarPosicion(n.x, n.y);
        const forma = motivoAltura(n.altura) ?? motivoTam(n.tam);
        if (forma) throw new ErrorAccion(forma);
        if (fichas.some((f) => f.escenaId === a.escenaId && f.actorId === n.actorId)) {
          throw new ErrorAccion(`${nombreFicha(conCriaturas, n)} ya está en esta escena`);
        }
        ids.add(n.fichaId);
        fichas.push({
          id: n.fichaId, escenaId: a.escenaId, actorId: n.actorId, x: aMedia(n.x), y: aMedia(n.y),
          ...(n.altura ? { altura: n.altura } : {}), ...(n.tam ? { tam: { ancho: n.tam.ancho, alto: n.tam.alto } } : {}), ...(giroNormal(n.giro) ? { giro: giroNormal(n.giro) } : {}),
          ...(n.oculta ? { oculta: true as const } : {}), creada: a.fecha, actualizada: a.fecha,
        });
      }
      return ponerFichas(conCriaturas, fichas);
    }
    case 'mover-fichas': {
      comprobarCuantas(a.movs.length);
      const porId = new Map(a.movs.map((m) => [m.fichaId, m]));
      for (const m of a.movs) {
        const f = fichaQueExiste(e, m.fichaId);
        if (f.bloqueada) throw new ErrorAccion(`${nombreFicha(e, f)} está bloqueada`);
        comprobarPosicion(m.x, m.y);
        const ma = motivoAltura(m.altura);
        if (ma) throw new ErrorAccion(ma);
      }
      const c = a.caida;
      if (c && ficha(e, c.plan.fichaId)?.altura !== c.plan.pies) throw new ErrorAccion('Ya no está a esa altura');
      const caido = c ? anotar(aplicarCaida(e, c.plan), c.entrada) : e;
      // Las áreas que pisa por el camino (quien se teletransporta no pisa nada: lo suyo es solo dónde acaba)
      const movidas = a.movs.map((m) => {
        const f = ficha(e, m.fichaId)!;
        return { ficha: f, ruta: m.ruta, hasta: { x: aMedia(m.x), y: aMedia(m.y) }, altura: m.altura === undefined ? f.altura : m.altura ?? undefined };
      });
      const pisado = a.teleporta ? caido : barrerAlAndar(apuntarPisadas(caido, movidas), movidas);
      return ponerFichas(apuntarRecta(pisado, movidas, !!a.teleporta || !!a.arrastradas || !!c), fichasDe(e).map((f) => {
        const m = porId.get(f.id);
        if (!m) return f;
        const { altura: _a, ...resto } = f;
        const altura = m.altura === undefined ? f.altura : m.altura ?? undefined;
        return { ...resto, x: aMedia(m.x), y: aMedia(m.y), ...(altura ? { altura } : {}), actualizada: a.fecha };
      }));
    }
    case 'editar-fichas': {
      comprobarCuantas(a.fichaIds.length);
      for (const id of a.fichaIds) fichaQueExiste(e, id);
      const ma = motivoAltura(a.cambios.altura) ?? motivoTam(a.cambios.tam);
      if (ma) throw new ErrorAccion(ma);
      if (a.cambios.x !== undefined || a.cambios.y !== undefined) {
        if (a.fichaIds.length !== 1) throw new ErrorAccion('El sitio nuevo se da de una en una');
        comprobarPosicion(a.cambios.x ?? 0, a.cambios.y ?? 0);
      }
      const sel = new Set(a.fichaIds);
      const c = a.cambios;
      return ponerFichas(e, fichasDe(e).map((f) => {
        if (!sel.has(f.id)) return f;
        const { oculta: _o, bloqueada: _b, altura: _a, tam: _t, giro: _g, ...resto } = f;
        const giro = c.giro === undefined ? f.giro : giroNormal(c.giro);
        const sitio = { x: c.x === undefined ? f.x : aMedia(c.x), y: c.y === undefined ? f.y : aMedia(c.y) };
        const tam = c.tam === undefined ? f.tam : c.tam ?? undefined;
        const oculta = c.oculta === undefined ? !!f.oculta : c.oculta;
        const bloqueada = c.bloqueada === undefined ? !!f.bloqueada : c.bloqueada;
        const altura = c.altura === undefined ? f.altura : c.altura ?? undefined;
        return {
          ...resto, ...sitio, ...(giro ? { giro } : {}), ...(altura ? { altura } : {}), ...(tam ? { tam: { ancho: tam.ancho, alto: tam.alto } } : {}), ...(oculta ? { oculta: true as const } : {}), ...(bloqueada ? { bloqueada: true as const } : {}),
          actualizada: a.fecha,
        };
      }));
    }
    case 'quitar-fichas': {
      comprobarCuantas(a.fichaIds.length);
      for (const id of a.fichaIds) fichaQueExiste(e, id);
      const fuera = new Set(a.fichaIds);
      const sinFichas = ponerFichas(e, fichasDe(e).filter((f) => !fuera.has(f.id)));
      // D-2: la criatura que se queda sin ficha en ningún mapa sale también del combate (si era su turno, pasa al siguiente)
      const salen = salenDelCombate(e, a.fichaIds);
      return salen.length ? sacarAlQuitar(e, sinFichas, salen, a) : sinFichas;
    }
    case 'poner-pieza': {
      existe(e, a.escenaId);
      if (fichasDe(e).some((f) => f.id === a.pieza.piezaId)) throw new ErrorAccion('Ese objeto ya está en el mapa');
      if (piezasDeEscena(e, a.escenaId).length >= PIEZAS_POR_ESCENA) throw new ErrorAccion(`Una escena aguanta ${PIEZAS_POR_ESCENA} objetos: quita alguno antes`);
      const m = motivoPieza(a.pieza);
      if (m) throw new ErrorAccion(m);
      comprobarMomentos(e, a.escenaId, a.pieza.momentos);
      return ponerFichas(e, [...fichasDe(e), armarPieza(a.escenaId, { ...a.pieza, orden: a.pieza.orden ?? ordenNuevo(e, a.escenaId) }, a.fecha)]);
    }
    case 'editar-pieza': {
      const f = pieza(e, a.piezaId);
      if (!f) throw new ErrorAccion('Ese objeto ya no está en el mapa');
      const { x, y, ancho, alto, giro } = a.cambios;
      if (f.bloqueada && a.cambios.bloqueada !== false && [x, y, ancho, alto, giro].some((v) => v !== undefined)) throw new ErrorAccion(`${f.pieza.nombre} está bloqueado`);
      comprobarMomentos(e, f.escenaId, a.cambios.momentos);
      const nueva = conCambiosPieza(f, a.cambios, a.fecha);
      const m = motivoPieza(datosPieza(nueva));
      if (m) throw new ErrorAccion(m);
      return ponerFichas(e, fichasDe(e).map((z) => (z.id === f.id ? nueva : z)));
    }
    case 'quitar-pieza': {
      if (!pieza(e, a.piezaId)) throw new ErrorAccion('Ese objeto ya no está en el mapa');
      return ponerFichas(e, fichasDe(e).filter((f) => f.id !== a.piezaId));
    }
    case 'crear-momento': {
      const x = existe(e, a.escenaId);
      const m = motivoNombreMomento(a.nombre);
      if (m) throw new ErrorAccion(m);
      const ya = momentosDe(e, x.id), nuevos = ya.length ? [a.momentoId] : [a.inicialId, a.momentoId];
      if (ya.length + nuevos.length > MOMENTOS_MAX) throw new ErrorAccion(`Una escena aguanta ${MOMENTOS_MAX} momentos: borra alguno antes`);
      if (new Set(nuevos).size !== nuevos.length || nuevos.some((id) => (e.escenas ?? []).some((y) => y.id === id))) throw new ErrorAccion('Ese momento ya existe');
      const con = conDocumento(e, a.documento, a.fecha);
      const mapaId = a.documento?.id ?? a.mapaId ?? x.mapaId;
      comprobarMapa(con, mapaId);
      const base = (id: string, nombre: string): Momento => ({ id, nombre: nombre.trim(), momentoDe: x.id, creada: a.fecha, actualizada: a.fecha });
      const inicial = ya.length ? [] : [guardarEn({ ...base(a.inicialId, NOMBRE_INICIAL), ...(x.visible ? { estrenado: true as const } : {}) }, x, a.fecha)];
      const nuevo = guardarEn(base(a.momentoId, a.nombre), conImagen(x, mapaId, recursoDe(con)), a.fecha);
      const escenas = [...(con.escenas ?? []).map((y) => (y.id === x.id && inicial.length ? { ...y, momento: a.inicialId, actualizada: a.fecha } : y)), ...inicial, nuevo];
      const deCopia = { ...con, escenas };
      return x.momento ? ponerFichas(deCopia, fichasConCopia(con, x.momento, a.momentoId)) : deCopia;
    }
    case 'editar-momento': {
      const f = existeMomento(e, a.momentoId), x = existe(e, f.momentoDe);
      const m = a.nombre !== undefined && motivoNombreMomento(a.nombre);
      if (m) throw new ErrorAccion(m);
      const con = conDocumento(e, a.documento, a.fecha);
      const mapaId = a.documento?.id ?? a.mapaId;
      if (mapaId) comprobarMapa(con, mapaId);
      const conNombre = a.nombre !== undefined ? conEscena(con, { ...f, nombre: a.nombre.trim(), actualizada: a.fecha }) : con;
      if (mapaId === undefined) return conNombre;
      // La imagen del que está puesto es la de la escena
      const fila = momento(conNombre, f.id)!;
      const destino = x.momento === f.id ? x : mapaId === fila.mapaId ? fila : sinEstrenar(fila);
      return conEscena(conNombre, { ...conImagen(destino, mapaId, recursoDe(con)), actualizada: a.fecha });
    }
    case 'cambiar-momento': {
      const f = existeMomento(e, a.momentoId), x = existe(e, f.momentoDe);
      if (x.momento === f.id) return e;
      const antes = momento(e, x.momento);
      const visto = x.visible ? { estrenado: true as const } : {};
      const r = conEscena(conEscena(e, ponerMomento(x, f, a.fecha)), { ...f, ...visto });
      return antes ? conEscena(r, { ...guardarEn(antes, x, a.fecha), ...visto }) : r;
    }
    case 'borrar-momento': {
      const f = existeMomento(e, a.momentoId), x = existe(e, f.momentoDe);
      if (x.momento === f.id) throw new ErrorAccion('Es el que está puesto: cambia a otro antes de borrarlo');
      const quedan = momentosDe(e, x.id).filter((m) => m.id !== f.id);
      // Con uno solo ya no hay nada que cambiar: la escena vuelve a ser una escena normal
      const ultimo = quedan.length < 2;
      const fichas = fichasSinMomento(e, f.id, ultimo);
      const { momento: _m, ...normal } = x;
      const escenas = (e.escenas ?? []).filter((y) => (ultimo ? y.momentoDe !== x.id : y.id !== f.id)).map((y) => (ultimo && y.id === x.id ? { ...normal, actualizada: a.fecha } : y));
      return ponerFichas({ ...e, escenas }, fichas);
    }
    case 'duplicar-fichas': {
      comprobarCuantas(a.copias.length);
      let x = e;
      const fichas = [...fichasDe(e)];
      for (const c of a.copias) {
        const f = fichaQueExiste(e, c.fichaId);
        if (fichas.some((y) => y.id === c.copiaId)) throw new ErrorAccion('Esa ficha ya existe');
        comprobarPosicion(c.x, c.y);
        const original = (x.instancias ?? []).find((i) => i.id === f.actorId);
        if (!original?.criaturaId) throw new ErrorAccion(`${nombreFicha(e, f)} no se puede duplicar: solo las criaturas del bestiario`);
        const p = prepararInstancias(x, original.criaturaId, 1, { idBase: c.copiaId, ahora: a.fecha, oculta: !!original.oculta });
        if (!p.ok) throw new ErrorAccion(p.motivo);
        x = anadirInstancias(x, p.instancias);
        // La copia de una desconocida también lo es: duplicarla no destapa su nombre
        const oculto = original.desconocida && camposNombreOculto(x, p.instancias[0].id, true);
        if (oculto) x = editarInstancia(x, p.instancias[0].id, oculto);
        const { bloqueada: _b, ...resto } = f;
        fichas.push({ ...resto, id: c.copiaId, actorId: p.instancias[0].id, x: aMedia(c.x), y: aMedia(c.y), creada: a.fecha, actualizada: a.fecha });
      }
      const porEscena = new Map<string, number>();
      for (const c of a.copias) {
        const esc = fichaQueExiste(e, c.fichaId).escenaId;
        porEscena.set(esc, (porEscena.get(esc) ?? 0) + 1);
      }
      for (const [esc, n] of porEscena) comprobarCabenEn(e, esc, n);
      return ponerFichas(x, fichas);
    }
    case 'accion-comun': {
      try {
        return hacerAccionComun(e, a.actorId, a.comun, !!a.adicional, a.entrada, a.extra);
      } catch (err) {
        throw new ErrorAccion((err as Error).message);
      }
    }
    case 'traer-invocadas': return traerInvocadas(e, a.personajeId, a.efectoId, a.fecha);
    case 'quitar-invocadas': return quitarInvocadas(e, a.ids, a.fecha);
    case 'descansar-invocadas': return descansarInvocadas(e, a.personajeId, a.efectoId);
    case 'aguantar-golpe': return resolverAguante(e, a.actorId, a.supera, a.entrada);
    case 'cambiar-con-invocada': {
      const p = e.personajes.find((x) => x.id === a.personajeId), h = p && rasgoDe(e, p, a.habilidadId);
      const motivo = motivoCambiar(e, a.personajeId, h, a.actorId);
      if (motivo) throw new ErrorAccion(motivo);
      let x = cambiarSitio(e, a.personajeId, a.actorId, a.fecha);
      if (h!.usosMax != null) x = gastarAccionActiva(x, a.personajeId, h!);
      if (h!.cambia!.pies && enTurnoDeCombate(x, a.personajeId)) x = moverse(x, a.personajeId, (economiaDe(x, a.personajeId).pies ?? 0) + h!.cambia!.pies);
      return gastarPorHabilidad(x, a.personajeId, a.habilidadId, true, e);
    }
    case 'mover-invocada': {
      comprobarPosicion(a.x, a.y);
      return pedirMover(e, a.actorId, { x: aMedia(a.x), y: aMedia(a.y) }, a.fecha);
    }
    case 'musica': {
      try {
        return { ...e, party: { ...e.party, musica: cambiarMusica(e.party.musica, a.cambio, a.fecha) } };
      } catch (err) {
        throw new ErrorAccion((err as Error).message);
      }
    }
    case 'pausar-mesa': {
      const m = e.mesa ?? {};
      const { pausa: _p, ...resto } = m;
      return conMesa(e, a.pausa ? { ...resto, pausa: true } : resto);
    }
    case 'al-combate': {
      const enc = e.encuentro ?? SIN_ENCUENTRO;
      const ya = new Set([...enc.orden.map((p) => p.id), ...(enc.esperando ?? [])]);
      const nuevos = [...new Set(a.actorIds)].filter((id) => !ya.has(id));
      for (const id of nuevos) if (!actorDe(e, id)) throw new ErrorAccion('Ese personaje o criatura ya no está');
      if (!nuevos.length && e.encuentro) return e;
      // Lo mete el Máster: deja dicho qué puede cambiar cada jugador de su iniciativa (lo mira el servidor)
      return { ...e, encuentro: { ...enc, esperando: [...(enc.esperando ?? []), ...nuevos], permisoJugadores: reglasMesaDe(e).iniciativaJugadores } };
    }
    case 'fuera-del-combate': {
      const enc = e.encuentro;
      if (!enc?.esperando) return e;
      const esperando = enc.esperando.filter((id) => !a.actorIds.includes(id));
      const { esperando: _fuera, ...resto } = enc;
      return { ...e, encuentro: esperando.length ? { ...resto, esperando } : resto };
    }
    case 'reloj-turno': {
      const enc = e.encuentro;
      if (!enc) throw new ErrorAccion('No hay ningún combate');
      const { reloj: _fuera, ...resto } = enc;
      if (a.segundos === null) return { ...e, encuentro: resto };
      if (!Number.isInteger(a.segundos) || a.segundos < 10 || a.segundos > 3600) throw new ErrorAccion('El reloj va de 10 segundos a una hora');
      return { ...e, encuentro: { ...resto, reloj: a.segundos } };
    }
    case 'niebla-trazo':
    case 'niebla-entera': {
      const x = existe(e, a.escenaId);
      let niebla;
      if (a.tipo === 'niebla-trazo') {
        const m = motivoTrazo(a.trazo);
        if (m) throw new ErrorAccion(m);
        niebla = conTrazo(x.niebla, a.trazo);
        const m2 = motivoNiebla(niebla);
        if (m2) throw new ErrorAccion(m2);
      } else {
        niebla = nieblaEntera(a.tapada);
      }
      const { niebla: _fuera, ...resto } = x;
      const nueva: Escena = { ...resto, ...(hayNiebla(niebla) ? { niebla } : {}), actualizada: a.fecha };
      return { ...e, escenas: (e.escenas ?? []).map((y) => (y.id === x.id ? nueva : y)) };
    }
    case 'figura-poner':
    case 'figura-editar':
    case 'figura-quitar': {
      const x = escenaOMomento(e, a.escenaId);
      const figuras = conError(() => (a.tipo === 'figura-poner' ? conFigura(x.figuras, a.figura)
        : a.tipo === 'figura-editar' ? editarFigura(x.figuras, a.figuraId, a.cambios)
        : quitarFiguras(x.figuras, a.figuraIds)));
      const { figuras: _fuera, ...resto } = x;
      return conEscena(e, { ...resto, ...(figuras.length ? { figuras } : {}), actualizada: a.fecha });
    }
    case 'poner-muros':
    case 'quitar-muros': {
      const x = escenaOMomento(e, a.escenaId);
      let muros: Muro[];
      if (a.tipo === 'poner-muros') {
        if (!Array.isArray(a.muros) || !a.muros.length) throw new ErrorAccion('No hay ningún muro');
        if (a.muros.length > MUROS_DE_GOLPE) throw new ErrorAccion(`Como mucho ${MUROS_DE_GOLPE} muros de golpe`);
        for (const m of a.muros) { const motivo = motivoMuro(m); if (motivo) throw new ErrorAccion(motivo); }
        muros = conMuros(x.muros, a.muros);
        const m2 = motivoMuros(muros);
        if (m2) throw new ErrorAccion(m2);
      } else {
        muros = a.todos ? [] : sinMuros(x.muros, a.muroIds ?? []);
      }
      const abiertas = limpiarAbiertas(x.abiertas, muros);
      const { muros: _m, abiertas: _a, ...resto } = x;
      return conEscena(e, { ...resto, ...(muros.length ? { muros } : {}), ...(abiertas.length ? { abiertas } : {}), actualizada: a.fecha });
    }
    case 'explorar': {
      const pj = e.personajes.find((p) => p.id === a.personajeId);
      if (!pj) throw new ErrorAccion('Ese personaje no existe');
      const explorado = juntarExplorado(pj.explorado, a.escenaId, a.reinicio, decodificar(a.celdas), a.fecha);
      if (!explorado) return e;
      return { ...e, personajes: e.personajes.map((p) => (p.id === pj.id ? { ...p, explorado } : p)) };
    }
    case 'puerta': {
      const x = escenaOMomento(e, a.escenaId);
      const m = x.muros?.find((y) => y.id === a.muroId);
      if (!m?.puerta) throw new ErrorAccion('Ahí no hay ninguna puerta');
      const ya = new Set(x.abiertas ?? []);
      if (a.abierta) ya.add(m.id); else ya.delete(m.id);
      const abiertas = limpiarAbiertas([...ya], x.muros ?? []);
      const { abiertas: _a, ...resto } = x;
      return conEscena(e, { ...resto, ...(abiertas.length ? { abiertas } : {}), actualizada: a.fecha });
    }
    case 'poner-cosa': {
      const s = a.sitio;
      if (s) { existe(e, s.escenaId); comprobarPosicion(s.x, s.y); }
      const cambia = <T extends { id: string; mapa?: SitioMapa; actualizada: number }>(l: T[] | undefined, quien: string): T[] => {
        if (!l?.some((c) => c.id === a.cosaId)) throw new ErrorAccion(`${quien} ya no existe`);
        return l.map((c) => {
          if (c.id !== a.cosaId) return c;
          const { mapa: _m, enCriatura: _c, ...sin } = c as T & { enCriatura?: string };
          return { ...sin, ...(a.instanciaId ? { enCriatura: a.instanciaId } : s ? { mapa: { escenaId: s.escenaId, x: Math.floor(s.x), y: Math.floor(s.y) } } : {}), actualizada: a.fecha } as T;
        });
      };
      if (a.instanciaId) {
        if (a.cosa !== 'tienda') throw new ErrorAccion('Un cofre va en una casilla: a una criatura se le apunta el botín en su ficha');
        if (!(e.instancias ?? []).some((i) => i.id === a.instanciaId)) throw new ErrorAccion('Esa criatura ya no está');
        const otra = (e.tiendas ?? []).find((t) => t.enCriatura === a.instanciaId && t.id !== a.cosaId);
        if (otra) throw new ErrorAccion(`Ya lleva ${otra.nombre}: quítasela antes`);
      }
      if (a.cosa === 'tienda') {
        if (e.tiendas?.some((t) => t.id === a.cosaId && t.de)) throw new ErrorAccion('Una trastienda no va en el mapa: pon su tienda');
        return { ...e, tiendas: cambia(e.tiendas, 'Esa tienda') };
      }
      if (!cofresDe(e).some((c) => c.id === a.cosaId)) throw new ErrorAccion('Ese cofre ya no existe');
      if (cofresDe(e).some((c) => c.id === a.cosaId && c.plantilla)) throw new ErrorAccion('Es una plantilla: crea un cofre con ella');
      return { ...e, cofres: cambia(e.cofres, 'Ese cofre') };
    }
    case 'dejar-en-suelo': {
      existe(e, a.sitio.escenaId);
      comprobarPosicion(a.sitio.x, a.sitio.y);
      if (!a.objetos.length) throw new ErrorAccion('No hay nada que dejar');
      const i = a.instanciaId ? (e.instancias ?? []).find((x) => x.id === a.instanciaId) : undefined;
      if (a.instanciaId && !i) throw new ErrorAccion('Esa criatura ya no está');
      if (i?.botinSuelto) throw new ErrorAccion(`${i.nombre} ya ha soltado su botín`);
      let r: Estado = i ? { ...e, instancias: e.instancias!.map((x) => (x.id === i.id ? { ...x, botinSuelto: true as const } : x)) } : e;
      for (const o of a.objetos) {
        if (r.objetos.some((x) => x.id === o.id)) continue; // la acción repetida
        const nuevo: Objeto = { ...o, propietario: enSuelo(a.sitio), equipadoEn: null };
        const motivo = validarObjeto(r, nuevo);
        if (motivo) throw new ErrorAccion(`${o.nombre}: ${motivo}`);
        r = nuevo.monedas ? { ...r, objetos: [...r.objetos, nuevo] } : registrarEnBiblioteca(crearObjeto(r, nuevo, 'DM', o.id), o.id, a.fecha);
      }
      return r;
    }
    case 'poner-luces':
    case 'quitar-luces': {
      const x = escenaOMomento(e, a.escenaId);
      let luces: LuzEscena[];
      if (a.tipo === 'poner-luces') {
        if (!Array.isArray(a.luces) || !a.luces.length) throw new ErrorAccion('No hay ninguna luz');
        if (a.luces.length > LUCES_MAX) throw new ErrorAccion(`Como mucho ${LUCES_MAX} luces de golpe`);
        for (const l of a.luces) { const motivo = motivoLuz(l); if (motivo) throw new ErrorAccion(motivo); }
        const ids = new Set(a.luces.map((l) => l.id));
        luces = [...(x.luces ?? []).filter((l) => !ids.has(l.id)), ...a.luces];
        const m2 = motivoLuces(luces);
        if (m2) throw new ErrorAccion(m2);
      } else {
        const fuera = new Set(a.luzIds ?? []);
        luces = (x.luces ?? []).filter((l) => !fuera.has(l.id));
      }
      const { luces: _l, ...resto } = x;
      return conEscena(e, { ...resto, ...(luces.length ? { luces } : {}), actualizada: a.fecha });
    }
    case 'ataque-criatura':
      return conError(() => (a.espera && (a.espera.quienes.length || a.espera.alMaster)
        ? anunciarAtaqueCriatura(e, a.plan, a.entrada, a.espera.hasta, a.espera.quienes, !!a.espera.alMaster)
        : aplicarAtaqueCriatura(e, a.plan, a.entrada)));
    case 'responder-ventana': {
      const { tipo: _t, fecha: _f, ...resto } = a;
      return conError(() => responderVentana(e, resto));
    }
    case 'resolver-ventana':
      return conError(() => resolverAtaqueCriatura(e, a.entradaId));
    case 'resistencia-legendaria':
      return conError(() => usarResistenciaLegendaria(e, a.entradaId, a.actorId));
    case 'ajustar-tirada': {
      // P3: con un atajo (Suerte, Palabras cortantes…), el ajuste y su gasto van juntos
      const { tipo: _t, fecha: _f, atajo, ...resto } = a;
      // En el golpe que espera (P1), quien usa un atajo ya ha respondido
      return conError(() => { const r = ajustarEnRegistro(e, resto); return atajo ? yaRespondio(gastarAtajo(r, atajo), a.entradaId, atajo.personajeId) : r; });
    }
    case 'conjuro-criatura':
      return conError(() => {
        if ((e.registro ?? []).some((x) => x.id === a.entrada?.id)) return e;
        const r = aplicarConjuroCriatura(e, a.plan);
        return a.entrada ? anotar(r, a.entrada) : r;
      });
    case 'pasiva-criatura':
      return conError(() => encenderPasiva(e, a.instanciaId, a.habilidadId, a.encendida));
    case 'espacios-criatura':
      return conError(() => fijarEspaciosCriatura(e, a.instanciaId, a.nivel, a.gastados));
    case 'reponer-criatura':
      return conError(() => reponerCriatura(e, a.instanciaId));
    case 'mejorar-ataque':
      return conError(() => {
        const r = aplicarMejora(e, a.entradaId, a.personajeId, a.mejora, a.tirada);
        const x = (r.registro ?? []).find((y) => y.id === a.entradaId);
        // Si ahora es un 20, impacta sin preguntar: lo que dejaba al impactar llega ya
        return x?.tipo === 'tirada' && criticoDe(x.tirada) === 'exito' ? golpeTirado(aplicarAlImpactar(r, x.id, x.fecha), x.id) : trasFallar(r, a.entradaId);
      });
    case 'salvar-pendiente':
      return conError(() => {
        let r0 = a.absorber ? absorberEnSalvacion(e, a.entradaId, a.actorId, a.absorber.entrada, a.absorber.efectoId) : e;
        if (a.atajo) r0 = gastarAtajo(r0, a.atajo);
        const r = resolverPendiente(r0, a.entradaId, a.actorId, a.salvacion ? { salvacion: a.salvacion } : { ataque: true });
        return a.nota ? notaEnObjetivo(r, a.entradaId, a.actorId, a.nota) : r;
      });
  }
}

/** El estado con esta escena cambiada (la misma id). */
const conEscena = (e: Estado, x: Escena): Estado => ({ ...e, escenas: (e.escenas ?? []).map((y) => (y.id === x.id ? x : y)) });

/** Los errores del dominio («ya no le quedan espacios») salen como ErrorAccion. */
function conError<T = Estado>(f: () => T): T {
  try { return f(); } catch (err) { throw err instanceof ErrorAccion ? err : new ErrorAccion((err as Error).message); }
}
