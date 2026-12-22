// La Inspiración heroica (2024) y la Inspiración (2014): un efecto que se lleva encima, uno como mucho, y se gasta en una
// tirada propia. La dan el Máster (Efectos), un descanso, un turno o el rasgo de otro; se gasta con su botón en la tirada
// (atajosTirada.ts) o en el ataque que falla (mejorasAtaque.ts). Aquí, el efecto y quién la gana solo.
//
// [2024] «If you have Heroic Inspiration, you can expend it to reroll any die immediately after rolling it, and you must use
// the new roll». [2014] «you can expend it when you make an attack roll, saving throw, or ability check»: con ventaja.

import type { Edicion } from './ediciones';
import { norm } from './texto';
import type { EfectoTemporal, Estado, Personaje, PlantillaEfecto } from './tipos';

export const INSPIRACION_HEROICA = 'Inspiración heroica';

export const efectoHeroica = (): PlantillaEfecto => ({
  nombre: INSPIRACION_HEROICA, duracion: { tipo: 'indefinida' },
  modificadores: [{ objetivo: 'nota', texto: 'Gástala en una tirada tuya: en 2024 repites el dado y cuenta el nuevo; en 2014 la haces con ventaja' }],
});

/** La que lleva encima, si tiene. */
export const heroicaDe = (p: Pick<Personaje, 'efectos'>): EfectoTemporal | undefined =>
  p.efectos?.find((x) => /^(?:inspiracion heroica|heroic inspiration)$/.test(norm(x.nombre)));

/** Lo que hace al gastarla en un d20 de esa edición. */
export const textoHeroica = (ed: Edicion) => (ed === '2024' ? 'repite el d20 y cuenta el nuevo' : 'ventaja en esta tirada');

/** [2024] Humano, Resourceful: «You gain Heroic Inspiration whenever you finish a Long Rest». */
export const heroicaAlDescansar = (p: Pick<Personaje, 'habilidades' | 'efectos'>): boolean =>
  !heroicaDe(p) && !!p.habilidades?.some((h) => !h.conjuro && /gain heroic inspiration whenever you finish a long rest/i.test(h.descripcion ?? ''));

/** [2024] Champion, Heroic Warrior: «During combat, you can give yourself Heroic Inspiration whenever you start your turn without it». */
export const heroicaAlEmpezarTurno = (p: Pick<Personaje, 'habilidades' | 'efectos' | 'pvActual'>): boolean =>
  p.pvActual > 0 && !heroicaDe(p) && !!p.habilidades?.some((h) => !h.conjuro && norm(h.nombre) === 'heroic warrior');

/** Se la pone a quien no la tenga ya. El id sale de `clave`, para que repetir la acción deje lo mismo. */
export function darHeroica(e: Estado, ids: readonly string[], clave: string, origen?: string): Estado {
  return {
    ...e,
    personajes: e.personajes.map((p) => (!ids.includes(p.id) || heroicaDe(p) ? p
      : { ...p, efectos: [...(p.efectos ?? []), { ...efectoHeroica(), id: `ef-heroica-${clave}-${p.id}`, ...(origen ? { origen } : {}) }] })),
  };
}
