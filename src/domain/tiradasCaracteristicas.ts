// Generar características tirando dados [5e]: se tiran 4d6, se descarta el más bajo y se suman los otros tres.
// Seis tiradas, una por característica; después se reparten. Todo puro: el generador es el de dados.ts (crypto) y se
// puede inyectar para las pruebas. Los números que se enseñan en pantalla son exactamente los que salen de aquí.

import { CARACTERISTICAS } from './catalogo';
import { azar } from './dados';
import type { Caracteristica } from './tipos';

/** Cuántas tiradas se pueden hacer: una por característica. */
export const MAX_TIRADAS = 6;

export interface Tirada4d6 {
  /** Los cuatro d6, en el orden en que salieron. */
  dados: number[];
  /** Índice del dado que se descarta (el más bajo; con empate, el primero). */
  descartado: number;
  /** La suma de los tres que quedan. */
  total: number;
}

/** Resuelve cuatro d6 ya tirados: descarta el más bajo y suma el resto. */
export function resolver4d6(dados: number[]): Tirada4d6 {
  if (dados.length !== 4 || dados.some((d) => !Number.isInteger(d) || d < 1 || d > 6)) throw new Error('Una tirada son cuatro dados de seis caras');
  const descartado = dados.reduce((m, d, i) => (d < dados[m] ? i : m), 0);
  return { dados, descartado, total: dados.reduce((s, d, i) => s + (i === descartado ? 0 : d), 0) };
}

export const tirar4d6 = (generar: (caras: number) => number = azar): Tirada4d6 => resolver4d6(Array.from({ length: 4 }, () => generar(6)));

/** Cada característica con el índice de la tirada que se le ha dado. */
export type Asignacion = Partial<Record<Caracteristica, number>>;

/** La asignación con una característica cambiada: darle una tirada ya usada la intercambia con quien la tenía. */
export function asignar(a: Asignacion, k: Caracteristica, tirada: number | null): Asignacion {
  const r: Asignacion = { ...a };
  if (tirada === null) { delete r[k]; return r; }
  const otra = CARACTERISTICAS.map(([c]) => c).find((c) => c !== k && r[c] === tirada);
  if (otra) { if (r[k] === undefined) delete r[otra]; else r[otra] = r[k]; }
  r[k] = tirada;
  return r;
}

/** Las puntuaciones resultantes; las características sin tirada se quedan en 10 hasta que se asignen. */
export function puntuacionesDeTiradas(tiradas: Tirada4d6[], a: Asignacion): Record<Caracteristica, number> {
  return Object.fromEntries(CARACTERISTICAS.map(([k]) => [k, a[k] !== undefined && tiradas[a[k]!] ? tiradas[a[k]!].total : 10])) as Record<Caracteristica, number>;
}

/** Qué falta para poder usar las tiradas: seis hechas y cada una en una característica distinta. */
export function faltaEnTiradas(tiradas: Tirada4d6[], a: Asignacion): string[] {
  if (tiradas.length < MAX_TIRADAS) return [`Tira los dados: ${tiradas.length} de ${MAX_TIRADAS} tiradas`];
  const usadas = CARACTERISTICAS.map(([k]) => a[k]).filter((x): x is number => x !== undefined);
  if (usadas.some((i) => !tiradas[i])) return ['Hay una característica con una tirada que no existe'];
  if (new Set(usadas).size !== usadas.length) return ['No se puede usar dos veces la misma tirada'];
  return usadas.length < MAX_TIRADAS ? [`Reparte las tiradas: ${MAX_TIRADAS - usadas.length === 1 ? 'falta una característica' : `faltan ${MAX_TIRADAS - usadas.length} características`}`] : [];
}

/** La suma de los resultados de todas las tiradas hechas, repartidas o no: algunas mesas fijan un mínimo o un máximo para aceptar el reparto. */
export const sumaTiradas = (tiradas: Tirada4d6[]): number => tiradas.reduce((s, t) => s + t.total, 0);

/** El estado inicial de la generación: sin tiradas y sin reparto, con las seis tiradas otra vez disponibles. */
export const TIRADAS_INICIALES: { tiradas: Tirada4d6[]; asignadas: Asignacion } = { tiradas: [], asignadas: {} };
