// Tiendas en el tablero de investigación (encargo de las tiendas, punto 9; 2026-12-14). El tablero lo engancha la Mesa
// («Pide a la Mesa» de ESTADO-COFRE.md): aquí quedan los datos preparados, sin tocar el tablero.
//   · `tienda`: una tienda (de la lista; la trastienda va con la suya). Id: el de la tienda.
//   · `vendedor`: quien atiende una tienda. Id: el de la tienda (el vendedor escrito vive en ella). Si es una persona
//     del registro de la party (`vendedorId`), mejor traerla como `conocido`: `enlaceVendedor` lo dice.
//   · `articulo`: un objeto de una tienda. Id: `tiendaId:articuloId`. Si sale de una ficha de la Biblioteca (`fichaId`),
//     mejor traerla como `objeto`: `enlaceArticulo` lo dice.
// Solo se ve lo que quien mira tiene a la vista: al jugador ya no le llegan las tiendas cerradas ni la trastienda
// cerrada (tablas.ts), y aun así aquí se vuelven a filtrar por si se mira con el estado entero del Máster.
import { NOMBRE_DISENO, tiendasDeLista, vendedorDe, type Tienda } from './tiendas';
import type { Estado } from './tipos';

export type TipoEnlaceTienda = 'tienda' | 'vendedor' | 'articulo';
export const TIPOS_ENLACE_TIENDA: readonly TipoEnlaceTienda[] = ['tienda', 'vendedor', 'articulo'];
export const NOMBRE_ENLACE_TIENDA: Record<TipoEnlaceTienda, string> = { tienda: 'Tienda', vendedor: 'Vendedor', articulo: 'Objeto de tienda' };

/** Lo que enseña la ficha clavada en el tablero (como las de Investigacion.tsx). `fuera`: existe, pero no a tu vista. */
export interface FichaTablero { nombre: string; sub?: string; imagenUrl?: string; fuera?: true }
const FUERA: FichaTablero = { nombre: 'Algo que no tienes a la vista', fuera: true };

type E = Pick<Estado, 'tiendas' | 'conocidos'>;
const ve = (t: Tienda | undefined, esDm: boolean) => !!t && (esDm || !!t.abierta);
const tiendaPorId = (e: E, id: string) => (e.tiendas ?? []).find((t) => t.id === id);
/** La tienda de la lista a la que pertenece (la trastienda, a la suya). */
const principal = (e: E, t: Tienda) => (t.de ? tiendaPorId(e, t.de) ?? t : t);
const lugar = (t: Tienda) => [t.ciudad, NOMBRE_DISENO[t.diseno ?? 'taller']].filter(Boolean).join(' · ');

/** La ficha de una tienda, un vendedor o un objeto de tienda; null si ya no existe. */
export function fichaTiendaTablero(e: E, tipo: TipoEnlaceTienda, id: string, esDm: boolean): FichaTablero | null {
  if (tipo === 'articulo') {
    const [tid, aid] = id.split(':');
    const t = tiendaPorId(e, tid);
    const a = t?.articulos.find((x) => x.id === aid);
    if (!t || !a) return null;
    if (!ve(t, esDm) || (t.de && !ve(tiendaPorId(e, t.de), esDm))) return FUERA;
    return { nombre: a.datos.nombre, sub: `${t.de ? 'Trastienda de ' : ''}${principal(e, t).nombre}`, ...(a.datos.imagenUrl ? { imagenUrl: a.datos.imagenUrl } : {}) };
  }
  const t = tiendaPorId(e, id);
  if (!t || t.de) return null;
  if (!ve(t, esDm)) return FUERA;
  if (tipo === 'tienda') return { nombre: t.nombre, sub: lugar(t) || 'Tienda' };
  const v = vendedorDe(e, t);
  if (!v) return null;
  return { nombre: v.nombre, sub: `${v.oficio ? `${v.oficio} · ` : ''}${t.nombre}`, ...(v.imagenUrl ? { imagenUrl: v.imagenUrl } : {}) };
}

/** Lo que se puede traer al tablero, por tipo: solo lo que quien mira tiene a la vista. */
export function traiblesTienda(e: E, tipo: TipoEnlaceTienda, esDm: boolean): { id: string; nombre: string; sub?: string; imagenUrl?: string }[] {
  const lista = tiendasDeLista(e.tiendas ?? []).filter((t) => ve(t, esDm));
  if (tipo === 'tienda' || tipo === 'vendedor') {
    return lista.flatMap((t) => { const f = fichaTiendaTablero(e, tipo, t.id, esDm); return f && !f.fuera ? [{ id: t.id, ...f }] : []; });
  }
  // Los objetos: los de la tienda y los de su trastienda, si está abierta (o si mira el Máster)
  const conTras = (e.tiendas ?? []).filter((t) => ve(t, esDm) && (!t.de || ve(tiendaPorId(e, t.de), esDm)));
  return conTras.flatMap((t) => t.articulos.map((a) => ({ id: `${t.id}:${a.id}`, ...fichaTiendaTablero(e, 'articulo', `${t.id}:${a.id}`, esDm)! })));
}

/** Si el vendedor es una persona del registro de la party, lo mejor es traerla como `conocido` (su ficha de verdad). */
export function enlaceVendedor(e: E, tiendaId: string): { tipo: 'conocido' | 'vendedor'; id: string } {
  const t = tiendaPorId(e, tiendaId);
  return t && !t.vendedor?.nombre && t.vendedorId ? { tipo: 'conocido', id: t.vendedorId } : { tipo: 'vendedor', id: tiendaId };
}

/** Si el objeto sale de una ficha de la Biblioteca, lo mejor es traerla como `objeto` (abre su ficha de verdad). */
export function enlaceArticulo(e: E, tiendaId: string, articuloId: string): { tipo: 'objeto' | 'articulo'; id: string } {
  const a = tiendaPorId(e, tiendaId)?.articulos.find((x) => x.id === articuloId);
  return a?.fichaId ? { tipo: 'objeto', id: a.fichaId } : { tipo: 'articulo', id: `${tiendaId}:${articuloId}` };
}
