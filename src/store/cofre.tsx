// Estado de la app. Sin party compartida vive en el navegador (localStorage); con Supabase configurado y
// una party abierta, cada cambio se sincroniza con el resto de jugadores (sincro.ts). Las pantallas solo
// usan useCofre(): todos los cambios pasan por `cambiar`, que recibe una función pura del estado.

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  crearCriatura, editarCriatura, eliminarCriatura, registrarEncuentro, type ResultadoCriatura,
} from '../domain/bestiario';
import { cambiarImagenFicha, olvidarFicha, recuperarFicha, registrarEnBiblioteca, sincronizarBiblioteca, type ResultadoFicha } from '../domain/biblioteca';
import { cambiarEstiloDados, esTirada, estiloDe, QUIEN_DM, type EstiloDados, type Tirada } from '../domain/dados';
import { esperarTirada, propias } from '../dados/espera';
import { descansarEspacios, gastarEspacio, gastarPacto, recuperaEspacios } from '../domain/conjuros';
import { cambiarCondiciones as cambiarCondicionesRegla, descansarAgotamiento } from '../domain/condiciones';
import { cambiarEdicion as cambiarEdicionRegla, type Edicion } from '../domain/ediciones';
import {
  cambiarOcultaFicha, cambiarPrivada, nombreReservado, puedeVerContenido, puedeVerOculto, type QueHacerContenido, repararContenedores, reservarPara,
  vaciarBolsa as vaciarRegla,
} from '../domain/contenedores';
import { borrarHabilidad, guardarHabilidad, moverHabilidad, usarHabilidad } from '../domain/habilidades';
import { cancelarPeticion, pedirObjeto, resolverPeticion } from '../domain/peticiones';
import { sumarTirada, sumarUso } from '../domain/records';
import { actorDe, motivoSinPermiso, rolDesdeActor, rolValido, soloMirar, type Rol } from '../domain/roles';
import { anotar, crearEntrada, type EntradaSinFirma, type LineaChat, type NuevaEntrada, vaciarRegistro } from '../domain/registro';
import { cambiarCantidad, crearObjeto, editarObjeto, eliminarObjeto, estadoVacio, migrar, validarObjeto } from '../domain/objetos';
import { cambiarPv, eliminarPersonaje, fijarPvTemporales, guardarPersonaje, validarPersonaje } from '../domain/personajes';
import {
  alternarSintonia, atrapado, cambiarSaciedad, motivoMaldito, comer as comerRegla, descansar as descansarRegla, type Destino, moverObjeto, ordenarInventario,
  nuevoId, type OrdenInventario, personajeDelJugador, primerNombre, type ResultadoComer, type ResultadoSintonia, type Validacion, validarMovimiento,
} from '../domain/reglas';
import { aplicarMonedas, cambiarMonedasCampana as cambiarMonedasCampanaRegla, type Cambio, type ClaveMoneda, type ResultadoMonedas } from '../domain/monedas';
import {
  aplicarEfecto, aplicarRecarga, aplicarUso, descansarEfectos, pasarTiempo, prepararRecarga, prepararUso, quitarEfecto,
  type ResultadoPlan,
} from '../domain/uso';
import type { Criatura, EntradaRegistro, Estado, HabilidadPj, Objeto, Personaje, PlantillaEfecto, Propietario, RefAtaque } from '../domain/tipos';
import { LADO_IMAGEN, reducirImagen } from '../ui/interaccion';
import { PARTY_POR_DEFECTO } from '../config';
import { normalizarCodigo, Sala, subirImagen, supabaseDisponible, type Conexion, type Op } from './sincro';

/** Lo que acompaña a una tirada en el registro y en los récords (`objeto` o `rasgo`: lo que se usa). */
export type ExtraTirada = { ataque?: RefAtaque; respondeA?: string; nota?: string; siguiente?: { formula: string; motivo: string }; objeto?: string; rasgo?: string };

type SinEstado<T> = T extends { estado: Estado } ? Omit<T, 'estado'> : T;

const CLAVE = 'cofre:estado:v2';
const CLAVE_ACTOR = 'cofre:actor';
const CLAVE_ROL = 'cofre:rol';

/** Avisa de que algo no se ha hecho por falta de permiso (lo enseña App en el pie). */
export const avisarPermiso = (motivo: string) => window.dispatchEvent(new CustomEvent<string>('cofre:aviso', { detail: motivo }));
const CLAVE_PARTY = 'cofre:party';

function leer<T>(clave: string): T | null {
  try {
    const s = localStorage.getItem(clave);
    return s ? (JSON.parse(s) as T) : null;
  } catch {
    return null;
  }
}

function guardar(clave: string, valor: unknown) {
  try {
    if (valor == null) localStorage.removeItem(clave);
    else localStorage.setItem(clave, JSON.stringify(valor));
  } catch {
    // Sin almacenamiento (modo privado, cuota llena): la sesión sigue funcionando en memoria.
  }
}

/** Pone al día lo guardado con un modelo anterior y da ficha de biblioteca a los objetos que no la tengan. */
const migrarGuardado = (e: Estado) => sincronizarBiblioteca(repararContenedores(migrar(e)));

/** Si un cambio ya no vale (lanza un error), el estado se queda como estaba. */
const probar = (op: Op) => (e: Estado) => { try { return op(e); } catch { return e; } };

/** Marca de «este navegador salió de la party a propósito»: no se vuelve a entrar sola. */
const SIN_PARTY = '-';

/** Código de party de la URL (?party=ABC123), el último usado en este navegador o el de la mesa. */
function codigoInicial(): string | null {
  const url = new URLSearchParams(window.location.search).get('party');
  if (url) return normalizarCodigo(url);
  const guardado = leer<string>(CLAVE_PARTY);
  if (guardado === SIN_PARTY) return null;
  return guardado || PARTY_POR_DEFECTO || null;
}

/** El enlace lleva el código salvo para la party de la mesa, que es la de la web sin más. */
function ponerCodigoEnUrl(codigo: string | null) {
  const u = new URL(window.location.href);
  if (codigo && codigo !== PARTY_POR_DEFECTO) u.searchParams.set('party', codigo);
  else u.searchParams.delete('party');
  window.history.replaceState(null, '', u);
}

export interface Sincronizacion {
  /** Hay Supabase configurado. */
  disponible: boolean;
  conexion: Conexion;
  codigo: string | null;
  error: string | null;
  /** Cuántos cambios de este jugador se han descartado porque otro guardó antes algo incompatible. */
  descartes: number;
  /** Sube la party de este navegador como una party compartida nueva y entra en ella. */
  crear: () => Promise<void>;
  unirse: (codigo: string) => Promise<void>;
  /** Deja la party compartida y vuelve a los datos de este navegador. */
  salir: () => void;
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
  /** Descanso: hambre, recarga de objetos y rasgos, y fin de los efectos que acaban. */
  descansar: (ids: string[], tipo: 'corto' | 'largo') => { hechos: string[]; bloqueados: string[]; recargas: string[]; terminados: string[] };
  aplicarEfecto: (ids: string[], efecto: PlantillaEfecto) => void;
  quitarEfecto: (personajeId: string, efectoId: string) => void;
  /** Pasa el tiempo de juego para toda la party; devuelve los efectos que se acaban. */
  pasarTiempo: (segundos: number) => string[];
  guardarPersonaje: (p: Personaje, nuevo: boolean) => string | null;
  eliminarPersonaje: (id: string) => void;
  /** Daño (negativo) o curación (positivo); devuelve los PV (y los temporales) antes y después. */
  cambiarPv: (personajeId: string, delta: number) => { antes: number; despues: number; tempAntes: number; temp: number } | null;
  /** Pone los PV temporales de un personaje; 0 los quita. */
  fijarPvTemporales: (personajeId: string, n: number) => void;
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
  vaciarRegistro: () => void;
  // ── Habilidades de la ficha ──
  guardarHabilidad: (personajeId: string, h: HabilidadPj) => string | null;
  borrarHabilidad: (personajeId: string, id: string) => void;
  moverHabilidad: (personajeId: string, id: string, delta: -1 | 1) => void;
  usarHabilidad: (personajeId: string, id: string, delta: number) => string | null;
  // ── Reglas de la partida ──
  /** Cambia la edición de las reglas de la party (solo el DM). Devuelve el motivo si no se puede. */
  cambiarEdicion: (edicion: Edicion) => string | null;
  /** Pone las condiciones y el nivel de agotamiento de un personaje. */
  cambiarCondiciones: (personajeId: string, cambio: { condiciones?: string[]; agotamiento?: number }) => void;
  /** Deja en la campaña solo esas monedas y cambia lo que hubiera de las demás (solo el DM). Devuelve el motivo si no se puede. */
  cambiarMonedasCampana: (activas: ClaveMoneda[]) => string | null;
}

const Ctx = createContext<Cofre | null>(null);

export function CofreProvider({ children }: { children: ReactNode }) {
  const [estado, setEstado] = useState<Estado>(() => {
    const guardado = leer<Estado>(CLAVE);
    return guardado ? migrarGuardado(guardado) : estadoVacio();
  });
  const [rolGuardado, setRolGuardado] = useState<Rol | null>(() => leer<Rol>(CLAVE_ROL));
  const actorViejo = useMemo(() => leer<string>(CLAVE_ACTOR), []);
  const [conexion, setConexion] = useState<Conexion>('local');
  const [codigo, setCodigo] = useState<string | null>(null);
  const [errorSync, setErrorSync] = useState<string | null>(null);
  const sala = useRef<Sala | null>(null);
  const local = useRef(estado);

  // Sin party compartida, lo de este navegador se guarda en localStorage
  useEffect(() => {
    if (!codigo) { local.current = estado; guardar(CLAVE, estado); }
  }, [estado, codigo]);

  const [descartes, setDescartes] = useState(0);
  const emitir = useCallback((e: Estado, c: Conexion, descartado?: boolean) => {
    setEstado(e);
    setConexion(c);
    if (descartado) setDescartes((n) => n + 1);
  }, []);

  const [tiradas, setTiradas] = useState<Tirada[]>([]);
  const apuntarTirada = useCallback((t: unknown) => {
    if (esTirada(t)) setTiradas((l) => [t, ...l.filter((x) => x.id !== t.id)].slice(0, 30));
  }, []);

  const entrar = useCallback((s: Sala) => {
    sala.current?.cerrar();
    s.alTirar = apuntarTirada;
    sala.current = s;
    setCodigo(s.codigo);
    setErrorSync(null);
    guardar(CLAVE_PARTY, s.codigo);
    ponerCodigoEnUrl(s.codigo);
  }, [apuntarTirada]);

  const unirse = useCallback(async (texto: string) => {
    const c = normalizarCodigo(texto);
    if (!c) { setErrorSync('Escribe el código de la party'); return; }
    setConexion('conectando');
    try {
      const s = await Sala.abrir(c, emitir, migrarGuardado);
      if (!s) { setErrorSync(`No hay ninguna party con el código ${c}`); setConexion(sala.current ? 'sincronizado' : 'local'); return; }
      entrar(s);
    } catch (err) {
      setErrorSync(`No se pudo conectar: ${(err as Error).message}`);
      setConexion(sala.current ? 'sin-conexion' : 'local');
    }
  }, [emitir, entrar]);

  const crear = useCallback(async () => {
    setConexion('conectando');
    try {
      entrar(await Sala.crear(local.current, emitir, migrarGuardado));
    } catch (err) {
      setErrorSync(`No se pudo crear la party: ${(err as Error).message}`);
      setConexion('local');
    }
  }, [emitir, entrar]);

  const salir = useCallback(() => {
    sala.current?.cerrar();
    sala.current = null;
    setCodigo(null);
    setConexion('local');
    guardar(CLAVE_PARTY, SIN_PARTY);
    ponerCodigoEnUrl(null);
    setEstado(local.current);
  }, []);

  // Al abrir, vuelve a la party de la URL o a la última usada
  useEffect(() => {
    const c = codigoInicial();
    if (c && supabaseDisponible) void unirse(c);
    return () => sala.current?.cerrar();
  }, [unirse]);

  // El rol elegido; si no hay (o su personaje no está en esta party), el que sale del nombre de antes
  const rol: Rol | null = rolValido(estado, rolGuardado) ? rolGuardado : rolDesdeActor(estado, actorViejo);
  const actor = actorDe(estado, rol);
  const setRol = useCallback((r: Rol) => {
    setRolGuardado(r);
    guardar(CLAVE_ROL, r);
  }, []);
  useEffect(() => { if (actor) guardar(CLAVE_ACTOR, actor); }, [actor]);

  const quien = actor || 'Alguien';
  const sinPermiso = useCallback((que?: { personajeId?: string; objeto?: Objeto }) => motivoSinPermiso(estado, rol, que), [estado, rol]);
  /** Comprueba el permiso; si no lo hay, avisa y devuelve el motivo. */
  const negar = useCallback((que?: { personajeId?: string; objeto?: Objeto }) => {
    const m = motivoSinPermiso(estado, rol, que);
    if (m) avisarPermiso(m);
    return m;
  }, [estado, rol]);

  const mirar = soloMirar(rol);
  const cambiar = useCallback((op: Op) => {
    // Un espectador (o quien aún no ha dicho quién es) no cambia nada
    if (mirar) { avisarPermiso(rol ? 'Modo espectador: solo puedes mirar' : 'Elige quién eres para poder cambiar cosas'); return; }
    // Después de cada cambio, la biblioteca apunta los objetos nuevos y quién tiene cada uno
    // y ninguna bolsa queda dentro de otra ni apuntando a algo que ya no es una bolsa
    const conBiblioteca: Op = (e) => sincronizarBiblioteca(repararContenedores(op(e)));
    if (sala.current) sala.current.aplicar(conBiblioteca);
    else setEstado(probar(conBiblioteca));
  }, [mirar, rol]);


  /** Comprueba un resultado sobre el estado actual y, si vale, repite el cambio sobre el que haya al guardar. */
  const conResultado = useCallback(<R extends { ok: true; estado: Estado } | { ok: false; motivo: string }>(f: (e: Estado) => R): SinEstado<R> => {
    const r = f(estado);
    if (!r.ok) return r as SinEstado<R>;
    cambiar((e) => { const x = f(e); if (!x.ok) throw new Error(x.motivo); return x.estado; });
    const { estado: _e, ...resto } = r;
    return resto as SinEstado<R>;
  }, [estado, cambiar]);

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
    const pj = personajeDelJugador(estado, actor);
    return pj ? { autor: primerNombre(pj.nombre), quien: pj.id } : { autor: quien, quien: actor === 'DM' ? 'dm' : undefined };
  }, [estado, actor, quien]);

  // El registro solo guarda tiradas y tarjetas de habilidades: comer, usar, descansar o curarse no se anotan
  const comer = useCallback((personajeId: string, objetoId: string) => {
    const m = sinPermiso({ personajeId }) ?? sinPermiso({ objeto: objetoDe(objetoId) });
    if (m) return { ok: false as const, motivo: m };
    const nombre = objetoDe(objetoId)?.nombre ?? '';
    return conResultado((e) => {
      const r = comerRegla(e, personajeId, objetoId);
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

  const descansar = useCallback((ids: string[], tipo: 'corto' | 'largo') => {
    const r = descansarRegla(estado, ids, tipo);
    // Quien no puede hacer el descanso largo por hambre tampoco recupera
    const recarga = prepararRecarga(estado, r.hechos, tipo);
    const efectos = descansarEfectos(estado, r.hechos, tipo);
    const espacios = estado.personajes.filter((p) => r.hechos.includes(p.id) && recuperaEspacios(p, tipo)).map((p) => `${primerNombre(p.nombre)}: espacios de conjuro`);
    // [5e] El descanso largo quita además un nivel de agotamiento
    const agotados = tipo === 'largo' ? estado.personajes.filter((p) => r.hechos.includes(p.id) && p.agotamiento).map((p) => `${primerNombre(p.nombre)}: agotamiento ${p.agotamiento} → ${p.agotamiento! - 1}`) : [];
    cambiar((e) => {
      const x = descansarEspacios(descansarEfectos(aplicarRecarga(descansarRegla(e, r.hechos, tipo).estado, recarga), r.hechos, tipo).estado, r.hechos, tipo);
      return tipo === 'largo' ? descansarAgotamiento(x, r.hechos) : x;
    });
    return { hechos: r.hechos, bloqueados: r.bloqueados, recargas: [...recarga.textos, ...espacios, ...agotados], terminados: efectos.terminados };
  }, [estado, cambiar]);

  const edicion = useCallback((ed: Edicion) => {
    if (rol?.tipo !== 'dm') { const m = 'Solo el DM cambia las reglas de la partida'; avisarPermiso(m); return m; }
    cambiar((e) => cambiarEdicionRegla(e, ed));
    return null;
  }, [rol, cambiar]);
  const monedasCampana = useCallback((activas: ClaveMoneda[]) => {
    if (rol?.tipo !== 'dm') { const m = 'Solo el DM decide qué monedas hay en la campaña'; avisarPermiso(m); return m; }
    const r = cambiarMonedasCampanaRegla(estado, activas, actor);
    if (!r.ok) return r.motivo;
    cambiar((e) => { const x = cambiarMonedasCampanaRegla(e, activas, actor); return x.ok ? x.estado : e; });
    return null;
  }, [estado, rol, actor, cambiar]);
  const condiciones = useCallback((personajeId: string, cambio: { condiciones?: string[]; agotamiento?: number }) => {
    if (!negar({ personajeId })) cambiar((e) => cambiarCondicionesRegla(e, personajeId, cambio));
  }, [cambiar, negar]);

  const efecto = useCallback((ids: string[], ef: PlantillaEfecto) => cambiar((e) => aplicarEfecto(e, ids, ef)), [cambiar]);
  const quitar = useCallback((personajeId: string, efectoId: string) => cambiar((e) => quitarEfecto(e, personajeId, efectoId)), [cambiar]);

  const tiempo = useCallback((segundos: number) => {
    const ids = estado.personajes.map((p) => p.id);
    const { terminados } = pasarTiempo(estado, ids, segundos);
    cambiar((e) => pasarTiempo(e, e.personajes.map((p) => p.id), segundos).estado);
    return terminados;
  }, [estado, cambiar]);

  const guardarPj = useCallback((p: Personaje, nuevo: boolean) => {
    const sin = sinPermiso(nuevo ? {} : { personajeId: p.id });
    if (sin) return sin;
    const motivo = validarPersonaje(estado, p);
    if (motivo) return motivo;
    cambiar((e) => guardarPersonaje(e, p, nuevo));
    return null;
  }, [estado, cambiar, sinPermiso]);

  const eliminarPj = useCallback((id: string) => { if (!negar({ personajeId: id })) cambiar((e) => eliminarPersonaje(e, id)); }, [cambiar, negar]);

  const pv = useCallback((personajeId: string, delta: number) => {
    if (!estado.personajes.some((p) => p.id === personajeId)) return null;
    const r = cambiarPv(estado, personajeId, delta);
    cambiar((e) => cambiarPv(e, personajeId, delta).estado);
    return { antes: r.antes, despues: r.despues, tempAntes: r.tempAntes, temp: r.temp };
  }, [estado, cambiar]);

  const pvTemp = useCallback((personajeId: string, n: number) => cambiar((e) => fijarPvTemporales(e, personajeId, n)), [cambiar]);

  // ── Registro de partida ──
  const [registroLocal, setRegistroLocal] = useState<LineaChat[]>([]);

  const escribir = useCallback((datos: EntradaSinFirma) => {
    const entrada = crearEntrada({ ...firma(), ...datos } as NuevaEntrada);
    // Enseñar un rasgo cuenta como usarlo en los récords
    cambiar((e) => {
      const x = anotar(e, entrada);
      return entrada.tipo === 'habilidad' ? { ...x, records: sumarUso(x.records, entrada.quien, 'rasgo', entrada.habilidad.nombre) } : x;
    });
    return entrada;
  }, [firma, cambiar]);

  const tirarYAnotar = useCallback(async (t: Tirada, extra: ExtraTirada = {}) => {
    // Cada uno tira por su personaje (el DM, por cualquiera); un espectador no tira
    const m = soloMirar(rol) ? 'Modo espectador: solo puedes mirar' : t.quien === QUIEN_DM ? (rol?.tipo === 'dm' ? null : 'Solo el DM tira como DM') : sinPermiso({ personajeId: t.quien });
    if (m) { avisarPermiso(m); return null; }
    lanzarDados(t);
    const { objeto, rasgo, ...enRegistro } = extra;
    const entrada = crearEntrada({ autor: t.nombre, quien: t.quien, tipo: 'tirada', tirada: t, ...enRegistro });
    // Se anota cuando los dados se paran, para no destripar el resultado en el chat. Las ocultas no cuentan
    // para los récords: los demás no las han visto.
    await esperarTirada(t.id);
    if (t.privada) setRegistroLocal((l) => [...l, { ...entrada, local: true }].slice(-50));
    else cambiar((e) => ({ ...anotar(e, entrada), records: sumarTirada(e.records, t, { objeto, rasgo }) }));
    return entrada;
  }, [lanzarDados, cambiar, rol, sinPermiso]);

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

  const vaciarReg = useCallback(() => { cambiar(vaciarRegistro); setRegistroLocal([]); }, [cambiar]);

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
  const moverHab = useCallback((personajeId: string, id: string, delta: -1 | 1) => { if (!negar({ personajeId })) cambiar((e) => moverHabilidad(e, personajeId, id, delta)); }, [cambiar, negar]);
  const usarHab = useCallback((personajeId: string, id: string, delta: number) => {
    const sin = sinPermiso({ personajeId });
    if (sin) return sin;
    try { usarHabilidad(estado, personajeId, id, delta); } catch (err) { return (err as Error).message; }
    cambiar((e) => usarHabilidad(e, personajeId, id, delta));
    return null;
  }, [estado, cambiar, sinPermiso]);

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
    () => ({ disponible: supabaseDisponible, conexion, codigo, error: errorSync, descartes, crear, unirse, salir }),
    [conexion, codigo, errorSync, descartes, crear, unirse, salir],
  );

  const valor = useMemo(
    () => ({
      estado, actor, rol, setRol, sinPermiso, pedir, resolverPeticion: resolverPet, cancelarPeticion: cancelarPet, reiniciarRecords, cantidad, sync, validar, mover, sintonizar, monedas, cambiarImagen, prepararImagen, guardarObjeto,
      eliminarObjeto: eliminar, usar, comer, cambiarSaciedad: saciedad, descansar, aplicarEfecto: efecto,
      quitarEfecto: quitar, pasarTiempo: tiempo, guardarPersonaje: guardarPj, eliminarPersonaje: eliminarPj, cambiarPv: pv, fijarPvTemporales: pvTemp, gastarEspacio: espacio, ordenar,
      recuperarFicha: recuperar, olvidarFicha: olvidar, cambiarImagenFicha: imagenFicha, guardarCriatura, eliminarCriatura: borrarCriatura,
      registrarEncuentro: encuentro, tiradas, lanzarDados, cambiarEstiloDados: estiloDados, vaciarBolsa, privada, ocultar,
      registroLocal, escribir, tirarYAnotar, vaciarRegistro: vaciarReg,
      guardarHabilidad: guardarHab, borrarHabilidad: borrarHab, moverHabilidad: moverHab, usarHabilidad: usarHab,
      cambiarEdicion: edicion, cambiarCondiciones: condiciones, cambiarMonedasCampana: monedasCampana,
    }),
    [estado, actor, rol, setRol, sinPermiso, pedir, resolverPet, cancelarPet, reiniciarRecords, cantidad, sync, validar, mover, sintonizar, monedas, cambiarImagen, prepararImagen, guardarObjeto, eliminar,
      usar, comer, saciedad, descansar, efecto, quitar, tiempo, guardarPj, eliminarPj, pv, pvTemp, espacio, ordenar, recuperar, olvidar, imagenFicha, guardarCriatura, borrarCriatura, encuentro,
      tiradas, lanzarDados, estiloDados, vaciarBolsa, privada, ocultar,
      registroLocal, escribir, tirarYAnotar, vaciarReg, guardarHab, borrarHab, moverHab, usarHab, edicion, condiciones, monedasCampana],
  );
  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>;
}

export function useCofre() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useCofre fuera de CofreProvider');
  return c;
}
