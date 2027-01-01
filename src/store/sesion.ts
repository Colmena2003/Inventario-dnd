// La campaña abierta en este navegador y quién es en ella. Sin party compartida vive en el navegador (localStorage);
// con Supabase configurado y una party abierta, cada acción se sincroniza con el resto de jugadores (sincro.ts).
// También: el rol (con cuentas, lo confirma el servidor), los miembros, los dueños de los personajes y las tiradas
// que llegan de los demás. Las áreas del almacén (store/areas) mandan sus acciones con `mandar`.

import { conMotivo } from './errorRed';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { accion, probarAccion, type Accion } from '../domain/acciones';
import { sincronizarBiblioteca } from '../domain/biblioteca';
import { esTirada, type Tirada } from '../domain/dados';
import { nuevaCampana, validarCampana, type DatosCampana } from '../domain/campanas';
import { repararContenedores } from '../domain/contenedores';
import type { Edicion } from '../domain/ediciones';
import type { SeleccionHerramientas } from '../domain/herramientas';
import { estadoVacio, migrar } from '../domain/objetos';
import type { Efimero, Presente } from '../domain/presencia';
import type { Propiedad } from '../domain/propiedad';
import type { LineaChat } from '../domain/registro';
import { actorDe, rolValido, type Rol } from '../domain/roles';
import type { Estado } from '../domain/tipos';
import { avisarPermiso } from './base';
import { borrarLocal, crearLocal, esDmEn, guardarLocal, guardarPermisoDm, guardarRol, leerLocal, leerRol, olvidarConocida, recordarConocida } from './campanas';
import {
  asignarPersonaje, borrarParty, elegirRolServidor, leerMiRol, leerPropiedad, listarMiembros, nombrarDm, normalizarCodigo, pedirPersonaje,
  resolverSolicitud, subirImagen, supabaseDisponible, usuarioActual,
  type Conexion, type Miembro, type MiRol, type SalaAbierta,
} from './sincro';
import { abrirSala, crearSala } from './sincroTablas';
import type { ReglasMesa } from '../domain/reglasMesa';
import { abrirCanalMesa, CanalMesa } from './mesa';
import { abrirVentanas, decirVentanas, oirVentanas, PARAMETRO_ABRIR } from './ventanas';


/** Pone al día lo guardado con un modelo anterior y da ficha de biblioteca a los objetos que no la tengan. */
export const migrarGuardado = (e: Estado) => sincronizarBiblioteca(repararContenedores(migrar(e)));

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
  u.searchParams.delete(PARAMETRO_ABRIR);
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
  try {
    const antes = JSON.parse(sessionStorage.getItem(CLAVE_ABIERTA) ?? 'null') as CampanaActiva | null;
    if (antes) return antes;
  } catch { /* como si no hubiera ninguna */ }
  return deOtraVentana();
}

/**
 * La segunda ventana abierta a mano (dos pantallas) no hereda la sesión de la primera: la dirección dice a cuál entrar.
 * Solo si este navegador ya jugaba en ella; a quien le pasen ese enlace le sale la pantalla de inicio, como siempre.
 */
function deOtraVentana(): CampanaActiva | null {
  const id = new URLSearchParams(window.location.search).get(PARAMETRO_ABRIR);
  if (!id) return null;
  if (id === codigoDeUrl()) return leerRol(id) ? { id, local: false } : null;
  return leerLocal(id) ? { id, local: true } : null;
}

export interface Sincronizacion {
  /** Hay Supabase configurado. */
  disponible: boolean;
  conexion: Conexion;
  /** La campaña abierta; null mientras se está en la pantalla de inicio. */
  activa: CampanaActiva | null;
  /** Código de la party compartida abierta (null si es de este navegador o no hay ninguna). */
  codigo: string | null;
  /** El servidor filtra por destinatario las filas compartidas del Registro. */
  enTablas: boolean;
  /** Se está volviendo a abrir la campaña de antes de recargar la página. */
  recuperando: boolean;
  /** Código que venía en el enlace, para destacarlo en la pantalla de inicio. */
  sugerida: string | null;
  error: string | null;
  /** Cuántos cambios de este jugador se han descartado porque otro guardó antes algo incompatible. */
  descartes: number;
  /** Por qué se descartó el último cambio, si fue el servidor quien lo rechazó; null si chocó con el de otro jugador. */
  motivoDescarte: string | null;
  /** Cambios de este navegador que esperan a guardarse en la party (a salvo en el navegador aunque se recargue). */
  porEnviar: number;
  abrir: (c: CampanaActiva) => Promise<string | null>;
  /** Crea una campaña (cualquiera puede) y entra como DM; `portada` es la imagen reducida (data URL). Devuelve el motivo si no se puede. */
  crearCampana: (datos: DatosCampana, edicion: Edicion, portada: string | undefined, herramientas: SeleccionHerramientas, reglasMesa?: ReglasMesa) => Promise<string | null>;
  /** Crea una campaña nueva con el estado de una copia (copia.ts) y entra como DM. Devuelve el motivo si no se ha podido. */
  importarCampana: (estado: Estado) => Promise<string | null>;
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
  /** Quién está conectado ahora a la campaña compartida (canal de presencia, A1.6). Vacío en las de este navegador. */
  presentes: Presente[];
  /** Este navegador en la lista de presentes (su usuario, o un id de la pestaña sin cuentas). */
  yoPresente: string;
  /** Manda un aviso efímero al resto (no se guarda): «está escribiendo…» y, con el tablero, arrastres y punteros. */
  efimero: (e: Efimero) => void;
  /** Escucha los avisos efímeros del resto; devuelve cómo dejar de escuchar. */
  escucharEfimero: (f: (e: Efimero) => void) => () => void;
}

export interface Sesion {
  estado: Estado;
  rol: Rol | null;
  actor: string;
  setRol: (rol: Rol) => void;
  /** Quien crea su personaje pasa a llevarlo: el que entra sin uno y el jugador que se hace otro. El DM sigue siendo DM. */
  tomarNuevo: (id: string, propio: boolean) => void;
  /** Usuario anónimo de este navegador (con cuentas), para firmar las acciones. */
  usuario: string | null;
  /** Manda una acción ya comprobada: a la party compartida o al estado de este navegador. */
  mandar: (a: Accion) => void;
  /** Código de la party compartida abierta, para subir imágenes. */
  codigo: string | null;
  sync: Sincronizacion;
  tiradas: Tirada[];
  /** Apunta una tirada propia y, si no es privada, se la enseña al resto. */
  difundir: (t: Tirada) => void;
  registroLocal: LineaChat[];
  setRegistroLocal: (f: (l: LineaChat[]) => LineaChat[]) => void;
}

/**
 * Para un setState: deja el valor de antes si el nuevo dice lo mismo. Lo que se relee del servidor cada medio minuto
 * (rol, cuentas, propiedad) llega como objeto nuevo aunque no haya cambiado nada; sin esto se repintaba toda la
 * pantalla y se reenviaba la presencia a todos cada 30 s. Las dos copias vienen de la misma función del servidor,
 * así que sus claves salen en el mismo orden.
 */
const siCambia = <T,>(nuevo: T) => (antes: T): T => (JSON.stringify(antes) === JSON.stringify(nuevo) ? antes : nuevo);

export function useSesion(): Sesion {
  // Hasta que se elige una campaña en la pantalla de inicio no hay nada abierto
  const [estado, setEstado] = useState<Estado>(estadoVacio);
  const [activa, setActiva] = useState<CampanaActiva | null>(null);
  const [rolGuardado, setRolGuardado] = useState<Rol | null>(null);
  const [conexion, setConexion] = useState<Conexion>('local');
  const [errorSync, setErrorSync] = useState<string | null>(null);
  const sala = useRef<SalaAbierta | null>(null);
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

  // Con la cola guardada en el navegador ya no se pierde nada al cerrar sin conexión; aun así, mientras se guarda,
  // el navegador pregunta antes de cerrar (los demás no lo verán hasta que se vuelva a abrir la campaña)
  useEffect(() => {
    if (conexion !== 'guardando' && conexion !== 'sin-conexion') return;
    const aviso = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', aviso);
    return () => window.removeEventListener('beforeunload', aviso);
  }, [conexion]);

  const [descartes, setDescartes] = useState(0);
  const [motivoDescarte, setMotivoDescarte] = useState<string | null>(null);
  const [porEnviar, setPorEnviar] = useState(0);
  const emitir = useCallback((e: Estado, c: Conexion, descartado?: true | string, pendientes = 0) => {
    setEstado(e);
    setConexion(c);
    setPorEnviar(pendientes);
    if (descartado) {
      setMotivoDescarte(typeof descartado === 'string' ? descartado : null);
      setDescartes((n) => n + 1);
    }
  }, []);

  const [tiradas, setTiradas] = useState<Tirada[]>([]);
  const apuntarTirada = useCallback((t: unknown) => {
    if (esTirada(t)) setTiradas((l) => [t, ...l.filter((x) => x.id !== t.id)].slice(0, 30));
  }, []);
  const difundir = useCallback((t: Tirada) => {
    apuntarTirada(t);
    // Las privadas para alguien tampoco ruedan en las demás pantallas: el resultado le llega en el registro
    if (!t.privada && !t.para) sala.current?.difundirTirada(t);
    // A la otra ventana de este navegador (dos pantallas) no le llegan por el servidor las ocultas ni las de una campaña local
    if (t.privada || t.para || !sala.current) decirVentanas({ que: 'tirada', t });
  }, [apuntarTirada]);

  // Tiradas ocultas de este navegador: son de la campaña abierta, no pasan a la siguiente
  const [registroLocal, setLineas] = useState<LineaChat[]>([]);
  const registroVivo = useRef(registroLocal);
  registroVivo.current = registroLocal;
  /** Lo que cambia aquí, también en la otra ventana. */
  const setRegistroLocal = useCallback((f: (l: LineaChat[]) => LineaChat[]) => {
    const antes = registroVivo.current;
    const l = f(antes);
    registroVivo.current = l;
    setLineas(l);
    if (!l.length) decirVentanas({ que: 'vaciar-lineas' });
    else for (const x of l) if (!antes.some((y) => y.id === x.id)) decirVentanas({ que: 'linea', l: x });
  }, []);

  // Con cuentas, el rol de cada campaña lo guarda el servidor; localStorage queda como copia para abrir rápido
  const [cuentas, setCuentas] = useState<MiRol | null>(null);
  const [usuario, setUsuario] = useState<string | null>(null);
  const abiertaId = useRef<string | null>(null);
  // El permiso de DM se copia en el navegador: la pantalla de inicio lo usa para ofrecer borrar la campaña
  useEffect(() => {
    if (cuentas && abiertaId.current) guardarPermisoDm(abiertaId.current, cuentas.esDm);
  }, [cuentas]);
  useEffect(() => {
    if (!cuentas) return;
    void usuarioActual().then(setUsuario).catch(() => {});
  }, [!!cuentas]);

  // Dueños de los personajes y solicitudes pendientes (supabase/07-propiedad.sql); null sin cuentas
  const [propiedad, setPropiedad] = useState<Propiedad | null>(null);
  /** Sube cada vez que este navegador elige rol (ver traerRol). */
  const turnoRol = useRef(0);
  const traerPropiedad = useCallback(async (id: string) => {
    const p = await leerPropiedad(id).catch(() => undefined);
    if (abiertaId.current === id && p !== undefined) setPropiedad(siCambia(p));
  }, []);

  /**
   * Trae del servidor quién es este navegador en la campaña. Si nunca había entrado con sesión, le sube el rol que
   * tenía guardado en el navegador (así las campañas de antes no piden elegir otra vez). Si ese rol era DM y la
   * campaña ya tiene otro DM, no se lo da: tendrá que elegir de nuevo o pedir que le nombren.
   */
  const traerRol = useCallback(async (id: string, intento = 0): Promise<void> => {
    // Si mientras se lee el jugador elige otro rol, esta lectura ya es vieja: no le devuelve el de antes
    const turno = turnoRol.current;
    let m: MiRol | null;
    try {
      m = await leerMiRol(id);
    } catch {
      // Un fallo de red no es «sin cuentas»: se reintenta, para no dejar elegir DM sin preguntar al servidor
      if (intento < 5 && abiertaId.current === id) setTimeout(() => void traerRol(id, intento + 1), 3000 * (intento + 1));
      return;
    }
    if (abiertaId.current !== id || turnoRol.current !== turno) return;
    if (!m) { setCuentas(null); setPropiedad(null); return; }
    if (m.rol) {
      setCuentas(siCambia<MiRol | null>(m));
      setRolGuardado(siCambia<Rol | null>(m.rol));
      guardarRol(id, m.rol);
    } else {
      const local = leerRol(id);
      const r = local ? await elegirRolServidor(id, local) : null;
      if (abiertaId.current !== id || turnoRol.current !== turno) return;
      if (!r || 'motivo' in r) {
        setCuentas(siCambia<MiRol | null>(m));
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
  const activar = useCallback((c: CampanaActiva, e: Estado | null, s: SalaAbierta | null) => {
    abiertaId.current = c.id;
    setCuentas(null);
    setPropiedad(null);
    if (!c.local) void traerRol(c.id);
    sala.current?.cerrar();
    if (s) {
      s.alTirar = apuntarTirada;
      // Otro ha cambiado roles, dueños o solicitudes (o ha aceptado la mía): se vuelve a leer
      s.alCambiarMiembros = () => void traerRol(c.id);
      s.puedeLimpiar = () => rolVivo.current?.tipo === 'dm';
    }
    sala.current = s;
    if (e) setEstado(e);
    setActiva(c);
    setRolGuardado(leerRol(c.id));
    setTiradas([]);
    setLineas([]);
    setErrorSync(null);
    // La sala ya ha dicho cómo está (puede abrir con acciones pendientes de la última vez)
    if (!s) setConexion('local');
    if (!c.local) recordarConocida(c.id);
    ponerCodigoEnUrl(c.local ? null : c.id);
    recordarAbierta(c);
  }, [apuntarTirada, traerRol]);

  const conectar = useCallback(async (c: string): Promise<string | null> => {
    setConexion('conectando');
    try {
      const s = await abrirSala(c, emitir, migrarGuardado);
      if (!s) { setConexion(sala.current ? 'sincronizado' : 'local'); return `No hay ninguna campaña con el código ${c}`; }
      activar({ id: c, local: false }, null, s);
      return null;
    } catch (err) {
      setConexion(sala.current ? 'sin-conexion' : 'local');
      return conMotivo('No se pudo conectar', err);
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

  const crearCampana = useCallback(async (datos: DatosCampana, edicion: Edicion, portada: string | undefined, herramientas: SeleccionHerramientas, reglasMesa?: ReglasMesa): Promise<string | null> => {
    const motivo = validarCampana(datos);
    if (motivo) return motivo;
    const base = nuevaCampana({ ...datos, imagenUrl: undefined }, edicion, Date.now(), herramientas);
    // Las reglas de mesa del asistente (reglasMesa.ts, M-1f), si el Máster tocó alguna
    const nueva = reglasMesa && Object.keys(reglasMesa).length ? { ...base, party: { ...base.party, reglas: { ...base.party.reglas, mesa: reglasMesa } } } : base;
    try {
      if (!supabaseDisponible) {
        const id = crearLocal({ ...nueva, party: { ...nueva.party, imagenUrl: portada } });
        guardarRol(id, { tipo: 'dm' });
        activar({ id, local: true }, migrarGuardado(leerLocal(id)!), null);
        return null;
      }
      setConexion('conectando');
      const s = await crearSala(nueva, emitir, migrarGuardado);
      guardarRol(s.codigo, { tipo: 'dm' });
      activar({ id: s.codigo, local: false }, nueva, s);
      setRecienCreada(s.codigo);
      if (portada) {
        const url = await subirImagen(s.codigo, portada).catch(() => portada);
        s.aplicar(accion({ tipo: 'portada', url }, { rol: { tipo: 'dm' }, actor: 'DM' }));
      }
      return null;
    } catch (err) {
      setConexion(sala.current ? 'sincronizado' : 'local');
      return conMotivo('No se pudo crear la campaña', err);
    }
  }, [emitir, activar]);

  const importarCampana = useCallback(async (estado: Estado): Promise<string | null> => {
    try {
      // Dentro del try: una copia con datos raros avisa en vez de dejar la pantalla en «importando»
      const nueva = migrarGuardado(estado);
      if (!supabaseDisponible) {
        const id = crearLocal(nueva);
        guardarRol(id, { tipo: 'dm' });
        activar({ id, local: true }, migrarGuardado(leerLocal(id)!), null);
        return null;
      }
      setConexion('conectando');
      const s = await crearSala(nueva, emitir, migrarGuardado);
      guardarRol(s.codigo, { tipo: 'dm' });
      activar({ id: s.codigo, local: false }, nueva, s);
      setRecienCreada(s.codigo);
      return null;
    } catch (err) {
      setConexion(sala.current ? 'sincronizado' : 'local');
      return conMotivo('No se pudo importar la campaña', err);
    }
  }, [emitir, activar]);

  /** Sube la campaña de este navegador como compartida: a partir de ahí tiene código y la ven todos. */
  const compartir = useCallback(async () => {
    if (!activa?.local) return;
    setConexion('conectando');
    try {
      const s = await crearSala(estado, emitir, migrarGuardado);
      const r = leerRol(activa.id);
      if (r) guardarRol(s.codigo, r);
      borrarLocal(activa.id);
      decirVentanas({ que: 'fuera', codigo: s.codigo });
      activar({ id: s.codigo, local: false }, null, s);
    } catch (err) {
      setErrorSync(conMotivo('No se pudo compartir la campaña', err));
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
    setLineas([]);
    setConexion('local');
    setErrorSync(null);
    setEstado(estadoVacio());
    ponerCodigoEnUrl(null);
    recordarAbierta(null);
  }, []);

  const borrar = useCallback(async (c: CampanaActiva): Promise<string | null> => {
    if (!esDmEn(c.id)) return 'Solo el DM de la campaña puede borrarla';
    if (activa?.id === c.id) {
      // La otra ventana también la deja: si no, volvería a guardar la de este navegador
      decirVentanas({ que: 'fuera' });
      salir();
    }
    try {
      if (c.local) borrarLocal(c.id);
      else { await borrarParty(c.id); olvidarConocida(c.id); }
      return null;
    } catch (err) {
      return conMotivo('No se pudo borrar la campaña', err);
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
  const rolVivo = useRef(rol);
  rolVivo.current = rol;
  const actor = actorDe(estado, rol);
  const ponerRol = useCallback((r: Rol) => {
    turnoRol.current++;
    setRolGuardado(r);
    // Las tiradas ocultas y los mensajes de este navegador eran del rol de antes (el DM que pasa a jugador para enseñar
    // la pantalla no debe dejarlas a la vista)
    if (!igualRol(rolGuardado, r)) { setTiradas([]); setLineas([]); }
  }, [rolGuardado]);
  const setRol = useCallback((r: Rol) => {
    const antes = rolGuardado;
    ponerRol(r);
    if (!activa) return;
    guardarRol(activa.id, r);
    // Quien está delante es la misma persona: su otra ventana cambia con esta
    decirVentanas({ que: 'rol', rol: r });
    // Con cuentas lo confirma el servidor; si no lo deja (ser DM sin el permiso), se vuelve a lo de antes
    if (activa.local || !cuentas) return;
    const id = activa.id;
    void elegirRolServidor(id, r).then((res) => {
      if (!res || abiertaId.current !== id) return;
      if ('motivo' in res) {
        setRolGuardado(antes);
        if (antes) { guardarRol(id, antes); decirVentanas({ que: 'rol', rol: antes }); }
        avisarPermiso(res.motivo);
        return;
      }
      setCuentas((c) => c && { ...c, esDm: res.esDm, hayDm: c.hayDm || res.esDm, rol: r });
      // Coger un personaje sin dueño lo hace tuyo: los demás lo ven ya ocupado
      void traerPropiedad(id);
      sala.current?.avisarMiembros();
      // Con la campaña en tablas, lo que se ve depende de quién eres: se vuelve a leer
      sala.current?.refrescar();
    });
  }, [activa, cuentas, rolGuardado, ponerRol, traerPropiedad]);

  /** Tras cambiar algo de miembros en el servidor: se vuelve a leer y se avisa al resto para que lo lean. */
  const trasCambioMiembros = useCallback((motivo: string | null) => {
    if (!motivo && codigo) {
      void traerRol(codigo);
      sala.current?.avisarMiembros();
    }
    return motivo;
  }, [codigo, traerRol]);
  const miembros = useCallback(() => (codigo && cuentas ? listarMiembros(codigo) : Promise.resolve([])), [codigo, cuentas]);
  const nombrar = useCallback(async (u: string, dm: boolean) => {
    if (!codigo || !cuentas?.esDm) return 'Solo un DM puede nombrar o quitar DM';
    return trasCambioMiembros(await nombrarDm(codigo, u, dm));
  }, [codigo, cuentas, trasCambioMiembros]);
  const pedirPj = useCallback(async (personajeId: string, nombre?: string) => {
    if (!codigo || !cuentas) return 'Esta campaña no tiene cuentas';
    return trasCambioMiembros(await pedirPersonaje(codigo, personajeId, nombre));
  }, [codigo, cuentas, trasCambioMiembros]);
  const responderSolicitud = useCallback(async (id: string, aceptar: boolean) => {
    if (!codigo) return 'No hay campaña abierta';
    return trasCambioMiembros(await resolverSolicitud(codigo, id, aceptar));
  }, [codigo, trasCambioMiembros]);
  const asignarPj = useCallback(async (personajeId: string, u: string, dueno: boolean) => {
    if (!codigo) return 'No hay campaña abierta';
    return trasCambioMiembros(await asignarPersonaje(codigo, personajeId, u, dueno));
  }, [codigo, trasCambioMiembros]);

  // Las solicitudes llegan al momento por el canal; por si se pierde un aviso, se mira cada medio minuto
  useEffect(() => {
    if (!codigo || !cuentas) return;
    const t = setInterval(() => { if (document.visibilityState === 'visible') void traerRol(codigo); }, 30_000);
    return () => clearInterval(t);
  }, [codigo, !!cuentas, traerRol]);

  const tomarNuevo = useCallback((id: string, propio: boolean) => {
    if (propio || rol?.tipo === 'jugador') setRol({ tipo: 'jugador', personajeId: id });
  }, [rol, setRol]);

  // ── Presencia y canal efímero (A1.6) ──
  const [presentes, setPresentes] = useState<Presente[]>([]);
  const idPestana = useMemo(() => crypto.randomUUID(), []);
  const yoPresente = usuario ?? idPestana;
  const mesa = useRef<CanalMesa | null>(null);
  const oyentes = useRef(new Set<(e: Efimero) => void>());
  const desde = useMemo(() => Date.now(), [codigo]);
  const yo = useMemo<Presente>(() => ({
    usuario: yoPresente, nombre: actor || 'Alguien', rol: rol?.tipo ?? null, escena: null, desde,
    ...(rol?.tipo === 'jugador' ? { personajeId: rol.personajeId } : {}),
  }), [yoPresente, actor, rol, desde]);
  const yoVivo = useRef(yo);
  yoVivo.current = yo;
  useEffect(() => {
    if (!codigo) { setPresentes([]); return; }
    const cancelar = abrirCanalMesa(
      codigo,
      // Cada aviso de presencia trae una lista nueva aunque sea la misma gente: si no cambia nada, no se repinta
      () => new CanalMesa(codigo, yoVivo.current, (l) => setPresentes(siCambia(l)), (e) => oyentes.current.forEach((f) => f(e))),
      (c) => { mesa.current = c; },
    );
    return () => { cancelar(); mesa.current = null; setPresentes([]); };
  }, [codigo, yoPresente]);
  useEffect(() => { mesa.current?.actualizar(yo); }, [yo]);
  const efimero = useCallback((e: Efimero) => mesa.current?.efimero(e), []);
  const escucharEfimero = useCallback((f: (e: Efimero) => void) => {
    oyentes.current.add(f);
    return () => { oyentes.current.delete(f); };
  }, []);

  const mandar = useCallback((a: Accion) => {
    if (sala.current) { sala.current.aplicar(a); return; }
    setEstado((e) => probarAccion(e, a));
    decirVentanas({ que: 'accion', a });
  }, []);

  // ── Dos pantallas: la otra ventana de este navegador con la misma campaña (ventanas.ts) ──
  const idActiva = activa?.id;
  useEffect(() => (idActiva ? abrirVentanas(idActiva) : undefined), [idActiva]);
  useEffect(() => oirVentanas((a) => {
    if (a.que === 'accion') { if (!sala.current) setEstado((e) => probarAccion(e, a.a)); }
    else if (a.que === 'tirada') apuntarTirada(a.t);
    else if (a.que === 'linea') setLineas((l) => (l.some((x) => x.id === a.l.id) ? l : [...l, a.l].slice(-50)));
    else if (a.que === 'vaciar-lineas') setLineas([]);
    else if (a.que === 'rol') ponerRol(a.rol);
    else if (a.que === 'fuera') { if (a.codigo) void abrir({ id: a.codigo, local: false }); else salir(); }
  }), [apuntarTirada, ponerRol, abrir, salir]);

  const enTablas = sala.current?.enTablas ?? false;
  const sync = useMemo<Sincronizacion>(
    () => ({ disponible: supabaseDisponible, enTablas, conexion, activa, recuperando: !!recuperando, codigo, sugerida, error: errorSync, descartes, motivoDescarte, porEnviar, abrir, crearCampana, importarCampana, recienCreada, yaInvitados, olvidar: olvidarCampana, crear: compartir, unirse, borrar, salir, cuentas, miembros, nombrarDm: nombrar,
      propiedad, pedirPersonaje: pedirPj, responderSolicitud, asignarPersonaje: asignarPj, presentes, yoPresente, efimero, escucharEfimero }),
    [enTablas, conexion, activa, recuperando, codigo, sugerida, errorSync, descartes, motivoDescarte, porEnviar, abrir, crearCampana, importarCampana, recienCreada, yaInvitados, olvidarCampana, compartir, unirse, borrar, salir, cuentas, miembros, nombrar,
      propiedad, pedirPj, responderSolicitud, asignarPj, presentes, yoPresente, efimero, escucharEfimero],
  );

  return { estado, rol, actor, setRol, tomarNuevo, usuario, mandar, codigo, sync, tiradas, difundir, registroLocal, setRegistroLocal };
}

const igualRol = (a: Rol | null, b: Rol) => !!a && a.tipo === b.tipo && (a.tipo !== 'jugador' || (b.tipo === 'jugador' && a.personajeId === b.personajeId));
