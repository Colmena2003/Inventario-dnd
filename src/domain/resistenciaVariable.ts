// Resistencias que se eligen y se cambian (A2.12): Fiendish Resilience, Elemental Epitome, Aura of Elemental Shielding,
// Dread Allegiance y la dote Planar Wanderer. El rasgo dice de qué tipos se elige (`resistenciaVariable`) y guarda el
// elegido (`resistenciaElegida`); la hoja lo aplica como una resistencia más (efectos.ts, `modsHabilidades`). Se cambia
// en la ficha con la acción de siempre de guardar el rasgo. La app no obliga a esperar al descanso: lo recuerda.

import type { HabilidadPj, ResistenciaVariable } from './tipos';

/** El tipo elegido, si vale; si no, ninguno. */
export const resistenciaActiva = (h: Pick<HabilidadPj, 'resistenciaVariable' | 'resistenciaElegida'>): string | undefined =>
  h.resistenciaVariable && h.resistenciaElegida && h.resistenciaVariable.de.includes(h.resistenciaElegida) ? h.resistenciaElegida : undefined;

/** null si lo elegido vale; si no, por qué. */
export function motivoResistencia(h: Pick<HabilidadPj, 'resistenciaVariable' | 'resistenciaElegida'>): string | null {
  if (!h.resistenciaElegida) return null;
  if (!h.resistenciaVariable) return 'Este rasgo no deja elegir una resistencia';
  return h.resistenciaVariable.de.includes(h.resistenciaElegida) ? null : `«${h.resistenciaElegida}» no es uno de los tipos que deja elegir`;
}

/** El rasgo con otra resistencia elegida (o ninguna). Falla si ese tipo no se puede elegir. */
export function elegirResistencia(h: HabilidadPj, tipo: string | undefined): HabilidadPj {
  const { resistenciaElegida: _antes, ...resto } = h;
  const r: HabilidadPj = tipo ? { ...resto, resistenciaElegida: tipo } : resto;
  const m = motivoResistencia(r);
  if (m) throw new Error(m);
  return r;
}

/** Cuándo se puede cambiar, para el jugador. */
export const CUANDO_CAMBIA: Record<ResistenciaVariable['cambia'], string> = {
  'descanso-largo': 'Se cambia al acabar un descanso largo',
  descanso: 'Se cambia al acabar un descanso corto o largo',
  turno: 'Se puede cambiar al empezar cada uno de tus turnos',
};
