// Los objetos del mapa: una imagen suelta que el Máster pone encima de una escena y mueve, estira, gira, esconde o quita
// (el huevo de dragón que se llevan, el puente que cae, el tejado de la casa). No es nadie: ni tiene vida, ni ocupa sitio, ni
// la pilla un área. Se guarda como una ficha (fichas.ts) con `pieza`, en la misma tabla: así la escondida y la de una
// escena preparada no llegan al navegador de los jugadores (tablas.ts), y solo la toca el Máster. Las reglas no la ven:
// `fichasDeEscena` y las que salen de ella solo dan personajes y criaturas; las piezas, `piezasDeEscena`.
//
// Su sitio y su tamaño van en casillas, con decimales: una imagen no tiene por qué casar con la cuadrícula. Puro.

import { fichasDe, giroNormal, motivoPosicion, PIES_CASILLA, type Ficha } from './fichas';
import type { Estado } from './tipos';

export type Pieza = Ficha & { pieza: NonNullable<Ficha['pieza']>; tam: { ancho: number; alto: number } };

/** Los lados de una pieza, en casillas: de 1 pie y pico a un mapa entero. */
export const LADO_PIEZA_MIN = 0.25;
export const LADO_PIEZA_MAX = 100;
export const PIEZAS_POR_ESCENA = 100;
export const NOMBRE_PIEZA_MAX = 60;
const URL_MAX = 3_000_000;

/** Lo que se pone al soltar una imagen. */
export interface NuevaPieza {
  piezaId: string;
  url: string;
  nombre: string;
  x: number;
  y: number;
  ancho: number;
  alto: number;
  giro?: number;
  oculta?: boolean;
  bloqueada?: boolean;
  /** Tapa a las fichas (un tejado, la copa de un árbol). Sin él, va en el suelo, debajo de ellas. */
  encima?: boolean;
  /** Solo sale en estos momentos de la escena (momentos.ts); sin lista, en todos. */
  momentos?: string[];
  /** Cuál tapa a cuál, entre los de su capa. Sin él, el que se pone queda encima de los que hay. */
  orden?: number;
}

export type CambiosPieza = Partial<Omit<NuevaPieza, 'piezaId' | 'url'>>;

export const esPieza = (f: Ficha | undefined): f is Pieza => !!f?.pieza && !!f.tam;
const ordenDe = (f: Pieza) => f.pieza.orden ?? 0;
/** Los objetos de una escena, de abajo arriba: el último tapa a los demás. */
export const piezasDeEscena = (e: Pick<Estado, 'fichas'>, escenaId: string | undefined): Pieza[] =>
  (escenaId ? (e.fichas ?? []).filter((f): f is Pieza => f.escenaId === escenaId && esPieza(f)).sort((a, b) => ordenDe(a) - ordenDe(b)) : []);
const ORDEN_MAX = 1_000_000;
/** El orden que la pone encima (o debajo) de todos los demás de su capa; null si ya lo está. */
export function ordenAlExtremo(e: Pick<Estado, 'fichas'>, f: Pieza, extremo: 'frente' | 'fondo'): number | null {
  const suyas = piezasDeEscena(e, f.escenaId).filter((p) => !!p.pieza.encima === !!f.pieza.encima);
  const otra = extremo === 'frente' ? suyas[suyas.length - 1] : suyas[0];
  return !otra || otra.id === f.id ? null : ordenDe(otra) + (extremo === 'frente' ? 1 : -1);
}
/** El que lleva uno recién puesto, para que no salga debajo de otro que se trajo al frente. */
export const ordenNuevo = (e: Pick<Estado, 'fichas'>, escenaId: string): number => Math.max(0, ...piezasDeEscena(e, escenaId).map(ordenDe));
export const pieza = (e: Estado, id: string): Pieza | undefined => fichasDe(e).find((f): f is Pieza => f.id === id && esPieza(f));

/** A centésimas de casilla: lo que se guarda. */
export const aCentesima = (n: number) => Math.round(n * 100) / 100 + 0;

/** Por qué no vale ese lado (null si vale). */
function motivoLado(n: number): string | null {
  return Number.isFinite(n) && n >= LADO_PIEZA_MIN && n <= LADO_PIEZA_MAX ? null
    : `Un objeto del mapa mide de ${String(LADO_PIEZA_MIN * PIES_CASILLA).replace('.', ',')} a ${LADO_PIEZA_MAX * PIES_CASILLA} pies por lado`;
}

const URL_IMAGEN = /^(https?:\/\/|data:image\/|\/)/i;

/** Por qué no vale esa pieza (null si vale). */
export function motivoPieza(p: NuevaPieza): string | null {
  if (!p.piezaId) return 'A ese objeto le falta el id';
  if (typeof p.url !== 'string' || !URL_IMAGEN.test(p.url) || p.url.length > URL_MAX) return 'Un objeto del mapa necesita su imagen';
  if (p.orden !== undefined && !(Number.isInteger(p.orden) && Math.abs(p.orden) <= ORDEN_MAX)) return 'Ese orden no vale';
  return motivoPosicion(p.x, p.y) ?? motivoLado(p.ancho) ?? motivoLado(p.alto);
}

const nombreLimpio = (n: string | undefined) => (n ?? '').replace(/\s+/g, ' ').trim().slice(0, NOMBRE_PIEZA_MAX) || 'Objeto';

/** La fila que se guarda. El actor es ella misma: ningún personaje ni criatura se llama así, y ningún jugador la mueve. */
export function armarPieza(escenaId: string, p: NuevaPieza, fecha: number): Pieza {
  const giro = giroNormal(p.giro);
  return {
    id: p.piezaId, escenaId, actorId: `pieza:${p.piezaId}`, x: aCentesima(p.x), y: aCentesima(p.y),
    tam: { ancho: aCentesima(p.ancho), alto: aCentesima(p.alto) }, ...(giro ? { giro } : {}),
    pieza: { url: p.url, nombre: nombreLimpio(p.nombre), ...(p.encima ? { encima: true as const } : {}), ...(p.momentos?.length ? { momentos: [...new Set(p.momentos)] } : {}), ...(p.orden ? { orden: p.orden } : {}) },
    ...(p.oculta ? { oculta: true as const } : {}), ...(p.bloqueada ? { bloqueada: true as const } : {}), creada: fecha, actualizada: fecha,
  };
}

/** Lo que haría falta para volver a ponerla igual (duplicarla, llevarla a la copia de una escena). */
export const datosPieza = (f: Pieza): NuevaPieza => ({
  piezaId: f.id, url: f.pieza.url, nombre: f.pieza.nombre, x: f.x, y: f.y, ancho: f.tam.ancho, alto: f.tam.alto,
  giro: f.giro, oculta: f.oculta, bloqueada: f.bloqueada, encima: f.pieza.encima, momentos: f.pieza.momentos, orden: f.pieza.orden,
});

/** La pieza con esos cambios. */
export function conCambiosPieza(f: Pieza, c: CambiosPieza, fecha: number): Pieza {
  const antes = datosPieza(f);
  const dados = Object.fromEntries(Object.entries(c).filter(([, v]) => v !== undefined)) as CambiosPieza;
  return { ...armarPieza(f.escenaId, { ...antes, ...dados }, fecha), creada: f.creada };
}

/**
 * Lo que mide al soltarla, en casillas y con la proporción de la imagen. No se sabe cuánto mide de verdad lo que sale en
 * ella, así que entra de una casilla y se estira a mano; una imagen grande y alargada (un puente, un carro), de dos.
 */
export function tamInicial(ancho: number, alto: number): { ancho: number; alto: number } {
  const mayor = Math.max(1, ancho, alto), menor = Math.max(1, Math.min(ancho, alto));
  const lado = mayor / menor >= 1.6 ? 2 : 1;
  const de = (n: number) => aCentesima(Math.max(LADO_PIEZA_MIN, (Math.max(1, n) / mayor) * lado));
  return { ancho: de(ancho), alto: de(alto) };
}

/** El hueco de una pieza en el mapa, en casillas, y sus grados. */
export interface FormaPieza { x: number; y: number; ancho: number; alto: number; giro: number }
export const formaDe = (f: Pieza): FormaPieza => ({ x: f.x, y: f.y, ancho: f.tam.ancho, alto: f.tam.alto, giro: f.giro ?? 0 });

/**
 * Estirar desde una esquina o un lado, también girada (se estira por sus lados, no por los del mapa). Las esquinas guardan
 * la proporción (`libre`: cada lado por su cuenta); los lados estiran solo el suyo. Lo de enfrente no se mueve. `m`, dónde
 * está el ratón, en casillas.
 */
export function estirarPieza(f: FormaPieza, asa: string, m: { x: number; y: number }, libre = false): FormaPieza {
  const tope = (n: number) => Math.min(LADO_PIEZA_MAX, Math.max(LADO_PIEZA_MIN, n));
  const rad = (f.giro * Math.PI) / 180, cos = Math.cos(rad), sen = Math.sin(rad);
  const cx = f.x + f.ancho / 2, cy = f.y + f.alto / 2;
  // El ratón, en los ejes de la pieza y contado desde su centro
  const mx = (m.x - cx) * cos + (m.y - cy) * sen, my = (m.y - cy) * cos - (m.x - cx) * sen;
  const sx = asa.includes('e') ? 1 : asa.includes('w') ? -1 : 0, sy = asa.includes('s') ? 1 : asa.includes('n') ? -1 : 0;
  let ancho = sx ? tope(sx * mx + f.ancho / 2) : f.ancho;
  let alto = sy ? tope(sy * my + f.alto / 2) : f.alto;
  if (sx && sy && !libre) {
    // El lado que más se aleja manda; sin que el otro se salga de sus topes
    const k = Math.min(LADO_PIEZA_MAX / Math.max(f.ancho, f.alto), Math.max(LADO_PIEZA_MIN / Math.min(f.ancho, f.alto), ancho / f.ancho, alto / f.alto));
    ancho = f.ancho * k;
    alto = f.alto * k;
  }
  // Lo de enfrente, quieto: el centro se corre la mitad de lo que crece, por los ejes de la pieza
  const dx = (sx * (ancho - f.ancho)) / 2, dy = (sy * (alto - f.alto)) / 2;
  const nx = cx + dx * cos - dy * sen, ny = cy + dx * sen + dy * cos;
  return { x: aCentesima(nx - ancho / 2), y: aCentesima(ny - alto / 2), ancho: aCentesima(ancho), alto: aCentesima(alto), giro: f.giro };
}

/** Con Mayús al arrastrar: el centro, al de su casilla (o a la raya entre dos, si es más grande). */
export function alCentroDeCasilla(f: { x: number; y: number; ancho: number; alto: number }): { x: number; y: number } {
  const eje = (v: number, lado: number) => aCentesima(Math.round((v + lado / 2) * 2) / 2 - lado / 2);
  return { x: eje(f.x, f.ancho), y: eje(f.y, f.alto) };
}
