// A quién puede afectar un conjuro según el tipo de criatura (Inmovilizar persona: solo humanoides; Curar heridas en
// 2014: ni muertos vivientes ni constructos). Se lee de su texto en inglés, el del compendio: «Choose a humanoid…»,
// «This spell has no effect on undead or constructs». Puro.

import { actorDe } from './actor';
import { norm } from './texto';
import type { Estado } from './tipos';

export type TipoCriatura = 'humanoide' | 'bestia' | 'muerto viviente' | 'constructo' | 'celestial' | 'elemental' | 'feerico' | 'infernal' | 'aberracion' | 'monstruosidad';

/** Cómo se dice cada tipo, en inglés (el compendio) y en castellano (lo que escribe el Máster). */
const NOMBRES: Record<TipoCriatura, RegExp> = {
  humanoide: /\bhumanoid/,
  bestia: /\bbeast|\bbestia/,
  'muerto viviente': /\bundead|muerto viviente|muertos vivientes|no muerto/,
  constructo: /\bconstruct/,
  celestial: /\bcelestial/,
  elemental: /\belemental/,
  feerico: /\bfey\b|\bfeeric|\bhada/,
  infernal: /\bfiend|\binfernal|\bdemonio|\bdiablo/,
  aberracion: /\baberration|\baberracion/,
  monstruosidad: /\bmonstrosity|\bmonstruosidad/,
};

export interface RequisitoTipo {
  /** Solo a criaturas de este tipo. */
  solo?: TipoCriatura;
  /** A ninguna de estos tipos. */
  no?: TipoCriatura[];
}

const bajo = (t: string) => norm(t).toLowerCase();
const tipoDeTexto = (t: string): TipoCriatura | undefined => (Object.keys(NOMBRES) as TipoCriatura[]).find((k) => NOMBRES[k].test(bajo(t)));

/** Lo que pide el texto de un conjuro; null si vale para cualquiera. */
export function requisitoTipo(descripcion: string | undefined): RequisitoTipo | null {
  if (!descripcion) return null;
  const d = bajo(descripcion);
  const r: RequisitoTipo = {};
  const solo = /\b(?:choose|charm|beguile|target|touch)\s+(?:a|an|one)\s+(humanoid|beast)\b/.exec(d);
  if (solo) r.solo = tipoDeTexto(solo[1]);
  const no = /(?:has no effect on|doesn't affect|does not affect)[^.]*/.exec(d) ?? /\b(?:undead|constructs?)[^.]{0,40}(?:aren't|are not) affected/.exec(d);
  if (no) {
    const tipos = (['muerto viviente', 'constructo'] as TipoCriatura[]).filter((k) => NOMBRES[k].test(no[0]));
    if (tipos.length) r.no = tipos;
  }
  return r.solo || r.no ? r : null;
}

/** El tipo de un actor: los personajes son humanoides; una criatura, el de su ficha del bestiario. */
export function tipoDeActor(e: Estado, id: string): TipoCriatura | undefined {
  const a = actorDe(e, id);
  if (!a) return undefined;
  if (a.tipo === 'personaje') return 'humanoide';
  return a.plantilla?.tipo ? tipoDeTexto(a.plantilla.tipo) : undefined;
}

/** Por qué el conjuro no le hace nada a ese actor («no es humanoide»); null si le afecta o no se sabe su tipo. */
export function motivoTipo(e: Estado, id: string, req: RequisitoTipo | null): string | null {
  if (!req) return null;
  const t = tipoDeActor(e, id);
  if (!t) return null;
  if (req.solo && t !== req.solo) return `no es ${req.solo}`;
  if (req.no?.includes(t)) return `es ${t}`;
  return null;
}

/** Por qué un rasgo que solo afecta a esos tipos no le hace nada; null si le afecta o no se sabe su tipo. */
export function motivoTipos(e: Estado, id: string, solo: readonly TipoCriatura[] | undefined): string | null {
  if (!solo) return null;
  const t = tipoDeActor(e, id) ?? actorDe(e, id)?.plantilla?.tipo?.toLowerCase();
  return !t || (solo as readonly string[]).includes(t) ? null : `es ${t}`;
}
