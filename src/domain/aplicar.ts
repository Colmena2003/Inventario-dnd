// Aplicar desde el registro (docs/vtt/ANALISIS.md, A3.5). Una tirada de daño o de curación del registro se aplica a
// los objetivos que se elijan, entera, a la mitad o al doble, y con su tipo de daño (cuentan las resistencias,
// inmunidades y vulnerabilidades de cada uno). Lo aplica el DM; un jugador lo propone y el DM lo confirma o lo descarta.
// Cada aplicación queda en el registro con lo que le ha pasado a cada uno (PV antes y después), y la última se puede
// deshacer mientras nadie haya vuelto a tocar a esos objetivos.

import { ataqueFormaMagico } from './formaSalvaje';
import type { SalvacionObjetivo } from './salvaciones';
import { edicionDeActor } from './ediciones';
import { fijarGuarda, pvGuarda } from './guardas';
import { absorbe, actorDe, ajustarDano, cambiarCondicionesActor, curarActor, danarActor, fijarPvActor, instancia, tipoDano } from './actor';
import { MAX_PARTES } from './dados';
import type { EntradaRegistro, Estado, Objeto, ObjetivoAplicado, ParteAplicada } from './tipos';
import { anotar } from './registro';
import { sumarCombate } from './records';
import { igualDatos } from './igual';
import { reaccionarPv } from './automatizacion';
import { resistenciasIgnoradas } from './pasivasDote';

export type Aplicacion = Extract<EntradaRegistro, { tipo: 'aplicacion' }>;

/** Lo que se pide aplicar: a quién y cuánto a cada uno (la mitad a quien supera la salvación, por ejemplo). */
export interface PeticionAplicacion {
  tiradaId?: string;
  /** Quién hizo la tirada: se le cuenta el daño hecho, lo curado y los abatidos (records.ts). */
  de?: string;
  respondeA?: string;
  cura?: boolean;
  tipoDano?: string;
  /** Con `partes`, el daño de cada tipo por separado (su suma es `cantidad`); manda sobre `tipoDano`. */
  objetivos: { id: string; cantidad: number; partes?: ParteAplicada[]; salvacion?: SalvacionObjetivo }[];
}

/** El tipo de daño que dice el motivo de una tirada («Espada larga · daño cortante», «Bola de fuego · daño fuego»). */
export function tipoDanoDeMotivo(motivo?: string): string | undefined {
  const m = motivo?.match(/·\s*da[ñn]o\s+([^·(]+)/i);
  return m ? tipoDano(m[1].trim()) : undefined;
}

export const MAX_APLICAR = 9999;

export function validarPeticion(p: PeticionAplicacion): string | null {
  if (!p.objetivos.length) return 'Elige a quién se aplica';
  if (p.objetivos.some((o) => !Number.isInteger(o.cantidad) || o.cantidad < 0 || o.cantidad > MAX_APLICAR)) return 'La cantidad tiene que ser un número entero';
  if (new Set(p.objetivos.map((o) => o.id)).size !== p.objetivos.length) return 'Un objetivo está repetido';
  for (const o of p.objetivos) {
    const s = o.salvacion;
    if (s !== undefined && (!s || typeof s !== 'object' || !['fue', 'des', 'con', 'int', 'sab', 'car'].includes(s.car) || !Number.isInteger(s.cd)
      || !Number.isInteger(s.total) || typeof s.supera !== 'boolean' || s.supera !== s.total >= s.cd)) return 'La salvación no vale';
    if (o.partes === undefined) continue;
    if (p.cura || !Array.isArray(o.partes) || !o.partes.length || o.partes.length > MAX_PARTES) return 'El daño por tipos no vale';
    if (o.partes.some((x) => !Number.isInteger(x.cantidad) || x.cantidad < 0 || x.cantidad > MAX_APLICAR || (x.tipoDano !== undefined && (typeof x.tipoDano !== 'string' || x.tipoDano.length > 40)))) return 'El daño de cada tipo tiene que ser un número entero';
    if (o.partes.reduce((s, x) => s + x.cantidad, 0) !== o.cantidad) return 'El daño de cada tipo no suma el total';
  }
  return null;
}

/** Solo lo que se pide de cada tipo (sin lo que entró): lo que se guarda en una propuesta. */
const partesPedidas = (ps?: ParteAplicada[]) => ps?.map((x) => ({ ...(x.tipoDano ? { tipoDano: x.tipoDano } : {}), cantidad: x.cantidad }));

/** Un arma (u objeto) mágica con su magia activa: con bonos o rareza mágica, y sintonizada si lo pide. */
const armaMagica = (o: Objeto) =>
  (!o.requiereSintonizacion || !!o.sintonizado) && (o.rareza !== 'común' || !!o.bonoMagico || !!o.danosExtra?.length || !!o.requiereSintonizacion);

/**
 * [5e] ¿Es mágico el daño de esta entrada del registro? El de un conjuro o el de un arma mágica lo es, y atraviesa las
 * resistencias «de ataques no mágicos». Se mira la entrada de la que sale la tirada y, si responde a otra (el daño que
 * sigue a un ataque, el efecto de un conjuro), esa.
 */
export function danoMagico(e: Estado, entradaId?: string, vueltas = 0): boolean {
  if (!entradaId || vueltas > 5) return false;
  const x = (e.registro ?? []).find((r) => r.id === entradaId);
  if (!x) return false;
  if (x.tipo === 'lanzamiento') return x.lanzamiento.equipo !== true;
  if (x.tipo !== 'tirada') return false;
  const id = x.ataque?.objetoId ?? x.objetoId;
  const o = id ? e.objetos.find((y) => y.id === id) : undefined;
  // Los ataques de la forma salvaje: mágicos con Primal Strike (Luna 2014, nivel 6) o si el de la bestia lo es
  const pj = x.ataque ? e.personajes.find((p) => p.id === x.ataque!.personajeId) : undefined;
  return (!!o && armaMagica(o)) || ataqueFormaMagico(pj, id) || danoMagico(e, x.respondeA, vueltas + 1);
}

/** ¿Lo hace un conjuro? (la resistencia al daño de los conjuros: ni un arma mágica ni un rasgo lo son). */
export function danoDeConjuro(e: Estado, entradaId?: string, vueltas = 0): boolean {
  if (!entradaId || vueltas > 5) return false;
  const x = (e.registro ?? []).find((r) => r.id === entradaId);
  return x?.tipo === 'lanzamiento' ? !x.lanzamiento.rasgo : x?.tipo === 'tirada' && danoDeConjuro(e, x.respondeA, vueltas + 1);
}

/** Los tipos cuya resistencia ignora ese daño por las dotes de quien lo hace (Elemental Adept, Poisoner…). */
export function danoIgnora(e: Estado, entradaId?: string): string[] {
  const lista = e.registro ?? [];
  let quien: string | undefined, conjuro: string | undefined;
  for (let id = entradaId, vueltas = 0; id && vueltas <= 5; vueltas++) {
    const x = lista.find((r) => r.id === id);
    if (x?.tipo === 'lanzamiento') { quien ??= x.quien; if (!x.lanzamiento.rasgo) conjuro = x.lanzamiento.nombre; break; }
    if (x?.tipo !== 'tirada') break;
    quien ??= x.tirada.quien;
    id = x.respondeA;
  }
  const p = quien && e.personajes.find((y) => y.id === quien);
  return p ? resistenciasIgnoradas(p, conjuro) : [];
}

/** [5e] Un arma plateada también atraviesa las resistencias que excluyen ataques no plateados. */
export function danoPlateado(e: Estado, entradaId?: string, vueltas = 0): boolean {
  if (!entradaId || vueltas > 5) return false;
  const x = (e.registro ?? []).find((r) => r.id === entradaId);
  if (!x || x.tipo !== 'tirada') return false;
  const id = x.ataque?.objetoId ?? x.objetoId;
  const o = id ? e.objetos.find((y) => y.id === id) : undefined;
  return !!o?.propiedades?.includes('plateada') || danoPlateado(e, x.respondeA, vueltas + 1);
}

/**
 * El daño de varios tipos que de verdad recibe [5e]: las defensas de cada tipo solo tocan a su parte (resistente al
 * relámpago: 10 perforante + 8 relámpago son 10 + 4).
 */
export function ajustarPartes(e: Estado, id: string, partes: ParteAplicada[], magico = false, plateado = false, conjuro = false, ignora: readonly string[] = []): { hecho: number; partes: ParteAplicada[] } | null {
  const a = actorDe(e, id);
  if (!a) return null;
  const r = partes.map((x) => {
    const d = ajustarDano(a, x.cantidad, x.tipoDano, magico, plateado, conjuro, ignora);
    return { ...(x.tipoDano ? { tipoDano: x.tipoDano } : {}), cantidad: x.cantidad, hecho: d.dano, ...(d.defensa ? { defensa: d.defensa } : {}) };
  });
  return { hecho: r.reduce((s, x) => s + x.hecho, 0), partes: r };
}

/** El ataque del que sale ese daño, si alguien ha respondido a él quitándose daño. */
function ataqueConReaccion(e: Estado, entradaId?: string) {
  const lista = e.registro ?? [];
  let x = lista.find((r) => r.id === entradaId);
  for (let k = 0; k < 5 && x?.tipo === 'tirada' && !x.menosDano && x.respondeA; k++) { const de = x.respondeA; x = lista.find((r) => r.id === de); }
  return x?.tipo === 'tirada' ? x : undefined;
}
/** Lo que su reacción le quitará a ese daño al aplicarlo, para decirlo junto al botón: que nadie lo parta dos veces. */
export function avisoReaccion(e: Estado, objetivos: readonly string[] = [], entradaId?: string): string {
  const m = objetivos.map((id) => ataqueConReaccion(e, entradaId)?.menosDano?.[id]).find(Boolean);
  return !m ? '' : m.mitad ? 'su reacción: entra la mitad' : `su reacción: entran ${m.resta} menos`;
}

/**
 * Lo que le entra a ese objetivo tras la reacción con la que ha respondido al ataque (`menosDano`): la mitad, hacia abajo, o un
 * número menos. El número se quita una vez; la mitad vale para todo el daño del ataque.
 */
function conReaccion(e: Estado, id: string, hecho: number, entradaId?: string): number {
  const lista = e.registro ?? [], x = ataqueConReaccion(e, entradaId), m = x?.menosDano?.[id];
  if (!x || !m) return hecho;
  const ataque = x.id, suyas = new Set([ataque, ...lista.filter((r) => r.tipo === 'tirada' && r.respondeA === ataque).map((r) => r.id)]);
  const ya = !!m.resta && lista.some((r) => r.tipo === 'aplicacion' && r.estado === 'hecha' && !!r.respondeA && suyas.has(r.respondeA) && r.objetivos.some((o) => o.id === id));
  const queda = Math.max(0, hecho - (ya ? 0 : m.resta ?? 0));
  return m.mitad ? Math.floor(queda / 2) : queda;
}

/** ¿Sale este daño de un ataque cuerpo a cuerpo hecho sin intención de matar (pasivas.ts)? Como el mágico, se mira hacia atrás. */
/** ¿Es el daño de un crítico? (la tirada de daño lo lleva marcado: `danoCritico`). */
function danoCriticoDe(e: Estado, tiradaId?: string): boolean {
  const x = tiradaId ? (e.registro ?? []).find((r) => r.id === tiradaId) : undefined;
  return x?.tipo === 'tirada' && !!x.tirada.danoCritico;
}

export function golpeNoLetal(e: Estado, entradaId?: string, vueltas = 0): boolean {
  if (!entradaId || vueltas > 5) return false;
  const x = (e.registro ?? []).find((r) => r.id === entradaId);
  return x?.tipo === 'tirada' && (!!x.noLetal || golpeNoLetal(e, x.respondeA, vueltas + 1));
}

/**
 * [5e] Dejar a 0 PV cuerpo a cuerpo a una criatura sin matarla. 2014: queda inconsciente y estable. 2024: se queda con
 * 1 PV e inconsciente. A los personajes no les hace falta: a 0 PV ya caen inconscientes.
 */
function noquear(e: Estado, id: string): Estado {
  const r = edicionDeActor(e, id) === '2024' ? fijarPvActor(e, id, 1, 0) : e;
  return cambiarCondicionesActor(r, id, { anadir: ['Inconsciente'] });
}

/** Lo que se verá antes de aplicarlo: cuánto le entra a cada uno con sus defensas. */
export function previa(e: Estado, id: string, cantidad: number, o: { cura?: boolean; tipoDano?: string; partes?: ParteAplicada[]; respondeA?: string }): { hecho: number; defensa: ObjetivoAplicado['defensa'] | null; partes?: ParteAplicada[] } | null {
  const a = actorDe(e, id);
  if (!a) return null;
  if (o.cura) return { hecho: Math.max(0, Math.min(cantidad, a.pvMax - a.pvActual)), defensa: null };
  const magico = danoMagico(e, o.respondeA);
  const plateado = danoPlateado(e, o.respondeA);
  const ignora = danoIgnora(e, o.respondeA);
  if (o.partes?.length) { const x = ajustarPartes(e, id, o.partes, magico, plateado, danoDeConjuro(e, o.respondeA), ignora); return x && { hecho: conReaccion(e, id, x.hecho, o.respondeA), defensa: null, partes: x.partes }; }
  const r = ajustarDano(a, cantidad, o.tipoDano, magico, plateado, danoDeConjuro(e, o.respondeA), ignora);
  return { hecho: conReaccion(e, id, r.dano, o.respondeA), defensa: r.defensa };
}

const objetivosDe = (e: Estado, p: PeticionAplicacion): ObjetivoAplicado[] => p.objetivos.map((o) => {
  const a = actorDe(e, o.id);
  return { id: o.id, nombre: a?.nombre ?? '¿?', cantidad: o.cantidad, ...(o.partes?.length && !p.cura ? { partes: partesPedidas(o.partes) } : {}), ...(o.salvacion && !p.cura ? { salvacion: o.salvacion } : {}), ...(instancia(e, o.id)?.oculta ? { oculto: true } : {}) };
});

/** La propuesta de un jugador: queda en el registro esperando al DM. */
export function proponer(e: Estado, entrada: Omit<Aplicacion, 'objetivos' | 'estado'>, p: PeticionAplicacion): Estado {
  return anotar(e, { ...entrada, ...sinVacios(p), estado: 'propuesta', objetivos: objetivosDe(e, p) } as Aplicacion);
}

const sinVacios = (p: PeticionAplicacion) => ({
  ...(p.tiradaId ? { tiradaId: p.tiradaId } : {}), ...(p.de ? { de: p.de } : {}), ...(p.respondeA ? { respondeA: p.respondeA } : {}),
  ...(p.cura ? { cura: true } : {}), ...(p.tipoDano ? { tipoDano: p.tipoDano } : {}),
});

const buscar = (e: Estado, id: string) => (e.registro ?? []).find((x): x is Aplicacion => x.id === id && x.tipo === 'aplicacion');

/** Cambia una aplicación del registro sin moverla de sitio. */
const reemplazar = (e: Estado, nueva: Aplicacion): Estado => ({ ...e, registro: (e.registro ?? []).map((x) => (x.id === nueva.id ? nueva : x)) });

/**
 * Aplica el daño o la curación y lo anota con lo que le ha pasado a cada uno. Si `entrada.id` es una propuesta, la
 * confirma (con lo que propuso el jugador, salvo que venga otra petición); si ya está hecha, no la repite.
 */
export function aplicar(e: Estado, entrada: Omit<Aplicacion, 'objetivos' | 'estado'>, p?: PeticionAplicacion): Estado {
  const antes = buscar(e, entrada.id);
  if (antes && antes.estado !== 'propuesta') {
    if (antes.estado === 'hecha') return e;
    throw new Error(antes.estado === 'descartada' ? 'Esa propuesta ya se ha descartado' : 'Esa aplicación ya se ha deshecho');
  }
  const pet: PeticionAplicacion = p ?? (antes ? { ...antes, objetivos: antes.objetivos.map((o) => ({ id: o.id, cantidad: o.cantidad, ...(o.partes ? { partes: o.partes } : {}), ...(o.salvacion ? { salvacion: o.salvacion } : {}) })) } : { objetivos: [] });
  // El daño de un conjuro o de un arma mágica es mágico (se mira de qué entrada sale la tirada)
  const magico = danoMagico(e, pet.respondeA ?? entrada.respondeA);
  const plateado = danoPlateado(e, pet.respondeA ?? entrada.respondeA);
  const conjuro = danoDeConjuro(e, pet.respondeA ?? entrada.respondeA);
  const ignora = danoIgnora(e, pet.respondeA ?? entrada.respondeA);
  const noLetal = !pet.cura && golpeNoLetal(e, pet.respondeA ?? entrada.respondeA);
  // [5e] Un crítico a quien está a 0 PV son dos fallos de salvación de muerte: lo dice la tirada de daño
  const critico = !pet.cura && danoCriticoDe(e, pet.tiradaId ?? entrada.tiradaId);
  let r = e;
  const objetivos: ObjetivoAplicado[] = [];
  for (const o of objetivosDe(e, pet)) {
    const a = actorDe(r, o.id);
    if (!a) continue; // ya no está: se salta
    const pv0 = a.pvActual, t0 = a.pvTemporales, g0 = pvGuarda(a);
    let defensa: ObjetivoAplicado['defensa'] | null = null;
    let partes: ParteAplicada[] | undefined;
    if (pet.cura) r = curarActor(r, o.id, o.cantidad);
    else if (o.partes?.length) {
      // Varios tipos: cada uno con sus defensas, y el golpe entra de una vez (una sola salvación de concentración)
      const x = ajustarPartes(r, o.id, o.partes, magico, plateado, conjuro, ignora)!;
      const cura = absorbe(r, o.id, o.partes.map((y) => ({ tipo: y.tipoDano, n: y.cantidad })));
      r = danarActor(r, o.id, conReaccion(e, o.id, x.hecho, pet.respondeA ?? entrada.respondeA), { critico, tipos: x.partes.filter((y) => y.hecho).map((y) => y.tipoDano) }).estado;
      if (cura) r = curarActor(r, o.id, cura.n);
      partes = x.partes;
    } else {
      const d = danarActor(r, o.id, o.cantidad, { tipo: pet.tipoDano, magico, plateado, conjuro, ignora, critico });
      // Ha respondido con una reacción que le quita daño: entra lo que queda, con su defensa ya contada
      const queda = conReaccion(e, o.id, d.dano, pet.respondeA ?? entrada.respondeA);
      r = queda === d.dano ? d.estado : danarActor(r, o.id, queda, { critico, tipos: queda ? [pet.tipoDano] : [] }).estado;
      defensa = d.defensa;
    }
    const noqueado = noLetal && pv0 > 0 && !!instancia(r, o.id) && actorDe(r, o.id)!.pvActual <= 0;
    const golpe = actorDe(r, o.id)!;
    if (noqueado) r = noquear(r, o.id);
    const b = actorDe(r, o.id)!, g1 = pvGuarda(b);
    const hecho = pet.cura ? b.pvActual - pv0 : (pv0 + t0) - (golpe.pvActual + golpe.pvTemporales);
    // m1 tal como queda tras la reacción a los PV (curarse a 0 PV reinicia las salvaciones de muerte): si no, al deshacer
    // la curación no se recuperaban las que tenía
    const m0 = e.personajes.find((p) => p.id === o.id)?.muerte, m1 = reaccionarPv(e, r).personajes.find((p) => p.id === o.id)?.muerte;
    const muerte = !igualDatos(m0 ?? null, m1 ?? null) ? { muerte: [m0 ?? null, m1 ?? null] as ObjetivoAplicado['muerte'] } : {};
    objetivos.push({ ...o, hecho: Math.max(0, hecho), ...(defensa ? { defensa } : {}), ...(partes ? { partes } : {}), pv: [pv0, b.pvActual], temp: [t0, b.pvTemporales], ...(g0 !== g1 ? { guarda: [g0, g1] as [number, number] } : {}), ...(noqueado ? { noqueado: true as const } : {}), ...muerte });
  }
  if (!objetivos.length) throw new Error('Ninguno de esos objetivos sigue en la campaña');
  const hecha: Aplicacion = { ...(antes ?? entrada), ...sinVacios(pet), estado: 'hecha', objetivos } as Aplicacion;
  r = { ...r, records: recordsDe(r.records, r, hecha, 1) };
  return antes ? reemplazar(r, hecha) : anotar(r, hecha);
}

/** La última aplicación hecha (la única que se puede deshacer). */
export const ultimaHecha = (e: Estado) => (e.registro ?? []).find((x): x is Aplicacion => x.tipo === 'aplicacion' && x.estado === 'hecha');

/** Deshace la última aplicación: cada objetivo vuelve a sus PV de antes, si nadie lo ha tocado desde entonces. */
export function deshacer(e: Estado, id: string): Estado {
  const ap = buscar(e, id);
  if (!ap || ap.estado !== 'hecha') throw new Error('Esa aplicación ya no se puede deshacer');
  if (ultimaHecha(e)?.id !== id) throw new Error('Solo se puede deshacer la última aplicación');
  let r = e;
  for (const o of ap.objetivos) {
    if (!o.pv || !o.temp) continue;
    const a = actorDe(r, o.id);
    if (!a) continue;
    if (a.pvActual !== o.pv[1] || a.pvTemporales !== o.temp[1]) throw new Error(`Los PV de ${o.nombre} han cambiado desde entonces: deshazlo a mano`);
    r = fijarPvActor(r, o.id, o.pv[0], o.temp[0]);
    if (o.guarda) r = fijarGuarda(r, o.id, o.guarda[0]);
    if (o.noqueado) r = cambiarCondicionesActor(r, o.id, { quitar: ['Inconsciente'] });
    // Las salvaciones de muerte que sumó el golpe (si nadie las ha tocado después)
    if (o.muerte) {
      const [m0, m1] = o.muerte;
      const ahora = r.personajes.find((p) => p.id === o.id)?.muerte ?? null;
      if (!igualDatos(ahora, m1)) throw new Error(`Las salvaciones de muerte de ${o.nombre} han cambiado desde entonces: deshazlo a mano`);
      r = { ...r, personajes: r.personajes.map((p) => { if (p.id !== o.id) return p; const { muerte: _m, ...x } = p; return m0 ? { ...x, muerte: m0 } : x; }) };
    }
  }
  return reemplazar({ ...r, records: recordsDe(r.records, e, ap, -1) }, { ...ap, estado: 'deshecha' });
}

/** Los récords de combate de una aplicación (signo −1: al deshacerla). */
function recordsDe(rec: Estado['records'], e: Estado, ap: Aplicacion, signo: 1 | -1): Estado['records'] {
  let r = rec;
  const suma = ap.objetivos.reduce((s, o) => s + (o.hecho ?? 0), 0);
  r = sumarCombate(r, ap.de, ap.cura ? 'curado' : 'hecho', signo * suma);
  if (ap.cura) return r;
  const esPj = (id: string) => e.personajes.some((p) => p.id === id);
  const abatidos = ap.objetivos.filter((o) => !esPj(o.id) && o.pv && o.pv[0] > 0 && o.pv[1] <= 0).length;
  r = sumarCombate(r, ap.de, 'abatidos', signo * abatidos);
  for (const o of ap.objetivos) if (esPj(o.id)) r = sumarCombate(r, o.id, 'recibido', signo * (o.hecho ?? 0));
  return r;
}

/** Descarta una propuesta. */
export function descartar(e: Estado, id: string): Estado {
  const ap = buscar(e, id);
  if (!ap || ap.estado !== 'propuesta') throw new Error('Esa propuesta ya no está pendiente');
  return reemplazar(e, { ...ap, estado: 'descartada' });
}

/** Las aplicaciones de una tirada (para enseñar en su tarjeta que ya se ha aplicado). */
export const aplicacionesDe = (e: Estado, tiradaId: string) =>
  (e.registro ?? []).filter((x): x is Aplicacion => x.tipo === 'aplicacion' && x.tiradaId === tiradaId && (x.estado === 'hecha' || x.estado === 'propuesta'));
