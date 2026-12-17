// Esconderse, con lo que cambia. Antes solo tiraba Sigilo y la ventaja la ponía la mesa a mano.
//
// [2014] Le ve quien tenga una Percepción pasiva que iguale su Sigilo. Un jugador no sabe la de las criaturas (ni debe): eso
//   lo mira la ventana del Máster, que le descubre si alguna llega (`quienLeVe`).
// [2024] Sigilo CD 15.
// Escondido, sus ataques tienen ventaja y los que van contra él, desventaja. Se acaba al atacar o lanzar un conjuro (lo dice el
// registro: nadie tiene que quitarlo), si le ven o si se deja ver. Dónde puede esconderse lo decide la mesa, como siempre.

import { actorDe, instancia, plantillaDe } from './actor';
import { economiaDe } from './economia';
import { edicionDe, edicionPj } from './ediciones';
import { percepcionPasiva } from './fichaCriatura';
import { fichasVivas } from './fichas';
import { hoja } from './hoja';
import { hostiles } from './movimiento';
import { incapaz } from './pruebasActor';
import type { Estado } from './tipos';

export const CD_ESCONDERSE = 15;

const edicionDeActor = (e: Estado, id: string) => { const p = e.personajes.find((x) => x.id === id); return p ? edicionPj(e, p) : edicionDe(e); };

/** ¿Vale ese Sigilo? En 2014 de momento sí: falta que lo mire el Máster. */
export const valeSigilo = (e: Estado, id: string, total: number): boolean => edicionDeActor(e, id) === '2014' || total >= CD_ESCONDERSE;

/** Su Percepción pasiva. */
function pasivaDe(e: Estado, id: string): number {
  const p = e.personajes.find((x) => x.id === id);
  if (p) return hoja(e, p).pasivas.percepcion.total;
  const i = instancia(e, id), c = i && plantillaDe(e, i);
  return c ? percepcionPasiva(c) : 10;
}

/** [2014] El enemigo de su escena que le ve pese a estar escondido (null si ninguno). Solo lo sabe bien el Máster. */
export function quienLeVe(e: Estado, id: string): string | null {
  const total = economiaDe(e, id).escondido?.total;
  if (total === undefined || edicionDeActor(e, id) !== '2014') return null;
  for (const f of (e.fichas ?? []).filter((x) => x.actorId === id)) {
    const ve = fichasVivas(e, f.escenaId).find((o) => o.actorId !== id && hostiles(e, o.actorId, id) && !incapaz(e, o.actorId) && pasivaDe(e, o.actorId) >= total);
    if (ve) return ve.actorId;
  }
  return null;
}

/** Los que siguen escondidos según su economía y a los que ya ve alguien. */
export const descubiertos = (e: Estado): { id: string; por: string }[] =>
  (e.encuentro?.activo ? e.encuentro.orden : []).flatMap(({ id }) => { const por = actorDe(e, id) && quienLeVe(e, id); return por ? [{ id, por }] : []; });
