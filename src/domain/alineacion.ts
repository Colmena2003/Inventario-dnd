// «Alinear con el mapa» con varias referencias (escenas.ts, M-1c). Antes se medía una sola casilla: el error de un
// píxel se iba sumando casilla a casilla y en la otra punta del mapa la cuadrícula ya no casaba. Ahora el Máster marca
// rectángulos que abarcan varias casillas, en distintas zonas del mapa, y dice cuántas casillas abarca cada uno. De todos
// a la vez sale el tamaño de casilla y el desplazamiento que mejor casan con todas las líneas marcadas (mínimos
// cuadrados), cuánto se desvía cada línea y en qué zonas (centro y cuatro esquinas) se ha comprobado.
// Si el dibujo del mapa no es regular (casillas que no son cuadradas, o que cambian de tamaño de una zona a otra), se
// dice: ninguna cuadrícula recta puede casar con él en todas partes. Puro.

import { PX_CASILLA_MAX, PX_CASILLA_MIN, type Cuadricula } from './escenas';

/**
 * Cada referencia abarca siempre un bloque de 3 × 3 casillas (decisión de la dueña, 2026-12-01): no hay que contar ni
 * escribir nada, basta con recuadrar nueve casillas del dibujo de línea a línea. Varias, por el mapa, afinan el cálculo.
 */
export const CASILLAS_REFERENCIA = 3;

/** Un rectángulo marcado sobre el mapa (en píxeles del mapa), de línea a línea, que abarca `nx` × `ny` casillas. */
export interface Referencia {
  x: number;
  y: number;
  ancho: number;
  alto: number;
  nx: number;
  ny: number;
}

export type Zona = 'centro' | 'arribaIzq' | 'arribaDcha' | 'abajoIzq' | 'abajoDcha';
export const ZONAS: { id: Zona; nombre: string; fx: number; fy: number }[] = [
  { id: 'arribaIzq', nombre: 'Arriba a la izquierda', fx: 0.15, fy: 0.15 },
  { id: 'arribaDcha', nombre: 'Arriba a la derecha', fx: 0.85, fy: 0.15 },
  { id: 'centro', nombre: 'Centro', fx: 0.5, fy: 0.5 },
  { id: 'abajoIzq', nombre: 'Abajo a la izquierda', fx: 0.15, fy: 0.85 },
  { id: 'abajoDcha', nombre: 'Abajo a la derecha', fx: 0.85, fy: 0.85 },
];

export interface Calibracion {
  cuadricula: Required<Pick<Cuadricula, 'px' | 'dx' | 'dy'>>;
  /** La mayor distancia, en píxeles del mapa, entre una línea marcada y la de la cuadrícula calculada. */
  desvioMax: number;
  /** El tamaño de casilla que sale de cada eje por separado (si no coinciden, las casillas del dibujo no son cuadradas). */
  pxAncho: number;
  pxAlto: number;
  /** Las zonas del mapa en las que hay alguna referencia. */
  zonas: Record<Zona, boolean>;
  /** Lo que impide dar la alineación por buena, en lenguaje de mesa. Vacío: casa en todas las zonas comprobadas. */
  avisos: string[];
  /** Comprobada en las cinco zonas y sin avisos. */
  buena: boolean;
}

/** Una línea casa si se desvía menos de esto: 2 píxeles o el 4 % de la casilla (lo que sea mayor). */
export const tolerancia = (px: number) => Math.max(2, px * 0.04);

/** El rectángulo con el ancho y el alto en positivo (se puede arrastrar hacia cualquier lado). */
export function normalizar(r: { x: number; y: number; ancho: number; alto: number }) {
  return {
    x: r.ancho < 0 ? r.x + r.ancho : r.x, y: r.alto < 0 ? r.y + r.alto : r.y,
    ancho: Math.abs(r.ancho), alto: Math.abs(r.alto),
  };
}

/** Cuántas casillas parece abarcar un rectángulo con casillas de `px` (al menos una). */
export function casillasQueAbarca(r: { ancho: number; alto: number }, px: number): { nx: number; ny: number } {
  const n = (v: number) => Math.max(1, Math.round(Math.abs(v) / (px > 0 ? px : 70)));
  return { nx: n(r.ancho), ny: n(r.alto) };
}

/** Por qué no vale esta referencia (null si vale). */
export function motivoReferencia(r: Referencia): string | null {
  if (!(r.nx >= 1 && r.ny >= 1 && Number.isInteger(r.nx) && Number.isInteger(r.ny))) return 'Di cuántas casillas enteras abarca';
  const px = (r.ancho / r.nx + r.alto / r.ny) / 2;
  if (!(px >= PX_CASILLA_MIN && px <= PX_CASILLA_MAX)) return `Así cada casilla mediría ${Math.round(px)} px: tiene que ser entre ${PX_CASILLA_MIN} y ${PX_CASILLA_MAX}`;
  return null;
}

const redondear = (v: number) => Math.round(v * 100) / 100;
const mod = (v: number, m: number) => ((v % m) + m) % m;

/** En qué zona cae un punto de un mapa de `ancho` × `alto` (null: en los bordes, entre zonas). */
export function zonaDe(x: number, y: number, ancho: number, alto: number): Zona | null {
  const fx = x / ancho, fy = y / alto;
  if (fx >= 0.3 && fx <= 0.7 && fy >= 0.3 && fy <= 0.7) return 'centro';
  const izq = fx < 0.4, dcha = fx > 0.6, arriba = fy < 0.4, abajo = fy > 0.6;
  if (arriba && izq) return 'arribaIzq';
  if (arriba && dcha) return 'arribaDcha';
  if (abajo && izq) return 'abajoIzq';
  if (abajo && dcha) return 'abajoDcha';
  return null;
}

/** Las zonas que toca un rectángulo (su centro y sus cuatro esquinas). */
function zonasDe(r: Referencia, ancho: number, alto: number): Zona[] {
  const puntos = [[r.x + r.ancho / 2, r.y + r.alto / 2], [r.x, r.y], [r.x + r.ancho, r.y], [r.x, r.y + r.alto], [r.x + r.ancho, r.y + r.alto]];
  return [...new Set(puntos.map(([x, y]) => zonaDe(x, y, ancho, alto)).filter((z): z is Zona => !!z))];
}

/**
 * La cuadrícula que mejor casa con todas las referencias. `mapa`: lo que mide el mapa, para saber qué zonas se han
 * comprobado. Null si no hay ninguna referencia válida.
 */
export function calibrar(refs: Referencia[], mapa: { ancho: number; alto: number }): Calibracion | null {
  const validas = refs.map(normalizarRef).filter((r) => !motivoReferencia(r));
  if (!validas.length) return null;
  // 1. Primera estimación: la media de lo que mide una casilla en cada rectángulo, pesada por las casillas que abarca
  const pesoX = validas.reduce((s, r) => s + r.nx, 0), pesoY = validas.reduce((s, r) => s + r.ny, 0);
  const pxAncho = validas.reduce((s, r) => s + r.ancho, 0) / pesoX;
  const pxAlto = validas.reduce((s, r) => s + r.alto, 0) / pesoY;
  let px = (pxAncho * pesoX + pxAlto * pesoY) / (pesoX + pesoY);
  let dx = validas[0].x, dy = validas[0].y;
  // 2. Cada borde marcado es una línea de la cuadrícula: la k-ésima. Con las líneas ya numeradas, la recta que mejor
  //    pasa por todas (mismo tamaño de casilla en los dos ejes: las casillas son cuadradas). Se repite por si al afinar
  //    cambia qué número le toca a alguna línea lejana.
  type Obs = { v: number; k: number; eje: 'x' | 'y' };
  let obs: Obs[] = [];
  for (let vuelta = 0; vuelta < 4; vuelta++) {
    obs = validas.flatMap((r) => {
      const kx = Math.round((r.x - dx) / px), ky = Math.round((r.y - dy) / px);
      return [
        { v: r.x, k: kx, eje: 'x' as const }, { v: r.x + r.ancho, k: kx + r.nx, eje: 'x' as const },
        { v: r.y, k: ky, eje: 'y' as const }, { v: r.y + r.alto, k: ky + r.ny, eje: 'y' as const },
      ];
    });
    const s = resolver(obs);
    if (!s) break;
    ({ px, dx, dy } = s);
  }
  const desvio = (o: Obs) => Math.abs(o.v - ((o.eje === 'x' ? dx : dy) + o.k * px));
  const desvioMax = Math.max(...obs.map(desvio));

  const zonas = Object.fromEntries(ZONAS.map((z) => [z.id, false])) as Record<Zona, boolean>;
  for (const r of validas) for (const z of zonasDe(r, mapa.ancho, mapa.alto)) zonas[z] = true;

  const avisos: string[] = [];
  const tol = tolerancia(px);
  if (Math.abs(pxAncho - pxAlto) > tol / 2 && validas.length >= 1 && Math.abs(pxAncho - pxAlto) / px > 0.015) {
    avisos.push(`Las casillas del dibujo no parecen cuadradas (${redondear(pxAncho)} px de ancho y ${redondear(pxAlto)} px de alto): la cuadrícula del tablero es de casillas cuadradas y no puede casar del todo. Comprueba que has dicho bien cuántas casillas abarca cada rectángulo.`);
  }
  if (desvioMax > tol) {
    avisos.push(`Hay líneas que se desvían ${redondear(desvioMax)} px de la cuadrícula calculada: o algún rectángulo no va de línea a línea, o el dibujo del mapa no es regular (cambia de tamaño de una zona a otra) y no se puede alinear perfecto en todas partes.`);
  }
  const faltan = ZONAS.filter((z) => !zonas[z.id]);
  if (faltan.length) avisos.push(`Falta comprobar: ${faltan.map((z) => z.nombre.toLowerCase()).join(', ')}. Marca ahí otro rectángulo para estar seguro de que casa en todo el mapa.`);
  if (!(px >= PX_CASILLA_MIN && px <= PX_CASILLA_MAX)) return null;
  return {
    cuadricula: { px: redondear(px), dx: redondear(mod(dx, px)), dy: redondear(mod(dy, px)) },
    desvioMax: redondear(desvioMax), pxAncho: redondear(pxAncho), pxAlto: redondear(pxAlto),
    zonas, avisos, buena: avisos.length === 0,
  };
}

function normalizarRef(r: Referencia): Referencia {
  return { ...normalizar(r), nx: Math.round(r.nx), ny: Math.round(r.ny) };
}

/**
 * Mínimos cuadrados para v = d_eje + k · px: tres incógnitas (px, dx, dy). Null si no se puede resolver (todas las
 * líneas con el mismo número: no dice nada del tamaño).
 */
function resolver(obs: { v: number; k: number; eje: 'x' | 'y' }[]): { px: number; dx: number; dy: number } | null {
  // Ecuaciones normales de [k, ex, ey] · [px, dx, dy] = v, con ex/ey = 1 si la línea es de ese eje
  const A = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], b = [0, 0, 0];
  for (const o of obs) {
    const fila = [o.k, o.eje === 'x' ? 1 : 0, o.eje === 'y' ? 1 : 0];
    for (let i = 0; i < 3; i++) {
      b[i] += fila[i] * o.v;
      for (let j = 0; j < 3; j++) A[i][j] += fila[i] * fila[j];
    }
  }
  const det = (m: number[][]) => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
  const D = det(A);
  if (Math.abs(D) < 1e-9) return null;
  const col = (i: number) => A.map((f, r) => f.map((v, c) => (c === i ? b[r] : v)));
  const px = det(col(0)) / D;
  if (!(px > 0)) return null;
  return { px, dx: det(col(1)) / D, dy: det(col(2)) / D };
}
