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
  /** null si no se sabe (sin CA apuntada). */
  impacta: boolean | null;
}

/** Cómo le va el ataque contra cada objetivo. Los que ya no están se saltan. */
export function contraCa(e: Estado, t: Tirada, objetivos: string[] = []): ContraCa[] {
  const crit = criticoDe(t);
  return objetivos.flatMap((id) => {
    const a = actorDe(e, id);
    if (!a) return [];
    const impacta = crit === 'exito' ? true : crit === 'pifia' ? false : a.ca === undefined ? null : total(t) >= a.ca;
    return [{ id, nombre: a.nombre, ...(a.ca !== undefined ? { ca: a.ca } : {}), impacta }];
  });
}
