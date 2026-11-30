// Los mosaicos del mapa (B1): una imagen grande se parte en trozos de 2048 px como mucho, porque muchas tabletas no
// aceptan texturas de más de 4096 u 8192 px (prueba de A.6, docs/vtt/DECISIONES-TABLERO.md §1). Puro.

import type { Rect } from './camara';

export const LADO_MOSAICO = 2048;

/** Los trozos en que se parte una imagen de `ancho` × `alto`, de izquierda a derecha y de arriba abajo. */
export function mosaicos(ancho: number, alto: number, lado = LADO_MOSAICO): Rect[] {
  const w = Math.max(0, Math.floor(ancho)), h = Math.max(0, Math.floor(alto)), l = Math.max(1, Math.floor(lado));
  const trozos: Rect[] = [];
  for (let y = 0; y < h; y += l) {
    for (let x = 0; x < w; x += l) trozos.push({ x, y, ancho: Math.min(l, w - x), alto: Math.min(l, h - y) });
  }
  return trozos;
}
