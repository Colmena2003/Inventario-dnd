import type { Criatura, Espacio, Tamano } from './tipos';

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

/** El espacio cuadrado de un tamaño, en pies: 2,5 × 2,5 el diminuto … 20 × 20 el gargantuesco. */
export const espacioDeTamano = (t: Tamano): Espacio => ({ ancho: ESPACIO_PIES[t], largo: ESPACIO_PIES[t] });

/** Lado más grande que se acepta (una isla tortuga, un kraken): 300 pies, 60 casillas. */
export const ESPACIO_MAX_PIES = 300;

/** Un lado vale si es 2,5 (lo diminuto) o un múltiplo de 5 entre 5 y ESPACIO_MAX_PIES. */
const ladoValido = (n: number) => n === 2.5 || (Number.isInteger(n) && n >= 5 && n <= ESPACIO_MAX_PIES && n % 5 === 0);

/** null si el espacio vale; si no, por qué. */
export function validarEspacio(e: Espacio | undefined): string | null {
  if (!e) return null;
  if (!ladoValido(e.ancho) || !ladoValido(e.largo)) return `El espacio va en múltiplos de 5 pies (2,5 para lo diminuto), hasta ${ESPACIO_MAX_PIES}`;
  return null;
}

/**
 * Casillas de 5 pies que ocupa en el tablero, de ancho y de largo: por tamaño (½ diminuto, 1 pequeño y mediano,
 * 2 grande, 3 enorme, 4 gargantuesco) o con el espacio propio de un actor (6 × 6 para un espacio de 30 por 30 pies).
 */
export function casillasDe(t: Tamano | Espacio): { ancho: number; largo: number } {
  const e = typeof t === 'string' ? espacioDeTamano(t) : t;
  return { ancho: e.ancho / 5, largo: e.largo / 5 };
}

// «occupies a 30-by-30-foot space», «a 10 by 20 ft. space», «20 by 20 ft. or larger» (la tabla de tamaños),
// «ocupa un espacio de 30 por 30 pies», «espacio de 6 × 9 m». Sin «space»/«espacio» ni «or larger» no vale: «a 5 by
// 30 ft. line» es el área de un aliento, no el espacio de nadie.
const N = String.raw`(\d+(?:[.,]\d+)?)`;
const POR = String.raw`\s*(?:-?\s*by\s*-?|por|x|×)\s*`;
const UNIDAD = String.raw`\s*-?\s*(foot|feet|ft\.?|pies|m\b)`;
const ESPACIO_TEXTO = [
  new RegExp(`${N}${POR}${N}${UNIDAD}\\s*(?:space|square|or larger)`, 'i'),
  new RegExp(`(?:space|espacio)\\s+(?:of|de)\\s+${N}${POR}${N}${UNIDAD}`, 'i'),
];

/** El espacio que dice un texto del bestiario, en pies (lo que venga en metros se pasa). null si no lo dice. */
export function espacioDeTexto(texto: string | undefined): Espacio | null {
  for (const re of ESPACIO_TEXTO) {
    const m = re.exec(texto ?? '');
    if (!m) continue;
    const pies = (n: string) => (m[3].toLowerCase().startsWith('m') ? piesDe(numero(n)) : numero(n));
    const e = { ancho: pies(m[1]), largo: pies(m[2]) };
    if (!validarEspacio(e)) return e;
  }
  return null;
}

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
export function tamanoDe(texto: string | undefined): Tamano | null {
  for (const palabra of (texto ?? '').toLowerCase().split(/[^\p{L}]+/u)) {
    const t = TAMANO_DE[palabra];
    if (t) return t;
  }
  return null;
}

/**
 * Espacio de una criatura del bestiario: el puesto a mano; si no, el que digan su tamaño o sus rasgos y notas
 * («Gargantuan (20 by 20 ft. or larger)», «occupies a 30-by-30-foot space»); si no, el de su tamaño (mediano sin dato).
 */
export function espacioDeCriatura(c?: Pick<Criatura, 'espacio' | 'tamano' | 'habilidades' | 'notas'>): Espacio {
  if (c?.espacio) return c.espacio;
  for (const t of [c?.tamano, c?.notas, ...(c?.habilidades ?? []).flatMap((h) => [h.detalle, h.descripcion])]) {
    const e = espacioDeTexto(t);
    if (e) return e;
  }
  return espacioDeTamano(tamanoDe(c?.tamano) ?? 'mediano');
}
