// Conjuros y espacios que dan los objetos. No se copian a la ficha: se calculan con los objetos que hacen efecto
// ahora (efectos.ts, `activosDe`), así que equiparlo, sintonizarlo, darlo o perderlo los pone y los quita solos, y nadie
// tiene que escribir en la ficha de otro al pasarle un objeto. Lo único que se guarda son los lanzamientos gratis
// gastados, en el propio objeto (`usosConjuros`), que vuelven con su descanso. Puro.

import { accionesActivas } from './accionesActivas';
import { conjurosDeCirculo } from './circulosDruida';
import { activosDe } from './efectos';
import { consumible, deIdConsumible } from './consumibles';
import { edicionPj } from './ediciones';
import { habilidadesDeObjetos, rasgoHabilidadObjeto } from './habilidadesObjeto';
import type { ConjuroDeObjeto, Estado, HabilidadPj, Objeto, Personaje } from './tipos';

const PREFIJO = 'obj:';

/** El id del rasgo que pinta en la ficha el conjuro `i` de un objeto. */
export const idConjuroObjeto = (objetoId: string, i: number) => `${PREFIJO}${objetoId}:${i}`;

/** Si ese id es de un conjuro de objeto, de qué objeto y cuál; si no, null. */
export function deIdConjuroObjeto(id: string): { objetoId: string; i: number } | null {
  if (!id.startsWith(PREFIJO)) return null;
  const resto = id.slice(PREFIJO.length);
  const k = resto.lastIndexOf(':');
  const i = Number(resto.slice(k + 1));
  return k > 0 && Number.isInteger(i) ? { objetoId: resto.slice(0, k), i } : null;
}

const recargaDe = (g: NonNullable<ConjuroDeObjeto['gratis']>) => (g.descanso === 'corto' ? 'Descanso corto' : 'Descanso largo');

/** El rasgo de ficha de un conjuro que enseña un objeto: siempre preparado, con sus lanzamientos gratis si los da. */
export function rasgoDeConjuroObjeto(o: Objeto, i: number): HabilidadPj | null {
  const c = o.conjuros?.[i];
  if (!c || c.modo !== 'aprender' || !c.hechizo?.conjuro) return null;
  const { preparado: _p, usos: _u, usosMax: _m, recarga: _r, usosGratis: _g, ...h } = c.hechizo;
  const nivel = h.conjuro!.nivel;
  const usosMax = c.gratis && c.gratis.usos > 0 && nivel > 0 ? Math.floor(c.gratis.usos) : 0;
  const gastados = o.usosConjuros?.[String(i)] ?? 0;
  return {
    ...h, id: idConjuroObjeto(o.id, i), tipo: 'conjuro', origen: `objeto:${o.id}`, fuente: { tipo: 'objeto', nombre: o.nombre },
    ...(nivel > 0 ? { preparado: true } : {}),
    ...(usosMax ? { usosMax, usos: Math.max(0, usosMax - gastados), recarga: recargaDe(c.gratis!), usosGratis: true } : {}),
  };
}

/** Los conjuros que le enseñan sus objetos activos, como rasgos de ficha (no están en `p.habilidades`), y los de la forma que lleva (la Flecha luminosa). */
export function conjurosDeObjetos(e: Pick<Estado, 'objetos'>, p: Pick<Personaje, 'id'> & Partial<Pick<Personaje, 'efectos' | 'clases'>>): HabilidadPj[] {
  return [...conjurosDeCirculo(p), ...activosDe(e as Estado, p.id).flatMap((o) => (o.conjuros ?? []).map((_, i) => rasgoDeConjuroObjeto(o, i)).filter((h): h is HabilidadPj => !!h))];
}

/** Los conjuros que sus objetos activos suman a la lista que puede elegir, con el objeto que lo da. */
export function listaDeObjetos(e: Pick<Estado, 'objetos'>, p: Pick<Personaje, 'id'>): { hechizo: HabilidadPj; objeto: string }[] {
  return activosDe(e as Estado, p.id).flatMap((o) => (o.conjuros ?? []).filter((c) => c.modo === 'lista' && c.hechizo?.conjuro).map((c) => ({ hechizo: c.hechizo, objeto: o.nombre })));
}

/** Espacios de más por nivel (índice 0 = nivel 1) que le dan sus objetos activos. */
export function espaciosDeObjetos(e: Pick<Estado, 'objetos'>, p: Pick<Personaje, 'id'>): number[] {
  const r: number[] = [];
  for (const o of activosDe(e as Estado, p.id)) {
    (o.espaciosExtra ?? []).forEach((n, i) => { if (n > 0) r[i] = (r[i] ?? 0) + Math.floor(n); });
  }
  return Array.from(r, (n) => n ?? 0);
}

/** Los rasgos de conjuro del personaje: los suyos y los que le enseñan sus objetos. */
export const conjurosConObjetos = (e: Pick<Estado, 'objetos'>, p: Personaje): HabilidadPj[] => [...(p.habilidades ?? []), ...conjurosDeObjetos(e, p)];

/** Todo lo que puede usar: los rasgos de su ficha, los conjuros que le enseñan sus objetos y lo que hacen. */
export const rasgosConObjetos = (e: Pick<Estado, 'objetos'>, p: Personaje): HabilidadPj[] => [...conjurosConObjetos(e, p), ...habilidadesDeObjetos(e, p)];

/** Un rasgo del personaje por su id, también si es el conjuro o una habilidad de un objeto. */
export function rasgoDe(e: Pick<Estado, 'objetos'>, p: Personaje, id: string): HabilidadPj | undefined {
  const propio = p.habilidades?.find((h) => h.id === id);
  if (propio) return propio;
  const activa = accionesActivas(p).find((h) => h.id === id);
  if (activa) return activa;
  const deCirculo = conjurosDeCirculo(p).find((h) => h.id === id);
  if (deCirculo) return deCirculo;
  if (deIdConsumible(id)) return consumible(e, p, id, edicionPj(e as Estado, p));
  const deObjeto = rasgoHabilidadObjeto(e, p.id, id);
  if (deObjeto) return deObjeto;
  const ref = deIdConjuroObjeto(id);
  if (!ref) return undefined;
  const o = activosDe(e as Estado, p.id).find((x) => x.id === ref.objetoId);
  return (o && rasgoDeConjuroObjeto(o, ref.i)) ?? undefined;
}

/** Gasta (+1) o devuelve (−1) un lanzamiento gratis del conjuro de un objeto. Lanza un error si no quedan. */
export function gastarGratisObjeto(e: Estado, rasgoId: string, delta: 1 | -1): Estado {
  const ref = deIdConjuroObjeto(rasgoId);
  const o = ref && e.objetos.find((x) => x.id === ref.objetoId);
  const c = ref && o?.conjuros?.[ref.i];
  if (!ref || !o || !c?.gratis) throw new Error('Ese objeto ya no da ese conjuro');
  const k = String(ref.i);
  const nuevo = (o.usosConjuros?.[k] ?? 0) + delta;
  if (nuevo > c.gratis.usos) throw new Error(`${c.hechizo.nombre}: no quedan usos gratis del objeto`);
  const usos = { ...(o.usosConjuros ?? {}), [k]: Math.max(0, nuevo) };
  return { ...e, objetos: e.objetos.map((x) => (x.id === o.id ? { ...x, usosConjuros: usos } : x)) };
}

/** Lo que vuelve con ese descanso: los objetos con lanzamientos gratis gastados y los índices de sus conjuros. */
export function recargaGratisObjetos(e: Pick<Estado, 'objetos'>, ids: string[], descanso: 'corto' | 'largo'): { objetoId: string; indices: number[]; textos: string[] }[] {
  const r: { objetoId: string; indices: number[]; textos: string[] }[] = [];
  for (const o of e.objetos) {
    if (o.propietario.tipo !== 'personaje' || !ids.includes(o.propietario.id) || !o.usosConjuros) continue;
    const indices: number[] = [];
    const textos: string[] = [];
    (o.conjuros ?? []).forEach((c, i) => {
      if (!c.gratis || !(o.usosConjuros?.[String(i)] ?? 0)) return;
      // El corto recupera lo que vuelve con un corto; el largo, todo
      if (descanso === 'corto' && c.gratis.descanso !== 'corto') return;
      indices.push(i);
      textos.push(`${o.nombre}: ${c.hechizo.nombre}`);
    });
    if (indices.length) r.push({ objetoId: o.id, indices, textos });
  }
  return r;
}

/** Devuelve los lanzamientos gratis de esos conjuros de objeto. */
export function aplicarRecargaGratis(e: Estado, plan: { objetoId: string; indices: number[] }[]): Estado {
  if (!plan.length) return e;
  return {
    ...e,
    objetos: e.objetos.map((o) => {
      const x = plan.find((y) => y.objetoId === o.id);
      if (!x || !o.usosConjuros) return o;
      const usos = { ...o.usosConjuros };
      for (const i of x.indices) delete usos[String(i)];
      if (Object.keys(usos).length) return { ...o, usosConjuros: usos };
      const { usosConjuros: _u, ...resto } = o;
      return resto;
    }),
  };
}
