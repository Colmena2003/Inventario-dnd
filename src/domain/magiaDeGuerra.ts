// Lanzar y atacar en el mismo turno, leído del texto de cada rasgo, así que vale para los personajes ya creados. La cuenta la
// lleva economia.ts:
//
// - Un conjuro en lugar de ataques: «you can cast one of your cantrips in place of one of those attacks» (Extra Attack de
//   Bladesinging y, en 2024, de College of Valor), «you can replace one of the attacks with a casting of one of your Wizard
//   cantrips» (War Magic 2024), «replace two of the attacks with […] one of your level 1 or level 2 Wizard spells» (Improved
//   War Magic 2024) y «replace one Unarmed Strike with a casting of one of your Sorcerer cantrips» (Mystic Fighting Style).
// - Un ataque con la acción adicional tras lanzarlo: War Magic e Improved War Magic de 2014, Battle Magic y Song of Victory 2024.
//
// La ficha no guarda de qué lista es cada conjuro: con multiclase valen los de todas sus clases.

import { tipoAccion } from './habilidades';
import type { HabilidadPj, Personaje } from './tipos';

type Suyos = Pick<Personaje, 'habilidades'>;
type Lanzado = Pick<HabilidadPj, 'coste' | 'conjuro'>;

/** ¿Es un conjuro que se lanza con una acción (no el botón de uno que sigue activo)? */
const deAccion = (h: Lanzado) => !!h.conjuro && !h.conjuro.repite && !h.conjuro.equipo && tipoAccion(h.coste) === 'accion';
const textos = (p: Suyos) => (p.habilidades ?? []).filter((h) => !h.conjuro && h.descripcion).map((h) => h.descripcion!);

const UN_TRUCO = /cast one of your (?:\w+ )?cantrips(?: that has a casting time of an action)? in place of one of those attacks|replace one (?:of the attacks|unarmed strike) with a casting of one of your (?:\w+ )?cantrips/i;
const DOS_POR_CONJURO = /replace two of the attacks with a casting of one of your level 1 or level 2/i;

/** Cuántos ataques de la acción de Atacar puede cambiar por lanzar ese conjuro; 0 si ninguno. */
export function ataquesPorConjuro(p: Suyos, h: Lanzado): 0 | 1 | 2 {
  if (!deAccion(h)) return 0;
  const n = h.conjuro!.nivel;
  if (n === 0) return textos(p).some((t) => UN_TRUCO.test(t)) ? 1 : 0;
  return n <= 2 && textos(p).some((t) => DOS_POR_CONJURO.test(t)) ? 2 : 0;
}

const TRAS_TRUCO = /use your action to cast a cantrip, you can make one weapon attack as a bonus action/i;
const TRAS_CONJURO = /use your action to cast a (?:bard )?spell, you can make one weapon attack as a bonus action|after you cast a spell that has a casting time of an action, you can make one attack with a weapon as a bonus action/i;

/** ¿Puede atacar una vez con la acción adicional tras lanzar ese conjuro? */
export const atacaTras = (p: Suyos, h: Lanzado): boolean =>
  deAccion(h) && textos(p).some((t) => TRAS_CONJURO.test(t) || (h.conjuro!.nivel === 0 && TRAS_TRUCO.test(t)));
