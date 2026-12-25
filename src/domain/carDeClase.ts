// Con qué característica se lanza cada conjuro cuando hay varias clases que lanzan. Las dos ediciones: «Each spell you know and prepare is
// associated with one of your classes, and you use the spellcasting ability of that class when you cast the spell». De qué clase es lo
// dicen los niveles guardados y el origen del conjuro; no se escribe nada en la ficha. Puro.

import { claseEnRegla, datosClase } from './catalogo';
import { datosDeClase } from './rasgosCaseros';
import type { Caracteristica, HabilidadPj, Personaje } from './tipos';

type Clase = Personaje['clases'][number];
type ConClases = Pick<Personaje, 'clases'> & Partial<Pick<Personaje, 'clasesCaseras' | 'niveles' | 'caracteristicaConjuros'>>;

/** Subclases de Guerrero y Pícaro que lanzan conjuros de mago con INT (por id del compendio o por nombre). */
const SUBCLASE_INT = /eldritch[- ]knight|arcane[- ]trickster|caballero (arcano|sobrenatural|m[ií]stico)|embaucador arcano|bribón arcano/i;
export const lanzaConInt = (c: { subclase?: string; subclaseId?: string }) => SUBCLASE_INT.test(`${c.subclaseId ?? ''} ${c.subclase ?? ''}`);
/** [AU] El Guerrero de las artes místicas lanza conjuros de hechicero con SAB. */
export const lanzaConSab = (c: { subclase?: string; subclaseId?: string }) => /mystic[- ]arts|artes m[ií]sticas/i.test(`${c.subclaseId ?? ''} ${c.subclase ?? ''}`);

/** La característica con la que esa clase (o su subclase) lanza conjuros, si lanza. */
export const carDeClase = (p: ConClases, c: Clase): Caracteristica | undefined => datosDeClase(p, c)?.conjuros ?? (lanzaConInt(c) ? 'int' : lanzaConSab(c) ? 'sab' : undefined);

/** Las características con las que lanza, una por cada distinta, con sus clases. Vacía si se eligió una a mano: esa vale para todo. */
export function carsDeClases(p: ConClases): { car: Caracteristica; clases: Clase[] }[] {
  if (p.caracteristicaConjuros !== undefined) return [];
  const r: { car: Caracteristica; clases: Clase[] }[] = [];
  for (const c of p.clases) {
    const car = carDeClase(p, c), ya = r.find((x) => x.car === car);
    if (ya) ya.clases.push(c);
    else if (car) r.push({ car, clases: [c] });
  }
  return r;
}

/** Los nombres en inglés de los ids del compendio (`clase:wizard-2024`), como los conocen las reglas. */
const EN_REGLA: Record<string, string> = {
  artificer: 'Artífice', barbarian: 'Bárbaro', bard: 'Bardo', cleric: 'Clérigo', druid: 'Druida', fighter: 'Guerrero', monk: 'Monje', paladin: 'Paladín',
  ranger: 'Explorador', rogue: 'Pícaro', sorcerer: 'Hechicero', warlock: 'Brujo', wizard: 'Mago',
};

/** La clase del personaje que es esa del compendio (o una casera, por su id). */
function claseDeId(p: ConClases, id: string): Clase | undefined {
  const casera = p.clases.find((c) => c.casera === id);
  if (casera) return casera;
  const datos = datosClase(EN_REGLA[/^clase:([a-z]+)/.exec(id)?.[1] ?? ''] ?? '');
  return datos && p.clases.find((c) => !c.casera && datosClase(claseEnRegla(c.clase)) === datos);
}

/** De qué clase del personaje es ese conjuro: la que lo dio (ella o su subclase) o la del nivel en que se aprendió. */
export function claseDeConjuro(p: ConClases, h: Partial<Pick<HabilidadPj, 'id' | 'origen'>>): Clase | undefined {
  const o = h.origen;
  if (o) return p.clases.find((c) => c.subclaseId && (o === c.subclaseId || o.startsWith(`${c.subclaseId}:`))) ?? (o.startsWith('clase:') ? claseDeId(p, o) : undefined);
  const n = h.id ? p.niveles?.find((x) => x.nuevos.includes(h.id!)) : undefined;
  return n && claseDeId(p, n.claseId);
}

/**
 * La característica con la que lanza ese conjuro: la que lleva apuntada (los de raza y dote) o, con varias clases que lanzan con
 * distinta, la de la clase de la que es. Sin saberlo, nada: vale la de la ficha.
 */
export function carDeConjuro(p: ConClases, h: Partial<Pick<HabilidadPj, 'id' | 'origen' | 'conjuro'>>): Caracteristica | undefined {
  if (h.conjuro?.caracteristica) return h.conjuro.caracteristica;
  if (!h.conjuro || carsDeClases(p).length < 2) return undefined;
  const c = claseDeConjuro(p, h);
  return c && carDeClase(p, c);
}

/** El modificador con el que cada clase cuenta sus conjuros preparados («your Wisdom modifier + your cleric level»): el de su característica. */
export const modDeClase = (h: { p: ConClases; mod: Record<Caracteristica, number>; conjuros: { car: Caracteristica } | null }) => (c: Clase): number => {
  const car = h.p.caracteristicaConjuros !== undefined ? h.conjuros?.car : carDeClase(h.p, c) ?? h.conjuros?.car;
  return car ? h.mod[car] : 0;
};

/** Con qué lanza cada clase, para enseñarlo: una fila por característica distinta (una sola, la de la ficha, si no hay varias). */
export function lanzaCon<V>(h: { p: ConClases; conjuros: { car: Caracteristica; cd: V; ataque: V } | null; conjurosPorCar?: Partial<Record<Caracteristica, { cd: V; ataque: V }>> }): { car: Caracteristica; cd: V; ataque: V; clases: string[] }[] {
  if (!h.conjuros) return [];
  const r = carsDeClases(h.p).flatMap((x) => { const n = h.conjurosPorCar?.[x.car]; return n ? [{ car: x.car, ...n, clases: x.clases.map((c) => c.clase) }] : []; });
  return r.length > 1 ? r : [{ ...h.conjuros, clases: r[0]?.clases ?? [] }];
}

/** Los números de una de sus clases (la que se mira en el creador o al elegir conjuros). */
export function lanzaDe<V>(h: Parameters<typeof lanzaCon<V>>[0], c: Clase | undefined) {
  const car = c && carDeClase(h.p, c);
  return lanzaCon(h).find((x) => x.car === car) ?? h.conjuros;
}
