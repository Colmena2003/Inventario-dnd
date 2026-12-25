// La media cobertura que da un rasgo a quien está cerca, sin muros de por medio: el santuario del Crepúsculo (Twilight Shroud),
// el cañón del artillero (Fortified Position) y el castigo del paladín de Devoción (Smite of Protection). No se suma a la de un
// muro: cuenta la mayor (apuntar.ts). El +2 a las salvaciones de DES va con las auras (pasivasClase.ts). Puro.

import { fichasDe } from './fichas';
import { delLadoDeLaParty } from './hudMesa';
import { enPie, piesEntre } from './pasivasClase';
import { norm } from './texto';
import type { Estado, Personaje } from './tipos';

export const SANTUARIO_CREPUSCULAR = 'Santuario crepuscular';
export const CASTIGO_PROTECTOR = 'Castigo protector';

const conRasgo = (p: Personaje, nombre: RegExp) => !!p.habilidades?.some((h) => !h.conjuro && nombre.test(norm(h.nombre)));
const conEfecto = (p: Personaje, nombre: string) => !!p.efectos?.some((x) => x.nombre === nombre);
/** «Eldritch Cannon» y los tres de 2014, por su clave en el compendio (companeros.ts). */
const CANON = /^eldritch cannon\b/;

/** El rasgo que le da media cobertura a ese actor («Twilight Shroud»), o null. Sin pedir la hoja, que es quien lo pregunta. */
export function mediaCoberturaDe(e: Estado, actorId: string, escenaId?: string): string | null {
  const con = e.personajes.filter((q) => conEfecto(q, CASTIGO_PROTECTOR) || (conEfecto(q, SANTUARIO_CREPUSCULAR) && conRasgo(q, /^twilight shroud$/)) || conRasgo(q, /^fortified position$/));
  if (!con.length) return null;
  const todas = fichasDe(e), mias = todas.filter((f) => f.actorId === actorId && (!escenaId || f.escenaId === escenaId));
  const cerca = (id: string, pies: number) => id === actorId || mias.some((f) => todas.some((g) => g.actorId === id && g.escenaId === f.escenaId && piesEntre(e, f, g) <= pies));
  for (const q of con) {
    if (q.id !== actorId && delLadoDeLaParty(e, q.id) !== delLadoDeLaParty(e, actorId)) continue;
    // «you and your allies have half cover while in the sphere created by your Twilight Sanctuary» (30 pies)
    if (conEfecto(q, SANTUARIO_CREPUSCULAR) && conRasgo(q, /^twilight shroud$/) && enPie(e, q) && cerca(q.id, 30)) return 'Twilight Shroud';
    // «you and your allies have Half Cover while in your Aura of Protection»: 10 pies, y 30 desde el nivel 18
    if (conEfecto(q, CASTIGO_PROTECTOR) && enPie(e, q) && cerca(q.id, q.clases.some((c) => /^pal[ad]/.test(norm(c.clase)) && c.nivel >= 18) ? 30 : 10)) return 'Smite of Protection';
    // «You and your allies have half cover while within 10 feet of a cannon you create with Eldritch Cannon»
    if (conRasgo(q, /^fortified position$/)) {
      const suyos = new Set((q.efectos ?? []).filter((x) => CANON.test(x.invoca?.clave ?? '')).map((x) => x.id));
      if (suyos.size && (e.instancias ?? []).some((i) => i.invocada && suyos.has(i.invocada.efectoId) && i.pvActual > 0 && cerca(i.id, 10))) return 'Fortified Position';
    }
  }
  return null;
}
