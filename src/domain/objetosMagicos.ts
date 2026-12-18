// Los objetos mágicos del compendio que se aplican a un arma, armadura o munición cualquiera («+1 Weapon», Flame
// Tongue): la ficha trae sus `bases` y aquí se junta con la elegida. Sale una entrada normal, con los números de la
// base y la magia encima, que ya sirve para el inventario, la biblioteca, los cofres y las tiendas. Puro.

import type { EntradaCompendio, EntradaObjeto } from './compendio';
import type { Edicion } from './ediciones';
import { sinAcentos } from './texto';

/** Las fichas base de una variante, en el orden del compendio. Vacío si el objeto ya está completo. */
export function basesDeMagico(x: EntradaObjeto, compendio: readonly EntradaCompendio[]): EntradaObjeto[] {
  if (!x.bases?.length) return [];
  const ids = new Set(x.bases);
  return compendio.filter((y): y is EntradaObjeto => y.categoria === 'objeto' && ids.has(y.id));
}

/** «Arrows (20)» → { uno: «Arrow», n: 20 }: la munición mágica se cuenta de una en una. */
function suelta(nombre: string): { uno: string; n: number } {
  const m = nombre.match(/^(.+?)s? \((\d+)\)$/);
  return m ? { uno: m[1], n: Number(m[2]) } : { uno: nombre, n: 1 };
}

/** Cómo se llama ya con su base: «+1 Longsword», «Flame Tongue Rapier», «Plate Armor of Fire Resistance». */
export function nombreConBase(x: EntradaObjeto, base: EntradaObjeto): string {
  const { antes = '', despues = '', quita } = x.forma ?? {};
  const { uno } = suelta(base.nombre);
  return `${antes}${quita ? uno.replace(quita, '') : uno}${despues}`.trim().slice(0, 80);
}

/** El objeto mágico hecho sobre esa base. */
export function conBase(x: EntradaObjeto, base: EntradaObjeto): EntradaObjeto {
  const { bases: _b, forma: _f, ...resto } = x;
  const nombre = nombreConBase(x, base);
  const { n } = suelta(base.nombre);
  // Lo que la magia no toca lo pone la base; el precio se suma
  const { pesoKg: _p, valorPo, icono: _i, tipo: _t, categoria: _c, ...magia } = x.objeto;
  const b = base.objeto;
  // Un «+1» se ve como su arma o su armadura (su dibujo es el de un martillo cualquiera); Flame Tongue, con el suyo
  const icono = /\+\d/.test(x.nombre) ? base.iconoUrl ?? x.iconoUrl : x.iconoUrl ?? base.iconoUrl;
  return {
    ...resto, id: `${x.id}:${base.id}`, nombre, clase: base.clase,
    ...(icono ? { iconoUrl: icono } : {}),
    ...(base.maestria ? { maestria: base.maestria } : {}),
    objeto: {
      ...b, ...magia, nombre,
      pesoKg: n > 1 ? Math.round((b.pesoKg / n) * 1000) / 1000 : b.pesoKg,
      valorPo: Math.round((valorPo + b.valorPo / n) * 100) / 100,
      ...(base.clase === 'arma' ? { armaBase: base.nombre } : {}),
    },
  };
}

/** Un objeto encontrado por su nombre: el de la lista o, si va sobre otro («+1 Longsword»), con la base ya elegida. */
export interface ObjetoHallado { x: EntradaObjeto; base?: EntradaObjeto; nombre: string }

const hechas = new WeakMap<readonly EntradaCompendio[], (ObjetoHallado & { q: string })[]>();

/** Todas las combinaciones de objeto mágico y base, con su nombre: se calculan una vez por compendio. */
function combinaciones(compendio: readonly EntradaCompendio[]) {
  let l = hechas.get(compendio);
  if (!l) {
    const porId = new Map(compendio.map((x) => [x.id, x]));
    l = compendio.flatMap((x) => (x.categoria !== 'magico' || !x.bases?.length ? [] : x.bases.flatMap((id) => {
      const base = porId.get(id);
      if (base?.categoria !== 'objeto') return [];
      const nombre = nombreConBase(x, base);
      return [{ x, base, nombre, q: sinAcentos(nombre) }];
    })));
    hechas.set(compendio, l);
  }
  return l;
}

const normalizar = (s: string) => sinAcentos(s.trim());

/** Las que van sobre otro objeto y se llaman así ya hechas: «+1 longsword» encuentra «+1 Weapon» con su espada. */
export function hallarConBase(compendio: readonly EntradaCompendio[], texto: string, max = 40): ObjetoHallado[] {
  const q = normalizar(texto);
  if (q.length < 2) return [];
  const l = combinaciones(compendio).filter((y) => y.q.includes(q));
  return [...l.filter((y) => y.q.startsWith(q)), ...l.filter((y) => !y.q.startsWith(q))].slice(0, max).map(({ q: _q, ...y }) => y);
}

/**
 * Objetos normales y mágicos de una edición por su nombre: primero los que empiezan así, luego los hechos sobre una base.
 * Con `otra`, detrás van los que solo existen en la otra edición.
 */
export function hallarObjetos(compendio: readonly EntradaCompendio[], texto: string, edicion: Edicion, max = 12, otra = false): ObjetoHallado[] {
  if (otra) {
    const suyos = hallarObjetos(compendio, texto, edicion, Infinity);
    const ya = new Set(suyos.map((h) => h.nombre));
    return [...suyos, ...hallarObjetos(compendio, texto, edicion === '2014' ? '2024' : '2014', Infinity).filter((h) => !ya.has(h.nombre))].slice(0, max);
  }
  const q = normalizar(texto);
  if (q.length < 2) return [];
  const empiezan: ObjetoHallado[] = [];
  const contienen: ObjetoHallado[] = [];
  for (const x of compendio) {
    if ((x.categoria !== 'objeto' && x.categoria !== 'magico') || x.version !== edicion) continue;
    const n = sinAcentos(x.nombre);
    if (n.startsWith(q)) empiezan.push({ x, nombre: x.nombre });
    else if (n.includes(q)) contienen.push({ x, nombre: x.nombre });
  }
  const conElla = hallarConBase(compendio, texto, Infinity).filter((y) => y.x.version === edicion);
  return [...empiezan, ...contienen, ...conElla].slice(0, max);
}

/** La entrada lista para añadir: con su base puesta si la lleva. */
export const entradaHallada = (h: Pick<ObjetoHallado, 'x' | 'base'>): EntradaObjeto => (h.base ? conBase(h.x, h.base) : h.x);
