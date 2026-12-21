// Polimorfar y los suyos (transformaciones.ts): el conjuro deja en su objetivo un efecto que lleva dentro la ficha de la
// criatura elegida (`EfectoTemporal.forma`). Después de cada cambio, `sincronizarPolimorfos` convierte a quien lleva
// uno y devuelve a su forma a quien ya no lo lleva: así da igual cómo haya llegado el efecto (al lanzarlo, al fallar una
// salvación que esperaba) y cómo se vaya (al perder la concentración, al pasar la hora, a mano). Vale para personajes y
// para las criaturas del Máster.
//
// [2014] Usa los PV de la nueva forma; al volver recupera los que tenía, y si vuelve por llegar a 0, el daño que sobra le
//   llega a él. [2024] Conserva sus PV y gana PV temporales iguales a los PV de la forma, que se van con el conjuro.

import { actorDe, instancia } from './actor';
import { valorDesafio } from './bestiario';
import type { EntradaCriatura } from './compendioCriaturas';
import { criaturaVuelve, fichaDeForma, tamanoForma, volverDeForma } from './formaSalvaje';
import { plantillaPropia } from './plantilla';
import { nivelTotal, primerNombre } from './reglas';
import { norm } from './texto';
import { conTransformacion, reglaDeForma, transformacionDe } from './transformaciones';
import type { DatosConjuro, EfectoTemporal, Estado, FormaDeConjuro, FormaSalvaje, HabilidadPj, Instancia, Personaje } from './tipos';
import { quitarEfectosSi } from './uso';

export type Transformacion = NonNullable<DatosConjuro['transforma']>;

// ── En qué se puede convertir ───────────────────────────────────────

/**
 * El desafío máximo de la nueva forma de ese objetivo: el suyo si es una criatura, su nivel si es un personaje. null si
 * no se sabe (la ficha de la criatura la tiene solo el Máster): entonces lo decide la mesa.
 */
export function limitePolimorfar(e: Estado, t: Transformacion, objetivoId: string): number | null {
  const regla = reglaDeForma(t);
  if (typeof regla.desafio === 'number') return regla.desafio;
  const p = e.personajes.find((x) => x.id === objetivoId);
  if (p) return regla.mitad ? Math.floor(nivelTotal(p) / 2) : nivelTotal(p);
  const i = instancia(e, objetivoId);
  const vd = i && plantillaPropia(e, i)?.desafio;
  return vd ? valorDesafio(vd) : null;
}

const PEQUENAS = ['diminuto', 'pequeño', 'mediano', 'grande'];

/** Por qué esa ficha no vale para el conjuro (o null). */
export function motivoFicha(t: Transformacion, limite: number | null, f: Pick<FormaDeConjuro['ficha'], 'nombre' | 'tipo' | 'tamano' | 'desafio'>): string | null {
  const regla = reglaDeForma(t);
  const tipo = norm(f.tipo ?? '');
  if (regla.bestias && !tipo.startsWith('bestia')) return `${f.nombre} no es una bestia`;
  if (regla.sin?.some((x) => tipo.startsWith(x))) return `${f.nombre} es ${tipo}: no vale`;
  if (regla.hastaGrande && !PEQUENAS.includes(tamanoForma(f.tamano) ?? 'grande')) return `${f.nombre} es más grande que Grande`;
  if (!f.desafio) return `${f.nombre} no tiene desafío`;
  if (limite != null && valorDesafio(f.desafio) > limite) return `${f.nombre} pasa del desafío ${limite}`;
  return null;
}

/** Las criaturas del compendio que valen (ni enjambres ni las que salen de otro conjuro). */
export const formasDeConjuro = (lista: readonly EntradaCriatura[], t: Transformacion, limite: number | null): EntradaCriatura[] =>
  lista.filter((en) => !en.invocacion && !en.etiquetas?.includes('enjambre') && !motivoFicha(t, limite, en.ficha));

/** La forma que viaja con el lanzamiento. Sin su magia: «can't cast spells»; Cambio de forma, «without the Spellcasting trait». */
export function formaConjuroDe(en: Pick<EntradaCriatura, 'clave' | 'ficha'>, t: Transformacion): FormaDeConjuro {
  const { lanzador: _l, ...ficha } = fichaDeForma(en.ficha);
  void _l;
  return { id: t.id, clave: en.clave, ficha, edicion: t.edicion };
}

/** Por qué el conjuro no le hace nada a ese objetivo (o null). */
export function motivoNoAfecta(e: Estado, t: Transformacion, id: string): string | null {
  const a = actorDe(e, id);
  if (!a) return 'ya no está';
  if (a.pvActual <= 0) return 'está a 0 PV';
  const i = instancia(e, id);
  const propia = i && plantillaPropia(e, i);
  // [2014] «The spell has no effect on a shapechanger»
  if (t.edicion === '2014' && (t.id === 'polimorfar' || t.id === 'verdadero') && /cambiaformas|shapechanger/.test(norm(`${propia?.tipo ?? ''} ${propia?.subtipo ?? ''}`))) return 'es un cambiaformas';
  return null;
}

/** Lo que falta para poder lanzarlo sobre esos objetivos (o null): una forma que valga para cada uno. */
export function motivoFormas(e: Estado, t: Transformacion, ids: string[], formas: Record<string, FormaDeConjuro> | undefined): string | null {
  for (const id of ids) {
    const a = actorDe(e, id);
    if (!a) continue;
    const quien = a.tipo === 'personaje' ? primerNombre(a.nombre) : a.nombre;
    const no = motivoNoAfecta(e, t, id);
    if (no) { if (ids.length === 1) return `No le afecta: ${quien} ${no}`; continue; }
    const f = formas?.[id];
    if (!f) return ids.length === 1 ? 'Elige en qué se transforma' : `Elige en qué se transforma ${quien}`;
    const mal = motivoFicha(t, limitePolimorfar(e, t, id), f.ficha);
    if (mal) return mal;
  }
  return null;
}

/** Quien va a transformarse por su voluntad no tira la salvación: uno mismo y los suyos, si no se dice otra cosa. */
export const textoForma = (f: FormaDeConjuro) =>
  `Se convierte en ${f.ficha.nombre}: ${f.edicion === '2014' ? `${f.ficha.pv ?? 1} PV de la forma` : `${f.ficha.pv ?? 1} PV temporales`}`;

// ── Transformarse y volver ──────────────────────────────────────────

type Quien = Personaje | Instancia;
const efectoForma = (x: Quien): EfectoTemporal | undefined => (x.efectos ?? []).filter((ef) => ef.forma).at(-1);
const sinEfecto = <T extends Quien>(x: T, id: string): T => ({ ...x, efectos: (x.efectos ?? []).filter((ef) => ef.id !== id) });

/** Su forma, con lo que hay que recordar para volver, y sus PV de ahora. */
function convertido<T extends Quien>(x: T, ef: EfectoTemporal): T {
  const { id, clave, ficha, edicion } = ef.forma!;
  const forma: FormaSalvaje = { clave, ficha, edicion, conjuro: { id, nombre: ef.nombre, efectoId: ef.id } };
  const pv = Math.max(1, ficha.pv ?? 1);
  if (edicion === '2014') return { ...x, forma: { ...forma, pvPropio: x.pvActual, pvMax: pv }, pvActual: pv };
  return { ...x, forma, pvTemporales: Math.max(x.pvTemporales ?? 0, pv) };
}

/** Si el conjuro ya no la sostiene, o la forma ha llegado a su fin. */
function seAcaba(x: Quien, f: FormaSalvaje): boolean {
  if (!(x.efectos ?? []).some((ef) => ef.id === f.conjuro!.efectoId)) return true;
  if ('muerte' in x && (x.muerte?.fallos ?? 0) >= 3) return true;
  if (f.edicion === '2014') return x.pvActual <= 0;
  return !!reglaDeForma({ id: f.conjuro!.id, edicion: f.edicion }).acabaSinTemporales && !(x.pvTemporales ?? 0);
}

/**
 * Después de cada cambio (acciones.ts, antes de que un 0 tenga consecuencias): vuelve a su forma quien ya no lleva el
 * conjuro y se transforma quien lo acaba de recibir. Si era el último, el conjuro se acaba para quien se concentraba.
 */
export function sincronizarPolimorfos(antes: Estado, despues: Estado): Estado {
  if (antes.personajes === despues.personajes && antes.instancias === despues.instancias) return despues;
  let r = despues;
  let cambia = false;
  for (const p0 of despues.personajes) {
    let p = p0;
    if (p.forma?.conjuro && seAcaba(p, p.forma)) p = volver(r, sinEfecto(p, p.forma.conjuro.efectoId));
    const ef = efectoForma(p);
    if (ef && p.forma?.conjuro?.efectoId !== ef.id) {
      if (p.forma) p = volver(r, p);
      p = p.pvActual > 0 ? convertido(p, ef) : sinEfecto(p, ef.id);
    }
    if (p !== p0) { cambia = true; r = { ...r, personajes: r.personajes.map((x) => (x.id === p.id ? p : x)) }; }
  }
  for (const i0 of despues.instancias ?? []) {
    let i = i0;
    if (i.forma && seAcaba(i, i.forma)) i = criaturaVuelve(i);
    const ef = efectoForma(i);
    if (ef && i.forma?.conjuro?.efectoId !== ef.id) {
      if (i.forma) i = criaturaVuelve(i);
      i = i.pvActual > 0 ? deCriatura(convertido(i, ef), i.pvMax) : sinEfecto(i, ef.id);
    }
    if (i !== i0) { cambia = true; r = { ...r, instancias: r.instancias!.map((x) => (x.id === i.id ? i : x)) }; }
  }
  const quedan = lanzamientosVivos(r);
  const acabados = new Set([...lanzamientosVivos(antes)].filter((l) => !quedan.has(l)));
  if (acabados.size) return quitarEfectosSi(r, (_p, ef) => !!ef.lanzamientoId && acabados.has(ef.lanzamientoId));
  return cambia ? r : despues;
}

/** Un personaje vuelve a su forma, con la regla de siempre (formaSalvaje.ts). */
const volver = (e: Estado, p: Personaje): Personaje => volverDeForma({ ...e, personajes: [p] }, p.id).personajes[0];

/** En una criatura los PV máximos son un campo suyo: pasan a ser los de la forma y se guardan los de siempre. */
const deCriatura = (i: Instancia, pvMaxPropio: number): Instancia => (i.forma?.pvMax ? { ...i, pvMax: i.forma.pvMax, forma: { ...i.forma, pvMaxPropio } } : i);

/** Los lanzamientos que tienen a alguien transformado. */
function lanzamientosVivos(e: Estado): Set<string> {
  const r = new Set<string>();
  for (const x of [...e.personajes, ...(e.instancias ?? [])]) for (const ef of x.efectos ?? []) if (ef.forma && ef.lanzamientoId) r.add(ef.lanzamientoId);
  return r;
}

// ── Cambiar de forma sin volver a lanzarlo ──────────────────────────

/** Los conjuros que dejan elegir otra forma con una acción mientras duran. */
export const puedeCambiar = (t: Pick<Transformacion, 'id'>) => t.id === 'cambio' || t.id === 'animales';

/** Los efectos de ese conjuro que mantiene: a quién tiene transformado y en qué. */
export const transformadosPor = (e: Estado, lanzadorId: string, t: Pick<Transformacion, 'id'>): { id: string; efecto: EfectoTemporal }[] =>
  [...e.personajes, ...(e.instancias ?? [])].flatMap((x) => (x.efectos ?? []).filter((ef) => ef.forma?.id === t.id && ef.lanzadorId === lanzadorId).map((efecto) => ({ id: x.id, efecto })));

/** Si ese conjuro ya lo mantiene y deja cambiar de forma: se abre aunque no queden espacios. */
export function mantieneForma(e: Estado, lanzadorId: string, h: HabilidadPj): boolean {
  const t = transformacionDe(conTransformacion(h));
  return !!t && puedeCambiar(t) && transformadosPor(e, lanzadorId, t).length > 0;
}

/** Por qué no puede cambiar a esas formas (o null). */
export function motivoCambio(e: Estado, lanzadorId: string, formas: Record<string, FormaDeConjuro>): string | null {
  const ids = Object.keys(formas);
  if (!ids.length) return 'Elige en qué se transforma';
  for (const id of ids) {
    const f = formas[id];
    if (!puedeCambiar(f) || !transformadosPor(e, lanzadorId, f).some((x) => x.id === id)) return 'Ese conjuro ya no está activo';
  }
  return motivoFormas(e, formas[ids[0]], ids, formas);
}

/**
 * Cambia la forma de quien ya está transformado, con el mismo efecto y lo que le quede de duración.
 * [2014] Cambio de forma: «if your new form has more hit points than your current one, your hit points remain at their
 * current value»; Formas animales asume los PV de la nueva. [2024] Los PV temporales son los de la primera forma.
 */
export function cambiarForma(e: Estado, formas: Record<string, FormaDeConjuro>): Estado {
  const uno = <T extends Quien>(x: T): T => {
    const f = formas[x.id];
    const de = x.forma?.conjuro;
    if (!f || !de || !x.forma) return x;
    const pv = Math.max(1, f.ficha.pv ?? 1);
    const pvs = f.edicion === '2014' ? { pvActual: f.id === 'cambio' ? Math.min(x.pvActual, pv) : pv, ...('pvMax' in x && 'condiciones' in x && !('clases' in x) ? { pvMax: pv } : {}) } : {};
    return {
      ...x, ...pvs, forma: { ...x.forma, clave: f.clave, ficha: f.ficha, ...(f.edicion === '2014' ? { pvMax: pv } : {}) },
      efectos: (x.efectos ?? []).map((ef) => (ef.id === de.efectoId ? { ...ef, forma: f, modificadores: [{ objetivo: 'nota' as const, texto: notaForma(f) }] } : ef)),
    };
  };
  return { ...e, personajes: e.personajes.map(uno), ...(e.instancias ? { instancias: e.instancias.map(uno) } : {}) };
}

/** Lo que dice el efecto en la ficha y sobre el token. */
export const notaForma = (f: FormaDeConjuro) => `Convertido en ${f.ficha.nombre}${reglaDeForma(f).lanza ? '' : ': no puede lanzar conjuros'}`;
