// Peticiones de objetos: un jugador no puede quitarle nada al personaje de otro; se lo pide, y al jugador de
// ese personaje (o al DM) le sale un aviso para aceptarlo o no. Al aceptarlo se hace el movimiento de verdad.

import { moverObjeto, nombreDe, primerNombre, type Destino } from './reglas';
import type { Estado, Rareza } from './tipos';
import { ASPECTO_DEFECTO } from './visibilidad';

export type EstadoPeticion = 'pendiente' | 'aceptada' | 'rechazada' | 'cancelada';

export interface Peticion {
  id: string;
  fecha: number;
  objetoId: string;
  objetoNombre: string;
  icono: string;
  rareza: Rareza;
  cantidad: number;
  /** Personaje que tiene el objeto. */
  dueno: string;
  /** Adónde lo quiere llevar quien lo pide. */
  destino: Destino;
  /** Personaje que lo pide. */
  solicitante: string;
  autor: string;
  estado: EstadoPeticion;
  resuelta?: number;
  /** Quién la resolvió y, si no se pudo, por qué. */
  resueltaPor?: string;
  motivo?: string;
}

/** Se guardan las últimas; las resueltas más viejas se olvidan. */
export const PETICIONES_MAX = 60;

export function pedirObjeto(e: Estado, p: Omit<Peticion, 'id' | 'fecha' | 'estado' | 'objetoNombre' | 'icono' | 'rareza' | 'dueno'> & { id?: string }, ahora = Date.now()): Estado {
  const o = e.objetos.find((x) => x.id === p.objetoId);
  if (!o) throw new Error('El objeto ya no existe');
  if (o.propietario.tipo === 'suelo') throw new Error(`${o.nombre} está en el suelo: cógelo en el mapa`);
  if (o.propietario.tipo !== 'personaje') throw new Error(`${o.nombre} está en el alijo: no hace falta pedirlo`);
  if (o.propietario.id === p.solicitante) throw new Error(`${o.nombre} ya es tuyo`);
  // Las que se quedaron sin objeto (su dueño lo dio a otro) no cuentan: se cierran al pedirlo de nuevo a quien lo tiene
  const lista = (e.peticiones ?? []).map((x) => (x.estado === 'pendiente' && x.objetoId === o.id && x.solicitante === p.solicitante && motivoPeticionCaducada(e, x)
    ? { ...x, estado: 'cancelada' as const, resuelta: ahora } : x));
  if (lista.some((x) => x.estado === 'pendiente' && x.objetoId === o.id && x.solicitante === p.solicitante)) throw new Error(`Ya has pedido ${o.nombre}: espera la respuesta`);
  const nueva: Peticion = {
    ...p, id: p.id ?? crypto.randomUUID(), fecha: ahora, estado: 'pendiente', cantidad: Math.max(1, Math.min(p.cantidad, o.cantidad)),
    // Sin identificar, la petición guarda lo que ven los jugadores (su aspecto), no lo que es de verdad
    ...(o.acceso === 'limitado'
      ? { objetoNombre: (o.aspecto ?? ASPECTO_DEFECTO).nombre, icono: (o.aspecto ?? ASPECTO_DEFECTO).icono ?? 'bag', rareza: 'común' as Rareza }
      : { objetoNombre: o.nombre, icono: o.icono, rareza: o.rareza }),
    dueno: o.propietario.id,
  };
  return { ...e, peticiones: [nueva, ...lista].slice(0, PETICIONES_MAX) };
}

/** ¿Sigue el objeto pedido en el inventario de su dueño? Si no, por qué (se lo ha dado a otro, lo ha vendido…). */
export function motivoPeticionCaducada(e: Estado, p: Peticion): string | null {
  const o = e.objetos.find((x) => x.id === p.objetoId);
  return !o || o.propietario.tipo !== 'personaje' || o.propietario.id !== p.dueno
    ? `${p.objetoNombre} ya no está en el inventario de ${primerNombre(nombreDe(e, { tipo: 'personaje', id: p.dueno }))}`
    : null;
}

/**
 * Acepta (mueve el objeto) o rechaza una petición pendiente. Si al aceptar el objeto ya no está en el inventario de su
 * dueño, la petición se cierra como rechazada con el motivo (antes fallaba y se quedaba pendiente para siempre en las
 * dos pantallas: auditoría 2026-12-26).
 */
export function resolverPeticion(e: Estado, id: string, aceptar: boolean, actor: string, ahora = Date.now()): Estado {
  const p = (e.peticiones ?? []).find((x) => x.id === id);
  if (!p || p.estado !== 'pendiente') throw new Error('Esa petición ya está resuelta');
  let r = e;
  const caducada = aceptar ? motivoPeticionCaducada(e, p) : null;
  if (aceptar && !caducada) {
    const o = e.objetos.find((x) => x.id === p.objetoId)!;
    r = moverObjeto(e, o.id, p.destino, actor, Math.min(p.cantidad, o.cantidad));
  }
  const estado: EstadoPeticion = aceptar && !caducada ? 'aceptada' : 'rechazada';
  return { ...r, peticiones: (r.peticiones ?? []).map((x) => (x.id === id ? { ...x, estado, resuelta: ahora, resueltaPor: actor, ...(caducada ? { motivo: caducada } : {}) } : x)) };
}

export function cancelarPeticion(e: Estado, id: string, ahora = Date.now()): Estado {
  const p = (e.peticiones ?? []).find((x) => x.id === id);
  if (!p || p.estado !== 'pendiente') return e;
  return { ...e, peticiones: (e.peticiones ?? []).map((x) => (x.id === id ? { ...x, estado: 'cancelada', resuelta: ahora } : x)) };
}

export const pendientes = (e: Estado) => (e.peticiones ?? []).filter((x) => x.estado === 'pendiente');
