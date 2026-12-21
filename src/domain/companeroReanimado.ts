// Compañero reanimado del Reanimador (artífice 2024, Ravenloft: The Horrors Within). Las modificaciones que el artífice
// elige en el creador y al subir de nivel (decisiones.ts: «Modificación del compañero», una a nivel 5 y otra a nivel 9)
// cambian la ficha del compañero que se añade al bestiario (compendioCriaturas.ts, `fichaInvocada`):
//   - Ferocity: el Dreadful Swipe pasa a 1d6.
//   - Bloated: Grande; su Dreadful Swipe empuja 10 pies a Grande o menor; su Death Burst suma tu INT.
//   - Gaunt: velocidad 45 pies y trepar 45; el aura de miedo de 10 pies (salvación de SAB con tu CD).
//   - Moist: nadar igual a su velocidad; pasa por huecos de 1 pulgada; quien lo golpee a 10 pies recibe ácido = tu INT.
//   - Arcane Conduit: es del artífice (su INT al daño de sus conjuros, mecanicasRasgo.ts), no cambia al compañero.
// Y por nivel: Improved Reanimation (9), Death Burst de 4d4 y su daño necrótico ignora la resistencia.
//
// [RHW] «Whenever you create a Reanimated Companion, it gains one of the following options of your choice; choose when
// you create the companion.» La app fija la elección en la ficha (decidido el 2026-12-01, novedades): el compañero sale
// con las que tenga elegidas el artífice.

import type { FichaCompendio } from './compendioCriaturas';
import type { HabilidadCriatura, Personaje } from './tipos';

export const CLAVE_COMPANERO_REANIMADO = 'reanimated companion|rhw';
const REANIMADOR = 'subclase:artificer-reanimator-2024-rhw';

/** Las modificaciones que cambian la ficha del compañero, por su nombre en el libro. */
export const MODIFICACIONES_COMPANERO = ['Ferocity', 'Bloated', 'Gaunt', 'Moist'] as const;
/** Las que no tocan al compañero sino al artífice (su mecánica va en la opción del creador). */
export const MODIFICACIONES_DEL_ARTIFICE = ['Arcane Conduit'] as const;

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** Las modificaciones que tiene elegidas el artífice (los rasgos de opción que el creador puso en su ficha). */
export function modificacionesDe(p: Pick<Personaje, 'habilidades'>): string[] {
  const todas = [...MODIFICACIONES_COMPANERO, ...MODIFICACIONES_DEL_ARTIFICE];
  const r = (p.habilidades ?? []).flatMap((h) => {
    if (!h.compendioId?.startsWith(REANIMADOR)) return [];
    const m = todas.find((o) => h.compendioId!.endsWith(`:${slug(o)}`));
    return m ? [m] : [];
  });
  return [...new Set(r)].sort();
}

const conTexto = (h: HabilidadCriatura, extra: string): HabilidadCriatura => ({ ...h, descripcion: `${h.descripcion ?? ''} ${extra}`.trim() });

/**
 * La ficha del compañero con sus modificaciones y lo que da el nivel de artífice. `mod` es el modificador de INT del
 * artífice. Cambia la ficha que recibe (es ya una copia: la de `fichaInvocada`).
 */
export function aplicarModificaciones(f: FichaCompendio, opciones: readonly string[], nivelClase: number, mod: number): FichaCompendio {
  const tiene = (o: string) => opciones.includes(o);
  const caminar = Number(f.velocidad?.match(/\d+/)?.[0] ?? 30);
  f.habilidades = f.habilidades.map((h) => {
    if (h.nombre === 'Dreadful Swipe' && h.ataque) {
      let x = h;
      if (tiene('Ferocity')) x = { ...x, ataque: { ...x.ataque!, danos: x.ataque!.danos.map((d, i) => (i === 0 ? { ...d, caras: 6 } : d)) }, descripcion: x.descripcion?.replace(/1d4/, '1d6') };
      if (tiene('Bloated')) x = conTexto(x, '(Bloated) If the target is Large or smaller, it is pushed up to 10 feet away from the companion.');
      return x;
    }
    if (h.nombre === 'Death Burst') {
      let t = h.descripcion ?? '';
      if (nivelClase >= 9) t = t.replace(/\b2d4\b/, '4d4');
      if (tiene('Bloated') && mod) t = t.replace(/\b(\d+d4)( Necrotic)/, `$1 + ${mod}$2`);
      if (nivelClase >= 9) t = `${t} (Improved Reanimation) Its Necrotic damage ignores Resistance.`;
      return { ...h, descripcion: t };
    }
    return h;
  });
  if (nivelClase >= 9) f.notas = [f.notas, 'Improved Reanimation: el daño necrótico del compañero ignora la resistencia.'].filter(Boolean).join('\n');
  if (tiene('Bloated')) f.tamano = 'Grande';
  const vel = tiene('Gaunt') ? 45 : caminar;
  const extra = [tiene('Gaunt') ? `trepar ${vel} pies` : '', tiene('Moist') ? `nadar ${vel} pies` : ''].filter(Boolean);
  if (tiene('Gaunt') || tiene('Moist')) f.velocidad = [`${vel} pies`, ...extra].join(', ');
  const rasgo = (id: string, nombre: string, descripcion: string): HabilidadCriatura => ({ id, tipo: 'rasgo', nombre, descripcion, automatizacion: 'texto' });
  if (tiene('Gaunt')) f.habilidades.push(rasgo('mod-gaunt', 'Gaunt', 'It can climb difficult surfaces, including along ceilings, without needing to make an ability check. Whenever a creature of your choice starts its turn within a 10-foot Emanation originating from the companion, the creature must succeed on a Wisdom saving throw against your spell save DC or have the Frightened condition until the start of its next turn.'));
  if (tiene('Moist')) f.habilidades.push(rasgo('mod-moist', 'Moist', `It can move through a space as narrow as 1 inch without expending extra movement. Whenever the companion is hit by an attack roll from a creature within 10 feet of itself, the attacker takes ${Math.max(0, mod)} Acid damage.`));
  if (opciones.length) f.nombre = `${f.nombre} · ${opciones.join(', ')}`;
  return f;
}
