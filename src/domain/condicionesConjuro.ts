// Las condiciones que pone una forma de un conjuro (ModoConjuro.conjuro.condiciones) o un conjuro casero al fallar la
// salvación. Lo de los conjuros del compendio está en efectosConjuro.ts.

import type { Caracteristica } from './tipos';

export interface CondicionesDeConjuro {
  /** Los nombres de las condiciones tal como los usa la app (condiciones.ts). */
  condiciones: string[];
  /** [5e] «At the end of each of its turns, the target can make another … saving throw»: la misma CD y característica. */
  repiteAlFinal?: boolean;
}

/** La salvación que repite al final de sus turnos, para el detalle de la condición (turnos.ts la pide sola). */
export const salvacionRepetida = (c: CondicionesDeConjuro, car: Caracteristica, cd: number | null | undefined) =>
  (c.repiteAlFinal && cd != null ? { car, cd, cuando: 'fin' as const } : undefined);
