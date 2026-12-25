// Medir con forma: la regla de la Mesa (tecla M) puede medir en línea, como siempre, o con un área (círculo, cuadrado,
// cono o haz) para ver qué alcanzaría un conjuro o un aliento sin lanzar nada. Funciona igual que la regla: se arrastra,
// los demás la ven mientras dura y al soltar se borra. Las formas son las plantillas de los conjuros (areasMesa.ts) y
// el tamaño va de 5 en 5 pies con las mismas diagonales que la regla. Todo en casillas. Puro.

import type { Plantilla, Punto } from './areasMesa';

export type FormaMedida = 'linea' | 'circulo' | 'cuadrado' | 'cono' | 'haz';

export const FORMAS_MEDIDA: readonly { id: FormaMedida; nombre: string; ayuda: string }[] = [
  { id: 'linea', nombre: 'Línea', ayuda: 'La regla de siempre: clic derecho o P deja un punto intermedio.' },
  { id: 'circulo', nombre: 'Círculo', ayuda: 'Desde el centro hacia fuera: el radio (Bola de fuego, 20 pies).' },
  { id: 'cuadrado', nombre: 'Cuadrado', ayuda: 'Desde una esquina: el lado (Ola atronadora, 15 pies).' },
  { id: 'cono', nombre: 'Cono', ayuda: 'Desde donde sale hacia donde apunta: el largo (Manos ardientes, 15 pies).' },
  { id: 'haz', nombre: 'Haz', ayuda: 'Una línea de 5 pies de ancho: el largo (Relámpago, 100 pies).' },
];

export const esFormaMedida = (x: unknown): x is FormaMedida => FORMAS_MEDIDA.some((f) => f.id === x);

const PIES = 5;
const centro = (c: Punto): Punto => ({ x: c.x + 0.5, y: c.y + 0.5 });

/**
 * El área que se mide arrastrando de la casilla `a` a la casilla `b`. `pies`: lo que mide la regla entre las dos (con
 * las diagonales de la campaña). Nunca menos de 5 pies. Devuelve la plantilla y su tamaño en pies; con «Línea», nada.
 */
export function plantillaMedida(forma: FormaMedida, a: Punto, b: Punto, pies: number): { plantilla: Plantilla; pies: number } | null {
  if (forma === 'linea') return null;
  if (forma === 'cuadrado') {
    // De la casilla de partida a la del puntero, con el lado más largo de los dos
    const dx = b.x - a.x, dy = b.y - a.y;
    const lado = Math.max(Math.abs(dx), Math.abs(dy)) + 1;
    const x0 = dx >= 0 ? a.x : a.x - lado + 1;
    const y0 = dy >= 0 ? a.y : a.y - lado + 1;
    return { plantilla: { forma: 'cuadrado', c: { x: x0 + lado / 2, y: y0 + lado / 2 }, lado }, pies: lado * PIES };
  }
  const largo = Math.max(1, Math.round(pies / PIES));
  const o = centro(a);
  if (forma === 'circulo') return { plantilla: { forma: 'circulo', c: o, r: largo }, pies: largo * PIES };
  const vx = b.x - a.x, vy = b.y - a.y;
  const n = Math.hypot(vx, vy);
  const d = n > 0 ? { x: vx / n, y: vy / n } : { x: 1, y: 0 };
  // El cono y el haz salen del borde de la casilla de partida, como los de un conjuro de quien está en ella
  const borde = { x: o.x + d.x * 0.5, y: o.y + d.y * 0.5 };
  return forma === 'cono'
    ? { plantilla: { forma: 'cono', o: borde, d, largo }, pies: largo * PIES }
    : { plantilla: { forma: 'linea', o: borde, d, largo, ancho: 1 }, pies: largo * PIES };
}

/** ¿Sale de la casilla de partida (y quien está en ella no queda dentro)? El cono y el haz. */
export const saleDelBorde = (forma: FormaMedida) => forma === 'cono' || forma === 'haz';

/** Lo que pone el cartel de la medida: «Cono de 15 pies», «Círculo de 20 pies de radio»… */
export function rotuloMedida(forma: FormaMedida, pies: number): string {
  if (forma === 'circulo') return `Círculo de ${pies} pies de radio`;
  if (forma === 'cuadrado') return `Cuadrado de ${pies} pies de lado`;
  if (forma === 'cono') return `Cono de ${pies} pies`;
  if (forma === 'haz') return `Haz de ${pies} pies`;
  return `${pies} pies`;
}
