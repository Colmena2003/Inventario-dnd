// Qué criaturas de 5etools entran en el compendio de criaturas, por bloques (cada bloque, un archivo de datos que la
// web carga solo cuando el Máster abre el compendio). Encargo del 2026-12-17: primero las bestias (formas del druida,
// Polymorph, compañeros de bestia), luego las invocaciones, los compañeros y las más usadas.

import type { Crudo5e } from './criaturas';

export interface BloqueCriaturas {
  id: string;
  titulo: string;
  /** ¿Entra esta criatura (ya con su copia resuelta)? */
  entra: (m: Crudo5e) => boolean;
  /**
   * Con versiones (`_versions`), ¿solo las versiones? En las invocaciones la base no es una criatura de verdad («(Air
   * Only)»); en las demás (el caballo de guerra y sus bardas), la base también vale.
   */
  soloVersiones?: boolean;
  /** Etiquetas para buscar y filtrar: «familiar», «forma elemental»… */
  etiquetas?: (m: Crudo5e) => string[];
}

const tipoBase = (m: Crudo5e) => {
  const t = m.type as string | { type: string | { choose: string[] } } | undefined;
  return typeof t === 'string' ? t : typeof t?.type === 'string' ? t.type : '';
};
/** El conjuro del que sale: «Summon Beast». */
export const conjuroDe = (m: Crudo5e) => (typeof m.summonedBySpell === 'string' ? m.summonedBySpell.split('|')[0] : undefined);

const esEnjambre = (m: Crudo5e) => typeof m.type === 'object' && !!(m.type as { swarmSize?: string }).swarmSize;

/** [2014] Forma elemental del Círculo de la Luna (nivel 10): uno de los cuatro elementales del Monster Manual. */
export const ELEMENTALES_LUNA = new Set(['air elemental|mm', 'earth elemental|mm', 'fire elemental|mm', 'water elemental|mm']);
const claveDe = (m: Crudo5e) => `${m.name.toLowerCase()}|${m.source.toLowerCase()}`;

export const BLOQUES: BloqueCriaturas[] = [
  {
    id: 'bestias',
    titulo: 'Bestias (formas del druida, Polymorph, compañeros) y elementales del Círculo de la Luna',
    // Las bestias que salen de un conjuro o una clase (el espíritu bestial, la bestia del explorador) van en su bloque
    entra: (m) => (tipoBase(m) === 'beast' && !m.summonedBySpell && !m.summonedByClass) || ELEMENTALES_LUNA.has(claveDe(m)),
    etiquetas: (m) => [
      ...(m.familiar ? ['familiar'] : []),
      ...(esEnjambre(m) ? ['enjambre'] : []),
      ...(ELEMENTALES_LUNA.has(claveDe(m)) ? ['forma elemental'] : []),
    ],
  },
  {
    id: 'invocaciones',
    titulo: 'Invocaciones de conjuros (Summon…, Giant Insect, Animate Objects): cambian con el nivel y el lanzador',
    // Las monturas (Find Steed) van con los compañeros
    entra: (m) => !!conjuroDe(m) && !/^Find (?:Greater )?Steed$/.test(conjuroDe(m)!),
    soloVersiones: true,
    etiquetas: (m) => ['invocación', conjuroDe(m)!],
  },
];
