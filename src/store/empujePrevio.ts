// La vista previa de un empuje (empuje.ts): mientras el ratón está sobre «Empujar 10 pies» en la tarjeta de un ataque,
// el tablero enseña por dónde iría la ficha y dónde acabaría, como BG3 antes de soltar el golpe. Es de este navegador.

import { useSyncExternalStore } from 'react';
import type { PlanEmpuje } from '../domain/empuje';

export interface EmpujePrevio { escenaId: string; plan: PlanEmpuje; ancho: number; alto: number }

let actual: EmpujePrevio | null = null;
const oyentes = new Set<() => void>();
const poner = (x: EmpujePrevio | null) => { actual = x; oyentes.forEach((f) => f()); };

export const verEmpuje = (x: EmpujePrevio) => poner(x);
/** Deja de enseñarlo, si sigue siendo el de esa ficha. */
export const dejarDeVerEmpuje = (fichaId?: string) => { if (actual && (!fichaId || actual.plan.fichaId === fichaId)) poner(null); };

const suscribir = (f: () => void) => { oyentes.add(f); return () => { oyentes.delete(f); }; };
const leer = () => actual;
export const useEmpujePrevio = (): EmpujePrevio | null => useSyncExternalStore(suscribir, leer, leer);
