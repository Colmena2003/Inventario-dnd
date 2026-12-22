// Las piezas con las que se escriben las reglas de los rasgos (efectosRasgo.ts, efectosOrigen.ts): notas, ventajas, cuánto
// dura cada cosa y las dos formas más comunes, un estado propio y una marca en un enemigo.

import type { Parche } from './efectosRasgo';
import type { Caracteristica, Duracion, Modificador, ObjetivoMod, Personaje, PlantillaEfecto } from './tipos';

export const nota = (texto: string): Modificador => ({ objetivo: 'nota', texto });
export const ventaja = (texto: string, ...aplicaA: ObjetivoMod[]): Modificador => ({ objetivo: 'ventaja', texto, aplicaA });
export const desventaja = (texto: string, ...aplicaA: ObjetivoMod[]): Modificador => ({ objetivo: 'desventaja', texto, aplicaA });
export const tiempo = (segundos: number): Duracion => ({ tipo: 'tiempo', segundos });
/** Hasta el final de este mismo turno: un turno que no es el de ahora hace que acabe en el primer final que llegue (turnos.ts). */
export const ESTE_TURNO: Duracion = { tipo: 'turno', momento: 'fin', enTurno: -1 };
export const hastaTurno = (momento: 'inicio' | 'fin', de?: string): Duracion => ({ tipo: 'turno', momento, ...(de ? { de } : {}) });
export const efecto = (nombre: string, duracion: Duracion, modificadores: Modificador[], mas: Partial<PlantillaEfecto> = {}): PlantillaEfecto => ({ nombre, duracion, modificadores, ...mas });
/** «Mínimo +1». */
export const alMenos1 = (n: number) => Math.max(1, n);
export const conSuma = (dado: string, n: number) => `${dado}${n ? `${n > 0 ? '+' : ''}${n}` : ''}`;
export const salvaciones = (...cars: Caracteristica[]): ObjetivoMod[] => cars.map((c) => `salv:${c}` as const);

/** Un estado propio: se enciende con un clic y se termina con otro. */
export const estado = (nombre: string, lema: string, duracion: Duracion, mods: Modificador[], mas: Partial<Parche> = {}): Parche =>
  ({ lema, objetivos: 'yo', efecto: efecto(nombre, duracion, mods), cambio: lema, ...mas });

/** Una marca en un enemigo, sin salvación. */
export const marca = (lema: string, ef: PlantillaEfecto, mas: Partial<Parche> = {}): Parche => ({ lema, objetivos: 'enemigo', marca: true, efecto: ef, unico: true, ...mas });

export function primero(p: Personaje) { return p.nombre.trim().split(/\s+/)[0]; }
/** Un dado para cambiar una tirada: se tira y la mesa lo suma. */
export function dado(formula: string, etiqueta: string): Parche { return { lema: `${formula}: ${etiqueta.toLowerCase()}`, objetivos: 'yo', dados: formula, tipoDados: 'otra', etiqueta }; }
