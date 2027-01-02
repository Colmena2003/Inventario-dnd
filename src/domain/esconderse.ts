// Esconderse, con lo que cambia. Antes solo tiraba Sigilo y la ventaja la ponía la mesa a mano.
//
// [2014] Le ve quien tenga una Percepción pasiva que iguale su Sigilo. Un jugador no sabe la de las criaturas (ni debe): eso
//   lo mira la ventana del Máster, que le descubre si alguna llega (`quienLeVe`).
// [2024] Sigilo CD 15.
// Escondido, sus ataques tienen ventaja y los que van contra él, desventaja. Se acaba al atacar o lanzar un conjuro (lo dice el
// registro: nadie tiene que quitarlo), si le ven o si se deja ver. Dónde puede esconderse lo decide la mesa, como siempre.

import { actorDe, instancia, modsCriatura, plantillaDe } from './actor';
import { economiaDe } from './economia';
import { edicionDeActor } from './ediciones';
import { percepcionPasiva } from './fichaCriatura';
import { fichaALaVista, fichasVivas } from './fichas';
import { aplicar, valor } from './efectos';
import { hoja } from './hoja';
import { hostiles } from './movimiento';
import { incapaz } from './pruebasActor';
import type { Estado } from './tipos';
import { veA } from './visionMesa';

export const CD_ESCONDERSE = 15;


/** ¿Vale ese Sigilo? En 2014 de momento sí: falta que lo mire el Máster. */
export const valeSigilo = (e: Estado, id: string, total: number): boolean => edicionDeActor(e, id) === '2014' || total >= CD_ESCONDERSE;

/** Su Percepción pasiva. */
export function pasivaDe(e: Estado, id: string): number {
  const p = e.personajes.find((x) => x.id === id);
  if (p) return hoja(e, p).pasivas.percepcion.total;
  const i = instancia(e, id), c = i && plantillaDe(e, i);
  if (!i || !c) return 10;
  // Con lo que lleve encima, como en un personaje: el −10 de Enthrall, y ±5 por la ventaja o la desventaja en Percepción
  const v = aplicar(valor(percepcionPasiva(c), ''), modsCriatura(c, i), ['pasiva:percepcion', 'pruebas:todas', 'prueba:sab', 'hab:percepcion']);
  return v.total + (!!v.vent?.length === !!v.desv?.length ? 0 : v.vent?.length ? 5 : -5);
}

/** [2014] El enemigo de su escena que le ve pese a estar escondido (null si ninguno). Solo lo sabe bien el Máster. */
export function quienLeVe(e: Estado, id: string): string | null {
  const total = economiaDe(e, id).escondido?.total;
  if (total === undefined || edicionDeActor(e, id) !== '2014') return null;
  for (const f of (e.fichas ?? []).filter((x) => x.actorId === id)) {
    // Con la visión de la escena, solo quien tiene a la vista dónde está (un muro o la oscuridad le tapan)
    const ve = fichasVivas(e, f.escenaId).find((o) => o.actorId !== id && hostiles(e, o.actorId, id) && !incapaz(e, o.actorId) && pasivaDe(e, o.actorId) >= total
      && veA(e, o.actorId, id, f.escenaId) !== false);
    if (ve) return ve.actorId;
  }
  return null;
}

/**
 * Los enemigos en pie que le tienen a la vista ahora mismo (con la visión de la escena encendida; si no, nadie: lo decide
 * la mesa). Para avisar al esconderse: con alguien que le ve, la mesa decide si de verdad puede. `quienMira`: un jugador
 * solo se entera de los que él también ve (no se le descubre una criatura en la oscuridad).
 */
export function aLaVistaDe(e: Estado, id: string, quienMira?: { esDm: boolean }): string[] {
  const out: string[] = [];
  for (const f of (e.fichas ?? []).filter((x) => x.actorId === id)) {
    for (const o of fichasVivas(e, f.escenaId)) {
      if (o.actorId === id || out.includes(o.actorId) || !hostiles(e, o.actorId, id) || incapaz(e, o.actorId)) continue;
      if (veA(e, o.actorId, id, f.escenaId) !== true) continue;
      if (quienMira && !quienMira.esDm && (!fichaALaVista(e, o) || veA(e, id, o.actorId, f.escenaId) !== true)) continue;
      out.push(o.actorId);
    }
  }
  return out;
}

/** Los que siguen escondidos según su economía y a los que ya ve alguien. */
export const descubiertos = (e: Estado): { id: string; por: string }[] =>
  (e.encuentro?.activo ? e.encuentro.orden : []).flatMap(({ id }) => { const por = actorDe(e, id) && quienLeVe(e, id); return por ? [{ id, por }] : []; });
