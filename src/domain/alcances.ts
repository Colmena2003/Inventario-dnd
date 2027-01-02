// Alcances y áreas con número (docs/vtt/ANALISIS.md, A2.7): lo que el tablero necesitará para las plantillas y el
// «fuera de alcance». Siempre en pies. El alcance de los conjuros ya viene en español («60 pies», «Toque», «Personal
// (cono de 15 pies)»); el área de los que se lanzan a distancia está en su descripción, en inglés («20-foot-radius
// sphere», «a line 100 feet long and 5 feet wide»). Aquí se leen las dos cosas.

import { textoEnPies } from './distancias';
import { norm } from './texto';

export type TipoAlcance = 'personal' | 'toque' | 'distancia' | 'vista' | 'ilimitado' | 'especial';
export type FormaArea = 'esfera' | 'cubo' | 'cono' | 'linea' | 'cilindro' | 'emanacion' | 'radio' | 'cuadrado';

export interface Area {
  forma: FormaArea;
  /** El tamaño que la define: radio (esfera, cilindro, emanación, radio), lado (cubo, cuadrado) o largo (cono, línea). */
  pies: number;
  /** Ancho de una línea; alto de un cilindro. */
  ancho?: number;
  alto?: number;
}

export interface Alcance {
  tipo: TipoAlcance;
  /** A distancia: hasta dónde llega, en pies. */
  pies?: number;
  area?: Area;
}

/**
 * Las áreas que su texto dice de otra forma («in a cube 5 feet on each side», «each creature within range») y el
 * compendio no trae: sin ellas, el conjuro no se podía apuntar en el mapa. Sin edición, la misma en las dos.
 */
const AREA_SUELTA: Record<string, Alcance | { 2014: Alcance; 2024?: Alcance }> = {
  "aganazzar's scorcher": { tipo: 'personal', area: { forma: 'linea', pies: 30, ancho: 5 } },
  'cloud of daggers': { tipo: 'distancia', pies: 60, area: { forma: 'cubo', pies: 5 } },
  'dark star': { tipo: 'distancia', pies: 150, area: { forma: 'esfera', pies: 40 } },
  'earth tremor': { tipo: 'personal', area: { forma: 'radio', pies: 10 } },
  earthquake: { tipo: 'distancia', pies: 500, area: { forma: 'radio', pies: 100 } },
  'gust of wind': { tipo: 'personal', area: { forma: 'linea', pies: 60, ancho: 10 } },
  'reverse gravity': { tipo: 'distancia', pies: 100, area: { forma: 'cilindro', pies: 50, alto: 100 } },
  sleep: { 2014: { tipo: 'distancia', pies: 90, area: { forma: 'esfera', pies: 20 } } },
  'storm of vengeance': { 2014: { tipo: 'vista', area: { forma: 'radio', pies: 360 } }, 2024: { tipo: 'distancia', pies: 5280, area: { forma: 'radio', pies: 300 } } },
  thunderclap: { 2014: { tipo: 'personal', area: { forma: 'radio', pies: 5 } } },
  // Una ola de 30 pies de largo y 10 de ancho: se dibuja como un muro
  'tidal wave': { tipo: 'distancia', pies: 120, area: { forma: 'linea', pies: 30, ancho: 10 } },
};
export function areaSuelta(nombre: string, ed: '2014' | '2024'): Alcance | undefined {
  const x = AREA_SUELTA[nombre.trim().toLowerCase().replace(/[’`]/g, "'")];
  return x && ('2014' in x ? x[ed] : x);
}

export const PIES_MILLA = 5280;

const FORMAS: Record<string, FormaArea> = {
  sphere: 'esfera', esfera: 'esfera', cube: 'cubo', cubo: 'cubo', cone: 'cono', cono: 'cono', line: 'linea', linea: 'linea', línea: 'linea',
  cylinder: 'cilindro', cilindro: 'cilindro', emanation: 'emanacion', emanacion: 'emanacion', emanación: 'emanacion',
  radius: 'radio', radio: 'radio', square: 'cuadrado', cuadrado: 'cuadrado',
};

export const NOMBRE_FORMA: Record<FormaArea, string> = {
  esfera: 'esfera', cubo: 'cubo', cono: 'cono', linea: 'línea', cilindro: 'cilindro', emanacion: 'emanación', radio: 'radio', cuadrado: 'cuadrado',
};

// Sin importar actor.ts: hoja.ts usa este archivo y actor.ts usa hoja.ts (sería un círculo)
const distancia = (n: string, unidad: string) => Number(n.replace(',', '.')) * (/milla|mile/.test(unidad) ? PIES_MILLA : 1);

/** El área que describe un texto en inglés de 5etools, o null. */
export function areaDeTexto(texto?: string): Area | null {
  if (!texto) return null;
  const t = texto.replace(/‑|‐/g, '-');
  // «a line 100 feet long and 5 feet wide» / «100-foot-long, 5-foot-wide Line»
  const l1 = t.match(/line (\d+) feet long and (\d+) feet wide/i) ?? t.match(/(\d+)-foot-long,? (\d+)-foot-wide line/i);
  if (l1) return { forma: 'linea', pies: Number(l1[1]), ancho: Number(l1[2]) };
  // «5-foot-radius, 40-foot-high cylinder»
  const cil = t.match(/(\d+)-foot-radius,? (\d+)-foot-(?:high|tall) cylinder/i);
  if (cil) return { forma: 'cilindro', pies: Number(cil[1]), alto: Number(cil[2]) };
  const m = t.match(/(\d+)-foot(?:-radius)?,? (sphere|cube|cone|line|cylinder|emanation|square)\b/i) ?? t.match(/(\d+)-foot (radius)\b/i);
  if (m) return { forma: FORMAS[m[2].toLowerCase()], pies: Number(m[1]) };
  return areaEnEspanol(t);
}

/**
 * Lo mismo en español, como se escriben las fichas: «un cono de 15 pies», «una esfera de 20 pies de radio», «una línea
 * de 30 pies de largo y 5 de ancho», «un cilindro de 10 pies de radio y 40 de alto», «en un radio de 10 pies».
 */
function areaEnEspanol(texto: string): Area | null {
  const t = norm(texto);
  const l = t.match(/linea de (\d+) pies(?: de largo)?(?: y (\d+)(?: pies)? de ancho)?/);
  if (l) return { forma: 'linea', pies: Number(l[1]), ...(l[2] ? { ancho: Number(l[2]) } : {}) };
  const c = t.match(/cilindro de (\d+) pies de radio(?: y (\d+)(?: pies)? de alto)?/);
  if (c) return { forma: 'cilindro', pies: Number(c[1]), ...(c[2] ? { alto: Number(c[2]) } : {}) };
  const m = t.match(/\b(esfera|cubo|cono|emanacion|cuadrado|radio) de (\d+) pies/);
  return m ? { forma: FORMAS[m[1]], pies: Number(m[2]) } : null;
}

/** Lee el alcance de un conjuro («60 pies», «Personal (cono de 15 pies)», «1 milla»…), con su área si la dice. */
export function leerAlcance(texto?: string, descripcion?: string): Alcance {
  const t = norm(texto ?? '');
  const area = (() => {
    const m = t.match(/\((esfera|cubo|cono|l[ií]nea|cilindro|emanaci[oó]n|radio|cuadrado) de (\d+(?:[.,]\d+)?) (pies|millas?)\)/);
    const delTexto = areaDeTexto(descripcion);
    if (!m) return delTexto;
    // El alcance dice la forma y el tamaño; la descripción, a veces, el ancho de la línea o el alto del cilindro
    const forma = FORMAS[m[1]];
    const extra = delTexto?.forma === forma ? { ...(delTexto.ancho ? { ancho: delTexto.ancho } : {}), ...(delTexto.alto ? { alto: delTexto.alto } : {}) } : {};
    return { forma, pies: distancia(m[2], m[3]), ...extra };
  })();
  const con = (a: Alcance): Alcance => (area ? { ...a, area } : a);
  if (t.startsWith('personal') || t.startsWith('self')) return con({ tipo: 'personal' });
  if (t.startsWith('toque') || t.startsWith('touch')) return con({ tipo: 'toque' });
  if (t.startsWith('vista') || t.startsWith('sight')) return con({ tipo: 'vista' });
  if (t.startsWith('ilimitado') || t.startsWith('unlimited')) return con({ tipo: 'ilimitado' });
  const d = t.match(/^(\d+(?:[.,]\d+)?)\s*(pies|millas?|feet|miles?)/);
  if (d) return con({ tipo: 'distancia', pies: distancia(d[1], d[2]) });
  return con({ tipo: 'especial' });
}

/** «esfera de 20 pies de radio», «línea de 100 × 5 pies», «cilindro de 5 pies de radio y 40 de alto». */
export function textoArea(a: Area): string {
  const n = (x: number) => (x >= PIES_MILLA && x % PIES_MILLA === 0 ? `${x / PIES_MILLA} ${x === PIES_MILLA ? 'milla' : 'millas'}` : `${x} pies`);
  if (a.forma === 'linea') return `línea de ${a.pies}${a.ancho ? ` × ${a.ancho}` : ''} pies`;
  if (a.forma === 'cilindro') return `cilindro de ${n(a.pies)} de radio${a.alto ? ` y ${a.alto} de alto` : ''}`;
  if (a.forma === 'esfera' || a.forma === 'radio') return `${NOMBRE_FORMA[a.forma]} de ${n(a.pies)}${a.forma === 'esfera' ? ' de radio' : ''}`;
  return `${NOMBRE_FORMA[a.forma]} de ${n(a.pies)}`;
}

/** El alcance de un ataque con arma, en pies: cuerpo a cuerpo (5, o 10 con la propiedad alcance) y, si se lanza o dispara, normal y largo. */
export interface AlcanceArma {
  /** Cuerpo a cuerpo: hasta dónde golpea. */
  cuerpo?: number;
  /** A distancia (munición) o lanzada (arrojadiza): sin desventaja hasta `normal`; con desventaja hasta `largo`. */
  normal?: number;
  largo?: number;
}

/**
 * El alcance con número de un arma (A2.7), del texto que ya lleva («20/60 pies», o «6/18 m» de algún libro en español:
 * se pasa a pies) y de sus propiedades. A distancia, solo la parte a distancia; arrojadiza, las dos.
 */
export function alcanceArma(o: { rango?: string; propiedades?: readonly string[]; distancia?: boolean; alcance?: number }): AlcanceArma {
  const props = new Set(o.propiedades ?? []);
  const r: AlcanceArma = {};
  const aDistancia = o.distancia || props.has('municion');
  if (!aDistancia) r.cuerpo = Math.max(5, o.alcance ?? (props.has('alcance') ? 10 : 5));
  if (o.rango && (aDistancia || props.has('arrojadiza') || o.distancia === undefined)) {
    const t = textoEnPies(o.rango).replace(/\./g, '');
    const m = t.match(/(\d+)\s*\/\s*(\d+)/) ?? t.match(/(\d+)/);
    if (m) { r.normal = Number(m[1]); if (m[2]) r.largo = Number(m[2]); }
  }
  return r;
}

/** El alcance de un conjuro: el guardado al importarlo (A2.7) o, si es de antes o hecho a mano, leído de su texto. */
export const alcanceDe = (c: { alcance?: string; alcancePies?: Alcance } | undefined, descripcion?: string): Alcance =>
  c?.alcancePies ?? leerAlcance(c?.alcance, descripcion);
