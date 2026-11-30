// Lo que el lienzo necesita saber de una escena para pintarla (B1): el tamaño del mundo, el mapa de fondo y la
// cuadrícula. Las escenas de verdad (carpetas, escena activa, guardadas en tablas) llegan con M-1b en
// domain/escenas.ts; mientras, el tablero enseña una escena vacía. Puro.

import type { Documento } from '../domain/tipos';

/** Píxeles de una casilla de 5 pies cuando el mapa no dice otra cosa (el mismo que usaba la cuadrícula del boceto). */
export const PX_CASILLA = 70;
/** La escena vacía: un tablero de 40 × 30 casillas (200 × 150 pies). */
export const CASILLAS_VACIA = { ancho: 40, alto: 30 } as const;

export interface VistaEscena {
  /** El mundo, en píxeles: el del mapa o, sin mapa, el del tablero vacío. */
  ancho: number;
  alto: number;
  /** Píxeles por casilla de 5 pies. */
  pxCasilla: number;
  /** La imagen del mapa, si hay. */
  mapa?: { url: string; ancho: number; alto: number };
}

export const VISTA_VACIA: VistaEscena = {
  ancho: CASILLAS_VACIA.ancho * PX_CASILLA, alto: CASILLAS_VACIA.alto * PX_CASILLA, pxCasilla: PX_CASILLA,
};

/** La vista de un mapa de la biblioteca de recursos, con su cuadrícula si la tiene medida. Null si no es una imagen. */
export function vistaDeMapa(d: Pick<Documento, 'imagenUrl' | 'recurso'>): VistaEscena | null {
  const r = d.recurso;
  if (!d.imagenUrl || !r || !(r.ancho > 0) || !(r.alto > 0)) return null;
  const px = r.pxCasilla && r.pxCasilla > 0 ? r.pxCasilla : PX_CASILLA;
  return { ancho: r.ancho, alto: r.alto, pxCasilla: px, mapa: { url: d.imagenUrl, ancho: r.ancho, alto: r.alto } };
}

/** Las posiciones de las líneas de la cuadrícula en un eje de `largo` píxeles, empezando en 0. */
export function lineasCuadricula(largo: number, px: number): number[] {
  if (!(px > 0) || !(largo > 0)) return [];
  const n = Math.floor(largo / px);
  const lineas = Array.from({ length: n + 1 }, (_, i) => i * px);
  // El borde final, aunque la última casilla no esté entera
  if (lineas[lineas.length - 1] < largo) lineas.push(largo);
  return lineas;
}
