// Del inglés de bg3.wiki a los términos de la app. Son tablas y funciones puras que usa el scraper
// (scripts/scraper-bg3.ts) al generar los JSON; los efectos de dotes, razas y conjuros van revisados a mano en
// scripts/bg3/curado.ts.

import type { Caracteristica } from './tipos';

/** Hasta dónde lo hace la app sola: con «parcial» o «texto», parte del efecto solo se puede leer. */
export type Automatizacion = 'completa' | 'parcial' | 'texto';

export const CAR_INGLES: Record<string, Caracteristica> = {
  str: 'fue', dex: 'des', con: 'con', int: 'int', wis: 'sab', cha: 'car',
};

export const DANO_INGLES: Record<string, string> = {
  slashing: 'cortante', piercing: 'perforante', bludgeoning: 'contundente', fire: 'fuego', cold: 'frío', lightning: 'relámpago',
  thunder: 'trueno', acid: 'ácido', poison: 'veneno', necrotic: 'necrótico', radiant: 'radiante', force: 'fuerza', psychic: 'psíquico',
};

export const ESCUELA_INGLES: Record<string, string> = {
  abjuration: 'Abjuración', conjuration: 'Conjuración', divination: 'Adivinación', enchantment: 'Encantamiento', evocation: 'Evocación',
  illusion: 'Ilusión', necromancy: 'Nigromancia', transmutation: 'Transmutación',
};

export const CLASE_INGLES: Record<string, string> = {
  barbarian: 'Bárbaro', bard: 'Bardo', cleric: 'Clérigo', druid: 'Druida', fighter: 'Guerrero', monk: 'Monje', paladin: 'Paladín',
  ranger: 'Explorador', rogue: 'Pícaro', sorcerer: 'Hechicero', warlock: 'Brujo', wizard: 'Mago',
};

/** Lo que se ha podido aplicar frente a lo que queda en manos de la mesa. */
export const nivelAutomatizacion = (entendidas: number, sueltas: number): Automatizacion =>
  (!entendidas ? 'texto' : sueltas ? 'parcial' : 'completa');

/** «Action + Level 3 Spell Slot» → «Acción · Nivel 3». */
export function costeEnEspanol(s: string): string {
  const partes: string[] = [];
  if (/bonus action/i.test(s)) partes.push('Acción adicional');
  else if (/reaction/i.test(s)) partes.push('Reacción');
  else if (/\baction\b/i.test(s)) partes.push('Acción');
  const nivel = s.match(/level (\d)/i);
  if (nivel) partes.push(`Nivel ${nivel[1]}`);
  return partes.join(' · ');
}

/** Duración de un estado de la wiki: «Duration: 10 turns» → segundos de juego (6 s por turno). */
export function duracionDe(s: string): { tipo: 'tiempo'; segundos: number } | { tipo: 'descanso'; descanso: 'largo' } | { tipo: 'indefinida' } {
  const t = s.match(/(\d+)\s*turns?/i);
  if (t) return { tipo: 'tiempo', segundos: Number(t[1]) * 6 };
  if (/long rest/i.test(s)) return { tipo: 'descanso', descanso: 'largo' };
  return { tipo: 'indefinida' };
}
