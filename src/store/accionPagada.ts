// La acción común que paga un rasgo (Shield Master de 2014: Empujar; Spell Subterfuge: Esconderse). La barra del actor se apunta
// aquí (mesa/MovimientoBarra.tsx) y la abre en cuanto se usa el rasgo; fuera del tablero no hay barra y no hace nada.

import type { AccionPagada } from '../domain/tipos';

let quienes: { actorId: string; f: (p: AccionPagada) => void }[] = [];

export function ponerAccionPagada(actorId: string, f: (p: AccionPagada) => void): () => void {
  const mia = { actorId, f };
  quienes = [...quienes, mia];
  return () => { quienes = quienes.filter((x) => x !== mia); };
}

export const pedirAccionPagada = (actorId: string, p: AccionPagada | undefined) => { if (p) quienes.find((x) => x.actorId === actorId)?.f(p); };
