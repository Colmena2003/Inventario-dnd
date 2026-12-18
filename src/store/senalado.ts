// El actor que se tiene debajo del ratón en la Mesa, para unir las listas con el mapa: al pasar por un retrato (la cinta
// de iniciativa, el Grupo) se ilumina su ficha y, al pasar por una ficha, su retrato. Es de este navegador.

import { useSyncExternalStore } from 'react';

export interface Senalado { actorId: string; /** Dónde está el ratón: sobre su ficha o sobre un retrato. */ en: 'mapa' | 'lista' }

let actual: Senalado | null = null;
const oyentes = new Set<() => void>();
const poner = (x: Senalado | null) => { actual = x; oyentes.forEach((f) => f()); };

export const senalar = (actorId: string, en: Senalado['en']) => { if (actual?.actorId !== actorId || actual.en !== en) poner({ actorId, en }); };
/** Deja de señalar, si sigue siendo ese (al pasar de uno a otro, el nuevo puede llegar antes que la salida del viejo). */
export const dejarDeSenalar = (actorId: string) => { if (actual?.actorId === actorId) poner(null); };

const suscribir = (f: () => void) => { oyentes.add(f); return () => { oyentes.delete(f); }; };
const leer = () => actual;
export const useSenalado = (): Senalado | null => useSyncExternalStore(suscribir, leer, leer);

/** Para un retrato de una lista: señala a su actor mientras el ratón está encima. */
export const propsSenalar = (actorId: string) => ({
  onPointerOver: () => senalar(actorId, 'lista'),
  onPointerOut: () => dejarDeSenalar(actorId),
});
