// Lo que el editor de tiendas del Máster (ui/tiendas/CrearTienda.tsx) hace con el género, sin pantalla:
//   · vaciar la tienda entera, solo la estantería o solo la trastienda (lo secreto cuenta siempre como trastienda);
//   · convertir un objeto recién hecho en el editor completo de objetos en un artículo a la venta, y, cuando no hay un
//     editor de tienda abierto (p. ej. desde el escaparate), las dos acciones que lo guardan: la ficha nueva de la
//     Biblioteca (`bib-crear`) y la tienda con el artículo (`guardar-tienda`), con lo secreto solo en la trastienda.

import { datosFicha } from './biblioteca';
import { NOMBRE_MAX } from './accionesBiblioteca';
import type { CuerpoAccionBiblioteca } from './accionesBiblioteca';
import type { CuerpoAccionTiendas } from './accionesTiendas';
import { precioSugeridoPo, requisitoCompleto, trastiendaDe, type Articulo, type Tienda } from './tiendas';
import type { DatosFicha, Objeto } from './tipos';

/** Dónde está una línea del género mientras se edita: lo secreto va siempre a la trastienda. */
export interface SitioLinea { dentro?: boolean; secreto?: boolean }
export type Vaciado = 'todo' | 'estanteria' | 'trastienda';

export const enTrastienda = (l: SitioLinea) => !!(l.dentro || l.secreto);

/** Cuántas líneas hay en la estantería y cuántas en la trastienda. */
export function contarSitios(l: readonly SitioLinea[]): { estanteria: number; trastienda: number } {
  const trastienda = l.filter(enTrastienda).length;
  return { estanteria: l.length - trastienda, trastienda };
}

/** El género que queda al vaciar la tienda entera o uno de sus dos sitios. */
export function vaciarLineas<T extends SitioLinea>(l: readonly T[], que: Vaciado): T[] {
  if (que === 'todo') return [];
  return l.filter((x) => (que === 'trastienda' ? !enTrastienda(x) : enTrastienda(x)));
}

/**
 * El género que se guarda si la tienda ha cambiado con el editor abierto (alguien ha comprado o vendido, o ha llegado la
 * reposición): las existencias que el Máster no ha tocado son las de ahora, no las de cuando lo abrió, y lo que la party ha
 * vendido mientras sigue en la tienda.
 */
export function generoAlDia<T extends { id: string; quedan?: number }>(alAbrir: readonly T[], ahora: readonly T[], editado: readonly T[]): T[] {
  const de = (l: readonly T[], id: string) => l.find((x) => x.id === id);
  const lineas = editado.map((x) => {
    const antes = de(alAbrir, x.id), hoy = de(ahora, x.id);
    if (!antes || !hoy || x.quedan !== antes.quedan || hoy.quedan === x.quedan) return x;
    const { quedan: _q, ...resto } = x;
    return (hoy.quedan == null ? resto : { ...resto, quedan: hoy.quedan }) as T;
  });
  return [...lineas, ...ahora.filter((x) => !de(alAbrir, x.id) && !de(editado, x.id))];
}

/** Lo que el Máster decide al poner a la venta un objeto nuevo: si la party lo ve en la Biblioteca, dónde va, precio y existencias. */
export interface ObjetoParaTienda {
  datos: DatosFicha;
  /** A la vista en la Biblioteca; si no, secreto (y entonces solo puede ir a la trastienda). */
  aLaVista: boolean;
  /** En la trastienda (lo secreto va siempre). */
  dentro?: boolean;
  /** Sin él, el precio sugerido (su valor o, si no tiene, el de su rareza). */
  precioPo?: number;
  /** Sin él, sin límite. */
  quedan?: number;
}

/** Los datos de ficha de un objeto del editor completo, o por qué no valen para la Biblioteca. */
export function datosParaTienda(o: Objeto): { ok: true; datos: DatosFicha } | { ok: false; motivo: string } {
  const nombre = o.nombre.trim();
  if (!nombre) return { ok: false, motivo: 'Ponle un nombre' };
  if (nombre.length > NOMBRE_MAX) return { ok: false, motivo: `El nombre es demasiado largo (hasta ${NOMBRE_MAX} letras)` };
  return { ok: true, datos: { ...datosFicha(o), nombre } };
}

/** El artículo a la venta (con su sitio) para un objeto nuevo que sale de la ficha `fichaId`. */
export function articuloNuevo(o: ObjetoParaTienda, fichaId: string, articuloId: string): Articulo & SitioLinea {
  const precio = o.precioPo != null && Number.isFinite(o.precioPo) && o.precioPo >= 0 ? o.precioPo : precioSugeridoPo(o.datos);
  const quedan = o.quedan != null && Number.isFinite(o.quedan) && o.quedan >= 0 ? Math.floor(o.quedan) : undefined;
  return {
    id: articuloId, datos: o.datos, fichaId, precioPo: Math.round(precio * 100) / 100,
    ...(quedan != null ? { quedan } : {}),
    ...(!o.aLaVista ? { secreto: true, dentro: true } : o.dentro ? { dentro: true } : {}),
  };
}

/**
 * Las dos acciones que crean la ficha en la Biblioteca y ponen el objeto a la venta en una tienda ya guardada (sin
 * editor de tienda abierto). La tienda se vuelve a guardar tal cual con el artículo añadido; si va a la trastienda y
 * aún no tiene, se le abre una (cerrada, con el requisito que ya tuviera).
 */
export function accionesObjetoEnTienda(
  tiendas: readonly Tienda[], t: Tienda, o: ObjetoParaTienda, ids: { fichaId: string; articuloId: string },
): { biblioteca: CuerpoAccionBiblioteca; tienda: CuerpoAccionTiendas } {
  const { secreto: _s, dentro, ...articulo } = articuloNuevo(o, ids.fichaId, ids.articuloId);
  const biblioteca: CuerpoAccionBiblioteca = { tipo: 'bib-crear', fichas: [{ id: ids.fichaId, datos: o.datos, ...(o.aLaVista ? { aLaVista: true } : {}) }] };
  const { id: _i, creada: _c, actualizada: _a, ...datos } = t;
  if (!dentro) return { biblioteca, tienda: { tipo: 'guardar-tienda', tiendaId: t.id, datos: { ...datos, articulos: [...t.articulos, articulo] } } };
  const tras = trastiendaDe([...tiendas], t);
  const req = requisitoCompleto([...tiendas], t);
  return {
    biblioteca,
    tienda: {
      tipo: 'guardar-tienda', tiendaId: t.id,
      datos: { ...datos, ...(req ? { requisito: req } : {}) },
      trastienda: { nombre: tras?.nombre ?? `${t.nombre.trim()} · trastienda`, articulos: [...(tras?.articulos ?? []), articulo], ...(tras?.abierta ? { abierta: true } : {}) },
    },
  };
}
