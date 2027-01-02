// Lo que comparten las áreas del almacén (inventario, ficha, combate, registro, campaña): el estado que se ve, quién
// maneja este navegador y `hacer`, que convierte cada cosa que se pulsa en una acción con nombre (domain/acciones.ts),
// mira si se puede y la manda: a la party compartida (sincro.ts, que la guarda y la reintenta) o, en una campaña de
// este navegador, directamente al estado.

import { useMemo, useRef } from 'react';
import { accion, aplicarAccion, ErrorAccion, motivoAccion, secuelasDe, type Accion, type CuerpoAccion, type Quien } from '../domain/acciones';
import { QUIEN_DM } from '../domain/dados';
import { primerNombre } from '../domain/reglas';
import { motivoSinPermiso, soloMirar, type Rol } from '../domain/roles';
import type { EfectoAtaque, EntradaRegistro, Estado, Objeto, RefAtaque, SiguienteDano } from '../domain/tipos';
import type { AlImpactar } from '../domain/trasGolpe';

/** Avisa de que algo no se ha hecho por falta de permiso (lo enseña App en el pie). */
export const avisarPermiso = (motivo: string) => window.dispatchEvent(new CustomEvent<string>('cofre:aviso', { detail: motivo }));

export type SinEstado<T> = T extends { estado: Estado } ? Omit<T, 'estado'> : T;

/** Lo que acompaña a una tirada en el registro y en los récords (`objeto` o `rasgo`: lo que se usa). */
export type ExtraTirada = {
  ataque?: RefAtaque; respondeA?: string; nota?: string; siguiente?: SiguienteDano; icono?: string; objetoId?: string; objeto?: string; rasgo?: string;
  /** Efectos del ataque, para su tarjeta. */
  efectos?: EfectoAtaque[];
  /** Es la tirada de un efecto del mensaje `respondeA` (o de su salvación). */
  efectoId?: string;
  /** A quién apunta (objetivo.ts). */
  objetivos?: string[];
  /** La cobertura de cada objetivo en el tablero (lo que suma a su CA). */
  cobertura?: Record<string, number>;
  /** Si impacta, es crítico (paralizado o inconsciente a 5 pies). */
  criticoSiImpacta?: true;
  /** Lo que deja en su objetivo si impacta (trasGolpe.ts). */
  alImpactar?: AlImpactar[];
  /** La ayuda de un aliado que gasta este ataque (Economia.ayuda). */
  ayuda?: string;
  /** Hasta dónde llega el ataque: sale en pequeño en su mensaje. */
  alcance?: string;
  /** La salvación de concentración fallada que aún puede evitarse. */
  concentracion?: { conjuro: string; cd: number };
  /** Cuerpo a cuerpo y sin intención de matar (pasivas.ts). */
  noLetal?: true;
};

type Que = { personajeId?: string; objeto?: Objeto };

export interface Base {
  estado: Estado;
  rol: Rol | null;
  /** Nombre con el que firma este navegador (vacío si aún no ha dicho quién es). */
  actor: string;
  /** El mismo, o «Alguien»: lo que se apunta en los historiales. */
  quien: string;
  /** Un espectador o quien aún no ha dicho quién es: solo mira. */
  mirar: boolean;
  /** Por qué no puede tocar ese personaje u objeto (null si puede). */
  sinPermiso: (que?: Que) => string | null;
  /** Igual, y si no puede, lo avisa. */
  negar: (que?: Que) => string | null;
  /**
   * Manda una acción: mira el permiso y si vale sobre el estado de ahora (sin tocarlo) y, si vale, la aplica y la
   * guarda. Devuelve el motivo si no se ha hecho. Con `avisar`, además lo enseña en el pie.
   */
  hacer: (c: CuerpoAccion, o?: { avisar?: boolean }) => string | null;
  /** La acción que `hacer` mandaría, firmada por este navegador (para calcular antes lo que va a crear). */
  nueva: (c: CuerpoAccion) => Accion;
  /** Como `hacer`, con una acción ya hecha con `nueva`. */
  hacerAccion: (a: Accion, o?: { avisar?: boolean }) => string | null;
  /** Quién firma lo que hace este jugador en el registro: su personaje (nombre y color) o el nombre que eligió. */
  firma: () => Pick<EntradaRegistro, 'autor' | 'quien'>;
}

/**
 * Las piezas comunes. `estado` y `rol` se leen también de una referencia para que lo que se hace al pararse los dados
 * (un rato después del clic) se compruebe contra el estado de ese momento, no el del clic.
 */
export function useBase(
  estado: Estado, rol: Rol | null, actor: string, usuario: string | null, mandar: (a: Accion) => void,
  /** Cada acción mandada, con el estado de antes y el que se ve después (el historial para deshacer, historial.ts). */
  alHacer?: (a: Accion, antes: Estado, despues: Estado) => void,
): Base {
  const vivo = useRef({ estado, rol, actor, usuario, alHacer });
  vivo.current = { estado, rol, actor, usuario, alHacer };
  return useMemo<Base>(() => {
    const quien = actor || 'Alguien';
    const sinPermiso = (que?: Que) => motivoSinPermiso(estado, rol, que);
    const negar = (que?: Que) => {
      const m = sinPermiso(que);
      if (m) avisarPermiso(m);
      return m;
    };
    const nueva = (c: CuerpoAccion) => {
      const v = vivo.current;
      const q: Quien = { rol: v.rol, actor: v.actor || 'Alguien', ...(v.usuario ? { usuario: v.usuario } : {}) };
      return accion(c, q);
    };
    const hacerAccion = (a: Accion, o: { avisar?: boolean } = {}) => {
      const v = vivo.current;
      let motivo = motivoAccion(v.estado, a);
      let despues = v.estado;
      // Se prueba sobre lo que se ve: lo que ya no vale (el objeto ya no existe…) se dice ahora, sin mandarlo
      if (!motivo) {
        try { despues = aplicarAccion(v.estado, a); } catch (err) { motivo = err instanceof ErrorAccion ? err.message : (err as Error).message; }
      }
      if (motivo) {
        if (o.avisar) avisarPermiso(motivo);
        return motivo;
      }
      mandar(a);
      // Lo que le toca a otro por esto va detrás, en acciones que el servidor deja hacer a un jugador (ajenas.ts)
      for (const c of secuelasDe(v.estado, a)) mandar(nueva(c));
      v.alHacer?.(a, v.estado, despues);
      return null;
    };
    const hacer = (c: CuerpoAccion, o: { avisar?: boolean } = {}) => hacerAccion(nueva(c), o);
    const firma = (): Pick<EntradaRegistro, 'autor' | 'quien'> => {
      // Por el rol y no por el nombre: dos personajes pueden compartir el primer nombre
      const pj = rol?.tipo === 'jugador' ? estado.personajes.find((p) => p.id === rol.personajeId) : undefined;
      return pj ? { autor: primerNombre(pj.nombre), quien: pj.id } : { autor: quien, quien: rol?.tipo === 'dm' ? QUIEN_DM : undefined };
    };
    return { estado, rol, actor, quien, mirar: soloMirar(rol), sinPermiso, negar, hacer, nueva, hacerAccion, firma };
  }, [estado, rol, actor, mandar]);
}
