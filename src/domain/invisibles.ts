// Volverse invisible con lo que lo dice en su texto y no es un conjuro: la acción de una criatura (el diablillo, el duergar, el
// fuego fatuo) y el poder de un objeto (Ring of Invisibility, Cloak of Invisibility). Antes gastaban su acción y no pasaba nada.
// Se lee de su descripción qué lo acaba (atacar, lanzar un conjuro, perder la concentración) y cuánto dura; el estado va atado a
// su efecto y se va con él. Los conjuros (Invisibility, Greater Invisibility, Mislead) van en efectosConjuro.ts. Puro.

import { cambiarCondicionesActor } from './actor';
import type { Criatura, EfectoTemporal, Estado, HabilidadCriatura, PlantillaEfecto } from './tipos';
import { aplicarEfecto, HORA, MINUTO, quitarEfecto, terminarConcentracion } from './uso';

const INVISIBLE = 'Invisible';

/** «magically turns invisible», «become(s) invisible», «has the Invisible condition for 1 minute», «casts Invisibility on itself». */
const SE_VUELVE = /\b(?:turns? invisible|becomes? invisible|make itself invisible|casts invisibility on itself|gives? (?:itself|yourself) the invisible condition|ha(?:s|ve) the invisible condition (?:for|until))/i;

export type Invisibilidad = Pick<PlantillaEfecto, 'duracion' | 'acabaAl' | 'concentracion'>;

/** Lo que dura y lo que acaba la invisibilidad que da ese texto a quien lo usa, o null si no la da. */
export function invisibilidadDe(texto: string | undefined): Invisibilidad | null {
  // «While you are invisible» o «can see a creature that is invisible» no la dan
  if (!texto || !SE_VUELVE.test(texto)) return null;
  // El conjuro Invisibility: concentración, hasta 1 hora, y acaba al atacar o al lanzar otro
  if (/casts invisibility on itself/i.test(texto)) return { duracion: { tipo: 'tiempo', segundos: HORA }, acabaAl: 'atacar-o-lanzar', concentracion: true };
  const acaba = /(?:until|after|when)\b[^.]*\b(?:attacks?|attack roll)\b/i.test(texto);
  const horas = /\b(?:for|up to) 1 hour\b/i.test(texto), minuto = /\bfor 1 minute\b/i.test(texto);
  return {
    duracion: horas ? { tipo: 'tiempo', segundos: HORA } : minuto ? { tipo: 'tiempo', segundos: MINUTO } : { tipo: 'indefinida' },
    ...(acaba ? { acabaAl: /casts? a spell/i.test(texto) ? 'atacar-o-lanzar' as const : 'atacar' as const } : {}),
    ...(/\bconcentration\b/i.test(texto) ? { concentracion: true as const } : {}),
  };
}

const lema = (x: Invisibilidad) => (x.acabaAl ? `Invisible hasta que ataque${x.acabaAl === 'atacar' ? '' : ' o lance un conjuro'}` : 'Invisible, aunque ataque');

/** Su efecto, listo para poner. */
export const efectoInvisible = (nombre: string, x: Invisibilidad): PlantillaEfecto => ({ nombre, modificadores: [{ objetivo: 'nota', texto: lema(x) }], ...x });

/** Le pone el efecto y el estado, que se va con él. Si es de concentración, acaba con la que tuviera. */
export function ponerInvisible(e: Estado, id: string, efecto: EfectoTemporal): Estado {
  const lanzamientoId = `inv-${efecto.id}`;
  const r = aplicarEfecto(efecto.concentracion ? terminarConcentracion(e, id) : e, [id], { ...efecto, lanzadorId: id, lanzamientoId });
  return cambiarCondicionesActor(r, id, { anadir: [INVISIBLE], detalle: { origen: id, fuente: efecto.nombre, desde: 0, lanzamientoId } });
}

/** Lo que hace la acción de una criatura si la vuelve invisible: se lo pone o, si sirve también para dejar de estarlo («or ends that condition on itself»), se lo quita. */
export function usarInvisible(e: Estado, id: string, h: Pick<HabilidadCriatura, 'id' | 'nombre' | 'descripcion' | 'iconoUrl'>): Estado {
  const x = invisibilidadDe(h.descripcion);
  if (!x) return e;
  const efectoId = `invisible:${h.id}`;
  const ya = e.instancias?.find((i) => i.id === id)?.efectos?.some((ef) => ef.id === efectoId);
  if (ya && /\bor ends that condition\b/i.test(h.descripcion ?? '')) return quitarEfecto(e, id, efectoId);
  return ponerInvisible(e, id, { ...efectoInvisible(h.nombre || INVISIBLE, x), id: efectoId, ...(h.iconoUrl ? { iconoUrl: h.iconoUrl } : {}) });
}

/** «The stalker is invisible», «has the Invisible condition»: lo es siempre, sin gastar nada. */
export const siempreInvisible = (c: Pick<Criatura, 'habilidades'>): boolean =>
  c.habilidades.some((h) => h.tipo === 'rasgo' && /^the [\w' -]+ (?:is invisible|has the invisible condition)\.$/i.test(h.descripcion?.trim() ?? ''));
