// La plantilla del bestiario de una criatura de la mesa. Si un conjuro la ha convertido en otra (polimorfar.ts), la de
// esa otra: todo lo que lee su ficha (ataques, salvaciones, velocidad, defensas, reacciones) sigue igual sin saberlo.

import { opcionesDeAccion } from './accionTexto';
import { esMultiataque } from './multiataque';
import type { Criatura, Estado, HabilidadCriatura, Instancia } from './tipos';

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
/** Los rayos del contemplador, el rugido de la androesfinge (2014): cada opción, su acción, como ya vienen las de 2024. */
function separar(h: HabilidadCriatura): HabilidadCriatura[] {
  const o = opcionesDeAccion(h.descripcion);
  const cerca = /each creature (within \d+ feet)/i.exec(h.descripcion ?? '')?.[1];
  return o.map((x, n) => ({
    ...h, id: `${h.id}:${n + 1}`, nombre: `${h.nombre}: ${x.nombre}`, descripcion: cerca ? x.texto.replace(/^Each creature\b(?! within)/i, `Each creature ${cerca}`) : x.texto,
    // «Each time it roars before finishing a long rest, the effect is different»: una vez cada uno
    ...(h.usosMax === o.length ? { usosMax: 1 } : {}),
  }));
}
/** «Shoots three of the following magical eye rays»: su Ataque múltiple, dicho como en 2024. */
function rayos(c: Criatura): HabilidadCriatura[] {
  const h = c.habilidades.find((x) => x.tipo === 'accion' && !x.ataque && /shoots (?:up to )?(?:two|three) of the following/i.test(x.descripcion ?? ''));
  if (!h || c.habilidades.some(esMultiataque)) return [];
  const n = /shoots (?:up to )?(two|three)/i.exec(h.descripcion!)![1].toLowerCase();
  return [{ id: `${h.id}:multi`, tipo: 'rasgo', nombre: 'Multiattack', descripcion: `The creature uses ${h.nombre} ${n === 'two' ? 'twice' : 'three times'}.`, automatizacion: 'texto' }];
}

/** «Aliento de fuego (Recarga 5-6)», «Grito (1/día)» escrito en el nombre y sin su campo: es la recarga o los usos. */
const EN_NOMBRE = /\((?:recharge|recarga) (\d)(?:\s*[-–]\s*(\d))?\)|\((\d)\s*\/\s*(?:day|d[ií]a)\)/i;
function conUsosDelNombre(h: HabilidadCriatura): HabilidadCriatura {
  const m = h.recarga || h.usosMax || h.tipo === 'rasgo' ? null : EN_NOMBRE.exec(h.nombre ?? '');
  return !m ? h : m[3] ? { ...h, usosMax: Number(m[3]) } : { ...h, recarga: m[2] ? `${m[1]}-${m[2]}` : m[1] };
}

const conUsables = new WeakMap<Criatura, Criatura>();
function conAcciones(c: Criatura): Criatura {
  const ya = conUsables.get(c);
  if (ya) return ya;
  const es = (h: HabilidadCriatura) => h.tipo === 'rasgo' && SE_USA.test(h.descripcion ?? '');
  const opciones = (h: HabilidadCriatura) => (h.tipo === 'accion' && !h.ataque ? separar(h) : []);
  if (!c.habilidades?.some((h) => es(h) || opciones(h).length || conUsosDelNombre(h) !== h)) return c;
  const r: Criatura = { ...c, habilidades: [...rayos(c), ...c.habilidades.flatMap((h) => {
    if (es(h)) return [{ ...h, tipo: 'accion' as const, gasto: /^as a bonus action/i.test(h.descripcion!) ? 'adicional' as const : 'accion' as const }];
    const o = opciones(h);
    return o.length ? o : [conUsosDelNombre(h)];
  })] };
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
