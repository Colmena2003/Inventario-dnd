// Los objetivos que tiene marcados este jugador (docs/vtt/ANALISIS.md, A2.8), como la diana de Roll20: actores del
// combate (personajes o criaturas). En el tablero se marcan con T sobre una ficha (Mayús + T añade otro, M-6). Sus
// ataques llevan el primero (la tarjeta lo compara con su CA) y el diálogo de aplicar el daño lo trae ya elegido. Es
// de este navegador y no se guarda: cada uno apunta a quien quiere. Con el cofre y el tablero en dos ventanas, lo marcado
// en una vale en la otra (ventanas.ts): se apunta en el mapa y se ataca desde la ficha.

import { useSyncExternalStore } from 'react';

let actuales: readonly string[] = [];
const oyentes = new Set<() => void>();
const avisar = () => oyentes.forEach((f) => f());
const fijar = (ids: readonly string[]) => {
  if (ids.length === actuales.length && ids.every((x, i) => x === actuales[i])) return;
  actuales = ids;
  avisar();
  mios.forEach((f) => f(ids));
};

/** Avisa de lo que se marca en esta ventana (para contárselo a la otra). */
const mios = new Set<(ids: readonly string[]) => void>();
export function alCambiarObjetivos(f: (ids: readonly string[]) => void) { mios.add(f); return () => { mios.delete(f); }; }
/** Lo marcado en la otra ventana: se copia sin volver a avisarla. */
export function ponerObjetivos(ids: readonly string[]) { actuales = ids; avisar(); }

/** El primero de los marcados (al que van los ataques de un solo objetivo). */
export const objetivoActual = (): string | null => actuales[0] ?? null;
export const objetivosActuales = (): readonly string[] => actuales;

/** Marca solo ese (null: ninguno). */
export function marcarObjetivo(id: string | null) { fijar(id ? [id] : []); }

/** Marca ese o, si ya lo estaba, lo quita. Con `mas`, lo añade a los que ya hay en vez de sustituirlos. */
export function alternarObjetivo(id: string, mas = false) {
  if (actuales.includes(id)) fijar(mas ? actuales.filter((x) => x !== id) : actuales.length > 1 ? [id] : []);
  else fijar(mas ? [...actuales, id].slice(-8) : [id]);
}

/** Quita los que ya no valen (otra escena, una criatura borrada). */
export function quedarseCon(validos: (id: string) => boolean) { fijar(actuales.filter(validos)); }

const suscribir = (f: () => void) => { oyentes.add(f); return () => { oyentes.delete(f); }; };

export function useObjetivo(): string | null {
  return useSyncExternalStore(suscribir, objetivoActual, objetivoActual);
}

export function useObjetivos(): readonly string[] {
  return useSyncExternalStore(suscribir, objetivosActuales, objetivosActuales);
}
