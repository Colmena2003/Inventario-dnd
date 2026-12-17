// Estado de la app. Sin party compartida vive en el navegador (localStorage); con Supabase configurado y una party
// abierta, cada cambio se sincroniza con el resto de jugadores (sincro.ts). Las pantallas solo usan useCofre().
//
// Cada cosa que se pulsa es una acción con nombre (domain/acciones.ts): datos con su tipo y quién la hace, que el
// reductor del dominio aplica comprobando el permiso. Este archivo solo junta las piezas:
//   · sesion.ts: la campaña abierta, el rol, los miembros y la sincronización;
//   · base.ts: mandar una acción (`hacer`), quién firma y los permisos para la pantalla;
//   · areas/: inventario, ficha, combate, registro y campaña, cada una con sus acciones.

import { createContext, useCallback, useContext, useMemo, useRef, type ReactNode } from 'react';
import type { Accion } from '../domain/acciones';
import type { CuerpoAccionMesa } from '../domain/accionesMesa';
import type { CuerpoAccionAtlas } from '../domain/accionesAtlas';
import type { CuerpoAccionConocidos } from '../domain/accionesConocidos';
import type { CuerpoAccionTiendas } from '../domain/accionesTiendas';
import type { CuerpoAccionBiblioteca } from '../domain/accionesBiblioteca';
import type { CuerpoAccionCofres } from '../domain/accionesCofres';
import type { CuerpoAccionInvestigacion } from '../domain/accionesInvestigacion';
import { tiendaPara, tratoPara } from '../domain/tiendas';
import { conocidosPara } from '../domain/conocidos';
import type { Tirada } from '../domain/dados';
import type { LineaChat } from '../domain/registro';
import type { Rol } from '../domain/roles';
import type { Estado, Objeto } from '../domain/tipos';
import { vistaPara } from '../domain/visibilidad';
import { useCampana, type AreaCampana } from './areas/campana';
import { useCombate, type AreaCombate } from './areas/combate';
import { useFicha, type AreaFicha } from './areas/ficha';
import { useInventario, type AreaInventario } from './areas/inventario';
import { useRegistro, type AreaRegistro } from './areas/registro';
import { useBase } from './base';
import { useHistorial, type AreaHistorial } from './historial';
import { useSesion, type Sincronizacion } from './sesion';

export { avisarPermiso, type ExtraTirada } from './base';
export type { ResultadoDescanso } from './areas/combate';
export type { CampanaActiva, Sincronizacion } from './sesion';

type Cofre = {
  estado: Estado;
  /** Nombre con el que firma este navegador: el del personaje, «DM» o el del espectador. */
  actor: string;
  /** Quién es este navegador (null: aún no lo ha dicho). */
  rol: Rol | null;
  setRol: (rol: Rol) => void;
  /** Por qué no puede tocar ese personaje u objeto (null si puede). */
  sinPermiso: (que?: { personajeId?: string; objeto?: Objeto }) => string | null;
  sync: Sincronizacion;
  /** Deshacer y rehacer lo propio (historial.ts). */
  historial: AreaHistorial;
  /** Las acciones del tablero (domain/accionesMesa.ts): devuelve el motivo si no se puede. */
  hacerMesa: (c: CuerpoAccionMesa) => string | null;
  /** Las acciones del Atlas (domain/accionesAtlas.ts): devuelve el motivo si no se puede. */
  hacerAtlas: (c: CuerpoAccionAtlas) => string | null;
  /** Las del registro de PNJ de la party (domain/accionesConocidos.ts): devuelve el motivo si no se puede. */
  hacerConocidos: (c: CuerpoAccionConocidos) => string | null;
  /** Las de tiendas y tratos (domain/accionesTiendas.ts). */
  hacerTiendas: (c: CuerpoAccionTiendas) => string | null;
  /** Las de la biblioteca del Máster (domain/accionesBiblioteca.ts). */
  hacerBiblioteca: (c: CuerpoAccionBiblioteca) => string | null;
  /** Las de los cofres de botín (domain/accionesCofres.ts). `avisar`: false para lo que hace solo la app del Máster. */
  hacerCofres: (c: CuerpoAccionCofres, opciones?: { avisar?: boolean }) => string | null;
  /** Las del tablero de investigación (domain/accionesInvestigacion.ts): devuelve el motivo si no se puede. */
  hacerInvestigacion: (c: CuerpoAccionInvestigacion) => string | null;
} & AreaInventario & AreaFicha & AreaCombate & Omit<AreaRegistro, 'anotarTirada'> & AreaCampana;

const Ctx = createContext<Cofre | null>(null);

/**
 * Las tiradas recientes y las ocultas de este navegador van aparte (useTiradas): cambian con cada dado que se tira en
 * la mesa y solo las leen los dados y el chat. Dentro de useCofre repintaban la web entera con cada tirada.
 */
type Tiradas = {
  /** Últimas tiradas de dados: las de este jugador y las que llegan del resto de la party (no se guardan). */
  tiradas: Tirada[];
  /** Tiradas ocultas de este navegador: salen en su chat, no en el de los demás. */
  registroLocal: LineaChat[];
};
const CtxTiradas = createContext<Tiradas>({ tiradas: [], registroLocal: [] });

export function CofreProvider({ children }: { children: ReactNode }) {
  const s = useSesion();
  // El historial necesita `b` para deshacer, y `b` le avisa de cada acción: se unen por una referencia
  const registrar = useRef<(a: Accion, antes: Estado, despues: Estado) => void>();
  // Y el combate, para la salvación de concentración tras un daño que no pasa por sus botones (conjuros, criaturas)
  const trasAccion = useRef<(a: Accion, antes: Estado, despues: Estado) => void>();
  const alHacer = useCallback((a: Accion, antes: Estado, despues: Estado) => { registrar.current?.(a, antes, despues); trasAccion.current?.(a, antes, despues); }, []);
  const b = useBase(s.estado, s.rol, s.actor, s.usuario, s.mandar, alHacer);
  const historial = useHistorial(b, `${s.sync.activa?.id ?? ''}|${JSON.stringify(s.rol)}`);
  registrar.current = historial.registrar;
  const registro = useRegistro(b, s.difundir, s.setRegistroLocal);
  const inventario = useInventario(b, registro.lanzarDados);
  const ficha = useFicha(b, s.codigo, s.tomarNuevo);
  const combate = useCombate(b, registro);
  trasAccion.current = combate.trasAccion;
  const campana = useCampana(b);

  // Lo que ve quien no es DM (A1.3, visibilidad.ts): sin servidor, la pantalla esconde lo oculto y lo que es lo sin
  // identificar; con tablas ya llega así y no cambia nada
  const visto = useMemo(() => {
    const esDm = s.rol?.tipo === 'dm';
    const personajes = s.rol?.tipo === 'jugador' ? [s.rol.personajeId] : [];
    const v = vistaPara(s.estado, { esDm, personajes });
    // El registro de PNJ de la party: lo que el Máster enseña solo a algunos personajes (conocidos.ts)
    if (esDm) return v;
    // Y las tiendas cerradas y los tratos de otros (tiendas.ts)
    const tiendas = v.tiendas?.filter((t) => tiendaPara(t, false));
    const tratos = v.tratos?.filter((t) => tratoPara(t, false, personajes));
    const conocidos = v.conocidos ? conocidosPara(v, false, personajes) : undefined;
    return { ...v, ...(conocidos ? { conocidos } : {}), ...(tiendas ? { tiendas } : {}), ...(tratos ? { tratos } : {}) };
  }, [s.estado, s.rol]);

  const valor = useMemo<Cofre>(() => {
    const { anotarTirada: _interna, ...delRegistro } = registro;
    return {
      estado: visto, actor: s.actor, rol: s.rol, setRol: s.setRol, sinPermiso: b.sinPermiso, sync: s.sync,
      ...inventario, ...ficha, ...combate, ...delRegistro, ...campana, historial: historial.area,
      hacerMesa: (c: CuerpoAccionMesa) => b.hacer(c, { avisar: true }),
      hacerAtlas: (c: CuerpoAccionAtlas) => b.hacer(c, { avisar: true }),
      hacerConocidos: (c: CuerpoAccionConocidos) => b.hacer(c, { avisar: true }),
      hacerTiendas: (c: CuerpoAccionTiendas) => b.hacer(c, { avisar: true }),
      hacerBiblioteca: (c: CuerpoAccionBiblioteca) => b.hacer(c, { avisar: true }),
      hacerCofres: (c: CuerpoAccionCofres, o?: { avisar?: boolean }) => b.hacer(c, { avisar: o?.avisar ?? true }),
      hacerInvestigacion: (c: CuerpoAccionInvestigacion) => b.hacer(c, { avisar: true }),
    };
  }, [visto, s.actor, s.rol, s.setRol, b, s.sync, registro, inventario, ficha, combate, campana, historial.area]);
  const tiradas = useMemo<Tiradas>(() => ({ tiradas: s.tiradas, registroLocal: s.registroLocal }), [s.tiradas, s.registroLocal]);
  return <Ctx.Provider value={valor}><CtxTiradas.Provider value={tiradas}>{children}</CtxTiradas.Provider></Ctx.Provider>;
}

/** Las tiradas recientes de la mesa y las ocultas de este navegador. */
export const useTiradas = () => useContext(CtxTiradas);

export function useCofre() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useCofre fuera de CofreProvider');
  return c;
}
