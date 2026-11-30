// La cámara del tablero (B1): dónde está el mundo en la pantalla y a qué zoom. Pura, sin PixiJS, para poder probarla.
//
// El mundo se mide en píxeles del mapa (los de la imagen guardada en Recursos); la pantalla, en píxeles del lienzo de
// la Mesa (los de diseño, ui/lienzo.ts). Un punto del mundo `m` sale en la pantalla en `m * zoom + (x, y)`.

export interface Camara {
  /** Dónde cae el punto (0, 0) del mundo, en píxeles de la pantalla. */
  x: number;
  y: number;
  zoom: number;
}

export interface Punto { x: number; y: number }
export interface Rect { x: number; y: number; ancho: number; alto: number }

export const ZOOM_MIN = 0.05;
export const ZOOM_MAX = 4;
/** Cuánto cambia el zoom por cada píxel de rueda (exponencial: la rueda va igual de suave lejos y cerca). */
export const ZOOM_POR_RUEDA = 0.0015;
/** Margen alrededor del mapa al encuadrarlo, en píxeles de la pantalla. */
export const MARGEN_ENCUADRE = 40;

export const limitarZoom = (z: number) => Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Number.isFinite(z) ? z : 1));

/** El punto del mundo que hay bajo este punto de la pantalla. */
export const aMundo = (c: Camara, p: Punto): Punto => ({ x: (p.x - c.x) / c.zoom, y: (p.y - c.y) / c.zoom });

/** Dónde sale en la pantalla este punto del mundo. */
export const aPantalla = (c: Camara, m: Punto): Punto => ({ x: m.x * c.zoom + c.x, y: m.y * c.zoom + c.y });

/** Cambia el zoom dejando quieto el punto de la pantalla `p` (el del cursor, con la rueda). */
export function zoomEn(c: Camara, zoom: number, p: Punto): Camara {
  const z = limitarZoom(zoom);
  const m = aMundo(c, p);
  return { x: p.x - m.x * z, y: p.y - m.y * z, zoom: z };
}

/** El zoom tras mover la rueda `deltaY` píxeles (hacia abajo aleja). */
export const zoomRueda = (zoom: number, deltaY: number) => limitarZoom(zoom * Math.exp(-deltaY * ZOOM_POR_RUEDA));

/** Mueve la cámara lo que se ha arrastrado en la pantalla. */
export const desplazar = (c: Camara, dx: number, dy: number): Camara => ({ ...c, x: c.x + dx, y: c.y + dy });

/** Pone este punto del mundo en el centro de la vista, sin cambiar el zoom. */
export function centrarEn(c: Camara, m: Punto, vista: { ancho: number; alto: number }): Camara {
  return { zoom: c.zoom, x: vista.ancho / 2 - m.x * c.zoom, y: vista.alto / 2 - m.y * c.zoom };
}

/**
 * La cámara que enseña entero este rectángulo del mundo, centrado y con margen. Nunca acerca más de 1 (un mapa pequeño
 * se ve a su tamaño, sin estirar la imagen).
 */
export function encuadrar(r: Rect, vista: { ancho: number; alto: number }, margen = MARGEN_ENCUADRE): Camara {
  const w = Math.max(1, vista.ancho - 2 * margen), h = Math.max(1, vista.alto - 2 * margen);
  const zoom = limitarZoom(Math.min(1, w / Math.max(1, r.ancho), h / Math.max(1, r.alto)));
  return centrarEn({ x: 0, y: 0, zoom }, { x: r.x + r.ancho / 2, y: r.y + r.alto / 2 }, vista);
}
