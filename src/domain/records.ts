// Récords de la party: por cada personaje (y el DM), cuántas veces ha sacado el máximo y el 1 en cada dado,
// su media, críticos y pifias del d20, el mayor daño de un golpe, la tirada más alta y lo que más usa. Se
// suman con cada tirada que ve la party (las ocultas no cuentan) y con cada objeto o rasgo que se usa; las
// tiradas que ya estaban en el registro al estrenarlos cuentan también (migración a la versión 8).

import { carasDe, criticoDe, total, type TipoDado, type Tirada } from './dados';
import type { EntradaRegistro } from './tipos';

export interface EstDado {
  n: number;
  suma: number;
  /** Veces que salió la cara más alta (un 20 en el d20, un 6 en el d6…). */
  maximos: number;
  /** Veces que salió un 1. */
  unos: number;
}

export interface Marca { valor: number; motivo?: string; fecha: number }

export interface RecordsPj {
  tiradas: number;
  dados: Partial<Record<TipoDado, EstDado>>;
  /** Críticos y pifias de tiradas con d20 (cuenta el d20 que vale con ventaja o desventaja). */
  criticos: number;
  pifias: number;
  ataques: number;
  danoTotal: number;
  curacionTotal: number;
  mayorDano?: Marca;
  mayorCuracion?: Marca;
  mayorTirada?: Marca;
  /** Objetos usados (armas al atacar, pociones, comida…) por nombre. */
  objetos: Record<string, number>;
  /** Rasgos y habilidades tirados o enseñados, por nombre. */
  rasgos: Record<string, number>;
  /**
   * Lo que pasa en combate (A3.9), contado al aplicar el daño o la curación (aplicar.ts): el daño que ha hecho de verdad
   * (tras resistencias), el que ha recibido, lo que ha curado y las criaturas que ha dejado a 0 PV.
   */
  combate?: Partial<Record<CampoCombate, number>>;
}

export type CampoCombate = 'hecho' | 'recibido' | 'curado' | 'abatidos';

/** Suma (o resta, con n negativo) a uno de los récords de combate de alguien. */
export function sumarCombate(r: Records | undefined, quien: string | undefined, campo: CampoCombate, n: number): Records {
  const base = r ?? {};
  if (!quien || !n) return base;
  const x = base[quien] ?? recordsVacios();
  const c = x.combate ?? {};
  return { ...base, [quien]: { ...x, combate: { ...c, [campo]: Math.max(0, (c[campo] ?? 0) + n) } } };
}

/** Por personaje (id) o «dm». */
export type Records = Record<string, RecordsPj>;

export const recordsVacios = (): RecordsPj => ({ tiradas: 0, dados: {}, criticos: 0, pifias: 0, ataques: 0, danoTotal: 0, curacionTotal: 0, objetos: {}, rasgos: {} });

export type ClaseTirada = 'ataque' | 'dano' | 'curacion' | 'otra';

/** Qué era una tirada, por su motivo: «Espada · ataque», «Bola de fuego · daño fuego», «Poción · curación». */
export function claseDe(t: Pick<Tirada, 'motivo' | 'danoCritico'>): ClaseTirada {
  const m = t.motivo?.toLowerCase() ?? '';
  if (/ · ataque\b/.test(m)) return 'ataque';
  if (/ · daño\b/.test(m) || t.danoCritico) return 'dano';
  if (/ · curaci[oó]n\b/.test(m)) return 'curacion';
  return 'otra';
}

// Object.hasOwn: un rasgo llamado «constructor» no lee lo que hereda el objeto
const mas = (m: Record<string, number>, k?: string, n = 1) => (k ? { ...m, [k]: (Object.hasOwn(m, k) ? m[k] : 0) + n } : m);
const mejor = (actual: Marca | undefined, valor: number, motivo: string | undefined, fecha: number): Marca | undefined =>
  (!actual || valor > actual.valor ? { valor, ...(motivo ? { motivo } : {}), fecha } : actual);

/** Suma una tirada a los récords de quien la hizo. `objeto`/`rasgo`: lo que se ha usado al tirarla. */
export function sumarTirada(r: Records | undefined, t: Tirada, extra: { objeto?: string; rasgo?: string } = {}): Records {
  const base = r ?? {};
  const x = base[t.quien] ?? recordsVacios();
  const dados = { ...x.dados };
  for (const d of t.dados) {
    if (d.valor < 0) continue; // el que resta (Perdición) no es suyo
    const e = dados[d.tipo] ?? { n: 0, suma: 0, maximos: 0, unos: 0 };
    dados[d.tipo] = { n: e.n + 1, suma: e.suma + d.valor, maximos: e.maximos + (d.valor === carasDe(d.tipo) ? 1 : 0), unos: e.unos + (d.valor === 1 ? 1 : 0) };
  }
  const clase = claseDe(t);
  const valor = total(t);
  const crit = t.dados.some((d) => d.tipo === 'd20') ? criticoDe(t) : null;
  const motivo = t.motivo?.slice(0, 80);
  return {
    ...base,
    [t.quien]: {
      ...x,
      tiradas: x.tiradas + 1,
      dados,
      criticos: x.criticos + (crit === 'exito' ? 1 : 0),
      pifias: x.pifias + (crit === 'pifia' ? 1 : 0),
      ataques: x.ataques + (clase === 'ataque' ? 1 : 0),
      danoTotal: x.danoTotal + (clase === 'dano' ? Math.max(0, valor) : 0),
      curacionTotal: x.curacionTotal + (clase === 'curacion' ? Math.max(0, valor) : 0),
      mayorDano: clase === 'dano' ? mejor(x.mayorDano, valor, motivo, t.fecha) : x.mayorDano,
      mayorCuracion: clase === 'curacion' ? mejor(x.mayorCuracion, valor, motivo, t.fecha) : x.mayorCuracion,
      mayorTirada: mejor(x.mayorTirada, valor, motivo, t.fecha),
      objetos: mas(x.objetos, extra.objeto),
      rasgos: mas(x.rasgos, extra.rasgo),
    },
  };
}

/** Suma un uso sin tirada: un objeto que se usa o se come, o un rasgo que se enseña. */
export function sumarUso(r: Records | undefined, quien: string | undefined, que: 'objeto' | 'rasgo', nombre: string): Records {
  const base = r ?? {};
  if (!quien) return base;
  const x = base[quien] ?? recordsVacios();
  return { ...base, [quien]: que === 'objeto' ? { ...x, objetos: mas(x.objetos, nombre) } : { ...x, rasgos: mas(x.rasgos, nombre) } };
}

/** Los récords que salen de las tiradas que ya están en el registro (para estrenarlos con historia). */
export function recordsDesdeRegistro(registro: EntradaRegistro[] = []): Records {
  let r: Records = {};
  for (const x of [...registro].reverse()) if (x.tipo === 'tirada' && !x.tirada.privada) r = sumarTirada(r, x.tirada);
  return r;
}

/** Media de un dado, o null si no se ha tirado. */
export const media = (d?: EstDado) => (d && d.n ? d.suma / d.n : null);
/** Lo que se espera de media: (caras + 1) / 2. */
export const mediaEsperada = (t: TipoDado) => (carasDe(t) + 1) / 2;

/** El nombre con más usos, o null. */
export function masUsado(m: Record<string, number>): { nombre: string; n: number } | null {
  const [nombre, n] = Object.entries(m).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'es'))[0] ?? [];
  return nombre ? { nombre, n } : null;
}
