// La plantilla del bestiario de una criatura de la mesa. Si un conjuro la ha convertido en otra (polimorfar.ts), la de
// esa otra: todo lo que lee su ficha (ataques, salvaciones, velocidad, defensas, reacciones) sigue igual sin saberlo.

import { opcionesDeAccion } from './accionTexto';
import { conGastoDeMagia, conjurosConAccion, gastoDeMagia } from './magiaConAccion';
import { conjurosNombrados } from './fichaCriatura';
import { esMultiataque } from './multiataque';
import type { Criatura, Estado, GastoCriatura, HabilidadCriatura, Instancia } from './tipos';

/** La suya de siempre, transformada o no. */
export const plantillaPropia = (e: Pick<Estado, 'bestiario'>, i: Pick<Instancia, 'criaturaId'>): Criatura | undefined => {
  const c = i.criaturaId ? (e.bestiario ?? []).find((x) => x.id === i.criaturaId) : undefined;
  return c && conAcciones(c);
};

/**
 * Lo que 5etools apunta como rasgo y se hace gastando la acción o la adicional: «The imp casts Invisibility on itself» (2024),
 * «As a bonus action, the orc can move up to its speed» (2014), el Rampage del gnoll. Y lo que no gasta nada pero decide el Máster
 * en su momento: Reckless al empezar el turno y la mirada que petrifica (2014). Como rasgo, no había forma de usarlo.
 */
const SE_USA: readonly (readonly [RegExp, GastoCriatura])[] = [
  [/^the [\w' -]+ casts invisibility on itself\b/i, 'accion'],
  [/^(?:as a bonus action, the [\w' -]+ can\b|if immersed in water, the [\w' -]+ can make itself invisible as a bonus action\b|when the [\w' -]+ reduces a creature to 0 hit points with a melee attack on its turn, the [\w' -]+ can take a bonus action\b)/i, 'adicional'],
  [/^at the start of its turn, the [\w' -]+ can gain advantage on all melee weapon attack rolls(?: it makes)? during that turn\b|^(?:if|when) a creature\b[^.]* starts its turn within \d+ feet of the [\w' -]+, the [\w' -]+ can force (?:it|the creature) to make\b|^if a creature starts its turn within \d+ feet of the [\w' -]+ and the two of them can see each other, the [\w' -]+ can force\b/i, 'libre'],
];
const seUsa = (h: HabilidadCriatura) => (h.tipo === 'rasgo' ? SE_USA.find(([re]) => re.test(h.descripcion ?? ''))?.[1] : undefined);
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
  const opciones = (h: HabilidadCriatura) => (h.tipo === 'accion' && !h.ataque ? separar(h) : []);
  // Solo si sabe lanzarlos: sin sus conjuros copiados, el rasgo se queda para leerlo
  const sabe = new Set((c.lanzador?.conjuros ?? []).map((x) => x.nombre.toLowerCase()));
  const magia = (h: HabilidadCriatura) => (conjurosNombrados(h.descripcion ?? '').some((x) => sabe.has(x.nombre.toLowerCase())) ? gastoDeMagia(h) : undefined);
  const mios = (c.habilidades ?? []).filter(magia);
  if (!mios.length && !c.habilidades?.some((h) => seUsa(h) || opciones(h).length || conUsosDelNombre(h) !== h)) return c;
  const r: Criatura = { ...c, habilidades: [...rayos(c), ...c.habilidades.flatMap((h) => {
    const gasto = seUsa(h);
    if (gasto) return [{ ...h, tipo: 'accion' as const, gasto }];
    const m = magia(h);
    if (m) return [conUsosDelNombre(conGastoDeMagia(h, m))];
    const o = opciones(h);
    return o.length ? o : [conUsosDelNombre(h)];
  })], ...(mios.length ? { lanzador: { ...c.lanzador!, conjuros: conjurosConAccion(c, mios) } } : {}) };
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
