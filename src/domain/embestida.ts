// [5e] Charge, Pounce, Trampling Charge: «moves at least 20 feet straight toward a target and then hits it on the same turn».
// Al mover una criatura en su turno se apunta desde dónde viene en línea recta (`economia.recta`; se va con el turno), y aquí
// se dice cuántos pies se ha acercado así a su objetivo. En la cuadrícula, recta es que ninguna casilla del camino se aparte
// más de una de la línea entre las dos puntas.

import { actorDe, instancia } from './actor';
import { piesEntre } from './apuntar';
import { economiaDe } from './economia';
import { fichaDeActor, type Ficha } from './fichas';
import type { Estado } from './tipos';

interface Punto { x: number; y: number }

/** ¿Va recto de `a` a `b` por esos puntos? */
function recto(a: Punto, medio: readonly Punto[], b: Punto): boolean {
  const dx = b.x - a.x, dy = b.y - a.y, largo = Math.hypot(dx, dy);
  if (!largo) return false;
  return medio.every((p) => {
    const px = p.x - a.x, py = p.y - a.y, avance = (px * dx + py * dy) / largo;
    return Math.abs(px * dy - py * dx) / largo <= 0.75 && avance >= -0.75 && avance <= largo + 0.75;
  });
}

/** De dónde viene en línea recta después de moverse: de donde ya venía, si sigue en la misma dirección, o del último quiebro. */
export function origenRecto(antes: Punto | undefined, desde: Punto, ruta: readonly Punto[], hasta: Punto): Punto {
  const puntos = [...(antes ? [antes] : []), desde, ...ruta];
  const k = puntos.findIndex((p, n) => recto(p, puntos.slice(n + 1), hasta));
  const p = k >= 0 ? puntos[k] : desde;
  return { x: p.x, y: p.y };
}

/** Apunta el movimiento de las criaturas que están en su turno. `salto`: teletransporte o arrastre, que no son correr. */
export function apuntarRecta(e: Estado, movs: readonly { ficha: Ficha; ruta?: readonly Punto[]; hasta: Punto }[], salto: boolean): Estado {
  const turno = e.encuentro?.activo ? e.encuentro.turno : undefined;
  const suyo = turno ? movs.find((m) => m.ficha.actorId === turno) : undefined;
  if (!suyo || !instancia(e, turno!)) return e;
  const recta = salto ? { x: suyo.hasta.x, y: suyo.hasta.y } : origenRecto(economiaDe(e, turno!).recta, suyo.ficha, suyo.ruta ?? [], suyo.hasta);
  return { ...e, instancias: e.instancias!.map((i) => (i.id === turno ? { ...i, economia: { ...i.economia, recta } } : i)) };
}

/** Los pies que se ha acercado en línea recta a ese objetivo en este turno (0 si no es su turno o no se sabe). */
export function piesDeEmbestida(e: Estado, actorId: string, objetivoId: string, escenaId = e.mesa?.activa): number {
  const recta = e.encuentro?.activo && e.encuentro.turno === actorId && actorDe(e, actorId) ? economiaDe(e, actorId).recta : undefined;
  const yo = escenaId ? fichaDeActor(e, escenaId, actorId) : undefined, el = escenaId ? fichaDeActor(e, escenaId, objetivoId) : undefined;
  return recta && yo && el ? Math.max(0, piesEntre(e, { ...yo, ...recta }, el) - piesEntre(e, yo, el)) : 0;
}
