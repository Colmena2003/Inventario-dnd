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

const cr = (m: Crudo5e) => {
  const x = m.cr as string | { cr: string } | undefined;
  const t = typeof x === 'string' ? x : x?.cr;
  if (!t) return NaN;
  const [a, b] = t.split('/').map(Number);
  return b ? a / b : a;
};
const etiquetasTipo = (m: Crudo5e) => {
  const t = m.type as { tags?: (string | { tag: string })[] } | string | undefined;
  return typeof t === 'object' ? (t.tags ?? []).map((x) => (typeof x === 'string' ? x : x.tag).toLowerCase()) : [];
};

/**
 * [2014] Los conjuros que traen criaturas normales del bestiario (no fichas propias): de qué tipo y hasta qué desafío
 * (el máximo, lanzado al nivel más alto). Conjure Animals son bestias (bloque de las bestias).
 */
export const CONJURADAS: { conjuro: string; vale: (m: Crudo5e) => boolean }[] = [
  { conjuro: 'Summon Lesser Demon', vale: (m) => tipoBase(m) === 'fiend' && etiquetasTipo(m).includes('demon') && cr(m) <= 1 },
  { conjuro: 'Summon Greater Demon', vale: (m) => tipoBase(m) === 'fiend' && etiquetasTipo(m).includes('demon') && cr(m) <= 10 },
  { conjuro: 'Infernal Calling', vale: (m) => tipoBase(m) === 'fiend' && etiquetasTipo(m).includes('devil') && cr(m) <= 10 },
  { conjuro: 'Conjure Minor Elementals', vale: (m) => tipoBase(m) === 'elemental' && cr(m) <= 2 },
  { conjuro: 'Conjure Elemental', vale: (m) => tipoBase(m) === 'elemental' && cr(m) <= 9 },
  { conjuro: 'Conjure Woodland Beings', vale: (m) => tipoBase(m) === 'fey' && cr(m) <= 2 },
  { conjuro: 'Conjure Fey', vale: (m) => tipoBase(m) === 'fey' && cr(m) <= 9 },
  { conjuro: 'Conjure Celestial', vale: (m) => tipoBase(m) === 'celestial' && cr(m) <= 5 },
];
export const conjurosQueLaTraen = (m: Crudo5e) => CONJURADAS.filter((x) => x.vale(m)).map((x) => x.conjuro);

const CLASE_ES: Record<string, string> = {
  Artificer: 'Artífice', Bard: 'Bardo', Druid: 'Druida', Ranger: 'Explorador', Sorcerer: 'Hechicero', Warlock: 'Brujo', Wizard: 'Mago', Cleric: 'Clérigo',
};
const nombres = (...l: string[]) => new Set(l.map((x) => x.toLowerCase()));
/** [2014] Find Steed: las monturas del PHB. */
const MONTURAS_2014 = nombres('Warhorse', 'Pony', 'Camel', 'Elk', 'Mastiff');
/** [2014] Find Greater Steed (XGE). */
const MONTURAS_MAYORES = nombres('Griffon', 'Pegasus', 'Peryton', 'Dire Wolf', 'Rhinoceros', 'Saber-Toothed Tiger');
const ANIMAR_MUERTOS = nombres('Skeleton', 'Zombie');
const CREAR_MUERTOS = nombres('Ghoul', 'Ghast', 'Wight', 'Mummy');
const LIBROS_BASICOS = new Set(['MM', 'XMM']);
const base = (m: Crudo5e) => m.name.toLowerCase();
const tamanos = (m: Crudo5e) => ([] as unknown[]).concat(m.size ?? []).filter((x): x is string => typeof x === 'string');

/** Para qué compañero vale: familiar, montura, compañero de clase, muerto animado… */
export function usosCompanero(m: Crudo5e): string[] {
  const out: string[] = [];
  const clase = typeof m.summonedByClass === 'string' ? m.summonedByClass.split('|')[0] : undefined;
  if (clase) out.push(`Compañero de ${CLASE_ES[clase] ?? clase}`);
  if (m.familiar) out.push('Find Familiar');
  const deLibroBasico = LIBROS_BASICOS.has(m.source);
  if (deLibroBasico && m.source === 'MM' && MONTURAS_2014.has(base(m))) out.push('Find Steed (2014)');
  if (deLibroBasico && m.source === 'MM' && MONTURAS_MAYORES.has(base(m))) out.push('Find Greater Steed');
  if (conjuroDe(m) && /^Find (?:Greater )?Steed$/.test(conjuroDe(m)!)) out.push('Find Steed');
  if (deLibroBasico && ANIMAR_MUERTOS.has(base(m))) out.push('Animate Dead');
  if (deLibroBasico && CREAR_MUERTOS.has(base(m))) out.push('Create Undead');
  // [2014] Beast Master: una bestia de desafío 1/4 o menos, Mediana o más pequeña
  if (tipoBase(m) === 'beast' && !clase && m.source !== 'XMM' && cr(m) <= 0.25 && tamanos(m).every((t) => ['T', 'S', 'M'].includes(t)) && !esEnjambre(m)) out.push('Beast Master (2014)');
  return out;
}

export const BLOQUES: BloqueCriaturas[] = [
  {
    id: 'bestias',
    titulo: 'Bestias (formas del druida, Polymorph, compañeros) y elementales del Círculo de la Luna',
    // Las bestias que salen de un conjuro o una clase (el espíritu bestial, la bestia del explorador) van en su bloque
    entra: (m) => (tipoBase(m) === 'beast' && !m.summonedBySpell && !m.summonedByClass) || ELEMENTALES_LUNA.has(claveDe(m)),
    etiquetas: (m) => [
      ...usosCompanero(m),
      ...(esEnjambre(m) ? ['enjambre'] : []),
      ...(ELEMENTALES_LUNA.has(claveDe(m)) ? ['forma elemental', ...conjurosQueLaTraen(m)] : []),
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
  {
    id: 'companeros',
    titulo: 'Compañeros: de clase (bestia del explorador, defensor de acero, espíritu de fuego…), familiares, monturas y muertos animados',
    // Las bestias van con las bestias (con las mismas etiquetas); aquí, lo demás
    entra: (m) => !!m.summonedByClass || (!!conjuroDe(m) && /^Find (?:Greater )?Steed$/.test(conjuroDe(m)!))
      || (tipoBase(m) !== 'beast' && !conjuroDe(m) && !m.isNamedCreature && usosCompanero(m).length > 0),
    soloVersiones: true,
    etiquetas: (m) => ['compañero', ...usosCompanero(m)],
  },
  {
    id: 'conjuradas',
    titulo: 'Las que traen otros conjuros (Summon Lesser/Greater Demon, Infernal Calling, Conjure…): demonios, diablos, elementales, feéricos y celestiales',
    // Las criaturas con nombre propio (un PNJ concreto) no se conjuran; los elementales de la Luna ya están con las bestias
    entra: (m) => !conjuroDe(m) && !m.summonedByClass && !m.isNamedCreature && !ELEMENTALES_LUNA.has(claveDe(m)) && conjurosQueLaTraen(m).length > 0,
    etiquetas: (m) => ['conjurada', ...conjurosQueLaTraen(m)],
  },
  {
    id: 'manual',
    titulo: 'Las más usadas: todo el Monster Manual de 2014 y el de 2025 (humanoides, dragones, no muertos, gigantes…)',
    // Las que ya están en otro bloque se quedan allí (con las etiquetas de los dos)
    entra: (m) => (m.source === 'MM' || m.source === 'XMM') && !conjuroDe(m) && !m.summonedByClass,
    etiquetas: (m) => ['manual de monstruos', ...usosCompanero(m), ...conjurosQueLaTraen(m)],
  },
];
