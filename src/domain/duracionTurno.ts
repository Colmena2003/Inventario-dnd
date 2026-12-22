// Las duraciones «hasta su próximo turno»: en qué turno se ponen. Aparte de turnos.ts, que importa medio dominio.

import type { Duracion, Estado } from './tipos';

/** Apunta en un «hasta su próximo turno» en qué turno se pone (lo usa el reductor al ponerlo). */
export function conTurno(d: Duracion, e: Estado): Duracion {
  return d.tipo === 'turno' && d.enTurno === undefined && e.encuentro?.activo && e.encuentro.turnoDesde !== undefined
    ? { ...d, enTurno: e.encuentro.turnoDesde } : d;
}
