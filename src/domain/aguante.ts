// [5e, 2014 y 2024] Undead Fortitude (zombis): al caer a 0 PV por un golpe que no sea radiante ni crítico, una salvación de
// Constitución (CD 5 + el daño) para quedarse a 1. El golpe deja apuntada la CD (`Instancia.aguanta`, actor.ts) y la tira la
// ventana del Máster (vigiaMesa.ts), que es la única que puede tocar a las criaturas, venga el golpe de donde venga.

import { actorDe, fijarPvActor, instancia, rasgosDe } from './actor';
import type { Tirada } from './dados';
import { nombreAguante } from './rasgosCriatura';
import { anotar } from './registro';
import { tirarSalvacion } from './salvaciones';
import type { EntradaRegistro, Estado } from './tipos';

export interface Aguante { actorId: string; supera: boolean; tirada: Tirada; /** Los jugadores no la ven. */ oculta: boolean }

/** Las que han caído y aún no han tirado, con su dado ya echado. */
export function aguantesPorTirar(e: Estado, generar?: (caras: number) => number): Aguante[] {
  return (e.instancias ?? []).flatMap((i) => {
    if (i.aguanta === undefined || i.pvActual > 0) return [];
    const nombre = nombreAguante(rasgosDe(e, i.id));
    const t = tirarSalvacion(e, i.id, 'con', i.aguanta, nombre, generar);
    if (!t) return [];
    const fin = t.supera ? 'se queda a 1 PV' : 'cae';
    return [{ actorId: i.id, supera: t.supera, oculta: !!i.oculta, tirada: { ...t.tirada, motivo: `${nombre} · CD ${i.aguanta}: ${fin}`, ...(i.oculta ? { privada: true } : {}) } }];
  });
}

/** Lo que sale de esa salvación. Repetible: si ya no le toca (otra ventana la tiró, el Máster la curó), no cambia nada. */
export function resolverAguante(e: Estado, actorId: string, supera: boolean, entrada: EntradaRegistro): Estado {
  const i = instancia(e, actorId);
  if (!i || i.aguanta === undefined) return e;
  const sin: Estado = { ...e, instancias: e.instancias!.map((x) => { if (x.id !== actorId) return x; const { aguanta: _a, ...r } = x; return r; }) };
  if (i.pvActual > 0) return sin;
  return anotar(supera ? fijarPvActor(sin, actorId, 1, actorDe(sin, actorId)!.pvTemporales) : sin, entrada);
}
