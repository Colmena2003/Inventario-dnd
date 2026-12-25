// Quién agarra a quién, y lo que pesa llevarlo. Aparte de forcejeo.ts porque el movimiento lo necesita para contar pies.

import { actorDe } from './actor';
import { condicionDe } from './condiciones';
import { edicionDeActor } from './ediciones';
import type { DetalleCondicion, Estado, Tamano } from './tipos';

export const TAMANOS: Tamano[] = ['diminuto', 'pequeño', 'mediano', 'grande', 'enorme', 'gargantuesco'];

/** Su condición de agarrado y quién le agarra (null si no lo está). */
export function agarradoPor(e: Estado, id: string): { condicion: string; origen?: string } | null {
  const a = actorDe(e, id);
  const condicion = a?.condiciones.find((c) => condicionDe(c) === 'agarrado');
  if (!a || !condicion) return null;
  const origen = a.detalleCondiciones[condicion.trim().toLowerCase()]?.origen;
  return { condicion, ...(origen && actorDe(e, origen) ? { origen } : {}) };
}

/** Lo que le apresa y con qué se libra gastando su acción (Telaraña, Enmarañar), o null. `efectoId`: no es una condición, es el conjuro entero. */
export function apresadoPor(e: Estado, id: string): { condicion: string; efectoId?: string; origen?: string; fuente?: string; zafar: NonNullable<DetalleCondicion['zafar']> } | null {
  const a = actorDe(e, id);
  for (const condicion of a?.condiciones ?? []) {
    const d = a!.detalleCondiciones[condicion.trim().toLowerCase()];
    if (d?.zafar) return { condicion, zafar: d.zafar, ...(d.origen ? { origen: d.origen } : {}), ...(d.fuente ? { fuente: d.fuente } : {}) };
  }
  const ef = a?.efectos.find((x) => x.zafar);
  if (ef) return { condicion: `bajo ${ef.nombre}`, efectoId: ef.id, zafar: ef.zafar!, fuente: ef.nombre, ...(ef.lanzadorId ? { origen: ef.lanzadorId } : {}) };
  return null;
}

/** A quiénes tiene agarrados. */
export const agarrados = (e: Estado, id: string): string[] =>
  [...e.personajes, ...(e.instancias ?? [])].filter((x) => x.id !== id && agarradoPor(e, x.id)?.origen === id).map((x) => x.id);

/**
 * Moverse con alguien agarrado cuesta el doble (la edición de quien se mueve):
 * [2014] PHB, Moving a Grappled Creature: «your speed is halved, unless the creature is two or more sizes smaller than you».
 * [2024] Grappled: «every foot of movement costs it 1 extra foot unless you are Tiny or two or more sizes smaller than it».
 */
export function llevaPresa(e: Estado, id: string): boolean {
  const presas = agarrados(e, id);
  if (!presas.length) return false;
  const mio = TAMANOS.indexOf(actorDe(e, id)?.tamano ?? 'mediano');
  const diminutaGratis = edicionDeActor(e, id) === '2024';
  return presas.some((x) => { const t = TAMANOS.indexOf(actorDe(e, x)?.tamano ?? 'mediano'); return !(diminutaGratis && t === 0) && t > mio - 2; });
}
