// Selección de conjuros del creador, vista como un compendio: lo que el jugador elige es un conjunto por clase
// (trucos y conjuros), y aquí se calcula cuántos puede tener, hasta qué nivel, qué niveles de conjuro están
// completos, y cómo se reparte ese conjunto entre los niveles de la clase para que `progresion.ts` lo valide igual
// que siempre (cada nivel de clase aporta sus propios trucos y conjuros nuevos, hasta el nivel máximo de ese momento).
// Las categorías no son equivalentes: conocidos, preparados y libro ocupan cupo; el modo «lista» no tiene tope. Puro.

import type { EntradaClase, EntradaConjuro, SubclaseCompendio } from './compendio';
import { listaAmpliada, listasDeOrigen, siempreConEleccion } from './conjurosSubclase';
import { subConEleccion } from './eleccionConjuros';
import type { RecorridoClase } from './creador';
import type { Catalogo, DecisionesNivel, ModoConjuros } from './progresion';

/** Un nivel de la clase que da conjuros nuevos. */
export interface HuecoConjuros {
  nivelClase: number;
  trucos: number;
  conjuros: number;
  nivelMax: number;
}

/** Lo que una clase puede elegir y lo que lleva elegido. */
export interface PlanConjuros {
  indice: number;
  clase: EntradaClase;
  modo: ModoConjuros;
  huecos: HuecoConjuros[];
  /** Cuántos trucos puede tener en total y cuántos lleva. */
  trucos: { cap: number; hay: number };
  /** Cuántos conjuros de nivel; `cap` es null en el modo «lista» (sin tope: añade los que quiera). */
  conjuros: { cap: number | null; hay: number };
  /** Nivel de conjuro más alto que alcanza (al final de sus niveles). */
  nivelMax: number;
  /** Los ids elegidos de todas las decisiones de la clase. */
  ids: string[];
  /** Cada nivel de conjuro (0 = trucos): si se puede elegir, cuántos lleva y si está terminado. */
  niveles: { nivel: number; disponible: boolean; hay: number; estado: 'completo' | 'pendiente' | 'bloqueado' }[];
  completo: boolean;
  /** La subclase elegida, si da conjuros: su lista ampliada (se eligen aparte) y los que tiene siempre preparados. */
  subclase?: SubclaseCompendio;
  ampliada: EntradaConjuro[];
  siempre: EntradaConjuro[];
  /** De `ampliada`, los que suma cada origen que no es la subclase: la raza, el trasfondo o una dote. */
  deOrigen: { nombre: string; conjuros: EntradaConjuro[] }[];
  /** Cómo se llama la lista ampliada, si no es la de la subclase (los Secretos mágicos del bardo de 2014). */
  tituloAmpliada?: string;
}

/**
 * [5e] Secretos mágicos del bardo de 2014 (niveles 10, 14 y 18): los conjuros nuevos de esos niveles pueden ser de
 * cualquier clase. Aquí, desde el nivel 10, se ofrecen todos aparte; los de esos niveles cuentan dentro de sus conocidos.
 */
export const SECRETOS_MAGICOS = { claseId: 'clase:bard', desde: 10, titulo: 'Secretos mágicos (de cualquier clase)' };

const unicos = <T,>(l: T[]) => [...new Set(l)];

/** El plan de una clase del personaje, o null si no lanza conjuros en ninguno de sus niveles. */
export function planDeConjuros(cat: Catalogo, rec: RecorridoClase, decide: (nivelClase: number) => DecisionesNivel): PlanConjuros | null {
  if (!rec.clase) return null;
  const pasos = rec.pasos.filter((p) => p.g.conjuros);
  if (!pasos.length) return null;
  const huecos: HuecoConjuros[] = pasos.map((p) => ({ nivelClase: p.nivel, trucos: p.g.conjuros!.trucos, conjuros: p.g.conjuros!.conjuros, nivelMax: p.g.conjuros!.nivelMax }));
  const modo = pasos[pasos.length - 1].g.conjuros!.modo;
  const ids = unicos(huecos.flatMap((h) => decide(h.nivelClase).conjuros ?? []));
  const fichas = ids.map((id) => cat.conjuros.find((x) => x.id === id)).filter((x): x is EntradaConjuro => !!x);
  const nTrucos = fichas.filter((x) => x.conjuro.nivel === 0).length;
  const nConj = fichas.length - nTrucos;
  const capT = huecos.reduce((s, h) => s + h.trucos, 0);
  const capC = modo === 'lista' ? null : huecos.reduce((s, h) => s + h.conjuros, 0);
  const nivelMax = Math.max(...huecos.map((h) => h.nivelMax));
  const completo = nTrucos === capT && (capC === null || nConj === capC);
  const niveles = Array.from({ length: 10 }, (_, n) => {
    const disponible = n === 0 ? capT > 0 : n <= nivelMax && (capC === null || capC > 0);
    const hay = fichas.filter((x) => x.conjuro.nivel === n).length;
    const estado: 'completo' | 'pendiente' | 'bloqueado' = !disponible ? 'bloqueado' : n === 0 ? (nTrucos === capT ? 'completo' : 'pendiente') : capC === null ? 'completo' : nConj === capC ? 'completo' : 'pendiente';
    return { nivel: n, disponible, hay, estado };
  });
  const decididas = rec.pasos.map((p) => decide(p.nivel));
  const antes = rec.pasos[rec.pasos.length - 1].antes;
  const suya = [...rec.pasos].reverse().find((p) => p.g.subclase)?.g.subclase ?? undefined;
  // Con la afinidad, el genio o la tierra que haya elegido: de ella salen sus conjuros
  const subclase = suya && subConEleccion(suya, antes, decididas);
  const secretos = rec.clase.id === SECRETOS_MAGICOS.claseId && rec.nivel >= SECRETOS_MAGICOS.desde;
  const ampliada = (secretos
    ? cat.conjuros.filter((x) => !x.clases.includes(rec.clase!.nombre) && x.conjuro.nivel <= nivelMax)
    : listaAmpliada(cat.conjuros, subclase, rec.nivel, nivelMax)).filter((x) => x.conjuro.nivel > 0 || capT > 0);
  // Las listas que suman la raza, el trasfondo y las dotes (las marcas de Eberron, los gremios de Ravnica…)
  const deOrigen = listasDeOrigen(cat, new Set([...(antes.habilidades ?? []).map((h) => h.compendioId ?? ''), ...decididas.map((d) => d.mejora?.doteId ?? '')]), nivelMax);
  const siempre = siempreConEleccion(cat, subclase, rec.nivel);
  return {
    indice: rec.indice, clase: rec.clase, modo, huecos, trucos: { cap: capT, hay: nTrucos }, conjuros: { cap: capC, hay: nConj }, nivelMax, ids, niveles, completo,
    ...(subclase ? { subclase } : {}), ampliada: unicos([...ampliada, ...deOrigen.flatMap((x) => x.conjuros)]), deOrigen, siempre, ...(secretos ? { tituloAmpliada: SECRETOS_MAGICOS.titulo } : {}),
  };
}

/**
 * Reparte un conjunto de conjuros entre los niveles de la clase: los trucos, en orden, hasta llenar los de cada nivel;
 * los conjuros de menor a mayor nivel, cada uno en el primer nivel de clase con sitio que ya alcance su nivel de conjuro
 * (así se aprovechan los cupos bajos primero y los altos quedan para lo que los necesita). Lo que no cabe va al último
 * nivel, donde el dominio lo señalará como pendiente de corregir.
 */
export function repartirConjuros(cat: Catalogo, huecos: HuecoConjuros[], ids: string[], modo: ModoConjuros): Record<number, string[]> {
  const r: Record<number, string[]> = Object.fromEntries(huecos.map((h) => [h.nivelClase, [] as string[]]));
  const fichas = unicos(ids).map((id) => cat.conjuros.find((x) => x.id === id)).filter((x): x is EntradaConjuro => !!x);
  const usadosT: Record<number, number> = {};
  const usadosC: Record<number, number> = {};
  const ultimo = huecos[huecos.length - 1];
  for (const x of fichas.filter((f) => f.conjuro.nivel === 0)) {
    const h = huecos.find((y) => (usadosT[y.nivelClase] ?? 0) < y.trucos) ?? ultimo;
    usadosT[h.nivelClase] = (usadosT[h.nivelClase] ?? 0) + 1;
    r[h.nivelClase].push(x.id);
  }
  for (const x of fichas.filter((f) => f.conjuro.nivel > 0).sort((a, b) => a.conjuro.nivel - b.conjuro.nivel)) {
    const h = huecos.find((y) => y.nivelMax >= x.conjuro.nivel && (modo === 'lista' || (usadosC[y.nivelClase] ?? 0) < y.conjuros)) ?? huecos.find((y) => y.nivelMax >= x.conjuro.nivel) ?? ultimo;
    usadosC[h.nivelClase] = (usadosC[h.nivelClase] ?? 0) + 1;
    r[h.nivelClase].push(x.id);
  }
  return r;
}

/** Por qué no se puede añadir ese conjuro a la clase ahora, o null si se puede. */
export function motivoNoAnadir(plan: PlanConjuros, x: EntradaConjuro): string | null {
  if (plan.ids.includes(x.id)) return null;
  if (x.conjuro.nivel === 0) return plan.trucos.hay >= plan.trucos.cap ? 'Ya tienes todos los trucos que te corresponden' : null;
  if (x.conjuro.nivel > plan.nivelMax) return `Aún no alcanzas los conjuros de nivel ${x.conjuro.nivel}`;
  if (plan.conjuros.cap !== null && plan.conjuros.hay >= plan.conjuros.cap) return 'Ya tienes todos los conjuros que te corresponden';
  return null;
}

/**
 * Los conjuros de la lista de esa clase que puede elegir: ni más allá de su nivel máximo ni los que no son de su lista.
 * Suma los de la lista ampliada de su subclase (el patrón del brujo, el linaje del hechicero…).
 */
export function conjurosElegibles(cat: Catalogo, plan: PlanConjuros): EntradaConjuro[] {
  const deClase = cat.conjuros.filter((x) => x.clases.includes(plan.clase.nombre) && x.conjuro.nivel <= plan.nivelMax && (x.conjuro.nivel > 0 || plan.trucos.cap > 0));
  return [...deClase, ...plan.ampliada.filter((x) => !deClase.includes(x))];
}
