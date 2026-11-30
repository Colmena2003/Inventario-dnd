// Resistencias que se eligen y se cambian (A2.12): Fiendish Resilience, Elemental Epitome, Aura of Elemental Shielding,
// Dread Allegiance, la dote Planar Wanderer y Transmuter's Stone (que también deja elegir otros beneficios). El rasgo dice de qué tipos se elige (`resistenciaVariable`) y guarda el
// elegido (`resistenciaElegida`); la hoja lo aplica como una resistencia más (efectos.ts, `modsHabilidades`). Se cambia
// en la ficha con la acción de siempre de guardar el rasgo. La app no obliga a esperar al descanso: lo recuerda.

import type { HabilidadPj, Modificador, ResistenciaVariable } from './tipos';

type ConVariable = Pick<HabilidadPj, 'resistenciaVariable' | 'resistenciaElegida'>;

/** El tipo de daño elegido, si vale; si no (o si lo elegido es otro beneficio), ninguno. */
export const resistenciaActiva = (h: ConVariable): string | undefined =>
  h.resistenciaVariable && h.resistenciaElegida && h.resistenciaVariable.de.includes(h.resistenciaElegida) ? h.resistenciaElegida : undefined;

/** El beneficio elegido que no es una resistencia, si vale. */
export const beneficioActivo = (h: ConVariable) =>
  h.resistenciaElegida ? h.resistenciaVariable?.beneficios?.find((b) => b.nombre === h.resistenciaElegida) : undefined;

/** Lo que cambia en la hoja lo elegido: la resistencia o el beneficio, y lo común a todos si hay algo elegido. */
export function modsVariables(h: ConVariable): Modificador[] {
  const tipo = resistenciaActiva(h);
  const b = beneficioActivo(h);
  if (!tipo && !b) return [];
  return [...(tipo ? [{ objetivo: 'resistencia' as const, texto: tipo }] : []), ...(b?.mods ?? []), ...(h.resistenciaVariable?.comun ?? [])];
}

/** null si lo elegido vale; si no, por qué. */
export function motivoResistencia(h: ConVariable): string | null {
  if (!h.resistenciaElegida) return null;
  if (!h.resistenciaVariable) return 'Este rasgo no deja elegir una resistencia';
  if (resistenciaActiva(h) || beneficioActivo(h)) return null;
  return `«${h.resistenciaElegida}» no es uno de los ${h.resistenciaVariable.beneficios?.length ? 'beneficios' : 'tipos'} que deja elegir`;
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
  'conjuro-transmutacion': 'Se cambia al lanzar un conjuro de transmutación con un espacio de conjuro',
};
