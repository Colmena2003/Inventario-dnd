// Subrazas de 2014 cuyo aumento de característica SUSTITUYE al de su raza, y que al juntarlas (razas.ts, `fusionarSubraza`)
// salían con los dos sumados: el tiefling de Zariel con +4 CAR. También las marcas de Eberron, que cambian todos los rasgos
// de la raza menos edad, tamaño y velocidad, y conservaban sus competencias. Los textos importados no traen el aumento: los
// valores son los de cada manual (EGW, ERLW, MTF, SCAG).

import type { EleccionCaracteristica } from '../../src/domain/compendio';
import type { Caracteristica, Modificador } from '../../src/domain/tipos';

type Aumento = Partial<Record<Caracteristica, number>>;
interface Arreglo {
  car: Aumento;
  /** No reparte ningún punto: los que tenía eran de la raza. */
  sinEleccion?: true;
  /** Las competencias en habilidades de la raza no son suyas (Skill Versatility, Menacing). */
  sinHabilidades?: true;
}

const ARREGLOS: Record<string, Arreglo> = {
  'Dragonborn (Draconblood)@2014': { car: { int: 2, car: 1 } },
  'Dragonborn (Ravenite)@2014': { car: { fue: 2, con: 1 } },
  // El +1 a elegir de la Detección sí es suyo
  'Half-Elf (Variant; Mark of Detection)@2014': { car: { sab: 2 }, sinHabilidades: true },
  'Half-Elf (Variant; Mark of Storm)@2014': { car: { car: 2, des: 1 }, sinEleccion: true, sinHabilidades: true },
  'Half-Orc (Variant; Mark of Finding)@2014': { car: { sab: 2, con: 1 }, sinHabilidades: true },
  'Tiefling (Dispater)@2014': { car: { car: 2, des: 1 } },
  'Tiefling (Fierna)@2014': { car: { car: 2, sab: 1 } },
  'Tiefling (Glasya)@2014': { car: { car: 2, des: 1 } },
  'Tiefling (Levistus)@2014': { car: { car: 2, con: 1 } },
  'Tiefling (Zariel)@2014': { car: { car: 2, fue: 1 } },
  // Los del SCAG: INT +1 y +2 a elegir entre CAR (el de siempre) y DES (el salvaje)
  "Tiefling (Variant; Devil's Tongue)@2014": { car: { int: 1 } },
  'Tiefling (Variant; Hellfire)@2014': { car: { int: 1 } },
  'Tiefling (Variant; Infernal Legacy)@2014': { car: { int: 1 } },
  'Tiefling (Variant; Winged)@2014': { car: { int: 1 } },
};

/** Las habilidades a elegir que dice su texto: el Ancestral Legacy de los linajes, que no traía ninguna, y la Skill Versatility de los
 *  semielfos del SCAG, que se sumaba a la del semielfo. */
const HABILIDADES: Record<string, number> = {
  'Dhampir@2014': 2, 'Reborn@2014': 2,
  'Half-Elf (Variant; Drow Descent)@2014': 2, 'Half-Elf (Variant; Moon Elf or Sun Elf Descent)@2014': 2, 'Half-Elf (Variant; Wood Elf Descent)@2014': 2,
};

/** «Two different ability scores of your choice increase by 1»: los dos puntos no caben en la misma. */
const DOS_DISTINTAS = /^(?:Half-Elf|Human \(Variant\))/;

/** «One ability score of your choice increases by 2» (Custom Lineage, Tasha) y «+2 a CAR o DES» del tiefling del SCAG: los dos puntos van juntos. */
const EN_UNA = /^(?:Custom Lineage|Tiefling \(Variant;)/;
const enUna = <T extends ConAumentos>(nombre: string, edicion: string, r: T): T =>
  edicion === '2014' && r.eleccion?.puntos === 2 && EN_UNA.test(nombre) ? { ...r, eleccion: { ...r.eleccion, enUna: true } } : r;

interface ConAumentos { modificadores: Modificador[]; eleccion?: EleccionCaracteristica; eligeHabilidades?: number }

/** La raza con su aumento y sus competencias, sin los de la raza a la que sustituye. Aplicarla dos veces da lo mismo. */
export function corregirAumentos<T extends ConAumentos>(nombre: string, edicion: string, raza: T): T {
  return enUna(nombre, edicion, corregirSinUna(nombre, edicion, raza));
}

function corregirSinUna<T extends ConAumentos>(nombre: string, edicion: string, raza: T): T {
  const a = ARREGLOS[`${nombre}@${edicion}`], hab = HABILIDADES[`${nombre}@${edicion}`];
  const r = hab ? { ...raza, eligeHabilidades: hab } : raza;
  if (!a) return edicion === '2014' && r.eleccion?.puntos === 2 && DOS_DISTINTAS.test(nombre) ? { ...r, eleccion: { ...r.eleccion, maxCada: 1 } } : r;
  const suyos = Object.entries(a.car).map(([c, valor]) => ({ objetivo: `car:${c}`, valor, hasta: 20 }) as Modificador);
  const out = { ...r, modificadores: [...suyos, ...r.modificadores.filter((m) => !m.objetivo.startsWith('car:') && !(a.sinHabilidades && m.objetivo === 'compHab'))] };
  if (a.sinEleccion) delete out.eleccion;
  if (a.sinHabilidades) delete out.eligeHabilidades;
  return out;
}

/** Las razas con arreglo, para comprobar que siguen existiendo. */
export const AUMENTOS_CORREGIDOS = [...Object.keys(ARREGLOS), ...Object.keys(HABILIDADES)];
