// A quién lleva el Máster en la barra de mano: la ficha que ha elegido en el mapa (clic), dentro y fuera de combate. Vale
// para el turno en el que se eligió: al pasar el turno, la barra vuelve sola a quien actúa. Es de este navegador.

import { useSyncExternalStore } from 'react';

export interface EnMano { actorId: string; /** De quién era el turno al elegirla (null: sin combate). */ turno: string | null }

let actual: EnMano | null = null;
const oyentes = new Set<() => void>();

export function llevarEnMano(x: EnMano | null) {
  if (x?.actorId === actual?.actorId && x?.turno === actual?.turno) return;
  actual = x;
  oyentes.forEach((f) => f());
}

/** A quién enseña la barra del Máster: la ficha elegida en este turno o, si no, quien actúa. */
export const actorDeBarra = (x: EnMano | null, turno: string | null): string | null => (x && x.turno === turno ? x.actorId : turno);

const suscribir = (f: () => void) => { oyentes.add(f); return () => { oyentes.delete(f); }; };
export const enManoActual = (): EnMano | null => actual;
export const useEnMano = (): EnMano | null => useSyncExternalStore(suscribir, enManoActual, enManoActual);
