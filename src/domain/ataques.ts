// Qué dados tira un arma equipada: el d20 de ataque con su bono y los dados de daño con sus modificadores
// y daños extra. Lo que sale de aquí se lanza en la mesa 3D (crearTirada en dados.ts).

import { CASEROS, combinarModos, dadosCriticos, MAX_DADOS, dadosEnMesa, parsearFormula, rango, totalDados, type Modo, type Seleccion } from './dados';
import type { Valor } from './efectos';
import type { AtaqueArma, Hoja } from './hoja';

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

/**
 * Ventaja o desventaja de un valor de la hoja más las que traiga la tirada (`extra`: la que lleva siempre un arma o
 * un rasgo); con alguna de cada, se anulan y varias del mismo tipo no suman dados [5e].
 */
export function modoDeValor(v: Pick<Valor, 'vent' | 'desv'>, ...extra: (Modo | undefined)[]): Modo | undefined {
  return combinarModos(v.vent?.length ? 'ventaja' : undefined, v.desv?.length ? 'desventaja' : undefined, ...extra);
}

/** Una tirada de d20 de la hoja (salvación, prueba, habilidad) con su bono, sus dados y su ventaja. Las salvaciones no tienen crítico. */
export function tiradaDeValor(v: Valor, motivo: string, opciones: { salvacion?: boolean } = {}): PreparadaArma {
  const modo = modoDeValor(v);
  const { seleccion, modificador } = conDadosDe({ d20: modo ? 2 : 1 }, v);
  const salvacion = opciones.salvacion ?? /^salvaci[oó]n\b|· salvaci[oó]n\b/i.test(motivo);
  return { seleccion, modificador: v.total + modificador, motivo: motivo.slice(0, 120), ...(modo ? { modo } : {}), ...(salvacion ? { sinCritico: true } : {}) };
}

export interface PreparadaArma {
  seleccion: Seleccion;
  modificador: number;
  motivo: string;
  modo?: Modo;
  critMin?: number;
  danoCritico?: boolean;
  /** El total no baja de aquí (0 en el daño). */
  minimo?: number;
  sinCritico?: boolean;
}

/** Ventaja o desventaja que ya trae el ataque (hambre, sobrecarga… y la que lleva siempre el arma); si chocan, se anulan [5e]. */
export const modoDe = (a: AtaqueArma): Modo | undefined => modoDeValor(a.bono, a.modoBase);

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
  // [5e] El crítico dobla todos los dados del golpe (también los extra); el arma puede tener su propio crítico
  if (critico) ({ seleccion, modificador } = dadosCriticos({ seleccion, modificador }, a.critDano));
  const tipo = a.tipo ? ` ${a.tipo}` : '';
  return {
    // [5e] El daño no baja de 0: 1d4−3 con un 1 hace 0, no −2
    seleccion, modificador: conDados ? modificador : Math.max(0, modificador), minimo: 0,
    motivo: `${a.objeto.nombre} · daño${tipo}${critico ? ' (crítico)' : ''}`,
    ...(critico ? { danoCritico: true } : {}),
  };
}

/** Mejores ataques de la mano principal o sin armas, por bono al impactar y por daño de un golpe normal. */
export function compararAtaques(h: Pick<Hoja, 'ataques' | 'desarmado'>) {
  const candidatos = [...h.ataques.filter((a) => a.valido && a.indice === 0), h.desarmado];
  let mejorBono = candidatos[0];
  let mejorDano: { ataque: AtaqueArma; tirada: PreparadaArma; media: number } | null = null;
  for (const ataque of candidatos) {
    if (ataque.bono.total > mejorBono.bono.total) mejorBono = ataque;
    const tirada = tiradaDano(ataque);
    if (!tirada) continue;
    const { media } = rango(tirada.seleccion, tirada.modificador);
    if (!mejorDano || media > mejorDano.media) mejorDano = { ataque, tirada, media };
  }
  return { mejorBono, mejorDano };
}
