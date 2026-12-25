// La barra de mano de la Mesa (A5.9, a lo Baldur's Gate 3): qué va en su rejilla y cómo la ha colocado cada uno. Todo
// sale de la ficha: las acciones son los rasgos que se usan (con tiradas, salvación, usos o un coste de acción), los
// conjuros son los trucos y los preparados (y los que dan sus objetos), y los objetos son los que lleva y se pueden usar.
// Las armas equipadas no van aquí: van junto al token.
//
// La rejilla es libre, como el inventario: de 1 a 5 filas y tantas columnas como quepan; cada icono puede ir en
// cualquier casilla (soltarlo encima de otro los cambia de sitio) y los separadores son de verdad: se mueven entre
// columnas y marcan las tres zonas (acciones | conjuros | objetos) donde caen solos los iconos que aún no se han colocado.
// Lo quitado se aparta a una bandeja y se puede devolver. Todo eso es de cada navegador y de cada personaje.

import { modoDeRasgo } from './rasgosCaseros';
import { mejoraSinUso } from './elegirRaza';
import { esAccionActiva } from './accionesActivas';
import { rasgoCirculo } from './circulosDruida';
import { esRasgoForma } from './formaSalvaje';
import { esConjuro, nivelDeConjuro } from './conjuros';
import { tiradasDe } from './habilidades';
import type { HabilidadPj, Objeto } from './tipos';
import { seLanza } from './consumibles';
import type { Edicion } from './ediciones';
import { usable } from './uso';
import { reglaUsoDe } from './opcionesUso';
import { esSubidaDeOtro, usoDe } from './usoTexto';

export type GrupoBarra = 'acciones' | 'conjuros' | 'objetos';
export const GRUPOS_BARRA: { id: GrupoBarra; nombre: string }[] = [
  { id: 'acciones', nombre: 'Acciones' },
  { id: 'conjuros', nombre: 'Conjuros' },
  { id: 'objetos', nombre: 'Objetos' },
];

export const FILAS_MIN = 1;
export const FILAS_MAX = 5;
/** Columnas de la rejilla según el sitio que haya (casillas de 44 con 4 entre ellas). */
export const COLUMNAS_MIN = 12;
export const COLUMNAS_MAX = 36;

/** [fila, columna] de una casilla. */
export type Casilla = [number, number];

export interface DisposicionBarra {
  filas: number;
  /** Dónde ha dejado cada icono (id de entrada → casilla); los que no están, caen solos en su zona. */
  pos: Record<string, Casilla>;
  /** Los dos separadores: la columna delante de la que va cada uno (acciones | conjuros | objetos). */
  divisores: [number, number];
  /** Lo que ha quitado de la barra (está en la bandeja de quitados y se puede devolver). */
  quitados: string[];
}

/** Los separadores de partida para unas columnas dadas: un tercio largo para acciones, casi la mitad para conjuros. */
export const divisoresIniciales = (columnas: number): [number, number] => {
  const a = Math.max(1, Math.round(columnas * 0.32));
  return [a, Math.max(a + 1, Math.min(columnas - 1, Math.round(columnas * 0.78)))];
};

export const DISPOSICION_INICIAL: DisposicionBarra = { filas: 2, pos: {}, divisores: divisoresIniciales(22), quitados: [] };

/** El id de una entrada: «h:» para un rasgo o conjuro y «o:» para un objeto. */
export const idHab = (h: Pick<HabilidadPj, 'id'>) => `h:${h.id}`;
export const idObj = (o: Pick<Objeto, 'id'>) => `o:${o.id}`;

const lista = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
const entero = (v: unknown) => (typeof v === 'number' && Number.isInteger(v) ? v : null);
const filasValidas = (n: number) => Math.max(FILAS_MIN, Math.min(FILAS_MAX, Math.round(n)));
export const columnasValidas = (n: number) => Math.max(COLUMNAS_MIN, Math.min(COLUMNAS_MAX, Math.floor(n)));

/** Lo guardado; si falta o está roto, lo de por defecto campo a campo (lo de la versión con `orden` se olvida). */
export function leerDisposicion(texto: string | null | undefined): DisposicionBarra {
  let d: unknown = null;
  try { d = texto ? JSON.parse(texto) : null; } catch { d = null; }
  const base: DisposicionBarra = { ...DISPOSICION_INICIAL, pos: {}, quitados: [] };
  if (!d || typeof d !== 'object' || Array.isArray(d)) return base;
  const o = d as Record<string, unknown>;
  const pos: Record<string, Casilla> = {};
  if (o.pos && typeof o.pos === 'object' && !Array.isArray(o.pos)) {
    for (const [k, v] of Object.entries(o.pos as Record<string, unknown>)) {
      if (Array.isArray(v) && v.length === 2) {
        const f = entero(v[0]), c = entero(v[1]);
        if (f !== null && c !== null && f >= 0 && c >= 0) pos[k] = [f, c];
      }
    }
  }
  let divisores = base.divisores;
  if (Array.isArray(o.divisores) && o.divisores.length === 2) {
    const a = entero(o.divisores[0]), b = entero(o.divisores[1]);
    if (a !== null && b !== null && a >= 1 && b > a && b < COLUMNAS_MAX) divisores = [a, b];
  }
  return {
    filas: typeof o.filas === 'number' && Number.isFinite(o.filas) ? filasValidas(o.filas) : base.filas,
    pos, divisores, quitados: lista(o.quitados),
  };
}

/** Un rasgo que se usa en combate: tiene tiradas, salvación, usos o cuesta una acción, adicional o reacción (en su ficha o en su texto: usoTexto.ts). */
export function esAccionDeBarra(h: HabilidadPj): boolean {
  if (esConjuro(h)) return false;
  // Un rasgo casero sale si se usa (recetaDe); su recurso va con los contadores, no en la rejilla
  if (h.casero) return !h.casero.esRecurso && modoDeRasgo({ ...h.casero, coste: h.coste }).includes('boton');
  // Forma salvaje va siempre: aunque la ficha aún no le haya puesto contador (formaSalvaje.ts)
  return tiradasDe(h).length > 0 || !!h.salvacion || h.usosMax != null || /acci[oó]n|reacci[oó]n/i.test(h.coste ?? '') || esRasgoForma(h.nombre) || !!rasgoCirculo(h) || !!usoDe(h) || !!reglaUsoDe(h);
}

/** Un conjuro de la barra: los trucos, los preparados y los que siempre tiene (de un rasgo o de un objeto). */
export const esConjuroDeBarra = (h: HabilidadPj) => esConjuro(h) && (nivelDeConjuro(h) === 0 || !!h.preparado || !!h.origen || !!h.fuente || esAccionActiva(h));

export interface ContenidoBarra {
  acciones: HabilidadPj[];
  conjuros: HabilidadPj[];
  objetos: Objeto[];
}

/**
 * Lo que va en la rejilla para un personaje: sus rasgos de combate, sus conjuros (de menor a mayor nivel) y los objetos
 * que lleva y se pueden usar. `conjurosObjeto` son los de sus objetos (conjurosObjeto.ts). `conReceta`: los que la
 * app resuelve por su nombre (recetaDe), aunque la ficha aún no les haya puesto contador (Canalizar divinidad en una de antes).
 */
export function contenidoBarra(habilidades: HabilidadPj[], conjurosObjeto: HabilidadPj[], objetos: Objeto[], personajeId: string, conReceta: (h: HabilidadPj) => boolean = () => false, edicion: Edicion = '2014'): ContenidoBarra {
  // Lo que deja hacer un conjuro en marcha va delante
  const orden = (h: HabilidadPj) => (esAccionActiva(h) ? -1 : nivelDeConjuro(h));
  const conjuros = [...habilidades, ...conjurosObjeto].filter(esConjuroDeBarra);
  return {
    // Lo elegido que está siempre puesto (las mejoras del Simic Hybrid) no ocupa sitio
    acciones: habilidades.filter((h) => !mejoraSinUso(h) && !esSubidaDeOtro(h, habilidades) && (esAccionDeBarra(h) || (!esConjuro(h) && conReceta(h)))),
    conjuros: conjuros.map((h, i) => ({ h, i })).sort((a, b) => orden(a.h) - orden(b.h) || a.i - b.i).map((x) => x.h),
    objetos: objetos.filter((o) => o.propietario.tipo === 'personaje' && o.propietario.id === personajeId && !o.equipadoEn && (usable(o) || seLanza(o, edicion))),
  };
}

/** Los separadores que caben en esas columnas (en orden, con al menos una columna entre ellos y los bordes). */
export function divisoresEn(d: DisposicionBarra, columnas: number): [number, number] {
  // Una colocación de otra versión (o rota) puede no traerlos: los de partida
  const dv = Array.isArray(d.divisores) && d.divisores.length === 2 ? d.divisores : divisoresIniciales(columnas);
  const b = Math.max(2, Math.min(columnas - 1, dv[1]));
  const a = Math.max(1, Math.min(b - 1, dv[0]));
  return [a, b];
}

/** Las columnas de la zona de un grupo, de `ini` a `fin` (sin incluir). */
export function zonaDe(grupo: GrupoBarra, divisores: [number, number], columnas: number): [number, number] {
  return grupo === 'acciones' ? [0, divisores[0]] : grupo === 'conjuros' ? [divisores[0], divisores[1]] : [divisores[1], columnas];
}

export interface Colocacion {
  filas: number;
  columnas: number;
  divisores: [number, number];
  /** celdas[fila][columna]: el id de la entrada que hay, o null. */
  celdas: (string | null)[][];
  /** Lo que no ha cabido (la rejilla está llena): se ve en la bandeja de quitados. */
  sinSitio: string[];
  /** Lo quitado que sigue existiendo. */
  quitados: string[];
}

/**
 * Dónde va cada icono: primero los que tienen su casilla (si existe, cabe y no la ha cogido otro); luego los demás, en
 * el orden de la ficha, en el primer hueco de su zona (fila a fila) o, si su zona está llena, en el primer hueco que haya.
 */
export function colocarBarra(entradas: { id: string; grupo: GrupoBarra }[], d: DisposicionBarra, columnas: number): Colocacion {
  const cols = columnasValidas(columnas);
  const divisores = divisoresEn(d, cols);
  const celdas: (string | null)[][] = Array.from({ length: d.filas }, () => Array<string | null>(cols).fill(null));
  const fuera = new Set(d.quitados ?? []);
  const quitados = entradas.filter((e) => fuera.has(e.id)).map((e) => e.id);
  const pendientes: { id: string; grupo: GrupoBarra }[] = [];
  for (const e of entradas) {
    if (fuera.has(e.id)) continue;
    const p = (d.pos ?? {})[e.id];
    if (p && p[0] < d.filas && p[1] < cols && celdas[p[0]][p[1]] === null) celdas[p[0]][p[1]] = e.id;
    else pendientes.push(e);
  }
  const hueco = (ini: number, fin: number): Casilla | null => {
    for (let f = 0; f < d.filas; f++) for (let c = ini; c < fin; c++) if (celdas[f][c] === null) return [f, c];
    return null;
  };
  const sinSitio: string[] = [];
  for (const e of pendientes) {
    const [ini, fin] = zonaDe(e.grupo, divisores, cols);
    const h = hueco(ini, fin) ?? hueco(0, cols);
    if (h) celdas[h[0]][h[1]] = e.id; else sinSitio.push(e.id);
  }
  return { filas: d.filas, columnas: cols, divisores, celdas, sinSitio, quitados };
}

/** Las casillas de todo lo que está en la rejilla ahora (para que lo colocado solo se quede donde está). */
function fijar(c: Colocacion): Record<string, Casilla> {
  const pos: Record<string, Casilla> = {};
  c.celdas.forEach((fila, f) => fila.forEach((id, col) => { if (id) pos[id] = [f, col]; }));
  return pos;
}

/**
 * Lleva un icono a una casilla (arrastrar y soltar con la barra desbloqueada). Si la casilla tiene otro, se cambian de
 * sitio (o, si el que se mueve venía de la bandeja, el otro vuelve a caer solo en su zona). Lo que había quedado se fija.
 */
export function moverACasilla(d: DisposicionBarra, c: Colocacion, id: string, destino: Casilla): DisposicionBarra {
  const [f, col] = destino;
  if (f < 0 || f >= c.filas || col < 0 || col >= c.columnas) return d;
  const pos = fijar(c);
  const desde = pos[id];
  const otro = c.celdas[f][col];
  if (otro === id) return d;
  if (otro) {
    if (desde) pos[otro] = desde; else delete pos[otro];
  }
  pos[id] = [f, col];
  return { ...d, pos, quitados: d.quitados.filter((x) => x !== id) };
}

/** Quita un icono de la rejilla a la bandeja de quitados; lo demás se queda donde estaba. */
export function quitarEntrada(d: DisposicionBarra, c: Colocacion, id: string): DisposicionBarra {
  if (d.quitados.includes(id)) return d;
  const pos = fijar(c);
  delete pos[id];
  return { ...d, pos, quitados: [...d.quitados, id] };
}

/** Lo devuelve de la bandeja: cae solo en su zona (o en la casilla donde se suelte, con `moverACasilla`). */
export const devolverEntrada = (d: DisposicionBarra, id: string): DisposicionBarra => ({ ...d, quitados: d.quitados.filter((x) => x !== id) });

/**
 * Mueve un separador a otra columna, sin cruzarse con el otro ni salirse. Cada icono se queda en su zona (la de la
 * columna donde está ahora): lo que está a la derecha del separador se desplaza con él, lo de la izquierda se queda, y
 * si a una zona que encoge ya no le cabe algo, se recoloca en el primer hueco de esa misma zona (fila a fila). Una zona
 * solo encoge mientras le quepa lo que tiene: tantas casillas como iconos, como poco, y nunca menos de una columna.
 * `c` es la colocación de antes de empezar a arrastrar, así que ir y volver deja todo como estaba.
 */
export function moverDivisor(d: DisposicionBarra, c: Colocacion, cual: 0 | 1, columna: number): DisposicionBarra {
  const [a, b] = c.divisores;
  const zonaCol = (col: number) => (col < a ? 0 : col < b ? 1 : 2);
  const cuenta = [0, 0, 0];
  c.celdas.forEach((fila) => fila.forEach((id, col) => { if (id) cuenta[zonaCol(col)]++; }));
  const ancho = (z: number) => Math.max(1, Math.ceil(cuenta[z] / c.filas));
  const n = cual === 0
    ? Math.max(ancho(0), Math.min(b - ancho(1), columna))
    : Math.max(a + ancho(1), Math.min(c.columnas - ancho(2), columna));
  const antes = cual === 0 ? a : b;
  if (antes === n) return d;
  const divisores: [number, number] = cual === 0 ? [n, b] : [a, n];
  const delta = n - antes;
  const zona = (z: number): [number, number] => (z === 0 ? [0, divisores[0]] : z === 1 ? [divisores[0], divisores[1]] : [divisores[1], c.columnas]);
  // La zona de la derecha del separador que se mueve: sus iconos van con él
  const derecha = cual + 1;
  const pos: Record<string, Casilla> = {};
  const ocupada = new Set<string>();
  const fuera: { id: string; z: number }[] = [];
  c.celdas.forEach((fila, f) => fila.forEach((id, col) => {
    if (!id) return;
    const z = zonaCol(col);
    const nueva = z === derecha ? col + delta : col;
    const [ini, fin] = zona(z);
    if (nueva >= ini && nueva < fin) { pos[id] = [f, nueva]; ocupada.add(`${f}:${nueva}`); } else fuera.push({ id, z });
  }));
  for (const { id, z } of fuera) {
    const [ini, fin] = zona(z);
    hueco: for (let f = 0; f < c.filas; f++) for (let col = ini; col < fin; col++) {
      if (!ocupada.has(`${f}:${col}`)) { pos[id] = [f, col]; ocupada.add(`${f}:${col}`); break hueco; }
    }
  }
  return { ...d, pos, divisores };
}

/** Una fila más o menos, entre 1 y 5 (lo colocado se queda donde está; lo que estaba en la fila que se va, cae solo). */
export const cambiarFilas = (d: DisposicionBarra, c: Colocacion | null, delta: number): DisposicionBarra =>
  ({ ...d, ...(c ? { pos: fijar(c) } : {}), filas: filasValidas(d.filas + delta) });
