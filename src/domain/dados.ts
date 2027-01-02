// Tiradas de dados. El resultado sale del generador aleatorio del navegador, no de la física: la animación 3D
// (src/dados/mesa.ts) solo pinta cada dado con el número que ya ha salido. Así una tirada se puede enviar al
// resto de la party y cada pantalla la anima a su manera con los mismos números.

import type { Personaje } from './tipos';

/** Los dados de D&D: los únicos del tirador de la esquina y del chat, y los que tienen forma 3D. */
export const TIPOS_DADO = ['d4', 'd6', 'd8', 'd10', 'd12', 'd20', 'd100'] as const;
export type DadoEstandar = (typeof TIPOS_DADO)[number];
/** Cualquier dado: uno de D&D o uno casero (homebrew) con las caras que se quiera, como el d15. */
export type TipoDado = `d${number}`;

export const CARAS: Record<DadoEstandar, number> = { d4: 4, d6: 6, d8: 8, d10: 10, d12: 12, d20: 20, d100: 100 };

/** Caras que puede tener un dado casero. */
export const MIN_CARAS = 2;
export const MAX_CARAS = 1000;

export const carasDe = (t: TipoDado) => Number(t.replace('-', '').slice(1));
/**
 * Un dado que resta (Perdición: −1d4): en una selección va con el signo delante del tipo («-d4») y, ya tirado, con el valor
 * en negativo, así el total sale solo.
 */
export const queResta = (t: TipoDado): TipoDado => `-${t}` as TipoDado;
const resta = (t: string) => t.startsWith('-');
/** El tipo de un dado ya tirado tal como va en la selección: el que resta lleva su valor en negativo. */
const deSeleccion = (d: { tipo: TipoDado; valor: number }): TipoDado => (d.valor < 0 ? queResta(d.tipo) : d.tipo);
export const esEstandar = (t: string): t is DadoEstandar => (TIPOS_DADO as readonly string[]).includes(t);
const esTipoDado = (t: unknown): t is TipoDado =>
  typeof t === 'string' && /^d[1-9]\d*$/.test(t) && carasDe(t as TipoDado) >= MIN_CARAS && carasDe(t as TipoDado) <= MAX_CARAS;

/** Cuántos dados de cada tipo se van a tirar. */
export type Seleccion = Partial<Record<TipoDado, number>>;

/** Más dados no caben bien en la pantalla (el d100 son dos). */
export const MAX_DADOS = 20;
export const MAX_MODIFICADOR = 99;

export const ACABADOS = ['mate', 'pulido', 'metal', 'nacar'] as const;
export type Acabado = (typeof ACABADOS)[number];
export const NOMBRE_ACABADO: Record<Acabado, string> = { mate: 'Mate', pulido: 'Pulido', metal: 'Metal', nacar: 'Nácar' };

/** Cómo son los dados de un personaje: los ve igual toda la party. */
export interface EstiloDados {
  color: string;
  /** Color de los números. */
  tinta: string;
  acabado: Acabado;
}

/** Con ventaja cuenta el d20 más alto; con desventaja, el más bajo. */
export type Modo = 'ventaja' | 'desventaja';

export interface Tirada {
  id: string;
  fecha: number;
  /** Id del personaje que tira, o «dm». */
  quien: string;
  nombre: string;
  estilo: EstiloDados;
  dados: { tipo: TipoDado; valor: number }[];
  modificador: number;
  /** Solo la ve quien la tira (el DM tras la pantalla). */
  privada?: boolean;
  /** La ha tirado el Máster por ese personaje: consta en la tarjeta. */
  por?: 'dm';
  /** Para qué es: «Espada larga · ataque», «Poción de curación». */
  motivo?: string;
  modo?: Modo;
  /** Desde qué valor del d20 es crítico (19 con algunas armas). */
  critMin?: number;
  /** Daño de un crítico: los dados ya van doblados. */
  danoCritico?: boolean;
  /** Salvaciones: un 20 o un 1 natural no son crítico ni pifia [5e]. */
  sinCritico?: boolean;
  /** El total no baja de aquí: 0 en el daño y la curación [5e] (1d4−3 con un 1 hace 0, no −2). */
  minimo?: number;
  /**
   * Un daño con varios tipos (1d8 perforante + 2d6 relámpago): cada componente con sus dados y su modificador, para
   * enseñarlos y aplicarlos por separado (las resistencias van por tipo). Sin él, todo es de un solo tipo.
   */
  partes?: ParteTirada[];
}

/**
 * Un componente del daño: cuántos dados de cada tipo son suyos (los primeros que queden de ese tipo en `dados`, en
 * orden) y su modificador. Entre todos suman los dados y el modificador de la tirada.
 */
export interface ParteTirada {
  /** El tipo de daño tal como viene del arma o del efecto («perforante», «relámpago»); sin él, sin tipo. */
  tipo?: string;
  seleccion: Seleccion;
  modificador: number;
  /** De dónde sale, si no es lo que tira: «Lengua de fuego», «Marca del cazador». */
  origen?: string;
}

/** Un componente ya con sus dados y su total. */
export interface ParteResuelta { tipo?: string; origen?: string; dados: { tipo: TipoDado; valor: number }[]; modificador: number; total: number }

export const MAX_PARTES = 8;

/** Cómo es el daño de un crítico: el doble de dados [5e], unos dados propios que se suman o el máximo más la tirada. */
export interface CritDano {
  modo: 'doblar' | 'extra' | 'maximo';
  /** Solo en `extra`: los dados que se añaden («3d4» hace que 2d4 pase a 5d4). */
  formula?: string;
}

export const MODOS_CRITICO: { id: CritDano['modo']; texto: string; ayuda: string }[] = [
  { id: 'doblar', texto: 'Doble de dados', ayuda: 'La regla de 5e: se tiran el doble de dados, no el modificador' },
  { id: 'extra', texto: 'Dados propios', ayuda: 'Se suman los dados que escribas: 2d4 con 3d4 son 5d4' },
  { id: 'maximo', texto: 'Máximo + tirada', ayuda: 'Casera: el máximo de los dados más una tirada normal' },
];

export const QUIEN_DM = 'dm';

const HEX = /^#[0-9a-f]{6}$/i;

/** Números claros sobre dados oscuros y oscuros sobre claros. */
export function tintaPara(color: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16) / 255);
  const luz = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return luz > 0.55 ? '#1a1410' : '#f3e6c4';
}

export const ESTILO_DM: EstiloDados = { color: '#3a2f45', tinta: '#e2c27a', acabado: 'pulido' };

/** El estilo guardado del personaje o, si no tiene, su color con números que se lean. */
export function estiloDe(p: Pick<Personaje, 'color' | 'dados'> | undefined): EstiloDados {
  if (!p) return ESTILO_DM;
  return p.dados ?? { color: p.color, tinta: tintaPara(p.color), acabado: 'pulido' };
}

/** Los tipos que lleva una selección, de menos a más caras. */
const tiposDe = (s: Seleccion) => (Object.keys(s) as TipoDado[]).filter((t) => s[t]).sort((a, b) => carasDe(a) - carasDe(b));

export const totalDados = (s: Seleccion) => tiposDe(s).reduce((n, t) => n + (s[t] ?? 0), 0);

/** Cuántos dados físicos salen a la mesa: el d100 son dos d10. */
export const dadosEnMesa = (s: Seleccion) => totalDados(s) + (s.d100 ?? 0);

/** Suma o resta un dado de un tipo sin pasar de los límites. */
export function cambiarSeleccion(s: Seleccion, tipo: TipoDado, delta: number): Seleccion {
  const n = Math.max(0, (s[tipo] ?? 0) + delta);
  const siguiente: Seleccion = { ...s, [tipo]: n };
  if (!n) delete siguiente[tipo];
  return delta > 0 && dadosEnMesa(siguiente) > MAX_DADOS ? s : siguiente;
}

const conSigno = (n: number) => (n >= 0 ? `+ ${n}` : `− ${-n}`);

/** «2d6 + 1d20 + 3» */
export function formula(s: Seleccion, modificador = 0) {
  const partes = tiposDe(s).filter((t) => !resta(t)).map((t) => `${s[t]}${t}`);
  const menos = tiposDe(s).filter(resta).map((t) => ` − ${s[t]}${t.slice(1)}`).join('');
  if (!partes.length && !menos) return modificador ? String(modificador) : '';
  return (partes.join(' + ') + menos).trim() + (modificador ? ` ${conSigno(modificador)}` : '');
}

/** Entero uniforme de 1 a `caras` sin sesgo (se descartan los valores que sobran del rango). */
export function azar(caras: number) {
  const limite = Math.floor(0x1_0000_0000 / caras) * caras;
  const r = new Uint32Array(1);
  do crypto.getRandomValues(r); while (r[0] >= limite);
  return (r[0] % caras) + 1;
}

/**
 * Lo que un rasgo hace con cada dado de daño al tirarlo: `repetir` los que saquen eso o menos, una vez, y quedarse el
 * nuevo (Combate con armas a dos manos de 2014); `minimo`: los que saquen menos cuentan como eso (el de 2024: 3;
 * Adepto elemental: 2). El dado sale ya con su valor final.
 */
export interface AjusteDados { repetir?: number; minimo?: number; origen: string; /** Solo los dados de tantas caras (20: el d20 de Talento fiable). */ caras?: number }

/** El generador de dados con el ajuste de un rasgo (sin ajuste, el azar de siempre). */
export const generadorCon = (aj?: AjusteDados, generar: (caras: number) => number = azar) => (aj ? (caras: number) => {
  let v = generar(caras);
  if (aj.caras && caras !== aj.caras) return v;
  if (aj.repetir && v <= aj.repetir) v = generar(caras);
  return aj.minimo ? Math.max(Math.min(aj.minimo, caras), v) : v;
} : generar);

export function tirar(s: Seleccion, generar: (caras: number) => number = azar) {
  return tiposDe(s).flatMap((tipo) => Array.from({ length: s[tipo] ?? 0 }, () => {
    const valor = generar(carasDe(tipo));
    return resta(tipo) ? { tipo: tipo.slice(1) as TipoDado, valor: -valor } : { tipo, valor };
  }));
}

/** Índices de los d20 que no cuentan por ventaja o desventaja. */
export function descartados(t: Pick<Tirada, 'dados' | 'modo'>): Set<number> {
  const d20 = t.dados.map((d, i) => ({ ...d, i })).filter((d) => d.tipo === 'd20');
  if (!t.modo || d20.length < 2) return new Set();
  const queda = d20.reduce((a, b) => (t.modo === 'ventaja' ? (b.valor > a.valor ? b : a) : (b.valor < a.valor ? b : a)));
  return new Set(d20.filter((d) => d.i !== queda.i).map((d) => d.i));
}

/**
 * Los componentes de un daño con varios tipos, cada uno con sus dados y su total (que no baja del mínimo de la
 * tirada: 0 en el daño). Null si la tirada es de un solo tipo.
 */
export function partesDe(t: Pick<Tirada, 'dados' | 'minimo' | 'partes'>): ParteResuelta[] | null {
  if (!t.partes?.length) return null;
  const usados = new Set<number>();
  return t.partes.map((p) => {
    const dados: { tipo: TipoDado; valor: number }[] = [];
    for (const [tipo, n] of Object.entries(p.seleccion) as [TipoDado, number][]) {
      let quedan = n;
      t.dados.forEach((d, i) => { if (quedan > 0 && deSeleccion(d) === tipo && !usados.has(i)) { usados.add(i); dados.push(d); quedan--; } });
    }
    const suma = dados.reduce((s, d) => s + d.valor, 0) + p.modificador;
    return { ...(p.tipo ? { tipo: p.tipo } : {}), ...(p.origen ? { origen: p.origen } : {}), dados, modificador: p.modificador, total: t.minimo == null ? suma : Math.max(t.minimo, suma) };
  });
}

/**
 * De qué componente es cada dado de la tirada (el mismo reparto que `partesDe`: los primeros que queden de su tipo),
 * o null si no es de ninguno. Sirve para pintar cada dado con el color de su tipo de daño.
 */
export function parteDeCadaDado(t: Pick<Tirada, 'dados' | 'partes'>): (number | null)[] {
  const r: (number | null)[] = t.dados.map(() => null);
  t.partes?.forEach((p, k) => {
    for (const [tipo, n] of Object.entries(p.seleccion) as [TipoDado, number][]) {
      let quedan = n;
      t.dados.forEach((d, i) => { if (quedan > 0 && deSeleccion(d) === tipo && r[i] === null) { r[i] = k; quedan--; } });
    }
  });
  return r;
}

/** ¿Encajan los componentes con los dados y el modificador de la tirada? */
export function partesValidas(t: Pick<Tirada, 'dados' | 'modificador' | 'partes'>): boolean {
  const ps = t.partes;
  if (ps === undefined) return true;
  if (!Array.isArray(ps) || ps.length < 2 || ps.length > MAX_PARTES) return false;
  const cuenta: Record<string, number> = {};
  let mod = 0;
  for (const p of ps) {
    if (!p || typeof p !== 'object' || !p.seleccion || typeof p.seleccion !== 'object') return false;
    if (p.tipo !== undefined && (typeof p.tipo !== 'string' || p.tipo.length > 40)) return false;
    if (p.origen !== undefined && (typeof p.origen !== 'string' || p.origen.length > 80)) return false;
    if (!Number.isInteger(p.modificador) || Math.abs(p.modificador) > MAX_MODIFICADOR) return false;
    for (const [tipo, n] of Object.entries(p.seleccion)) {
      if (!esTipoDado(tipo.replace(/^-/, '')) || !Number.isInteger(n) || (n as number) < 0) return false;
      cuenta[tipo] = (cuenta[tipo] ?? 0) + (n as number);
    }
    mod += p.modificador;
  }
  const enDados: Record<string, number> = {};
  for (const d of t.dados) enDados[deSeleccion(d)] = (enDados[deSeleccion(d)] ?? 0) + 1;
  const claves = new Set([...Object.keys(cuenta), ...Object.keys(enDados)]);
  return mod === t.modificador && [...claves].every((k) => (cuenta[k] ?? 0) === (enDados[k] ?? 0));
}

export function total(t: Pick<Tirada, 'dados' | 'modificador' | 'modo' | 'minimo'> & Partial<Pick<Tirada, 'partes'>>) {
  // Con varios tipos, cada componente cuenta con su mínimo (un 1d4−1 no se come el fuego de otro dado)
  const partes = t.partes ? partesDe({ dados: t.dados, minimo: t.minimo, partes: t.partes }) : null;
  if (partes) return partes.reduce((s, p) => s + p.total, 0);
  const fuera = descartados(t);
  const suma = t.dados.reduce((s, d, i) => s + (fuera.has(i) ? 0 : d.valor), 0) + t.modificador;
  return t.minimo == null ? suma : Math.max(t.minimo, suma);
}

/** Natural 20 (o lo que diga el arma) o natural 1 en un d20. */
export const critico = (d: { tipo: TipoDado; valor: number }, critMin = 20) =>
  (d.tipo !== 'd20' ? null : d.valor >= critMin ? 'exito' : d.valor === 1 ? 'pifia' : null);

/** Crítico o pifia de la tirada, mirando solo el d20 que cuenta (natural, sin modificadores). Las salvaciones no tienen. */
export function criticoDe(t: Pick<Tirada, 'dados' | 'modo' | 'critMin' | 'sinCritico'>) {
  if (t.sinCritico) return null;
  const fuera = descartados(t);
  const r = t.dados.map((d, i) => (fuera.has(i) ? null : critico(d, t.critMin)));
  return r.includes('exito') ? 'exito' : r.includes('pifia') ? 'pifia' : null;
}

/** «2d6 + 1d20 + 3» a partir de los dados ya tirados. Con ventaja o desventaja, el d20 de más no cuenta en la fórmula. */
export function formulaDe(t: Pick<Tirada, 'dados' | 'modificador'> & { modo?: Modo }) {
  const s: Seleccion = {};
  for (const d of t.dados) { const k = deSeleccion(d); s[k] = (s[k] ?? 0) + 1; }
  if (t.modo && (s.d20 ?? 0) >= 2) s.d20 = s.d20! - 1;
  return formula(s, t.modificador);
}

// ── Ventaja y desventaja ───────────────────────────────────────────

/**
 * [5e] El modo de una tirada con varias fuentes: con alguna de ventaja y alguna de desventaja se anulan, y varias
 * del mismo tipo no dan más dados. Null y undefined son «sin fuente».
 */
export function combinarModos(...fuentes: (Modo | null | undefined)[]): Modo | undefined {
  const v = fuentes.includes('ventaja'), d = fuentes.includes('desventaja');
  return v === d ? undefined : v ? 'ventaja' : 'desventaja';
}

/** Con modo, un d20 pasa a ser dos; sin él, se queda en uno. Solo si la tirada lleva un único d20 de base. */
export function conModo(s: Seleccion, modo: Modo | undefined): Seleccion {
  if ((s.d20 ?? 0) !== 1 || !modo) return s;
  return { ...s, d20: 2 };
}

/**
 * Cambia el modo de una tirada ya hecha porque el jugador lo ha elegido para esta tirada (el selector del registro):
 * se añade el segundo d20 o se quita el que sobra. Una tirada sin un d20 de base, o con varios d20, no cambia.
 */
export function forzarModo(t: Tirada, modo: Modo | 'normal', generar: (caras: number) => number = azar): Tirada {
  const d20 = t.dados.filter((d) => d.tipo === 'd20').length;
  const base = t.modo ? d20 - 1 : d20;
  if (base !== 1 || (t.modo && d20 !== 2)) return t;
  const nuevo = modo === 'normal' ? undefined : modo;
  if (nuevo === t.modo) return t;
  if (!nuevo) {
    // Se queda el primer d20 y fuera el segundo
    const i = t.dados.map((d, j) => (d.tipo === 'd20' ? j : -1)).filter((j) => j >= 0)[1];
    const { modo: _m, ...resto } = t;
    return { ...resto, dados: t.dados.filter((_, j) => j !== i) };
  }
  if (t.modo) return { ...t, modo: nuevo };
  const i = t.dados.findIndex((d) => d.tipo === 'd20');
  const dados = [...t.dados];
  dados.splice(i + 1, 0, { tipo: 'd20', valor: generar(20) });
  return { ...t, modo: nuevo, dados };
}

// ── Críticos ───────────────────────────────────────────────────────

/** Rangos de crítico que se pueden elegir: «20», «19–20»… hasta «1–20» (la dueña, 2026-12-06: del 20 al 1). */
export const RANGOS_CRITICO = Array.from({ length: 20 }, (_, i) => 20 - i);
/** El rango más bajo que admite el crítico (las rebajas de armas y rasgos no pasan de aquí). */
export const CRITICO_MIN = 1;
export const textoRango = (n: number) => (n >= 20 ? '20' : `${n}–20`);

/** Componentes de daño que se tiran juntos: cada uno con sus dados y su modificador. */
type Componente = { seleccion: Seleccion; modificador: number };

/**
 * Hace que unos componentes quepan en la mesa (`MAX_DADOS` entre todos): los dados que sobran salen del tipo con más
 * dados y pasan a su modificador como media (redondeada hacia abajo por componente; 1d6 = 3,5). Así un crítico de
 * 11d6 tira 20d6 y suma 7, en vez de perder 2d6. `fuera`: los dados que no se tiran, para decirlo en el motivo.
 */
export function ajustarAMesa<T extends Componente>(comps: T[]): { comps: T[]; fuera: number } {
  const r = comps.map((c) => ({ ...c, seleccion: { ...c.seleccion } }));
  const medias = r.map(() => 0);
  let fuera = 0;
  const enMesa = () => r.reduce((s, c) => s + dadosEnMesa(c.seleccion), 0);
  while (enMesa() > MAX_DADOS) {
    let mejor: { i: number; t: TipoDado; n: number } | null = null;
    r.forEach((c, i) => {
      for (const [t, n] of Object.entries(c.seleccion) as [TipoDado, number][]) if (n > 0 && (!mejor || n > mejor.n)) mejor = { i, t, n };
    });
    if (!mejor) break;
    const { i, t } = mejor as { i: number; t: TipoDado };
    r[i].seleccion[t] = (r[i].seleccion[t] ?? 0) - 1;
    if (!r[i].seleccion[t]) delete r[i].seleccion[t];
    medias[i] += (carasDe(t) + 1) / 2;
    fuera++;
  }
  if (!fuera) return { comps, fuera: 0 };
  return {
    comps: r.map((c, i) => ({ ...c, modificador: Math.max(-MAX_MODIFICADOR, Math.min(MAX_MODIFICADOR, c.modificador + Math.floor(medias[i]))) })),
    fuera,
  };
}

/**
 * Los dados de un crítico según cómo lo hace el ataque: doblados (5e), con dados propios sumados o con el máximo de
 * los dados como modificador. Lo que no cabe en la mesa pasa al modificador como media (`ajustarAMesa`).
 */
export function dadosCriticos(base: Componente, crit?: CritDano, mesa?: CritDano['modo']): Componente & { fuera?: number } {
  if (!totalDados(base.seleccion)) return base;
  // Sin crítico propio, manda la regla de la mesa (reglasMesa.ts: «Máximo + tirada»)
  if (!crit && mesa === 'maximo') crit = { modo: 'maximo' };
  if (crit?.modo === 'maximo') return { seleccion: base.seleccion, modificador: Math.min(MAX_MODIFICADOR, base.modificador + rango(base.seleccion).max) };
  let r: Componente = { seleccion: doblar(base.seleccion), modificador: base.modificador };
  if (crit?.modo === 'extra') {
    const f = crit.formula ? parsearFormula(crit.formula, CASEROS) : null;
    if (f) {
      const junta: Seleccion = { ...base.seleccion };
      for (const [t, n] of Object.entries(f.seleccion) as [TipoDado, number][]) junta[t] = (junta[t] ?? 0) + n;
      r = { seleccion: junta, modificador: base.modificador + f.modificador };
    }
  }
  const { comps: [c], fuera } = ajustarAMesa([r]);
  return fuera ? { ...c, fuera } : c;
}

/** Cómo se explica el daño de un crítico, según el crítico propio del ataque o la regla de la mesa. */
export function textoCritico(crit?: CritDano, mesa?: CritDano['modo']): string {
  const modo = crit?.modo ?? mesa ?? 'doblar';
  return modo === 'maximo' ? 'máximo + tirada' : modo === 'extra' ? 'dados de más' : 'dados dobles';
}

/** «5d4+3»: lo que sale en un crítico, para enseñarlo antes de tirar. */
export function formulaCritica(texto: string, crit?: CritDano, mesa?: CritDano['modo']): string {
  const f = parsearFormula(texto, CASEROS);
  if (!f) return texto;
  const r = dadosCriticos(f, crit, mesa);
  return formula(r.seleccion, r.modificador).replace(/\s+/g, '').replace(/−/g, '-');
}

/** Un crítico configurado que se entiende; null si no hay nada que guardar (el de siempre). */
export function critLimpio(c: CritDano | undefined): CritDano | undefined {
  if (!c || c.modo === 'doblar') return undefined;
  if (c.modo === 'extra') {
    const f = c.formula?.replace(/\s+/g, '');
    return f && parsearFormula(f, CASEROS) ? { modo: 'extra', formula: f } : undefined;
  }
  return { modo: 'maximo' };
}

/** Para `parsearFormula`: las tiradas de objetos, armas y rasgos admiten dados caseros. */
export const CASEROS = { caseros: true } as const;

/**
 * «2d6+2», «1d8 + 1d6 + 3», «d20 − 1» a dados que se pueden tirar. Null si no hay dados, si son demasiados
 * o si alguno no es de D&D (d15), salvo con `caseros`: entonces vale cualquiera de 2 a 1000 caras.
 *
 * «vt1d20+5» tira con ventaja y «dt1d20+5» con desventaja: dos d20 y `modo`. Solo delante de un único d20 (y sin
 * otros d20 en la fórmula). Si aparecen las dos, se anulan [5e] y se tira un d20.
 */
export function parsearFormula(texto: string, opciones: { caseros?: boolean } = {}): { seleccion: Seleccion; modificador: number; modo?: Modo } | null {
  const limpio = texto.replace(/\s+/g, '').replace(/−/g, '-').toLowerCase();
  if (!limpio || !/^[+-]?((?:vt|dt)?\d*d\d+|\d+)([+-]((?:vt|dt)?\d*d\d+|\d+))*$/.test(limpio)) return null;
  const seleccion: Seleccion = {};
  let modificador = 0;
  const modos: Modo[] = [];
  for (const [, signo, pre, n, caras, fijo] of limpio.matchAll(/([+-]?)(?:(vt|dt)?(\d*)d(\d+)|(\d+))/g)) {
    if (fijo !== undefined) { modificador += (signo === '-' ? -1 : 1) * Number(fijo); continue; }
    const tipo = `d${Number(caras)}` as TipoDado;
    const cuantos = Number(n || 1);
    if (!(opciones.caseros ? esTipoDado(tipo) : esEstandar(tipo)) || signo === '-' || !cuantos) return null;
    if (pre) {
      // La ventaja es de un d20: «vt2d20» o «vt1d6» no tienen sentido
      if (tipo !== 'd20' || cuantos !== 1) return null;
      modos.push(pre === 'vt' ? 'ventaja' : 'desventaja');
    }
    seleccion[tipo] = (seleccion[tipo] ?? 0) + cuantos;
  }
  if (modos.length && seleccion.d20 !== modos.length) return null;
  // Varios «vt» del mismo d20 serían varios d20: solo vale uno por fórmula
  if (modos.length > 1 && new Set(modos).size === 1) return null;
  const modo = combinarModos(...modos);
  if (modos.length) seleccion.d20 = modo ? 2 : 1;
  if (!totalDados(seleccion) || dadosEnMesa(seleccion) > MAX_DADOS || Math.abs(modificador) > MAX_MODIFICADOR) return null;
  return { seleccion, modificador, ...(modo ? { modo } : {}) };
}

/** Los dados de cada tipo, el doble (daño de un crítico [5e]). Puede pasarse de la mesa: lo ajusta `ajustarAMesa`. */
export const doblar = (s: Seleccion): Seleccion =>
  Object.fromEntries((Object.entries(s) as [TipoDado, number][]).map(([t, n]) => [t, n * 2])) as Seleccion;

/** Una tirada nueva, ya con los números sacados. */
export function crearTirada(
  datos: Omit<Tirada, 'id' | 'fecha' | 'dados'> & { seleccion: Seleccion; ajusteDados?: AjusteDados },
  generar: (caras: number) => number = azar,
): Tirada {
  // El ajuste de un rasgo (Armas a dos manos, Talento fiable) se aplica al sacar los números y no se guarda
  const { seleccion, ajusteDados, ...resto } = datos;
  return { id: crypto.randomUUID(), fecha: Date.now(), ...resto, dados: tirar(seleccion, generadorCon(ajusteDados, generar)) };
}

export function esEstilo(x: unknown): x is EstiloDados {
  const e = x as EstiloDados;
  return !!e && HEX.test(e.color) && HEX.test(e.tinta) && (ACABADOS as readonly string[]).includes(e.acabado);
}

/** Lo que llega de otro jugador se comprueba antes de pintarlo. */
export function esTirada(x: unknown): x is Tirada {
  const t = x as Tirada;
  return !!t && typeof t.id === 'string' && typeof t.fecha === 'number' && typeof t.quien === 'string' && typeof t.nombre === 'string'
    && esEstilo(t.estilo) && Number.isInteger(t.modificador) && Math.abs(t.modificador) <= MAX_MODIFICADOR
    && (t.motivo === undefined || (typeof t.motivo === 'string' && t.motivo.length <= 120))
    && (t.modo === undefined || t.modo === 'ventaja' || t.modo === 'desventaja')
    && (t.critMin === undefined || (Number.isInteger(t.critMin) && t.critMin >= CRITICO_MIN && t.critMin <= 20))
    && (t.sinCritico === undefined || typeof t.sinCritico === 'boolean')
    && (t.danoCritico === undefined || typeof t.danoCritico === 'boolean')
    && (t.minimo === undefined || (Number.isInteger(t.minimo) && Math.abs(t.minimo) <= MAX_MODIFICADOR))
    && Array.isArray(t.dados) && t.dados.length > 0 && t.dados.length <= MAX_DADOS
    && t.dados.every((d) => esTipoDado(d?.tipo) && Number.isInteger(d.valor) && d.valor !== 0 && Math.abs(d.valor) <= carasDe(d.tipo))
    && partesValidas(t);
}

/** Cambia el estilo de los dados de un personaje. */
export function cambiarEstiloDados<E extends { personajes: Personaje[] }>(e: E, personajeId: string, estilo: EstiloDados): E {
  if (!esEstilo(estilo)) throw new Error('Estilo de dados no válido');
  if (!e.personajes.some((p) => p.id === personajeId)) throw new Error('Ese personaje ya no existe');
  return { ...e, personajes: e.personajes.map((p) => (p.id === personajeId ? { ...p, dados: estilo } : p)) };
}

/** Mínimo, máximo y media de unos dados con su modificador. */
export function rango(s: Seleccion, modificador = 0) {
  let min = 0, max = 0;
  for (const t of tiposDe(s)) {
    const n = s[t] ?? 0, caras = n * carasDe(t);
    // Los que restan van al revés: lo peor que pueden salir es su máximo
    if (resta(t)) { min -= caras; max -= n; } else { min += n; max += caras; }
  }
  return { min: min + modificador, max: max + modificador, media: (min + max) / 2 + modificador };
}
