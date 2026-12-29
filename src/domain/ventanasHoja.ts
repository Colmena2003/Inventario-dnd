// Las ventanas de las hojas de personaje sobre el tablero (ui/mesa/HojasMesa.tsx): cuáles hay, cuál va delante, dónde está
// y cuánto mide cada una, y cuáles están reducidas a un bloque. Todo en píxeles de diseño del lienzo. Puro.

export interface Marco { x: number; y: number; w: number; h: number }
export interface Punto { x: number; y: number }
export type PestanaHoja = 'hoja' | 'inventario' | 'tiradas';
export const PESTANAS_HOJA: { id: PestanaHoja; texto: string }[] = [
  { id: 'hoja', texto: 'Hoja' }, { id: 'inventario', texto: 'Inventario' }, { id: 'tiradas', texto: 'Tiradas' },
];

export interface VentanaHoja {
  marco: Marco;
  pestana: PestanaHoja;
  abierta: boolean;
  minimizada?: boolean;
  /** Dónde se ha dejado el bloque; sin él, en la fila de encima de la barra. */
  bloque?: Punto;
}

/** `orden`: de atrás adelante. Una cerrada se queda en `ventanas`, para volver a su sitio. */
export interface HojasAbiertas { orden: string[]; ventanas: Record<string, VentanaHoja>; pestana: PestanaHoja }
export const SIN_HOJAS: HojasAbiertas = { orden: [], ventanas: {}, pestana: 'hoja' };

export const HOJA_MIN = { w: 420, h: 480 } as const;
export const HOJA_MAX = { w: 1100, h: 960 } as const;
const HOJA_INICIAL = { w: 760, h: 780 } as const;
/** Lo que ocupa arriba la línea de iniciativa y abajo la barra de mano, con sus recursos. */
const ARRIBA = 152, ABAJO = 176;
/** Lo que siempre queda a la vista de la cabecera, para poder cogerla. */
const ASOMA = 140;
const CABECERA = 64;
const entre = (n: number, min: number, max: number) => Math.min(Math.max(n, min), Math.max(min, max));

type Lienzo = { ancho: number; alto: number };

/** Mete un marco en el lienzo: tamaño entre el mínimo y el máximo, y la cabecera siempre al alcance. */
export function encajar(m: Marco, l: Lienzo): Marco {
  const w = Math.round(entre(m.w, HOJA_MIN.w, Math.min(HOJA_MAX.w, l.ancho))), h = Math.round(entre(m.h, HOJA_MIN.h, Math.min(HOJA_MAX.h, l.alto)));
  return { w, h, x: Math.round(entre(m.x, ASOMA - w, l.ancho - ASOMA)), y: Math.round(entre(m.y, 0, l.alto - CABECERA)) };
}

/** Los bordes de los que se tira: «n», «se»… */
export type Borde = 'n' | 's' | 'e' | 'o' | 'ne' | 'no' | 'se' | 'so';
export const BORDES: Borde[] = ['n', 's', 'e', 'o', 'ne', 'no', 'se', 'so'];

/** Tira de un borde o una esquina: el lado contrario no se mueve, tampoco al llegar al mínimo o al máximo. */
export function estirar(m: Marco, borde: Borde, dx: number, dy: number, l: Lienzo): Marco {
  let { x, y, w, h } = m;
  const maxW = Math.min(HOJA_MAX.w, l.ancho), maxH = Math.min(HOJA_MAX.h, l.alto);
  if (borde.includes('e')) w = entre(m.w + dx, HOJA_MIN.w, maxW);
  if (borde.includes('o')) { w = entre(m.w - dx, HOJA_MIN.w, maxW); x = m.x + m.w - w; }
  if (borde === 's' || borde === 'se' || borde === 'so') h = entre(m.h + dy, HOJA_MIN.h, maxH);
  if (borde === 'n' || borde === 'ne' || borde === 'no') {
    // Por arriba no se sale del lienzo: la cabecera se perdería
    h = entre(m.h - Math.max(dy, -m.y), HOJA_MIN.h, maxH);
    y = Math.max(0, m.y + m.h - h);
  }
  return { x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) };
}

/** Dónde sale una hoja que nunca se ha movido: sin tapar la línea de iniciativa, la barra ni el panel del Grupo, y cada una un poco más allá que la anterior. */
function marcoInicial(cuantas: number, l: Lienzo): Marco {
  const paso = (cuantas % 5) * 44;
  return encajar({ w: HOJA_INICIAL.w, h: Math.min(HOJA_INICIAL.h, l.alto - ARRIBA - ABAJO), x: 500 + paso, y: ARRIBA + paso }, l);
}

/** Abre (o trae delante y despliega) la hoja de ese personaje, donde estaba la última vez. */
export function abrirHoja(s: HojasAbiertas, id: string, l: Lienzo, pestana?: PestanaHoja): HojasAbiertas {
  const ya = s.ventanas[id];
  const abiertas = s.orden.filter((x) => x !== id);
  const v: VentanaHoja = ya
    ? { ...ya, marco: encajar(ya.marco, l), pestana: pestana ?? (ya.abierta ? ya.pestana : s.pestana), abierta: true, minimizada: false }
    : { marco: marcoInicial(abiertas.length, l), pestana: pestana ?? s.pestana, abierta: true };
  return { ...s, orden: [...abiertas, id], ventanas: { ...s.ventanas, [id]: v } };
}

export function cerrarHoja(s: HojasAbiertas, id: string): HojasAbiertas {
  const v = s.ventanas[id];
  if (!v?.abierta) return s;
  return { ...s, orden: s.orden.filter((x) => x !== id), ventanas: { ...s.ventanas, [id]: { ...v, abierta: false, minimizada: false, bloque: undefined } } };
}

export const alFrente = (s: HojasAbiertas, id: string): HojasAbiertas =>
  (s.orden.includes(id) && s.orden[s.orden.length - 1] !== id ? { ...s, orden: [...s.orden.filter((x) => x !== id), id] } : s);

export function cambiarHoja(s: HojasAbiertas, id: string, cambio: Partial<VentanaHoja>): HojasAbiertas {
  const v = s.ventanas[id];
  return v ? { ...s, ...(cambio.pestana ? { pestana: cambio.pestana } : {}), ventanas: { ...s.ventanas, [id]: { ...v, ...cambio } } } : s;
}

/** Quita las de quien ya no está o ya no se puede abrir (otro rol en el mismo navegador). */
export function filtrarHojas(s: HojasAbiertas, vale: (id: string) => boolean): HojasAbiertas {
  return s.orden.every(vale) ? s : { ...s, orden: s.orden.filter(vale) };
}

const numero = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);

/** Lo guardado en el navegador: sitios, tamaños y última pestaña. Las hojas no se reabren solas; lo que no se entiende, fuera. */
export function leerHojas(texto: string | null): HojasAbiertas {
  try {
    const x = JSON.parse(texto ?? 'null') as Partial<HojasAbiertas> | null;
    if (!x || typeof x !== 'object') return SIN_HOJAS;
    const vale = (t: unknown): t is PestanaHoja => PESTANAS_HOJA.some((y) => y.id === t);
    const ventanas: Record<string, VentanaHoja> = {};
    for (const [id, v] of Object.entries(x.ventanas ?? {})) {
      const m = v?.marco;
      if (!m || ![m.x, m.y, m.w, m.h].every(numero)) continue;
      ventanas[id] = { marco: { x: m.x, y: m.y, w: m.w, h: m.h }, pestana: vale(v.pestana) ? v.pestana : 'hoja', abierta: false };
    }
    return { orden: [], ventanas, pestana: vale(x.pestana) ? x.pestana : 'hoja' };
  } catch { return SIN_HOJAS; }
}
