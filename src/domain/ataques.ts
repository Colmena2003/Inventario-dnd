// Qué dados tira un arma equipada: el d20 de ataque con su bono y los dados de daño con sus modificadores
// y daños extra. Lo que sale de aquí se lanza en la mesa 3D (crearTirada en dados.ts).

import { CASEROS, doblar, MAX_DADOS, dadosEnMesa, parsearFormula, totalDados, type Modo, type Seleccion } from './dados';
import type { Valor } from './efectos';
import type { AtaqueArma } from './hoja';

/** Añade los bonos con dados de un valor (Bless: +1d4) a lo que se va a tirar; lo que ya no cabe en la mesa se queda fuera. */
export function conDadosDe(seleccion: Seleccion, v: Pick<Valor, 'dados'>): { seleccion: Seleccion; modificador: number } {
  let junta = seleccion, modificador = 0;
  for (const x of v.dados ?? []) {
    const f = parsearFormula(x.dado, CASEROS);
    if (!f) continue;
    const prueba: Seleccion = { ...junta };
    for (const [t, n] of Object.entries(f.seleccion) as [keyof Seleccion, number][]) prueba[t] = (prueba[t] ?? 0) + n;
    if (dadosEnMesa(prueba) > MAX_DADOS) break;
    junta = prueba;
    modificador += f.modificador;
  }
  return { seleccion: junta, modificador };
}

/** Ventaja o desventaja de un valor de la hoja; si tiene las dos, se anulan [5e]. */
export function modoDeValor(v: Pick<Valor, 'vent' | 'desv'>): Modo | undefined {
  const a = !!v.vent?.length, d = !!v.desv?.length;
  return a === d ? undefined : a ? 'ventaja' : 'desventaja';
}

/** Una tirada de d20 de la hoja (salvación, prueba, habilidad) con su bono, sus dados y su ventaja. */
export function tiradaDeValor(v: Valor, motivo: string): PreparadaArma {
  const modo = modoDeValor(v);
  const { seleccion, modificador } = conDadosDe({ d20: modo ? 2 : 1 }, v);
  return { seleccion, modificador: v.total + modificador, motivo: motivo.slice(0, 120), ...(modo ? { modo } : {}) };
}

export interface PreparadaArma {
  seleccion: Seleccion;
  modificador: number;
  motivo: string;
  modo?: Modo;
  critMin?: number;
  danoCritico?: boolean;
}

/** Ventaja o desventaja que ya trae el ataque (hambre, sobrecarga…); si tiene las dos, se anulan [5e]. */
export const modoDe = (a: AtaqueArma): Modo | undefined => modoDeValor(a.bono);

/** 1d20 + bono; con ventaja o desventaja, 2d20 y cuenta uno. `modo` null fuerza una tirada normal. */
export function tiradaAtaque(a: AtaqueArma, modo?: Modo | null): PreparadaArma {
  const m = modo === undefined ? modoDe(a) : modo ?? undefined;
  const d = conDadosDe({ d20: m ? 2 : 1 }, a.bono);
  return {
    seleccion: d.seleccion,
    modificador: a.bono.total + d.modificador,
    motivo: `${a.objeto.nombre} · ataque`,
    ...(m ? { modo: m } : {}),
    ...(a.critico < 20 ? { critMin: a.critico } : {}),
  };
}

/** Daños extra que se tiran siempre; los que tienen condición («contra no muertos») solo si se piden. */
export const extrasCondicionales = (a: AtaqueArma) => a.extras.filter((x) => x.condicion);

/**
 * Dados de daño del arma más los extra sin condición (y los condicionales que se pidan). En un crítico
 * se doblan los dados, no el modificador [5e]. Un daño fijo («1» del golpe desarmado) no lleva dados: sale el
 * número tal cual, sin bajar de 0 y sin nada que doblar. Null si el dado no se entiende.
 */
export function tiradaDano(a: AtaqueArma, opciones: { critico?: boolean; condicionales?: number[] } = {}): PreparadaArma | null {
  const base = /^\d+$/.test(a.dado) ? { seleccion: {}, modificador: Number(a.dado) } : parsearFormula(a.dado, CASEROS);
  if (!base) return null;
  let seleccion: Seleccion = { ...base.seleccion };
  const condicionales = extrasCondicionales(a);
  const extras = [...a.extras.filter((x) => !x.condicion), ...(opciones.condicionales ?? []).map((i) => condicionales[i]).filter(Boolean)];
  let modificador = base.modificador + a.danoMod.total;
  for (const x of extras) {
    const f = parsearFormula(x.dado, CASEROS);
    if (!f) continue;
    const junta: Seleccion = { ...seleccion };
    for (const [t, n] of Object.entries(f.seleccion) as [keyof Seleccion, number][]) junta[t] = (junta[t] ?? 0) + n;
    if (dadosEnMesa(junta) > MAX_DADOS) break;
    seleccion = junta;
    modificador += f.modificador;
  }
  const conDados = totalDados(seleccion) > 0;
  const critico = !!opciones.critico && conDados;
  if (critico) seleccion = doblar(seleccion);
  const tipo = a.tipo ? ` ${a.tipo}` : '';
  return {
    seleccion, modificador: conDados ? modificador : Math.max(0, modificador),
    motivo: `${a.objeto.nombre} · daño${tipo}${critico ? ' (crítico)' : ''}`,
    ...(critico ? { danoCritico: true } : {}),
  };
}
