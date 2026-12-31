// Monedas (HANDOFF §6): valores [5e], reparto de botín, cambio y movimientos de monedas.

import { limiteCargaDe, fmtKg, HISTORIAL_MAX, nuevoId, pesoPersonajeKg } from './reglas';
import type { Estado, Monedas } from './tipos';

export type ClaveMoneda = keyof Monedas;
export const CLAVES: ClaveMoneda[] = ['ppt', 'po', 'pe', 'pp', 'pc'];

/** [5e] Valor de cada moneda en piezas de cobre. */
export const VALOR_PC: Record<ClaveMoneda, number> = { ppt: 1000, po: 100, pe: 50, pp: 10, pc: 1 };

export const NOMBRE_MONEDA: Record<ClaveMoneda, string> = { ppt: 'Platino', po: 'Oro', pe: 'Electro', pp: 'Plata', pc: 'Cobre' };

export const CERO: Monedas = { ppt: 0, po: 0, pe: 0, pp: 0, pc: 0 };

/** Reparte un saldo en PC en monedas: las piezas de oro que quepan y el resto en plata y cobre. */
export function monedasDe(pc: number): Monedas {
  const t = Math.max(0, Math.round(pc));
  return { ppt: 0, po: Math.floor(t / 100), pe: 0, pp: Math.floor((t % 100) / 10), pc: t % 10 };
}

export const sumar = (a: Monedas, b: Monedas): Monedas =>
  ({ ppt: a.ppt + b.ppt, po: a.po + b.po, pe: a.pe + b.pe, pp: a.pp + b.pp, pc: a.pc + b.pc });
export const escalar = (a: Monedas, k: number): Monedas =>
  ({ ppt: a.ppt * k, po: a.po * k, pe: a.pe * k, pp: a.pp * k, pc: a.pc * k });
export const valorPc = (m: Monedas) => CLAVES.reduce((s, k) => s + m[k] * VALOR_PC[k], 0);
export const cuantas = (m: Monedas) => CLAVES.reduce((s, k) => s + m[k], 0);
export const vacia = (m: Monedas) => cuantas(m) === 0;

/**
 * Los cambios dejan en la party más valor del que había: salen monedas de la nada (el «+» de una bolsa). Pasar, gastar,
 * juntar, repartir o cambiar a la par no suman; un cambio que pierde lo suelto, tampoco.
 */
export const creaMonedas = (cambios: readonly { delta: Monedas }[]) => valorPc(cambios.reduce((s, c) => sumar(s, c.delta), CERO)) > 0;

/** Monedas que existen en la campaña (las decide el DM en Ajustes); si no ha dicho nada, las cinco. */
export function monedasActivas(e: Pick<Estado, 'party'>): ClaveMoneda[] {
  const l = e.party.reglas?.monedas;
  const activas = l?.length ? CLAVES.filter((k) => l.includes(k)) : [];
  return activas.length ? activas : CLAVES;
}

/**
 * Expresa un valor en cobre con las monedas más altas de las que hay. El electro, que casi no se usa, solo
 * si no hay plata ni cobre. Lo que no llega a la moneda más pequeña se pierde.
 */
export function aMonedaAlta(pc: number, activas: ClaveMoneda[] = CLAVES): Monedas {
  const r = { ...CERO };
  let resto = Math.max(0, Math.floor(pc));
  const sinElectro = activas.some((k) => k === 'pp' || k === 'pc');
  for (const k of activas.filter((x) => x !== 'pe' || !sinElectro)) {
    r[k] = Math.floor(resto / VALOR_PC[k]);
    resto -= r[k] * VALOR_PC[k];
  }
  return r;
}

export function texto(m: Monedas) {
  const partes = CLAVES.filter((k) => m[k]).map((k) => `${m[k]} ${k.toUpperCase()}`);
  return partes.length ? partes.join(' · ') : 'nada';
}

/**
 * Reparte a partes iguales, moneda a moneda, entre `n` personas; lo que sobra de cada tipo va al tesoro.
 * Con `convertir`, junta todo el valor y lo da en las monedas más altas posibles.
 */
export function repartir(botin: Monedas, n: number, convertir = false, activas: ClaveMoneda[] = CLAVES): { cada: Monedas; resto: Monedas } {
  if (n < 1) return { cada: { ...CERO }, resto: { ...botin } };
  if (convertir) {
    const total = valorPc(botin);
    // Lo que no llega a la moneda más pequeña de cada parte se queda en el resto (al tesoro), no se pierde
    const cada = aMonedaAlta(Math.floor(total / n), activas);
    const restoPc = total - valorPc(cada) * n;
    const resto = aMonedaAlta(restoPc, activas);
    const suelto = restoPc - valorPc(resto);
    return { cada, resto: suelto ? { ...resto, pc: resto.pc + suelto } : resto };
  }
  const cada = { ...CERO }, resto = { ...CERO };
  for (const k of CLAVES) {
    cada[k] = Math.floor(botin[k] / n);
    resto[k] = botin[k] - cada[k] * n;
  }
  return { cada, resto };
}

/** Cambio exacto entre monedas: devuelve cuántas se reciben, o null si no sale exacto. */
export function cambio(cantidad: number, de: ClaveMoneda, a: ClaveMoneda): number | null {
  const pc = cantidad * VALOR_PC[de];
  return cantidad > 0 && de !== a && pc % VALOR_PC[a] === 0 ? pc / VALOR_PC[a] : null;
}

// ── Movimientos de monedas ─────────────────────────────────────────

export type Bolsa = 'tesoro' | { personajeId: string };
export type Cambio = { bolsa: Bolsa; delta: Monedas };

type RegistroMonedas = NonNullable<Estado['registroMonedas']>[number];

/** La clave de una bolsa en el historial: 'tesoro' (la bolsa común) o el id del personaje. */
export const claveBolsa = (b: Bolsa) => (b === 'tesoro' ? 'tesoro' : b.personajeId);

/** Lo que hay en una bolsa. */
export const monedasDeBolsa = (e: Estado, b: Bolsa): Monedas =>
  b === 'tesoro' ? e.party.tesoro : e.personajes.find((p) => p.id === b.personajeId)?.monedas ?? CERO;

/** Suma lo que cambia en cada bolsa (sin las que se quedan igual), para el historial. */
function movimientos(cambios: Cambio[]): { b: string; d: Monedas }[] {
  const por = new Map<string, Monedas>();
  for (const c of cambios) {
    const k = claveBolsa(c.bolsa);
    por.set(k, sumar(por.get(k) ?? CERO, c.delta));
  }
  return [...por].filter(([, d]) => CLAVES.some((k) => d[k] !== 0)).map(([b, d]) => ({ b, d }));
}

/** El historial de una bolsa, lo más nuevo arriba. En la bolsa común, también los apuntes de antes (`anterior`). */
export function historialDe(e: Estado, b: Bolsa): { r: RegistroMonedas; d: Monedas | null; anterior: boolean }[] {
  const k = claveBolsa(b);
  const res: { r: RegistroMonedas; d: Monedas | null; anterior: boolean }[] = [];
  for (const r of e.registroMonedas ?? []) {
    if (!r.mov) { if (k === 'tesoro') res.push({ r, d: null, anterior: true }); continue; }
    const m = r.mov.find((x) => x.b === k);
    if (m) res.push({ r, d: m.d, anterior: false });
  }
  return res;
}

const nombreBolsa = (e: Estado, b: Bolsa) =>
  b === 'tesoro' ? 'la bolsa común' : e.personajes.find((p) => p.id === b.personajeId)?.nombre ?? '¿?';

export type ResultadoMonedas = { ok: true; estado: Estado } | { ok: false; motivo: string };

/**
 * Aplica varios cambios a la vez. Falla si alguna bolsa se queda en negativo o si un personaje
 * superaría su carga máxima por el peso de las monedas.
 */
export function aplicarMonedas(e: Estado, cambios: Cambio[], actor: string, descripcion: string): ResultadoMonedas {
  let tesoro = e.party.tesoro;
  const personajes = e.personajes.map((p) => ({ ...p }));
  for (const c of cambios) {
    if (c.bolsa === 'tesoro') tesoro = sumar(tesoro, c.delta);
    else {
      const id = c.bolsa.personajeId;
      const p = personajes.find((x) => x.id === id);
      if (!p) return { ok: false, motivo: 'El personaje ya no existe' };
      p.monedas = sumar(p.monedas, c.delta);
    }
  }
  if (CLAVES.some((k) => tesoro[k] < 0)) return { ok: false, motivo: 'No hay tantas monedas en la bolsa común' };
  const siguiente: Estado = { ...e, party: { ...e.party, tesoro }, personajes };
  for (const p of personajes) {
    if (CLAVES.some((k) => p.monedas[k] < 0)) return { ok: false, motivo: `${p.nombre} no tiene tantas monedas` };
    const antes = e.personajes.find((x) => x.id === p.id)!;
    const peso = pesoPersonajeKg(siguiente, p);
    const max = limiteCargaDe(siguiente, p);
    if (peso > max && peso > pesoPersonajeKg(e, antes)) {
      return { ok: false, motivo: `Sobrepeso: ${p.nombre} llegaría a ${fmtKg(peso)} kg y su máximo es ${max} kg` };
    }
  }
  const registro: RegistroMonedas = { id: nuevoId('rm'), fecha: Date.now(), actor, texto: descripcion, mov: movimientos(cambios) };
  return { ok: true, estado: { ...siguiente, registroMonedas: [registro, ...(e.registroMonedas ?? [])].slice(0, HISTORIAL_MAX) } };
}

export { nombreBolsa };

/**
 * Deja en la campaña solo esas monedas (lo decide el DM). Lo que hubiera de las que se quitan, en el tesoro
 * y en cada personaje, se cambia por las que quedan con el mismo valor; solo se pierde lo que no llega a la
 * moneda más pequeña (`perdidoPc`). Volver a poner una moneda no deshace el cambio.
 */
export function cambiarMonedasCampana(e: Estado, activas: ClaveMoneda[], actor: string):
  { ok: true; estado: Estado; cambiado: boolean; perdidoPc: number } | { ok: false; motivo: string } {
  const lista = CLAVES.filter((k) => activas.includes(k));
  if (!lista.length) return { ok: false, motivo: 'Tiene que quedar al menos una moneda' };
  const quitadas = CLAVES.filter((k) => !lista.includes(k));
  let perdidoPc = 0, cambiado = false;
  const convertir = (m: Monedas): Monedas => {
    const valor = quitadas.reduce((s, k) => s + m[k] * VALOR_PC[k], 0);
    if (!valor) return m;
    cambiado = true;
    const nuevas = aMonedaAlta(valor, lista);
    perdidoPc += valor - valorPc(nuevas);
    const sin = { ...m };
    for (const k of quitadas) sin[k] = 0;
    return sumar(sin, nuevas);
  };
  const reglas = { ...e.party.reglas };
  if (quitadas.length) reglas.monedas = lista; else delete reglas.monedas;
  let estado: Estado = {
    ...e,
    party: { ...e.party, tesoro: convertir(e.party.tesoro), reglas },
    personajes: e.personajes.map((p) => { const m = convertir(p.monedas); return m === p.monedas ? p : { ...p, monedas: m }; }),
  };
  if (cambiado) {
    const texto = `Monedas de la campaña: ${lista.map((k) => k.toUpperCase()).join(', ')}. Lo que había en ${quitadas.map((k) => k.toUpperCase()).join(', ')} se cambia por ellas`;
    const mov = [{ b: 'tesoro', d: sumar(estado.party.tesoro, escalar(e.party.tesoro, -1)) }, ...estado.personajes.map((p) => ({ b: p.id, d: sumar(p.monedas, escalar(e.personajes.find((x) => x.id === p.id)!.monedas, -1)) }))]
      .filter((x) => CLAVES.some((k) => x.d[k] !== 0));
    const registro: RegistroMonedas = { id: nuevoId('rm'), fecha: Date.now(), actor, texto, mov };
    estado = { ...estado, registroMonedas: [registro, ...(e.registroMonedas ?? [])].slice(0, HISTORIAL_MAX) };
  }
  return { ok: true, estado, cambiado, perdidoPc };
}

// ── Bolsa de monedas: cambio, juntar y reparto ────────────────────────

/**
 * Cambio de divisa: con `n` monedas de `de`, cuántas se entregan y cuántas de `a` se reciben. Lo que no llega para una
 * moneda entera de `a` no se entrega (se queda como estaba): nunca se crea ni se pierde valor. null si no sale ninguna.
 */
export function cambioDivisa(n: number, de: ClaveMoneda, a: ClaveMoneda): { entrega: number; recibe: number } | null {
  const cant = Math.floor(n);
  if (cant <= 0 || de === a) return null;
  if (VALOR_PC[a] >= VALOR_PC[de]) {
    const r = VALOR_PC[a] / VALOR_PC[de];
    const recibe = Math.floor(cant / r);
    return recibe > 0 ? { entrega: recibe * r, recibe } : null;
  }
  return { entrega: cant, recibe: (cant * VALOR_PC[de]) / VALOR_PC[a] };
}

/**
 * «Juntar monedas»: todo el valor en las monedas más grandes posibles de las que hay en la campaña, sin electro. Si algo
 * no se puede expresar sin él (una campaña sin plata ni cobre), se queda en electro: nunca se pierde valor.
 */
export function juntarMonedas(m: Monedas, activas: ClaveMoneda[] = CLAVES): Monedas {
  const r = { ...CERO };
  let resto = valorPc(m);
  const grandes = activas.filter((k) => k !== 'pe');
  for (const k of [...grandes, ...activas.filter((k) => k === 'pe')]) {
    r[k] = Math.floor(resto / VALOR_PC[k]);
    resto -= r[k] * VALOR_PC[k];
  }
  // Lo que no cabe en ninguna moneda de la campaña (no debería pasar) se queda en cobre
  if (resto > 0) r.pc += resto;
  return r;
}

/** Los cambios para repartir `botin` de la bolsa común a partes iguales entre `ids`; el resto se queda en la bolsa. */
export function cambiosReparto(botin: Monedas, ids: string[], convertir = false, activas: ClaveMoneda[] = CLAVES): { cambios: Cambio[]; cada: Monedas; resto: Monedas } {
  const { cada, resto } = repartir(botin, ids.length, convertir, activas);
  return {
    cada, resto,
    cambios: [
      { bolsa: 'tesoro', delta: sumar(resto, escalar(botin, -1)) },
      ...ids.map((id) => ({ bolsa: { personajeId: id }, delta: cada })),
    ],
  };
}
