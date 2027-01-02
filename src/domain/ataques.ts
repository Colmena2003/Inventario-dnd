// Qué dados tira un arma equipada: el d20 de ataque con su bono y los dados de daño con sus modificadores
// y daños extra. Lo que sale de aquí se lanza en la mesa 3D (crearTirada en dados.ts).

import type { ReglaCritico } from './reglasMesa';
import { type AjusteDados, ajustarAMesa, CASEROS, combinarModos, dadosCriticos, MAX_DADOS, dadosEnMesa, parsearFormula, queResta, rango, totalDados, type Modo, type ParteTirada, type Seleccion } from './dados';
import type { Valor } from './efectos';
import type { AtaqueArma, Hoja } from './hoja';

/** Añade los bonos con dados de un valor (Bless: +1d4) a lo que se va a tirar; lo que ya no cabe en la mesa se queda fuera. */
export function conDadosDe(seleccion: Seleccion, v: Pick<Valor, 'dados'>): { seleccion: Seleccion; modificador: number } {
  let junta = seleccion, modificador = 0;
  for (const x of v.dados ?? []) {
    // «-1d4» (Perdición): el dado se tira igual, pero resta
    const menos = /^\s*[-−]/.test(x.dado);
    const f = parsearFormula(menos ? x.dado.replace(/[-−]/, '') : x.dado, CASEROS);
    if (!f) continue;
    const prueba: Seleccion = { ...junta };
    for (const [t0, n] of Object.entries(f.seleccion) as [keyof Seleccion, number][]) { const t = menos ? queResta(t0) : t0; prueba[t] = (prueba[t] ?? 0) + n; }
    if (dadosEnMesa(prueba) > MAX_DADOS) break;
    junta = prueba;
    modificador += menos ? -f.modificador : f.modificador;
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

/** «d20 mín. 10 · repite los 1 (Talento fiable, Suerte)». */
export const notaAjusteD20 = (aj: AjusteDados) => `${[aj.minimo ? `d20 mín. ${aj.minimo}` : '', aj.repetir ? 'repite los 1' : ''].filter(Boolean).join(' · ')} (${aj.origen})`;

/**
 * Una tirada de d20 de la hoja (salvación, prueba, habilidad) con su bono, sus dados y su ventaja. Las salvaciones no
 * tienen crítico: quien la pide dice si lo es (`salvacion`), no se deduce del motivo (auditoría: reglas por texto).
 */
export function tiradaDeValor(v: Valor, motivo: string, opciones: { salvacion?: boolean } = {}): PreparadaArma {
  const modo = modoDeValor(v);
  const { seleccion, modificador } = conDadosDe({ d20: modo ? 2 : 1 }, v);
  const salvacion = !!opciones.salvacion;
  const aj = v.ajusteD20;
  const conNota = aj ? `${motivo} · ${notaAjusteD20(aj)}` : motivo;
  return { seleccion, modificador: v.total + modificador, motivo: conNota.slice(0, 120), ...(modo ? { modo } : {}), ...(salvacion ? { sinCritico: true } : {}), ...(aj ? { ajusteDados: aj } : {}) };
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
  /** Lo que un rasgo hace con cada dado al tirarlo (no va en el mensaje: se aplica al sacar los números). */
  ajusteDados?: AjusteDados;
  sinCritico?: boolean;
  /** Un daño con varios tipos: sus componentes (dados.ts, ParteTirada). */
  partes?: ParteTirada[];
}

/** Ventaja o desventaja que ya trae el ataque (hambre, sobrecarga… y la que lleva siempre el arma); si chocan, se anulan [5e]. */
export const modoDe = (a: AtaqueArma): Modo | undefined => modoDeValor(a.bono, a.modoBase);

/** Las mismas, sueltas, para juntarlas con las del tablero (apuntar.ts, modoConMapa). */
export const fuentesDeValor = (v: Pick<Valor, 'vent' | 'desv'> | undefined, ...extra: (Modo | undefined)[]): (Modo | undefined)[] =>
  [v?.vent?.length ? 'ventaja' : undefined, v?.desv?.length ? 'desventaja' : undefined, ...extra];

/** 1d20 + bono; con ventaja o desventaja, 2d20 y cuenta uno. `modo` null fuerza una tirada normal. */
export function tiradaAtaque(a: AtaqueArma, modo?: Modo | null): PreparadaArma {
  const m = modo === undefined ? modoDe(a) : modo ?? undefined;
  const d = conDadosDe({ d20: m === 'ventaja' && a.tresD20 ? 3 : m ? 2 : 1 }, a.bono);
  return {
    seleccion: d.seleccion,
    modificador: a.bono.total + d.modificador,
    motivo: `${a.objeto.nombre} · ataque`,
    ...(m ? { modo: m } : {}),
    ...(a.critico < 20 ? { critMin: a.critico } : {}),
    // Suerte del mediano: los 1 del d20 se repiten
    ...(a.bono.ajusteD20 ? { ajusteDados: a.bono.ajusteD20 } : {}),
  };
}

/** Daños extra que se tiran siempre; los que tienen condición («contra no muertos») solo si se piden. */
export const extrasCondicionales = (a: AtaqueArma) => a.extras.filter((x) => x.condicion);

/** Para juntar los componentes del mismo tipo: «Relámpago» y «relampago» son el mismo. */
const claveTipo = (t?: string) => (t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

const sumarResta = (c: { seleccion: Seleccion; modificador: number }, restan: NonNullable<Valor['dados']>) => {
  const r = conDadosDe(c.seleccion, { dados: restan });
  return { seleccion: r.seleccion, modificador: c.modificador + r.modificador };
};
const sumarSeleccion = (a: Seleccion, b: Seleccion): Seleccion => {
  const r: Seleccion = { ...a };
  for (const [t, n] of Object.entries(b) as [keyof Seleccion, number][]) r[t] = (r[t] ?? 0) + n;
  return r;
};

/** Los dados que un efecto le quita al daño («-1d8» de Ray of Enfeeblement), que no se doblan en un crítico. */
export const dadosQueRestan = (dados: Valor['dados']): NonNullable<Valor['dados']> => (dados ?? []).filter((x) => /^\s*[-−]/.test(x.dado));
/** Reducir y su poción: «this can't reduce the damage below 1» (los dos manuales). Los demás pueden dejarlo en 0. */
export const minimoConResta = (restan: readonly { origen: string }[]) => (restan.length && restan.every((x) => /reducir/i.test(x.origen)) ? 1 : 0);

/** «1d8+3−1d4»: el daño tal como se enseña, con lo que le quita un efecto. */
export const danoConResta = (a: Pick<AtaqueArma, 'dano' | 'danoMod'>): string => a.dano + dadosQueRestan(a.danoMod.dados).map((x) => `−${x.dado.replace(/^\s*[-−]/, '')}`).join('');

/**
 * Dados de daño del arma más los extra sin condición (y los condicionales que se pidan). Cada tipo de daño es un
 * componente aparte (`partes`): el del arma lleva su modificador, y cada extra solo el suyo, para enseñarlos y
 * aplicarlos por separado (resistencias por tipo). Los extra sin tipo, o del mismo tipo que otro, se juntan con él.
 * En un crítico se doblan los dados de cada componente, no el modificador [5e]. Un daño fijo («1» del golpe
 * desarmado) no lleva dados: sale el número tal cual, sin bajar de 0 y sin nada que doblar. Null si el dado no se entiende.
 */
export function tiradaDano(a: AtaqueArma, opciones: { critico?: boolean; condicionales?: number[]; mesa?: ReglaCritico } = {}): PreparadaArma | null {
  const base = /^\d+$/.test(a.dado) ? { seleccion: {}, modificador: Number(a.dado) } : parsearFormula(a.dado, CASEROS);
  if (!base) return null;
  const condicionales = extrasCondicionales(a);
  const extras = [...a.extras.filter((x) => !x.condicion), ...(opciones.condicionales ?? []).map((i) => condicionales[i]).filter(Boolean)];
  type Comp = ParteTirada & { principal?: boolean };
  const comps: Comp[] = [{ ...(a.tipo ? { tipo: a.tipo } : {}), seleccion: { ...base.seleccion }, modificador: base.modificador + a.danoMod.total, principal: true }];
  let enMesa: Seleccion = { ...base.seleccion };
  for (const x of extras) {
    // Un número suelto («3» de la Revelación celestial) es un daño fijo, sin dados
    const f = /^\d+$/.test(x.dado) ? { seleccion: {}, modificador: Number(x.dado) } : parsearFormula(x.dado, CASEROS);
    if (!f) continue;
    enMesa = sumarSeleccion(enMesa, f.seleccion);
    const mismo = !x.tipo ? comps[0] : comps.find((c) => claveTipo(c.tipo) === claveTipo(x.tipo));
    if (mismo) { mismo.seleccion = sumarSeleccion(mismo.seleccion, f.seleccion); mismo.modificador += f.modificador; }
    else comps.push({ tipo: x.tipo, seleccion: { ...f.seleccion }, modificador: f.modificador, ...(x.origen ? { origen: x.origen.slice(0, 80) } : {}) });
  }
  const critico = !!opciones.critico && totalDados(enMesa) > 0;
  // [5e] El crítico dobla los dados de cada componente (también los extra); el crítico propio del arma («dados
  // propios») solo cambia los del arma, como antes
  let fueraCrit = 0;
  const doblados = comps.map((c) => {
    if (!critico) return c;
    const crit = c.principal ? a.critDano : a.critDano?.modo === 'extra' ? null : a.critDano;
    if (crit === null) return c;
    const { fuera: f = 0, ...d } = dadosCriticos(c, crit, opciones.mesa);
    fueraCrit += f;
    // [2014] Crítico brutal y Ataques salvajes: dados del arma de más, sin doblar
    let seleccion = d.seleccion;
    if (c.principal) for (const x of a.critExtra ?? []) { const e = parsearFormula(x.dado, CASEROS); if (e) seleccion = sumarSeleccion(seleccion, e.seleccion); }
    return { ...c, ...d, seleccion };
  });
  const restan = dadosQueRestan(a.danoMod.dados);
  const principal = doblados.findIndex((c) => c.principal);
  if (restan.length) doblados[principal] = { ...doblados[principal], ...sumarResta(doblados[principal], restan) };
  // Lo que no cabe en la mesa (20 dados) pasa al modificador de su componente como media: no se pierde nada
  const ajuste = ajustarAMesa(doblados);
  const finales = ajuste.comps;
  const fuera = ajuste.fuera + fueraCrit;
  const seleccion = finales.reduce<Seleccion>((s, c) => sumarSeleccion(s, c.seleccion), {});
  const modificador = finales.reduce((s, c) => s + c.modificador, 0);
  const conDados = totalDados(seleccion) > 0;
  const tipo = a.tipo ? ` ${a.tipo}` : '';
  const partes: ParteTirada[] = finales.map(({ principal: _p, ...c }) => c);
  return {
    // [5e] El daño no baja de 0: 1d4−3 con un 1 hace 0, no −2
    seleccion, modificador: conDados ? modificador : Math.max(0, modificador), minimo: partes.length > 1 ? 0 : minimoConResta(restan),
    motivo: `${a.objeto.nombre} · daño${tipo}${critico ? ' (crítico)' : ''}${fuera ? ` · ${fuera} ${fuera === 1 ? 'dado' : 'dados'} como media` : ''}`,
    ...(critico ? { danoCritico: true } : {}),
    ...(partes.length > 1 && conDados ? { partes } : {}),
    ...(a.ajusteDados && conDados ? { ajusteDados: a.ajusteDados } : {}),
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
