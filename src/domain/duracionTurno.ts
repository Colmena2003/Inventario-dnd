// Las duraciones «hasta su próximo turno»: en qué turno se ponen. Aparte de turnos.ts, que importa medio dominio.

import type { Duracion, Estado } from './tipos';

/**
 * Apunta en un «hasta su próximo turno» en qué turno se pone (lo usa el reductor al ponerlo). Un «hasta el final de
 * este turno» (`enTurno: -1`, ESTE_TURNO) se ata al turno EN CURSO, sea de quien sea: lo que se gasta «una vez por
 * turno» en el turno de otro (un Ataque furtivo en una reacción) acaba al terminar ese turno, no el siguiente propio.
 */
export function conTurno(d: Duracion, e: Estado): Duracion {
  if (d.tipo !== 'turno' || !e.encuentro?.activo) return d;
  if (d.enTurno === -1) return d.momento === 'fin' && !d.de && e.encuentro.turno ? { ...d, de: e.encuentro.turno } : d;
  return d.enTurno === undefined && e.encuentro.turnoDesde !== undefined ? { ...d, enTurno: e.encuentro.turnoDesde } : d;
}
