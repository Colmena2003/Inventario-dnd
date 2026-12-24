// Teclas que el lienzo comparte con el resto de la Mesa (sin React): si se está escribiendo y de quién es el Espacio.

/** Un campo donde se escribe: ahí las letras son letras, no atajos. */
export const CAMPO = 'input, textarea, select, [contenteditable="true"], [contenteditable=""]';

type ConClosest = { closest?: (s: string) => unknown };

/** ¿La pulsación va a un campo donde se escribe? */
export function escribiendo(t: EventTarget | null): boolean {
  const c = t as ConClosest | null;
  return !!c && typeof c.closest === 'function' && !!c.closest(CAMPO);
}

/**
 * Espacio mueve el mapa mientras se mantiene. ¿Se le quita al navegador lo que haría él (bajar la página o volver a
 * pulsar el botón que tiene el foco)? Sí, salvo en un campo y en un botón al que se ha llegado con el teclado (Tab), que
 * se ve marcado (`:focus-visible`): ahí Espacio sigue pulsándolo.
 */
export function espacioEsDelMapa(t: EventTarget | null): boolean {
  if (escribiendo(t)) return false;
  const m = t as { matches?: (s: string) => boolean; tagName?: string } | null;
  if (m && /^(BUTTON|A|SUMMARY)$/.test(m.tagName ?? '') && typeof m.matches === 'function') {
    try { return !m.matches(':focus-visible'); } catch { return true; }
  }
  return true;
}
