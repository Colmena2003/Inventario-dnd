// Estado de la app. Sin party compartida vive en el navegador (localStorage); con Supabase configurado y una party
// abierta, cada cambio se sincroniza con el resto de jugadores (sincro.ts). Las pantallas solo usan useCofre().
//
// Cada cosa que se pulsa es una acción con nombre (domain/acciones.ts): datos con su tipo y quién la hace, que el
// reductor del dominio aplica comprobando el permiso. Este archivo solo junta las piezas:
//   · sesion.ts: la campaña abierta, el rol, los miembros y la sincronización;
//   · base.ts: mandar una acción (`hacer`), quién firma y los permisos para la pantalla;
//   · areas/: inventario, ficha, combate, registro y campaña, cada una con sus acciones.

import { createContext, useContext, useMemo, type ReactNode } from 'react';
import type { Tirada } from '../domain/dados';
import type { LineaChat } from '../domain/registro';
import type { Rol } from '../domain/roles';
import type { Estado, Objeto } from '../domain/tipos';
import { useCampana, type AreaCampana } from './areas/campana';
import { useCombate, type AreaCombate } from './areas/combate';
import { useFicha, type AreaFicha } from './areas/ficha';
import { useInventario, type AreaInventario } from './areas/inventario';
import { useRegistro, type AreaRegistro } from './areas/registro';
import { useBase } from './base';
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
  /** Últimas tiradas de dados: las de este jugador y las que llegan del resto de la party (no se guardan). */
  tiradas: Tirada[];
  /** Tiradas ocultas de este navegador: salen en su chat, no en el de los demás. */
  registroLocal: LineaChat[];
} & AreaInventario & AreaFicha & AreaCombate & Omit<AreaRegistro, 'anotarTirada'> & AreaCampana;

const Ctx = createContext<Cofre | null>(null);

export function CofreProvider({ children }: { children: ReactNode }) {
  const s = useSesion();
  const b = useBase(s.estado, s.rol, s.actor, s.usuario, s.mandar);
  const registro = useRegistro(b, s.difundir, s.setRegistroLocal);
  const inventario = useInventario(b, registro.lanzarDados);
  const ficha = useFicha(b, s.codigo, s.tomarNuevo);
  const combate = useCombate(b, registro);
  const campana = useCampana(b);

  const valor = useMemo<Cofre>(() => {
    const { anotarTirada: _interna, ...delRegistro } = registro;
    return {
      estado: s.estado, actor: s.actor, rol: s.rol, setRol: s.setRol, sinPermiso: b.sinPermiso, sync: s.sync, tiradas: s.tiradas, registroLocal: s.registroLocal,
      ...inventario, ...ficha, ...combate, ...delRegistro, ...campana,
    };
  }, [s.estado, s.actor, s.rol, s.setRol, b, s.sync, s.tiradas, s.registroLocal, registro, inventario, ficha, combate, campana]);
  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>;
}

export function useCofre() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useCofre fuera de CofreProvider');
  return c;
}
