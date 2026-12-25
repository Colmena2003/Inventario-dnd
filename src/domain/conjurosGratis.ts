// Los rasgos de clase y subclase que dejan lanzar un conjuro sin gastar espacio, y no lo dicen con la frase que ya lee
// `conjurosDeFrase` (conjurosSubclase.ts): cuántas veces, con qué descanso vuelven y si el conjuro es solo de ese rasgo.
// Los pone en la ficha `conConjurosDeSubclase` y los tiene al día `ajustarUsosPorNivel`. Puro.

import type { Caracteristica, HabilidadPj, Personaje } from './tipos';
import { modsHabilidades } from './efectos';
import { bonoCompetencia } from './reglas';
import { modsDeCar } from './rasgosCaseros';

interface Cuenta { nivel: number; pb: number; mod: Record<Caracteristica, number> }

export interface ConjuroGratis {
  /** De quién es (id de clase o subclase) y cómo se llama el rasgo. */
  de: string;
  rasgo: string;
  /** Sus conjuros; «elegidos», los de la opción elegida en la subclase (la tierra del Círculo de la tierra). */
  conjuros: string[] | 'elegidos';
  usos: (x: Cuenta) => number;
  descanso: 'largo' | 'corto';
  /** «without preparing the spell»: solo se lanza así, no con espacios. Va aparte del que ya tenga de su clase. */
  suelto?: true;
  /** «cast one of the following spells»: un uso para todos. */
  juntos?: true;
  car?: Caracteristica;
}

const uno = () => 1;
/** «a number of times equal to your … modifier (minimum of once)» */
const segun = (k: Caracteristica) => (x: Cuenta) => Math.max(1, x.mod[k]);

export const CONJUROS_GRATIS: ConjuroGratis[] = [
  ...['subclase:artificer-alchemist-tce', 'subclase:artificer-alchemist-2024-efa'].map((de): ConjuroGratis => ({ de, rasgo: 'Restorative Reagents', conjuros: ['Lesser Restoration'], usos: segun('int'), descanso: 'largo', suelto: true, car: 'int' })),
  { de: 'subclase:artificer-alchemist-tce', rasgo: 'Chemical Mastery', conjuros: ['Greater Restoration', 'Heal'], usos: uno, descanso: 'largo', suelto: true, car: 'int' },
  { de: 'subclase:artificer-alchemist-2024-efa', rasgo: 'Chemical Mastery', conjuros: ["Tasha's Bubbling Cauldron"], usos: uno, descanso: 'largo', suelto: true, car: 'int' },
  { de: 'subclase:artificer-cartographer-2024-efa', rasgo: 'Mapping Magic', conjuros: ['Faerie Fire'], usos: segun('int'), descanso: 'largo' },
  { de: 'subclase:artificer-cartographer-2024-efa', rasgo: 'Superior Atlas', conjuros: ['Find the Path'], usos: uno, descanso: 'largo', suelto: true, car: 'int' },
  { de: 'subclase:artificer-reanimator-2024-rhw', rasgo: 'Refined Reanimation', conjuros: ['Raise Dead'], usos: uno, descanso: 'largo', suelto: true, car: 'int' },
  // «you cast the augury or clairvoyance spell… After you cast either spell in this way, you can't use this feature again until… short or long rest»
  { de: 'subclase:barbarian-ancestral-guardian-xge', rasgo: 'Consult the Spirits', conjuros: ['Augury', 'Clairvoyance'], usos: uno, descanso: 'corto', suelto: true, juntos: true, car: 'sab' },
  // «You learn the spell Evard's black tentacles»
  { de: 'subclase:warlock-fathomless-tce', rasgo: 'Grasping Tentacles', conjuros: ["Evard's Black Tentacles"], usos: uno, descanso: 'largo' },
  { de: 'subclase:warlock-archfey-2024', rasgo: 'Steps of the Fey', conjuros: ['Misty Step'], usos: segun('car'), descanso: 'largo' },
  { de: 'subclase:druid-dreams-xge', rasgo: 'Walker in Dreams', conjuros: ['Dream', 'Scrying', 'Teleportation Circle'], usos: uno, descanso: 'largo', suelto: true, juntos: true, car: 'sab' },
  { de: 'subclase:druid-stars-tce', rasgo: 'Star Map', conjuros: ['Guidance', 'Guiding Bolt'], usos: (x) => x.pb, descanso: 'largo' },
  { de: 'subclase:druid-stars-2024', rasgo: 'Star Map', conjuros: ['Guidance', 'Guiding Bolt'], usos: segun('sab'), descanso: 'largo' },
  // «You can cast one of the level 1+ spells that you have prepared from your Circle Spells feature»
  { de: 'subclase:druid-land-2024', rasgo: 'Natural Recovery', conjuros: 'elegidos', usos: uno, descanso: 'largo', juntos: true },
  ...['subclase:ranger-fey-wanderer-tce', 'subclase:ranger-fey-wanderer-2024'].map((de): ConjuroGratis => ({ de, rasgo: 'Misty Wanderer', conjuros: ['Misty Step'], usos: segun('sab'), descanso: 'largo' })),
  // «you know summon fey»: su lanzamiento gratis va con el botón del rasgo, que lo trae sin concentración (companeros.ts)
  { de: 'subclase:ranger-fey-wanderer-tce', rasgo: 'Fey Reinforcements', conjuros: ['Summon Fey'], usos: () => 0, descanso: 'largo' },
  // La columna «Favored Enemy» de su tabla: 2, y uno más a los niveles 5, 9, 13 y 17
  { de: 'clase:ranger-2024', rasgo: 'Favored Enemy', conjuros: ["Hunter's Mark"], usos: (x) => bonoCompetencia(x.nivel), descanso: 'largo' },
  { de: 'subclase:fighter-psi-warrior-tce', rasgo: 'Telekinetic Master', conjuros: ['Telekinesis'], usos: uno, descanso: 'largo', suelto: true, car: 'int' },
  { de: 'subclase:fighter-psi-warrior-2024', rasgo: 'Telekinetic Master', conjuros: ['Telekinesis'], usos: uno, descanso: 'largo', car: 'int' },
  { de: 'subclase:wizard-transmutation', rasgo: 'Shapechanger', conjuros: ['Polymorph'], usos: uno, descanso: 'corto', suelto: true, car: 'int' },
  // «You can cast the Illusion version of each spell without expending a spell slot»: uno de cada
  { de: 'subclase:wizard-illusionist-2024', rasgo: 'Phantasmal Creatures', conjuros: ['Summon Beast', 'Summon Fey'], usos: uno, descanso: 'largo' },
  // «requiring no spell components and using Dexterity as the spellcasting modifier»
  { de: 'subclase:rogue-phantom-2024-rhw', rasgo: 'Voice of Death', conjuros: ['Speak with Dead'], usos: uno, descanso: 'corto', suelto: true, car: 'des' },
];

const norm = (s: string) => s.trim().toLowerCase().replace(/[’`]/g, "'");
const INSIGNIA = /^clase:wizard(?:-2024)?:conjuros:\d+:signature-spells/;

/** El origen de los que van aparte: así no se mezclan con los de su clase, y se van con su rasgo. */
export const origenGratis = (x: Pick<ConjuroGratis, 'de' | 'rasgo' | 'suelto' | 'conjuros'>) =>
  (x.suelto ? `${x.de}:gratis:${norm(x.rasgo).replace(/[^a-z0-9]+/g, '-')}` : x.conjuros === 'elegidos' ? `${x.de}:conjuros-elegidos` : x.de);

/** De qué rasgo son los lanzamientos gratis de ese conjuro de la ficha. */
const reglaDe = (h: Pick<HabilidadPj, 'origen' | 'nombre'>) =>
  (h.origen ? CONJUROS_GRATIS.find((x) => origenGratis(x) === h.origen && (x.conjuros === 'elegidos' || x.conjuros.some((n) => norm(n) === norm(h.nombre)))) : undefined);

export function usosGratisDe(p: Personaje, x: ConjuroGratis, nivel: number): number {
  return x.usos({ nivel, pb: bonoCompetencia(p.clases.reduce((n, c) => n + c.nivel, 0)), mod: modsDeCar(p, modsHabilidades(p)) });
}

/** Con otro máximo, lo gastado sigue gastado. */
export const conMaximo = (h: Pick<HabilidadPj, 'usos' | 'usosMax'> | undefined, max: number) =>
  Math.max(0, Math.min(max, h?.usosMax != null ? (h.usos ?? h.usosMax) + max - h.usosMax : max));

const clasePropia = (p: Personaje, de: string) => p.clases.find((c) => c.subclaseId === de) ?? (de === 'clase:ranger-2024' ? p.clases.find((c) => /^(?:explorador|ranger)/i.test(c.clase)) : undefined);

/** Los lanzamientos gratis al día de un conjuro de la ficha (suben con el nivel y la característica); el mismo si no cambian. */
export function gratisAlDia(p: Personaje, h: HabilidadPj): HabilidadPj {
  if (!h.conjuro?.nivel) return h;
  // Conjuros insignia (mago 20): «you can cast each of them once at level 3 without expending a spell slot… Short or Long Rest»
  if (h.origen && INSIGNIA.test(h.origen)) return h.usosMax != null ? h : { ...h, usosGratis: true, usosMax: 1, usos: 1, recarga: 'Descanso corto' };
  const x = h.usosMax != null ? reglaDe(h) : undefined, c = x && clasePropia(p, x.de);
  if (!x || !c) return h;
  const max = usosGratisDe(p, x, c.nivel);
  return max === h.usosMax ? h : { ...h, usosMax: max, usos: conMaximo(h, max) };
}

/** Al bajar un nivel: sin el rasgo que los daba (Misty Wanderer), el conjuro sigue en la ficha y sus lanzamientos gratis se van. */
export function sinGratisDe(antes: Personaje, p: Personaje): Personaje {
  const tiene = (q: Personaje, rasgo: string) => !!q.habilidades?.some((h) => !h.conjuro && norm(h.nombre) === norm(rasgo));
  const perdido = (h: HabilidadPj) => { const x = h.usosGratis ? reglaDe(h) : undefined; return !!x && !x.suelto && tiene(antes, x.rasgo) && !tiene(p, x.rasgo); };
  if (!p.habilidades?.some(perdido)) return p;
  return { ...p, habilidades: p.habilidades.map((h) => {
    if (!perdido(h)) return h;
    const { usosGratis: _g, usosMax: _m, usos: _u, recarga: _r, ...sin } = h;
    return sin;
  }) };
}

/** Los demás conjuros que comparten el uso con ese («one of the following spells»): se gastan a la vez. */
export function gastaJuntos(p: Personaje, h: HabilidadPj): Personaje {
  const x = reglaDe(h);
  if (!x?.juntos) return p;
  return { ...p, habilidades: p.habilidades?.map((y) => (y.id !== h.id && y.origen === h.origen && y.usosMax != null && y.conjuro?.nivel ? { ...y, usos: Math.max(0, (y.usos ?? y.usosMax) - 1) } : y)) };
}
