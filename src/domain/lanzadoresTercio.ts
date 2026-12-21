// [5e] Los lanzadores de un tercio que da una subclase (Caballero sobrenatural, Embaucador arcano, Guerrero de las artes
// místicas): sus trucos y conjuros de nivel 1+ se eligen al ganar la subclase y al subir de nivel, con el sistema de los
// conjuros de rasgos (conjurosRasgo.ts). Las tablas no vienen en el compendio (solo su texto): van aquí.
//
//   Trucos: 2 en el nivel 3 de clase y 1 más en el 10 (el Embaucador, además, Mano de mago fija).
//   Conjuros de nivel 1+ (conocidos en 2014, preparados en 2024; la misma columna): 3 en el 3 y uno más en 4, 7, 8, 10,
//   11, 13, 14, 16, 19 y 20. Nivel de conjuro máximo: 1 (3–6), 2 (7–12), 3 (13–18), 4 (19–20).
//   [2014] Los de nivel 1+ son de dos escuelas (abjuración y evocación; encantamiento e ilusión), salvo uno del nivel 3 y
//   los de los niveles 8, 14 y 20, que pueden ser de cualquiera.

import type { ConjuroOtorgado } from './conjurosOtorgados';
import type { Caracteristica } from './tipos';

export interface LanzadorTercio {
  sub: string;
  /** Su nombre para el jugador: «Caballero sobrenatural». */
  titulo: string;
  /** La lista de clase de la que elige, en español como `EntradaConjuro.clases`. */
  lista: string;
  car: Caracteristica;
  /** [2014] Las escuelas de sus conjuros de nivel 1+ (salvo los libres). */
  escuelas?: string[];
  /** Trucos fijos además de los que elige (Mano de mago del Embaucador). */
  fijos?: string[];
}

export const LANZADORES_TERCIO: LanzadorTercio[] = [
  { sub: 'subclase:fighter-eldritch-knight', titulo: 'Caballero sobrenatural', lista: 'Mago', car: 'int', escuelas: ['Abjuración', 'Evocación'] },
  { sub: 'subclase:fighter-eldritch-knight-2024', titulo: 'Caballero sobrenatural', lista: 'Mago', car: 'int' },
  { sub: 'subclase:rogue-arcane-trickster', titulo: 'Embaucador arcano', lista: 'Mago', car: 'int', escuelas: ['Encantamiento', 'Ilusión'], fijos: ['Mage Hand'] },
  { sub: 'subclase:rogue-arcane-trickster-2024', titulo: 'Embaucador arcano', lista: 'Mago', car: 'int', fijos: ['Mage Hand'] },
  { sub: 'subclase:monk-mystic-arts-2024-au', titulo: 'Artes místicas', lista: 'Hechicero', car: 'sab' },
];

/** Nivel de conjuro máximo a ese nivel de clase. */
export const nivelMaxTercio = (nivel: number) => (nivel >= 19 ? 4 : nivel >= 13 ? 3 : nivel >= 7 ? 2 : nivel >= 3 ? 1 : 0);

/** Conjuros de nivel 1+ nuevos en cada nivel de clase, y cuáles de ellos son de cualquier escuela. */
const NUEVOS: Record<number, { n: number; libres: number }> = {
  3: { n: 3, libres: 1 }, 4: { n: 1, libres: 0 }, 7: { n: 1, libres: 0 }, 8: { n: 1, libres: 1 }, 10: { n: 1, libres: 0 }, 11: { n: 1, libres: 0 },
  13: { n: 1, libres: 0 }, 14: { n: 1, libres: 1 }, 16: { n: 1, libres: 0 }, 19: { n: 1, libres: 0 }, 20: { n: 1, libres: 1 },
};
const TRUCOS: Record<number, number> = { 3: 2, 10: 1 };

/** Lo que elige en un nivel de clase: sus huecos (y sus trucos fijos en el 3). Vacío si en ese nivel no gana nada. */
export function huecosTercio(l: LanzadorTercio, nivel: number): ConjuroOtorgado[] {
  const r: ConjuroOtorgado[] = [];
  const niveles = Array.from({ length: nivelMaxTercio(nivel) }, (_, i) => i + 1);
  if (nivel === 3) for (const nombre of l.fijos ?? []) r.push({ nombre, desde: 1, uso: 'conocido' });
  if (TRUCOS[nivel]) r.push({ elige: { cuantos: TRUCOS[nivel], niveles: [0], clases: [l.lista] }, desde: 1, uso: 'conocido' });
  const nuevos = NUEVOS[nivel];
  if (nuevos) {
    const conEscuela = l.escuelas ? nuevos.n - nuevos.libres : 0;
    if (conEscuela) r.push({ elige: { cuantos: conEscuela, niveles, clases: [l.lista], escuelas: l.escuelas }, desde: 1, uso: 'conocido' });
    if (nuevos.n - conEscuela) r.push({ elige: { cuantos: nuevos.n - conEscuela, niveles, clases: [l.lista] }, desde: 1, uso: 'conocido' });
  }
  return r;
}

/** Los niveles de clase en que gana algo. */
export const NIVELES_TERCIO = [...new Set([...Object.keys(TRUCOS), ...Object.keys(NUEVOS)].map(Number))].sort((a, b) => a - b);
