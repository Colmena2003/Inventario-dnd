// Lo que todos los atajos de teclado de la Mesa miran antes de hacer nada (revisión del tablero en PC, 2026-12-24):
// si se está escribiendo, si hay una ventana o un cajón encima del mapa y si la tecla está mantenida. Y que un botón
// pulsado con el ratón no se quede con el foco: si no, Espacio (mover el mapa) e Intro (pasar el turno) lo volvían a pulsar.

import { useEffect } from 'react';
import { escribiendo } from '../../tablero/teclas';

export { escribiendo, espacioEsDelMapa } from '../../tablero/teclas';

/** Lo que se mira de una pulsación (un `KeyboardEvent`, o uno inventado en las pruebas). */
export interface Pulsacion {
  key: string;
  repeat: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  defaultPrevented: boolean;
  target: EventTarget | null;
}

type ConClosest = { closest?: (s: string) => unknown };
type Buscador = { querySelector: (s: string) => unknown };

/** Una ventana (las de `useEscape`) o una pantalla del Máster (mapas, bestiario…: Mesa.tsx) abiertas encima del mapa. */
export const VENTANA = '[aria-modal="true"], .mesa-pantalla';
/** Lo mismo, o un cajón de la tira abierto. */
export const ENCIMA = `${VENTANA}, .mesa-tv-cajon`;

/** ¿Hay algo encima del mapa? `cajones: false` solo cuenta las ventanas (los cajones dejan el mapa a la vista). */
export function tapado(doc: Buscador = document, cajones = true): boolean {
  return !!doc.querySelector(cajones ? ENCIMA : VENTANA);
}

/** La hoja de un personaje sobre el tablero (HojasMesa.tsx): deja el mapa a la vista, pero con el foco dentro las teclas son suyas. */
export const HOJA = '.hm-ventana';
/** ¿La pulsación sale de una hoja? Supr, Intro o las flechas ahí no tocan las fichas elegidas ni el turno. */
export function enHoja(t: EventTarget | null): boolean {
  const c = t as ConClosest | null;
  return !!c && typeof c.closest === 'function' && !!c.closest(HOJA);
}

/**
 * ¿Un atajo de la Mesa tiene que callarse? Sí si otro ya la ha usado, si va con Ctrl/Alt/Cmd (salvo `conCtrl`), si se
 * escribe, si el foco está en una hoja, si la tecla está mantenida (salvo `repetir`, para las flechas) o si hay una ventana o un cajón encima (con
 * `cajones: false`, solo una ventana).
 */
export function callarAtajo(e: Pulsacion, op: { repetir?: boolean; cajones?: boolean; conCtrl?: boolean } = {}, doc: Buscador = document): boolean {
  if (e.defaultPrevented) return true;
  if (!op.conCtrl && (e.ctrlKey || e.metaKey || e.altKey)) return true;
  if (e.repeat && !op.repetir) return true;
  if (escribiendo(e.target) || enHoja(e.target)) return true;
  return tapado(doc, op.cajones ?? true);
}

/**
 * Donde el foco se queda tras un clic: las ventanas y las hojas (guardan su foco) y las ventanitas sobre el mapa que escuchan sus
 * propias teclas (cuántas criaturas poner, la altura…: tras pulsar «+» se sigue tecleando la cifra).
 */
export const GUARDA_FOCO = `[aria-modal="true"], .mf-flotante, ${HOJA}`;

/** ¿Hay que soltar el foco del botón tras este clic? Solo con el ratón (`detail > 0`) y fuera de lo que guarda su foco. */
export function soltarFocoTrasClic(e: { detail: number; target: EventTarget | null }, activo: unknown): Element | null {
  if (e.detail <= 0) return null;
  const c = e.target as ConClosest | null;
  const b = c && typeof c.closest === 'function' ? c.closest('button, [role="button"]') as (Element & ConClosest) | null : null;
  if (!b || b !== activo) return null;
  if (b.closest?.(GUARDA_FOCO)) return null;
  return b;
}

/**
 * En toda la Mesa: un botón pulsado con el ratón (la tira, la cinta, los cajones, la barra) suelta el foco. Así Intro
 * pasa el turno y Espacio mueve el mapa en vez de volver a pulsarlo. Con el teclado (Tab), el foco se queda.
 */
export function useSoltarFocoTrasClic() {
  useEffect(() => {
    const f = (e: MouseEvent) => {
      const b = soltarFocoTrasClic(e, document.activeElement);
      if (b instanceof HTMLElement) b.blur();
    };
    window.addEventListener('click', f);
    return () => window.removeEventListener('click', f);
  }, []);
}
