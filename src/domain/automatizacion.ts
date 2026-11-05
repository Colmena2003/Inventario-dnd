// Reglas que la app aplica sola (herramienta «automatizacion»), sin que nadie tenga que acordarse:
// caer a 0 PV deja inconsciente y acaba con la concentración, curarse lo levanta, y recibir daño mientras se
// mantiene un conjuro pide una salvación de concentración. Son funciones puras: `reaccionarPv` se repite igual
// cuando la sincronización vuelve a aplicar un cambio sobre un estado más nuevo.

import { condicionDe } from './condiciones';
import type { Edicion } from './ediciones';
import { usa } from './herramientas';
import type { Estado } from './tipos';
import { terminarConcentracion } from './uso';

const INCONSCIENTE = 'inconsciente';

/**
 * Compara el antes y el después de un cambio, venga de donde venga (daño a mano, conjuro, objeto, descanso): solo
 * reacciona al cruzar el 0, así que quitar a mano la condición a quien sigue a 0 PV no la vuelve a poner.
 */
export function reaccionarPv(antes: Estado, despues: Estado): Estado {
  if (antes.personajes === despues.personajes || !usa(despues, 'automatizacion')) return despues;
  let r = despues;
  for (const p of despues.personajes) {
    const previo = antes.personajes.find((x) => x.id === p.id);
    if (!previo || previo.pvActual === p.pvActual) continue;
    if (previo.pvActual > 0 && p.pvActual === 0) {
      // [5e] Inconsciente pierde la concentración
      r = terminarConcentracion(r, p.id);
      r = { ...r, personajes: r.personajes.map((x) => (x.id === p.id && !x.condiciones.some((c) => condicionDe(c) === INCONSCIENTE) ? { ...x, condiciones: [...x.condiciones, INCONSCIENTE] } : x)) };
    } else if (previo.pvActual === 0 && p.pvActual > 0) {
      r = { ...r, personajes: r.personajes.map((x) => (x.id === p.id ? { ...x, condiciones: x.condiciones.filter((c) => condicionDe(c) !== INCONSCIENTE) } : x)) };
    }
  }
  return r;
}

/** [5e] CD de la salvación de concentración: 10 o la mitad del daño, lo que sea mayor (en 2024, hasta 30). */
export function cdConcentracion(dano: number, edicion: Edicion): number {
  const cd = Math.max(10, Math.floor(dano / 2));
  return edicion === '2024' ? Math.min(30, cd) : cd;
}
