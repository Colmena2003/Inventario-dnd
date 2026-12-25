// Expert Divination del mago adivino. 2014: «When you cast a divination spell of 2nd level or higher using a spell slot, you
// regain one expended spell slot. The slot you regain must be of a level lower than the spell you cast and can't be higher than
// 5th level»; 2024 lo cuenta por el espacio: «using a level 2+ spell slot […] a level lower than the slot you expended». Es lo
// mismo: en 2014, con un espacio mayor el conjuro pasa a ser de ese nivel.

import { norm } from './texto';
import type { DatosConjuro, Personaje } from './tipos';

export const ADIVINO = 'Expert Divination';

/** El nivel del espacio que recupera al lanzar ese conjuro con un espacio de `nivel`: el más alto que pueda y tenga gastado. */
export function espacioDeAdivino(p: Pick<Personaje, 'habilidades' | 'espaciosUsados'>, c: Pick<DatosConjuro, 'nivel' | 'escuela'>, nivel: number): number | null {
  if (norm(c.escuela ?? '') !== 'adivinacion' || !(p.habilidades ?? []).some((h) => !h.conjuro && norm(h.nombre) === norm(ADIVINO))) return null;
  for (let n = Math.min(5, nivel - 1); n >= 1; n--) if ((p.espaciosUsados?.[n - 1] ?? 0) > 0) return n;
  return null;
}
