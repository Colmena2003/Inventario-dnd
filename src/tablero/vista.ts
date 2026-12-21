// Lo que el lienzo necesita saber de una escena para pintarla (B1): el tamaño del mundo, el mapa de fondo y la
// cuadrícula. Sale de una escena (domain/escenas.ts) con `vistaDeEscena`; sin escena, el tablero vacío. Puro.

import { CASILLAS_DEFECTO, colorHex, cuadriculaDe, hexANumero, PX_CASILLA_DEFECTO, tableroDe, type Escena } from '../domain/escenas';
import type { Documento } from '../domain/tipos';

/** Píxeles de una casilla de 5 pies cuando el mapa no dice otra cosa (el mismo que usaba la cuadrícula del boceto). */
export const PX_CASILLA = PX_CASILLA_DEFECTO;
/** La escena vacía: un tablero de 40 × 30 casillas (200 × 150 pies). */
export const CASILLAS_VACIA = CASILLAS_DEFECTO;

/** La cuadrícula ya resuelta, lista para dibujar. */
export interface RejillaVista {
  dx: number;
  dy: number;
  color: number;
  grosor: number;
  opacidad: number;
}

export interface VistaEscena {
  /** El mundo, en píxeles: el del mapa o, sin mapa, el del tablero vacío. */
  ancho: number;
  alto: number;
  /** Píxeles por casilla de 5 pies. */
  pxCasilla: number;
  /** La imagen del mapa, si hay. */
  mapa?: { url: string; ancho: number; alto: number };
  /** Cómo se dibuja la cuadrícula; sin ella, la de siempre. */
  rejilla?: RejillaVista;
  /** El color de fondo que ha elegido el Máster (fuera del mapa y alrededor); sin él, el paño oscuro de siempre. */
  fondo?: number;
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

/** La vista de una escena con su mapa (si lo tiene y sigue en Recursos) y su cuadrícula. */
export function vistaDeEscena(x: Escena | undefined, mapa: Documento | undefined): VistaEscena {
  const g = cuadriculaDe(x, mapa);
  const conMapa = mapa ? vistaDeMapa(mapa) : null;
  // El tamaño del mundo: el que eligió el Máster (en casillas enteras) o el del mapa; el mapa va a su tamaño, sin estirarse
  const t = tableroDe(x, conMapa ? mapa : undefined);
  return {
    ancho: t.ancho, alto: t.alto, pxCasilla: g.px,
    ...(conMapa?.mapa ? { mapa: conMapa.mapa } : {}),
    rejilla: { dx: g.dx, dy: g.dy, color: hexANumero(colorHex(g.color)), grosor: g.grosor, opacidad: g.opacidad },
    ...(x?.cuadricula?.fondo ? { fondo: hexANumero(t.fondo) } : {}),
  };
}

/**
 * ¿Pintan lo mismo? La vista se vuelve a sacar con cualquier cambio de la escena (abrir una puerta, la niebla, los
 * muros), y casi siempre sale igual; con la misma vista, el lienzo no repinta la cuadrícula, el fondo ni la visión.
 */
export function mismaVista(a: VistaEscena, b: VistaEscena): boolean {
  if (a === b) return true;
  const ra = a.rejilla, rb = b.rejilla;
  return a.ancho === b.ancho && a.alto === b.alto && a.pxCasilla === b.pxCasilla && a.fondo === b.fondo
    && a.mapa?.url === b.mapa?.url && a.mapa?.ancho === b.mapa?.ancho && a.mapa?.alto === b.mapa?.alto
    && ra?.dx === rb?.dx && ra?.dy === rb?.dy && ra?.color === rb?.color && ra?.grosor === rb?.grosor && ra?.opacidad === rb?.opacidad;
}

/**
 * Las posiciones de las líneas de la cuadrícula en un eje de `largo` píxeles, con las líneas movidas `desde` píxeles
 * (el desplazamiento de la cuadrícula). Los bordes del mapa no cuentan: los pinta el marco del lienzo.
 */
export function lineasCuadricula(largo: number, px: number, desde = 0): number[] {
  if (!(px > 0) || !(largo > 0)) return [];
  const d = ((desde % px) + px) % px;
  const lineas: number[] = [];
  for (let v = d; v <= largo + 1e-9; v += px) lineas.push(Math.round(v * 100) / 100);
  return lineas;
}
