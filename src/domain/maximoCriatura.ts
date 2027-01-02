// Los efectos que suben o bajan los PV máximos de una criatura: Aid y Heroes' Feast los suben, el mordisco de un vampiro y Harm
// los bajan. En un personaje el máximo sale de la hoja; en una criatura es un campo suyo que el Máster puede cambiar, así que
// después de cada acción se pone al día lo que le dan sus efectos (`pvMaxEfectos` recuerda lo que ya está contado). Puro.

import type { EfectoTemporal, Estado, Instancia } from './tipos';

/** Lo que suman y restan esos efectos a los PV máximos. */
export const maximoDeEfectos = (efectos: readonly EfectoTemporal[] | undefined): number =>
  (efectos ?? []).flatMap((ef) => ef.modificadores).reduce((s, m) => s + (m.objetivo === 'pvMax' ? m.valor ?? 0 : 0), 0);

function alDia(i: Instancia): Instancia {
  const van = i.pvMaxEfectos ?? 0, tocan = maximoDeEfectos(i.efectos);
  // Con los PV de otra forma (Polymorph de 2014), el máximo es el de esa forma: se pone al día al volver a la suya
  if (van === tocan || i.forma?.pvMax) return i;
  const { pvMaxEfectos: _v, ...resto } = i;
  const pvMax = i.pvMax - van + tocan;
  // «Each target's hit point maximum and current hit points increase by 5»: los actuales, solo lo que sube de nuevo
  const sube = i.pvActual > 0 ? Math.max(0, Math.max(0, tocan) - Math.max(0, van)) : 0;
  const sig: Instancia = {
    ...resto, pvMax: Math.max(1, pvMax), pvActual: Math.max(0, Math.min(i.pvActual + sube, pvMax)),
    // Si el máximo no puede bajar tanto (de 1 no pasa), solo cuenta lo que ha bajado
    ...(tocan ? { pvMaxEfectos: tocan + Math.max(0, 1 - pvMax) } : {}),
  };
  return sig.pvMax === i.pvMax && sig.pvActual === i.pvActual && sig.pvMaxEfectos === i.pvMaxEfectos ? i : sig;
}

export function ajustarMaximos(e: Estado): Estado {
  if (!e.instancias?.length) return e;
  const instancias = e.instancias.map(alDia);
  return instancias.some((i, k) => i !== e.instancias![k]) ? { ...e, instancias } : e;
}
