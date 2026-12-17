// Hasta dónde llega una ficha con el movimiento que le queda (la mancha que sale en el mapa, como en BG3). Busca el
// camino más barato a cada casilla con las mismas cuentas que la ruta (movimiento.ts): la regla de diagonales de la
// mesa, el doble en terreno difícil y los muros y puertas cerradas, que paran. Puro.

import { costePie, pisaDificil, type Punto } from './movimiento';
import { piesEntreCasillas, type ReglaDiagonal } from './reglasMesa';
import type { ZonaDificil } from './escenas';

export interface OpcionesAlcance {
  regla: ReglaDiagonal;
  tam: { ancho: number; alto: number };
  dificil?: readonly ZonaDificil[];
  /** Derribada: va arrastrándose. */
  arrastra?: boolean;
  /** Lleva a alguien agarrado. */
  carga?: boolean;
  /** ¿Corta algo el paso de una casilla a la de al lado? (muros, puertas cerradas, el borde del mapa). */
  para?: (desde: Punto, hasta: Punto) => boolean;
}

/** Pies como mucho: con una velocidad disparatada la búsqueda no se come la pantalla. */
const PIES_MAX = 240;
const LADOS: readonly [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

/**
 * Las posiciones (la esquina de la ficha) a las que se llega con esos pies, sin contar donde está. Con '5-10-5' importa
 * si la siguiente diagonal es par o impar, así que cada casilla se mira de las dos maneras.
 */
export function alcanzables(desde: Punto, pies: number, o: OpcionesAlcance): Punto[] {
  const tope = Math.min(pies, PIES_MAX);
  if (tope < 5) return [];
  const d = Number.isInteger(desde.x) && Number.isInteger(desde.y) ? 1 : 0.5;
  const dos = o.regla === '5-10-5';
  // Todo cuesta múltiplos de 5: una cola por cada coste, en orden (Dijkstra sin montículo)
  const colas: { i: number; j: number; par: 0 | 1 }[][] = Array.from({ length: Math.floor(tope / 5) + 1 }, () => []);
  const mejor = new Map<string, number>();
  const puntos = new Map<string, Punto>();
  const pasos = new Map<string, boolean>();
  colas[0].push({ i: 0, j: 0, par: 0 });
  mejor.set('0,0,0', 0);
  const en = (i: number, j: number): Punto => ({ x: desde.x + i * d, y: desde.y + j * d });
  for (let c = 0; c < colas.length; c++) {
    for (const { i, j, par } of colas[c]) {
      if (mejor.get(`${i},${j},${par}`) !== c) continue;
      const aqui = en(i, j);
      for (const [di, dj] of LADOS) {
        const i2 = i + di, j2 = j + dj, alli = en(i2, j2), diagonal = di !== 0 && dj !== 0;
        const coste = (diagonal ? piesEntreCasillas(1, 1, o.regla, par) : 5) * costePie(!!o.dificil?.length && pisaDificil(alli.x, alli.y, o.tam, o.dificil), o);
        const total = c + coste / 5;
        if (total >= colas.length) continue;
        const par2: 0 | 1 = dos && diagonal ? (par ? 0 : 1) : par;
        const k = `${i2},${j2},${par2}`;
        if ((mejor.get(k) ?? Infinity) <= total) continue;
        if (o.para) {
          const kp = `${i},${j},${di},${dj}`;
          let no = pasos.get(kp);
          if (no === undefined) { no = o.para(aqui, alli); pasos.set(kp, no); }
          if (no) continue;
        }
        mejor.set(k, total);
        colas[total].push({ i: i2, j: j2, par: par2 });
        if (i2 || j2) puntos.set(`${i2},${j2}`, alli);
      }
    }
  }
  return [...puntos.values()];
}

/**
 * El contorno y el relleno de la mancha, en un solo trazo SVG: las casillas que pisa la ficha en esas posiciones y, por
 * fuera, solo los lados que dan a una casilla a la que no se llega. `escala` pasa de casillas a píxeles del mapa.
 */
export function manchaDe(posiciones: readonly Punto[], tam: { ancho: number; alto: number }, escala: (p: Punto) => Punto): { relleno: string; borde: string } {
  const media = posiciones.some((p) => !Number.isInteger(p.x) || !Number.isInteger(p.y)) || tam.ancho < 1 || tam.alto < 1;
  const u = media ? 0.5 : 1;
  const celdas = new Set<string>();
  for (const p of posiciones) {
    for (let x = 0; x < tam.ancho - 1e-9; x += u) for (let y = 0; y < tam.alto - 1e-9; y += u) celdas.add(`${Math.round((p.x + x) / u)},${Math.round((p.y + y) / u)}`);
  }
  let relleno = '', borde = '';
  const t = (x: number, y: number) => { const q = escala({ x: x * u, y: y * u }); return `${q.x} ${q.y}`; };
  for (const c of celdas) {
    const [x, y] = c.split(',').map(Number);
    relleno += `M${t(x, y)}L${t(x + 1, y)}L${t(x + 1, y + 1)}L${t(x, y + 1)}Z`;
    if (!celdas.has(`${x},${y - 1}`)) borde += `M${t(x, y)}L${t(x + 1, y)}`;
    if (!celdas.has(`${x},${y + 1}`)) borde += `M${t(x, y + 1)}L${t(x + 1, y + 1)}`;
    if (!celdas.has(`${x - 1},${y}`)) borde += `M${t(x, y)}L${t(x, y + 1)}`;
    if (!celdas.has(`${x + 1},${y}`)) borde += `M${t(x + 1, y)}L${t(x + 1, y + 1)}`;
  }
  return { relleno, borde };
}
