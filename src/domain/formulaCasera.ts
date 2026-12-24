// Las fórmulas de los rasgos caseros: «1d8+nivel/2+car», «(pb)d6», «max(1, sab)», «2*@sangre» y por tramos de nivel
// («1d6|5:2d6|11:3d6»). Se leen aquí y salen como dados que se tiran y un número fijo, redondeado hacia abajo como en
// el manual. No tira nada. Puro.

import type { Caracteristica } from './tipos';
import { norm } from './texto';

export interface ContextoFormula {
  /** El nivel en la clase del rasgo (o el del personaje, en uno suelto). */
  nivel: number;
  nivelPj: number;
  pb: number;
  mod: Record<Caracteristica, number>;
  /** El modificador y la CD con que lanza conjuros, si lanza. */
  conjuros?: { mod: number; cd: number };
  /** Las columnas de su clase, por su clave. */
  escalas?: Record<string, string>;
}

interface Cantidad { n: number; dados: Map<number, number> }
export interface ResultadoFormula { /** «2d6+1d4», o vacío. */ dados: string; n: number }

const num = (n: number): Cantidad => ({ n, dados: new Map() });
const esNum = (c: Cantidad) => c.dados.size === 0;

/** El tramo que toca a ese nivel: «1d6|5:2d6» es 1d6 hasta el 4 y 2d6 desde el 5. */
export function tramosDe(formula: string): { desde: number; valor: string }[] {
  return formula.split('|').map((x, i) => {
    const m = /^\s*(\d+)\s*:(.*)$/.exec(x);
    return m ? { desde: Number(m[1]), valor: m[2].trim() } : { desde: i ? NaN : 1, valor: x.trim() };
  });
}
export const deTramos = (l: { desde: number; valor: string }[]) => l.map((x, i) => (i || x.desde > 1 ? `${x.desde}:${x.valor}` : x.valor)).join('|');

const PIEZA = /\s*(\d+(?:[.,]\d+)?|@[a-z0-9_]+|d(?=\s*[\d(@])|[a-z]+|[()+*/;,-])/y;

class Lector {
  private i = 0;
  constructor(private t: string[], private x: ContextoFormula, private hondo: number) {}
  leer(): Cantidad {
    const r = this.suma();
    if (this.i < this.t.length) throw new Error(`Sobra «${this.t[this.i]}»`);
    return r;
  }
  private suma(): Cantidad {
    let r = this.producto();
    while (this.t[this.i] === '+' || this.t[this.i] === '-') {
      const signo = this.t[this.i++] === '-' ? -1 : 1, b = this.producto();
      if (signo < 0 && !esNum(b)) throw new Error('Los dados no se pueden restar');
      const dados = new Map(r.dados);
      for (const [c, k] of b.dados) dados.set(c, (dados.get(c) ?? 0) + k);
      r = { n: r.n + signo * b.n, dados };
    }
    return r;
  }
  private producto(): Cantidad {
    let r = this.dado();
    while (this.t[this.i] === '*' || this.t[this.i] === '/') {
      const por = this.t[this.i++] === '*';
      let b = this.dado();
      if (por && esNum(r) && !esNum(b)) [r, b] = [b, r];
      if (!esNum(b) || (!por && !esNum(r))) throw new Error('Los dados solo se multiplican por un número');
      if (!por && b.n === 0) throw new Error('No se puede dividir entre 0');
      const f = por ? b.n : 1 / b.n;
      r = { n: r.n * f, dados: new Map([...r.dados].map(([c, k]) => [c, k * f])) };
    }
    return r;
  }
  private dado(): Cantidad {
    let cuantos = this.t[this.i] === 'd' ? num(1) : this.pieza();
    while (this.t[this.i] === 'd') {
      this.i++;
      const caras = this.pieza();
      if (!esNum(cuantos) || !esNum(caras)) throw new Error('Ese dado no se entiende');
      const c = Math.floor(caras.n);
      if (c < 2 || c > 100) throw new Error(`No hay dados de ${c} caras`);
      cuantos = { n: 0, dados: new Map([[c, cuantos.n]]) };
    }
    return cuantos;
  }
  private pieza(): Cantidad {
    const p = this.t[this.i++];
    if (p === undefined) throw new Error('Falta algo al final');
    if (p === '-') { const c = this.pieza(); if (!esNum(c)) throw new Error('Los dados no se pueden restar'); return num(-c.n); }
    if (p === '(') { const c = this.suma(); this.pide(')'); return c; }
    if (/^\d/.test(p)) return num(Number(p.replace(',', '.')));
    if (p[0] === '@') {
      const v = this.x.escalas?.[p.slice(1)];
      if (v === undefined) throw new Error(`La clase no tiene ninguna escala «${p}»`);
      return leer(v, this.x, this.hondo + 1);
    }
    if (/^(max|min|arriba|abajo)$/.test(p)) {
      this.pide('(');
      const l = [this.suma()];
      while (this.t[this.i] === ',' || this.t[this.i] === ';') { this.i++; l.push(this.suma()); }
      this.pide(')');
      if (!l.every(esNum)) throw new Error(`«${p}» solo vale con números`);
      const v = l.map((c) => c.n);
      return num(p === 'max' ? Math.max(...v) : p === 'min' ? Math.min(...v) : p === 'arriba' ? Math.ceil(v[0]) : Math.floor(v[0]));
    }
    const x = this.x;
    if (p in x.mod) return num(x.mod[p as Caracteristica]);
    if (p === 'nivel') return num(x.nivel);
    if (p === 'nivelpj') return num(x.nivelPj);
    if (p === 'pb' || p === 'prof' || p === 'comp' || p === 'competencia') return num(x.pb);
    if (p === 'conj' || p === 'magia') return num(x.conjuros?.mod ?? 0);
    if (p === 'cd') return num(x.conjuros?.cd ?? 8 + x.pb);
    throw new Error(`No sé qué es «${p}»`);
  }
  private pide(c: string) { if (this.t[this.i++] !== c) throw new Error(`Falta «${c}»`); }
}

function leer(formula: string, x: ContextoFormula, hondo = 0): Cantidad {
  if (hondo > 5) throw new Error('Una escala se llama a sí misma');
  const tramos = tramosDe(formula);
  if (tramos.some((t) => !(t.desde >= 1 && t.desde <= 20))) throw new Error('Cada tramo empieza en un nivel del 1 al 20: «1d6|5:2d6»');
  const valor = tramos.filter((t) => t.desde <= x.nivel).sort((a, b) => a.desde - b.desde).pop()?.valor ?? '0';
  const s = norm(valor).replace(/[−–]/g, '-').replace(/[×]/g, '*');
  const piezas: string[] = [];
  PIEZA.lastIndex = 0;
  let fin = 0;
  for (let m = PIEZA.exec(s); m; m = PIEZA.exec(s)) { piezas.push(m[1]); fin = PIEZA.lastIndex; }
  if (s.slice(fin).trim()) throw new Error(`No se entiende «${s.slice(fin).trim()}»`);
  return new Lector(piezas, x, hondo).leer();
}

/** Los dados y el número de una fórmula para ese personaje. Lanza un error con lo que no se entiende. */
export function evaluar(formula: string, x: ContextoFormula): ResultadoFormula {
  const c = leer(formula, x);
  const dados = [...c.dados].map(([caras, k]) => [Math.floor(k), caras]).filter(([k]) => k > 0).sort((a, b) => b[1] - a[1]).map(([k, caras]) => `${k}d${caras}`).join('+');
  return { dados, n: Math.floor(c.n) };
}

const a0 = <T,>(f: () => T, si: T): T => { try { return f(); } catch { return si; } };

/** Solo el número (los dados no cuentan); 0 si no se entiende. */
export const numero = (formula: string | undefined, x: ContextoFormula) => (formula?.trim() ? a0(() => evaluar(formula, x).n, 0) : 0);

/** «2d6+3», «5» o undefined si no hay nada que tirar. Una fórmula rota no tira nada. */
export function tirable(formula: string | undefined, x: ContextoFormula): string | undefined {
  if (!formula?.trim()) return undefined;
  const r = a0(() => evaluar(formula, x), null);
  if (!r || (!r.dados && !r.n)) return undefined;
  return r.dados ? `${r.dados}${r.n ? `${r.n > 0 ? '+' : ''}${r.n}` : ''}` : String(Math.max(0, r.n));
}

/** Un personaje cualquiera, para comprobar una fórmula y para enseñar cómo sube. */
export const contextoDePrueba = (nivel: number, escalas?: Record<string, string>): ContextoFormula => ({
  nivel, nivelPj: nivel, pb: 2 + Math.floor((nivel - 1) / 4), mod: { fue: 3, des: 3, con: 3, int: 3, sab: 3, car: 3 }, conjuros: { mod: 3, cd: 11 + 2 + Math.floor((nivel - 1) / 4) }, ...(escalas ? { escalas } : {}),
});

/** Por qué no vale una fórmula, o null. Se prueba en todos los niveles. */
export function motivoFormula(formula: string | undefined, escalas?: Record<string, string>, solo?: 'numero'): string | null {
  if (!formula?.trim()) return 'Falta la cantidad';
  try {
    const l = Array.from({ length: 20 }, (_, i) => evaluar(formula, contextoDePrueba(i + 1, escalas)));
    return solo === 'numero' && l.some((r) => r.dados) ? 'Aquí va un número, no dados' : null;
  } catch (err) { return (err as Error).message; }
}
