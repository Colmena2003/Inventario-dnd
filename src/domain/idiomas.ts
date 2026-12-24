// [5e] Idiomas de los personajes (C-6, parte 2). La ficha guarda solo los que se eligen (`Personaje.idiomas`); los
// fijos salen de lo que el personaje ya es, así los personajes de antes los tienen sin tocar nada. Puro.
//   · 2024 (reglas básicas de 2024, «Choose Languages»): todos saben Común y dos idiomas de la tabla de idiomas
//     estándar; las especies no dan idiomas.
//   · 2014 (reglas básicas de 2014, rasgo «Languages» de cada raza): los de su raza y su trasfondo, leídos del
//     compendio por scripts/idiomas-origen.ts (idiomasOrigen.ts). Las razas que no traen ese rasgo (las de Mordenkainen
//     Presents: Monsters of the Multiverse y los libros de después) siguen la regla de esos libros: Común y otro a elegir.
//   · Las clases (texto de sus rasgos en el compendio): Druídico (druida, nivel 1), Jerga de ladrones (pícaro, nivel
//     1; en 2024, además, otro a elegir), dos a elegir del Explorador hábil (explorador 2024, nivel 2) y uno por cada
//     enemigo predilecto (explorador 2014, niveles 1, 6 y 14).
//   · Las notas «Aprende N idiomas a elegir» y «Sabe Dracónico» de dotes y opciones (Linguist, Prodigy, Harper Agent…).

import { datosClase } from './catalogo';
import { clasesDeRegla } from './reglas';
import type { Edicion } from './ediciones';
import { IDIOMAS_RAZA, IDIOMAS_TRASFONDO, type IdiomasOrigen } from './idiomasOrigen';
import type { HabilidadPj, Personaje } from './tipos';

export type TipoIdioma = 'estandar' | 'raro';

/** Los idiomas que se pueden elegir, con su nombre en inglés tal como lo escriben el compendio y los manuales. */
export const IDIOMAS: { nombre: string; en: string; tipo: TipoIdioma; solo?: Edicion }[] = [
  { nombre: 'Común', en: 'Common', tipo: 'estandar' },
  { nombre: 'Lengua de signos común', en: 'Common Sign Language', tipo: 'estandar', solo: '2024' },
  { nombre: 'Dracónico', en: 'Draconic', tipo: 'estandar' },
  { nombre: 'Enano', en: 'Dwarvish', tipo: 'estandar' },
  { nombre: 'Élfico', en: 'Elvish', tipo: 'estandar' },
  { nombre: 'Gigante', en: 'Giant', tipo: 'estandar' },
  { nombre: 'Gnomo', en: 'Gnomish', tipo: 'estandar' },
  { nombre: 'Goblin', en: 'Goblin', tipo: 'estandar' },
  { nombre: 'Mediano', en: 'Halfling', tipo: 'estandar' },
  { nombre: 'Orco', en: 'Orc', tipo: 'estandar' },
  { nombre: 'Abisal', en: 'Abyssal', tipo: 'raro' },
  { nombre: 'Celestial', en: 'Celestial', tipo: 'raro' },
  { nombre: 'Habla profunda', en: 'Deep Speech', tipo: 'raro' },
  { nombre: 'Druídico', en: 'Druidic', tipo: 'raro' },
  { nombre: 'Infernal', en: 'Infernal', tipo: 'raro' },
  { nombre: 'Primordial', en: 'Primordial', tipo: 'raro' },
  { nombre: 'Silvano', en: 'Sylvan', tipo: 'raro' },
  { nombre: 'Jerga de ladrones', en: "Thieves' Cant", tipo: 'raro' },
  { nombre: 'Infracomún', en: 'Undercommon', tipo: 'raro' },
];
/** En 2014 el Dracónico es exótico (en 2024, estándar). */
const EXOTICO_2014 = new Set(['Dracónico']);

/** Los idiomas de algunos mundos que solo salen como idioma fijo de una raza (Eberron, Rávnica, Theros). */
const OTROS_EN: Record<string, string> = { Quori: 'Quori', Leonin: 'Leonino', Loxodon: 'Loxodonte', Vedalken: 'Vedalken' };

/** El nombre en español de un idioma escrito en inglés («Elvish» → «Élfico»); undefined si no se conoce. */
export function idiomaDeIngles(en: string): string | undefined {
  const t = en.trim().toLowerCase();
  return IDIOMAS.find((x) => x.en.toLowerCase() === t)?.nombre ?? Object.entries(OTROS_EN).find(([k]) => k.toLowerCase() === t)?.[1];
}

/** Los que se pueden elegir en una edición, por grupos: estándar y raros (en 2014, «exóticos»). */
export function idiomasParaElegir(edicion: Edicion): { titulo: string; idiomas: string[] }[] {
  const de = IDIOMAS.filter((x) => !x.solo || x.solo === edicion);
  const raro = (x: (typeof IDIOMAS)[number]) => x.tipo === 'raro' || (edicion === '2014' && EXOTICO_2014.has(x.nombre));
  return [
    { titulo: 'Estándar', idiomas: de.filter((x) => !raro(x)).map((x) => x.nombre) },
    { titulo: edicion === '2014' ? 'Exóticos' : 'Raros', idiomas: de.filter(raro).map((x) => x.nombre) },
  ];
}

/** Cuántos idiomas da a elegir una nota («Aprende 1 idioma a elegir», «Aprende 3 idiomas a elegir»). */
export const NOTA_IDIOMAS = /aprende (\d+|un|uno|dos|tres) idiomas? a elegir/i;
const NUMERO: Record<string, number> = { un: 1, uno: 1, dos: 2, tres: 3 };
export function idiomasDeNota(texto: string): number {
  const m = texto.match(NOTA_IDIOMAS);
  return m ? (NUMERO[m[1].toLowerCase()] ?? Number(m[1])) : 0;
}

/** Los idiomas fijos que da una nota («Sabe Dracónico», «Sabe Jerga de ladrones»): solo los de la lista. */
export function idiomasFijosDeNota(texto: string): string[] {
  const m = /^Sabe (.+)$/.exec(texto.trim());
  return m ? m[1].split(' y ').filter((x) => IDIOMAS.some((i) => i.nombre === x)) : [];
}

/**
 * Idiomas que dan algunas subclases (texto de sus rasgos en el compendio). «Giant / Draconic, u otro si ya lo sabes»
 * cuenta como ese idioma fijo; quien ya lo supiera marca otro en la ficha. `rasgo`: el que lo da, para la auditoría.
 */
export const IDIOMAS_SUBCLASE: Record<string, { rasgo: string; nivel: number; fijos?: string[]; elige?: number }> = {
  'subclase:barbarian-giant-bgg': { rasgo: 'Giant Power', nivel: 3, fijos: ['Gigante'] },
  'subclase:fighter-rune-knight-tce': { rasgo: 'Bonus Proficiencies', nivel: 3, fijos: ['Gigante'] },
  'subclase:monk-ascendant-dragon-ftd': { rasgo: 'Draconic Disciple', nivel: 3, fijos: ['Dracónico'] },
  'subclase:ranger-drakewarden-ftd': { rasgo: 'Draconic Gift', nivel: 3, fijos: ['Dracónico'] },
  'subclase:cleric-knowledge': { rasgo: 'Blessings of Knowledge', nivel: 1, elige: 2 },
  'subclase:bard-moon-2024-frhof': { rasgo: 'Primal Lore', nivel: 3, fijos: ['Druídico'] },
  'subclase:rogue-mastermind-xge': { rasgo: 'Master of Intrigue', nivel: 3, elige: 2 },
};

/** Sin raza conocida en 2014 (las de Mordenkainen y las caseras): Común y otro a elegir. */
const POR_DEFECTO_2014: IdiomasOrigen = { fijos: ['Común'], elige: 1 };

/** Lo que el personaje necesita para saber sus idiomas. */
export type DatosIdiomas = Pick<Personaje, 'raza' | 'trasfondo' | 'clases' | 'idiomas'> & { habilidades?: (Pick<HabilidadPj, 'tipo' | 'modificadores'> & { nombre?: string })[] };

export interface Idiomas {
  /** Los que sabe: los fijos y los elegidos, sin repetir. */
  conocidos: string[];
  /** Los que le da lo que es (raza, trasfondo, clase), sin elegirlos. */
  fijos: string[];
  /** Los elegidos que no son fijos. */
  elegidos: string[];
  /** Cuántos le dan a elegir sus rasgos, y cuántos le faltan por elegir. */
  aElegir: number;
  faltan: number;
  /** De dónde sale cada elección, para explicarlo: «Raza: 1», «Explorador hábil: 2»… */
  origenes: { de: string; cuantos: number }[];
}

/** «Pícara» es Pícaro: la ficha puede llevar la clase en femenino. */
const nivelDe = (p: Pick<Personaje, 'clases'>, clase: string) => clasesDeRegla(p).find((c) => c.clase === clase || datosClase(c.clase) === datosClase(clase))?.nivel ?? 0;

/** Los idiomas de un personaje en su edición. */
export function idiomasDe(p: DatosIdiomas, edicion: Edicion): Idiomas {
  const fijos = new Set<string>();
  const origenes: { de: string; cuantos: number }[] = [];
  const elegir = (de: string, cuantos: number) => { if (cuantos > 0) origenes.push({ de, cuantos }); };
  if (edicion === '2024') {
    fijos.add('Común');
    elegir('Idiomas de todo personaje', 2);
  } else {
    const raza = (p.raza && IDIOMAS_RAZA[`2014|${p.raza}`]) || POR_DEFECTO_2014;
    raza.fijos.forEach((x) => fijos.add(x));
    elegir('Raza', raza.elige ?? 0);
    const tras = p.trasfondo ? IDIOMAS_TRASFONDO[`2014|${p.trasfondo}`] : undefined;
    tras?.fijos.forEach((x) => fijos.add(x));
    elegir('Trasfondo', tras?.elige ?? 0);
  }
  if (nivelDe(p, 'Druida') >= 1) fijos.add('Druídico');
  if (nivelDe(p, 'Pícaro') >= 1) {
    fijos.add('Jerga de ladrones');
    if (edicion === '2024') elegir('Jerga de ladrones (pícaro)', 1);
  }
  const explorador = nivelDe(p, 'Explorador');
  if (edicion === '2024' && explorador >= 2) elegir('Explorador hábil', 2);
  // Con Favored Foe (Tasha) no hay enemigos predilectos ni sus idiomas
  const nombres = new Set((p.habilidades ?? []).map((h) => h.nombre));
  const conFoe = nombres.has('Favored Foe') && !nombres.has('Favored Enemy');
  if (edicion === '2014' && explorador >= 1 && !conFoe) elegir('Enemigo predilecto', [1, 6, 14].filter((n) => explorador >= n).length);
  for (const c of p.clases) {
    const sub = c.subclaseId ? IDIOMAS_SUBCLASE[c.subclaseId] : undefined;
    if (!sub || c.nivel < sub.nivel) continue;
    sub.fijos?.forEach((x) => fijos.add(x));
    elegir(sub.rasgo, sub.elige ?? 0);
  }
  // Dotes y opciones: sus notas (las de la raza ya están en su fila de idiomasOrigen.ts)
  for (const h of p.habilidades ?? []) {
    // El idioma de cada enemigo predilecto ya va contado arriba, por niveles
    if (h.tipo === 'raza' || /enemigo predilecto: /i.test(h.nombre ?? '')) continue;
    for (const m of h.modificadores ?? []) if (m.objetivo === 'nota' && m.texto) idiomasFijosDeNota(m.texto).forEach((x) => fijos.add(x));
    const n = (h.modificadores ?? []).reduce((s, m) => s + (m.objetivo === 'nota' && m.texto ? idiomasDeNota(m.texto) : 0), 0);
    elegir('Dotes y rasgos', n);
  }
  const elegidos = [...new Set((p.idiomas ?? []).map((x) => x.trim()).filter((x) => x && !fijos.has(x)))];
  const aElegir = origenes.reduce((s, o) => s + o.cuantos, 0);
  return { conocidos: [...fijos, ...elegidos], fijos: [...fijos], elegidos, aElegir, faltan: Math.max(0, aElegir - elegidos.length), origenes };
}
