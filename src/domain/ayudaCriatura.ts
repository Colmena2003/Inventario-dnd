// La acción de una criatura que da vida en vez de quitarla: curar («the target magically regains 20 (4d8 + 2) hit points», «regains
// Hit Points equal to 2d8 + 4») o dar PV temporales («gains 16 (2d10 + 5) Temporary Hit Points»). Antes sus dados se leían como daño
// y el Healing Touch de un unicornio hería a quien tocaba. Puro: se lee del texto, así que vale también para las fichas guardadas.

import type { HabilidadCriatura } from './tipos';

export interface AyudaCriatura {
  que: 'cura' | 'temporales';
  /** Sus dados, o la cantidad fija. */
  formula?: string;
  fijo?: number;
  /** A quién: a ella misma, a uno que se elige (puede ser ella) o a los que se elijan. */
  quien: 'propia' | 'uno' | 'varios';
  /** Puede elegirse a sí misma (Repair); «touches another creature», no. */
  conmigo?: true;
}

const DADOS = String.raw`\d+d\d+(?: \+ \d+)*`;
const CANTIDAD = String.raw`(?:\d+ \((${DADOS})\)|(${DADOS})|(\d+))`;
const CURA = new RegExp(String.raw`\b(?:regains?|restores?) (?:${CANTIDAD} hit points\b|(?:a number of )?hit points equal to (${DADOS}))`, 'i');
const TEMPORALES = new RegExp(String.raw`\bgains? ${CANTIDAD} temporary hit points\b`, 'i');

/** «2d8 + 2 + 3» en una sola suma: «2d8+5». */
const sumada = (f: string) => {
  const [dado, ...mas] = f.split(/\s*\+\s*/), n = mas.reduce((s, x) => s + Number(x), 0);
  return n ? `${dado}+${n}` : dado;
};

/** Lo que cura o protege esa acción, o null. Con salvación o ataque, la cura cuelga de cómo salga: no es esto. */
export function ayudaDeCriatura(h: Pick<HabilidadCriatura, 'tipo' | 'descripcion' | 'ataque'>): AyudaCriatura | null {
  const texto = h.descripcion ?? '';
  if (h.tipo === 'rasgo' || h.ataque || /\bsav(?:e|ing throw)\b|\battack roll:|\bto hit\b/i.test(texto)) return null;
  const cura = CURA.exec(texto), m = cura ?? TEMPORALES.exec(texto);
  // «El objetivo sufre 10 de daño y ella recupera…»: primero hace daño
  if (!m || /\btakes \d[^.]* damage\b/i.test(texto.slice(0, m.index))) return null;
  const formula = m[1] ?? m[2] ?? m[4];
  const hasta = texto.slice(0, m.index), frase = `${hasta} ${/^ to itself or to one\b/i.exec(texto.slice(m.index + m[0].length))?.[0] ?? ''}`;
  const quien = /\band each creature of its choice\b/i.test(hasta) ? 'varios' : /\bthe target\b|\bor (?:to )?one\b|\bone creature within\b/i.test(frase) ? 'uno' : 'propia';
  return {
    que: cura ? 'cura' : 'temporales', ...(formula ? { formula: sumada(formula) } : { fijo: Number(m[3]) }),
    quien, ...(quien === 'uno' && /\bor (?:to )?one\b/i.test(frase) ? { conmigo: true as const } : {}),
  };
}

/** Lo que sigue a unos dados que no son daño: vida, tiempo, criaturas que llegan, pies. */
const DETRAS = /^\s*\)?\s*(?:\+ \S+ )?(?:(?:temporary )?hit points?|hours?|days?|weeks?|minutes?|rounds?|of the|swarms?|wolves|and chooses|(?:x|×|times) 10 feet)\b/i;
const DELANTE = /\b(?:hit points equal to|(?:reduced|reduces|increases?|decreases?) by|regains?|restores?|gains?)\s*(?:\d+\s*)?\(?\s*$/i;
/** ¿Esos dados, sin tipo de daño, son de otra cosa? */
export const noSonDano = (delante: string, detras: string): boolean => DETRAS.test(detras) || (DELANTE.test(delante) && !/^\s*\)?\s*\w* ?damage\b/i.test(detras));
