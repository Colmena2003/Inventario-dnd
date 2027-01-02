// La acción de una criatura que ayuda en vez de dañar: animar a los suyos (Battle Cry, Leadership), curar («the target magically regains 20 (4d8 + 2) hit points», «regains
// Hit Points equal to 2d8 + 4») o dar PV temporales («gains 16 (2d10 + 5) Temporary Hit Points»). Antes sus dados se leían como daño
// y el Healing Touch de un unicornio hería a quien tocaba. Puro: se lee del texto, así que vale también para las fichas guardadas.

import { tipoDano } from './actor';
import { ESTE_TURNO, hastaTurno, ventaja } from './piezasRasgo';
import type { HabilidadCriatura, Modificador, PlantillaEfecto } from './tipos';

export interface AyudaCriatura {
  que?: 'cura' | 'temporales';
  /** Sus dados, o la cantidad fija. */
  formula?: string;
  fijo?: number;
  /** A quién: a ella misma, a uno que se elige (puede ser ella) o a los que se elijan. */
  quien: 'propia' | 'uno' | 'varios';
  /** Puede elegirse a sí misma (Repair); «touches another creature», no. */
  conmigo?: true;
  /** El efecto que deja a quien ayuda: ventaja, un d4… (Battle Cry, Rally, Leadership). */
  animo?: PlantillaEfecto;
  /** Y a cambio, este otro (Reckless: atacarla tiene ventaja hasta su siguiente turno). */
  aCambio?: PlantillaEfecto;
  /** A cuántos como mucho. */
  tope?: number;
  /** Los PV son solo para ella y el efecto, para todos (Bolster de 2024). */
  soloElla?: true;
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

/** Los de 2014 que se encienden para un turno: Reckless, y el Divine Eminence del sacerdote (con un espacio de nivel 1; el espacio se quita a mano). */
const RECKLESS = /\bgain advantage on all melee weapon attack rolls\b[^.]*\battack rolls against it have advantage until the start of its next turn\b/i;
const EMINENCE = /\bexpend a spell slot to cause its melee weapon attacks to magically deal an extra \d+ \((\d+d\d+)\) (\w+) damage\b/i;
function unTurno(h: Pick<HabilidadCriatura, 'nombre' | 'descripcion'>): Pick<AyudaCriatura, 'animo' | 'aCambio'> | null {
  const t = h.descripcion ?? '', nombre = h.nombre || 'Este turno', m = EMINENCE.exec(t);
  if (m) return { animo: { nombre, modificadores: [{ objetivo: 'danoExtra', texto: `${m[1]} ${tipoDano(m[2])}` }, { objetivo: 'nota', texto: 'Solo cuerpo a cuerpo y con un espacio de nivel 1: 1d6 más por cada nivel de más' }], duracion: ESTE_TURNO } };
  return RECKLESS.test(t) ? {
    animo: { nombre, modificadores: [ventaja('ataques cuerpo a cuerpo', 'ataque:cac')], duracion: ESTE_TURNO },
    aCambio: { nombre: `${nombre}: expuesta`, modificadores: [], contra: { ventaja: true, deTodos: true }, duracion: hastaTurno('inicio') },
  } : null;
}

/** La ventaja, el dado o la protección que da un rato («gains advantage on attack rolls until the start of the war chief's next turn»). */
function animoDe(h: Pick<HabilidadCriatura, 'nombre' | 'descripcion'>): PlantillaEfecto | null {
  const t = h.descripcion ?? '', mods: Modificador[] = [];
  const hasta = /\buntil the (start|end) of (?:its|the [\w' -]+?'s) next turn\b/i.exec(t)?.[1]?.toLowerCase();
  const proximo = /\badvantage on the next attack roll it makes\b/i.test(t);
  const duracion = proximo ? ESTE_TURNO : hasta ? hastaTurno(hasta === 'start' ? 'inicio' : 'fin') : /^for 1 minute\b/i.test(t) ? { tipo: 'tiempo' as const, segundos: 60 } : null;
  if (!duracion) return null;
  const todo = /\badvantage on d20 tests\b/i.test(t);
  if (proximo) mods.push(ventaja('su próximo ataque', 'ataque'));
  else if (todo || /\badvantage on attack rolls\b(?! against)/i.test(t)) mods.push(ventaja('ataques', 'ataque'));
  if (todo || /\badvantage on (?:attack rolls|ability checks) and saving throws\b/i.test(t)) mods.push(ventaja('salvaciones', 'salv:todas'));
  if (todo || /\badvantage on ability checks\b/i.test(t)) mods.push(ventaja('pruebas de característica', 'pruebas:todas'));
  if (/\badd a d4 to its (?:attack rolls and saving throws|roll)\b/i.test(t)) mods.push({ objetivo: 'ataque', dado: '1d4' }, { objetivo: 'salv:todas', dado: '1d4' });
  if (mods.length && /\bcan't be charmed or frightened\b/i.test(t)) mods.push({ objetivo: 'inmuneCondicion', texto: 'hechizado' }, { objetivo: 'inmuneCondicion', texto: 'asustado' });
  return mods.length ? { nombre: h.nombre || 'Ayuda', modificadores: mods, duracion, ...(proximo ? { acabaAl: 'atacar' as const } : {}) } : null;
}

/** Lo que cura, protege o anima esa acción, o null. Con salvación o ataque, la cura cuelga de cómo salga: no es esto. */
export function ayudaDeCriatura(h: Pick<HabilidadCriatura, 'tipo' | 'descripcion' | 'ataque' | 'nombre'>): AyudaCriatura | null {
  const texto = h.descripcion ?? '';
  if (h.tipo === 'rasgo' || h.ataque) return null;
  const turno = unTurno(h);
  if (turno) return { quien: 'propia', ...turno };
  const animo = h.tipo === 'reaccion' ? null : animoDe(h);
  if (!animo && /\bsav(?:e|ing throw)\b|\battack roll:|\bto hit\b/i.test(texto)) return null;
  const cura = CURA.exec(texto), m = cura ?? TEMPORALES.exec(texto);
  // «El objetivo sufre 10 de daño y ella recupera…»: primero hace daño
  if ((!m && !animo) || (m && /\btakes \d[^.]* damage\b/i.test(texto.slice(0, m.index)))) return null;
  const formula = m?.[1] ?? m?.[2] ?? m?.[4];
  const hasta = m ? texto.slice(0, m.index) : texto, frase = m ? `${hasta} ${/^ to itself or to one\b/i.exec(texto.slice(m.index + m[0].length))?.[0] ?? ''}` : '';
  const tope = /\bchooses up to three\b/i.test(texto) ? 3 : undefined;
  // «The empyrean and each ally within 30 feet», «each creature of the war chief's choice», «a nonhostile creature that it can see»
  const varios = !!tope || /\band each creature of its choice\b/i.test(hasta) || (!!animo && /\beach (?:ally|creature of)\b|\bnonhostile creatures?\b/i.test(texto));
  const quien = varios ? 'varios' : /\bthe target\b|\bor (?:to )?one\b|\bone creature within\b/i.test(frase) ? 'uno' : 'propia';
  return {
    ...(m ? { que: cura ? 'cura' as const : 'temporales' as const, ...(formula ? { formula: sumada(formula) } : { fijo: Number(m[3]) }) } : {}),
    quien, ...(quien === 'uno' && /\bor (?:to )?one\b/i.test(frase) ? { conmigo: true as const } : {}),
    ...(animo ? { animo } : {}), ...(tope ? { tope } : {}), ...(m && animo && quien === 'varios' ? { soloElla: true as const } : {}),
  };
}

/** Lo que sigue a unos dados que no son daño: vida, tiempo, criaturas que llegan, pies. */
const DETRAS = /^\s*\)?\s*(?:\+ \S+ )?(?:(?:temporary )?hit points?|hours?|days?|weeks?|minutes?|rounds?|of the|swarms?|wolves|and chooses|(?:x|×|times) 10 feet)\b/i;
const DELANTE = /\b(?:hit points equal to|(?:reduced|reduces|increases?|decreases?) by|regains?|restores?|gains?)\s*(?:\d+\s*)?\(?\s*$/i;
/** ¿Esos dados, sin tipo de daño, son de otra cosa? */
export const noSonDano = (delante: string, detras: string): boolean => DETRAS.test(detras) || (DELANTE.test(delante) && !/^\s*\)?\s*\w* ?damage\b/i.test(detras));
