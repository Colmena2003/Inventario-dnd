// Las condiciones que pone un conjuro de concentración a quien falla su salvación, con lo que dice el reglamento
// (comprobado en el compendio, 2014 y 2024, texto en inglés): Inmovilizar persona deja Paralizado y repite la
// salvación al final de cada uno de sus turnos, etc. Va en una lista cerrada, no se adivina del texto: sacarlo del texto
// confunde lo que pasa con lo que se nombra de paso (Risa horrible: «fall prone, becoming incapacitated»).
//
// Lo que no está aquí sigue como antes: la marca «Bajo X» con su nota. Lo que tiene matices que la app no lleva se ha
// dejado fuera a propósito: Ceguera/Sordera (a elección de quien lo lanza), los castigos (van al impactar), Destierro
// (se va del plano), Dormir de 2024 (dos salvaciones), Asesino fantasmal (la salvación es por el daño) y Encantar
// persona o monstruo (no son de concentración).

import type { Caracteristica } from './tipos';

export interface CondicionesDeConjuro {
  /** Los nombres de las condiciones tal como los usa la app (condiciones.ts). */
  condiciones: string[];
  /** [5e] «At the end of each of its turns, the target can make another … saving throw»: la misma CD y característica. */
  repiteAlFinal?: boolean;
}

const TABLA: Record<string, CondicionesDeConjuro> = {
  'hold person': { condiciones: ['Paralizado'], repiteAlFinal: true },
  'hold monster': { condiciones: ['Paralizado'], repiteAlFinal: true },
  'cause fear': { condiciones: ['Asustado'], repiteAlFinal: true },
  'crown of madness': { condiciones: ['Hechizado'], repiteAlFinal: true },
  // «Fall prone, becoming incapacitated» (2014) / «the Prone and Incapacitated conditions» (2024); también repite al
  // recibir daño, que la app no lleva sola
  "tasha's hideous laughter": { condiciones: ['Derribado', 'Incapacitado'], repiteAlFinal: true },
  'hideous laughter': { condiciones: ['Derribado', 'Incapacitado'], repiteAlFinal: true },
  'hypnotic pattern': { condiciones: ['Hechizado', 'Incapacitado'] },
  fear: { condiciones: ['Asustado'] },
  'dominate person': { condiciones: ['Hechizado'] },
  'dominate beast': { condiciones: ['Hechizado'] },
  'dominate monster': { condiciones: ['Hechizado'] },
  // Se libra con una prueba de Fuerza como acción, no con una salvación al final del turno
  entangle: { condiciones: ['Apresado'] },
};

/** Las condiciones de un conjuro por su nombre (el del compendio, en inglés), o null si no está en la lista. */
export function condicionesDeConjuro(nombre: string): CondicionesDeConjuro | null {
  return TABLA[nombre.trim().toLowerCase().replace(/[’`]/g, "'")] ?? null;
}

/** La salvación que repite al final de sus turnos, para el detalle de la condición (turnos.ts la pide sola). */
export const salvacionRepetida = (c: CondicionesDeConjuro, car: Caracteristica, cd: number | null | undefined) =>
  (c.repiteAlFinal && cd != null ? { car, cd, cuando: 'fin' as const } : undefined);
