// [2024] La magia que una criatura lanza con una acción suya, aparte de su Spellcasting: «Divine Aid (3/Day). The priest casts Bless,
// Dispel Magic, Healing Word, or Lesser Restoration», «Hellfire Spellcasting (Recharge 4–6)». 5etools la guarda como rasgo, sin decir si es
// acción, adicional o reacción: aquí se apunta (lo que dice su ficha del Monster Manual de 2025). Sus usos y su recarga son de la
// acción, no de cada conjuro. Puro; vale también para las criaturas guardadas.

import { conjurosNombrados, unaVezPorRonda } from './fichaCriatura';
import type { Criatura, GastoCriatura, HabilidadCriatura, HabilidadPj } from './tipos';

const DE: Record<string, GastoCriatura> = {
  'divine aid': 'adicional', 'fiendish aid': 'adicional', "unicorn's blessing": 'adicional', 'magic of the spider queen': 'adicional', 'misty veil': 'adicional',
  'eldritch lantern': 'adicional', 'fiendish guile': 'adicional', 'burst of wonder': 'adicional', phantasms: 'adicional', charm: 'adicional', slow: 'adicional', 'superior invisibility': 'adicional',
  'hellfire spellcasting': 'accion', 'ice wall': 'accion', 'entangling plants': 'accion', 'hunger of hadar': 'accion',
  'protective magic': 'reaccion', 'psionic defense': 'reaccion',
};
const llano = (s: string) => s.toLowerCase().replace(/’/g, "'").replace(/\s*\([^)]*\)/g, '').trim();
const igual = (a: string, b: string) => llano(a) === llano(b);

/** Lo que gasta, si es de esas. */
export const gastoDeMagia = (h: HabilidadCriatura): GastoCriatura | undefined =>
  (h.tipo === 'rasgo' && !unaVezPorRonda(h) && /\bcasts [^.]*\bspellcasting\b|^The unicorn touches [^.]* and casts /i.test(h.descripcion ?? '') ? DE[llano(h.nombre ?? '')] : undefined);

/** La acción que la lanza: con su gasto y, si se recupera con un descanso, su uso. */
export const conGastoDeMagia = (h: HabilidadCriatura, gasto: GastoCriatura): HabilidadCriatura => ({
  ...h, tipo: gasto === 'reaccion' ? 'reaccion' : 'accion', gasto, ...(/\(recharges? after a (?:short|long)/i.test(h.nombre ?? '') ? { usosMax: 1 } : {}),
});

/**
 * Sus conjuros cuando los lanza con esas acciones: los que solo eran de una dejan de salir sueltos (con los usos de la acción apuntados en
 * cada uno, tres de Divine Aid eran doce), y los que también están en su Spellcasting siguen ahí.
 */
export function conjurosConAccion(c: Criatura, hs: readonly HabilidadCriatura[]): HabilidadPj[] {
  const todos = c.lanzador?.conjuros ?? [], fuera = new Set<string>(), copias: HabilidadPj[] = [];
  for (const h of hs) {
    const alDia = Number(/\((\d)\s*\/\s*day/i.exec(h.nombre ?? '')?.[1]) || undefined, recarga = /\(recharge \d/i.test(h.nombre ?? '');
    for (const [n, { nombre }] of conjurosNombrados(h.descripcion ?? '').entries()) {
      const x = todos.find((y) => igual(y.nombre, nombre) && y.conjuro);
      if (!x || x.conjuro!.soloAccion) continue;
      const { usosMax, usos: _u, recarga: _r, ...resto } = x;
      copias.push({ ...resto, id: `${h.id}-cj${n + 1}`, conjuro: { ...x.conjuro!, innato: true, soloAccion: true } });
      if (!recarga && usosMax === alDia) fuera.add(x.id);
    }
  }
  return [...todos.filter((x) => !fuera.has(x.id)), ...copias];
}

/** «Casts Fireball (level 5 version) twice. It can replace one Fireball with Hold Monster (level 7 version) or Wall of Fire.» */
export const lanzaDos = (h: Pick<HabilidadCriatura, 'descripcion'>) => /\bcasts [A-Z][^.]*\btwice\b/.test(h.descripcion ?? '');

/** El segundo conjuro de esa acción, que ya está pagada: viaja con su id y esta marca. */
export const SEGUNDO = '#2';
