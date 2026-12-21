// Lo explorado de cada personaje (M-7, B6.6): las casillas que ya han visto sus fichas en una escena con la visión
// encendida, que se quedan veladas en vez de negras. Antes solo lo recordaba cada navegador; ahora va también en la fila
// del personaje (que su jugador ya puede escribir: no hace falta SQL), así que se ve igual desde el móvil o el PC.
//
// Se guarda compacto, por filas y tramos: «y:x0-x1,x2;y2:…». Cada escena lleva la vuelta (`v`, el `reinicio` de la
// escena): cuando el Máster borra lo explorado, lo de la vuelta anterior deja de contar. Puro.

import { EXPLORADAS_MAX } from './visionMesa';

export interface ExploradoEscena {
  /** La vuelta de la escena (su `vision.reinicio`) en la que se exploró. */
  v: number;
  /** Las casillas, por filas y tramos. */
  c: string;
  /** Cuándo se guardó por última vez (para quedarse con las escenas más recientes). */
  t: number;
}

/** Por escena (su id). */
export type Explorado = Record<string, ExploradoEscena>;

/** Escenas que recuerda cada personaje: las más recientes. */
export const ESCENAS_EXPLORADAS_MAX = 24;
/** Lo más largo que se guarda de una escena (un mapa de 200 × 200 casillas, a tramos, cabe de sobra). */
export const LARGO_EXPLORADO_MAX = 120_000;

const FILA = /^-?\d+:(-?\d+(--?\d+)?)(,-?\d+(--?\d+)?)*$/;

/** Las casillas («x,y») en filas y tramos. */
export function codificar(celdas: Iterable<string>): string {
  const filas = new Map<number, number[]>();
  for (const k of celdas) {
    const [x, y] = k.split(',').map(Number);
    if (!Number.isInteger(x) || !Number.isInteger(y)) continue;
    let f = filas.get(y);
    if (!f) filas.set(y, (f = []));
    f.push(x);
  }
  const out: string[] = [];
  for (const y of [...filas.keys()].sort((a, b) => a - b)) {
    const xs = [...new Set(filas.get(y))].sort((a, b) => a - b);
    const tramos: string[] = [];
    let desde = xs[0], hasta = xs[0];
    for (const x of xs.slice(1)) {
      if (x === hasta + 1) { hasta = x; continue; }
      tramos.push(desde === hasta ? `${desde}` : `${desde}-${hasta}`);
      desde = hasta = x;
    }
    tramos.push(desde === hasta ? `${desde}` : `${desde}-${hasta}`);
    out.push(`${y}:${tramos.join(',')}`);
  }
  return out.join(';');
}

/** Las casillas de un texto de `codificar` (lo que no se entienda se salta; como mucho EXPLORADAS_MAX). */
export function decodificar(t: string | undefined): Set<string> {
  const s = new Set<string>();
  if (!t) return s;
  for (const fila of t.split(';')) {
    if (!FILA.test(fila)) continue;
    const [ys, resto] = fila.split(':');
    const y = Number(ys);
    for (const tramo of resto.split(',')) {
      const m = /^(-?\d+)(?:-(-?\d+))?$/.exec(tramo);
      if (!m) continue;
      const a = Number(m[1]), b = m[2] !== undefined ? Number(m[2]) : a;
      for (let x = a; x <= b; x++) {
        s.add(`${x},${y}`);
        if (s.size >= EXPLORADAS_MAX) return s;
      }
    }
  }
  return s;
}

/** Por qué no vale lo que se quiere guardar (null si vale). */
export function motivoExplorado(celdas: unknown, reinicio: unknown): string | null {
  if (typeof celdas !== 'string' || celdas.length > LARGO_EXPLORADO_MAX) return 'Eso explorado no es válido';
  if (celdas && !celdas.split(';').every((f) => FILA.test(f))) return 'Eso explorado no es válido';
  if (typeof reinicio !== 'number' || !Number.isInteger(reinicio) || reinicio < 0) return 'Eso explorado no es válido';
  return null;
}

/** Lo explorado de un personaje en una escena, en esta vuelta (vacío si es de otra vuelta o no hay nada). */
export function exploradoDe(x: Explorado | undefined, escenaId: string, reinicio: number): Set<string> {
  const e = x?.[escenaId];
  return e && e.v === reinicio ? decodificar(e.c) : new Set();
}

/**
 * Junta lo guardado con lo nuevo (de cualquier dispositivo: se suman, no se pisan). null si no hay nada nuevo. Se queda
 * con las ESCENAS_EXPLORADAS_MAX escenas más recientes.
 */
export function juntarExplorado(x: Explorado | undefined, escenaId: string, reinicio: number, nuevas: Iterable<string>, fecha: number): Explorado | null {
  const antes = exploradoDe(x, escenaId, reinicio);
  const todas = new Set(antes);
  for (const k of nuevas) { if (todas.size >= EXPLORADAS_MAX) break; todas.add(k); }
  if (todas.size === antes.size && x?.[escenaId]?.v === reinicio) return null;
  const c = codificar(todas);
  if (c.length > LARGO_EXPLORADO_MAX) return null;
  const out: Explorado = { ...(x ?? {}), [escenaId]: { v: reinicio, c, t: fecha } };
  const ids = Object.keys(out);
  if (ids.length > ESCENAS_EXPLORADAS_MAX) {
    for (const id of ids.sort((a, b) => out[a].t - out[b].t).slice(0, ids.length - ESCENAS_EXPLORADAS_MAX)) delete out[id];
  }
  return out;
}
