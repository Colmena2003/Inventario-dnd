// Las plantillas de área sobre el tablero (B5): el cono de Manos ardientes, la esfera de Bola de fuego, el cubo de Ola
// atronadora, la línea de Relámpago… Todo en casillas de la escena (1 casilla = 5 pies), igual que las fichas. Una
// plantilla sale del área del conjuro (alcances.ts) y de dónde la pone quien lo lanza; qué fichas pilla lo decide la
// regla de plantillas de la campaña (reglasMesa.ts: el centro de la casilla, al menos la mitad o cualquier trozo).

import type { Area } from './alcances';
import { fichasVivas } from './fichas';
import type { ReglaPlantilla } from './reglasMesa';
import type { Estado } from './tipos';

export interface Punto { x: number; y: number }

/** Una plantilla puesta, en casillas. `d` es la dirección (unitaria) del cono y de la línea. */
export type Plantilla =
  | { forma: 'circulo'; c: Punto; r: number }
  | { forma: 'cuadrado'; c: Punto; lado: number }
  | { forma: 'cono'; o: Punto; d: Punto; largo: number }
  | { forma: 'linea'; o: Punto; d: Punto; largo: number; ancho: number };

const PIES = 5;
/** [5e] La anchura de un cono en su extremo es su longitud: el medio ángulo es atan(1/2). */
export const MEDIO_ANGULO_CONO = Math.atan(0.5);

const norma = (p: Punto) => Math.hypot(p.x, p.y);
const unidad = (p: Punto): Punto => { const n = norma(p); return n > 1e-6 ? { x: p.x / n, y: p.y / n } : { x: 1, y: 0 }; };

/**
 * La plantilla de un área según dónde está quien lanza (`origen`, el centro de su ficha, con `radio` su medio tamaño) y
 * adónde apunta el puntero. Un área «personal» (Manos ardientes, Ola atronadora, Guardianes espirituales) sale de quien
 * lanza; las demás se ponen donde está el puntero. El cono y la línea salen siempre del borde de quien lanza hacia el
 * puntero; el cubo «personal» queda pegado a él en esa dirección.
 */
export function plantillaDe(area: Area, personal: boolean, origen: Punto | null, puntero: Punto, radio = 0.5): Plantilla {
  const L = area.pies / PIES;
  const desde = origen ?? puntero;
  const d = unidad({ x: puntero.x - desde.x, y: puntero.y - desde.y });
  const borde = origen ? { x: desde.x + d.x * radio, y: desde.y + d.y * radio } : desde;
  switch (area.forma) {
    case 'cono': return { forma: 'cono', o: borde, d, largo: L };
    case 'linea': return { forma: 'linea', o: borde, d, largo: L, ancho: (area.ancho ?? PIES) / PIES };
    case 'cubo': case 'cuadrado': {
      // Un cubo «personal»: una cara pegada a quien lanza, hacia el puntero (en recto, como en una cuadrícula)
      if (personal && origen) {
        const ejeX = Math.abs(d.x) >= Math.abs(d.y);
        const dir = ejeX ? { x: Math.sign(d.x) || 1, y: 0 } : { x: 0, y: Math.sign(d.y) || 1 };
        return { forma: 'cuadrado', c: { x: origen.x + dir.x * (radio + L / 2), y: origen.y + dir.y * (radio + L / 2) }, lado: L };
      }
      return { forma: 'cuadrado', c: puntero, lado: L };
    }
    // Esfera, cilindro, radio y emanación: un círculo; alrededor de quien lanza si es personal (desde su borde)
    default: return personal && origen ? { forma: 'circulo', c: origen, r: L + radio } : { forma: 'circulo', c: puntero, r: L };
  }
}

/** ¿Está ese punto (en casillas) dentro de la plantilla? */
export function dentro(p: Plantilla, x: number, y: number): boolean {
  const e = 1e-9;
  if (p.forma === 'circulo') return (x - p.c.x) ** 2 + (y - p.c.y) ** 2 <= p.r ** 2 + e;
  if (p.forma === 'cuadrado') return Math.abs(x - p.c.x) <= p.lado / 2 + e && Math.abs(y - p.c.y) <= p.lado / 2 + e;
  const vx = x - p.o.x, vy = y - p.o.y;
  const a = vx * p.d.x + vy * p.d.y; // a lo largo
  if (a < -e || a > p.largo + e) return false;
  const b = Math.abs(-vx * p.d.y + vy * p.d.x); // de lado
  if (p.forma === 'linea') return b <= p.ancho / 2 + e;
  return b <= a * Math.tan(MEDIO_ANGULO_CONO) + e;
}

/** ¿Toca la plantilla la casilla (columna, fila) según la regla? Con 10 × 10 puntos de muestra por casilla. */
export function tocaCasilla(p: Plantilla, col: number, fila: number, regla: ReglaPlantilla): boolean {
  if (regla === 'centro') return dentro(p, col + 0.5, fila + 0.5);
  let n = 0;
  for (let i = 0; i < 10; i++) {
    for (let j = 0; j < 10; j++) {
      if (dentro(p, col + (i + 0.5) / 10, fila + (j + 0.5) / 10)) {
        if (regla === 'cualquiera') return true;
        n++;
      }
    }
  }
  return n >= 50;
}

/** Lo que ocupa una ficha, en casillas. */
export interface Huella { x: number; y: number; ancho: number; alto: number }

/** ¿Pilla la plantilla a una ficha? Si toca alguna de sus casillas (una ficha menor que una casilla, por su centro). */
export function pillaFicha(p: Plantilla, f: Huella, regla: ReglaPlantilla): boolean {
  if (f.ancho < 1 || f.alto < 1) return dentro(p, f.x + f.ancho / 2, f.y + f.alto / 2);
  // Las casillas de la propia ficha (puede no estar alineada con la rejilla: medias casillas)
  for (let j = 0; j < Math.ceil(f.alto); j++) {
    for (let i = 0; i < Math.ceil(f.ancho); i++) if (tocaCasilla(p, f.x + i, f.y + j, regla)) return true;
  }
  return false;
}

/**
 * Los actores que pilla una plantilla en una escena, en el orden de sus fichas. `tam` da lo que ocupa cada ficha
 * (fichas.ts, casillasDe). `excluir`: quien lanza un cono, una línea o un cubo desde sí mismo no está en su área.
 */
export function actoresEnPlantilla(e: Estado, escenaId: string | undefined, p: Plantilla, regla: ReglaPlantilla,
  tam: (f: { actorId: string; tam?: { ancho: number; alto: number } }) => { ancho: number; alto: number }, excluir?: string): string[] {
  const ids: string[] = [];
  for (const f of fichasVivas(e, escenaId)) {
    if (f.actorId === excluir || ids.includes(f.actorId)) continue;
    if (pillaFicha(p, { x: f.x, y: f.y, ...tam(f) }, regla)) ids.push(f.actorId);
  }
  return ids;
}

/** ¿Sale de quien lanza (y quien lanza no queda dentro)? El cono, la línea y el cubo personal. */
export const saleDeQuienLanza = (area: Area, personal: boolean) =>
  area.forma === 'cono' || area.forma === 'linea' || (personal && (area.forma === 'cubo' || area.forma === 'cuadrado'));
