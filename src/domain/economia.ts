// Economía de acción (docs/vtt/ANALISIS.md, A2.6). En su turno, cada actor (personaje o criatura) tiene una acción, una
// acción adicional, una interacción con un objeto y su movimiento; y una reacción que puede gastar cuando sea. Se
// recupera todo al empezar su turno (turnos.ts). Lo que gasta un rasgo o un conjuro sale de su coste («1 acción»,
// «1 acción adicional», «1 reacción»): al usarlo en combate se gasta solo; lo demás (atacar, moverse, coger algo) se
// marca a mano. Es un recordatorio, no una barrera: gastar dos veces la acción avisa, pero no impide jugar.

import { actorDe, instancia } from './actor';
import { tipoAccion } from './habilidades';
import { modoAutomatismo } from './automatismos';
import type { Economia, Estado } from './tipos';

export type Recurso = 'accion' | 'adicional' | 'reaccion' | 'objeto';

export const RECURSOS: { id: Recurso; nombre: string }[] = [
  { id: 'accion', nombre: 'Acción' }, { id: 'adicional', nombre: 'Acción adicional' },
  { id: 'reaccion', nombre: 'Reacción' }, { id: 'objeto', nombre: 'Interacción con un objeto' },
];

/** Lo que lleva gastado (vacío si nada). */
export function economiaDe(e: Estado, id: string): Economia {
  return e.personajes.find((p) => p.id === id)?.economia ?? instancia(e, id)?.economia ?? {};
}

function fijar(e: Estado, id: string, f: (x: Economia) => Economia): Estado {
  const poner = <T extends { id: string; economia?: Economia }>(x: T): T => {
    if (x.id !== id) return x;
    const { economia: _v, ...resto } = x;
    const n = f(x.economia ?? {});
    return (Object.keys(n).length ? { ...resto, economia: n } : resto) as T;
  };
  if (e.personajes.some((p) => p.id === id)) return { ...e, personajes: e.personajes.map(poner) };
  if (instancia(e, id)) return { ...e, instancias: (e.instancias ?? []).map(poner) };
  throw new Error('Ya no está en la campaña');
}

/** Marca (o desmarca) un recurso como gastado. */
export function gastar(e: Estado, id: string, recurso: Recurso, gastado = true): Estado {
  return fijar(e, id, (x) => {
    const { [recurso]: _r, ...resto } = x;
    return gastado ? { ...resto, [recurso]: true } : resto;
  });
}

/** Los pies que lleva movidos en este turno (no baja de 0). */
export function moverse(e: Estado, id: string, pies: number): Estado {
  const n = Math.max(0, Math.min(9999, Math.round(pies / 5) * 5));
  return fijar(e, id, (x) => { const { pies: _p, ...resto } = x; return n ? { ...resto, pies: n } : resto; });
}

/** [5e] Al empezar su turno lo recupera todo (también la reacción). */
export function recuperar(e: Estado, id: string): Estado {
  if (!Object.keys(economiaDe(e, id)).length) return e;
  return fijar(e, id, () => ({}));
}

/** Al acabar el combate, nadie lleva nada gastado. */
export function limpiarEconomia(e: Estado): Estado {
  const sin = <T extends { economia?: Economia }>(x: T): T => { if (!x.economia) return x; const { economia: _v, ...r } = x; return r as T; };
  return { ...e, personajes: e.personajes.map(sin), ...(e.instancias ? { instancias: e.instancias.map(sin) } : {}) };
}

/** Lo que gasta una habilidad del personaje, según su coste. */
export function costeHabilidad(e: Estado, personajeId: string, habilidadId: string): Recurso | null {
  const h = e.personajes.find((p) => p.id === personajeId)?.habilidades?.find((x) => x.id === habilidadId);
  return tipoAccion(h?.coste);
}

/**
 * En combate, usar una habilidad gasta lo que cuesta (fuera de combate no se lleva la cuenta). Con «pedir
 * confirmación» (A5.7), solo si quien la usa ha dicho que sí (`quiere`).
 */
export function gastarPorHabilidad(e: Estado, personajeId: string, habilidadId: string, quiere = true): Estado {
  const modo = modoAutomatismo(e, 'gastoAccion');
  if (modo === 'apagado' || (modo === 'confirmar' && !quiere) || !e.encuentro?.activo || !e.encuentro.orden.some((p) => p.id === personajeId)) return e;
  const r = costeHabilidad(e, personajeId, habilidadId);
  return r ? gastar(e, personajeId, r) : e;
}

/** Con «pedir confirmación» (A5.7): lo que gastaría esa habilidad ahora, para preguntarlo al usarla (si no, null). */
export function gastoAPreguntar(e: Estado, personajeId: string, habilidadId: string): Recurso | null {
  if (modoAutomatismo(e, 'gastoAccion') !== 'confirmar' || !e.encuentro?.activo || !e.encuentro.orden.some((p) => p.id === personajeId)) return null;
  return costeHabilidad(e, personajeId, habilidadId);
}

/** Velocidad a pie, en pies (la que se puede gastar moviéndose). */
export const velocidadDe = (e: Estado, id: string) => actorDe(e, id)?.velocidad.caminar ?? 30;
