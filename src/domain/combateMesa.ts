// El combate en el tablero (B4, docs/archivo/PC1-MESA.md, M-4). El motor ya existe (iniciativa.ts, turnos.ts,
// porTurno.ts, economia.ts): esto solo junta lo que la Mesa necesita para enseñarlo sobre el mapa.
//   · «Añadir al combate» lo que hay seleccionado: de fichas a actores, sin repetir y sin los que ya están en el orden;
//   · dónde está la ficha de quien actúa, para que la cámara la siga o se centre al hacer clic en su retrato;
//   · quién resuelve cada cosa que queda pendiente en el turno (el Máster todo; el jugador, lo de sus personajes);
//   · la guarida, que actúa en la iniciativa 20 y pierde los empates (se ve sola si una criatura del orden tiene
//     acciones de guarida en su bloque), y el temporizador opcional del turno.
// Puro.

import { plantillaDe } from './plantilla';
import { actorDe, instancia } from './actor';
import { ABREV_CAR } from './catalogo';
import { casillasDe, fichaALaVista, fichaDeActor, fichasDe } from './fichas';
import { afiliacionDe } from './hudMesa';
import { siguienteTurno } from './iniciativa';
import { pendientesTurno, type Pendiente } from './turnos';
import type { Estado, PuestoIniciativa } from './tipos';

// ── Añadir al combate ────────────────────────────────────────────

/**
 * De las fichas elegidas, los actores que pueden entrar en el combate (`nuevos`) y los que ya estaban (`yaEstan`), en
 * el orden en que se eligieron y sin repetir (un actor puede tener ficha en dos escenas). Las criaturas a 0 PV no entran
 * (`caidas`); un personaje caído, sí: tira sus salvaciones de muerte en su turno.
 */
export function actoresParaCombate(e: Estado, fichaIds: readonly string[]): { nuevos: string[]; yaEstan: string[]; caidas: string[] } {
  const enOrden = new Set((e.encuentro?.orden ?? []).map((p) => p.id));
  const vistos = new Set<string>();
  const nuevos: string[] = [];
  const yaEstan: string[] = [];
  const caidas: string[] = [];
  for (const id of fichaIds) {
    const f = fichasDe(e).find((x) => x.id === id);
    const a = f && !vistos.has(f.actorId) ? actorDe(e, f.actorId) : undefined;
    if (!f || !a) continue;
    vistos.add(f.actorId);
    (enOrden.has(f.actorId) ? yaEstan : a.tipo !== 'personaje' && a.pvActual <= 0 ? caidas : nuevos).push(f.actorId);
  }
  return { nuevos, yaEstan, caidas };
}

// ── Quitar del mapa ──────────────────────────────────────────────

/**
 * Quitar del mapa saca del combate (D-2, decidido por la dueña el 2026-12-26): las criaturas (también los PNJ del
 * Máster, que en el mapa son criaturas) del orden o a la espera de tirar que, quitadas esas fichas, ya no tienen ficha en
 * ningún mapa. Una criatura con ficha en otra escena sigue en él. Los personajes no: el grupo cambia de escena y su ficha
 * se va con él; quitarle la ficha no quiere decir que deje de pelear. Sin repetir, en el orden de las fichas.
 */
export function salenDelCombate(e: Estado, fichaIds: readonly string[]): string[] {
  const enc = e.encuentro;
  if (!enc) return [];
  const enCombate = new Set([...enc.orden.map((p) => p.id), ...(enc.esperando ?? [])]);
  const fuera = new Set(fichaIds);
  const quedan = new Set(fichasDe(e).filter((f) => !fuera.has(f.id)).map((f) => f.actorId));
  const r: string[] = [];
  for (const f of fichasDe(e)) {
    if (!fuera.has(f.id) || r.includes(f.actorId) || quedan.has(f.actorId)) continue;
    if (enCombate.has(f.actorId) && instancia(e, f.actorId)) r.push(f.actorId);
  }
  return r;
}

/**
 * Los que están en el combate a la espera de tirar la iniciativa: sin los que ya la tienen ni los que no existen; las
 * criaturas escondidas, solo para el Máster.
 */
export function esperandoDe(e: Estado, esDm: boolean): string[] {
  const enOrden = new Set((e.encuentro?.orden ?? []).map((p) => p.id));
  return (e.encuentro?.esperando ?? []).filter((id) => {
    if (enOrden.has(id)) return false;
    if (e.personajes.some((p) => p.id === id)) return true;
    const i = instancia(e, id);
    return !!i && (esDm || !i.oculta);
  });
}

/**
 * Cuántos turnos faltan para que le toque (1: es el siguiente) y tras quién va; 0 si ya es el suyo. Se salta a quien no
 * actúa (derrotados, sorprendidos). Las criaturas escondidas no cuentan (tampoco las que, con tablas, el jugador ni
 * siquiera recibe): contarlas las delataría.
 * null sin combate o si no está en el orden.
 */
export function turnosHasta(e: Estado, id: string): { faltan: number; tras?: string } | null {
  const enc = e.encuentro;
  if (!enc?.activo || !enc.turno || !enc.orden.some((p) => p.id === id)) return null;
  if (enc.turno === id) return { faltan: 0 };
  const seVe = (x: string) => !!actorDe(e, x) && !instancia(e, x)?.oculta;
  let aqui = { turno: enc.turno, ronda: enc.ronda };
  let faltan = 1;
  let tras = seVe(aqui.turno) ? aqui.turno : undefined;
  // Dos vueltas como mucho: en la primera ronda puede estar sorprendido
  for (let i = 0; i < enc.orden.length * 2; i += 1) {
    const s = siguienteTurno(e, { ...enc, ...aqui }, 1);
    if (!s) return null;
    if (s.turno === id) return { faltan, ...(tras ? { tras } : {}) };
    if (seVe(s.turno)) { faltan += 1; tras = s.turno; }
    aqui = s;
  }
  return null;
}

/**
 * Un combate en marcha en el que ya no queda ningún enemigo en pie (y había alguno): hora de terminarlo. Las criaturas
 * escondidas también cuentan: es cosa del Máster. Con alguien a la espera de entrar, aún no.
 */
export function sinEnemigos(e: Estado): boolean {
  const enc = e.encuentro;
  if (!enc?.activo || esperandoDe(e, true).length) return false;
  // Todo lo que no es aliado: una criatura sin actitud apuntada también es a quien se pelea
  const enemigos = enc.orden.filter((p) => p.tipo === 'criatura' && instancia(e, p.id) && afiliacionDe(e, p.id) !== 'aliado');
  return enemigos.length > 0 && enemigos.every((p) => (actorDe(e, p.id)?.pvActual ?? 0) <= 0);
}

// ── La cámara ────────────────────────────────────────────────────

/**
 * El centro (en casillas) de la ficha de ese actor en esa escena, para centrar la vista en ella. Nada si no tiene
 * ficha allí o si quien mira no la puede ver (escondida, en una escena preparada o de una criatura oculta).
 */
export function centroDeActor(e: Estado, escenaId: string | undefined, actorId: string | null | undefined, esDm: boolean): { x: number; y: number } | null {
  if (!escenaId || !actorId) return null;
  const f = fichaDeActor(e, escenaId, actorId);
  if (!f || (!esDm && !fichaALaVista(e, f))) return null;
  const t = casillasDe(e, f);
  return { x: f.x + t.ancho / 2, y: f.y + t.alto / 2 };
}

// ── Lo pendiente del turno ───────────────────────────────────────

/** Lo pendiente del turno que ese usuario puede resolver: el Máster, todo; un jugador, solo lo de sus personajes. */
export function pendientesPara(e: Estado, quien: { esDm: boolean; personajes: readonly string[] }): Pendiente[] {
  const r = pendientesTurno(e);
  return quien.esDm ? r : r.filter((p) => quien.personajes.includes(p.actorId));
}

// ── La guarida (iniciativa 20) ───────────────────────────────────

export const INICIATIVA_GUARIDA = 20;

const DE_GUARIDA = /guarida|\blair\b/i;

/** Las criaturas del orden de iniciativa que tienen acciones de guarida en su bloque (solo las ve el Máster). */
export function criaturasConGuarida(e: Estado): string[] {
  const r: string[] = [];
  for (const p of e.encuentro?.orden ?? []) {
    if (p.tipo !== 'criatura') continue;
    const i = instancia(e, p.id);
    const c = i && plantillaDe(e, i);
    if (c?.habilidades.some((h) => DE_GUARIDA.test(h.nombre ?? ''))) r.push(p.id);
  }
  return r;
}

/**
 * Dónde va la marca de la guarida en el orden (ya ordenado): el índice del primer puesto que actúa DESPUÉS de ella
 * (iniciativa por debajo de 20; la guarida pierde los empates, así que un 20 va antes). `orden.length` si nadie.
 */
export function huecoGuarida(orden: readonly Pick<PuestoIniciativa, 'iniciativa'>[]): number {
  const i = orden.findIndex((p) => p.iniciativa < INICIATIVA_GUARIDA);
  return i < 0 ? orden.length : i;
}

/**
 * Si al pasar del turno de `antes` al de `despues` (ids de `orden`, ya ordenado) se cruza la iniciativa 20: entonces le
 * toca a la guarida y el Máster recibe el aviso. Cuenta la vuelta de ronda (de los últimos a los primeros) y el primer
 * turno del combate (sin `antes`).
 */
export function cruzaGuarida(orden: readonly Pick<PuestoIniciativa, 'id' | 'iniciativa'>[], antes: string | null, despues: string | null): boolean {
  if (!despues) return false;
  const hueco = huecoGuarida(orden);
  const d = orden.findIndex((p) => p.id === despues);
  if (d < 0) return false;
  const a = antes ? orden.findIndex((p) => p.id === antes) : -1;
  if (a < 0) return d >= hueco;
  if (d > a) return a < hueco && d >= hueco;
  if (d === a) return false;
  // Vuelta de ronda: del `antes` hasta el final y del principio hasta `despues`
  return a < hueco || d >= hueco;
}

// ── El temporizador del turno ────────────────────────────────────

/** Los segundos que le quedan al turno (negativo: se ha pasado). Nada si no hay temporizador o el turno no tiene hora. */
export function tiempoRestante(turnoDesde: number | undefined, ahora: number, segundos: number | null | undefined): number | null {
  if (!segundos || segundos <= 0 || turnoDesde === undefined) return null;
  return Math.ceil(segundos - (ahora - turnoDesde) / 1000);
}

/** Las salvaciones que repite al acabar su turno quien actúa y aún no ha tirado: al pasar el turno se perdían sin que nadie lo notara. */
export function salvacionesAlAcabar(e: Estado): string[] {
  return pendientesTurno(e).flatMap((p) => (p.tipo === 'salvacion' && p.cuando === 'fin' && p.actorId === e.encuentro?.turno ? [`${ABREV_CAR[p.car]} contra ${p.condicion.toLowerCase()}`] : []));
}
