// Antes de pasar el turno: si a quien actúa le queda una salvación de las que se repiten al acabarlo, la primera vez avisa y no
// pasa; la segunda, pasa sin tirarla. Lo usan la barra, la iniciativa y el atajo Intro.

import { salvacionesAlAcabar } from '../../domain/combateMesa';
import type { Estado } from '../../domain/tipos';

let avisado: string | undefined;

/** ¿Se puede pasar ya? Si no, lo dice. */
export function puedePasarYa(e: Estado, avisar: (texto: string, error?: boolean) => void): boolean {
  const faltan = salvacionesAlAcabar(e), turno = `${e.encuentro?.turno}·${e.encuentro?.turnoDesde}`;
  if (!faltan.length || avisado === turno) return true;
  avisado = turno;
  avisar(`Queda tirar la salvación de ${faltan.join(' y la de ')}. Vuelve a pulsar para pasar sin tirarla`, true);
  return false;
}
