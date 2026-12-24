// [5e] Las variantes del explorador de Tasha que sustituyen a un rasgo del manual («which replaces the Natural Explorer
// feature»): Favored Foe, Deft Explorer, Primal Awareness y Nature's Veil. Se elige una de las dos en el nivel en que se
// ganan (decisiones.ts); aquí, lo que cambia en los niveles siguientes según la que se tenga. Una ficha de antes de que se
// eligieran lleva las dos: con ella no se quita nada. Puro.

import type { EleccionClase, EntradaClase, RasgoClase } from './compendio';
import type { Personaje } from './tipos';

export const EXPLORADOR_2014 = 'clase:ranger';

interface Variante {
  /** El rasgo del manual y el que lo sustituye. */
  manual: string;
  tasha: string;
  /** Las elecciones y los rasgos de niveles posteriores que solo tiene el del manual. */
  menus: string[];
  mejoras: string[];
  /** Los que solo tiene la variante. */
  suyos: string[];
}

const VARIANTES: Variante[] = [
  { manual: 'Favored Enemy', tasha: 'Favored Foe', menus: ['Segundo enemigo predilecto', 'Tercer enemigo predilecto'], mejoras: ['Favored Enemy improvement'], suyos: [] },
  { manual: 'Natural Explorer', tasha: 'Deft Explorer', menus: ['Segundo terreno predilecto', 'Tercer terreno predilecto'], mejoras: ['Natural Explorer improvement'], suyos: ['Roving', 'Tireless'] },
  { manual: 'Primeval Awareness', tasha: 'Primal Awareness', menus: [], mejoras: [], suyos: [] },
];
/** La mejora del nivel 6, que es de los dos rasgos del manual a la vez. */
const MEJORA_DOBLE = 'Favored Enemy and Natural Explorer improvements';

type ConRasgos = Pick<Personaje, 'habilidades'> | undefined;
/** También «Deft Explorer (Sigilo)»: la opción suelta que deja el creador en un nivel a medias. */
const tiene = (p: ConRasgos, nombre: string) => (p?.habilidades ?? []).some((h) => h.nombre === nombre || h.nombre.startsWith(`${nombre} (`));

/** Si ese explorador cambió el rasgo del manual por su variante. */
export const conVariante = (p: ConRasgos, tasha: string): boolean => {
  const v = VARIANTES.find((x) => x.tasha === tasha);
  return !!v && tiene(p, v.tasha) && !tiene(p, v.manual);
};

/** Los rasgos y las elecciones de un nivel, sin lo que es de la otra variante. */
export function segunVariante(clase: EntradaClase, p: ConRasgos, rasgos: RasgoClase[], menus: EleccionClase[]): { rasgos: RasgoClase[]; menus: EleccionClase[] } {
  if ((clase.reglasDe ?? clase.id) !== EXPLORADOR_2014) return { rasgos, menus };
  const fuera = new Set<string>();
  for (const v of VARIANTES) {
    if (conVariante(p, v.tasha)) [...v.menus, ...v.mejoras].forEach((x) => fuera.add(x));
    else if (tiene(p, v.manual) && !tiene(p, v.tasha)) v.suyos.forEach((x) => fuera.add(x));
  }
  if (conVariante(p, 'Favored Foe') && conVariante(p, 'Deft Explorer')) fuera.add(MEJORA_DOBLE);
  return { rasgos: rasgos.filter((r) => !fuera.has(r.nombre)), menus: menus.filter((m) => !fuera.has(m.nombre)) };
}

/**
 * Las dos mejoras de Deft Explorer se llaman igual en el compendio («Deft Explorer Improvement») y a la ficha solo llegaba
 * la primera: aquí toman el nombre de lo que dan, Roving (6) y Tireless (10), que es como lo llama también la edición de 2024.
 */
export function conMejorasDeft(clase: EntradaClase): EntradaClase {
  if (clase.id !== EXPLORADOR_2014) return clase;
  return { ...clase, rasgos: clase.rasgos?.map((r) => {
    const nombre = r.nombre === 'Deft Explorer Improvement' ? /\n(Roving|Tireless)\. /.exec(r.descripcion)?.[1] : undefined;
    return nombre ? { ...r, nombre } : r;
  }) };
}
