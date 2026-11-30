// Las reglas de mesa del tablero (B1, M-1f): lo que depende del gusto del Máster y no de la edición. Se eligen en el
// asistente de campaña (paso «Reglas de la mesa») y en Ajustes › Reglas de la partida, cada opción con un ejemplo
// animado (diseno/Tablero.dc.html §3). Se guardan en party.reglas.mesa; lo que falte vale lo de por defecto.
// Las primeras: diagonales y plantillas de área. Las candidatas (flanqueo, PV de monstruos, iniciativa por grupos,
// crítico, carga variante, descansos) esperan a que la dueña diga cuáles entran. Puro.

import type { Estado } from './tipos';

/** Cuánto cuesta una casilla en diagonal: siempre 5 pies (Manual del jugador) o 5-10-5 alternas (Guía del Máster). */
export type ReglaDiagonal = '5' | '5-10-5';
/** Qué casillas toca un área: las de centro cubierto, las cubiertas al menos a medias o cualquiera que toque. */
export type ReglaPlantilla = 'centro' | 'mitad' | 'cualquiera';

export interface ReglasMesa {
  diagonales?: ReglaDiagonal;
  plantillas?: ReglaPlantilla;
}

export const REGLAS_MESA_DEFECTO: Required<ReglasMesa> = { diagonales: '5', plantillas: 'centro' };

/** Las opciones de cada regla, en el orden en que se enseñan (la primera, la de por defecto). */
export const OPCIONES_REGLAS_MESA = {
  diagonales: [
    { id: '5', nombre: 'Siempre 5 pies', texto: 'Como en el Manual del jugador: cada casilla cuesta lo mismo.' },
    { id: '5-10-5', nombre: '5-10-5, alternas', texto: 'Regla opcional de la Guía del Máster: la segunda diagonal cuesta 10.' },
  ],
  plantillas: [
    { id: 'centro', nombre: 'El centro de la casilla', texto: 'Cuenta si el área cubre su centro.' },
    { id: 'mitad', nombre: 'Al menos la mitad', texto: 'Cuenta si el área cubre media casilla o más.' },
    { id: 'cualquiera', nombre: 'Cualquier parte', texto: 'Basta con que el área toque la casilla.' },
  ],
} as const satisfies { [K in keyof ReglasMesa]-?: readonly { id: NonNullable<ReglasMesa[K]>; nombre: string; texto: string }[] };

export const reglasMesaDe = (e: Estado): Required<ReglasMesa> => ({ ...REGLAS_MESA_DEFECTO, ...(e.party.reglas?.mesa ?? {}) });

/** Por qué no valen estas reglas (null si valen). */
export function motivoReglasMesa(r: ReglasMesa): string | null {
  for (const k of Object.keys(r) as (keyof ReglasMesa)[]) {
    const opciones = OPCIONES_REGLAS_MESA[k] as readonly { id: string }[] | undefined;
    if (!opciones) return 'Esa regla de mesa no existe';
    if (r[k] !== undefined && !opciones.some((o) => o.id === r[k])) return 'Esa opción de la regla de mesa no existe';
  }
  return null;
}

// ── Distancias en la cuadrícula ───────────────────────────────────

/**
 * Los pies que cuesta ir de una casilla a otra que está `dx` casillas a un lado y `dy` al otro, en línea recta por la
 * cuadrícula (las diagonales primero). Con '5-10-5', una de cada dos diagonales cuesta 10. `diagonalesPrevias`: las
 * que ya se llevan en este movimiento (la cuenta sigue al medir por tramos).
 */
export function piesEntreCasillas(dx: number, dy: number, regla: ReglaDiagonal, diagonalesPrevias = 0): number {
  const a = Math.abs(Math.round(dx)), b = Math.abs(Math.round(dy));
  const diag = Math.min(a, b), recto = Math.max(a, b) - diag;
  if (regla === '5') return (diag + recto) * 5;
  // Las diagonales pares de la cuenta total (2.ª, 4.ª…) cuestan 10
  const pares = Math.floor((diagonalesPrevias + diag) / 2) - Math.floor(diagonalesPrevias / 2);
  return (diag + recto) * 5 + pares * 5;
}

// ── Plantillas de área ────────────────────────────────────────────

/** Un área en píxeles del mapa. De momento la esfera/cilindro (círculo); el resto llega con B5. */
export interface AreaCirculo { tipo: 'circulo'; cx: number; cy: number; r: number }

/** Las casillas (columna, fila) que toca un área, según la regla. `px`, `dx`, `dy`: la cuadrícula de la escena. */
export function casillasEnArea(area: AreaCirculo, regla: ReglaPlantilla, g: { px: number; dx?: number; dy?: number }): [number, number][] {
  const { px } = g, ox = g.dx ?? 0, oy = g.dy ?? 0;
  const dentro = (x: number, y: number) => (x - area.cx) ** 2 + (y - area.cy) ** 2 <= area.r ** 2 + 1e-9;
  const c0 = Math.floor((area.cx - area.r - ox) / px), c1 = Math.floor((area.cx + area.r - ox) / px);
  const f0 = Math.floor((area.cy - area.r - oy) / px), f1 = Math.floor((area.cy + area.r - oy) / px);
  const res: [number, number][] = [];
  for (let f = f0; f <= f1; f++) {
    for (let c = c0; c <= c1; c++) {
      const x0 = ox + c * px, y0 = oy + f * px;
      let toca: boolean;
      if (regla === 'centro') toca = dentro(x0 + px / 2, y0 + px / 2);
      else if (regla === 'cualquiera') {
        // El punto de la casilla más cercano al centro del círculo (y que no sea solo rozar el borde)
        const nx = Math.min(Math.max(area.cx, x0), x0 + px), ny = Math.min(Math.max(area.cy, y0), y0 + px);
        toca = (nx - area.cx) ** 2 + (ny - area.cy) ** 2 < area.r ** 2 - 1e-9;
      } else {
        // Al menos la mitad: se cuenta en una rejilla de 10 × 10 puntos dentro de la casilla
        let n = 0;
        for (let i = 0; i < 10; i++) for (let j = 0; j < 10; j++) if (dentro(x0 + (i + 0.5) * px / 10, y0 + (j + 0.5) * px / 10)) n++;
        toca = n >= 50;
      }
      if (toca) res.push([c, f]);
    }
  }
  return res;
}
