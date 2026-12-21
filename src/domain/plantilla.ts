// La plantilla del bestiario de una criatura de la mesa. Si un conjuro la ha convertido en otra (polimorfar.ts), la de
// esa otra: todo lo que lee su ficha (ataques, salvaciones, velocidad, defensas, reacciones) sigue igual sin saberlo.

import type { Criatura, Estado, Instancia } from './tipos';

/** La suya de siempre, transformada o no. */
export const plantillaPropia = (e: Pick<Estado, 'bestiario'>, i: Pick<Instancia, 'criaturaId'>): Criatura | undefined =>
  (i.criaturaId ? (e.bestiario ?? []).find((c) => c.id === i.criaturaId) : undefined);

type Ficha = NonNullable<Instancia['forma']>['ficha'];
/** Una por forma y plantilla: quien la compara por identidad (la hoja, React) ve siempre la misma. */
const hechas = new WeakMap<Ficha, { de: Criatura | undefined; c: Criatura }>();

export function plantillaDe(e: Pick<Estado, 'bestiario'>, i: Pick<Instancia, 'id' | 'criaturaId' | 'forma'>): Criatura | undefined {
  const propia = plantillaPropia(e, i);
  const f = i.forma?.ficha;
  if (!f) return propia;
  const ya = hechas.get(f);
  if (ya && ya.de === propia) return ya.c;
  const c: Criatura = {
    ...f, id: propia?.id ?? i.criaturaId ?? i.id, creada: propia?.creada ?? 0, actualizada: propia?.actualizada ?? 0, botin: propia?.botin ?? [],
    // Sigue siendo de los suyos: el bando es el de siempre
    ...(propia ? { actitud: propia.actitud } : {}),
  };
  hechas.set(f, { de: propia, c });
  return c;
}
