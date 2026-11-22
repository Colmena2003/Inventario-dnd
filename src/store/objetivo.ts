// El objetivo que tiene marcado este jugador (docs/vtt/ANALISIS.md, A2.8), como la diana de Roll20: un actor del
// combate (personaje o criatura). Sus ataques lo llevan (la tarjeta lo compara con su CA) y el diálogo de aplicar el
// daño lo trae ya elegido. Es de este navegador y no se guarda: cada uno apunta a quien quiere.

import { useSyncExternalStore } from 'react';

let actual: string | null = null;
const oyentes = new Set<() => void>();
const avisar = () => oyentes.forEach((f) => f());

export const objetivoActual = () => actual;

export function marcarObjetivo(id: string | null) {
  if (id === actual) return;
  actual = id;
  avisar();
}

/** Marca ese, o lo desmarca si ya lo estaba. */
export const alternarObjetivo = (id: string) => marcarObjetivo(actual === id ? null : id);

export function useObjetivo(): string | null {
  return useSyncExternalStore((f) => { oyentes.add(f); return () => { oyentes.delete(f); }; }, objetivoActual, objetivoActual);
}
