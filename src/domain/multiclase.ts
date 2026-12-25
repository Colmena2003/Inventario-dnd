// Multiclase [5e]: los requisitos de característica para entrar en una clase, las competencias reducidas que da una
// clase adicional (no las del primer nivel de personaje) y el nivel total. Las tablas son las del Manual del Jugador
// y no están en los datos del compendio (en 2014 solo hay el texto «FUE 13 o DES 13» de algunas clases y en 2024 nada),
// así que se escriben aquí. Puro.

import type { EntradaClase } from './compendio';
import type { Edicion } from './ediciones';
import type { Caracteristica, Habilidad } from './tipos';
import { ABREV_CAR as ABREV } from './catalogo';

type Puntuaciones = Record<Caracteristica, number>;

interface Requisito {
  /** Las características que hacen falta a 13 o más; con `cualquiera`, basta una. */
  cars: Caracteristica[];
  cualquiera?: boolean;
}

/** [5e] Requisitos de entrada, por nombre inglés de la clase; valen en 2014 y en 2024. */
const REQUISITOS: Record<string, Requisito> = {
  Artificer: { cars: ['int'] },
  Barbarian: { cars: ['fue'] },
  Bard: { cars: ['car'] },
  Cleric: { cars: ['sab'] },
  Druid: { cars: ['sab'] },
  Fighter: { cars: ['fue', 'des'], cualquiera: true },
  Monk: { cars: ['des', 'sab'] },
  Paladin: { cars: ['fue', 'car'] },
  Ranger: { cars: ['des', 'sab'] },
  Rogue: { cars: ['des'] },
  Sorcerer: { cars: ['car'] },
  Warlock: { cars: ['car'] },
  Wizard: { cars: ['int'] },
};

/** Lo que pide una clase del manual para entrar en ella, por su nombre en inglés. */
export const requisitoCrudo = (ingles: string): Requisito | undefined => REQUISITOS[ingles];

/**
 * [5e] Las características principales de una clase, las del Manual: el monje, DES y SAB; el guerrero, FUE o DES
 * (`cualquiera`). El dato `principal` del compendio solo guarda una, y en 2014 no siempre es la buena. Una homebrew, la suya.
 */
export function principalesDe(c: Pick<EntradaClase, 'ingles' | 'casera' | 'principal'>): Requisito {
  return (!c.casera && REQUISITOS[c.ingles]) || { cars: [c.principal] };
}
/** «DES y SAB», «FUE o DES». */
export const textoPrincipales = (c: Pick<EntradaClase, 'ingles' | 'casera' | 'principal'>) => {
  const r = principalesDe(c);
  return r.cars.map((k) => ABREV[k]).join(r.cualquiera ? ' o ' : ' y ');
};

export interface EstadoRequisito {
  cumple: boolean;
  /** «FUE 13 o DES 13», «DES 13 y SAB 13». */
  texto: string;
  /** Lo que falta, por característica, para poder mostrarlo. */
  faltan: Caracteristica[];
}

/** Si esas puntuaciones cumplen el requisito de entrar en la clase. Una clase sin tabla no pide nada. */
export function requisitoDe(clase: Pick<EntradaClase, 'ingles' | 'casera'>, p: Puntuaciones): EstadoRequisito {
  const propio = clase.casera?.multiclase, MINIMO = propio?.minimo ?? 13;
  const r: Requisito | undefined = clase.casera ? (propio?.cars.length ? propio : undefined) : REQUISITOS[clase.ingles];
  if (!r) return { cumple: true, texto: 'Sin requisitos', faltan: [] };
  const faltan = r.cars.filter((k) => p[k] < MINIMO);
  return {
    cumple: r.cualquiera ? faltan.length < r.cars.length : faltan.length === 0,
    texto: r.cars.map((k) => `${ABREV[k]} ${MINIMO}`).join(r.cualquiera ? ' o ' : ' y '),
    faltan: r.cualquiera ? (faltan.length < r.cars.length ? [] : faltan) : faltan,
  };
}

/**
 * Para añadir una clase hay que cumplir el requisito de la nueva y también el de cada una de las que ya se tienen.
 * Devuelve lo que no se cumple, en frases.
 */
export function motivosMulticlase(nueva: Pick<EntradaClase, 'ingles' | 'nombre' | 'casera'>, actuales: Pick<EntradaClase, 'ingles' | 'nombre' | 'casera'>[], p: Puntuaciones): string[] {
  return [nueva, ...actuales].flatMap((c) => {
    const q = requisitoDe(c, p);
    return q.cumple ? [] : [`${c.nombre} pide ${q.texto}`];
  });
}

/** Lo que se gana al entrar en una clase como multiclase: armaduras, armas y herramientas, y las habilidades a elegir. */
export interface CompetenciasMulti {
  texto: string;
  /** Cuántas habilidades elige (bardo, explorador, pícaro). */
  elige: number;
}

const MULTI: Record<Edicion, Record<string, { texto: string; elige?: number }>> = {
  '2014': {
    Artificer: { texto: 'Armadura ligera y media, escudos, herramientas de ladrón y de manitas' },
    Barbarian: { texto: 'Escudos, armas sencillas y marciales' },
    Bard: { texto: 'Armadura ligera, un instrumento musical', elige: 1 },
    Cleric: { texto: 'Armadura ligera y media, escudos' },
    Druid: { texto: 'Armadura ligera y media, escudos (los druidas no usan metal)' },
    Fighter: { texto: 'Armadura ligera y media, escudos, armas sencillas y marciales' },
    Monk: { texto: 'Armas sencillas y espadas cortas' },
    Paladin: { texto: 'Armadura ligera y media, escudos, armas sencillas y marciales' },
    Ranger: { texto: 'Armadura ligera y media, escudos, armas sencillas y marciales', elige: 1 },
    Rogue: { texto: 'Armadura ligera, herramientas de ladrón', elige: 1 },
    Sorcerer: { texto: 'Ninguna' },
    Warlock: { texto: 'Armadura ligera, armas sencillas' },
    Wizard: { texto: 'Ninguna' },
  },
  '2024': {
    Artificer: { texto: 'Armadura ligera y media, escudos, herramientas de ladrón y de manitas' },
    Barbarian: { texto: 'Escudos, armas marciales' },
    Bard: { texto: 'Armadura ligera, un instrumento musical', elige: 1 },
    Cleric: { texto: 'Armadura ligera y media, escudos' },
    Druid: { texto: 'Armadura ligera, escudos' },
    Fighter: { texto: 'Armadura ligera y media, escudos, armas marciales' },
    Monk: { texto: 'Ninguna' },
    Paladin: { texto: 'Armadura ligera y media, escudos, armas marciales' },
    Ranger: { texto: 'Armadura ligera y media, escudos, armas marciales', elige: 1 },
    Rogue: { texto: 'Armadura ligera, herramientas de ladrón', elige: 1 },
    Sorcerer: { texto: 'Ninguna' },
    Warlock: { texto: 'Armadura ligera' },
    Wizard: { texto: 'Ninguna' },
  },
};

export function competenciasMulticlase(clase: Pick<EntradaClase, 'ingles' | 'casera'>, edicion: Edicion): CompetenciasMulti {
  if (clase.casera) return { texto: clase.casera.multiclase?.competencias?.trim() || 'Ninguna', elige: 0 };
  const m = MULTI[edicion][clase.ingles];
  return { texto: m?.texto ?? 'Ninguna', elige: m?.elige ?? 0 };
}

/** Las habilidades entre las que elige una clase adicional (todas si la lista de la clase está vacía). */
export const habilidadesMulti = (clase: EntradaClase, todas: Habilidad[]): Habilidad[] => {
  const de = clase.competencias?.habilidades?.de ?? [];
  return de.length ? de : todas;
};
