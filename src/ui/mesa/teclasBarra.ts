// Los números del teclado usan la barra de mano, como en BG3: del 1 al 0, las diez primeras casillas de la fila de arriba
// de la rejilla (cada una lleva su número, `data-tecla`); con Mayús, las de las armas en su orden. Es lo mismo que el
// clic del ratón, así que cada casilla hace lo de siempre (apuntar en el mapa, abrir su diálogo, avisar si no puede).
// Los objetos, que con el ratón piden doble clic porque se gastan, piden la tecla dos veces.

import { useEffect, useRef, type RefObject } from 'react';
import { useAvisar } from '../avisos';
import { tapado } from './teclasMesa';

/** La tecla de la columna `col` de la primera fila (1…9 y 0), o undefined si no le toca ninguna. */
export const teclaDeColumna = (fila: number, col: number): string | undefined => (fila === 0 && col >= 0 && col < 10 ? String((col + 1) % 10) : undefined);

/** Entre las dos pulsaciones de un objeto. */
const DOBLE_MS = 1500;

/** Qué casilla pide esa tecla: `code` y no `key`, porque con Mayús el 1 escribe «!» (y en otros teclados, otra cosa). */
export function teclaPedida(e: Pick<KeyboardEvent, 'code' | 'shiftKey' | 'ctrlKey' | 'metaKey' | 'altKey' | 'repeat'>): { arma: boolean; n: string } | null {
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return null;
  const m = /^(?:Digit|Numpad)([0-9])$/.exec(e.code);
  if (!m || (e.shiftKey && e.code.startsWith('Numpad'))) return null;
  return { arma: e.shiftKey, n: m[1] };
}

export function useTeclasBarra(raiz: RefObject<HTMLElement>, activa: boolean) {
  const avisar = useAvisar();
  const previa = useRef<{ casilla: string; hasta: number } | null>(null);
  useEffect(() => {
    if (!activa) return;
    const f = (e: KeyboardEvent) => {
      const pedida = teclaPedida(e);
      const t = e.target;
      if (!pedida || e.defaultPrevented || (t instanceof Element && t.closest('input, textarea, select, [contenteditable="true"]'))) return;
      if (tapado(document, false)) return;
      const boton = pedida.arma
        ? raiz.current?.querySelectorAll<HTMLElement>('.bm-armas > .bm-casilla')[Number(pedida.n) - 1]
        : raiz.current?.querySelector<HTMLElement>(`[data-tecla="${pedida.n}"] > .bm-ic-btn`);
      // Un hueco sin arma no es un botón
      if (!(boton instanceof HTMLButtonElement)) return;
      e.preventDefault();
      const nombre = boton.dataset.nombre ?? '';
      if (boton.dataset.doble !== undefined) {
        const p = previa.current;
        if (!p || p.casilla !== nombre || Date.now() > p.hasta) {
          previa.current = { casilla: nombre, hasta: Date.now() + DOBLE_MS };
          avisar(`${nombre}: pulsa ${pedida.n} otra vez para usarlo`);
          return;
        }
        previa.current = null;
      }
      // Con su sitio en la pantalla: los menús que abre la casilla salen junto a ella
      const r = boton.getBoundingClientRect();
      boton.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 0, clientX: r.left + r.width / 2, clientY: r.top }));
    };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, [raiz, activa, avisar]);
}
