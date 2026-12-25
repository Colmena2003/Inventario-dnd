// Ir de una casilla de objeto a otra con las flechas. Las casillas vacías no cuentan; se salta de una rejilla a la de al lado.

export type Flecha = 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight';
export const esFlecha = (k: string): k is Flecha => k === 'ArrowUp' || k === 'ArrowDown' || k === 'ArrowLeft' || k === 'ArrowRight';
export interface Caja { x: number; y: number }

/** La casilla más cercana hacia ese lado (por sus centros), con preferencia por la que está en la misma fila o columna. -1 si no hay. */
export function vecina(desde: Caja, cajas: Caja[], flecha: Flecha): number {
  const horizontal = flecha === 'ArrowLeft' || flecha === 'ArrowRight';
  const sentido = flecha === 'ArrowRight' || flecha === 'ArrowDown' ? 1 : -1;
  let mejor = -1, menos = Infinity;
  cajas.forEach((c, i) => {
    const avance = (horizontal ? c.x - desde.x : c.y - desde.y) * sentido;
    const desvio = Math.abs(horizontal ? c.y - desde.y : c.x - desde.x);
    if (avance < 4) return;
    const coste = avance + desvio * 3;
    if (coste < menos) { menos = coste; mejor = i; }
  });
  return mejor;
}

/** Lleva el foco a la casilla de ese lado, dentro de la misma ventana. */
export function irACasilla(el: Element, flecha: Flecha) {
  const casillas = [...(el.closest('[role="dialog"]') ?? document).querySelectorAll<HTMLElement>('.slot.has[tabindex]')].filter((x) => x !== el && x.getClientRects().length);
  const centro = (x: Element): Caja => { const r = x.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
  casillas[vecina(centro(el), casillas.map(centro), flecha)]?.focus();
}
