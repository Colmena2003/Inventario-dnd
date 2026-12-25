// La plantilla del bestiario de una criatura de la mesa. Si un conjuro la ha convertido en otra (polimorfar.ts), la de
// esa otra: todo lo que lee su ficha (ataques, salvaciones, velocidad, defensas, reacciones) sigue igual sin saberlo.

import type { Criatura, Estado, Instancia } from './tipos';

/** La suya de siempre, transformada o no. */
export const plantillaPropia = (e: Pick<Estado, 'bestiario'>, i: Pick<Instancia, 'criaturaId'>): Criatura | undefined => {
  const c = i.criaturaId ? (e.bestiario ?? []).find((x) => x.id === i.criaturaId) : undefined;
  return c && conAcciones(c);
};

/**
 * Lo que 5etools apunta como rasgo y se hace gastando la acción o la adicional: «The imp casts Invisibility on itself» (2024),
 * «As a bonus action, the dragon can magically turn invisible». Como rasgo, no había forma de usarlo.
 */
const SE_USA = /^(?:the [\w' -]+ casts invisibility on itself|as a bonus action, the [\w' -]+ can magically turn invisible)\b/i;
const conUsables = new WeakMap<Criatura, Criatura>();
function conAcciones(c: Criatura): Criatura {
  const es = (h: Criatura['habilidades'][number]) => h.tipo === 'rasgo' && SE_USA.test(h.descripcion ?? '');
  if (!c.habilidades?.some(es)) return c;
  const ya = conUsables.get(c);
  if (ya) return ya;
  const r: Criatura = { ...c, habilidades: c.habilidades.map((h) => (es(h) ? { ...h, tipo: 'accion' as const, gasto: /^as a bonus action/i.test(h.descripcion!) ? 'adicional' as const : 'accion' as const } : h)) };
  conUsables.set(c, r);
  return r;
}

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
