// Los muros y las puertas del tablero (M-7, B6.2 de docs/vtt/ANALISIS.md). El Máster los dibuja sobre el mapa como
// segmentos, en casillas desde el origen de la cuadrícula (como la niebla y las fichas): así siguen en su sitio aunque
// cambie la cuadrícula.
//
// Cada tipo, como los preajustes de Foundry, dice qué para (el movimiento, la vista y la luz):
//   · normal: todo;          · terreno: el movimiento, y la vista y la luz a partir del segundo (una arboleda);
//   · invisible: el paso;    · etéreo: la vista y la luz, no el paso (una cortina de niebla mágica);
//   · ventana: el paso; se ve y entra la luz a través.
// Una puerta es un muro que se abre: abierta no para nada. Cerrada, para como su tipo. «Con llave» no la abre un
// jugador; la secreta, tampoco (a los jugadores se les pinta como un muro más). Lo que está abierto va aparte, en
// `Escena.abiertas`, para que un jugador pueda abrir una puerta sin tocar los muros (supabase/24-puertas.sql).
//
// Todo es puro. Lo que se ve desde un punto (`poligonoVisible`) es el polígono de visión de siempre: rayos hacia cada
// extremo de muro, un poco a cada lado, y donde choca cada uno. Con muchos muros, cada rayo mira solo los muros de las
// celdas por las que pasa (un índice por celdas que se hace una vez por lista de muros) y los polígonos ya hechos se
// guardan: lo mismo vale para `bloqueado`. El resultado es idéntico al de mirar muro a muro (`…Lineal`).

export type TipoMuro = 'normal' | 'terreno' | 'invisible' | 'etereo' | 'ventana';
export type Puerta = 'puerta' | 'llave';

export interface Muro {
  id: string;
  /** Los dos extremos, en casillas: x0, y0, x1, y1. */
  p: [number, number, number, number];
  /** Sin él, normal. */
  tipo?: Exclude<TipoMuro, 'normal'>;
  /** Es una puerta («puerta») o una puerta cerrada con llave («llave»). */
  puerta?: Puerta;
  /** Puerta secreta: a los jugadores se les pinta como un muro y no la abren. */
  secreta?: true;
}

/** Lo que hace un muro con algo que lo cruza: nada, lo para, o lo para a partir del segundo (terreno). */
export type Paso = 'libre' | 'para' | 'limitado';
export type Sentido = 'mueve' | 'vista' | 'luz';

export const TIPOS_MURO: { id: TipoMuro; texto: string; ayuda: string }[] = [
  { id: 'normal', texto: 'Muro', ayuda: 'Para el paso, la vista y la luz' },
  { id: 'terreno', texto: 'Terreno', ayuda: 'Se ve a través de uno, no de dos (arboledas, rocas sueltas)' },
  { id: 'invisible', texto: 'Invisible', ayuda: 'Para el paso, pero se ve y entra la luz' },
  { id: 'etereo', texto: 'Etéreo', ayuda: 'Se pasa, pero no se ve a través' },
  { id: 'ventana', texto: 'Ventana', ayuda: 'Para el paso; se ve a través' },
];

const PASOS: Record<TipoMuro, Record<Sentido, Paso>> = {
  normal: { mueve: 'para', vista: 'para', luz: 'para' },
  terreno: { mueve: 'para', vista: 'limitado', luz: 'limitado' },
  invisible: { mueve: 'para', vista: 'libre', luz: 'libre' },
  etereo: { mueve: 'libre', vista: 'para', luz: 'para' },
  ventana: { mueve: 'para', vista: 'libre', luz: 'libre' },
};

/** Muros que aguanta una escena. */
export const MUROS_MAX = 3000;
/** Muros que se ponen o cambian de golpe. */
export const MUROS_DE_GOLPE = 500;
const LIMITE = 1000;
const r2 = (n: number) => Math.round(n * 100) / 100;

/** Las puertas abiertas de una escena (sus ids). */
export type Abiertas = readonly string[] | undefined;

export const esPuerta = (m: Muro) => !!m.puerta;
export const abierta = (m: Muro, abiertas: Abiertas) => !!m.puerta && !!abiertas?.includes(m.id);

/** Qué hace este muro con el movimiento, la vista o la luz (una puerta abierta no hace nada). */
export function pasoDe(m: Muro, s: Sentido, abiertas?: Abiertas): Paso {
  if (abierta(m, abiertas)) return 'libre';
  return PASOS[m.tipo ?? 'normal'][s];
}

/** ¿Puede un jugador abrir o cerrar esta puerta? (El Máster, siempre.) */
export function motivoPuertaJugador(m: Muro | undefined): string | null {
  if (!m || !m.puerta || m.secreta) return 'Ahí no hay ninguna puerta';
  if (m.puerta === 'llave') return 'Está cerrada con llave';
  return null;
}

// ── Validar y limpiar ─────────────────────────────────────────

const coord = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) <= LIMITE;

/** El muro con las coordenadas a la centésima de casilla y sin campos vacíos. */
export function limpiarMuro(m: Muro): Muro {
  return {
    id: m.id, p: [r2(m.p[0]), r2(m.p[1]), r2(m.p[2]), r2(m.p[3])],
    ...(m.tipo && m.tipo !== ('normal' as string) ? { tipo: m.tipo } : {}),
    ...(m.puerta ? { puerta: m.puerta } : {}),
    ...(m.puerta && m.secreta ? { secreta: true as const } : {}),
  };
}

/** Por qué no vale un muro (null si vale). */
export function motivoMuro(m: Muro | null | undefined): string | null {
  const mal = 'Ese muro no es válido';
  if (!m || typeof m !== 'object' || typeof m.id !== 'string' || !m.id || m.id.length > 64) return mal;
  if (!Array.isArray(m.p) || m.p.length !== 4 || !m.p.every(coord)) return mal;
  if (m.p[0] === m.p[2] && m.p[1] === m.p[3]) return 'Un muro necesita dos puntos distintos';
  if (m.tipo !== undefined && !PASOS[m.tipo]) return mal;
  if (m.puerta !== undefined && m.puerta !== 'puerta' && m.puerta !== 'llave') return mal;
  if (m.secreta !== undefined && m.secreta !== true) return mal;
  return null;
}

/** Por qué no vale la lista de muros de una escena (null si vale). */
export function motivoMuros(muros: readonly Muro[] | null | undefined): string | null {
  if (!muros) return null;
  if (!Array.isArray(muros)) return 'Esos muros no son válidos';
  if (muros.length > MUROS_MAX) return `Una escena aguanta ${MUROS_MAX} muros`;
  const ids = new Set<string>();
  for (const m of muros) {
    const motivo = motivoMuro(m);
    if (motivo) return motivo;
    if (ids.has(m.id)) return 'Hay dos muros con el mismo id';
    ids.add(m.id);
  }
  return null;
}

/** Las puertas abiertas que siguen siendo puertas (al borrar una o volverla muro, se olvida). */
export function limpiarAbiertas(abiertas: Abiertas, muros: readonly Muro[]): string[] {
  if (!abiertas?.length) return [];
  const puertas = new Set(muros.filter((m) => m.puerta).map((m) => m.id));
  return [...new Set(abiertas)].filter((id) => puertas.has(id));
}

// ── Geometría ─────────────────────────────────────────────────

export interface Punto { x: number; y: number }

/**
 * Dónde corta el segmento a→b al muro, como fracción de a→b (0 en a, 1 en b); null si no lo corta. Tocar justo el
 * extremo de un muro cuenta como corte (así no se cuela nada por la junta de dos muros).
 */
export function corte(ax: number, ay: number, bx: number, by: number, m: Muro['p']): number | null {
  const [cx, cy, dx, dy] = m;
  const rx = bx - ax, ry = by - ay, sx = dx - cx, sy = dy - cy;
  const den = rx * sy - ry * sx;
  if (Math.abs(den) < 1e-12) return null; // paralelos (o en la misma línea): no lo cruza
  const qx = cx - ax, qy = cy - ay;
  const t = (qx * sy - qy * sx) / den;
  const u = (qx * ry - qy * rx) / den;
  const e = 1e-9;
  return t >= -e && t <= 1 + e && u >= -e && u <= 1 + e ? Math.max(0, Math.min(1, t)) : null;
}

/** ¿Para algo un muro (o dos de terreno) entre a y b? Para el movimiento, la vista o la luz. */
export function bloqueado(a: Punto, b: Punto, muros: readonly Muro[], s: Sentido, abiertas?: Abiertas): boolean {
  if (muros.length < UMBRAL_INDICE) return bloqueadoLineal(a, b, muros, s, abiertas);
  const ix = indiceDe(muros, s, abiertas);
  let limitados = 0, sale = false;
  recorrer(ix, a.x, a.y, b.x, b.y, (g) => {
    const t = corte(a.x, a.y, b.x, b.y, ix.segs[g].p);
    if (t === null || t < 1e-6) return false;
    if (ix.segs[g].paso === 'para' || ++limitados >= 2) { sale = true; return true; }
    return false;
  });
  return sale;
}

/** `bloqueado` mirando muro a muro: lo que hace con pocos muros, y la referencia de las pruebas. */
export function bloqueadoLineal(a: Punto, b: Punto, muros: readonly Muro[], s: Sentido, abiertas?: Abiertas): boolean {
  let limitados = 0;
  for (const m of muros) {
    const paso = pasoDe(m, s, abiertas);
    if (paso === 'libre') continue;
    const t = corte(a.x, a.y, b.x, b.y, m.p);
    // Un muro que pasa justo por el punto de salida no tapa (la ficha está pegada a él, pero de este lado)
    if (t === null || t < 1e-6) continue;
    if (paso === 'para') return true;
    if (++limitados >= 2) return true;
  }
  return false;
}

/**
 * ¿Cruza un muro el camino de una ficha? Los puntos son las casillas por las que pasa (centros), en orden. Devuelve el
 * índice del primer tramo bloqueado (de `puntos[i]` a `puntos[i+1]`) o -1. El Máster los atraviesa: no se llama.
 */
export function tramoBloqueado(puntos: readonly Punto[], muros: readonly Muro[], abiertas?: Abiertas): number {
  if (!muros.length) return -1;
  for (let i = 0; i + 1 < puntos.length; i++) if (bloqueado(puntos[i], puntos[i + 1], muros, 'mueve', abiertas)) return i;
  return -1;
}

/** Una caja en casillas (el lienzo de la escena): la visión no sale de ella. */
export interface Caja { x0: number; y0: number; x1: number; y1: number }

/**
 * Lo que se ve (o alumbra) desde `o`, como polígono (x0, y0, x1, y1…), en casillas. Lo paran los muros que paran ese
 * sentido (los de terreno, a partir del segundo) y el borde de `caja`. Con `radio` (en casillas) no pasa de ahí: el
 * polígono lleva además puntos cada pocos grados para que el borde salga redondo.
 */
export function poligonoVisible(o: Punto, muros: readonly Muro[], s: 'vista' | 'luz', caja: Caja, radio?: number, abiertas?: Abiertas): number[] {
  // El mismo punto con los mismos muros da el mismo polígono: se guarda, y se devuelve el mismo array (así quien lo
  // usa puede ver que no ha cambiado sin compararlo entero). No hay que tocarlo.
  const clave = `${huellaMuros(muros)}|${s}|${claveAbiertas(abiertas)}|${caja.x0},${caja.y0},${caja.x1},${caja.y1}|${radio ?? ''}|${o.x},${o.y}`;
  const guardado = POLIGONOS.get(clave);
  if (guardado) {
    POLIGONOS.delete(clave);
    POLIGONOS.set(clave, guardado);
    return guardado;
  }
  const p = calcularPoligono(o, muros, s, caja, radio, abiertas, muros.length >= UMBRAL_INDICE);
  POLIGONOS.set(clave, p);
  if (POLIGONOS.size > POLIGONOS_MAX) POLIGONOS.delete(POLIGONOS.keys().next().value!);
  return p;
}

/** `poligonoVisible` sin guardar nada y mirando muro a muro en cada rayo: la referencia de las pruebas. */
export function poligonoVisibleLineal(o: Punto, muros: readonly Muro[], s: 'vista' | 'luz', caja: Caja, radio?: number, abiertas?: Abiertas): number[] {
  return calcularPoligono(o, muros, s, caja, radio, abiertas, false);
}

function calcularPoligono(o: Punto, muros: readonly Muro[], s: 'vista' | 'luz', caja: Caja, radio: number | undefined, abiertas: Abiertas, conIndice: boolean): number[] {
  type Seg = { p: Muro['p']; paso: Paso };
  const r = radio != null && radio > 0 ? radio : Infinity;
  const segs: Seg[] = [];
  for (const m of muros) {
    const paso = pasoDe(m, s, abiertas);
    if (paso === 'libre') continue;
    // Lo que queda fuera del radio (más un poco) no puede tapar nada
    if (r !== Infinity && distSegmento(o, m.p) > r + 1e-6) continue;
    segs.push({ p: m.p, paso });
  }
  const bordes: Muro['p'][] = [[caja.x0, caja.y0, caja.x1, caja.y0], [caja.x1, caja.y0, caja.x1, caja.y1], [caja.x1, caja.y1, caja.x0, caja.y1], [caja.x0, caja.y1, caja.x0, caja.y0]];

  const angulos: number[] = [];
  const hacia = (x: number, y: number) => {
    const a = Math.atan2(y - o.y, x - o.x);
    angulos.push(a - 1e-5, a, a + 1e-5);
  };
  for (const g of segs) { hacia(g.p[0], g.p[1]); hacia(g.p[2], g.p[3]); }
  for (const b of bordes) hacia(b[0], b[1]);
  if (r !== Infinity) {
    const n = 72;
    for (let i = 0; i < n; i++) angulos.push(-Math.PI + (2 * Math.PI * i) / n);
  }
  angulos.sort((a, b) => a - b);

  // Dónde se para un rayo, dados sus cortes: en el primer muro que para o en el segundo de terreno
  const hasta = (cortes: { t: number; paso: Paso }[], t: number) => {
    cortes.sort((x, y) => x.t - y.t);
    let limitados = 0;
    for (const c of cortes) if (c.paso === 'para' || ++limitados >= 2) return c.t;
    return t;
  };
  // Con muchos muros, cada rayo solo mira los de las celdas por las que pasa, y deja de mirar cuando ya sabe dónde
  // se para. Un muro lejos del radio no lo corta un rayo de ese largo: da igual que el índice lo tenga.
  const ix = conIndice ? indiceDe(muros, s, abiertas) : null;

  // Un rayo largo: lo bastante para salir de la caja desde cualquier punto de dentro
  const largo = r !== Infinity ? r : Math.hypot(caja.x1 - caja.x0, caja.y1 - caja.y0) * 2 + Math.hypot(o.x - caja.x0, o.y - caja.y0) + 1;
  const out: number[] = [];
  let ultimo = NaN;
  for (const a of angulos) {
    if (Math.abs(a - ultimo) < 1e-9) continue;
    ultimo = a;
    const bx = o.x + Math.cos(a) * largo, by = o.y + Math.sin(a) * largo;
    let t = 1;
    for (const b of bordes) { const c = corte(o.x, o.y, bx, by, b); if (c !== null && c > 1e-9) t = Math.min(t, c); }
    const cortes: { t: number; paso: Paso }[] = [];
    if (ix) {
      const tope = t;
      recorrer(ix, o.x, o.y, bx, by, (g) => {
        const c = corte(o.x, o.y, bx, by, ix.segs[g].p);
        if (c !== null && c > 1e-9 && c < tope) cortes.push({ t: c, paso: ix.segs[g].paso });
        return false;
      }, (salida) => cortes.length > 0 && hasta(cortes, tope) < salida - 1e-9, tope);
      // Ya se han visto todos los cortes antes de la salida de la última celda: si el rayo se para antes, da igual
      // lo que haya más allá
      t = hasta(cortes, tope);
    } else {
      for (const g of segs) {
        const c = corte(o.x, o.y, bx, by, g.p);
        if (c !== null && c > 1e-9 && c < t) cortes.push({ t: c, paso: g.paso });
      }
      t = hasta(cortes, t);
    }
    out.push(r2m(o.x + Math.cos(a) * largo * t), r2m(o.y + Math.sin(a) * largo * t));
  }
  return out;
}

// ── Índice de muros por celdas ────────────────────────────────

/** Con menos muros que estos, mirar uno a uno sale igual de rápido. */
const UMBRAL_INDICE = 24;
/** Polígonos de visión guardados (los más recientes). */
const POLIGONOS_MAX = 512;
const POLIGONOS = new Map<string, number[]>();

/**
 * Los muros que paran un sentido, repartidos en una rejilla: cada celda sabe qué muros la tocan (con un pelo de margen,
 * para que un muro justo en el borde de dos celdas esté en las dos). Una celda es una casilla, o más si los muros
 * ocupan mucho.
 */
interface Indice {
  segs: { p: Muro['p']; paso: Exclude<Paso, 'libre'> }[];
  x0: number; y0: number; tam: number; ancho: number; alto: number;
  celdas: (number[] | undefined)[];
  /** Marca de qué muros se han mirado ya en el recorrido de ahora (para no mirar dos veces uno largo). */
  visto: Uint32Array;
  vuelta: number;
}

const CELDAS_MAX = 1 << 18;
const INDICES = new WeakMap<readonly Muro[], Map<string, Indice>>();

const claveAbiertas = (abiertas: Abiertas) => (abiertas?.length ? abiertas.join(',') : '');

function indiceDe(muros: readonly Muro[], s: Sentido, abiertas: Abiertas): Indice {
  let porSentido = INDICES.get(muros);
  if (!porSentido) INDICES.set(muros, (porSentido = new Map()));
  const clave = `${s}|${claveAbiertas(abiertas)}`;
  const hecho = porSentido.get(clave);
  if (hecho) return hecho;
  if (porSentido.size > 16) porSentido.clear();

  const segs: Indice['segs'] = [];
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const m of muros) {
    const paso = pasoDe(m, s, abiertas);
    if (paso === 'libre') continue;
    segs.push({ p: m.p, paso });
    x0 = Math.min(x0, m.p[0], m.p[2]); x1 = Math.max(x1, m.p[0], m.p[2]);
    y0 = Math.min(y0, m.p[1], m.p[3]); y1 = Math.max(y1, m.p[1], m.p[3]);
  }
  const e = 1e-6;
  if (!segs.length) { x0 = y0 = 0; x1 = y1 = 1; }
  x0 = Math.floor(x0 - e) - 1; y0 = Math.floor(y0 - e) - 1;
  let tam = 1;
  while (Math.ceil((x1 + e + 1 - x0) / tam) * Math.ceil((y1 + e + 1 - y0) / tam) > CELDAS_MAX) tam *= 2;
  const ancho = Math.ceil((x1 + e + 1 - x0) / tam), alto = Math.ceil((y1 + e + 1 - y0) / tam);
  const celdas: Indice['celdas'] = new Array(ancho * alto);
  segs.forEach((g, i) => {
    const [ax, ay, bx, by] = g.p;
    const cx0 = Math.floor((Math.min(ax, bx) - e - x0) / tam), cx1 = Math.floor((Math.max(ax, bx) + e - x0) / tam);
    const cy0 = Math.floor((Math.min(ay, by) - e - y0) / tam), cy1 = Math.floor((Math.max(ay, by) + e - y0) / tam);
    const dx = bx - ax, dy = by - ay, l = Math.hypot(dx, dy);
    for (let cy = cy0; cy <= cy1; cy++) {
      for (let cx = cx0; cx <= cx1; cx++) {
        // Un muro en diagonal no toca todas las celdas de su caja: solo las que pasan a menos de media diagonal
        if (cx1 > cx0 && cy1 > cy0 && l > 0) {
          const mx = x0 + (cx + 0.5) * tam, my = y0 + (cy + 0.5) * tam;
          if (Math.abs((mx - ax) * dy - (my - ay) * dx) / l > tam * Math.SQRT1_2 + e) continue;
        }
        (celdas[cy * ancho + cx] ??= []).push(i);
      }
    }
  });
  const ix: Indice = { segs, x0, y0, tam, ancho, alto, celdas, visto: new Uint32Array(segs.length), vuelta: 0 };
  porSentido.set(clave, ix);
  return ix;
}

/**
 * Recorre, en orden, las celdas que pisa el segmento a→b (hasta la fracción `tope`) y llama a `muro` con cada muro de
 * ellas, una vez cada uno. Se para si `muro` devuelve true, o si `alSalir` (con la fracción a la que el segmento sale
 * de cada celda) devuelve true.
 */
function recorrer(ix: Indice, ax: number, ay: number, bx: number, by: number, muro: (g: number) => boolean, alSalir?: (salida: number) => boolean, tope = 1) {
  if (!ix.segs.length) return;
  if (++ix.vuelta >= 0xffffffff) { ix.visto.fill(0); ix.vuelta = 1; }
  const vuelta = ix.vuelta;
  const dx = bx - ax, dy = by - ay;
  // Recortar el segmento a la rejilla (fuera de ella no hay muros)
  let t0 = 0, t1 = tope;
  const X0 = ix.x0, Y0 = ix.y0, X1 = ix.x0 + ix.ancho * ix.tam, Y1 = ix.y0 + ix.alto * ix.tam;
  for (const [p, q] of [[-dx, ax - X0], [dx, X1 - ax], [-dy, ay - Y0], [dy, Y1 - ay]] as const) {
    if (p === 0) { if (q < 0) return; continue; }
    const r = q / p;
    if (p < 0) { if (r > t1) return; if (r > t0) t0 = r; } else { if (r < t0) return; if (r < t1) t1 = r; }
  }
  const tam = ix.tam;
  const sx = ax + dx * t0, sy = ay + dy * t0;
  let cx = Math.min(ix.ancho - 1, Math.max(0, Math.floor((sx - X0) / tam)));
  let cy = Math.min(ix.alto - 1, Math.max(0, Math.floor((sy - Y0) / tam)));
  const pasoX = dx > 0 ? 1 : dx < 0 ? -1 : 0, pasoY = dy > 0 ? 1 : dy < 0 ? -1 : 0;
  const dtX = pasoX ? (tam / Math.abs(dx)) : Infinity, dtY = pasoY ? (tam / Math.abs(dy)) : Infinity;
  let tX = pasoX ? (X0 + (cx + (pasoX > 0 ? 1 : 0)) * tam - ax) / dx : Infinity;
  let tY = pasoY ? (Y0 + (cy + (pasoY > 0 ? 1 : 0)) * tam - ay) / dy : Infinity;
  for (;;) {
    const lista = ix.celdas[cy * ix.ancho + cx];
    if (lista) {
      for (const g of lista) {
        if (ix.visto[g] === vuelta) continue;
        ix.visto[g] = vuelta;
        if (muro(g)) return;
      }
    }
    const salida = Math.min(tX, tY);
    if (alSalir?.(Math.min(salida, t1))) return;
    if (salida >= t1) return;
    if (tX < tY) { cx += pasoX; tX += dtX; } else { cy += pasoY; tY += dtY; }
    if (cx < 0 || cy < 0 || cx >= ix.ancho || cy >= ix.alto) return;
  }
}

/** Una huella corta de los muros (ids, puntos, tipo y puerta), para guardar polígonos aunque el array sea otro. */
const HUELLAS = new WeakMap<readonly Muro[], string>();
function huellaMuros(muros: readonly Muro[]): string {
  const hecha = HUELLAS.get(muros);
  if (hecha !== undefined) return hecha;
  // Dos hashes de 32 bits (FNV-1a y djb2) sobre el texto de cada muro
  let h1 = 0x811c9dc5, h2 = 5381;
  const mezclar = (t: string) => {
    for (let i = 0; i < t.length; i++) {
      const c = t.charCodeAt(i);
      h1 = Math.imul(h1 ^ c, 0x01000193);
      h2 = (Math.imul(h2, 33) + c) | 0;
    }
  };
  for (const m of muros) mezclar(`${m.id};${m.p[0]},${m.p[1]},${m.p[2]},${m.p[3]};${m.tipo ?? ''};${m.puerta ?? ''};`);
  const h = `${muros.length}:${(h1 >>> 0).toString(36)}${(h2 >>> 0).toString(36)}`;
  HUELLAS.set(muros, h);
  return h;
}

/** A la milésima: el polígono no necesita más y pesa menos. */
const r2m = (n: number) => Math.round(n * 1000) / 1000;

function distSegmento(o: Punto, p: Muro['p']): number {
  const [ax, ay, bx, by] = p;
  const dx = bx - ax, dy = by - ay;
  const l = dx * dx + dy * dy;
  const t = l ? Math.max(0, Math.min(1, ((o.x - ax) * dx + (o.y - ay) * dy) / l)) : 0;
  return Math.hypot(ax + t * dx - o.x, ay + t * dy - o.y);
}

/** ¿Está el punto dentro del polígono (x0, y0, x1, y1…)? */
export function dentroDePoligono(p: readonly number[], x: number, y: number): boolean {
  let d = false;
  const n = p.length / 2;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = p[2 * i], yi = p[2 * i + 1], xj = p[2 * j], yj = p[2 * j + 1];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) d = !d;
  }
  return d;
}

// ── Cambiar los muros de una escena ──────────────────────────

/** Los muros con los nuevos añadidos (o cambiados, si ya había uno con ese id). */
export function conMuros(muros: readonly Muro[] | undefined, nuevos: readonly Muro[]): Muro[] {
  const limpios = nuevos.map(limpiarMuro);
  const ids = new Set(limpios.map((m) => m.id));
  return [...(muros ?? []).filter((m) => !ids.has(m.id)), ...limpios];
}

/** Los muros sin estos. */
export const sinMuros = (muros: readonly Muro[] | undefined, ids: readonly string[]): Muro[] => {
  const fuera = new Set(ids);
  return (muros ?? []).filter((m) => !fuera.has(m.id));
};

/**
 * Lo que dibuja el Máster de un tirón con la herramienta de muros: una cadena de puntos (en casillas) se vuelve una
 * fila de muros pegados, del mismo tipo. Los ids, de quien llama (las acciones no inventan ids).
 */
export function murosDeCadena(puntos: readonly Punto[], ids: readonly string[], base: Omit<Muro, 'id' | 'p'> = {}): Muro[] {
  const out: Muro[] = [];
  for (let i = 0; i + 1 < puntos.length && i < ids.length; i++) {
    const a = puntos[i], b = puntos[i + 1];
    if (a.x === b.x && a.y === b.y) continue;
    out.push(limpiarMuro({ ...base, id: ids[i], p: [a.x, a.y, b.x, b.y] }));
  }
  return out;
}

/** El punto más cercano en la cuadrícula: esquinas de casilla y, con `medias`, también los medios. */
export function imantar(p: Punto, medias = false): Punto {
  const k = medias ? 2 : 1;
  return { x: Math.round(p.x * k) / k, y: Math.round(p.y * k) / k };
}

/** El muro más cercano a un punto (en casillas), si está a menos de `max` casillas. */
export function muroCerca(muros: readonly Muro[], p: Punto, max = 0.3): Muro | undefined {
  let mejor: Muro | undefined, d = max;
  for (const m of muros) {
    const x = distSegmento(p, m.p);
    if (x <= d) { d = x; mejor = m; }
  }
  return mejor;
}

/** El centro de un muro (donde va el icono de la puerta). */
export const centroMuro = (m: Muro): Punto => ({ x: (m.p[0] + m.p[2]) / 2, y: (m.p[1] + m.p[3]) / 2 });
