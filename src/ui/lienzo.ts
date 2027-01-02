// Medidas del lienzo. El diseño es de 1080 de alto y al menos 1920 de ancho: se escala para llenar el alto de la
// ventana y, si la ventana es más apaisada que 16:9 (lo normal con las barras del navegador), el lienzo se
// ensancha en vez de dejar franjas a los lados. Las pantallas reparten ese ancho extra.
//
// Modo compacto (A5.3, tableta): en una pantalla pequeña el lienzo de 1920 se vería a la mitad o menos y la letra no
// se leería. Donde se permite (solo la Mesa: el Cofre sigue pensado para escritorio, DECISIONES.md §6), el diseño pasa
// a ser de al menos 480 × 720 y el lienzo toma la forma de la pantalla, así que la letra y los botones salen a su tamaño.

import { createContext, useContext, useLayoutEffect, useState } from 'react';

export const ALTO = 1080;
export const ANCHO_MIN = 1920;
/** Más allá (pantallas ultrapanorámicas) el lienzo se centra: las filas se harían demasiado largas. */
export const ANCHO_MAX = 2560;
/** El diseño mínimo del modo compacto: cabe un móvil en vertical y una tableta en las dos posiciones. */
export const COMPACTO = { ancho: 480, alto: 720 } as const;
/** Un móvil apaisado no llega ni con mucho a 720 de alto: la letra saldría a la mitad. Ahí el diseño baja hasta este alto. */
export const ALTO_APAISADO = 560;
/** Lo más que se agranda el diseño compacto. Sin tope, una tableta en vertical salía a 1,64: un móvil ampliado, con la barra
 *  comiéndose el mapa y sitio para dos o tres turnos. */
export const ESCALA_MAX_COMPACTO = 1.15;
/** Por debajo de este ancho de ventana (en px de CSS) la Mesa pasa a compacta; con pantalla táctil, un poco antes. */
export const CORTE_COMPACTO = 1280;
export const CORTE_COMPACTO_TACTIL = 1400;

export interface Lienzo {
  escala: number;
  /** Ancho del lienzo en píxeles de diseño, de ANCHO_MIN a ANCHO_MAX (en compacto, desde COMPACTO.ancho). */
  ancho: number;
  /** Alto del lienzo en píxeles de diseño: ALTO, salvo en compacto, que llena la pantalla. */
  alto: number;
  compacto: boolean;
}

/** Si una ventana de ese ancho debe usar el modo compacto. */
export const esPantallaCompacta = (anchoVentana: number, tactil: boolean) =>
  anchoVentana < (tactil ? CORTE_COMPACTO_TACTIL : CORTE_COMPACTO);

/** Un móvil apaisado: ancho de sobra y muy poco alto. La barra de mano va en una sola fila para no comerse el mapa. */
export const esApaisado = (l: Pick<Lienzo, 'compacto' | 'ancho' | 'alto'>) => l.compacto && l.alto < 660 && l.ancho >= 900;

/** Las medidas para una ventana de w × h px; `compacto`, si se usa el modo compacto. */
export function medirLienzo(w: number, h: number, compacto: boolean): Lienzo {
  // Una ventana minimizada u oculta al cargar mide 0: la escala saldría NaN
  const vw = w || ANCHO_MIN, vh = h || ALTO;
  if (compacto) {
    // Entre los dos altos, a tamaño natural; por debajo del apaisado, encoge
    const escala = Math.min(ESCALA_MAX_COMPACTO, vw / COMPACTO.ancho, Math.max(vh / COMPACTO.alto, Math.min(1, vh / ALTO_APAISADO)));
    return { escala, ancho: Math.max(COMPACTO.ancho, Math.floor(vw / escala)), alto: Math.max(ALTO_APAISADO, Math.floor(vh / escala)), compacto: true };
  }
  const escala = Math.min(vh / ALTO, vw / ANCHO_MIN);
  const ancho = Math.round(Math.min(ANCHO_MAX, Math.max(ANCHO_MIN, vw / escala)));
  return { escala, ancho, alto: ALTO, compacto: false };
}

const tactil = () => typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
const medir = (permitirCompacto: boolean) =>
  medirLienzo(window.innerWidth, window.innerHeight, permitirCompacto && esPantallaCompacta(window.innerWidth || ANCHO_MIN, tactil()));

/** `permitirCompacto`: la pantalla abierta sabe colocarse en modo compacto (de momento, solo la Mesa). */
export function useMedidasLienzo(permitirCompacto = false) {
  const [m, setM] = useState(() => medir(permitirCompacto));
  useLayoutEffect(() => {
    const f = () => setM(medir(permitirCompacto));
    f();
    window.addEventListener('resize', f);
    return () => window.removeEventListener('resize', f);
  }, [permitirCompacto]);
  return m;
}

export const CtxLienzo = createContext<Lienzo>({ escala: 1, ancho: ANCHO_MIN, alto: ALTO, compacto: false });

export const useLienzo = () => useContext(CtxLienzo);

