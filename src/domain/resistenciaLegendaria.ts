// Resistencia legendaria (P1 de docs/hoja-de-ruta/ANALISIS-AUTOMATIZACIONES.md): si una criatura falla una salvación
// contra un conjuro, el Máster puede decidir que la supera. Es una decisión (no se automatiza), pero los números sí: un
// clic en la tarjeta del conjuro gasta un uso, cambia la salvación a superada, le quita lo que le había puesto ese
// lanzamiento (efectos y condiciones) y, si el daño aún no se ha tirado, le llega como a quien la supera.
//
// La criatura la tiene si en su ficha hay un rasgo «Resistencia legendaria» (o «Legendary Resistance»); sus usos son los
// del rasgo (`usosMax`, 3 si no lo dice) y se gastan en `Instancia.usosGastados`, como los de cualquier rasgo.

import { instancia, plantillaDe } from './actor';
import type { Estado, HabilidadCriatura, TarjetaLanzamiento } from './tipos';
import { quitarEfectosSi, sinCondicionesDe } from './uso';

const NOMBRE = /resistencia\s+legendaria|legendary\s+resistance/i;

/** El rasgo de Resistencia legendaria de la ficha de esa criatura y los usos que le quedan (null si no la tiene). */
export function resistenciaLegendaria(e: Estado, actorId: string): { h: HabilidadCriatura; quedan: number; max: number } | null {
  const i = instancia(e, actorId);
  const h = i && plantillaDe(e, i)?.habilidades.find((x) => NOMBRE.test(x.nombre ?? ''));
  if (!i || !h) return null;
  const max = h.usosMax ?? 3;
  return { h, max, quedan: Math.max(0, max - (i.usosGastados?.[h.id] ?? 0)) };
}

/** ¿Se le puede ofrecer en esta tarjeta? Una criatura con usos que ha fallado la salvación y sin el daño ya aplicado. */
export function puedeResistir(e: Estado, t: TarjetaLanzamiento, actorId: string): boolean {
  const o = t.objetivos.find((x) => x.personajeId === actorId);
  if (!o?.salvacion || o.salvacion.supera || o.salvacion.prueba) return false;
  if (t.golpes?.some((g) => g.personajeId === actorId)) return false;
  return (resistenciaLegendaria(e, actorId)?.quedan ?? 0) > 0;
}

/** La usa: gasta un uso, la salvación pasa a superada y se le quita lo que le puso el conjuro. Puro y repetible. */
export function usarResistenciaLegendaria(e: Estado, entradaId: string, actorId: string): Estado {
  const x = (e.registro ?? []).find((y) => y.id === entradaId);
  if (!x || x.tipo !== 'lanzamiento') throw new Error('Esa tarjeta ya no está en el registro');
  const t = x.lanzamiento;
  const o = t.objetivos.find((y) => y.personajeId === actorId);
  if (o?.salvacion?.supera) return e;
  if (t.golpes?.some((g) => g.personajeId === actorId)) throw new Error('El daño ya se ha aplicado: corrígelo a mano');
  const rl = resistenciaLegendaria(e, actorId);
  if (!rl) throw new Error('Esa criatura no tiene Resistencia legendaria');
  if (!o?.salvacion) throw new Error('Esa criatura no ha tirado salvación en este conjuro');
  if (rl.quedan <= 0) throw new Error('No le quedan usos de Resistencia legendaria');

  let r: Estado = {
    ...e,
    instancias: (e.instancias ?? []).map((i) => (i.id === actorId ? { ...i, usosGastados: { ...i.usosGastados, [rl.h.id]: (i.usosGastados?.[rl.h.id] ?? 0) + 1 } } : i)),
  };
  // Lo que le había puesto este lanzamiento (Inmovilizar monstruo: el efecto y la condición de Paralizado)
  if (t.lanzamientoId) {
    const lz = t.lanzamientoId;
    r = quitarEfectosSi(r, (p, ef) => p.id === actorId && ef.lanzamientoId === lz);
    r = { ...r, instancias: (r.instancias ?? []).map((i) => (i.id === actorId ? sinCondicionesDe(i, new Set([lz])) : i)) };
  }
  const quedan = rl.quedan - 1;
  const tarjeta: TarjetaLanzamiento = {
    ...t,
    objetivos: t.objetivos.map((y) => (y.personajeId === actorId
      ? { ...y, salvacion: { ...y.salvacion!, supera: true }, cambios: [`Resistencia legendaria: la supera (le quedan ${quedan})`] }
      : y)),
    ...(t.danoPendiente?.atrapados ? {
      danoPendiente: { ...t.danoPendiente, atrapados: t.danoPendiente.atrapados.map((a) => (a.personajeId === actorId ? { ...a, supera: true } : a)) },
    } : {}),
  };
  return { ...r, registro: (r.registro ?? []).map((y) => (y.id === entradaId ? { ...x, lanzamiento: tarjeta } : y)) };
}
