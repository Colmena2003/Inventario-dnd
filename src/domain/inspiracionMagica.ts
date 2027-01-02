// [TCE, 2014, opcional] Magical Inspiration (bardo, 2): «If a creature has a Bardic Inspiration die from you and casts a spell that
// restores hit points or deals damage, the creature can roll that die and choose a target affected by the spell. Add the number
// rolled as a bonus». Va escrito en el efecto que lleva quien tiene el dado, como la mota (mota.ts): el rasgo es del bardo.
// Al lanzar se elige en la tira del conjuro (lanzamiento.ts); en el daño de un conjuro de ataque, ya tirado, sale como atajo
// (atajosTirada.ts).

import { nota } from './piezasRasgo';
import { norm } from './texto';
import type { HabilidadPj, Modificador, Personaje } from './tipos';

const TEXTO = 'Inspiración mágica: al curar o hacer daño con un conjuro, suma el dado a uno de sus objetivos';

/** Lo que se añade al efecto de la inspiración que da ese bardo; nada si no tiene el rasgo. */
export const magicaDe = (bardo: Pick<Personaje, 'habilidades'>): Modificador[] =>
  ((bardo.habilidades ?? []).some((h) => !h.conjuro && norm(h.nombre) === 'magical inspiration') ? [nota(TEXTO)] : []);

/** La inspiración que lleva y vale para sus conjuros: qué efecto se gasta y qué dado suma. */
export function inspiracionMagica(p: Pick<Personaje, 'efectos'>): { efectoId: string; caras: number } | null {
  for (const ef of p.efectos ?? []) {
    const textos = ef.modificadores.map((m) => ('texto' in m ? m.texto ?? '' : ''));
    if (!textos.includes(TEXTO)) continue;
    return { efectoId: ef.id, caras: Number(textos.join(' ').match(/1d(\d+)/)?.[1] ?? 6) };
  }
  return null;
}

/** La que puede sumar al lanzar ese conjuro: si cura o hace daño sin tirar un ataque (con ataque, se decide al ver el daño). */
export function inspiracionAlLanzar(p: Pick<Personaje, 'efectos'>, h: Pick<HabilidadPj, 'conjuro' | 'tiradas'>): ReturnType<typeof inspiracionMagica> {
  const hay = (tipo: string) => !!h.tiradas?.some((t) => t.tipo === tipo);
  return !hay('ataque') && (hay('curacion') || hay('dano') || !!h.conjuro?.curaFija) ? inspiracionMagica(p) : null;
}
