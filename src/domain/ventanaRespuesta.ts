// Ventana de respuesta (docs/hoja-de-ruta/ANALISIS-AUTOMATIZACIONES.md, P1): «automatizar los números, no las
// decisiones». Cuando una criatura ataca, la app lo tira todo, pero si algún objetivo puede cambiar lo que le pasa con
// una reacción (Escudo, Esquiva asombrosa, Desviar proyectiles, Absorber elementos), el golpe no se aplica en el acto:
// la tarjeta del registro queda «esperando» unos segundos y a ese jugador le sale el aviso en el tablero.
//
// Menos clics (memoria «menos clics»): si nadie puede responder nada que cambie el resultado, no hay ventana; la
// reacción solo se ofrece si de verdad sirve (Escudo, solo si con +5 falla); responder es un clic y quien no quiere
// nada no tiene que pulsar: al acabar el tiempo se aplica solo. En cuanto todos han respondido, se aplica sin esperar.
//
// Lo que se guarda en la tarjeta (`TarjetaLanzamiento.espera`) son los números ya tirados de cada objetivo, separados
// en lo que solo pasa si impacta y lo demás, para que cada respuesta los rehaga sin volver a tirar. Todo es puro.

import { actorDe, ajustarDano, tipoDano } from './actor';
import { cdConcentracion } from './automatizacion';
import { edicionDe, edicionPj } from './ediciones';
import { reaccionesDe, usarReaccion } from './reacciones';
import { primerNombre } from './reglas';
import type { EntradaRegistro, Estado, GolpeObjetivo, TarjetaLanzamiento } from './tipos';
import { concentracionDe } from './uso';

/** Lo que espera la ventana antes de aplicar sola el golpe. */
export const ESPERA_MS = 15_000;

/** Las reacciones que cambian un golpe que aún no se ha aplicado (ids de REACCIONES, reacciones.ts). */
export const REACCIONES_VENTANA = ['escudo', 'esquiva', 'desviar', 'absorber'] as const;
export type ReaccionVentana = (typeof REACCIONES_VENTANA)[number];

/** [5e] Absorber elementos: solo estos tipos. */
export const TIPOS_ABSORBER = ['ácido', 'frío', 'fuego', 'relámpago', 'trueno'].map((t) => tipoDano(t)!);

/** Un trozo de daño ya tirado: lo que salió (tras la mitad de la salvación) y lo que llega tras sus defensas. */
export interface ParteGolpe {
  base: number;
  n: number;
  tipo?: string;
  magico?: boolean;
  plateada?: boolean;
}

/** Lo que le pasa a un objetivo del ataque, con sus números, para poder rehacerlo. */
export interface DetalleGolpe {
  actorId: string;
  /** La tirada de ataque contra él (sin ella, la acción no ataca: un aliento). */
  ataque?: { total: number; nat: number | null; ca?: number; distancia: boolean };
  impacta: boolean;
  /** Lo que solo pasa si impacta: el daño del golpe (y una salvación «solo si impacta»). */
  impacto: ParteGolpe[];
  /** El daño que no depende del impacto (la salvación de un aliento). */
  otro: ParteGolpe[];
  /** Lo que sus pasivas le devuelven al atacante si le golpea (Forma de fuego). */
  devuelto?: number;
}

/** Un estado que pone el ataque; `deImpacto`, si solo es porque impacta. */
export interface EstadoGolpe { actorId: string; condicion: string; fuente: string; deImpacto?: boolean }

/** El golpe a la espera: lo ya tirado, quién puede responder y lo que ha respondido cada uno. */
export interface EsperaRespuesta {
  /** Fecha (ms) en la que se aplica solo. */
  hasta: number;
  quienes: { actorId: string; reacciones: ReaccionVentana[] }[];
  /** Lo que ha respondido cada uno: el id de su reacción o «nada». */
  respuestas: Record<string, ReaccionVentana | 'nada'>;
  atacanteId: string;
  detalle: DetalleGolpe[];
  estados: EstadoGolpe[];
  curas: { actorId: string; n: number }[];
  /** Modo «Siempre» del automatismo Reacciones: no se aplica solo; espera a que el Máster pulse «Aplicar ya». */
  alMaster?: true;
}

const suma = (l: readonly ParteGolpe[]) => l.reduce((s, p) => s + p.n, 0);

/** Lo que recibe ese objetivo con lo que hay ahora. */
export const recibe = (d: DetalleGolpe) => (d.impacta ? suma(d.impacto) : 0) + suma(d.otro);

/** El daño que llega a cada uno con lo que hay ahora (el atacante, lo que le devuelven). */
export function danosDe(atacanteId: string, detalle: readonly DetalleGolpe[]): { actorId: string; n: number }[] {
  const m = new Map<string, number>();
  const mas = (id: string, n: number) => { if (n > 0) m.set(id, (m.get(id) ?? 0) + n); };
  for (const d of detalle) {
    mas(d.actorId, recibe(d));
    if (d.impacta) mas(atacanteId, d.devuelto ?? 0);
  }
  return [...m].map(([actorId, n]) => ({ actorId, n }));
}

/** Los estados que se ponen con lo que hay ahora (los «al impactar», solo si sigue impactando). */
export function estadosDe(estados: readonly EstadoGolpe[], detalle: readonly DetalleGolpe[]): EstadoGolpe[] {
  return estados.filter((x) => !x.deImpacto || detalle.find((d) => d.actorId === x.actorId)?.impacta !== false);
}

/** Absorber elementos sobre un trozo: lo que llegaría con resistencia a su tipo (igual si ya resistía o es inmune). */
function absorbido(e: Estado, actorId: string, p: ParteGolpe): number {
  const a = actorDe(e, actorId);
  if (!a || !p.tipo) return p.n;
  return ajustarDano({ ...a, resistencias: [...a.resistencias, p.tipo] }, p.base, p.tipo, p.magico, p.plateada).dano;
}

/** El primer tipo de daño que Absorber elementos rebajaría (null si ninguno). */
function tipoAbsorbible(e: Estado, d: DetalleGolpe): string | null {
  const partes = [...(d.impacta ? d.impacto : []), ...d.otro];
  return partes.find((p) => p.n > 0 && p.tipo && TIPOS_ABSORBER.includes(tipoDano(p.tipo)!) && absorbido(e, d.actorId, p) < p.n)?.tipo ?? null;
}

const edicionPjDe = (e: Estado, id: string) => {
  const p = e.personajes.find((x) => x.id === id);
  return p ? edicionPj(e, p) : edicionDe(e);
};

/** ¿Le cambia algo esa reacción a ese golpe? Solo se ofrece la que sirve. */
export function sirve(e: Estado, d: DetalleGolpe, r: ReaccionVentana): boolean {
  const golpe = d.impacta && !!d.ataque && suma(d.impacto) > 0;
  switch (r) {
    // [5e] +5 a la CA también contra este ataque: sirve si con +5 falla (un 20 natural impacta igual)
    case 'escudo': return !!d.ataque && d.impacta && d.ataque.nat !== 20 && d.ataque.ca !== undefined && d.ataque.total < d.ataque.ca + 5;
    case 'esquiva': return golpe;
    // 2014: Desviar proyectiles, solo ataques a distancia. 2024: Desviar ataques, también cuerpo a cuerpo
    case 'desviar': return golpe && (d.ataque!.distancia || edicionPjDe(e, d.actorId) === '2024');
    case 'absorber': return tipoAbsorbible(e, d) !== null;
  }
}

/**
 * Quién puede responder a este golpe y con qué: los personajes que reciben algo, con su reacción libre y la reacción en
 * su ficha (con espacio, si es un conjuro), y solo las que cambian el resultado. Vacío: no hace falta ventana.
 * Depende del automatismo «Reacciones» (reaccionesDe ya lo mira).
 */
export function quienesPueden(e: Estado, detalle: readonly DetalleGolpe[]): EsperaRespuesta['quienes'] {
  return detalle.flatMap((d) => {
    if (!e.personajes.some((p) => p.id === d.actorId)) return [];
    const tiene = new Set([...reaccionesDe(e, d.actorId, 'te-atacan'), ...reaccionesDe(e, d.actorId, 'te-danan')].map((x) => x.def.id));
    const reacciones = REACCIONES_VENTANA.filter((r) => tiene.has(r) && sirve(e, d, r));
    return reacciones.length ? [{ actorId: d.actorId, reacciones }] : [];
  });
}

/** La habilidad de su ficha que es esa reacción (para gastarla con usarReaccion). */
export function habilidadDeReaccion(e: Estado, actorId: string, r: ReaccionVentana): string | null {
  const todas = [...reaccionesDe(e, actorId, 'te-atacan'), ...reaccionesDe(e, actorId, 'te-danan')];
  return todas.find((x) => x.def.id === r)?.habilidad.id ?? null;
}

/** El golpe a ese objetivo tras su reacción (`valor`: lo que reduce Desviar). Puro. */
export function rehacer(e: Estado, d: DetalleGolpe, r: ReaccionVentana, valor = 0): DetalleGolpe {
  switch (r) {
    case 'escudo': return { ...d, impacta: false };
    // [5e] La mitad del daño del ataque (redondeando hacia abajo, sobre el total)
    case 'esquiva': return { ...d, impacto: repartir(d.impacto, Math.floor(suma(d.impacto) / 2)) };
    case 'desviar': return { ...d, impacto: repartir(d.impacto, Math.max(0, suma(d.impacto) - Math.max(0, valor))) };
    case 'absorber': {
      const tipo = tipoAbsorbible(e, d);
      if (!tipo) return d;
      const bajar = (l: ParteGolpe[]) => l.map((p) => (p.tipo === tipo ? { ...p, n: absorbido(e, d.actorId, p) } : p));
      return { ...d, impacto: bajar(d.impacto), otro: bajar(d.otro) };
    }
  }
}

/** Deja el daño de unas partes en `total`, quitando primero de las últimas. */
function repartir(l: ParteGolpe[], total: number): ParteGolpe[] {
  let sobra = suma(l) - total;
  return [...l].reverse().map((p) => {
    const quita = Math.min(p.n, Math.max(0, sobra));
    sobra -= quita;
    return { ...p, n: p.n - quita };
  }).reverse();
}

export const NOMBRE_REACCION: Record<ReaccionVentana, string> = { escudo: 'Escudo', esquiva: 'Esquiva asombrosa', desviar: 'Desviar', absorber: 'Absorber elementos' };

/** Lo que haría la reacción, en pocas palabras, para el botón: «falla», «recibes 3 en vez de 7». */
export function vistaPrevia(e: Estado, d: DetalleGolpe, r: ReaccionVentana): string {
  if (r === 'escudo') return `CA ${d.ataque!.ca! + 5}: falla`;
  if (r === 'desviar') return 'resta 1d10 + DES + nivel';
  return `${recibe(rehacer(e, d, r))} en vez de ${recibe(d)}`;
}

/** Las filas de daño de la tarjeta con lo que hay ahora (la vida y la concentración de cada uno, las de este momento). */
export function golpesDe(e: Estado, atacanteId: string, detalle: readonly DetalleGolpe[]): GolpeObjetivo[] {
  return danosDe(atacanteId, detalle).flatMap(({ actorId, n }) => {
    const a = actorDe(e, actorId);
    if (!a) return [];
    const despues = Math.max(0, a.pvActual - Math.max(0, n - a.pvTemporales));
    const nombre = a.tipo === 'personaje' ? primerNombre(a.nombre) : a.nombre;
    const conc = concentracionDe(e, actorId) ? cdConcentracion(n, edicionDe(e)) : undefined;
    return [{ personajeId: actorId, nombre, n, pvAntes: a.pvActual, pvDespues: despues, pvMax: a.pvMax, ...(conc ? { concentracion: conc } : {}) }];
  });
}

/**
 * La tarjeta tras la respuesta de uno: su golpe rehecho, una línea en su fila («Escudo: falla») y su respuesta
 * apuntada. Quien no estaba entre los que pueden, o ya respondió, no cambia nada.
 */
export function responder(e: Estado, t: TarjetaLanzamiento, actorId: string, r: ReaccionVentana | 'nada', valor = 0): TarjetaLanzamiento {
  const w = t.espera;
  if (!w || w.respuestas[actorId] || !w.quienes.some((q) => q.actorId === actorId && (r === 'nada' || q.reacciones.includes(r)))) return t;
  const respuestas = { ...w.respuestas, [actorId]: r };
  if (r === 'nada') return { ...t, espera: { ...w, respuestas } };
  const antes = w.detalle.find((d) => d.actorId === actorId);
  if (!antes) return { ...t, espera: { ...w, respuestas } };
  const despues = rehacer(e, antes, r, valor);
  const detalle = w.detalle.map((d) => (d.actorId === actorId ? despues : d));
  const linea = r === 'escudo'
    ? `Escudo: falla (${antes.ataque!.total} contra CA ${antes.ataque!.ca! + 5})`
    : `${NOMBRE_REACCION[r]}${r === 'desviar' ? ` (−${valor})` : ''}: ${recibe(despues)} de daño en vez de ${recibe(antes)}`;
  const objetivos = t.objetivos.map((o) => (o.personajeId === actorId ? { ...o, cambios: [...o.cambios, linea] } : o));
  return { ...t, objetivos, golpes: golpesDe(e, w.atacanteId, detalle), espera: { ...w, respuestas, detalle } };
}

export type RespuestaVentana = {
  entradaId: string;
  actorId: string;
  reaccion: ReaccionVentana | 'nada';
  /** Lo que reduce Desviar (1d10 + DES + nivel de monje), ya tirado. */
  valor?: number;
  /** La línea del registro «usa Escudo como reacción…» (sin ella, con «nada», no se anota nada). */
  entrada?: EntradaRegistro;
  efectoId?: string;
};

/**
 * Un objetivo responde al golpe que espera: gasta su reacción (y el espacio, y pone el efecto: usarReaccion) y rehace
 * su parte del golpe en la tarjeta. Si el golpe ya se aplicó, llega tarde.
 */
export function responderVentana(e: Estado, a: RespuestaVentana): Estado {
  const x = (e.registro ?? []).find((y) => y.id === a.entradaId);
  if (!x || x.tipo !== 'lanzamiento' || !x.lanzamiento.espera) throw new Error('Llegas tarde: el golpe ya se ha aplicado');
  const w = x.lanzamiento.espera;
  if (w.respuestas[a.actorId]) return e; // ya respondió (la misma acción repetida)
  const q = w.quienes.find((y) => y.actorId === a.actorId);
  if (!q) throw new Error('Ese golpe no te deja responder');
  let r = e;
  if (a.reaccion !== 'nada') {
    if (!q.reacciones.includes(a.reaccion)) throw new Error('Esa reacción no cambia este golpe');
    const habilidadId = habilidadDeReaccion(e, a.actorId, a.reaccion);
    if (!habilidadId || !a.entrada || !a.efectoId) throw new Error('Esa reacción ya no se puede usar');
    r = usarReaccion(e, a.actorId, habilidadId, a.entrada, a.efectoId);
  }
  const tarjeta = responder(r, x.lanzamiento, a.actorId, a.reaccion, a.valor ?? 0);
  return { ...r, registro: (r.registro ?? []).map((y) => (y.id === a.entradaId ? { ...x, lanzamiento: tarjeta } : y)) };
}

/** ¿Ya han respondido todos los que podían? Entonces se aplica sin esperar al tiempo. */
export const todosRespondieron = (w: EsperaRespuesta) => w.quienes.every((q) => !!w.respuestas[q.actorId]);

/** ¿Toca aplicarla ya (todos han respondido o se acabó el tiempo)? */
export const tocaResolver = (w: EsperaRespuesta, ahora: number) => !w.alMaster && (todosRespondieron(w) || ahora >= w.hasta);
