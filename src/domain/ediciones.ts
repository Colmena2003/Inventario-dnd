// Ediciones de las reglas: D&D 5e de 2014 y la revisión de 2024 (a veces llamada 5.5e). La party juega con una
// (la elige el DM en Ajustes y la ve toda la mesa) y las reglas que cambian entre ediciones (agotamiento,
// condiciones…) la miran aquí. Cada buscador de contenido (biblioteca, bestiario y, más adelante, el
// compendio de conjuros, dotes o razas) deja además filtrar por edición; lo que no tiene edición sirve en las dos.

import type { Estado } from './tipos';

export type Edicion = '2014' | '2024';

export const EDICIONES: { id: Edicion; nombre: string; corto: string }[] = [
  { id: '2014', nombre: 'D&D 5e (2014)', corto: '5e · 2014' },
  { id: '2024', nombre: 'D&D 5.5e (2024)', corto: '5.5e · 2024' },
];

export const EDICION_DEFECTO: Edicion = '2014';

export const esEdicion = (x: unknown): x is Edicion => x === '2014' || x === '2024';

export const nombreEdicion = (ed: Edicion) => EDICIONES.find((x) => x.id === ed)!.nombre;

/** Con qué reglas juega la party. */
export const edicionDe = (e: Pick<Estado, 'party'>): Edicion => e.party.reglas?.edicion ?? EDICION_DEFECTO;

/** La edición con la que juega un personaje: la suya si la trae del creador, y si no la de la party. */
export const edicionPj = (e: Pick<Estado, 'party'>, p?: { edicion?: Edicion }): Edicion => p?.edicion ?? edicionDe(e);

/**
 * La edición de las reglas que se aplican a un actor: la del personaje (la misma que usa su hoja) o, en una criatura,
 * la de la party. Así la hoja, el mapa, las salvaciones y la concentración de un personaje nunca mezclan ediciones.
 */
export const edicionDeActor = (e: Pick<Estado, 'party' | 'personajes'>, id: string): Edicion => edicionPj(e, e.personajes.find((p) => p.id === id));

/** La edición de su catálogo de conjuros: se elige aparte de la de las reglas. */
export const edicionConjurosPj = (e: Pick<Estado, 'party'>, p?: { edicion?: Edicion; edicionConjuros?: Edicion }): Edicion => p?.edicionConjuros ?? edicionPj(e, p);

export function cambiarEdicion<E extends Pick<Estado, 'party'>>(e: E, edicion: Edicion): E {
  if (!esEdicion(edicion)) throw new Error('Edición no válida');
  return { ...e, party: { ...e.party, reglas: { ...e.party.reglas, edicion } } };
}

/** Lo que enseña un buscador: una edición o las dos. */
export type FiltroEdicion = Edicion | 'todas';

/** Un contenido sin edición vale para las dos. */
export const cumpleEdicion = (edicion: Edicion | undefined, filtro: FiltroEdicion) =>
  filtro === 'todas' || !edicion || edicion === filtro;
