// Arrastrar con el puntero algo que flota en el lienzo (la ventana de una bolsa, la hoja de un personaje): avisa de cuánto se
// ha movido desde el principio, en píxeles de diseño (el lienzo está escalado).

import type { PointerEvent as RPE } from 'react';

/** Lo que hay que moverse para que cuente: un doble clic no mueve la ventana. */
const UMBRAL = 4;

export function arrastrarCon(e: RPE, escala: number, onMover: (dx: number, dy: number) => void, onFin?: () => void) {
  if (e.button !== 0) return;
  const x0 = e.clientX, y0 = e.clientY;
  let activo = false;
  const mov = (ev: PointerEvent) => {
    if (!activo && Math.hypot(ev.clientX - x0, ev.clientY - y0) < UMBRAL) return;
    activo = true;
    onMover((ev.clientX - x0) / escala, (ev.clientY - y0) / escala);
  };
  // También al perder la ventana (soltar en otra aplicación): si no, seguía al ratón sin botón pulsado
  const fin = () => {
    window.removeEventListener('pointermove', mov);
    window.removeEventListener('pointerup', fin);
    window.removeEventListener('pointercancel', fin);
    window.removeEventListener('blur', fin);
    if (activo) onFin?.();
  };
  window.addEventListener('pointermove', mov);
  window.addEventListener('pointerup', fin);
  window.addEventListener('pointercancel', fin);
  window.addEventListener('blur', fin);
}
