// Personalización del origen de Tasha [5e 2014]: en lugar de los bonos de característica fijos de su raza, el jugador
// pone un +2 y un +1 en dos características distintas, o un +1 en tres distintas. Es una regla opcional del manual de
// Tasha que se activa por personaje. En 2024 no hace falta: allí la mejora de características la da el trasfondo
// (que ya se reparte a gusto), así que no se aplica nada dos veces. Puro.

import type { EntradaRaza } from './compendio';
import type { Edicion } from './ediciones';
import type { Caracteristica, Modificador } from './tipos';

export type BonosTasha = Partial<Record<Caracteristica, number>>;

/** Los dos repartos que permite la regla, de mayor a menor. */
export const MODOS_TASHA: number[][] = [[2, 1], [1, 1, 1]];

const esCar = (m: Modificador) => m.objetivo.startsWith('car:') && !!m.valor;

/** Los bonos de característica fijos que da la raza del manual. */
export const bonosOriginales = (raza: EntradaRaza): Modificador[] => raza.modificadores.filter(esCar);

/** Una raza que ya trae su propio reparto totalmente libre (humano variante, linaje a medida): Tasha no le cambia nada. */
const yaEsLibre = (raza: EntradaRaza): boolean => !!raza.eleccion && raza.eleccion.opciones.length === 6 && bonosOriginales(raza).length === 0;

/** Si la regla cambia algo en esta raza: solo en 2014 (en 2024 los aumentos los da el trasfondo). Sirve también para las razas de
 * Monstruos del Multiverso, que no traen aumentos fijos y se apoyan en esta regla. */
export const tashaAplica = (edicion: Edicion | undefined, raza: EntradaRaza | undefined): boolean => edicion === '2014' && !!raza && !yaEsLibre(raza);

const valores = (b: BonosTasha) => Object.values(b).filter((n): n is number => !!n).sort((x, y) => y - x);

/** Si esos valores caben en alguno de los repartos (sin pasarse de lo permitido, aunque aún falte alguno). */
export function cabeTasha(b: BonosTasha): boolean {
  const v = valores(b);
  return MODOS_TASHA.some((modo) => v.length <= modo.length && v.every((n, i) => n === modo[i]));
}

/** Pone `valor` (0 la quita) en una característica; devuelve null si con eso se pasaría de lo permitido. */
export function ponerTasha(b: BonosTasha, k: Caracteristica, valor: number): BonosTasha | null {
  const r: BonosTasha = { ...b };
  if (valor) r[k] = valor; else delete r[k];
  return cabeTasha(r) ? r : null;
}

/** Por qué el reparto no vale todavía, o null si está completo. */
export function motivoTasha(b: BonosTasha | undefined): string | null {
  const v = valores(b ?? {});
  if (MODOS_TASHA.some((modo) => v.length === modo.length && v.every((n, i) => n === modo[i]))) return null;
  return 'Reparte tus bonos de característica: +2 y +1 en dos distintas, o +1 en tres distintas';
}

/** La raza con los bonos de Tasha en lugar de los suyos (y sin su reparto libre, que la regla sustituye). */
export function conBonosTasha(raza: EntradaRaza, bonos: BonosTasha): EntradaRaza {
  const propios: Modificador[] = (Object.entries(bonos) as [Caracteristica, number][])
    .filter(([, n]) => n > 0)
    .map(([k, n]) => ({ objetivo: `car:${k}` as Modificador['objetivo'], valor: n, hasta: 20 }));
  return { ...raza, modificadores: [...raza.modificadores.filter((m) => !esCar(m)), ...propios], eleccion: undefined };
}
