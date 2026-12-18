// Comparar textos sin fijarse en mayúsculas ni acentos («Salvación» = «salvacion»). Antes estaba copiado en ocho
// archivos (auditoría, «Reglas colgadas de textos y lógica duplicada»). Puro y sin imports de código, para que lo use
// cualquiera.

import type { Caracteristica } from './tipos';

/** En minúsculas y sin acentos (sin quitar los espacios de los bordes). */
export const sinAcentos = (s: string): string => s.toLocaleLowerCase('es').normalize('NFD').replace(/\p{M}/gu, '');

/** En minúsculas, sin acentos y sin espacios en los bordes. */
export const norm = (s: string): string => sinAcentos(s).trim();

/**
 * Característica por su nombre o abreviatura, en español o en inglés («Sabiduría», «sab», «Wisdom», «wis»), ya pasado
 * por `norm`. Antes había tres tablas parecidas (actor.ts, monstruo.ts y maniobras.ts).
 */
export const CARACTERISTICA_DE_NOMBRE: Readonly<Record<string, Caracteristica>> = {
  fue: 'fue', fuerza: 'fue', str: 'fue', strength: 'fue', des: 'des', destreza: 'des', dex: 'des', dexterity: 'des',
  con: 'con', constitucion: 'con', constitution: 'con', int: 'int', inteligencia: 'int', intelligence: 'int',
  sab: 'sab', sabiduria: 'sab', wis: 'sab', wisdom: 'sab', car: 'car', carisma: 'car', cha: 'car', charisma: 'car',
};
