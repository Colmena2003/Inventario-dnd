// La CA que se sube una criatura con una acción suya: «gaining a +4 bonus to its AC until it emerges» (Shell Defense), «gains a +2
// bonus to its AC» (Haste del gólem de arcilla de 2014), el campo del unicornio. Antes gastaban la acción y la CA no cambiaba. Puro.

import { cambiarCondicionesActor } from './actor';
import { hastaTurno, nota } from './piezasRasgo';
import type { Estado, HabilidadCriatura, PlantillaEfecto } from './tipos';
import { aplicarEfecto } from './uso';

const SUBE = /\b(?:gains?|gaining) a \+(\d+) bonus to (?:its )?AC\b|\bits AC increases by (\d+)\b/i;

/** El efecto que se pone la criatura con esa acción, o null si no le sube la CA. */
export function caPropia(h: Pick<HabilidadCriatura, 'tipo' | 'nombre' | 'descripcion' | 'ataque'>): PlantillaEfecto | null {
  const texto = h.descripcion ?? '', n = SUBE.exec(texto);
  // Una reacción protege a otro (la del Shield Guardian) o va contra un golpe concreto (Parry): esas son de proteger.ts
  if (!n || h.tipo === 'rasgo' || h.tipo === 'reaccion' || h.ataque?.tirada) return null;
  const caparazon = /\buntil it emerges\b/i.test(texto), otro = /\bor (?:another|one) creature\b/i.test(texto);
  return {
    nombre: h.nombre || 'CA',
    modificadores: [
      { objetivo: 'ca', valor: Number(n[1] ?? n[2]) },
      ...(/\badvantage on Dexterity saving throws\b/i.test(texto) ? [{ objetivo: 'ventaja' as const, texto: 'salvaciones de Destreza', aplicaA: ['salv:des' as const] }] : []),
      ...(caparazon ? [nota('Sale del caparazón con una acción adicional: quítale el efecto')] : []),
      ...(otro ? [nota('Si protege a otra criatura, pásale a ella el efecto')] : []),
    ],
    duracion: /\buntil the end of (?:its|the [\w' -]+?'s) next turn\b/i.test(texto) ? hastaTurno('fin') : { tipo: 'indefinida' },
  };
}

/** Se lo pone al usarla, o al aliado elegido (el unicornio); el caracol mayal queda además apresado mientras dure. */
export function usarCaPropia(e: Estado, id: string, h: HabilidadCriatura, elegido?: string): Estado {
  const x = caPropia(h);
  if (!x) return e;
  const quien = elegido ?? id, duracion = x.duracion.tipo === 'turno' && quien !== id ? { ...x.duracion, de: id } : x.duracion;
  const lanzamientoId = `ca-${h.id}`;
  const r = aplicarEfecto(e, [quien], { ...x, duracion, id: `ca:${h.id}`, lanzadorId: id, lanzamientoId, ...(h.iconoUrl ? { iconoUrl: h.iconoUrl } : {}) });
  return /\band is restrained\b/i.test(h.descripcion ?? '') ? cambiarCondicionesActor(r, id, { anadir: ['Apresado'], detalle: { origen: id, fuente: x.nombre, desde: 0, lanzamientoId } }) : r;
}
