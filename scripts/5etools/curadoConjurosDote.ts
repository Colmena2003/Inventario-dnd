// Lo que `additionalSpells` de 5etools dice mal o no dice de los conjuros de las dotes, corregido con el texto de la propia
// dote: los que se lanzan gratis y venían solo como preparados, el descanso con el que vuelven, la característica con la que
// se lanzan y los que faltan. La clave es el nombre de la dote y su edición. `curadoConjurosDote.test.ts` lo compara con el
// texto de todas las dotes que dan conjuros.

import type { ConjuroOtorgado, ConjurosOtorgados } from '../../src/domain/conjurosOtorgados';
import type { Caracteristica } from '../../src/domain/tipos';
import { conEspacios } from './curadoConjurosRaza';

const MENTALES: Caracteristica[] = ['int', 'sab', 'car'];
type Lista = ConjurosOtorgados[];

const conCar = (car: ConjurosOtorgados['car']) => (l: Lista): Lista => l.map((x) => ({ ...x, car }));
/** Todos los de nivel, gratis una vez por ese descanso. */
const gratis = (uso: 'largo' | 'corto', car?: ConjurosOtorgados['car']) => (l: Lista): Lista =>
  l.map((x) => ({ ...x, ...(car ? { car } : {}), conjuros: x.conjuros.map((c) => (c.uso === 'conocido' ? c : { ...c, uso, usos: 1 })) }));
const anade = (...mas: ConjuroOtorgado[]) => (l: Lista): Lista =>
  l.map((x) => ({ ...x, conjuros: [...x.conjuros, ...mas.filter((c) => !x.conjuros.some((y) => y.nombre && y.nombre === c.nombre))].sort((a, b) => a.desde - b.desde) }));
const largo = (nombre: string, desde: number): ConjuroOtorgado => ({ nombre, desde, uso: 'largo', usos: 1 });

const RUNAS = ['Fog Cloud', 'Inflict Wounds', 'Chromatic Orb', 'Disguise Self', 'Burning Hands', 'Speak With Animals', 'Armor Of Agathys', 'Goodberry', 'Longstrider', 'Command', 'Entangle', 'Sanctuary', 'Thunderwave'];
/** Una runa más cada vez que sube la mitad de su competencia: niveles 1, 9 y 17. */
const runa = (desde: number): ConjuroOtorgado => ({ elige: { niveles: [], de: RUNAS, cuantos: 1 }, desde, uso: 'largo', usos: 1 });

/** Los dos trucos de tres y el conjuro de nivel 1 de cada universidad de Strixhaven: 5etools los trae en tres listas por universidad. */
function strixhaven(l: Lista): Lista {
  const r = new Map<string, Lista>();
  for (const x of l) { const n = (x.lista ?? '').replace(/ \d$/, ''); r.set(n, [...(r.get(n) ?? []), x]); }
  return [...r].map(([lista, xs]) => {
    const trucos = [...new Set(xs.flatMap((x) => x.conjuros.filter((c) => c.uso === 'conocido' && c.nombre).map((c) => c.nombre!)))].sort();
    if (!trucos.length) return { ...xs[0], lista };
    return { lista, car: MENTALES, conjuros: [{ elige: { niveles: [], de: trucos, cuantos: 2 }, desde: 1, uso: 'conocido' }, ...xs[0].conjuros.filter((c) => c.uso !== 'conocido')] };
  });
}

const CORRECCIONES: Record<string, (l: Lista) => Lista> = {
  // «You can cast it without a spell slot, and you must finish a Long Rest…», con la característica que sube la dote
  'Treacherous Allure@2024': gratis('largo', 'heredada'),
  'Vampire Touched@2024': gratis('largo', 'heredada'),
  'Boon of Revelry@2024': gratis('largo', 'heredada'),
  'Boon of Misty Escape@2024': conCar('heredada'),
  'Cloying Mists@2024': conCar('heredada'),
  'Enclave Magic@2024': conCar('heredada'),
  'Ritual Caster@2024': conCar('heredada'),
  // «You learn the Ray of Frost cantrip. If you already know it, you learn a different Wizard cantrip»
  'Cold Caster@2024': (l) => l.map((x) => ({ ...x, lista: x.conjuros[0].nombre ?? 'Wizard Cantrip', car: 'heredada' })),
  'Light Bringer@2024': conCar('heredada'),
  'Mark of Detection@2024': anade(largo('Detect Poison And Disease', 1)),
  // «when you finish a Short or Long Rest»; y además de los de la tabla, uno de hechicero de nivel 8 o menor
  'Boon of Siberys@2024': (l) => {
    const hechicero: ConjurosOtorgados = { lista: 'Sorcerer Spells', car: MENTALES, conjuros: [{ elige: { niveles: [1, 2, 3, 4, 5, 6, 7, 8], clases: ['Hechicero'], cuantos: 1 }, desde: 1, uso: 'corto', usos: 1 }] };
    return [...gratis('corto')(l.filter((x) => x.lista !== hechicero.lista)), hechicero];
  },
  'Fey Teleportation@2014': gratis('corto'),
  // «spells that you can cast as rituals»: solo como ritual, sin límite y con el libro en la mano
  'Ritual Caster@2014': (l) => l.map((x) => ({ ...x, conjuros: x.conjuros.map(({ usos: _u, ...c }) => ({ ...c, uso: 'ritual' as const })) })),
  'Rune Shaper@2014': (l) => l.map((x) => ({ ...x, car: MENTALES, conjuros: [...x.conjuros.filter((c) => c.nombre === 'Comprehend Languages'), runa(1), runa(9), runa(17)] })),
  'Strixhaven Initiate@2014': strixhaven,
  // La característica es la que se eligió con otra dote (Magic Initiate, Familiar Friend, Scion of the Outer Planes): se vuelve a decir cuál es
  'Magic Connoisseur@2024': conCar(MENTALES),
  'Warlike Familiar@2024': conCar(MENTALES),
  'Outlands Envoy@2014': conCar(MENTALES),
};

/** Los conjuros de una dote, corregidos con lo que dice su texto. */
export function corregirConjurosDote(nombre: string, edicion: string, texto: string, lista: Lista | undefined): Lista | undefined {
  const c = CORRECCIONES[`${nombre}@${edicion}`];
  return conEspacios(texto, lista && c ? c(lista) : lista);
}

/** Las dotes con corrección, para comprobar que siguen existiendo. */
export const DOTES_CORREGIDAS = Object.keys(CORRECCIONES);
