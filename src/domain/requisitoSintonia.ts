// [5e] «Requires attunement by a sorcerer, warlock, or wizard»: quién puede sintonizarse con un objeto mágico. Se lee de la
// primera línea de su descripción (la del compendio, que el objeto lleva consigo), así vale con los que ya tienen los
// personajes. Solo se comprueba lo que la ficha sabe: clase, lanzador de conjuros, raza y el Belt of Dwarvenkind. Lo que no
// sabe (alineamiento, gremio, una marca de dragón, «a creature the sword deems worthy») no bloquea: lo decide el Máster. Puro.

import { claseEnRegla, datosClase } from './catalogo';
import { CLASE_INGLES } from './compendioEfectos';
import { edicionPj } from './ediciones';
import { rasgoDe } from './pasivasNivel';
import { norm } from './texto';
import type { Estado, Objeto, Personaje } from './tipos';

export interface RequisitoSintonia {
  /** Clases que valen, como las conocen las reglas: «Mago», «Paladín». */
  clases: string[];
  /** «a spellcaster»: quien pueda lanzar al menos un conjuro. */
  lanzador: boolean;
  razas: ('enano' | 'elfo' | 'semielfo' | 'forjado')[];
  /** «a Creature Attuned to a Belt of Dwarvenkind» (Dwarven Thrower 2024). */
  cinturonEnano: boolean;
}

const CLASES: Record<string, string> = { ...CLASE_INGLES, artificer: 'Artífice' };
const RAZAS: Record<string, RequisitoSintonia['razas'][number]> = { dwarf: 'enano', elf: 'elfo', 'half-elf': 'semielfo', warforged: 'forjado' };
const RAZA: Record<RequisitoSintonia['razas'][number], RegExp> = {
  enano: /\b(enan[oa]|dwarf|duergar)/,
  elfo: /^(?!.*(semi|half)).*\b(elf[oa]?|drow|eladrin|shadar)/,
  semielfo: /(semielf|semi-elf|half-elf|half elf)/,
  forjado: /(forjad|warforged)/,
};
/** «evil», «non-evil», «lawful good»… delante de la clase: el alineamiento no está en la ficha. */
const ALINEADO = /^(?:non-)?(?:evil|good|lawful|chaotic|neutral)(?: (?:evil|good|neutral))? /;

/** Lo que pide su descripción. Null si no pide nada o si pide algo que la ficha no puede comprobar. */
export function requisitoSintonia(descripcion: string | undefined): RequisitoSintonia | null {
  const m = /requires attunement by (.+?)\.?(?:\n|$)/i.exec(descripcion ?? '');
  if (!m) return null;
  const frase = m[1].trim().toLowerCase().replace(/\s+of (?:[\w-]+ )+alignment$/, '');
  if (/^the |who must/.test(frase)) return null;
  const r: RequisitoSintonia = { clases: [], lanzador: false, razas: [], cinturonEnano: false };
  for (const trozo of frase.split(/,\s*(?:or\s+)?|\s+or\s+/)) {
    const t = trozo.trim().replace(/^an? /, '').replace(ALINEADO, '');
    if (Object.hasOwn(CLASES, t)) r.clases.push(CLASES[t]);
    else if (t === 'spellcaster') r.lanzador = true;
    else if (Object.hasOwn(RAZAS, t)) r.razas.push(RAZAS[t]);
    else if (t === 'creature attuned to a belt of dwarvenkind') r.cinturonEnano = true;
    else return null;
  }
  return r;
}

/** «hechicero, brujo o mago». */
function describir(r: RequisitoSintonia): string {
  const l = [...r.clases.map((c) => c.toLowerCase()), ...(r.lanzador ? ['lanzador de conjuros'] : []), ...r.razas, ...(r.cinturonEnano ? ['quien esté sintonizado con un Belt of Dwarvenkind'] : [])];
  return l.length < 2 ? l[0] ?? '' : `${l.slice(0, -1).join(', ')} o ${l[l.length - 1]}`;
}

const sinNivelUno = /^(palad|explorador|guardabosque)/i;
/** Puede lanzar al menos un conjuro: una clase lanzadora (el paladín y el explorador de 2014, desde el nivel 2) o un rasgo que da uno. */
function esLanzador(e: Pick<Estado, 'party'>, p: Personaje): boolean {
  const ed = edicionPj(e, p);
  return p.clases.some((c) => {
    const n = claseEnRegla(c.cuentaComo ?? c.clase);
    return !!datosClase(n)?.conjuros && !(ed === '2014' && c.nivel < 2 && sinNivelUno.test(n));
  }) || !!p.habilidades?.some((h) => h.conjuro);
}

/**
 * Por qué no puede sintonizarse con él; null si puede. [2014] El artífice de nivel 14 (Magic Item Savant: «You ignore all
 * class, race, spell, and level requirements on attuning to or using a magic item») y el pícaro ladrón de nivel 13 (Use Magic
 * Device: «ignore all class, race, and level requirements on the use of magic items») se los saltan.
 */
export function motivoRequisitoSintonia(e: Pick<Estado, 'party' | 'objetos'>, p: Personaje, o: Pick<Objeto, 'nombre' | 'descripcion'>): string | null {
  const r = requisitoSintonia(o.descripcion);
  if (!r) return null;
  if (rasgoDe(p, /^magic item savant$/) || (edicionPj(e, p) === '2014' && rasgoDe(p, /^use magic device$/))) return null;
  const clases = p.clases.map((c) => norm(claseEnRegla(c.cuentaComo ?? c.clase)));
  const ingles = Object.fromEntries(Object.entries(CLASES).map(([en, es]) => [norm(es), en]));
  const raza = norm(p.raza ?? '');
  const vale =
    r.clases.some((c) => clases.some((x) => x === norm(c) || x === ingles[norm(c)])) ||
    (r.lanzador && esLanzador(e, p)) ||
    r.razas.some((x) => RAZA[x].test(raza)) ||
    (r.cinturonEnano && e.objetos.some((x) => x.sintonizado && x.propietario.tipo === 'personaje' && x.propietario.id === p.id && /^belt of dwarvenkind$/i.test(x.nombre.trim())));
  return vale ? null : `${o.nombre} solo se puede sintonizar siendo ${describir(r)}`;
}
