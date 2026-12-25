// La niebla manual del tablero (M-5, B6.1 de docs/vtt/ANALISIS.md). El Máster tapa y destapa trozos del mapa con un
// rectángulo, un polígono, un círculo o el pincel, o lo tapa o destapa todo de golpe. Decisión A.6
// (docs/vtt/DECISIONES-TABLERO.md §3): la niebla tapa **solo en pantalla**; lo que de verdad tiene que estar escondido va
// en la capa del Máster. Al jugador no se le pinta lo que hay debajo (ni el mapa ni las fichas); el Máster la ve
// translúcida y puede mirar como jugador.
//
// Se guarda en la escena (`Escena.niebla`): cómo empieza (tapada o despejada) y los trazos en orden, en casillas
// desde el origen de la cuadrícula, como las fichas (fichas.ts). El último trazo que cubre un punto
// manda. Para que no crezca sin fin, un trazo nuevo se come los de antes que tapa del todo. Puro.

export type FormaNiebla =
  | { f: 'rect'; x: number; y: number; ancho: number; alto: number }
  | { f: 'circulo'; x: number; y: number; r: number }
  /** Los vértices seguidos: x0, y0, x1, y1… */
  | { f: 'poligono'; p: number[] }
  /** El recorrido del pincel (x0, y0, x1, y1…) y su radio. */
  | { f: 'pincel'; p: number[]; r: number };

/** Un trazo: tapa (lo normal) o, con `quita`, destapa. */
export type TrazoNiebla = FormaNiebla & { quita?: true };

export interface Niebla {
  /** Empieza todo tapado («Tapar todo»). Sin ella, todo a la vista y la niebla son los trazos que tapan. */
  tapada?: true;
  trazos: TrazoNiebla[];
}

/** Trazos que aguanta una escena y números (coordenadas) en total: cada trazo se guarda también al deshacer. */
export const TRAZOS_NIEBLA_MAX = 500;
export const NUMEROS_NIEBLA_MAX = 12000;
/** Vértices de un polígono y puntos de un trazo de pincel. */
export const VERTICES_MAX = 400;
/** Radio del pincel, en casillas. */
export const PINCEL_MIN = 0.25;
export const PINCEL_MAX = 10;
const LIMITE = 1000;

const r2 = (n: number) => Math.round(n * 100) / 100;

/** La niebla de una escena tal cual (sin ella, nada tapado). */
export const nieblaVacia = (): Niebla => ({ trazos: [] });

/** ¿Hay algo de niebla? (para no pintar la capa ni guardar el campo). */
export const hayNiebla = (n: Niebla | null | undefined): n is Niebla => !!n && (!!n.tapada || n.trazos.length > 0);

// ── Geometría ─────────────────────────────────────────────

interface Caja { x0: number; y0: number; x1: number; y1: number }

function cajaDe(t: FormaNiebla): Caja {
  switch (t.f) {
    case 'rect': return { x0: t.x, y0: t.y, x1: t.x + t.ancho, y1: t.y + t.alto };
    case 'circulo': return { x0: t.x - t.r, y0: t.y - t.r, x1: t.x + t.r, y1: t.y + t.r };
    case 'poligono':
    case 'pincel': {
      const m = t.f === 'pincel' ? t.r : 0;
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (let i = 0; i + 1 < t.p.length; i += 2) {
        x0 = Math.min(x0, t.p[i]); x1 = Math.max(x1, t.p[i]);
        y0 = Math.min(y0, t.p[i + 1]); y1 = Math.max(y1, t.p[i + 1]);
      }
      return { x0: x0 - m, y0: y0 - m, x1: x1 + m, y1: y1 + m };
    }
  }
}

function dist2Segmento(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax, dy = by - ay;
  const l = dx * dx + dy * dy;
  const t = l ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l)) : 0;
  const cx = ax + t * dx - px, cy = ay + t * dy - py;
  return cx * cx + cy * cy;
}

/** ¿El punto (en casillas) cae dentro de la forma? Los bordes cuentan como dentro. */
export function dentro(t: FormaNiebla, x: number, y: number): boolean {
  switch (t.f) {
    case 'rect': return x >= t.x && x <= t.x + t.ancho && y >= t.y && y <= t.y + t.alto;
    case 'circulo': return (x - t.x) ** 2 + (y - t.y) ** 2 <= t.r * t.r;
    case 'poligono': {
      let d = false;
      const p = t.p, n = p.length / 2;
      for (let i = 0, j = n - 1; i < n; j = i++) {
        const xi = p[2 * i], yi = p[2 * i + 1], xj = p[2 * j], yj = p[2 * j + 1];
        if (dist2Segmento(x, y, xi, yi, xj, yj) < 1e-12) return true;
        if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) d = !d;
      }
      return d;
    }
    case 'pincel': {
      const p = t.p, r = t.r * t.r;
      if (p.length === 2) return (x - p[0]) ** 2 + (y - p[1]) ** 2 <= r;
      for (let i = 0; i + 3 < p.length; i += 2) if (dist2Segmento(x, y, p[i], p[i + 1], p[i + 2], p[i + 3]) <= r) return true;
      return false;
    }
  }
}

/** ¿La forma `a` cubre del todo a `b`? Solo se sabe seguro con rectángulos y círculos; si no, no. */
function cubre(a: FormaNiebla, b: FormaNiebla): boolean {
  const c = cajaDe(b);
  if (a.f === 'rect') return c.x0 >= a.x && c.y0 >= a.y && c.x1 <= a.x + a.ancho && c.y1 <= a.y + a.alto;
  if (a.f === 'circulo') {
    if (b.f === 'circulo') return Math.hypot(b.x - a.x, b.y - a.y) + b.r <= a.r;
    return [[c.x0, c.y0], [c.x1, c.y0], [c.x0, c.y1], [c.x1, c.y1]].every(([x, y]) => dentro(a, x, y));
  }
  return false;
}

// ── Lo que se ve ─────────────────────────────────────────

/** ¿Está tapado este punto (en casillas)? El último trazo que lo cubre manda; si ninguno, cómo empezó la escena. */
export function tapadoEn(n: Niebla | null | undefined, x: number, y: number): boolean {
  if (!n) return false;
  for (let i = n.trazos.length - 1; i >= 0; i--) if (dentro(n.trazos[i], x, y)) return !n.trazos[i].quita;
  return !!n.tapada;
}

/** Puntos por lado que se miran en cada casilla de una ficha: con 5, basta que asome una décima de casilla. */
export const MUESTRAS_CASILLA = 5;

/**
 * ¿Cumple `f` algún punto de la ficha de `ancho` × `alto` casillas con la esquina en (x, y)? Se mira una rejilla de
 * puntos repartidos por toda la ficha (no solo el centro de cada casilla), así una ficha que asoma un trozo cuenta.
 */
export function algunPuntoDeFicha(x: number, y: number, tam: { ancho: number; alto: number }, f: (px: number, py: number) => boolean): boolean {
  const paso = Math.min(1, tam.ancho, tam.alto) / MUESTRAS_CASILLA;
  const nx = Math.max(1, Math.round(tam.ancho / paso)), ny = Math.max(1, Math.round(tam.alto / paso));
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) if (f(x + (i + 0.5) * paso, y + (j + 0.5) * paso)) return true;
  return false;
}

/**
 * ¿Ve el jugador una ficha de `ancho` × `alto` casillas con la esquina en (x, y)? Sí en cuanto asoma un trozo de la niebla
 * (una décima de casilla basta): desde ese momento se puede usar. Lo que sigue tapado no se le pinta (el velo de
 * CapaFichas.tsx, con `mascaraVisible`): la ficha se va descubriendo a medida que se destapa.
 */
export function asomaDeLaNiebla(n: Niebla | null | undefined, x: number, y: number, tam: { ancho: number; alto: number } = { ancho: 1, alto: 1 }): boolean {
  if (!hayNiebla(n)) return true;
  return algunPuntoDeFicha(x, y, tam, (px, py) => !tapadoEn(n, px, py));
}

type Zona = { x: number; y: number; ancho: number; alto: number };

/**
 * Parte unas zonas en casillas (el terreno difícil) en lo que queda a la vista y lo que tapa la niebla, en tiras por
 * fila. Lo que va en HTML encima del lienzo no lo tapa la niebla por sí sola: se pinta aparte o no se pinta.
 */
export function partirPorNiebla(zonas: readonly Zona[], n: Niebla | null | undefined): { vistas: Zona[]; tapadas: Zona[] } {
  if (!hayNiebla(n)) return { vistas: zonas.map(({ x, y, ancho, alto }) => ({ x, y, ancho, alto })), tapadas: [] };
  const vistas: Zona[] = [], tapadas: Zona[] = [];
  for (const z of zonas) {
    const columnas = Math.ceil(z.ancho), filas = Math.ceil(z.alto);
    for (let fy = 0; fy < filas; fy++) {
      const alto = Math.min(1, z.alto - fy);
      let desde = 0, tapa: boolean | null = null;
      for (let fx = 0; fx <= columnas; fx++) {
        const t = fx < columnas ? tapadoEn(n, z.x + fx + Math.min(1, z.ancho - fx) / 2, z.y + fy + alto / 2) : null;
        if (t === tapa) continue;
        if (tapa !== null) (tapa ? tapadas : vistas).push({ x: z.x + desde, y: z.y + fy, ancho: Math.min(fx, z.ancho) - desde, alto });
        desde = fx;
        tapa = t;
      }
    }
  }
  return { vistas, tapadas };
}

/**
 * Lo que deja ver la niebla, como imagen SVG para `mask-image` (opaco: a la vista; transparente: tapado), en píxeles
 * del mapa desde (-margen, -margen). Es la misma niebla que pinta el lienzo (los mismos trazos en el mismo orden) y con
 * su mismo borde difuminado: así una ficha a medio meter en la niebla solo enseña lo que queda fuera.
 */
export function mascaraVisible(n: Niebla, g: { px: number; ox: number; oy: number }, mundo: { ancho: number; alto: number }, margen: number): string {
  const { px, ox, oy } = g;
  const X = (x: number) => +(ox + x * px).toFixed(1), Y = (y: number) => +(oy + y * px).toFixed(1), L = (l: number) => +(l * px).toFixed(1);
  const ancho = mundo.ancho + 2 * margen, alto = mundo.alto + 2 * margen;
  // El lienzo pinta la niebla opaca con un desenfoque de 6 píxeles de su textura, que va a esta escala del mapa
  const k = Math.min(0.25, 2048 / ancho, 2048 / alto);
  const caja = `x="${-margen}" y="${-margen}" width="${ancho}" height="${alto}"`;
  const formas = n.trazos.map((t) => {
    const c = t.quita ? 'white' : 'black';
    switch (t.f) {
      case 'rect': return `<rect x="${X(Math.min(t.x, t.x + t.ancho))}" y="${Y(Math.min(t.y, t.y + t.alto))}" width="${L(Math.abs(t.ancho))}" height="${L(Math.abs(t.alto))}" fill="${c}"/>`;
      case 'circulo': return `<circle cx="${X(t.x)}" cy="${Y(t.y)}" r="${L(t.r)}" fill="${c}"/>`;
      case 'poligono': return `<polygon points="${t.p.map((v, i) => (i % 2 ? Y(v) : X(v))).join(' ')}" fill="${c}"/>`;
      case 'pincel':
        if (t.p.length === 2) return `<circle cx="${X(t.p[0])}" cy="${Y(t.p[1])}" r="${L(t.r)}" fill="${c}"/>`;
        return `<polyline points="${t.p.map((v, i) => (i % 2 ? Y(v) : X(v))).join(' ')}" fill="none" stroke="${c}" stroke-width="${L(2 * t.r)}" stroke-linecap="round" stroke-linejoin="round"/>`;
    }
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${ancho}" height="${alto}" viewBox="${-margen} ${-margen} ${ancho} ${alto}">`
    + `<filter id="d" filterUnits="userSpaceOnUse" ${caja}><feGaussianBlur stdDeviation="${+(3 / k).toFixed(1)}"/></filter>`
    + `<mask id="m" maskUnits="userSpaceOnUse" ${caja}><g filter="url(#d)"><rect ${caja} fill="${n.tapada ? 'black' : 'white'}"/>${formas}</g></mask>`
    + `<rect ${caja} fill="white" mask="url(#m)"/></svg>`;
}

// ── Cambiarla ─────────────────────────────────────────────

/**
 * Un trazo de pincel listo para guardarse: aligerado y, si aun así pasa de VERTICES_MAX puntos, partido en trozos
 * seguidos (cada uno empieza donde acaba el anterior), para que soltar un trazo largo nunca pierda lo dibujado.
 */
export function trozosPincel(p: readonly number[], r: number): number[][] {
  const todo = simplificarPincel(p, r);
  if (todo.length / 2 <= VERTICES_MAX) return [todo];
  const trozos: number[][] = [];
  const paso = (VERTICES_MAX - 1) * 2;
  for (let i = 0; i + 2 < todo.length; i += paso) trozos.push(todo.slice(i, i + VERTICES_MAX * 2));
  return trozos;
}

/** Quita los puntos del pincel que están a menos de un tercio del radio del anterior (el ratón manda muchos). */
export function simplificarPincel(p: readonly number[], r: number): number[] {
  if (p.length < 4) return p.map(r2);
  const min2 = (r / 3) ** 2;
  const out = [r2(p[0]), r2(p[1])];
  for (let i = 2; i + 1 < p.length; i += 2) {
    const lx = out[out.length - 2], ly = out[out.length - 1];
    const ultimo = i + 2 >= p.length;
    if (ultimo || (p[i] - lx) ** 2 + (p[i + 1] - ly) ** 2 >= min2) out.push(r2(p[i]), r2(p[i + 1]));
  }
  return out;
}

/** El trazo con las coordenadas redondeadas a la centésima de casilla (y el pincel, aligerado). */
export function limpiarTrazo(t: TrazoNiebla): TrazoNiebla {
  const q = t.quita ? { quita: true as const } : {};
  switch (t.f) {
    case 'rect': {
      // Un rectángulo dibujado hacia arriba o hacia la izquierda llega con el ancho en negativo.
      const x = Math.min(t.x, t.x + t.ancho), y = Math.min(t.y, t.y + t.alto);
      return { f: 'rect', x: r2(x), y: r2(y), ancho: r2(Math.abs(t.ancho)), alto: r2(Math.abs(t.alto)), ...q };
    }
    case 'circulo': return { f: 'circulo', x: r2(t.x), y: r2(t.y), r: r2(Math.abs(t.r)), ...q };
    case 'poligono': return { f: 'poligono', p: t.p.map(r2), ...q };
    case 'pincel': return { f: 'pincel', p: simplificarPincel(t.p, t.r), r: r2(t.r), ...q };
  }
}

const numeros = (t: TrazoNiebla) => (t.f === 'poligono' || t.f === 'pincel' ? t.p.length + 1 : 4);
const coord = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) <= LIMITE;

/** Por qué no vale un trazo (null si vale). */
export function motivoTrazo(t: TrazoNiebla | null | undefined): string | null {
  const mal = 'Ese trozo de niebla no es válido';
  if (!t || typeof t !== 'object') return mal;
  switch (t.f) {
    case 'rect': return coord(t.x) && coord(t.y) && coord(t.ancho) && coord(t.alto) && t.ancho !== 0 && t.alto !== 0 ? null : mal;
    case 'circulo': return coord(t.x) && coord(t.y) && coord(t.r) && t.r > 0 ? null : mal;
    case 'poligono':
      if (!Array.isArray(t.p) || t.p.length % 2 || !t.p.every(coord)) return mal;
      if (t.p.length < 6) return 'Un polígono necesita al menos tres puntos';
      return t.p.length / 2 > VERTICES_MAX ? `Como mucho ${VERTICES_MAX} puntos` : null;
    case 'pincel':
      if (!Array.isArray(t.p) || t.p.length < 2 || t.p.length % 2 || !t.p.every(coord)) return mal;
      if (!(coord(t.r) && t.r >= PINCEL_MIN && t.r <= PINCEL_MAX)) return `El pincel mide entre ${PINCEL_MIN} y ${PINCEL_MAX} casillas`;
      return t.p.length / 2 > VERTICES_MAX ? 'Ese trazo es demasiado largo: suelta y sigue con otro' : null;
    default: return mal;
  }
}

/** Por qué no vale una niebla entera (null si vale). */
export function motivoNiebla(n: Niebla | null | undefined): string | null {
  if (!n) return null;
  if (typeof n !== 'object' || !Array.isArray(n.trazos)) return 'Esa niebla no es válida';
  if (n.trazos.length > TRAZOS_NIEBLA_MAX || n.trazos.reduce((s, t) => s + numeros(t), 0) > NUMEROS_NIEBLA_MAX) {
    return 'Hay demasiada niebla pintada a trozos: usa «Tapar todo» o «Destapar todo» y vuelve a empezar';
  }
  for (const t of n.trazos) { const m = motivoTrazo(t); if (m) return m; }
  return null;
}

/**
 * La niebla con un trazo más. Los trazos de antes que el nuevo tapa del todo sobran y se quitan; destapar sobre una
 * escena despejada y sin nada debajo no se guarda.
 */
export function conTrazo(n: Niebla | null | undefined, t: TrazoNiebla): Niebla {
  const nuevo = limpiarTrazo(t);
  const base = n ?? nieblaVacia();
  const trazos = [...base.trazos.filter((v) => !cubre(nuevo, v)), nuevo];
  if (nuevo.quita && !base.tapada && trazos.length === 1) return nieblaVacia();
  return { ...(base.tapada ? { tapada: true as const } : {}), trazos };
}

/** «Tapar todo» (true) o «Destapar todo» (false): se olvidan los trazos. */
export const nieblaEntera = (tapada: boolean): Niebla => (tapada ? { tapada: true, trazos: [] } : nieblaVacia());
