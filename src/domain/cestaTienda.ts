// La cesta del escaparate (rediseño de las tiendas, 2026-12-21): lo que el jugador va eligiendo antes de comprar.
// Cada línea es un artículo y de qué fila sale (la tienda o su trastienda, que se compran por separado porque son filas
// distintas). Nunca pasa de lo que queda; lo agotado o lo que ya no está en la tienda no cuenta.
import { pctDe, precioConPct, type Articulo, type Pct } from './tiendas';

export interface LineaCesta { id: string; tras: boolean; n: number }

/** Cuántos se pueden llevar de un artículo como mucho (sin límite: 99). */
export const maxDeArticulo = (a: Articulo) => (a.quedan == null ? 99 : Math.max(0, a.quedan));

/** Pone `n` unidades de un artículo en la cesta (0 la quita), sin pasar de lo que queda. */
export function ponerEnCesta(cesta: LineaCesta[], a: Articulo, tras: boolean, n: number): LineaCesta[] {
  const m = Math.max(0, Math.min(Math.floor(n), maxDeArticulo(a)));
  const es = (l: LineaCesta) => l.id === a.id && l.tras === tras;
  if (!m) return cesta.filter((l) => !es(l));
  return cesta.some(es) ? cesta.map((l) => (es(l) ? { ...l, n: m } : l)) : [...cesta, { id: a.id, tras, n: m }];
}

/** Las líneas con su artículo, sin las que ya no están o se han agotado (otro jugador pudo comprarlas). */
export function lineasVivas(cesta: LineaCesta[], deTienda: Articulo[], deTrastienda: Articulo[] = []) {
  return cesta
    .map((l) => ({ ...l, a: (l.tras ? deTrastienda : deTienda).find((x) => x.id === l.id) }))
    .filter((l): l is LineaCesta & { a: Articulo } => !!l.a && l.a.quedan !== 0)
    .map((l) => ({ ...l, n: Math.min(l.n, maxDeArticulo(l.a)) }));
}

/** La cesta guardada en el navegador (para no perderla al recargar); lo que no se entiende, fuera. */
export function leerCesta(texto: string | null): LineaCesta[] {
  try {
    const l = JSON.parse(texto ?? '[]') as unknown;
    if (!Array.isArray(l)) return [];
    return (l as Partial<LineaCesta>[]).filter((x): x is LineaCesta => !!x && typeof x.id === 'string' && Number.isInteger(x.n) && x.n! > 0).map((x) => ({ id: x.id, tras: !!x.tras, n: x.n }));
  } catch { return []; }
}

/** El total en piezas de cobre, ya con el descuento o recargo de la reputación. */
export const totalCesta = (lineas: { a: Articulo; n: number }[], pct: Pct) => lineas.reduce((s, l) => s + precioConPct(l.a.precioPo, pctDe(pct, l.a)) * l.n, 0);
