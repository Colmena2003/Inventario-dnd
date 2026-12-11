// El desglose de cada iniciativa (PuestoIniciativa.detalle): los d20 y cuál contó, el modificador con sus partes, los
// dados de bonificación, los ajustes del Máster, la repetición y quién la puso. El número del puesto siempre es la suma
// de su desglose (`totalDetalle`); el reductor lo comprueba (`validarDetalle`), así nadie manda un desglose que no
// cuadra. Las operaciones devuelven un puesto nuevo con su desglose al día, sin perder lo de antes:
//   · ajustar: el Máster suma o resta algo con su motivo («Cubierto por la niebla −2»), y puede quitarlo;
//   · repetir: otro d20 (Afortunado, Superviviente, decisión del Máster…); se guardan los de antes y el motivo;
//   · intercambiar: dos puestos cambian su número (Alerta 2024); cada uno conserva su tirada y lleva el cambio como ajuste;
//   · poner a mano: el d20 tirado fuera de la web, o solo el total.
// Puro.

import { total, type Tirada } from './dados';
import type { Valor } from './efectos';
import type { DetalleIniciativa, PuestoIniciativa } from './tipos';

export const MAX_INICIATIVA = 99;
export const MIN_INICIATIVA = -20;
const MAX_LISTA = 12;
const MAX_TEXTO = 80;

/** El d20 que cuenta: el mayor con ventaja, el menor con desventaja. */
export function d20Elegido(d: Pick<DetalleIniciativa, 'd20' | 'modo'>): number | null {
  const l = d.d20 ?? [];
  if (!l.length) return null;
  if (l.length > 1 && d.modo === 'ventaja') return Math.max(...l);
  if (l.length > 1 && d.modo === 'desventaja') return Math.min(...l);
  return l[0];
}

const suma = (l: readonly { valor: number }[] | undefined) => (l ?? []).reduce((t, x) => t + x.valor, 0);

/** Lo que vale un desglose antes de los ajustes del Máster. */
export function baseDetalle(d: DetalleIniciativa): number {
  if (d.como === 'total') return d.base ?? 0;
  return (d20Elegido(d) ?? 0) + (d.mod ?? 0) + suma(d.dados);
}

/** Lo que vale el desglose entero. */
export const totalDetalle = (d: DetalleIniciativa): number => baseDetalle(d) + suma(d.ajustes);

const texto = (s: unknown) => typeof s === 'string' && s.length > 0 && s.length <= MAX_TEXTO;
const entero = (x: unknown, min = -99, max = 99) => Number.isInteger(x) && (x as number) >= min && (x as number) <= max;
const lista = (x: unknown) => x === undefined || (Array.isArray(x) && x.length <= MAX_LISTA);

/** Por qué no vale este desglose para esa iniciativa (null si vale). */
export function validarDetalle(d: DetalleIniciativa, iniciativa: number): string | null {
  const malo = 'El desglose de la iniciativa no es válido';
  if (!d || typeof d !== 'object') return malo;
  if (d.como !== 'app' && d.como !== 'mano' && d.como !== 'total') return malo;
  if (d.por !== 'dm' && d.por !== 'jugador') return malo;
  if (![d.fuentes, d.dados, d.ajustes, d.usos, d.antes, d.d20, d.causas?.vent, d.causas?.desv].every(lista)) return malo;
  if (d.como === 'total') {
    if (!entero(d.base, MIN_INICIATIVA, MAX_INICIATIVA) || d.d20?.length) return malo;
  } else {
    const n = d.d20?.length ?? 0;
    if (n < 1 || n > 2 || !d.d20!.every((x) => entero(x, 1, 20))) return malo;
    if (n === 2 ? d.modo !== 'ventaja' && d.modo !== 'desventaja' : d.modo !== undefined) return malo;
    if (!entero(d.mod ?? 0, -40, 60)) return malo;
  }
  if (d.modo !== undefined && d.modo !== 'ventaja' && d.modo !== 'desventaja') return malo;
  if (!(d.fuentes ?? []).every((f) => texto(f.origen) && entero(f.valor, -40, 40))) return malo;
  if (!(d.dados ?? []).every((f) => texto(f.origen) && texto(f.dado) && entero(f.valor, 1, 60))) return malo;
  if (!(d.ajustes ?? []).every((f) => texto(f.motivo) && entero(f.valor, -40, 40) && f.valor !== 0)) return malo;
  if (!(d.usos ?? []).every(texto) || !(d.antes ?? []).every((x) => entero(x, 1, 20))) return malo;
  if (![...(d.causas?.vent ?? []), ...(d.causas?.desv ?? [])].every(texto)) return malo;
  if (d.repetida !== undefined && !texto(d.repetida)) return malo;
  if (totalDetalle(d) !== iniciativa) return 'El desglose de la iniciativa no cuadra con el número';
  return null;
}

/** El desglose de una tirada hecha con la web: el valor de la hoja (con sus partes) y los dados que salieron. */
export function detalleDeTirada(t: Tirada, v: Valor, o: { por: 'dm' | 'jugador'; usos?: string[]; causas?: DetalleIniciativa['causas'] }): DetalleIniciativa {
  const d20 = t.dados.filter((d) => d.tipo === 'd20').map((d) => d.valor);
  const otros = t.dados.filter((d) => d.tipo !== 'd20');
  const origenes = (v.dados ?? []).map((x) => x.origen);
  const dados = otros.length
    ? [{ dado: otros.map((d) => d.tipo).join('+'), valor: otros.reduce((s, d) => s + d.valor, 0), origen: (origenes.join(', ') || 'Dados').slice(0, MAX_TEXTO) }]
    : [];
  const det: DetalleIniciativa = {
    como: 'app', d20, ...(t.modo && d20.length > 1 ? { modo: t.modo } : {}),
    mod: t.modificador, fuentes: v.fuentes.filter((f) => f.valor).map((f) => ({ origen: f.origen.slice(0, MAX_TEXTO), valor: f.valor })),
    ...(dados.length ? { dados } : {}), por: o.por,
    ...(o.causas && (o.causas.vent?.length || o.causas.desv?.length) ? { causas: o.causas } : {}),
    ...(o.usos?.length ? { usos: o.usos } : {}),
  };
  // Si algo no cuadra (un mínimo raro), manda la tirada y la diferencia se ve como ajuste
  const dif = total(t) - totalDetalle(det);
  return dif ? { ...det, ajustes: [{ valor: dif, motivo: 'Ajuste de la tirada' }] } : det;
}

/** Un puesto puesto a mano: con sus d20 (y el modificador de la hoja) o solo con el total. */
export function detalleAMano(o: { por: 'dm' | 'jugador' } & ({ total: number } | { d20: number[]; modo?: 'ventaja' | 'desventaja'; mod: number; fuentes?: DetalleIniciativa['fuentes']; dados?: DetalleIniciativa['dados'] }), antes?: DetalleIniciativa): DetalleIniciativa {
  const ajustes = antes?.ajustes?.length ? { ajustes: antes.ajustes } : {};
  if ('total' in o) return { como: 'total', base: Math.round(o.total), por: o.por, ...ajustes };
  return {
    como: 'mano', d20: o.d20, ...(o.d20.length > 1 && o.modo ? { modo: o.modo } : {}), mod: o.mod,
    ...(o.fuentes?.length ? { fuentes: o.fuentes } : {}), ...(o.dados?.length ? { dados: o.dados } : {}), por: o.por, ...ajustes,
  };
}

/** El desglose de un puesto que no lo tiene (de antes de que existiera, o de una criatura oculta): solo el total. */
export const detalleDe = (p: PuestoIniciativa): DetalleIniciativa => p.detalle ?? { como: 'total', base: p.iniciativa, por: 'dm' };

/** Pone el número de un puesto al día con su desglose. */
const conDetalle = (p: PuestoIniciativa, d: DetalleIniciativa): PuestoIniciativa => ({ ...p, iniciativa: totalDetalle(d), detalle: d });

/** El Máster suma o resta algo con su motivo. Un ajuste con el mismo motivo se cambia en lugar de repetirse. */
export function ajustar(p: PuestoIniciativa, valor: number, motivo: string): PuestoIniciativa {
  const d = detalleDe(p);
  const m = motivo.trim().slice(0, MAX_TEXTO) || 'Ajuste del Máster';
  const otros = (d.ajustes ?? []).filter((a) => a.motivo !== m);
  const ajustes = valor ? [...otros, { valor: Math.round(valor), motivo: m }] : otros;
  const { ajustes: _a, ...resto } = d;
  return conDetalle(p, ajustes.length ? { ...resto, ajustes } : resto);
}

/** Quita el ajuste `i` (los demás y la tirada se quedan). */
export function quitarAjuste(p: PuestoIniciativa, i: number): PuestoIniciativa {
  const d = detalleDe(p);
  const ajustes = (d.ajustes ?? []).filter((_, k) => k !== i);
  const { ajustes: _a, ...resto } = d;
  return conDetalle(p, ajustes.length ? { ...resto, ajustes } : resto);
}

/** Otro d20 (o dos, con ventaja o desventaja), con el motivo. Se guardan los de antes. */
export function repetir(p: PuestoIniciativa, d20: number[], motivo: string, por: 'dm' | 'jugador'): PuestoIniciativa {
  const d = detalleDe(p);
  if (d.como === 'total') return p;
  const modo = d20.length > 1 ? d.modo : undefined;
  const { modo: _m, ...resto } = d;
  return conDetalle(p, { ...resto, ...(modo ? { modo } : {}), d20, antes: d.d20, repetida: motivo.trim().slice(0, MAX_TEXTO) || 'Repetida', por });
}

/**
 * Dos puestos cambian su número (Alerta 2024). Cada uno conserva su tirada; la diferencia va como ajuste con el motivo,
 * así se ve de dónde sale. `nombres`: cómo se llama cada uno en el motivo del otro (el de una criatura oculta, nada).
 */
export function intercambiar(a: PuestoIniciativa, b: PuestoIniciativa, motivo: string, nombres: { a?: string; b?: string } = {}): [PuestoIniciativa, PuestoIniciativa] {
  const conCambio = (p: PuestoIniciativa, nuevo: number, con?: string) => {
    const dif = nuevo - p.iniciativa;
    const m = `${motivo}${con ? ` con ${con}` : ''}`;
    return dif ? ajustar(p, dif + suma((detalleDe(p).ajustes ?? []).filter((x) => x.motivo === m.slice(0, MAX_TEXTO))), m) : p;
  };
  return [conCambio(a, b.iniciativa, nombres.b), conCambio(b, a.iniciativa, nombres.a)];
}

const conSigno = (n: number) => (n >= 0 ? `+ ${n}` : `− ${-n}`);

/** «d20 (12, 5 → 12, ventaja) + DES 3 + Alerta 2 = 17»: el desglose en una línea, para avisos y el registro. */
export function textoDetalle(d: DetalleIniciativa): string {
  const partes: string[] = [];
  if (d.como === 'total') partes.push(`${d.base} (puesta a mano)`);
  else {
    const l = d.d20 ?? [];
    const el = d20Elegido(d);
    partes.push(l.length > 1 ? `d20 (${l.join(', ')} → ${el}, ${d.modo})` : `d20 ${el}`);
    const fuentes = d.fuentes ?? [];
    const sumaF = suma(fuentes);
    for (const f of fuentes) partes.push(`${conSigno(f.valor)} ${f.origen}`);
    if ((d.mod ?? 0) !== sumaF) partes.push(`${conSigno((d.mod ?? 0) - sumaF)} otros`);
    for (const x of d.dados ?? []) partes.push(`${conSigno(x.valor)} ${x.origen} (${x.dado})`);
  }
  for (const a of d.ajustes ?? []) partes.push(`${conSigno(a.valor)} ${a.motivo}`);
  return `${partes.join(' ')} = ${totalDetalle(d)}`;
}
