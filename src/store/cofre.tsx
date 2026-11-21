// Estado de la app. Sin party compartida vive en el navegador (localStorage); con Supabase configurado y
// una party abierta, cada cambio se sincroniza con el resto de jugadores (sincro.ts). Las pantallas solo
// usan useCofre(): todos los cambios pasan por `cambiar`, que recibe una función pura del estado.

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  crearCriatura, editarCriatura, eliminarCriatura, registrarEncuentro, type ResultadoCriatura,
} from '../domain/bestiario';
import { cambiarImagenFicha, olvidarFicha, recuperarFicha, registrarEnBiblioteca, sincronizarBiblioteca, type ResultadoFicha } from '../domain/biblioteca';
import { tiradaDeValor } from '../domain/ataques';
import { aplicarSalvacionMuerte, cdConcentracion, fijarSalvacionesMuerte, prepararSalvacionMuerte, reaccionarPv, recibirDano } from '../domain/automatizacion';
import { cambiarEstiloDados, crearTirada, esTirada, estiloDe, forzarModo, QUIEN_DM, total, type EstiloDados, type Tirada } from '../domain/dados';
import { esperarTirada, propias } from '../dados/espera';
import { anadirEntrada, type Eleccion, type EntradaCompendio } from '../domain/compendio';
import { crearPersonajeGuiado, type Borrador } from '../domain/creador';
import { subirNivel, type Catalogo, type DecisionesNivel } from '../domain/progresion';
import { gastarEspacio, gastarPacto, lanzarConjuro, prepararConjuro } from '../domain/conjuros';
import { aplicarDanoConjuro, aplicarLanzamiento, bonosDeHoja, prepararDanoConjuro, prepararLanzamiento, type EleccionLanzamiento } from '../domain/lanzamiento';
import { ajustarUsosPorNivel, aplicarRasgo, cambiarEdicionYUsos, prepararRasgo, type EleccionRasgo } from '../domain/rasgosAuto';
import { hoja } from '../domain/hoja';
import { aplicarDescanso, gastarDadoGolpe, prepararDescanso, type Descanso, type GastoDados, type PlanDescanso } from '../domain/descanso';
import { cambiarCondiciones as cambiarCondicionesRegla } from '../domain/condiciones';
import { edicionDe, type Edicion } from '../domain/ediciones';
import { cambiarHerramientas as cambiarHerramientasRegla, usa, type SeleccionHerramientas } from '../domain/herramientas';
import {
  cambiarOcultaFicha, cambiarPrivada, nombreReservado, puedeVerContenido, puedeVerOculto, type QueHacerContenido, repararContenedores, reservarPara,
  vaciarBolsa as vaciarRegla,
} from '../domain/contenedores';
import { borrarHabilidad, colocarHabilidad, guardarHabilidad, usarHabilidad } from '../domain/habilidades';
import { cancelarPeticion, pedirObjeto, resolverPeticion } from '../domain/peticiones';
import { sumarTirada, sumarUso } from '../domain/records';
import type { Propiedad } from '../domain/propiedad';
import { actorDe, motivoSinPermiso, rolValido, soloMirar, type Rol } from '../domain/roles';
import { anotar, crearEntrada, type EntradaSinFirma, type LineaChat, type NuevaEntrada, vaciarRegistro } from '../domain/registro';
import { cambiarCantidad, crearObjeto, editarObjeto, eliminarObjeto, estadoVacio, migrar, validarObjeto } from '../domain/objetos';
import { cambiarPv, eliminarPersonaje, fijarPvTemporales, guardarPersonaje, validarPersonaje } from '../domain/personajes';
import {
  alternarSintonia, atrapado, cambiarSaciedad, motivoMaldito, comer as comerRegla, type Destino, moverObjeto, ordenarInventario,
  nuevoId, type OrdenInventario, personajeDelJugador, primerNombre, type ResultadoComer, type ResultadoSintonia, type Validacion, validarMovimiento,
} from '../domain/reglas';
import { aplicarMonedas, cambiarMonedasCampana as cambiarMonedasCampanaRegla, type Cambio, type ClaveMoneda, type ResultadoMonedas } from '../domain/monedas';
import {
  aplicarEfecto, aplicarUso, concentracionDe, editarEfecto, pasarTiempo, prepararUso, quitarEfecto, terminarConcentracion,
  type ResultadoPlan,
} from '../domain/uso';
import { anotarEfecto, confirmarImpacto as confirmarImpactoRegla } from '../domain/efectosAtaque';
import { gastarModoSiguiente } from './modoSiguiente';
import type { Criatura, DanoPendiente, EfectoAtaque, EntradaRegistro, Estado, HabilidadPj, Objeto, Personaje, PlantillaEfecto, Propietario, RefAtaque, SiguienteDano } from '../domain/tipos';
import { LADO_IMAGEN, reducirImagen } from '../ui/interaccion';
import { cambiarDatosCampana, nuevaCampana, validarCampana, type DatosCampana } from '../domain/campanas';
import { borrarLocal, crearLocal, esDmEn, guardarLocal, guardarPermisoDm, guardarRol, leerLocal, leerRol, olvidarConocida, recordarConocida } from './campanas';
import {
  asignarPersonaje, borrarParty, elegirRolServidor, leerMiRol, leerPropiedad, listarMiembros, nombrarDm, normalizarCodigo, pedirPersonaje,
  resolverSolicitud, Sala, subirImagen, supabaseDisponible,
  type Conexion, type Miembro, type MiRol, type Op,
} from './sincro';

/** Lo que acompaña a una tirada en el registro y en los récords (`objeto` o `rasgo`: lo que se usa). */
export type ExtraTirada = {
  ataque?: RefAtaque; respondeA?: string; nota?: string; siguiente?: SiguienteDano; icono?: string; objeto?: string; rasgo?: string;
  /** Efectos del ataque, para su tarjeta. */
  efectos?: EfectoAtaque[];
  /** Es la tirada de un efecto del mensaje `respondeA` (o de su salvación). */
  efectoId?: string;
};

export type ResultadoDescanso = Pick<PlanDescanso, 'hechos' | 'bloqueados' | 'textos' | 'terminados'> & { tras?: Promise<void> };

type SinEstado<T> = T extends { estado: Estado } ? Omit<T, 'estado'> : T;

/** Avisa de que algo no se ha hecho por falta de permiso (lo enseña App en el pie). */
export const avisarPermiso = (motivo: string) => window.dispatchEvent(new CustomEvent<string>('cofre:aviso', { detail: motivo }));

/** Pone al día lo guardado con un modelo anterior y da ficha de biblioteca a los objetos que no la tengan. */
/**
 * Una tanda de ids decidida una vez: cada llamada a la función que devuelve empieza la misma secuencia, para que
 * repetir un cambio sobre el último estado (sincronización) no cree rasgos con ids distintos.
 */
function idsFijos(): () => () => string {
  const lote: string[] = [];
  return () => { let i = 0; return () => (lote[i] ??= nuevoId('h'), lote[i++]); };
}

const migrarGuardado = (e: Estado) => sincronizarBiblioteca(repararContenedores(migrar(e)));

/** Si un cambio ya no vale (lanza un error), el estado se queda como estaba. */
const probar = (op: Op) => (e: Estado) => { try { return op(e); } catch { return e; } };

/** La campaña abierta: el código de su party compartida o, si es de este navegador, su id local. */
export type CampanaActiva = { id: string; local: boolean };

/** Código de la URL (?party=ABC123): la pantalla de inicio la destaca, que es a la que invitan. */
function codigoDeUrl(): string | null {
  const url = new URLSearchParams(window.location.search).get('party');
  return url ? normalizarCodigo(url) || null : null;
}

/** El enlace lleva el código de la campaña abierta, para poder pasárselo al resto. */
function ponerCodigoEnUrl(codigo: string | null) {
  const u = new URL(window.location.href);
  if (codigo) u.searchParams.set('party', codigo);
  else u.searchParams.delete('party');
  window.history.replaceState(null, '', u);
}

/**
 * La campaña abierta en esta pestaña: si se recarga la página se vuelve a ella sin pasar por la pantalla de
 * inicio, que sale al abrir la web de nuevo (sessionStorage dura lo que la pestaña).
 */
const CLAVE_ABIERTA = 'cofre:abierta';
function recordarAbierta(c: CampanaActiva | null) {
  try {
    if (c) sessionStorage.setItem(CLAVE_ABIERTA, JSON.stringify(c));
    else sessionStorage.removeItem(CLAVE_ABIERTA);
  } catch { /* sin almacenamiento: al recargar se vuelve a la pantalla de inicio */ }
}
function abiertaAntes(): CampanaActiva | null {
  try { return JSON.parse(sessionStorage.getItem(CLAVE_ABIERTA) ?? 'null') as CampanaActiva | null; } catch { return null; }
}

export interface Sincronizacion {
  /** Hay Supabase configurado. */
  disponible: boolean;
  conexion: Conexion;
  /** La campaña abierta; null mientras se está en la pantalla de inicio. */
  activa: CampanaActiva | null;
  /** Código de la party compartida abierta (null si es de este navegador o no hay ninguna). */
  codigo: string | null;
  /** Se está volviendo a abrir la campaña de antes de recargar la página. */
  recuperando: boolean;
  /** Código que venía en el enlace, para destacarlo en la pantalla de inicio. */
  sugerida: string | null;
  error: string | null;
  /** Cuántos cambios de este jugador se han descartado porque otro guardó antes algo incompatible. */
  descartes: number;
  /** Por qué se descartó el último cambio, si fue el servidor quien lo rechazó; null si chocó con el de otro jugador. */
  motivoDescarte: string | null;
  abrir: (c: CampanaActiva) => Promise<string | null>;
  /** Crea una campaña (cualquiera puede) y entra como DM; `portada` es la imagen reducida (data URL). Devuelve el motivo si no se puede. */
  crearCampana: (datos: DatosCampana, edicion: Edicion, portada: string | undefined, herramientas: SeleccionHerramientas) => Promise<string | null>;
  /** Código de la campaña compartida que se acaba de crear: se enseña para invitar al resto nada más entrar. */
  recienCreada: string | null;
  yaInvitados: () => void;
  /** Quita una campaña compartida de la pantalla de inicio de este navegador (sin borrarla para los demás). */
  olvidar: (codigo: string) => void;
  /** Sube la campaña de este navegador como compartida (le da código). */
  crear: () => Promise<void>;
  unirse: (codigo: string) => Promise<void>;
  /** Borra una campaña para siempre (solo su DM). Devuelve el motivo si no se puede. */
  borrar: (c: CampanaActiva) => Promise<string | null>;
  /** Cierra la campaña y vuelve a la pantalla de inicio. */
  salir: () => void;
  /**
   * Lo que el servidor sabe de este navegador en la campaña abierta (supabase/06-miembros.sql). null sin cuentas
   * (campaña local, servidor sin miembros o sin sesiones anónimas): entonces cualquiera puede elegir ser DM, como antes.
   */
  cuentas: MiRol | null;
  /** Quién ha entrado en la campaña con sesión (solo con cuentas). */
  miembros: () => Promise<Miembro[]>;
  /** Un DM da o quita el permiso de DM a otro miembro. Devuelve el motivo si no se puede. */
  nombrarDm: (usuario: string, dm: boolean) => Promise<string | null>;
  /** Dueños de cada personaje y solicitudes pendientes que me tocan (null sin cuentas: todos los personajes libres). */
  propiedad: Propiedad | null;
  /** Pide llevar un personaje que ya tiene dueño; el nombre, para que sepan quién lo pide. Devuelve el motivo si no se puede. */
  pedirPersonaje: (personajeId: string, nombre?: string) => Promise<string | null>;
  /** Acepta o rechaza una solicitud (su dueño o un DM), o la retira quien la hizo (aceptar = false). */
  responderSolicitud: (id: string, aceptar: boolean) => Promise<string | null>;
  /** Un DM hace (o deja de hacer) a un miembro dueño de un personaje; cualquiera puede dejar los suyos. */
  asignarPersonaje: (personajeId: string, usuario: string, dueno: boolean) => Promise<string | null>;
}

interface Cofre {
  estado: Estado;
  /** Nombre con el que firma este navegador: el del personaje, «DM» o el del espectador. */
  actor: string;
  /** Quién es este navegador (null: aún no lo ha dicho). */
  rol: Rol | null;
  setRol: (rol: Rol) => void;
  /** Por qué no puede tocar ese personaje u objeto (null si puede). */
  sinPermiso: (que?: { personajeId?: string; objeto?: Objeto }) => string | null;
  /** Pide un objeto de otro personaje; a su jugador le sale un aviso. Devuelve el motivo si no se puede. */
  pedir: (objetoId: string, destino: Destino, cantidad?: number) => string | null;
  /** Acepta o rechaza una petición (el jugador del dueño o el DM). */
  resolverPeticion: (id: string, aceptar: boolean) => string | null;
  cancelarPeticion: (id: string) => void;
  /** Cambia cuántas unidades hay de un objeto (mínimo 1). Devuelve el motivo si no se puede. */
  cantidad: (objetoId: string, nueva: number) => string | null;
  /**
   * Pone a cero los récords: los de un personaje (su jugador o el DM; los del DM, solo el DM) o, sin
   * `quien`, los de toda la party (solo el DM).
   */
  reiniciarRecords: (quien?: string) => void;
  sync: Sincronizacion;
  validar: (objetoId: string, destino: Destino, cantidad?: number) => Validacion;
  /** `desde`: dónde vio el objeto el jugador al cogerlo; si ya no está ahí, no se mueve. */
  mover: (objetoId: string, destino: Destino, cantidad?: number, desde?: Propietario) => Validacion;
  sintonizar: (objetoId: string, sustituir?: string) => SinEstado<ResultadoSintonia>;
  monedas: (cambios: Cambio[], descripcion: string) => SinEstado<ResultadoMonedas>;
  cambiarImagen: (personajeId: string, url: string) => void;
  /** Reduce una imagen subida y, con party compartida, la guarda en el almacenamiento; devuelve su URL. */
  prepararImagen: (f: File, lado?: number) => Promise<string>;
  /** Sube al almacenamiento una imagen ya reducida (data-URL), una sola vez; sin almacenamiento, la devuelve tal cual. */
  publicarImagen: (dataUrl: string) => Promise<string>;
  /** Crea (sin id) o guarda (con id) un objeto; devuelve el motivo si no se puede. */
  guardarObjeto: (o: Objeto, nuevo: boolean) => string | null;
  /** Borra un objeto; si es una bolsa, lo de dentro se saca a la rejilla de su dueño (por defecto) o se borra con ella. */
  eliminarObjeto: (id: string, contenido?: QueHacerContenido) => void;
  /** Saca todo lo de una bolsa a la rejilla de su dueño; devuelve el motivo si no se puede. */
  vaciarBolsa: (bolsaId: string) => string | null;
  /** Marca una bolsa como privada (solo su jugador ve el contenido) o la deja a la vista. */
  privada: (bolsaId: string, privada: boolean) => string | null;
  /** Oculta en la biblioteca la ficha de un objeto (o la ficha `fichaId`), o la vuelve a mostrar. */
  ocultar: (ref: { objetoId: string } | { fichaId: string }, oculto: boolean) => string | null;
  /** Gasta una carga o una unidad y aplica su efecto; devuelve el texto para el aviso. */
  /**
   * Usa un objeto. Si tira dados, salen en la mesa 3D con el color de quien lo usa y el efecto (curar,
   * gastarlo) se aplica cuando se paran: `tras` se resuelve entonces.
   */
  usar: (objetoId: string, personajeId?: string) => { ok: true; texto: string; tras?: Promise<void> } | { ok: false; motivo: string };
  comer: (personajeId: string, objetoId: string) => SinEstado<ResultadoComer>;
  cambiarSaciedad: (ids: string[], delta: number) => void;
  /**
   * Descanso (descanso.ts): PV y dados de golpe, hambre, cargas y usos, espacios de conjuro, agotamiento y fin de
   * los efectos que acaban. En uno corto, cada personaje gasta los dados de golpe de `gastos` (solo los suyos):
   * salen en la mesa 3D y el descanso se aplica cuando se paran (`tras`).
   */
  descansar: (ids: string[], tipo: Descanso, gastos?: Record<string, GastoDados>) => ResultadoDescanso;
  /** Gasta (+1) o devuelve (−1) a mano un dado de golpe de esas caras. Devuelve el motivo si no se puede. */
  gastarDadoGolpe: (personajeId: string, caras: number, delta: 1 | -1) => string | null;
  /** Lanza un conjuro: gasta el espacio, tira los dados y aplica lo que hace. `tras` acaba cuando se ha tirado todo. */
  lanzarHechizo: (eleccion: EleccionLanzamiento) => { ok: true; texto: string; tras: Promise<void> } | { ok: false; motivo: string };
  /** Tira el daño pendiente de la tarjeta de un conjuro; se anota dentro de ella. */
  tirarDanoConjuro: (entradaId: string, personajeId: string | undefined, d: DanoPendiente) => Promise<void>;
  /** Usa un rasgo con receta (rasgosAuto.ts): gasta, tira los dados y aplica lo que hace. */
  usarRasgo: (eleccion: EleccionRasgo) => { ok: true; texto: string; tras?: Promise<void> } | { ok: false; motivo: string };
  /** Tira la salvación de muerte y la cuenta cuando se para el dado; devuelve el motivo si no se puede. */
  tirarSalvacionMuerte: (personajeId: string) => Promise<string | null>;
  marcarSalvacionesMuerte: (personajeId: string, cambio: { exitos?: number; fallos?: number }) => void;
  aplicarEfecto: (ids: string[], efecto: PlantillaEfecto) => void;
  editarEfecto: (personajeId: string, efectoId: string, cambios: PlantillaEfecto) => void;
  quitarEfecto: (personajeId: string, efectoId: string) => void;
  /** Pasa el tiempo de juego para toda la party; devuelve los efectos que se acaban. */
  pasarTiempo: (segundos: number) => string[];
  /** Con `propio`, quien entra en la campaña crea el suyo (aunque aún no haya dicho quién es) y pasa a llevarlo. */
  guardarPersonaje: (p: Personaje, nuevo: boolean, o?: { propio?: boolean }) => string | null;
  eliminarPersonaje: (id: string) => void;
  /** Daño (negativo) o curación (positivo); devuelve los PV (y los temporales) antes y después. */
  cambiarPv: (personajeId: string, delta: number) => { antes: number; despues: number; tempAntes: number; temp: number } | null;
  /** Pone los PV temporales de un personaje; 0 los quita. Devuelve si se ha podido. */
  fijarPvTemporales: (personajeId: string, n: number) => boolean;
  /** Gasta (+1) o recupera (−1) un espacio de conjuro; nivel 0 = magia del pacto. Devuelve el motivo si no se puede. */
  gastarEspacio: (personajeId: string, nivel: number, delta: 1 | -1) => string | null;
  /** Junta pilas y coloca el inventario de un dueño en orden. */
  ordenar: (propietario: Propietario, orden: OrdenInventario, dentroDe?: string) => void;
  recuperarFicha: (fichaId: string, propietario: Propietario, cantidad: number) => SinEstado<ResultadoFicha>;
  olvidarFicha: (fichaId: string) => SinEstado<ResultadoFicha>;
  cambiarImagenFicha: (fichaId: string, url: string | undefined) => void;
  /** Crea (sin id) o guarda una criatura. */
  guardarCriatura: (datos: Omit<Criatura, 'id' | 'creada' | 'actualizada'>, id?: string) => SinEstado<ResultadoCriatura>;
  eliminarCriatura: (id: string) => void;
  registrarEncuentro: (id: string, abatida: boolean) => void;
  /** Últimas tiradas de dados: las de este jugador y las que llegan del resto de la party (no se guardan). */
  tiradas: Tirada[];
  /** Apunta una tirada y, si no es privada, se la enseña al resto de la party. */
  lanzarDados: (t: Tirada) => void;
  cambiarEstiloDados: (personajeId: string, estilo: EstiloDados) => void;
  // ── Registro de partida (chat) ──
  /** Tiradas ocultas de este navegador: salen en su chat, no en el de los demás. */
  registroLocal: LineaChat[];
  /** Escribe en el registro como el jugador que maneja la app (su personaje, si tiene). */
  escribir: (datos: EntradaSinFirma) => EntradaRegistro;
  /**
   * Lanza una tirada en la mesa 3D y, cuando los dados se paran, la anota en el registro (las ocultas, solo
   * en este navegador). Con `ataque`, el mensaje tendrá su botón de daño; con `respondeA`, es ese daño.
   */
  tirarYAnotar: (t: Tirada, extra?: ExtraTirada) => Promise<EntradaRegistro | null>;
  /** Confirma si el ataque de ese mensaje impacta o falla (quien atacó o el DM). */
  confirmarImpacto: (entradaId: string, impacta: boolean) => void;
  vaciarRegistro: () => void;
  // ── Habilidades de la ficha ──
  guardarHabilidad: (personajeId: string, h: HabilidadPj) => string | null;
  borrarHabilidad: (personajeId: string, id: string) => void;
  colocarHabilidad: (personajeId: string, id: string, destinoId: string, lado: 'antes' | 'despues') => void;
  usarHabilidad: (personajeId: string, id: string, delta: number) => string | null;
  // ── Compendio ──
  /** Añade una ficha del compendio a un personaje. Devuelve el motivo si no se puede. */
  anadirCompendio: (personajeId: string, entrada: EntradaCompendio, eleccion?: Eleccion) => string | null;
  /** Crea un personaje con el asistente guiado (creador.ts). Devuelve su id, o el motivo si no se puede. */
  crearPersonajeGuiado: (b: Borrador, cat: Catalogo, o?: { propio?: boolean }) =>{ ok: true; id: string } | { ok: false; motivo: string };
  /** Sube un nivel en esa clase del compendio con lo elegido (progresion.ts). Devuelve el motivo si no se puede. */
  subirNivel: (personajeId: string, cat: Catalogo, claseId: string, d: DecisionesNivel) => string | null;
  /** Gasta lo que cuesta lanzar un conjuro de la ficha. Devuelve el motivo si no se puede. */
  lanzarConjuro: (personajeId: string, habilidadId: string, con: { nivel: number; pacto?: boolean; ritual?: boolean }) => string | null;
  prepararConjuro: (personajeId: string, habilidadId: string, si: boolean) => void;
  // ── Reglas de la partida ──
  /** Cambia la edición de las reglas de la party (solo el DM). Devuelve el motivo si no se puede. */
  cambiarEdicion: (edicion: Edicion) => string | null;
  /** Pone las condiciones y el nivel de agotamiento de un personaje. */
  cambiarCondiciones: (personajeId: string, cambio: { condiciones?: string[]; agotamiento?: number }) => void;
  /** Deja en la campaña solo esas monedas y cambia lo que hubiera de las demás (solo el DM). Devuelve el motivo si no se puede. */
  cambiarMonedasCampana: (activas: ClaveMoneda[]) => string | null;
  /** Cambia el nombre, la portada, la premisa… de la campaña abierta (solo el DM). Devuelve el motivo si no se puede. */
  cambiarDatosCampana: (datos: DatosCampana) => string | null;
  /** Enciende y apaga las pestañas y sistemas de la campaña (solo el DM). Devuelve el motivo si no se puede. */
  cambiarHerramientas: (sel: SeleccionHerramientas) => string | null;
}

const Ctx = createContext<Cofre | null>(null);

export function CofreProvider({ children }: { children: ReactNode }) {
  // Hasta que se elige una campaña en la pantalla de inicio no hay nada abierto
  const [estado, setEstado] = useState<Estado>(estadoVacio);
  const [activa, setActiva] = useState<CampanaActiva | null>(null);
  const [rolGuardado, setRolGuardado] = useState<Rol | null>(null);
  const [conexion, setConexion] = useState<Conexion>('local');
  const [errorSync, setErrorSync] = useState<string | null>(null);
  const sala = useRef<Sala | null>(null);
  const codigo = activa && !activa.local ? activa.id : null;
  const sugerida = useMemo(codigoDeUrl, []);

  // Una campaña de este navegador se guarda en localStorage con cada cambio. Si no cabe, se avisa una vez:
  // antes se perdía en silencio al recargar
  const sinSitio = useRef(false);
  useEffect(() => {
    if (!activa?.local) return;
    const ok = guardarLocal(activa.id, estado);
    if (!ok && !sinSitio.current) avisarPermiso('No se pudo guardar la campaña en este navegador (¿almacenamiento lleno?): los últimos cambios se perderán al cerrar. Prueba a quitar imágenes grandes.');
    sinSitio.current = !ok;
  }, [estado, activa]);

  // Cerrar la pestaña con cambios sin subir los perdería: el navegador pregunta antes
  useEffect(() => {
    if (conexion !== 'guardando' && conexion !== 'sin-conexion') return;
    const aviso = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', aviso);
    return () => window.removeEventListener('beforeunload', aviso);
  }, [conexion]);

  const [descartes, setDescartes] = useState(0);
  const [motivoDescarte, setMotivoDescarte] = useState<string | null>(null);
  const emitir = useCallback((e: Estado, c: Conexion, descartado?: true | string) => {
    setEstado(e);
    setConexion(c);
    if (descartado) {
      setMotivoDescarte(typeof descartado === 'string' ? descartado : null);
      setDescartes((n) => n + 1);
    }
  }, []);

  const [tiradas, setTiradas] = useState<Tirada[]>([]);
  const apuntarTirada = useCallback((t: unknown) => {
    if (esTirada(t)) setTiradas((l) => [t, ...l.filter((x) => x.id !== t.id)].slice(0, 30));
  }, []);

  // Tiradas ocultas de este navegador: son de la campaña abierta, no pasan a la siguiente
  const [registroLocal, setRegistroLocal] = useState<LineaChat[]>([]);

  // Con cuentas, el rol de cada campaña lo guarda el servidor; localStorage queda como copia para abrir rápido
  const [cuentas, setCuentas] = useState<MiRol | null>(null);
  const abiertaId = useRef<string | null>(null);
  // El permiso de DM se copia en el navegador: la pantalla de inicio lo usa para ofrecer borrar la campaña
  useEffect(() => {
    if (cuentas && abiertaId.current) guardarPermisoDm(abiertaId.current, cuentas.esDm);
  }, [cuentas]);

  // Dueños de los personajes y solicitudes pendientes (supabase/07-propiedad.sql); null sin cuentas
  const [propiedad, setPropiedad] = useState<Propiedad | null>(null);
  const traerPropiedad = useCallback(async (id: string) => {
    const p = await leerPropiedad(id).catch(() => undefined);
    if (abiertaId.current === id && p !== undefined) setPropiedad(p);
  }, []);

  /**
   * Trae del servidor quién es este navegador en la campaña. Si nunca había entrado con sesión, le sube el rol que
   * tenía guardado en el navegador (así las campañas de antes no piden elegir otra vez). Si ese rol era DM y la
   * campaña ya tiene otro DM, no se lo da: tendrá que elegir de nuevo o pedir que le nombren.
   */
  const traerRol = useCallback(async (id: string, intento = 0): Promise<void> => {
    let m: MiRol | null;
    try {
      m = await leerMiRol(id);
    } catch {
      // Un fallo de red no es «sin cuentas»: se reintenta, para no dejar elegir DM sin preguntar al servidor
      if (intento < 5 && abiertaId.current === id) setTimeout(() => void traerRol(id, intento + 1), 3000 * (intento + 1));
      return;
    }
    if (abiertaId.current !== id) return;
    if (!m) { setCuentas(null); setPropiedad(null); return; }
    if (m.rol) {
      setCuentas(m);
      setRolGuardado(m.rol);
      guardarRol(id, m.rol);
    } else {
      const local = leerRol(id);
      const r = local ? await elegirRolServidor(id, local) : null;
      if (abiertaId.current !== id) return;
      if (!r || 'motivo' in r) {
        setCuentas(m);
        // Su rol de antes ya no vale (el DM o el personaje los tiene otro): sale «¿Quién eres?» para elegir o pedir
        if (r) { setRolGuardado(null); avisarPermiso(r.motivo); }
      } else {
        setCuentas({ ...m, esDm: r.esDm, hayDm: m.hayDm || r.esDm, rol: local });
        sala.current?.avisarMiembros();
      }
    }
    await traerPropiedad(id);
  }, [traerPropiedad]);

  /** Deja lo que hubiera abierto y abre esta campaña, con el rol que este navegador tenía en ella. */
  const activar = useCallback((c: CampanaActiva, e: Estado | null, s: Sala | null) => {
    abiertaId.current = c.id;
    setCuentas(null);
    setPropiedad(null);
    if (!c.local) void traerRol(c.id);
    sala.current?.cerrar();
    if (s) {
      s.alTirar = apuntarTirada;
      // Otro ha cambiado roles, dueños o solicitudes (o ha aceptado la mía): se vuelve a leer
      s.alCambiarMiembros = () => void traerRol(c.id);
    }
    sala.current = s;
    if (e) setEstado(e);
    setActiva(c);
    setRolGuardado(leerRol(c.id));
    setTiradas([]);
    setRegistroLocal([]);
    setErrorSync(null);
    setConexion(s ? 'sincronizado' : 'local');
    if (!c.local) recordarConocida(c.id);
    ponerCodigoEnUrl(c.local ? null : c.id);
    recordarAbierta(c);
  }, [apuntarTirada, traerRol]);

  const conectar = useCallback(async (c: string): Promise<string | null> => {
    setConexion('conectando');
    try {
      const s = await Sala.abrir(c, emitir, migrarGuardado);
      if (!s) { setConexion(sala.current ? 'sincronizado' : 'local'); return `No hay ninguna campaña con el código ${c}`; }
      activar({ id: c, local: false }, null, s);
      return null;
    } catch (err) {
      setConexion(sala.current ? 'sin-conexion' : 'local');
      return `No se pudo conectar: ${(err as Error).message}`;
    }
  }, [emitir, activar]);

  const abrir = useCallback(async (c: CampanaActiva): Promise<string | null> => {
    if (!c.local) return conectar(c.id);
    const e = leerLocal(c.id);
    if (!e) return 'Esa campaña ya no está en este navegador';
    activar(c, migrarGuardado(e), null);
    return null;
  }, [conectar, activar]);

  const unirse = useCallback(async (texto: string) => {
    const c = normalizarCodigo(texto);
    if (!c) { setErrorSync('Escribe el código de la campaña'); return; }
    setErrorSync(await conectar(c));
  }, [conectar]);

  const [recienCreada, setRecienCreada] = useState<string | null>(null);
  const yaInvitados = useCallback(() => setRecienCreada(null), []);

  const crearCampana = useCallback(async (datos: DatosCampana, edicion: Edicion, portada: string | undefined, herramientas: SeleccionHerramientas): Promise<string | null> => {
    const motivo = validarCampana(datos);
    if (motivo) return motivo;
    const nueva = nuevaCampana({ ...datos, imagenUrl: undefined }, edicion, Date.now(), herramientas);
    try {
      if (!supabaseDisponible) {
        const id = crearLocal({ ...nueva, party: { ...nueva.party, imagenUrl: portada } });
        guardarRol(id, { tipo: 'dm' });
        activar({ id, local: true }, migrarGuardado(leerLocal(id)!), null);
        return null;
      }
      setConexion('conectando');
      const s = await Sala.crear(nueva, emitir, migrarGuardado);
      guardarRol(s.codigo, { tipo: 'dm' });
      activar({ id: s.codigo, local: false }, nueva, s);
      setRecienCreada(s.codigo);
      if (portada) {
        const url = await subirImagen(s.codigo, portada).catch(() => portada);
        s.aplicar((e) => ({ ...e, party: { ...e.party, imagenUrl: url } }));
      }
      return null;
    } catch (err) {
      setConexion(sala.current ? 'sincronizado' : 'local');
      return `No se pudo crear la campaña: ${(err as Error).message}`;
    }
  }, [emitir, activar]);

  /** Sube la campaña de este navegador como compartida: a partir de ahí tiene código y la ven todos. */
  const compartir = useCallback(async () => {
    if (!activa?.local) return;
    setConexion('conectando');
    try {
      const s = await Sala.crear(estado, emitir, migrarGuardado);
      const r = leerRol(activa.id);
      if (r) guardarRol(s.codigo, r);
      borrarLocal(activa.id);
      activar({ id: s.codigo, local: false }, null, s);
    } catch (err) {
      setErrorSync(`No se pudo compartir la campaña: ${(err as Error).message}`);
      setConexion('local');
    }
  }, [activa, estado, emitir, activar]);

  const salir = useCallback(() => {
    abiertaId.current = null;
    setCuentas(null);
    setPropiedad(null);
    sala.current?.cerrar();
    sala.current = null;
    setActiva(null);
    setRolGuardado(null);
    setRegistroLocal([]);
    setConexion('local');
    setErrorSync(null);
    setEstado(estadoVacio());
    ponerCodigoEnUrl(null);
    recordarAbierta(null);
  }, []);

  const borrar = useCallback(async (c: CampanaActiva): Promise<string | null> => {
    if (!esDmEn(c.id)) return 'Solo el DM de la campaña puede borrarla';
    if (activa?.id === c.id) salir();
    try {
      if (c.local) borrarLocal(c.id);
      else { await borrarParty(c.id); olvidarConocida(c.id); }
      return null;
    } catch (err) {
      return (err as Error).message;
    }
  }, [activa, salir]);

  const olvidarCampana = useCallback((c: string) => {
    if (activa?.id === c) salir();
    olvidarConocida(c);
  }, [activa, salir]);

  // Tras recargar la página, vuelve a la campaña en la que estaba esta pestaña
  const [recuperando, setRecuperando] = useState(abiertaAntes);
  useEffect(() => {
    if (!recuperando) return;
    void abrir(recuperando).then((m) => { if (m) recordarAbierta(null); setRecuperando(null); });
    // Solo al abrir la página
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => () => sala.current?.cerrar(), []);

  // El rol elegido en esta campaña; si su personaje ya no está, hay que volver a elegir
  const rol: Rol | null = rolValido(estado, rolGuardado) ? rolGuardado : null;
  const actor = actorDe(estado, rol);
  const setRol = useCallback((r: Rol) => {
    const antes = rolGuardado;
    setRolGuardado(r);
    if (!activa) return;
    guardarRol(activa.id, r);
    // Con cuentas lo confirma el servidor; si no lo deja (ser DM sin el permiso), se vuelve a lo de antes
    if (activa.local || !cuentas) return;
    const id = activa.id;
    void elegirRolServidor(id, r).then((res) => {
      if (!res || abiertaId.current !== id) return;
      if ('motivo' in res) {
        setRolGuardado(antes);
        if (antes) guardarRol(id, antes);
        avisarPermiso(res.motivo);
        return;
      }
      setCuentas((c) => c && { ...c, esDm: res.esDm, hayDm: c.hayDm || res.esDm, rol: r });
      // Coger un personaje sin dueño lo hace tuyo: los demás lo ven ya ocupado
      void traerPropiedad(id);
      sala.current?.avisarMiembros();
    });
  }, [activa, cuentas, rolGuardado, traerPropiedad]);

  /** Tras cambiar algo de miembros en el servidor: se vuelve a leer y se avisa al resto para que lo lean. */
  const trasCambioMiembros = useCallback((motivo: string | null) => {
    if (!motivo && codigo) {
      void traerRol(codigo);
      sala.current?.avisarMiembros();
    }
    return motivo;
  }, [codigo, traerRol]);
  const miembros = useCallback(() => (codigo && cuentas ? listarMiembros(codigo) : Promise.resolve([])), [codigo, cuentas]);
  const nombrar = useCallback(async (usuario: string, dm: boolean) => {
    if (!codigo || !cuentas?.esDm) return 'Solo un DM puede nombrar o quitar DM';
    return trasCambioMiembros(await nombrarDm(codigo, usuario, dm));
  }, [codigo, cuentas, trasCambioMiembros]);
  const pedirPj = useCallback(async (personajeId: string, nombre?: string) => {
    if (!codigo || !cuentas) return 'Esta campaña no tiene cuentas';
    return trasCambioMiembros(await pedirPersonaje(codigo, personajeId, nombre));
  }, [codigo, cuentas, trasCambioMiembros]);
  const responderSolicitud = useCallback(async (id: string, aceptar: boolean) => {
    if (!codigo) return 'No hay campaña abierta';
    return trasCambioMiembros(await resolverSolicitud(codigo, id, aceptar));
  }, [codigo, trasCambioMiembros]);
  const asignarPj = useCallback(async (personajeId: string, usuario: string, dueno: boolean) => {
    if (!codigo) return 'No hay campaña abierta';
    return trasCambioMiembros(await asignarPersonaje(codigo, personajeId, usuario, dueno));
  }, [codigo, trasCambioMiembros]);

  // Las solicitudes llegan al momento por el canal; por si se pierde un aviso, se mira cada medio minuto
  useEffect(() => {
    if (!codigo || !cuentas) return;
    const t = setInterval(() => { if (document.visibilityState === 'visible') void traerRol(codigo); }, 30_000);
    return () => clearInterval(t);
  }, [codigo, !!cuentas, traerRol]);
  /** Quien crea su personaje pasa a llevarlo: el que entra sin uno y el jugador que se hace otro. El DM sigue siendo DM. */
  const tomarNuevo = useCallback((id: string, propio: boolean) => {
    if (propio || rol?.tipo === 'jugador') setRol({ tipo: 'jugador', personajeId: id });
  }, [rol, setRol]);

  const quien = actor || 'Alguien';
  const sinPermiso = useCallback((que?: { personajeId?: string; objeto?: Objeto }) => motivoSinPermiso(estado, rol, que), [estado, rol]);
  /** Comprueba el permiso; si no lo hay, avisa y devuelve el motivo. */
  const negar = useCallback((que?: { personajeId?: string; objeto?: Objeto }) => {
    const m = motivoSinPermiso(estado, rol, que);
    if (m) avisarPermiso(m);
    return m;
  }, [estado, rol]);

  const mirar = soloMirar(rol);
  const cambiar = useCallback((op: Op, propio?: boolean) => {
    // Un espectador (o quien aún no ha dicho quién es) no cambia nada, salvo crear el personaje con el que entra
    if (mirar && !propio) { avisarPermiso(rol ? 'Modo espectador: solo puedes mirar' : 'Elige quién eres para poder cambiar cosas'); return; }
    // Después de cada cambio, la biblioteca apunta los objetos nuevos y quién tiene cada uno
    // y ninguna bolsa queda dentro de otra ni apuntando a algo que ya no es una bolsa
    // Y caer a 0 PV o levantarse tiene sus consecuencias, venga de donde venga el cambio
    const conBiblioteca: Op = (e) => sincronizarBiblioteca(repararContenedores(reaccionarPv(e, op(e))));
    if (sala.current) sala.current.aplicar(conBiblioteca);
    else setEstado(probar(conBiblioteca));
  }, [mirar, rol]);


  /** Comprueba un resultado sobre el estado actual y, si vale, repite el cambio sobre el que haya al guardar. */
  const conResultado = useCallback(<R extends { ok: true; estado: Estado } | { ok: false; motivo: string }>(f: (e: Estado) => R): SinEstado<R> => {
    // Un espectador no recibe un «hecho» de lo que no se va a hacer
    if (mirar) return { ok: false, motivo: rol ? 'Modo espectador: solo puedes mirar' : 'Elige quién eres para poder cambiar cosas' } as SinEstado<R>;
    const r = f(estado);
    if (!r.ok) return r as SinEstado<R>;
    cambiar((e) => { const x = f(e); if (!x.ok) throw new Error(x.motivo); return x.estado; });
    const { estado: _e, ...resto } = r;
    return resto as SinEstado<R>;
  }, [estado, cambiar, mirar, rol]);

  const validar = useCallback(
    (objetoId: string, destino: Destino, cantidad?: number) => validarMovimiento(estado, objetoId, destino, cantidad),
    [estado],
  );

  const mover = useCallback(
    (objetoId: string, destino: Destino, cantidad?: number, desde?: Propietario) => {
      // Si otro jugador ya lo ha movido (antes de soltarlo o al guardarse), el movimiento se descarta: no se le
      // quita a quien lo cogió
      const origen = JSON.stringify(desde ?? estado.objetos.find((o) => o.id === objetoId)?.propietario);
      if (JSON.stringify(estado.objetos.find((o) => o.id === objetoId)?.propietario) !== origen) return { ok: false as const, motivo: 'Otro jugador lo ha movido antes que tú' };
      // Lo de otro personaje no se coge: se pide (App lo convierte en petición)
      const o = estado.objetos.find((x) => x.id === objetoId);
      const m = o ? motivoSinPermiso(estado, rol, { objeto: o }) : null;
      if (m) return { ok: false as const, motivo: m, pedir: rol?.tipo === 'jugador' };
      const v = validarMovimiento(estado, objetoId, destino, cantidad);
      if (v.ok) {
        cambiar((e) => {
          if (JSON.stringify(e.objetos.find((o) => o.id === objetoId)?.propietario) !== origen) throw new Error('Otro jugador lo ha movido antes');
          return moverObjeto(e, objetoId, destino, quien, cantidad);
        });
      }
      return v;
    },
    [estado, quien, cambiar, rol],
  );

  const objetoDe = useCallback((id: string) => estado.objetos.find((x) => x.id === id), [estado]);

  const sintonizar = useCallback((objetoId: string, sustituir?: string) => {
    const m = sinPermiso({ objeto: objetoDe(objetoId) });
    if (m) return { ok: false as const, motivo: m };
    return conResultado((e) => alternarSintonia(e, objetoId, sustituir));
  }, [conResultado, sinPermiso, objetoDe]);

  const monedas = useCallback((cambios: Cambio[], descripcion: string) => {
    // Se puede dar a cualquiera y sacar del tesoro común, pero no sacar monedas de otro personaje
    const quita = cambios.find((c) => c.bolsa !== 'tesoro' && Object.values(c.delta).some((n) => n < 0));
    const m = sinPermiso(quita && quita.bolsa !== 'tesoro' ? { personajeId: quita.bolsa.personajeId } : undefined);
    if (m) return { ok: false as const, motivo: m };
    return conResultado((e) => aplicarMonedas(e, cambios, quien, descripcion));
  }, [conResultado, quien, sinPermiso]);

  const cambiarImagen = useCallback((personajeId: string, url: string) => {
    if (negar({ personajeId })) return;
    cambiar((e) => ({ ...e, personajes: e.personajes.map((p) => (p.id === personajeId ? { ...p, imagenUrl: url } : p)) }));
  }, [cambiar, negar]);

  const prepararImagen = useCallback(async (f: File, lado = LADO_IMAGEN) => {
    const dataUrl = await reducirImagen(f, lado);
    if (!codigo) return dataUrl;
    try {
      return await subirImagen(codigo, dataUrl);
    } catch {
      return dataUrl; // sin almacenamiento configurado, la imagen va dentro del estado
    }
  }, [codigo]);

  const publicarImagen = useCallback(async (dataUrl: string) => {
    if (!codigo || !dataUrl.startsWith('data:')) return dataUrl;
    try { return await subirImagen(codigo, dataUrl); } catch { return dataUrl; }
  }, [codigo]);

  const guardarObjeto = useCallback((o: Objeto, nuevo: boolean) => {
    // Editar lo de otro no; crear algo para otro sí (es un regalo)
    const permiso = sinPermiso(nuevo ? {} : { objeto: objetoDe(o.id) ?? o });
    if (permiso) return permiso;
    // Maldecir o levantar una maldición es cosa del DM
    // Cualquiera puede maldecir lo suyo; levantar la maldición de algo ya equipado (atrapado) es cosa del DM
    if (!o.maldito && atrapado(objetoDe(o.id)) && rol?.tipo !== 'dm') return 'Solo el DM puede levantar la maldición de un objeto equipado';
    const motivo = validarObjeto(estado, o);
    if (motivo) return motivo;
    const antes = estado.objetos.find((x) => x.id === o.id);
    // Marcarlo oculto o visible en el editor cambia su ficha de la biblioteca
    const cambiaOculto = nuevo ? !!o.ocultoPara : (antes?.ocultoPara ?? null) !== (o.ocultoPara ?? null);
    cambiar((e) => {
      const r = nuevo ? crearObjeto(e, o, quien) : editarObjeto(e, o, quien);
      const id = nuevo ? r.objetos[r.objetos.length - 1].id : o.id;
      const conFicha = registrarEnBiblioteca(r, id);
      const fichaId = conFicha.objetos.find((x) => x.id === id)?.fichaId;
      return cambiaOculto && fichaId ? cambiarOcultaFicha(conFicha, fichaId, o.ocultoPara ?? null) : conFicha;
    });
    return null;
  }, [estado, quien, cambiar, sinPermiso, objetoDe, rol]);

  const eliminar = useCallback((id: string, contenido?: QueHacerContenido) => {
    if (negar({ objeto: objetoDe(id) })) return;
    const o = objetoDe(id);
    if (atrapado(o)) { avisarPermiso(motivoMaldito(o!)); return; }
    cambiar((e) => eliminarObjeto(e, id, contenido));
  }, [cambiar, negar, objetoDe]);

  const vaciarBolsa = useCallback((bolsaId: string) => {
    const b = estado.objetos.find((x) => x.id === bolsaId);
    if (!b) return 'Esa bolsa ya no existe';
    const m = sinPermiso({ objeto: b });
    if (m) return m;
    if (!puedeVerContenido(estado, actor, b)) return `Es privada: solo ${nombreReservado(estado, b.privadaPara)} puede vaciarla`;
    cambiar((e) => vaciarRegla(e, bolsaId, quien));
    return null;
  }, [estado, actor, quien, cambiar, sinPermiso]);

  const privada = useCallback((bolsaId: string, si: boolean) => {
    const b = estado.objetos.find((x) => x.id === bolsaId);
    if (!b?.contenedor) return 'Esa bolsa ya no existe';
    const sin = sinPermiso({ objeto: b });
    if (sin) return sin;
    if (!puedeVerContenido(estado, actor, b)) return `Solo ${nombreReservado(estado, b.privadaPara)} puede cambiar su privacidad`;
    const para = si ? reservarPara(estado, actor, b) : null;
    if (si && !para) return 'Para hacerla privada, dásela a un personaje o entra como uno de ellos';
    cambiar((e) => cambiarPrivada(e, bolsaId, para));
    return null;
  }, [estado, actor, cambiar, sinPermiso]);

  const ocultar = useCallback((ref: { objetoId: string } | { fichaId: string }, oculto: boolean) => {
    const o = 'objetoId' in ref ? estado.objetos.find((x) => x.id === ref.objetoId) : undefined;
    const fichaId = 'fichaId' in ref ? ref.fichaId : o?.fichaId;
    const f = (estado.biblioteca ?? []).find((x) => x.id === fichaId);
    if (!f || !fichaId) return 'Ese objeto no está en la biblioteca';
    const sin = sinPermiso(o ? { objeto: o } : {});
    if (sin) return sin;
    if (!puedeVerOculto(estado, actor, f.ocultaPara)) return `Solo ${nombreReservado(estado, f.ocultaPara)} puede volver a mostrarlo`;
    const para = !oculto ? null : o ? reservarPara(estado, actor, o) : (personajeDelJugador(estado, actor)?.id ?? null);
    if (oculto && !para) return 'Para ocultarlo tienes que entrar como un personaje de la party';
    cambiar((e) => cambiarOcultaFicha(e, fichaId, para));
    return null;
  }, [estado, actor, cambiar, sinPermiso]);

  /** Quién firma lo que hace este jugador: su personaje (nombre y color) o el nombre que eligió. */
  const firma = useCallback((): Pick<EntradaRegistro, 'autor' | 'quien'> => {
    // Por el rol y no por el nombre: dos personajes pueden compartir el primer nombre
    const pj = rol?.tipo === 'jugador' ? estado.personajes.find((p) => p.id === rol.personajeId) : undefined;
    return pj ? { autor: primerNombre(pj.nombre), quien: pj.id } : { autor: quien, quien: rol?.tipo === 'dm' ? QUIEN_DM : undefined };
  }, [estado, rol, quien]);

  // El registro solo guarda tiradas y tarjetas de habilidades: comer, usar, descansar o curarse no se anotan
  const comer = useCallback((personajeId: string, objetoId: string) => {
    const m = sinPermiso({ personajeId }) ?? sinPermiso({ objeto: objetoDe(objetoId) });
    if (m) return { ok: false as const, motivo: m };
    const nombre = objetoDe(objetoId)?.nombre ?? '';
    return conResultado((e) => {
      const r = comerRegla(e, personajeId, objetoId, usa(e, 'hambre'));
      return r.ok ? { ...r, estado: { ...r.estado, records: sumarUso(r.estado.records, personajeId, 'objeto', nombre) } } : r;
    });
  }, [conResultado, sinPermiso, objetoDe]);

  const lanzarDados = useCallback((t: Tirada) => {
    propias.add(t.id);
    apuntarTirada(t);
    if (!t.privada) sala.current?.difundirTirada(t);
  }, [apuntarTirada]);

  const usar = useCallback((objetoId: string, personajeId?: string) => {
    const o = estado.objetos.find((x) => x.id === objetoId);
    const sin = o ? sinPermiso({ objeto: o }) : null;
    if (sin) return { ok: false as const, motivo: sin };
    // La comida se usa comiéndola: suma saciedad
    if (o?.categoria === 'Comida') {
      const pid = o.propietario.tipo === 'personaje' ? o.propietario.id : personajeId;
      const p = estado.personajes.find((x) => x.id === pid);
      if (!p) return { ok: false as const, motivo: `Dale ${o.nombre} a un personaje para comerlo` };
      const r = comer(p.id, o.id);
      return r.ok ? { ok: true as const, texto: r.texto } : r;
    }
    const r: ResultadoPlan = prepararUso(estado, objetoId, personajeId);
    if (!r.ok) return r;
    const p = estado.personajes.find((x) => x.id === r.plan.personajeId);
    if (!r.plan.dados || !p || !o) {
      cambiar((e) => { const x = aplicarUso(e, r.plan); return o ? { ...x, records: sumarUso(x.records, r.plan.personajeId, 'objeto', o.nombre) } : x; });
      return { ok: true as const, texto: r.texto };
    }
    // Los números ya están sacados en el plan: la mesa solo los enseña
    const t: Tirada = {
      id: crypto.randomUUID(), fecha: Date.now(), quien: p.id, nombre: primerNombre(p.nombre), estilo: estiloDe(p),
      dados: r.plan.dados.dados, modificador: r.plan.dados.modificador,
      motivo: `${o.nombre}${r.plan.cura != null ? ' · curación' : o.tiradaUso?.efecto === 'dano' ? ' · daño' : ''}`,
    };
    lanzarDados(t);
    // Cuando se paran los dados: el efecto y la tirada en el registro, con lo que ha pasado
    const entrada = crearEntrada({ autor: t.nombre, quien: t.quien, tipo: 'tirada', tirada: t, nota: r.texto });
    const tras = esperarTirada(t.id).then(() => cambiar((e) => {
      const x = anotar(aplicarUso(e, r.plan), entrada);
      return { ...x, records: sumarTirada(x.records, t, { objeto: o.nombre }) };
    }));
    return { ok: true as const, texto: r.texto, tras };
  }, [estado, comer, cambiar, lanzarDados, sinPermiso]);


  const saciedad = useCallback((ids: string[], delta: number) => cambiar((e) => cambiarSaciedad(e, ids, delta)), [cambiar]);

  const descansar = useCallback((ids: string[], tipo: Descanso, gastos: Record<string, GastoDados> = {}): ResultadoDescanso => {
    if (mirar) { cambiar((e) => e); return { hechos: [], bloqueados: [], textos: [], terminados: [] }; }
    // Cada uno gasta solo los dados de golpe de los personajes que maneja
    const propios = Object.fromEntries(Object.entries(gastos).filter(([id]) => !sinPermiso({ personajeId: id })));
    const plan = prepararDescanso(estado, ids, tipo, propios);
    const resumen = { hechos: plan.hechos, bloqueados: plan.bloqueados, textos: plan.textos, terminados: plan.terminados };
    if (!plan.curas.length) { cambiar((e) => aplicarDescanso(e, plan)); return resumen; }
    // Los dados de golpe ya están tirados en el plan: la mesa los enseña y, al pararse, se aplica todo
    const tiradas = plan.curas.map((c) => {
      const p = estado.personajes.find((x) => x.id === c.personajeId)!;
      const t: Tirada = {
        id: crypto.randomUUID(), fecha: Date.now(), quien: p.id, nombre: primerNombre(p.nombre), estilo: estiloDe(p),
        dados: c.dados, modificador: c.modificador, motivo: 'Dados de golpe · descanso corto',
      };
      lanzarDados(t);
      return { t, entrada: crearEntrada({ autor: t.nombre, quien: t.quien, tipo: 'tirada', tirada: t, nota: `Recupera ${c.cura} PV` }) };
    });
    const tras = Promise.all(tiradas.map(({ t }) => esperarTirada(t.id))).then(() => cambiar((e) => tiradas.reduce(
      (x, { t, entrada }) => ({ ...anotar(x, entrada), records: sumarTirada(x.records, t, { rasgo: 'Dados de golpe' }) }),
      aplicarDescanso(e, plan),
    )));
    return { ...resumen, tras };
  }, [estado, mirar, cambiar, sinPermiso, lanzarDados]);

  const dadoGolpe = useCallback((personajeId: string, caras: number, delta: 1 | -1) => {
    const sin = sinPermiso({ personajeId });
    if (sin) return sin;
    try { gastarDadoGolpe(estado, personajeId, caras, delta); } catch (err) { return (err as Error).message; }
    cambiar((e) => gastarDadoGolpe(e, personajeId, caras, delta));
    return null;
  }, [estado, cambiar, sinPermiso]);

  const edicion = useCallback((ed: Edicion) => {
    if (rol?.tipo !== 'dm') { const m = 'Solo el DM cambia las reglas de la partida'; avisarPermiso(m); return m; }
    cambiar((e) => cambiarEdicionYUsos(e, ed));
    return null;
  }, [rol, cambiar]);
  const monedasCampana = useCallback((activas: ClaveMoneda[]) => {
    if (rol?.tipo !== 'dm') { const m = 'Solo el DM decide qué monedas hay en la campaña'; avisarPermiso(m); return m; }
    const r = cambiarMonedasCampanaRegla(estado, activas, actor);
    if (!r.ok) return r.motivo;
    cambiar((e) => { const x = cambiarMonedasCampanaRegla(e, activas, actor); return x.ok ? x.estado : e; });
    return null;
  }, [estado, rol, actor, cambiar]);
  const datosCampana = useCallback((d: DatosCampana) => {
    if (rol?.tipo !== 'dm') { const m = 'Solo el DM cambia los datos de la campaña'; avisarPermiso(m); return m; }
    const m = validarCampana(d);
    if (m) return m;
    cambiar((e) => cambiarDatosCampana(e, d));
    return null;
  }, [rol, cambiar]);
  const herramientas = useCallback((sel: SeleccionHerramientas) => {
    if (rol?.tipo !== 'dm') { const m = 'Solo el DM elige las herramientas de la campaña'; avisarPermiso(m); return m; }
    cambiar((e) => cambiarHerramientasRegla(e, sel));
    return null;
  }, [rol, cambiar]);
  const condiciones = useCallback((personajeId: string, cambio: { condiciones?: string[]; agotamiento?: number }) => {
    if (!negar({ personajeId })) cambiar((e) => cambiarCondicionesRegla(e, personajeId, cambio));
  }, [cambiar, negar]);

  // El id se decide una vez, para que repetir el cambio (sincronización) dé siempre lo mismo
  const efecto = useCallback((ids: string[], ef: PlantillaEfecto) => { const conId = { ...ef, id: nuevoId('ef') }; cambiar((e) => aplicarEfecto(e, ids, conId)); }, [cambiar]);
  const editarEf = useCallback((personajeId: string, efectoId: string, cambios: PlantillaEfecto) => cambiar((e) => editarEfecto(e, personajeId, efectoId, cambios)), [cambiar]);
  const quitar = useCallback((personajeId: string, efectoId: string) => cambiar((e) => quitarEfecto(e, personajeId, efectoId)), [cambiar]);

  const tiempo = useCallback((segundos: number) => {
    if (mirar) { cambiar((e) => e); return []; }
    const ids = estado.personajes.map((p) => p.id);
    const { terminados } = pasarTiempo(estado, ids, segundos);
    cambiar((e) => pasarTiempo(e, e.personajes.map((p) => p.id), segundos).estado);
    return terminados;
  }, [estado, cambiar, mirar]);

  const guardarPj = useCallback((dado: Personaje, nuevo: boolean, o?: { propio?: boolean }) => {
    const propio = nuevo && !!o?.propio;
    // El id de uno nuevo se decide aquí, una vez: cada repetición del cambio crea el mismo y el rol puede apuntarle
    const p = nuevo && !dado.id ? { ...dado, id: nuevoId('pj') } : dado;
    const sin = propio ? null : sinPermiso(nuevo ? {} : { personajeId: p.id });
    if (sin) return sin;
    const motivo = validarPersonaje(estado, p);
    if (motivo) return motivo;
    // Al subir de nivel, las reservas que dependen de él (Imposición de manos…) se ponen al día
    cambiar((e) => { const r = guardarPersonaje(e, p, nuevo); return nuevo ? r : ajustarUsosPorNivel(r, p.id); }, propio);
    if (nuevo) tomarNuevo(p.id, propio);
    return null;
  }, [estado, cambiar, sinPermiso, tomarNuevo]);

  const eliminarPj = useCallback((id: string) => { if (!negar({ personajeId: id })) cambiar((e) => eliminarPersonaje(e, id)); }, [cambiar, negar]);

  const pvTemp = useCallback((personajeId: string, n: number) => {
    cambiar((e) => fijarPvTemporales(e, personajeId, n));
    return !mirar;
  }, [cambiar, mirar]);

  // ── Registro de partida ──
  const escribir = useCallback((datos: EntradaSinFirma) => {
    const entrada = crearEntrada({ ...firma(), ...datos } as NuevaEntrada);
    // Enseñar un rasgo cuenta como usarlo en los récords
    cambiar((e) => {
      const x = anotar(e, entrada);
      return entrada.tipo === 'habilidad' ? { ...x, records: sumarUso(x.records, entrada.quien, 'rasgo', entrada.habilidad.nombre) } : x;
    });
    return entrada;
  }, [firma, cambiar]);

  /** Lanza a la mesa y, cuando los dados se paran, lo apunta. No mira permisos: eso es de quien la llama. */
  const anotarTirada = useCallback(async (t: Tirada, extra: ExtraTirada = {}) => {
    // Un daño fijo (el golpe desarmado sin dado) no tiene nada que lanzar a la mesa: se anota sin más
    if (t.dados.length) lanzarDados(t);
    const { objeto, rasgo, ...enRegistro } = extra;
    const entrada = crearEntrada({ autor: t.nombre, quien: t.quien, tipo: 'tirada', tirada: t, ...enRegistro });
    // Se anota cuando los dados se paran, para no destripar el resultado en el chat. Las ocultas no cuentan
    // para los récords: los demás no las han visto.
    if (t.dados.length) await esperarTirada(t.id);
    if (t.privada) setRegistroLocal((l) => [...l, { ...entrada, local: true }].slice(-50));
    // Si ya estaba (el mismo efecto tirado desde otra pantalla, o el cambio repetido al sincronizar), ni se anota
    // ni suma a los récords otra vez
    else cambiar((e) => { const x = anotarEfecto(e, entrada); return x === e ? e : { ...x, records: sumarTirada(e.records, t, { objeto, rasgo }) }; });
    return entrada;
  }, [lanzarDados, cambiar]);

  const tirarYAnotar = useCallback(async (t: Tirada, extra: ExtraTirada = {}) => {
    // Cada uno tira por su personaje (el DM, por cualquiera); un espectador no tira
    const m = soloMirar(rol) ? 'Modo espectador: solo puedes mirar' : t.quien === QUIEN_DM ? (rol?.tipo === 'dm' ? null : 'Solo el DM tira como DM') : sinPermiso({ personajeId: t.quien });
    if (m) { avisarPermiso(m); return null; }
    // El modo elegido en el registro para la siguiente tirada de d20 manda sobre el del arma o la hoja, solo esta vez
    // (no en lo que se cuelga de otra tirada: el daño o la salvación del objetivo)
    const elegido = !extra.respondeA && t.dados.some((d) => d.tipo === 'd20') ? gastarModoSiguiente() : null;
    return anotarTirada(elegido ? forzarModo(t, elegido) : t, extra);
  }, [anotarTirada, rol, sinPermiso]);

  /** Confirma si un ataque del registro impacta o falla. Lo hace quien atacó o el DM; el primero que lo diga, vale. */
  const impacto = useCallback((entradaId: string, impacta: boolean) => {
    const at = (estado.registro ?? []).find((x) => x.id === entradaId);
    if (!at || at.tipo !== 'tirada') return;
    const m = soloMirar(rol) ? 'Modo espectador: solo puedes mirar' : at.quien === QUIEN_DM || !at.quien ? (rol?.tipo === 'dm' ? null : 'Solo el DM decide este ataque') : sinPermiso({ personajeId: at.quien });
    if (m) { avisarPermiso(m); return; }
    const entrada = crearEntrada({ ...firma(), tipo: 'impacto', respondeA: entradaId, impacta } as NuevaEntrada);
    cambiar((e) => confirmarImpactoRegla(e, entrada));
  }, [estado, rol, sinPermiso, firma, cambiar]);

  /**
   * Salvación de concentración al recibir daño. La tira la app, también si el daño lo apunta otro: no es una
   * acción de quien pulsa, sino una regla. Si la falla, el conjuro acaba en todos sus objetivos.
   */
  const salvarConcentracion = useCallback((p: Personaje, conjuro: string, dano: number) => {
    const cd = cdConcentracion(dano, edicionDe(estado));
    const t = crearTirada({ quien: p.id, nombre: primerNombre(p.nombre), estilo: estiloDe(p), ...tiradaDeValor(hoja(estado, p).salvaciones.con, `Concentración en ${conjuro} · salvación de CON`) });
    const falla = total(t) < cd;
    void anotarTirada(t, { nota: falla ? `Falla la CD ${cd}: pierde la concentración en ${conjuro}.` : `Supera la CD ${cd}: mantiene ${conjuro}.` })
      .then(() => { if (falla) cambiar((e) => terminarConcentracion(e, p.id)); });
  }, [estado, anotarTirada, cambiar]);

  const pv = useCallback((personajeId: string, delta: number) => {
    const p = estado.personajes.find((x) => x.id === personajeId);
    if (!p) return null;
    // Sin esto, un espectador veía «recibe 5 de daño» de un golpe que no se había aplicado
    if (mirar) { cambiar((e) => e); return null; }
    const r = cambiarPv(estado, personajeId, delta);
    cambiar((e) => (delta < 0 ? recibirDano(e, personajeId, -delta) : cambiarPv(e, personajeId, delta).estado));
    // A 0 PV la concentración ya se ha perdido (reaccionarPv)
    if (delta < 0 && r.despues > 0 && usa(estado, 'automatizacion')) {
      const conjuro = concentracionDe(estado, personajeId);
      if (conjuro) salvarConcentracion(p, conjuro, -delta);
    }
    return { antes: r.antes, despues: r.despues, tempAntes: r.tempAntes, temp: r.temp };
  }, [estado, cambiar, mirar, salvarConcentracion]);

  const usarRasgo = useCallback((el: EleccionRasgo) => {
    const sin = soloMirar(rol) ? 'Modo espectador: solo puedes mirar' : sinPermiso({ personajeId: el.personajeId });
    if (sin) return { ok: false as const, motivo: sin };
    const p = estado.personajes.find((x) => x.id === el.personajeId);
    if (!p) return { ok: false as const, motivo: 'Ese personaje ya no está' };
    const r = prepararRasgo(estado, el, bonosDeHoja(hoja(estado, p)));
    if (!r.ok) return r;
    const { plan } = r;
    const entrada = crearEntrada({ autor: primerNombre(p.nombre), quien: p.id, tipo: 'lanzamiento', lanzamiento: plan.tarjeta });
    const aplicar: Op = (e) => {
      const x = anotar(aplicarRasgo(e, plan), entrada);
      const usos = sumarUso(x.records, p.id, 'rasgo', plan.nombre);
      return { ...x, records: plan.tirada ? sumarTirada(usos, plan.tirada, { rasgo: plan.nombre }) : usos };
    };
    if (!plan.tirada) { cambiar(aplicar); return { ok: true as const, texto: plan.texto }; }
    // Los números ya están en el plan: la mesa los enseña y, al pararse, se aplica todo de una vez
    lanzarDados(plan.tirada);
    const tras = esperarTirada(plan.tirada.id).then(() => cambiar(aplicar));
    return { ok: true as const, texto: plan.texto, tras };
  }, [estado, rol, sinPermiso, cambiar, lanzarDados]);

  const tirarSalvacionMuerte = useCallback(async (personajeId: string) => {
    const sin = soloMirar(rol) ? 'Modo espectador: solo puedes mirar' : sinPermiso({ personajeId });
    if (sin) return sin;
    const r = prepararSalvacionMuerte(estado, personajeId);
    if (!r.ok) return r.motivo;
    await anotarTirada(r.plan.tirada, { nota: r.plan.nota });
    cambiar((e) => aplicarSalvacionMuerte(e, r.plan));
    return null;
  }, [estado, rol, sinPermiso, anotarTirada, cambiar]);

  const marcarSalvacionesMuerte = useCallback((personajeId: string, cambio: { exitos?: number; fallos?: number }) => {
    if (!negar({ personajeId })) cambiar((e) => fijarSalvacionesMuerte(e, personajeId, cambio));
  }, [cambiar, negar]);

  // ── Peticiones de objetos ──
  const pedir = useCallback((objetoId: string, destino: Destino, cantidad?: number) => {
    if (rol?.tipo !== 'jugador') return 'Solo un jugador pide objetos';
    const o = objetoDe(objetoId);
    if (!o) return 'El objeto ya no existe';
    const datos = { id: crypto.randomUUID(), objetoId, destino, cantidad: cantidad ?? o.cantidad, solicitante: rol.personajeId, autor: quien };
    try { pedirObjeto(estado, datos); } catch (err) { return (err as Error).message; }
    cambiar((e) => pedirObjeto(e, datos));
    return null;
  }, [estado, rol, quien, cambiar, objetoDe]);

  const resolverPet = useCallback((id: string, aceptar: boolean) => {
    const p = (estado.peticiones ?? []).find((x) => x.id === id);
    if (!p) return 'Esa petición ya no existe';
    const sin = sinPermiso({ personajeId: p.dueno });
    if (sin) return sin;
    try { resolverPeticion(estado, id, aceptar, quien); } catch (err) { return (err as Error).message; }
    cambiar((e) => resolverPeticion(e, id, aceptar, quien));
    return null;
  }, [estado, quien, cambiar, sinPermiso]);

  const cancelarPet = useCallback((id: string) => cambiar((e) => cancelarPeticion(e, id)), [cambiar]);
  const cantidad = useCallback((objetoId: string, nueva: number) => {
    const o = objetoDe(objetoId);
    const sin = sinPermiso({ objeto: o });
    if (sin) return sin;
    try { cambiarCantidad(estado, objetoId, nueva); } catch (err) { return (err as Error).message; }
    cambiar((e) => cambiarCantidad(e, objetoId, nueva));
    return null;
  }, [estado, cambiar, sinPermiso, objetoDe]);

  const reiniciarRecords = useCallback((quien?: string) => {
    if (!quien || quien === QUIEN_DM) {
      if (rol?.tipo !== 'dm') { avisarPermiso(quien ? 'Solo el DM limpia sus récords' : 'Solo el DM limpia los récords de toda la party'); return; }
    } else if (negar({ personajeId: quien })) return;
    cambiar((e) => {
      if (!quien) return { ...e, records: {} };
      const { [quien]: _fuera, ...resto } = e.records ?? {};
      return { ...e, records: resto };
    });
  }, [rol, cambiar, negar]);

  // Con el chat dentro, vaciarlo borra la conversación de todos: solo lo hace el DM
  const vaciarReg = useCallback(() => {
    if (rol?.tipo !== 'dm') { avisarPermiso('Solo el DM vacía el registro de toda la party'); return; }
    cambiar(vaciarRegistro);
    setRegistroLocal([]);
  }, [cambiar, rol]);

  const guardarHab = useCallback((personajeId: string, h: HabilidadPj) => {
    const sin = sinPermiso({ personajeId });
    if (sin) return sin;
    // El id de una nueva se decide una vez, para que repetir el cambio no la duplique
    const conId = { ...h, id: h.id || nuevoId('h') };
    try { guardarHabilidad(estado, personajeId, conId); } catch (err) { return (err as Error).message; }
    cambiar((e) => guardarHabilidad(e, personajeId, conId));
    return null;
  }, [estado, cambiar, sinPermiso]);
  const borrarHab = useCallback((personajeId: string, id: string) => { if (!negar({ personajeId })) cambiar((e) => borrarHabilidad(e, personajeId, id)); }, [cambiar, negar]);
  const colocarHab = useCallback((personajeId: string, id: string, destinoId: string, lado: 'antes' | 'despues') => { if (!negar({ personajeId })) cambiar((e) => colocarHabilidad(e, personajeId, id, destinoId, lado)); }, [cambiar, negar]);
  const usarHab = useCallback((personajeId: string, id: string, delta: number) => {
    const sin = sinPermiso({ personajeId });
    if (sin) return sin;
    try { usarHabilidad(estado, personajeId, id, delta); } catch (err) { return (err as Error).message; }
    cambiar((e) => usarHabilidad(e, personajeId, id, delta));
    return null;
  }, [estado, cambiar, sinPermiso]);

  const anadirComp = useCallback((personajeId: string, entrada: EntradaCompendio, eleccion?: Eleccion) => {
    const sin = sinPermiso({ personajeId });
    if (sin) return sin;
    // El id de un rasgo nuevo se decide una vez, para que repetir el cambio no lo duplique
    const op = { ...eleccion, id: nuevoId('h'), actor: quien };
    try { anadirEntrada(estado, personajeId, entrada, op); } catch (err) { return (err as Error).message; }
    cambiar((e) => anadirEntrada(e, personajeId, entrada, op));
    return null;
  }, [estado, quien, cambiar, sinPermiso]);

  const crearGuiado = useCallback((b: Borrador, cat: Catalogo, o?: { propio?: boolean }) => {
    const propio = !!o?.propio;
    const sin = propio ? null : sinPermiso({});
    if (sin) return { ok: false as const, motivo: sin };
    // Los ids se deciden una vez: cada repetición del cambio vuelve a sacar la misma tanda
    const id = nuevoId('pj');
    const lote = idsFijos();
    const op = (e: Estado) => crearPersonajeGuiado(e, b, cat, { id, ids: lote(), actor: propio ? b.nombre.trim() || quien : quien });
    try { op(estado); } catch (err) { return { ok: false as const, motivo: (err as Error).message }; }
    cambiar(op, propio);
    tomarNuevo(id, propio);
    return { ok: true as const, id };
  }, [estado, quien, cambiar, sinPermiso, tomarNuevo]);

  const subir = useCallback((personajeId: string, cat: Catalogo, claseId: string, d: DecisionesNivel) => {
    const sin = sinPermiso({ personajeId });
    if (sin) return sin;
    const lote = idsFijos();
    const op = (e: Estado) => subirNivel(e, personajeId, cat, claseId, d, lote());
    try { op(estado); } catch (err) { return (err as Error).message; }
    cambiar(op);
    return null;
  }, [estado, cambiar, sinPermiso]);

  const lanzar = useCallback((personajeId: string, habilidadId: string, con: { nivel: number; pacto?: boolean; ritual?: boolean }) => {
    const sin = sinPermiso({ personajeId });
    if (sin) return sin;
    try { lanzarConjuro(estado, personajeId, habilidadId, con); } catch (err) { return (err as Error).message; }
    cambiar((e) => lanzarConjuro(e, personajeId, habilidadId, con));
    return null;
  }, [estado, cambiar, sinPermiso]);

  const prepararConj = useCallback((personajeId: string, habilidadId: string, si: boolean) => { if (!negar({ personajeId })) cambiar((e) => prepararConjuro(e, personajeId, habilidadId, si)); }, [cambiar, negar]);

  const lanzarHechizo = useCallback((el: EleccionLanzamiento) => {
    // Basta con poder manejar a quien lanza: el conjuro sí cambia a sus objetivos, aunque sean de otro jugador
    const sin = soloMirar(rol) ? 'Modo espectador: solo puedes mirar' : sinPermiso({ personajeId: el.lanzadorId });
    if (sin) return { ok: false as const, motivo: sin };
    const r = prepararLanzamiento(estado, el);
    if (!r.ok) return r;
    const { plan } = r;
    const p = estado.personajes.find((x) => x.id === plan.lanzadorId)!;
    const autor = primerNombre(p.nombre);
    const entrada = plan.tarjeta ? crearEntrada({ autor, quien: p.id, tipo: 'lanzamiento', lanzamiento: plan.tarjeta }) : null;
    const aplicar: Op = (e) => {
      const x = aplicarLanzamiento(e, plan);
      const conTarjeta = entrada ? anotar(x, entrada) : x;
      const records = plan.dados.reduce((rec, t) => sumarTirada(rec, t, { rasgo: plan.nombre }), sumarUso(conTarjeta.records, p.id, 'rasgo', plan.nombre));
      return { ...conTarjeta, records };
    };
    // Los números ya están en el plan: la mesa los enseña y, al pararse, se aplica todo de una vez
    plan.dados.forEach(lanzarDados);
    const hecho = plan.dados.length ? Promise.all(plan.dados.map((t) => esperarTirada(t.id))).then(() => cambiar(aplicar)) : Promise.resolve(cambiar(aplicar));
    const tras = hecho.then(async () => {
      for (const a of plan.ataques) {
        await tirarYAnotar(a.tirada, { rasgo: plan.nombre, ...(plan.iconoUrl ? { icono: plan.iconoUrl } : {}), ...(a.siguiente ? { siguiente: a.siguiente } : {}), ...(a.efectos ? { efectos: a.efectos } : {}) });
      }
      // Con ataque y salvación, la salvación sale después del ataque
      if (plan.tarjetaTras) {
        const trasAtaque = crearEntrada({ autor, quien: p.id, tipo: 'lanzamiento', lanzamiento: plan.tarjetaTras });
        cambiar((e) => anotar(e, trasAtaque));
      }
    });
    return { ok: true as const, texto: plan.texto, tras };
  }, [estado, rol, sinPermiso, cambiar, lanzarDados, tirarYAnotar]);

  const tirarDanoConjuro = useCallback(async (entradaId: string, personajeId: string | undefined, d: DanoPendiente) => {
    const m = soloMirar(rol) ? 'Modo espectador: solo puedes mirar' : sinPermiso(personajeId ? { personajeId } : {});
    if (m) { avisarPermiso(m); return; }
    const p = estado.personajes.find((x) => x.id === personajeId);
    const plan = prepararDanoConjuro(estado, { quien: p?.id ?? QUIEN_DM, nombre: p ? primerNombre(p.nombre) : 'DM', estilo: estiloDe(p) }, d);
    const entradas = plan.tiradas.map(({ tirada }, i) => crearEntrada({
      autor: tirada.nombre, quien: tirada.quien, tipo: 'tirada', tirada, respondeA: entradaId, ...(i === plan.tiradas.length - 1 && plan.nota ? { nota: plan.nota } : {}),
    }));
    plan.tiradas.forEach(({ tirada }) => lanzarDados(tirada));
    await Promise.all(plan.tiradas.map(({ tirada }) => esperarTirada(tirada.id)));
    cambiar((e) => {
      const r = aplicarDanoConjuro(e, entradaId, entradas, plan);
      return r === e ? e : { ...r, records: plan.tiradas.reduce((rec, { tirada }) => sumarTirada(rec, tirada, {}), r.records) };
    });
  }, [estado, rol, sinPermiso, cambiar, lanzarDados]);

  const espacio = useCallback((personajeId: string, nivel: number, delta: 1 | -1) => {
    const sin = sinPermiso({ personajeId });
    if (sin) return sin;
    const op = (e: Estado) => (nivel === 0 ? gastarPacto(e, personajeId, delta) : gastarEspacio(e, personajeId, nivel, delta));
    try { op(estado); } catch (err) { return (err as Error).message; }
    cambiar(op);
    return null;
  }, [estado, cambiar, sinPermiso]);

  const ordenar = useCallback((p: Propietario, orden: OrdenInventario, dentroDe?: string) => {
    if (negar(p.tipo === 'personaje' ? { personajeId: p.id } : {})) return;
    cambiar((e) => ordenarInventario(e, p, orden, dentroDe));
  }, [cambiar, negar]);

  const recuperar = useCallback((fichaId: string, p: Propietario, n: number) => conResultado((e) => recuperarFicha(e, fichaId, p, n, quien)), [conResultado, quien]);
  const olvidar = useCallback((fichaId: string) => conResultado((e) => olvidarFicha(e, fichaId)), [conResultado]);
  const imagenFicha = useCallback((fichaId: string, url: string | undefined) => cambiar((e) => cambiarImagenFicha(e, fichaId, url)), [cambiar]);

  const guardarCriatura = useCallback((datos: Omit<Criatura, 'id' | 'creada' | 'actualizada'>, id?: string) => {
    // El id de una criatura nueva se decide una vez, para que repetir el cambio no cree otra
    const r = id ? editarCriatura(estado, id, datos) : crearCriatura(estado, datos, quien);
    if (!r.ok) return r;
    const nueva = r.estado.bestiario!.find((c) => c.id === r.id)!;
    cambiar((e) => {
      if (!id) return { ...e, bestiario: [...(e.bestiario ?? []), nueva] };
      const x = editarCriatura(e, id, datos);
      if (!x.ok) throw new Error(x.motivo);
      return x.estado;
    });
    return { ok: true as const, id: r.id };
  }, [estado, quien, cambiar]);

  const estiloDados = useCallback((personajeId: string, estilo: EstiloDados) => { if (!negar({ personajeId })) cambiar((e) => cambiarEstiloDados(e, personajeId, estilo)); }, [cambiar, negar]);

  const borrarCriatura = useCallback((id: string) => cambiar((e) => eliminarCriatura(e, id)), [cambiar]);
  const encuentro = useCallback((id: string, abatida: boolean) => cambiar((e) => registrarEncuentro(e, id, abatida)), [cambiar]);


  const sync = useMemo<Sincronizacion>(
    () => ({ disponible: supabaseDisponible, conexion, activa, recuperando: !!recuperando, codigo, sugerida, error: errorSync, descartes, motivoDescarte, abrir, crearCampana, recienCreada, yaInvitados, olvidar: olvidarCampana, crear: compartir, unirse, borrar, salir, cuentas, miembros, nombrarDm: nombrar,
      propiedad, pedirPersonaje: pedirPj, responderSolicitud, asignarPersonaje: asignarPj }),
    [conexion, activa, recuperando, codigo, sugerida, errorSync, descartes, motivoDescarte, abrir, crearCampana, recienCreada, yaInvitados, olvidarCampana, compartir, unirse, borrar, salir, cuentas, miembros, nombrar,
      propiedad, pedirPj, responderSolicitud, asignarPj],
  );

  const valor = useMemo(
    () => ({
      estado, actor, rol, setRol, sinPermiso, pedir, resolverPeticion: resolverPet, cancelarPeticion: cancelarPet, reiniciarRecords, cantidad, sync, validar, mover, sintonizar, monedas, cambiarImagen, prepararImagen, publicarImagen, guardarObjeto,
      eliminarObjeto: eliminar, usar, comer, cambiarSaciedad: saciedad, descansar, aplicarEfecto: efecto,
      editarEfecto: editarEf, quitarEfecto: quitar, pasarTiempo: tiempo, guardarPersonaje: guardarPj, eliminarPersonaje: eliminarPj, cambiarPv: pv, fijarPvTemporales: pvTemp, gastarEspacio: espacio, gastarDadoGolpe: dadoGolpe, ordenar,
      recuperarFicha: recuperar, olvidarFicha: olvidar, cambiarImagenFicha: imagenFicha, guardarCriatura, eliminarCriatura: borrarCriatura,
      registrarEncuentro: encuentro, tiradas, lanzarDados, cambiarEstiloDados: estiloDados, vaciarBolsa, privada, ocultar,
      registroLocal, escribir, tirarYAnotar, confirmarImpacto: impacto, vaciarRegistro: vaciarReg,
      guardarHabilidad: guardarHab, borrarHabilidad: borrarHab, colocarHabilidad: colocarHab, usarHabilidad: usarHab,
      anadirCompendio: anadirComp, crearPersonajeGuiado: crearGuiado, subirNivel: subir, lanzarConjuro: lanzar, prepararConjuro: prepararConj, lanzarHechizo, tirarDanoConjuro, usarRasgo, tirarSalvacionMuerte, marcarSalvacionesMuerte,
      cambiarEdicion: edicion, cambiarCondiciones: condiciones, cambiarMonedasCampana: monedasCampana, cambiarDatosCampana: datosCampana, cambiarHerramientas: herramientas,
    }),
    [estado, actor, rol, setRol, sinPermiso, pedir, resolverPet, cancelarPet, reiniciarRecords, cantidad, sync, validar, mover, sintonizar, monedas, cambiarImagen, prepararImagen, publicarImagen, guardarObjeto, eliminar,
      usar, comer, saciedad, descansar, efecto, quitar, tiempo, guardarPj, eliminarPj, pv, pvTemp, espacio, dadoGolpe, ordenar, recuperar, olvidar, imagenFicha, guardarCriatura, borrarCriatura, encuentro,
      tiradas, lanzarDados, estiloDados, vaciarBolsa, privada, ocultar,
      registroLocal, escribir, tirarYAnotar, impacto, vaciarReg, guardarHab, borrarHab, colocarHab, usarHab, anadirComp, crearGuiado, subir, lanzar, lanzarHechizo, tirarDanoConjuro, usarRasgo, tirarSalvacionMuerte, marcarSalvacionesMuerte, edicion, condiciones, monedasCampana, datosCampana, herramientas],
  );
  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>;
}

export function useCofre() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useCofre fuera de CofreProvider');
  return c;
}
