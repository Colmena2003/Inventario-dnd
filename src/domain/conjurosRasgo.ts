// [5e] Conjuros a elegir que da un rasgo de clase o de subclase (C-6, grupo C1): el Arcano místico del brujo, los
// «Savant» del mago de 2024, los trucos extra de algunos dominios y círculos, los Secretos mágicos adicionales del Colegio
// del Saber… Se eligen con el mismo sistema que los conjuros de razas y dotes (conjurosOtorgados.ts): cada rasgo es un
// `ConConjuros` y lo elegido va en `DecisionesNivel.conjurosRasgo`, por su id. Puro.
// Los niveles y listas salen del texto de cada rasgo en el compendio.

import type { Eleccion, EntradaConjuro } from './compendio';
import type { ConConjuros, ConjurosOtorgados, ConjuroOtorgado } from './conjurosOtorgados';
import { huecosTercio, LANZADORES_TERCIO, NIVELES_TERCIO } from './lanzadoresTercio';
import type { Caracteristica } from './tipos';

export interface ConjurosDeRasgo {
  /** La clase o subclase del rasgo («clase:warlock-2024», «subclase:wizard-abjurer-2024»). */
  sub: string;
  /** Nombre del rasgo en inglés, como el compendio, y nivel de clase en que se gana. */
  rasgo: string;
  nivel: number;
  /** Cómo se llama para el jugador. */
  titulo: string;
  car: Caracteristica;
  conjuros: ConjuroOtorgado[];
  /**
   * Se gana en ese nivel de clase aunque el compendio no traiga allí un rasgo con ese nombre (los lanzadores de un
   * tercio, lanzadoresTercio.ts: su «Spellcasting» está en el 3 y sigue dando conjuros en otros niveles).
   */
  porNivel?: boolean;
}

const elige = (cuantos: number, niveles: number[], extra: { clases?: string[]; escuelas?: string[]; de?: string[] } = {}, uso: ConjuroOtorgado['uso'] = 'conocido', usos?: number): ConjuroOtorgado =>
  ({ elige: { cuantos, niveles, ...extra }, desde: 1, uso, ...(usos ? { usos } : {}) });

// Mago 2024: dos conjuros de su escuela, de nivel 1 o 2, gratis en el libro, y otro más cada vez que alcanza un nivel nuevo de
// espacios («whenever you gain access to a new level of spell slots in this class…»)
const SAVANT_LUEGO: [number, number][] = [[5, 3], [7, 4], [9, 5], [11, 6], [13, 7], [15, 8], [17, 9]];
const SAVANT: [string, string, string][] = [
  ['subclase:wizard-abjurer-2024', 'Abjuration Savant', 'Abjuración'], ['subclase:wizard-conjurer-2024-au', 'Conjuration Savant', 'Conjuración'],
  ['subclase:wizard-diviner-2024', 'Divination Savant', 'Adivinación'], ['subclase:wizard-enchanter-2024-au', 'Enchantment Savant', 'Encantamiento'],
  ['subclase:wizard-evoker-2024', 'Evocation Savant', 'Evocación'], ['subclase:wizard-illusionist-2024', 'Illusion Savant', 'Ilusión'],
  ['subclase:wizard-necromancer-2024-au', 'Necromancy Savant', 'Nigromancia'], ['subclase:wizard-transmuter-2024-au', 'Transmutation Savant', 'Transmutación'],
];

// Brujo: un conjuro de brujo de nivel 6, 7, 8 y 9, una vez por descanso largo sin espacio
const ARCANO: [number, number][] = [[11, 6], [13, 7], [15, 8], [17, 9]];

export const CONJUROS_RASGO: ConjurosDeRasgo[] = [
  ...ARCANO.map(([nivel, n]) => ({ sub: 'clase:warlock-2024', rasgo: 'Mystic Arcanum', nivel, titulo: `Arcano místico (nivel ${n})`, car: 'car' as const, conjuros: [elige(1, [n], { clases: ['Brujo'] }, 'largo', 1)] })),
  ...ARCANO.map(([nivel, n]) => ({ sub: 'clase:warlock', rasgo: `Mystic Arcanum (${n}th level)`, nivel, titulo: `Arcano místico (nivel ${n})`, car: 'car' as const, conjuros: [elige(1, [n], { clases: ['Brujo'] }, 'largo', 1)] })),
  // Conjuros insignia: dos de nivel 3 del libro, siempre preparados (y cada uno gratis una vez por descanso: conjurosGratis.ts)
  { sub: 'clase:wizard', rasgo: 'Signature Spells', nivel: 20, titulo: 'Conjuros insignia', car: 'int', conjuros: [elige(2, [3], { clases: ['Mago'] }, 'preparado')] },
  { sub: 'clase:wizard-2024', rasgo: 'Signature Spells', nivel: 20, titulo: 'Conjuros insignia', car: 'int', conjuros: [elige(2, [3], { clases: ['Mago'] }, 'preparado')] },
  // Dominio de conjuros (18): uno de nivel 1 y otro de nivel 2 del libro, a voluntad a su nivel más bajo. En 2024, además,
  // siempre preparados; en 2014 hace falta tenerlos preparados (en su texto)
  ...['clase:wizard', 'clase:wizard-2024'].flatMap((sub) => [1, 2].map((n) => ({ sub, rasgo: 'Spell Mastery', nivel: 18, titulo: `Dominio de conjuros (nivel ${n})`, car: 'int' as const, conjuros: [elige(1, [n], { clases: ['Mago'] }, 'voluntad')] }))),
  ...SAVANT.flatMap(([sub, rasgo, escuela]) => [
    { sub, rasgo, nivel: 3, titulo: `Erudito de ${escuela.toLowerCase()}`, car: 'int' as const, conjuros: [elige(2, [1, 2], { clases: ['Mago'], escuelas: [escuela] }, 'libro')] },
    ...SAVANT_LUEGO.map(([nivel, max]) => ({ sub, rasgo, nivel, titulo: `Erudito de ${escuela.toLowerCase()}`, car: 'int' as const, porNivel: true, conjuros: [elige(1, Array.from({ length: max }, (_, i) => i + 1), { clases: ['Mago'], escuelas: [escuela] }, 'libro')] })),
  ]),
  // Colegio del Saber: a nivel 6 el bardo alcanza el nivel 3 de conjuro
  { sub: 'subclase:bard-lore', rasgo: 'Additional Magical Secrets', nivel: 6, titulo: 'Secretos mágicos adicionales', car: 'car', conjuros: [elige(2, [0, 1, 2, 3])] },
  { sub: 'subclase:bard-lore-2024', rasgo: 'Magical Discoveries', nivel: 6, titulo: 'Descubrimientos mágicos', car: 'car', conjuros: [elige(2, [0, 1, 2, 3], { clases: ['Clérigo', 'Druida', 'Mago'] }, 'preparado')] },
  { sub: 'subclase:bard-moon-2024-frhof', rasgo: 'Primal Lore', nivel: 3, titulo: 'Saber primigenio: truco', car: 'car', conjuros: [elige(1, [0], { clases: ['Druida'] })] },
  { sub: 'subclase:cleric-arcana-2024-au', rasgo: 'Student of Arcana', nivel: 3, titulo: 'Estudiante de lo arcano: trucos', car: 'sab', conjuros: [elige(2, [0], { clases: ['Mago'] })] },
  // Maestría mágica (17): un conjuro de mago de cada nivel del 6 al 9, siempre preparados
  ...[6, 7, 8, 9].map((n) => ({ sub: 'subclase:cleric-arcana-2024-au', rasgo: 'Magical Mastery', nivel: 17, titulo: `Maestría mágica (nivel ${n})`, car: 'sab' as const, conjuros: [elige(1, [n], { clases: ['Mago'] }, 'preparado')] })),
  { sub: 'subclase:cleric-arcana-scag', rasgo: 'Arcane Initiate', nivel: 1, titulo: 'Iniciado arcano: trucos', car: 'sab', conjuros: [elige(2, [0], { clases: ['Mago'] })] },
  { sub: 'subclase:cleric-nature', rasgo: 'Acolyte of Nature', nivel: 1, titulo: 'Acólito de la naturaleza: truco', car: 'sab', conjuros: [elige(1, [0], { clases: ['Druida'] })] },
  { sub: 'subclase:druid-land', rasgo: 'Bonus Cantrip', nivel: 2, titulo: 'Truco extra', car: 'sab', conjuros: [elige(1, [0], { clases: ['Druida'] })] },
  // Un truco entre dos. En 2014 el del arquero no dice con qué característica: la de sus disparos, Inteligencia
  { sub: 'subclase:fighter-arcane-archer-xge', rasgo: 'Arcane Archer Lore', nivel: 3, titulo: 'Saber del arquero arcano: truco', car: 'int', conjuros: [elige(1, [0], { de: ['Prestidigitation', 'Druidcraft'] })] },
  { sub: 'subclase:fighter-arcane-archer-2024-au', rasgo: 'Arcane Archer Lore', nivel: 3, titulo: 'Saber del arquero arcano: truco', car: 'int', conjuros: [elige(1, [0], { de: ['Druidcraft', 'Prestidigitation'] })] },
  { sub: 'subclase:barbarian-giant-bgg', rasgo: 'Giant Power', nivel: 3, titulo: 'Poder del gigante: truco', car: 'sab', conjuros: [elige(1, [0], { de: ['Druidcraft', 'Thaumaturgy'] })] },
  // Lanzadores de un tercio (Caballero sobrenatural, Embaucador arcano…): sus trucos y conjuros por nivel de clase
  ...LANZADORES_TERCIO.flatMap((l) => NIVELES_TERCIO.map((nivel) => ({
    sub: l.sub, rasgo: 'Spellcasting', nivel, titulo: `${l.titulo}: ${nivel === 3 ? 'trucos y conjuros' : `conjuros del nivel ${nivel}`}`, car: l.car, conjuros: huecosTercio(l, nivel), porNivel: true,
  }))),
  // Don dracónico (Guardián dracónico): el truco Thaumaturgy (el idioma lo cuenta idiomas.ts)
  { sub: 'subclase:ranger-drakewarden-ftd', rasgo: 'Draconic Gift', nivel: 3, titulo: 'Don dracónico: truco', car: 'sab', conjuros: [{ nombre: 'Thaumaturgy', desde: 1, uso: 'conocido' }] },
  // Ilusión mejorada: Ilusión menor (si ya la sabía, otro truco de mago: se cambia en la ficha)
  { sub: 'subclase:wizard-illusion', rasgo: 'Improved Minor Illusion', nivel: 2, titulo: 'Ilusión menor mejorada', car: 'int', conjuros: [{ nombre: 'Minor Illusion', desde: 1, uso: 'conocido' }] },
  { sub: 'subclase:wizard-illusionist-2024', rasgo: 'Improved Illusions', nivel: 3, titulo: 'Ilusiones mejoradas', car: 'int', conjuros: [{ nombre: 'Minor Illusion', desde: 1, uso: 'conocido' }] },
];

/** El id con el que se guarda lo elegido y con el que los conjuros recuerdan de dónde vienen. */
export const idConjurosRasgo = (r: Pick<ConjurosDeRasgo, 'sub' | 'rasgo' | 'nivel'>) => `${r.sub}:conjuros:${r.nivel}:${r.rasgo.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;

/** Los que el «Savant» del mago de 2024 apunta en su libro: se preparan como los demás. */
export const esDeSavant = (origen: string | undefined) => !!origen && /-savant$/.test(origen);

/** Como algo con conjuros que dar, para conjurosOtorgados.ts. */
export function comoConConjuros(r: ConjurosDeRasgo): ConConjuros {
  const lista: ConjurosOtorgados = { car: [r.car], conjuros: r.conjuros };
  return { id: idConjurosRasgo(r), nombre: r.titulo, conjuros: [lista] };
}

/** Los rasgos con conjuros a elegir que se ganan con estos rasgos de clase y subclase (por id y nombre y nivel). */
export function conjurosDeRasgos(claseId: string, subclaseId: string | undefined, rasgos: { nombre: string; nivel: number }[], rasgosSub: { nombre: string; nivel: number }[], nivelesSub?: (nivel: number) => boolean): ConConjuros[] {
  const de = (sub: string | undefined, l: { nombre: string; nivel: number }[], niveles?: (nivel: number) => boolean) => (sub
    ? CONJUROS_RASGO.filter((r) => r.sub === sub && (r.porNivel && niveles ? niveles(r.nivel) : l.some((x) => x.nombre === r.rasgo && x.nivel === r.nivel))) : []);
  // La lista del genio (2014) llega al nivel 9: Wish entra en su Arcano místico
  const conGenio = (r: ConjurosDeRasgo): ConjurosDeRasgo => (subclaseId === 'subclase:warlock-genie-tce' && r.sub === 'clase:warlock'
    ? { ...r, conjuros: r.conjuros.map((c) => (c.elige?.niveles.includes(9) ? { ...c, elige: { ...c.elige, tambien: ['Wish'] } } : c)) } : r);
  return [...de(claseId, rasgos).map(conGenio), ...de(subclaseId, rasgosSub, nivelesSub)].map(comoConConjuros).map((x, i, l) => {
    // Un rasgo con varios menús a la vez (Dominio de conjuros: uno de nivel 1 y otro de nivel 2): cada uno guarda lo suyo
    const k = l.slice(0, i).filter((y) => y.id === x.id).length;
    return k ? { ...x, id: `${x.id}:${k + 1}` } : x;
  });
}

/** Si un rasgo del compendio ya tiene su menú de conjuros aquí (para la auditoría). */
export const tieneConjurosRasgo = (sub: string, rasgo: string, nivel: number) => CONJUROS_RASGO.some((r) => r.sub === sub && r.rasgo === rasgo && r.nivel === nivel);

const TRUCO_DE_NOTA: Record<string, string> = { Druidismo: 'Druidcraft', 'Prestidigitación': 'Prestidigitation', Taumaturgia: 'Thaumaturgy' };

/**
 * El truco del arquero arcano y de la Senda del gigante se guardaba como una opción de texto (hasta el 2026-12-27): lo decidido
 * entonces, como conjuro elegido, para que rehacer otro nivel no lo dé por pendiente.
 */
export function conTrucoDeNota<D extends { elecciones?: Record<string, { nombre: string }[]>; conjurosRasgo?: Record<string, Pick<Eleccion, 'conjuros'>['conjuros'] & object> }>(d: D, nivel: number, conjuros: readonly EntradaConjuro[]): D {
  const suyos = CONJUROS_RASGO.flatMap((r) => {
    const en = r.nivel === nivel && TRUCO_DE_NOTA[d.elecciones?.[r.titulo]?.[0]?.nombre ?? ''], x = en && r.conjuros[0].elige?.de?.includes(en) && conjuros.find((y) => y.nombre === en);
    return x && !d.conjurosRasgo?.[idConjurosRasgo(r)] ? [[idConjurosRasgo(r), { elegidos: { 0: [x.id] } }]] : [];
  });
  return suyos.length ? { ...d, conjurosRasgo: { ...d.conjurosRasgo, ...Object.fromEntries(suyos) } } : d;
}
