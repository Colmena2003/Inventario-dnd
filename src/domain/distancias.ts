import type { Tamano } from './tipos';

// Las distancias de la app van siempre en pies, como en el manual: «60 pies», «Personal (cono de 15 pies)».
// Lo guardado antes en metros (alcances «18 m», distancias de armas «6/18 m», visión en la oscuridad 18) se pasa a
// pies al migrar (objetos.ts) y, por si llega texto antiguo de otro cliente, también al enseñarlo.

/** 1,5 m son 5 pies: se redondea al pie, que es como vienen en los manuales (18 m → 60). */
export const piesDe = (metros: number) => Math.round(metros / 0.3);

// Un número suelto (no el 8 de «2d8») seguido de la unidad sin más letras detrás (no la «m» de «2d8 más»).
const NUM = String.raw`(?<![\p{L}\d.,])(\d+(?:[.,]\d+)?)`;
const FIN = String.raw`(?![\p{L}\d])`;
const numero = (s: string) => Number(s.replace(',', '.'));

/**
 * Cambia a pies las distancias en metros de un texto: «18 m» → «60 pies», «6/18 m» → «20/60 pies»,
 * «1,5 km» → «1 milla». Lo que ya está en pies, o no es una distancia, se queda igual.
 */
export function textoEnPies(s: string): string {
  return s
    .replace(new RegExp(`${NUM}\\s?km${FIN}`, 'gu'), (_m, n: string) => {
      const millas = Math.round((numero(n) / 1.5) * 10) / 10;
      return `${String(millas).replace('.', ',')} ${millas === 1 ? 'milla' : 'millas'}`;
    })
    .replace(new RegExp(`${NUM}\\s?/\\s?(\\d+(?:[.,]\\d+)?)\\s?m${FIN}`, 'gu'), (_m, a: string, b: string) => `${piesDe(numero(a))}/${piesDe(numero(b))} pies`)
    .replace(new RegExp(`${NUM}\\s?m${FIN}`, 'gu'), (_m, n: string) => `${piesDe(numero(n))} pies`);
}

/** Espacio que ocupa una criatura según su tamaño, en pies de lado (manual del jugador, las dos ediciones). */
export const ESPACIO_PIES: Record<Tamano, number> = { diminuto: 2.5, pequeño: 5, mediano: 5, grande: 10, enorme: 15, gargantuesco: 20 };

/**
 * Casillas de 5 pies de lado que ocupa en el tablero por su tamaño: ½ diminuto, 1 pequeño y mediano, 2 grande,
 * 3 enorme, 4 gargantuesco (como mínimo: una criatura con espacio propio ocupa más, ver `espacioDe`).
 */
export const casillasDe = (t: Tamano) => ESPACIO_PIES[t] / 5;

/** Lo que ocupa una criatura en el suelo, en pies: ancho × largo (cuadrado si son iguales). */
export interface Espacio {
  ancho: number;
  largo: number;
}

/** Lado máximo que se acepta (una milla): más allá es un error de tecleo, no una criatura. */
const LADO_MAX = 5280;
const UNIDAD = String.raw`(?:pies|pie|ft\.?|feet|foot)`;
const N = String.raw`(\d+(?:\.\d+)?)`;
const DOBLE = new RegExp(String.raw`${N}\s*-?\s*${UNIDAD}?\s*(?:×|x|\*|-?by-?|por)\s*${N}`);
const SOLO = new RegExp(String.raw`^\s*${N}\s*${UNIDAD}?\s*$`);
const OCUPA = new RegExp(String.raw`(?:espacio|space|ocupa|occupies)[^.\d]{0,30}${N}\s*-?\s*${UNIDAD}`);

/**
 * El espacio escrito en un texto: «30» o «30 pies» (30 × 30), «20 × 40 pies», «30 por 30 pies», «occupies a
 * 30-by-30-foot space», «ocupa un espacio de 30 pies». El gargantuesco del manual es «20 por 20 pies **o más**»: hay
 * criaturas (la Tarasca, el Kraken, barcos) que ocupan más, y esto lo recoge. null si el texto no dice ningún espacio.
 */
export function espacioDeTexto(texto: string | undefined): Espacio | null {
  const t = (texto ?? '').toLowerCase().replace(/(\d),(\d)/g, '$1.$2');
  const vale = (v: number) => Number.isFinite(v) && v > 0 && v <= LADO_MAX;
  const doble = DOBLE.exec(t);
  if (doble) {
    const [a, b] = [Number(doble[1]), Number(doble[2])];
    if (vale(a) && vale(b)) return { ancho: Math.min(a, b), largo: Math.max(a, b) };
  }
  const solo = SOLO.exec(t) ?? OCUPA.exec(t);
  const a = Number(solo?.[1]);
  return solo && vale(a) ? { ancho: a, largo: a } : null;
}

/**
 * El espacio de una criatura: el suyo propio si lo tiene (manda sobre el tamaño) o el de su tamaño. Sin ninguno de
 * los dos, el de una mediana (5 pies).
 */
export function espacioDe(tamano: Tamano | null | undefined, propio?: Espacio | null): Espacio {
  if (propio) return propio;
  const lado = ESPACIO_PIES[tamano ?? 'mediano'];
  return { ancho: lado, largo: lado };
}

/** Casillas de 5 pies que ocupa un espacio (½ para lo diminuto). */
export const casillasEspacio = (e: Espacio) => ({ ancho: e.ancho / 5, largo: e.largo / 5 });

const pies = (n: number) => String(n).replace('.', ',');
/** «20 pies», «20 × 40 pies». */
export const textoEspacio = (e: Espacio) => (e.ancho === e.largo ? `${pies(e.ancho)} pies` : `${pies(e.ancho)} × ${pies(e.largo)} pies`);

const TAMANO_DE: Record<string, Tamano> = {
  t: 'diminuto', tiny: 'diminuto', diminuto: 'diminuto', diminuta: 'diminuto',
  s: 'pequeño', small: 'pequeño', 'pequeño': 'pequeño', 'pequeña': 'pequeño', pequeno: 'pequeño', pequena: 'pequeño',
  m: 'mediano', medium: 'mediano', mediano: 'mediano', mediana: 'mediano',
  l: 'grande', large: 'grande', grande: 'grande',
  h: 'enorme', huge: 'enorme', enorme: 'enorme',
  g: 'gargantuesco', gargantuan: 'gargantuesco', gargantuesco: 'gargantuesco', gargantuesca: 'gargantuesco',
};

/**
 * Tamaño a partir de un texto libre del bestiario o de 5etools («Grande», «Huge», «H», «Mediano o Pequeño»): la
 * primera palabra que sea un tamaño. null si no hay ninguno.
 */
/** De menor a mayor. */
export const TAMANOS: Tamano[] = ['diminuto', 'pequeño', 'mediano', 'grande', 'enorme', 'gargantuesco'];
export function tamanoDe(texto: string | undefined): Tamano | null {
  for (const palabra of (texto ?? '').toLowerCase().split(/[^\p{L}]+/u)) {
    const t = TAMANO_DE[palabra];
    if (t) return t;
  }
  return null;
}
