// Lo que gana un conjuro con un espacio de nivel mayor y sus datos del compendio no dicen: más dados, más objetivos, más
// rayos o más duración. Va por el nombre en inglés y la edición, así que vale para los conjuros que ya están en las fichas.
// Los datos entran con la regla del conjuro (efectosConjuro.ts, `reglaDeConjuro`); la duración, al saber el nivel del espacio.

import type { Alcance } from './alcances';
import type { Edicion } from './ediciones';
import type { DatosConjuro, Duracion, ModificadorEscalado, ObjetivosConjuro } from './tipos';

const clave = (nombre: string) => nombre.trim().toLowerCase().replace(/[’`]/g, "'");
const aliado = (base = 1): ObjetivosConjuro => ({ tipo: 'aliado', base, escala: { suma: 1 } });
const danoExtra = (nombre: string, segundos: number, texto: string, escala: NonNullable<ModificadorEscalado['escala']>): Partial<DatosConjuro> =>
  ({ efecto: { nombre, duracion: { tipo: 'tiempo', segundos }, modificadores: [{ objetivo: 'danoExtra', texto, escala }] } });

type PorEdicion<T> = Partial<Record<Edicion, T>>;

const DATOS: Record<string, PorEdicion<Partial<DatosConjuro>>> = {
  // Más daño por cada nivel de espacio
  'frost fingers': { 2014: { porNivel: '1d8' } },
  'festering blast': { 2024: { porNivel: '1d10' } },
  'grave ground': { 2024: { porNivel: '1d6' } },
  'negative energy flood': { 2024: { porNivel: '1d10' } },
  transfix: { 2024: { porNivel: '1d8' } },
  'wither and bloom': { 2024: { porNivel: '1d6' } },
  // «the damage increases by 1d8 for every two slot levels above 3rd»
  'spirit shroud': { 2014: { ...danoExtra('Spirit Shroud', 60, '1d8 {elegido}', { suma: 1, cadaNiveles: 2 }), pendiente: 'Solo contra criaturas a 10 pies; quien recibe ese daño no recupera PV hasta tu siguiente turno. Los enemigos que empiezan a 10 pies, −10 pies de velocidad' } },
  'conjure minor elementals': { 2024: { ...danoExtra('Conjure Minor Elementals', 600, '2d8 (ácido, frío, fuego o relámpago)', { suma: 1 }), pendiente: 'Solo contra criaturas en la emanación de 15 pies, que además es terreno difícil para tus enemigos' } },
  // «You can target one additional creature for each spell slot level above…»
  "tasha's hideous laughter": { 2024: { objetivos: { tipo: 'enemigo', base: 1, escala: { suma: 1 } } } },
  'freedom of movement': { 2024: { objetivos: aliado() } },
  'gaseous form': { 2024: { objetivos: aliado() } },
  'spider climb': { 2024: { objetivos: aliado() } },
  // Dura 30 días si no se lanza con más nivel (DURA)
  geas: { 2014: { duracion: { tipo: 'tiempo', segundos: 30 * 86400 } }, 2024: { duracion: { tipo: 'tiempo', segundos: 30 * 86400 } } },
  // «You create an additional blast for each spell slot level above 1»
  'spellfire flare': { 2024: { ataques: { base: 1, escala: { suma: 1 } } } },
  // «You create three […] darts […]. Make a ranged spell attack for each missile»
  "jim's magic missile": { 2014: { ataques: { base: 3, escala: { suma: 1 } } } },
  // «up to ten willing creatures you can see within range», y quien lo lanza
  'wind walk': { 2014: { objetivos: { tipo: 'aliado', base: 11 } } },
};

/** Lo que sus datos no dicen de los espacios mayores, si hay algo. */
export const datosDeEspacio = (nombre: string, ed: Edicion): Partial<DatosConjuro> | undefined => DATOS[clave(nombre)]?.[ed];

const MIN = 60, HORA = 3600, DIA = 86400;
/** Desde ese nivel de espacio dura eso (null: hasta que se disipe) y, con `libre`, ya no pide concentración. */
type Tramo = [nivel: number, segundos: number | null, libre?: 'libre'];
const igual = (...x: Tramo[]): PorEdicion<Tramo[]> => ({ 2014: x, 2024: x });

const DURA: Record<string, PorEdicion<Tramo[]>> = {
  hex: { 2014: [[3, 8 * HORA], [5, DIA]], 2024: [[2, 4 * HORA], [3, 8 * HORA], [5, DIA]] },
  "hunter's mark": igual([3, 8 * HORA], [5, DIA]),
  'bestow curse': igual([4, 10 * MIN], [5, 8 * HORA, 'libre'], [7, DIA, 'libre'], [9, null, 'libre']),
  'dominate beast': igual([5, 10 * MIN], [6, HORA], [7, 8 * HORA]),
  'dominate person': igual([6, 10 * MIN], [7, HORA], [8, 8 * HORA]),
  'dominate monster': igual([9, 8 * HORA]),
  'major image': { 2014: [[6, null, 'libre']], 2024: [[4, null, 'libre']] },
  'mass suggestion': igual([7, 10 * DIA], [8, 30 * DIA], [9, 366 * DIA]),
  geas: igual([7, 365 * DIA], [9, null]),
  'gate seal': { 2014: [[6, null]] },
  'immovable object': { 2014: [[4, DIA], [6, null]] },
  'planar binding': igual([6, 10 * DIA], [7, 30 * DIA], [8, 180 * DIA], [9, 366 * DIA]),
  'magic circle': igual(...[4, 5, 6, 7, 8, 9].map((n): Tramo => [n, (n - 2) * HORA])),
  'animal messenger': igual(...[3, 4, 5, 6, 7, 8, 9].map((n): Tramo => [n, DIA + (n - 2) * 2 * DIA])),
};

/** El conjuro con lo que dura lanzado con ese espacio. */
export function conDuracionDeEspacio<H extends { nombre: string; conjuro?: DatosConjuro }>(h: H, ed: Edicion, nivelEspacio: number): H {
  const c = h.conjuro;
  const t = c && !c.repite ? DURA[clave(h.nombre)]?.[ed]?.filter(([n]) => n <= nivelEspacio).at(-1) : undefined;
  // Etherealness: «you can target up to three willing creatures (including you) for each slot level above 7th»
  if (c && clave(h.nombre) === 'etherealness' && nivelEspacio > 7) return { ...h, conjuro: { ...c, objetivos: { tipo: 'aliado', base: 3 * (nivelEspacio - 7) } } };
  if (!c || !t) return h;
  const duracion: Duracion = t[1] === null ? { tipo: 'indefinida' } : { tipo: 'tiempo', segundos: t[1] };
  const { concentracion, ...resto } = c;
  return { ...h, conjuro: { ...resto, ...(concentracion && !t[2] ? { concentracion } : {}), duracion, ...(c.efecto ? { efecto: { ...c.efecto, duracion } } : {}) } };
}

/** «the radius of the fog increases by 20 feet for each slot level above 1st»: cuántos pies crece el área, y desde qué nivel. */
const CRECE: Record<string, [pies: number, base: number]> = {
  'fog cloud': [20, 1], confusion: [5, 4], 'create or destroy water': [5, 1], creation: [5, 5], "mordenkainen's private sanctum": [100, 4],
};
/** El alcance de un conjuro con el área que le da ese nivel de espacio. */
export function conAreaDeEspacio(nombre: string, alc: Alcance, nivel: number): Alcance {
  const c = CRECE[clave(nombre)];
  return c && alc.area && nivel > c[1] ? { ...alc, area: { ...alc.area, pies: alc.area.pies + c[0] * (nivel - c[1]) } } : alc;
}
