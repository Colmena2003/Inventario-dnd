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

import type { CorrosionHecha } from './corrosion';
import type { Drenaje } from './drenaje';
import { actorDe, ajustarDano, curarActor, danarActor, tipoDano } from './actor';
import { ajustarTirada } from './ajustesTirada';
import { atajosPara, gastarAtajo, type Atajo } from './atajosTirada';
import { modoAutomatismo } from './automatismos';
import { gastarEspacio, gastarPacto } from './conjuros';
import { modoReaccion, nuncaReacciona } from './preferencias';
import { efectoResiste } from './desviar';
import { conProteccion, curaDeProteccion, proteccionesDe, type IdProteccion, type Proteccion } from './proteger';
import { anotar } from './registro';
import { colchon, fijarGuarda, gastarDadosGuarda, pvGuarda } from './guardas';
import { criticoDe, QUIEN_DM, total, type Tirada } from './dados';
import { cdPorDano } from './automatizacion';
import { TIPOS_DANO } from './catalogo';
import { edicionDe, edicionPj } from './ediciones';
import { reaccionesDe, usarReaccion } from './reacciones';
import { primerNombre } from './reglas';
import type { DetalleCondicion, EfectoTemporal, EntradaRegistro, Estado, GolpeObjetivo, PlantillaEfecto, TarjetaLanzamiento } from './tipos';
import type { Consecuencia, PendienteObjetivo } from './salvacionesPendientes';
import { conTurno } from './turnos';
import { rasgoDe } from './pasivasNivel';
import { aplicarEfecto } from './uso';

/** Lo que espera la ventana antes de aplicar sola el golpe. */
export const ESPERA_MS = 15_000;

/** Las reacciones que cambian un golpe que aún no se ha aplicado (ids de REACCIONES, reacciones.ts). */
export const REACCIONES_VENTANA = ['escudo', 'esquiva', 'desviar', 'absorber', 'aguante', 'hadozee', 'contragolpe'] as const;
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

/** Lo que hace falta para desviar un golpe (Instinctive Charm), ya tirado por quien ataca: desviar.ts. */
export interface Desvio {
  cd: number;
  /** La salvación de Sabiduría de quien ataca. */
  salva: Tirada;
  /** Cómo le iría a cada criatura a la que puede ir, de la más cercana a la más lejana; null si no hay mapa. En 2014, solo las más cercanas. */
  destinos: DetalleGolpe[] | null;
  /** El ataque hace algo más al impactar (derribar, otra salvación): en el otro se pone a mano. */
  mas?: true;
}

/** Lo que le pasa a un objetivo del ataque, con sus números, para poder rehacerlo. */
export interface DetalleGolpe {
  actorId: string;
  /** La tirada de ataque contra él (sin ella, la acción no ataca: un aliento). */
  ataque?: { total: number; nat: number | null; ca?: number; distancia: boolean; /** Es un ataque de conjuro, no de arma. */ conjuro?: true };
  /** Quién ataca. */
  atacanteId?: string;
  /** Quien ataca no puede quedar hechizado o no oye: en 2014, Cutting Words no le afecta. */
  sinEncanto?: true;
  /** En un crítico, lo que habría hecho `impacto` sin serlo. */
  normal?: ParteGolpe[];
  /** Es crítico por el estado del objetivo (paralizado a 5 pies), no por el dado. */
  critSiempre?: true;
  /** Una reacción lo ha hecho fallar: cambiar la tirada ya no lo convierte en impacto. */
  fallado?: true;
  desvio?: Desvio;
  impacta: boolean;
  /** Lo que solo pasa si impacta: el daño del golpe (y una salvación «solo si impacta»). */
  impacto: ParteGolpe[];
  /** El daño que no depende del impacto (la salvación de un aliento). */
  otro: ParteGolpe[];
  /** Lo que sus pasivas le devuelven al atacante si le golpea (Forma de fuego). */
  devuelto?: number;
  /** Le drena (drenaje.ts): con el daño que al final le llegue. */
  drena?: Drenaje & { nombre: string };
  /** Le corroe la armadura o el arma (corrosion.ts); `siempre`, aunque no haya un golpe que dé. */
  corroe?: CorrosionHecha & { siempre?: true };
  /** Lo que le deja hasta un turno (secuelas.ts): lo del impacto y lo que no depende de él (la salvación ya tirada). */
  secuelas?: { impacta?: EfectoTemporal[]; otras?: EfectoTemporal[] };
}

/** Un estado que pone el ataque; `deImpacto`, si solo es porque impacta. */
export interface EstadoGolpe extends Pick<DetalleCondicion, 'duracion' | 'salvacion' | 'mientras' | 'alFallar' | 'alDano' | 'porTurno'> { actorId: string; condicion: string; fuente: string; deImpacto?: boolean; /** CD fija para escapar si es un agarre. */ escapeCd?: number; /** Las que se van al ponerla (tragado: ya no lo agarra). */ quita?: string[]; /** Solo si ese golpe lo deja a 0 PV: queda estable y con esto (el veneno de la araña). */ siCae?: true }

/** El golpe a la espera: lo ya tirado, quién puede responder y lo que ha respondido cada uno. */
export interface EsperaRespuesta {
  /** Fecha (ms) en la que se aplica solo. */
  hasta: number;
  quienes: { actorId: string; reacciones: ReaccionVentana[]; /** Las que restan daño a un golpe, suyo o de un aliado (proteger.ts). */ protege?: { id: IdProteccion; sobre: string }[] }[];
  /** Lo que ha respondido cada uno: el id de su reacción, «nada» o «atajo» (Suerte, Protección…: atajosTirada.ts). */
  respuestas: Record<string, ReaccionVentana | 'nada' | 'atajo' | 'protege'>;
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

/** Los tipos del daño que le llega a uno (al zombi que cae por daño radiante no le vale su Undead Fortitude). */
export function tiposEn(detalle: readonly DetalleGolpe[], actorId: string): { tipos?: string[] } {
  const tipos = detalle.filter((d) => d.actorId === actorId).flatMap((d) => [...(d.impacta ? d.impacto : []), ...d.otro]).flatMap((p) => (p.n > 0 && p.tipo ? [p.tipo] : []));
  return tipos.length ? { tipos: [...new Set(tipos)] } : {};
}

/** El daño que llega a cada uno con lo que hay ahora (el atacante, lo que le devuelven). */
export function danosDe(atacanteId: string, detalle: readonly DetalleGolpe[]): { actorId: string; n: number; critico?: true; tipos?: string[] }[] {
  const m = new Map<string, number>();
  const crit = new Set<string>();
  const mas = (id: string, n: number) => { if (n > 0) m.set(id, (m.get(id) ?? 0) + n); };
  for (const d of detalle) {
    mas(d.actorId, recibe(d));
    if (esCritico(d)) crit.add(d.actorId);
    if (d.impacta) mas(atacanteId, d.devuelto ?? 0);
  }
  return [...m].map(([actorId, n]) => ({ actorId, n, ...tiposEn(detalle, actorId), ...(crit.has(actorId) ? { critico: true as const } : {}) }));
}

/** ¿Sigue siendo un crítico? Lleva `normal` (el daño que haría sin serlo) mientras lo es; lo que lo vuelve un golpe normal se lo quita. */
export const esCritico = (d: DetalleGolpe) => d.impacta && !!d.ataque && (!!d.normal || !!d.critSiempre);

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
    // Restan al daño que recibe, venga de donde venga
    case 'aguante': case 'hadozee': case 'contragolpe': return recibe(d) > 0;
  }
}

/**
 * Quién puede responder a este golpe y con qué: los personajes que reciben algo, con su reacción libre y la reacción en
 * su ficha (con espacio, si es un conjuro), y solo las que cambian el resultado. Vacío: no hace falta ventana.
 * Depende del automatismo «Reacciones» (reaccionesDe ya lo mira).
 */
export function quienesPueden(e: Estado, detalle: readonly DetalleGolpe[]): EsperaRespuesta['quienes'] {
  if (modoAutomatismo(e, 'reacciones') === 'apagado') return [];
  const propias = detalle.flatMap((d) => {
    if (!e.personajes.some((p) => p.id === d.actorId)) return [];
    const tiene = new Set([...reaccionesDe(e, d.actorId, 'te-atacan'), ...reaccionesDe(e, d.actorId, 'te-danan')].map((x) => x.def.id));
    const reacciones = REACCIONES_VENTANA.filter((r) => tiene.has(r) && sirve(e, d, r) && !nuncaReacciona(e, d.actorId, r));
    return reacciones.length ? [{ actorId: d.actorId, reacciones }] : [];
  });
  // P3: quien tiene un atajo que puede hacer fallar el golpe (Suerte, Protección para un aliado, Púas plateadas…)
  const conAtajo = e.personajes.filter((p) => !propias.some((q) => q.actorId === p.id) && detalle.some((d) => atajosContraGolpe(e, p.id, d).length > 0));
  const todos = new Map<string, EsperaRespuesta['quienes'][number]>([...propias, ...conAtajo.map((p) => ({ actorId: p.id, reacciones: [] as ReaccionVentana[] }))].map((q) => [q.actorId, q]));
  // Y quien puede quitarle daño, propio o a un aliado (Interception, Protective Field, Projected Ward…)
  for (const p of e.personajes) {
    const protege = [...new Map(detalle.flatMap((d) => proteccionesDe(e, p.id, d)).map((x) => [`${x.id}:${x.sobre}`, { id: x.id, sobre: x.sobre }])).values()].filter((x) => !nuncaReacciona(e, p.id, x.id));
    if (protege.length) todos.set(p.id, { ...(todos.get(p.id) ?? { actorId: p.id, reacciones: [] }), protege });
  }
  return [...todos.values()];
}

/** La tirada de ataque de un golpe sin la tarjeta (al prepararlo): su d20 y su bono. */
const tiradaDeGolpe = (d: DetalleGolpe): Tirada => {
  const nat = d.ataque?.nat ?? 10;
  return { id: '', fecha: 0, quien: QUIEN_DM, nombre: '', estilo: {} as Tirada['estilo'], dados: [{ tipo: 'd20', valor: nat }], modificador: (d.ataque?.total ?? nat) - nat };
};

/** La tirada de ataque contra ese objetivo en una tarjeta que espera (la n-ésima, al n-ésimo atacado). */
export function tiradaDeAtaque(z: TarjetaLanzamiento, actorId: string): Tirada | undefined {
  const n = (z.espera?.detalle ?? []).filter((d) => d.ataque).findIndex((d) => d.actorId === actorId);
  return n < 0 ? undefined : z.tiradas.filter((y) => y.tipo === 'ataque')[n]?.tirada;
}

/**
 * Los atajos de ese personaje contra el golpe a ese objetivo (atajosTirada.ts), solo los que pueden hacerlo fallar:
 * se prueba lo mejor que puede salir (el dado más alto que resta, un 1 en el d20 nuevo).
 */
export function atajosContraGolpe(e: Estado, personajeId: string, d: DetalleGolpe, t?: Tirada): Atajo[] {
  if (!d.ataque || !d.impacta || suma(d.impacto) <= 0 || !e.personajes.some((p) => p.id === d.actorId)) return [];
  const tirada = t ?? tiradaDeGolpe(d);
  const ca = d.ataque.ca;
  return atajosPara(e, personajeId, { t: tirada, de: QUIEN_DM, contra: [d.actorId], cac: !d.ataque.distancia, ...(d.atacanteId ? { atacanteId: d.atacanteId } : {}), ...(d.sinEncanto ? { sinEncanto: true as const } : {}) }).filter((a) => {
    if (nuncaReacciona(e, personajeId, a.id)) return false;
    const caras = Object.keys(a.seleccion ?? {}).map((k) => Number(k.slice(1)))[0];
    try {
      const mejor = ajustarTirada(tirada, a.ajuste(caras === 20 ? 1 : caras ?? 0));
      if (criticoDe(mejor) === 'exito') return false;
      return criticoDe(mejor) === 'pifia' || (ca !== undefined && total(mejor) < ca);
    } catch { return false; }
  });
}

/** La habilidad de su ficha que es esa reacción (para gastarla con usarReaccion). */
export function habilidadDeReaccion(e: Estado, actorId: string, r: ReaccionVentana): string | null {
  const todas = [...reaccionesDe(e, actorId, 'te-atacan'), ...reaccionesDe(e, actorId, 'te-danan')];
  return todas.find((x) => x.def.id === r)?.habilidad.id ?? null;
}

/** El golpe a ese objetivo tras su reacción (`valor`: lo que reduce Desviar). Puro. */
export function rehacer(e: Estado, d: DetalleGolpe, r: ReaccionVentana, valor = 0): DetalleGolpe {
  const x = rehecho(e, d, r, valor);
  return x.normal && x.impacta ? { ...x, normal: rehecho(e, { ...d, impacto: d.normal! }, r, valor).impacto } : x;
}

function rehecho(e: Estado, d: DetalleGolpe, r: ReaccionVentana, valor: number): DetalleGolpe {
  switch (r) {
    // La CA sube de verdad: si después cambia la tirada, se compara con la nueva
    case 'escudo': return { ...d, impacta: false, ...(d.ataque?.ca !== undefined ? { ataque: { ...d.ataque, ca: d.ataque.ca + 5 } } : {}) };
    // [5e] La mitad del daño del ataque (redondeando hacia abajo, sobre el total)
    case 'esquiva': return { ...d, impacto: repartir(d.impacto, Math.floor(suma(d.impacto) / 2)) };
    case 'desviar': return { ...d, impacto: repartir(d.impacto, Math.max(0, suma(d.impacto) - Math.max(0, valor))) };
    case 'aguante': case 'hadozee': case 'contragolpe': {
      // Primero lo del golpe (si impacta), luego lo demás
      const deImpacto = d.impacta ? Math.min(suma(d.impacto), Math.max(0, valor)) : 0;
      const resto = Math.max(0, valor) - deImpacto;
      return { ...d, impacto: d.impacta ? repartir(d.impacto, suma(d.impacto) - deImpacto) : d.impacto, otro: repartir(d.otro, Math.max(0, suma(d.otro) - resto)) };
    }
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

export const NOMBRE_REACCION: Record<ReaccionVentana, string> = {
  escudo: 'Escudo', esquiva: 'Esquiva asombrosa', desviar: 'Desviar', absorber: 'Absorber elementos', aguante: 'Aguante de piedra', hadozee: 'Esquiva hadozee', contragolpe: 'Contragolpe',
};

/** Las que restan una tirada al daño (la tira quien responde, en su navegador). */
export const RESTAN = new Set<ReaccionVentana>(['desviar', 'aguante', 'hadozee', 'contragolpe']);

/** Lo que haría la reacción, en pocas palabras, para el botón: «falla», «recibes 3 en vez de 7». */
export function vistaPrevia(e: Estado, d: DetalleGolpe, r: ReaccionVentana): string {
  if (r === 'escudo') return `CA ${d.ataque!.ca! + 5}: falla`;
  if (r === 'desviar') return 'resta 1d10 + DES + nivel';
  if (r === 'aguante') return 'resta 1d12 + CON';
  if (r === 'hadozee') return 'resta 1d6 + competencia';
  if (r === 'contragolpe') return 'resta 4d6 + mod. de conjuros';
  return `${recibe(rehacer(e, d, r))} en vez de ${recibe(d)}`;
}

/** Las filas de daño de la tarjeta con lo que hay ahora (la vida y la concentración de cada uno, las de este momento). */
export function golpesDe(e: Estado, atacanteId: string, detalle: readonly DetalleGolpe[]): GolpeObjetivo[] {
  return danosDe(atacanteId, detalle).flatMap(({ actorId, n }) => {
    const a = actorDe(e, actorId);
    if (!a) return [];
    const despues = Math.max(0, a.pvActual - Math.max(0, n - colchon(a)));
    const nombre = a.tipo === 'personaje' ? primerNombre(a.nombre) : a.nombre;
    const conc = cdPorDano(e, actorId, n - pvGuarda(a));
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
    : `${NOMBRE_REACCION[r]}${RESTAN.has(r) ? ` (−${valor})` : ''}: ${recibe(despues)} de daño en vez de ${recibe(antes)}`;
  const objetivos = t.objetivos.map((o) => (o.personajeId === actorId ? { ...o, cambios: [...o.cambios, linea] } : o));
  return { ...t, objetivos, espera: { ...w, respuestas, detalle } };
}

export type RespuestaVentana = {
  entradaId: string;
  actorId: string;
  reaccion: ReaccionVentana | 'nada' | 'protege';
  /** Lo que reduce Desviar (1d10 + DES + nivel de monje), ya tirado. */
  valor?: number;
  /** Con `reaccion: 'protege'`: cuál, a quién y, si tira, cuántos dados del Bastion of Law. */
  protege?: { id: IdProteccion; sobre: string; bastion?: number; destino?: string };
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
  if (a.reaccion === 'protege') return responderProtegiendo(e, a, x.id, x.lanzamiento);
  let r = e;
  if (a.reaccion !== 'nada') {
    if (!q.reacciones.includes(a.reaccion)) throw new Error('Esa reacción no cambia este golpe');
    const habilidadId = habilidadDeReaccion(e, a.actorId, a.reaccion);
    if (!habilidadId || !a.entrada || !a.efectoId) throw new Error('Esa reacción ya no se puede usar');
    r = usarReaccion(e, a.actorId, habilidadId, a.entrada, a.efectoId);
    // Absorber elementos deja la resistencia hasta su próximo turno (no solo para este golpe)
    const d = w.detalle.find((y) => y.actorId === a.actorId);
    const tipo = a.reaccion === 'absorber' && d ? tipoAbsorbible(e, d) : null;
    if (tipo) r = aplicarEfecto(r, [a.actorId], { ...efectoAbsorber(tipo), duracion: conTurno(efectoAbsorber(tipo).duracion, e), id: `${a.efectoId}-r` });
  }
  const tarjeta = responder(r, x.lanzamiento, a.actorId, a.reaccion, a.valor ?? 0);
  return { ...r, registro: (r.registro ?? []).map((y) => (y.id === a.entradaId ? { ...x, lanzamiento: tarjeta } : y)) };
}

/** Quien protege: gasta lo suyo, y el golpe (el suyo o el de su aliado) se rehace con lo que resta. */
function responderProtegiendo(e: Estado, a: RespuestaVentana, entradaId: string, t: TarjetaLanzamiento): Estado {
  const w = t.espera!, b = a.protege;
  const antes = w.detalle.find((d) => d.actorId === b?.sobre);
  const pr = b && antes && proteccionesDe(e, a.actorId, antes).find((y) => y.id === b.id && y.bastion === b.bastion && y.destino === b.destino);
  if (!pr || !antes) throw new Error('Esa reacción ya no se puede usar');
  if (pr.hace === 'desvia') return responderDesviando(e, a, entradaId, t, antes, pr);
  let r = pr.bastion ? gastarDadosGuarda(e, a.actorId, pr.bastion) : gastarAtajo(e, pr.uso);
  if (pr.espacio) r = pr.espacio.pacto ? gastarPacto(r, a.actorId, 1) : gastarEspacio(r, a.actorId, pr.espacio.nivel, 1);
  // El escudo arcano para lo que le quede (no se tira nada)
  const guarda = pvGuarda(e.personajes.find((p) => p.id === a.actorId));
  const valor = pr.hace === 'guarda' ? Math.min(guarda, recibe(antes)) : a.valor ?? 0;
  if (pr.hace === 'guarda') r = fijarGuarda(r, a.actorId, guarda - valor);
  const despues = conProteccion(e, antes, pr, valor);
  const asume = pr.hace === 'asume' ? recibe(antes) : 0;
  let detalle = w.detalle.map((d) => (d === antes ? despues : d));
  // «You take the damage instead»: le llega entero, sin que sus resistencias cuenten ni se pueda reducir
  if (asume) {
    const suyo = detalle.find((d) => d.actorId === a.actorId), parte: ParteGolpe = { base: asume, n: asume };
    detalle = suyo ? detalle.map((d) => (d === suyo ? { ...d, otro: [...d.otro, parte] } : d)) : [...detalle, { actorId: a.actorId, impacta: false, impacto: [], otro: [parte] }];
  }
  const quien = primerNombre(e.personajes.find((p) => p.id === a.actorId)?.nombre ?? '');
  const linea = pr.umbral ? `${pr.nombre} (${valor} en 1d6): ${despues.impacta ? 'el golpe sigue' : 'falla'}` : pr.hace === 'falla' ? `${pr.nombre}: falla` : pr.hace === 'normal' ? `${pr.nombre}${a.actorId === pr.sobre ? '' : ` de ${quien}`}: deja de ser crítico, ${recibe(despues)} de daño en vez de ${recibe(antes)}` : `${pr.nombre}${a.actorId === pr.sobre ? '' : ` de ${quien}`}${valor ? ` (−${valor})` : ''}: ${recibe(despues)} de daño en vez de ${recibe(antes)}`;
  // [TCE] Absorbing Tattoo: «you regain a number of hit points equal to half the damage you would have taken»
  const cura = curaDeProteccion(pr, recibe(antes) - recibe(despues));
  if (cura) r = curarActor(r, a.actorId, cura);
  // [XGE] Vengeful Ancestors: «the attacker takes an amount of force damage equal to the damage that your Spirit Shield prevents»
  const atacante = pr.id === 'espiritus' && rasgoDe(e.personajes.find((p) => p.id === a.actorId)!, /^vengeful ancestors$/) ? actorDe(e, w.atacanteId) : null;
  const devuelve = atacante ? ajustarDano(atacante, recibe(antes) - recibe(despues), 'fuerza', true).dano : 0;
  const lineas = cura ? [`${linea} y recupera ${cura} PV`] : devuelve ? [linea, `Vengeful Ancestors: ${devuelve} de fuerza a ${atacante!.nombre}`] : [linea];
  const objetivos = t.objetivos.map((o) => (o.personajeId === pr.sobre ? { ...o, cambios: [...o.cambios, ...lineas] } : o));
  const tarjeta: TarjetaLanzamiento = { ...t, objetivos, espera: { ...w, detalle, respuestas: { ...w.respuestas, [a.actorId]: 'protege' } } };
  r = a.entrada ? anotar(r, a.entrada) : r;
  if (devuelve) r = danarActor(r, atacante!.id, devuelve).estado;
  return { ...r, registro: (r.registro ?? []).map((y) => (y.id === entradaId && y.tipo === 'lanzamiento' ? { ...y, lanzamiento: tarjeta } : y)) };
}

/**
 * Instinctive Charm: gasta lo suyo y, si quien ataca falla su salvación, el golpe deja de ir contra él y va contra el otro con la
 * misma tirada. Si al otro le toca reaccionar (es un personaje con Escudo), la tarjeta le espera a él también. Puro.
 */
function responderDesviando(e: Estado, a: RespuestaVentana, entradaId: string, t: TarjetaLanzamiento, antes: DetalleGolpe, pr: Proteccion): Estado {
  const w = t.espera!, x = antes.desvio!, malo = actorDe(e, w.atacanteId)?.nombre ?? 'Quien ataca';
  const respuestas = { ...w.respuestas, [a.actorId]: 'protege' as const };
  let r = gastarAtajo(e, pr.uso);
  if (a.entrada) r = anotar(r, a.entrada);
  const supera = total(x.salva) >= (pr.cd ?? x.cd);
  let objetivos = t.objetivos, espera: EsperaRespuesta = { ...w, respuestas };
  const dice = (id: string, ...l: string[]) => {
    objetivos = objetivos.some((o) => o.personajeId === id) ? objetivos.map((o) => (o.personajeId === id ? { ...o, cambios: [...o.cambios, ...l] } : o))
      : [...objetivos, { personajeId: id, nombre: nombreCorto(e, id), cambios: l }];
  };
  if (supera) {
    dice(pr.sobre, `${pr.nombre}: ${malo} supera la salvación`);
    if (pr.ciega) r = aplicarEfecto(r, [a.actorId], efectoResiste(w.atacanteId, malo));
  } else {
    const nuevo = x.destinos?.find((y) => y.actorId === pr.destino);
    // Sin mapa, o con varias a la misma distancia (2014, elige quien ataca), no se sabe a quién: se dice
    const mano = nuevo ? '' : x.destinos?.length ? `; elige el Máster entre ${x.destinos.map((y) => nombreCorto(e, y.actorId)).join(' y ')}` : x.destinos ? '' : '; si hay otra criatura a su alcance, va contra ella: a mano';
    dice(pr.sobre, `${pr.nombre}: ${malo} falla la salvación y ${nuevo ? `ataca a ${nombreCorto(e, nuevo.actorId)}` : `no te da${mano}${mano ? `, con un ${antes.ataque?.total}` : ''}`}`);
    let detalle = w.detalle.map((d) => (d === antes ? conProteccion(e, d, pr) : d));
    if (nuevo) {
      detalle = [...detalle, nuevo];
      dice(nuevo.actorId, `${pr.nombre} de ${nombreCorto(e, a.actorId)}: recibe el ataque y ${nuevo.impacta ? `impacta (${recibe(nuevo)} de daño)` : 'falla'}`, ...(nuevo.impacta && x.mas ? ['Lo demás que hace al impactar, a mano'] : []));
      const otros = quienesPueden(r, [nuevo]).filter((q) => !respuestas[q.actorId]);
      const quienes = [...w.quienes.map((q) => { const o = otros.find((y) => y.actorId === q.actorId); return o ? { ...q, reacciones: [...new Set([...q.reacciones, ...o.reacciones])], ...(q.protege || o.protege ? { protege: [...(q.protege ?? []), ...(o.protege ?? [])] } : {}) } : q; }),
        ...otros.filter((o) => !w.quienes.some((q) => q.actorId === o.actorId))];
      espera = { ...espera, quienes, ...(otros.length && a.entrada ? { hasta: Math.max(w.hasta, a.entrada.fecha + ESPERA_MS) } : {}) };
    }
    espera = { ...espera, detalle };
  }
  return { ...r, registro: (r.registro ?? []).map((y) => (y.id === entradaId && y.tipo === 'lanzamiento' ? { ...y, lanzamiento: { ...t, objetivos, espera } } : y)) };
}

const nombreCorto = (e: Estado, id: string) => { const x = actorDe(e, id); return x?.tipo === 'personaje' ? primerNombre(x.nombre) : x?.nombre ?? 'otro'; };

export type Automatica = { con: 'reaccion'; r: ReaccionVentana } | { con: 'protege'; pr: Proteccion } | { con: 'atajo'; a: Atajo; d: DetalleGolpe; t: Tirada };

/**
 * Lo que ese personaje ha dejado en «sola» y cambia este golpe: lo primero, lo que lo hace fallar sin tirar nada; luego,
 * lo que menos daño deja; por último, lo que tira dados. La usa sola el navegador del Máster. Del Bastion of Law, todos los dados.
 */
export function automaticaDe(e: Estado, t: TarjetaLanzamiento, actorId: string): Automatica | null {
  const w = t.espera, p = e.personajes.find((x) => x.id === actorId), q = w?.quienes.find((x) => x.actorId === actorId);
  if (!w || !p || !q || w.respuestas[actorId] || !Object.values(p.reacciones ?? {}).includes('sola')) return null;
  const sola = (id: string) => modoReaccion(p, id) === 'sola';
  const mio = w.detalle.find((d) => d.actorId === actorId);
  const l: { nota: number; x: Automatica }[] = [];
  if (mio) for (const r of q.reacciones) if (sola(r) && sirve(e, mio, r) && habilidadDeReaccion(e, actorId, r)) {
    l.push({ nota: RESTAN.has(r) ? recibe(mio) : recibe(rehacer(e, mio, r)), x: { con: 'reaccion', r } });
  }
  for (const d of w.detalle) {
    for (const pr of proteccionesDe(e, actorId, d)) if (sola(pr.id) && pr.hace !== 'desvia') l.push({ nota: pr.hace === 'asume' || pr.dados ? recibe(d) - (pr.bastion ?? 0) / 10 : recibe(conProteccion(e, d, pr, pr.fijo ?? pvGuarda(p))), x: { con: 'protege', pr } });
    const tirada = tiradaDeAtaque(t, d.actorId);
    if (tirada) for (const a of atajosContraGolpe(e, actorId, d, tirada)) if (sola(a.id)) l.push({ nota: recibe(d) + (a.seleccion ? 1 : -recibe(d)), x: { con: 'atajo', a, d, t: tirada } });
  }
  return l.sort((a, b) => a.nota - b.nota)[0]?.x ?? null;
}

/** ¿Ya han respondido todos los que podían? Entonces se aplica sin esperar al tiempo. */
export const todosRespondieron = (w: EsperaRespuesta) => w.quienes.every((q) => !!w.respuestas[q.actorId]);

/** ¿Toca aplicarla ya (todos han respondido o se acabó el tiempo)? */
export const tocaResolver = (w: EsperaRespuesta, ahora: number) => !w.alMaster && (todosRespondieron(w) || ahora >= w.hasta);

/** Quien ha usado un atajo en el golpe que espera (Suerte, Palabras cortantes) ya ha respondido. Puro. */
export function yaRespondio(e: Estado, entradaId: string, actorId: string): Estado {
  return {
    ...e,
    registro: (e.registro ?? []).map((y) => {
      const w = y.tipo === 'lanzamiento' ? y.lanzamiento.espera : undefined;
      if (y.id !== entradaId || y.tipo !== 'lanzamiento' || !w || w.respuestas[actorId] || !w.quienes.some((q) => q.actorId === actorId)) return y;
      return { ...y, lanzamiento: { ...y.lanzamiento, espera: { ...w, respuestas: { ...w.respuestas, [actorId]: 'atajo' as const } } } };
    }),
  };
}

/** Añade una línea a lo que le ha pasado a un objetivo de la tarjeta («Indomable: 9 → 17»). Puro. */
export function notaEnObjetivo(e: Estado, entradaId: string, actorId: string, nota: string): Estado {
  return {
    ...e,
    registro: (e.registro ?? []).map((y) => (y.id === entradaId && y.tipo === 'lanzamiento'
      ? { ...y, lanzamiento: { ...y.lanzamiento, objetivos: y.lanzamiento.objetivos.map((o) => (o.personajeId === actorId ? { ...o, cambios: [nota, ...o.cambios] } : o)) } }
      : y)),
  };
}

// ── Absorber elementos ante una salvación pendiente (salvacionesPendientes.ts) ──

/** [5e] Absorber elementos: resistencia a ese tipo hasta el inicio de su próximo turno. */
export const efectoAbsorber = (tipo: string): PlantillaEfecto => ({
  nombre: `Absorber elementos (${TIPOS_DANO.find((x) => tipoDano(x) === tipoDano(tipo)) ?? tipo})`, duracion: { tipo: 'turno', momento: 'inicio' }, modificadores: [{ objetivo: 'resistencia', texto: tipo }],
});

/** Lo que llega de una rama con resistencia a ese tipo. */
function absorberRama(e: Estado, actorId: string, c: Consecuencia | undefined, tipo: string): Consecuencia | undefined {
  const a = actorDe(e, actorId);
  if (!c?.partes || !a) return c;
  const con = { ...a, resistencias: [...a.resistencias, tipo] };
  return { ...c, dano: c.partes.reduce((n, p) => n + (p.tipo === tipo ? ajustarDano(con, p.base, p.tipo, true) : ajustarDano(a, p.base, p.tipo, true)).dano, 0) };
}

/** El tipo que Absorber elementos rebajaría en esta salvación pendiente (el de más daño si falla), o null. */
export function tipoAbsorbibleSalvacion(e: Estado, actorId: string, p: PendienteObjetivo): string | null {
  if (p.tipo !== 'salvacion' || !p.falla?.partes) return null;
  const tipos = [...new Set(p.falla.partes.filter((x) => x.base > 0 && x.tipo && TIPOS_ABSORBER.includes(tipoDano(x.tipo)!)).map((x) => x.tipo!))];
  return tipos.find((t) => (absorberRama(e, actorId, p.falla, t)?.dano ?? 0) < (p.falla!.dano ?? 0)) ?? null;
}

/** ¿Puede usar Absorber elementos ante esta salvación? (Tiene el conjuro, reacción, espacio, y rebaja algo.) */
export function puedeAbsorberSalvacion(e: Estado, actorId: string, p: PendienteObjetivo): string | null {
  if (!tipoAbsorbibleSalvacion(e, actorId, p)) return null;
  return reaccionesDe(e, actorId, 'te-danan').find((x) => x.def.id === 'absorber')?.habilidad.id ?? null;
}

/**
 * Usa Absorber elementos ante su salvación pendiente: gasta la reacción y el espacio (usarReaccion), le pone la
 * resistencia y rehace las dos ramas con ella. Luego la salvación se tira como siempre.
 */
export function absorberEnSalvacion(e: Estado, entradaId: string, actorId: string, entrada: EntradaRegistro, efectoId: string): Estado {
  const x = (e.registro ?? []).find((y) => y.id === entradaId);
  const o = x?.tipo === 'lanzamiento' ? x.lanzamiento.objetivos.find((y) => y.personajeId === actorId) : undefined;
  const p = o?.pendiente;
  if (!x || x.tipo !== 'lanzamiento' || !p || p.tipo !== 'salvacion') throw new Error('Esa salvación ya está tirada');
  const tipo = tipoAbsorbibleSalvacion(e, actorId, p);
  const habilidadId = puedeAbsorberSalvacion(e, actorId, p);
  if (!tipo || !habilidadId) throw new Error('Absorber elementos no cambia esta salvación');
  let r = usarReaccion(e, actorId, habilidadId, entrada, efectoId);
  r = aplicarEfecto(r, [actorId], { ...efectoAbsorber(tipo), duracion: conTurno(efectoAbsorber(tipo).duracion, e), id: `${efectoId}-r` });
  const nuevo: PendienteObjetivo = { ...p, falla: absorberRama(e, actorId, p.falla, tipo), supera: absorberRama(e, actorId, p.supera, tipo) };
  return {
    ...r,
    registro: (r.registro ?? []).map((y) => (y.id === entradaId && y.tipo === 'lanzamiento'
      ? { ...y, lanzamiento: { ...y.lanzamiento, objetivos: y.lanzamiento.objetivos.map((z) => (z.personajeId === actorId ? { ...z, pendiente: nuevo, cambios: [...z.cambios, `Absorber elementos (${tipo})`] } : z)) } }
      : y)),
  };
}
