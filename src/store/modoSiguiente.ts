// El modo que el jugador elige para su siguiente tirada de d20 (el selector de la barra del registro): normal,
// ventaja o desventaja, por encima de lo que diga el arma, el rasgo o la hoja. Vale para una sola tirada y no
// cambia nada guardado; es de este navegador, como la mano que tira los dados.

import { useSyncExternalStore } from 'react';
import type { Modo } from '../domain/dados';

export type ModoElegido = Modo | 'normal' | null;

let actual: ModoElegido = null;
const oyentes = new Set<() => void>();
const avisar = () => oyentes.forEach((f) => f());

export const modoSiguiente = () => actual;

export function elegirModoSiguiente(m: ModoElegido) {
  if (m === actual) return;
  actual = m;
  avisar();
}

/** Lo gasta una tirada de d20: devuelve el modo elegido (o null) y vuelve a «sin elegir». */
export function gastarModoSiguiente(): ModoElegido {
  const m = actual;
  if (m) { actual = null; avisar(); }
  return m;
}

export function useModoSiguiente(): ModoElegido {
  return useSyncExternalStore((f) => { oyentes.add(f); return () => { oyentes.delete(f); }; }, modoSiguiente, modoSiguiente);
}
