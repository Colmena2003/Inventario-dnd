// Objetivos (docs/vtt/ANALISIS.md, A2.8): un ataque que apunta a alguien se compara con su CA. [5e] Un 20 natural
// impacta siempre y un 1 natural falla siempre (o lo que diga el rango de crítico del arma). Es una sugerencia: quien
// ataca o el DM lo confirma (puede haber cobertura, Escudo, un +2 que no está en la hoja…).

import { actorDe } from './actor';
import { criticoDe, total, type Tirada } from './dados';
import type { Estado } from './tipos';

export interface ContraCa {
  id: string;
  nombre: string;
  ca?: number;
  /** Lo que su cobertura en el tablero ha sumado a esa CA (2 o 5). */
  cobertura?: number;
  /** Lo que ha sumado una reacción suya contra este ataque (Parry). */
  masCa?: number;
  /** null si no se sabe (sin CA apuntada). */
  impacta: boolean | null;
}

/**
 * Cómo le va el ataque contra cada objetivo. Los que ya no están se saltan. `cobertura`: lo que suma a la CA de cada
 * uno su cobertura en el tablero (apuntar.ts); `masCa`, lo que ha sumado una reacción suya. La CA que se devuelve ya los lleva.
 */
export function contraCa(e: Estado, t: Tirada, objetivos: string[] = [], cobertura: Record<string, number> = {}, masCa: Record<string, number> = {}): ContraCa[] {
  const crit = criticoDe(t);
  return objetivos.flatMap((id) => {
    const a = actorDe(e, id);
    if (!a) return [];
    const extra = cobertura[id] ?? 0, mas = masCa[id] ?? 0;
    const ca = a.ca === undefined ? undefined : a.ca + extra + mas;
    const impacta = crit === 'exito' ? true : crit === 'pifia' ? false : ca === undefined ? null : total(t) >= ca;
    return [{ id, nombre: a.nombre, ...(ca !== undefined ? { ca } : {}), ...(extra ? { cobertura: extra } : {}), ...(mas ? { masCa: mas } : {}), impacta }];
  });
}
