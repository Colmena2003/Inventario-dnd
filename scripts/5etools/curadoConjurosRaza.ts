// Lo que `additionalSpells` de 5etools dice mal o no dice de los conjuros de raza, corregido con el texto del propio rasgo:
// usos («Once you cast… until you finish a long rest» que venían como a voluntad o conocidos), conjuros de nivel 3 que
// faltaban, la característica y los que además se lanzan con espacios. La clave es el nombre de la raza y su edición.
// `curadoConjurosRaza.test.ts` compara el resultado con el texto de todas las razas.

import type { ConjuroOtorgado, ConjurosOtorgados } from '../../src/domain/conjurosOtorgados';
import type { Caracteristica } from '../../src/domain/tipos';

interface Correccion {
  /** Una vez por descanso largo (o corto), por su nombre. */
  largo?: string[];
  corto?: string[];
  /** Los que faltan. */
  anade?: ConjuroOtorgado[];
  /** Se lanzan como si fueran de ese nivel. */
  aNivel?: Record<string, number>;
  car?: Caracteristica[];
  /** La raza no da conjuros. */
  ninguno?: true;
}

const largo = (nombre: string, desde: number): ConjuroOtorgado => ({ nombre, desde, uso: 'largo', usos: 1 });
const RASTREADOR: Correccion = { largo: ["Hunter's Mark"] };
const AASIMAR: Correccion = { car: ['car'] };

const CORRECCIONES: Record<string, Correccion> = {
  'Aarakocra@2014': { largo: ['Gust Of Wind'] },
  'Aasimar (Necrotic Shroud)@2014': AASIMAR,
  'Aasimar (Radiant Consumption)@2014': AASIMAR,
  'Aasimar (Radiant Soul)@2014': AASIMAR,
  'Dwarf (Mark of Warding)@2014': { largo: ['Alarm', 'Mage Armor'], anade: [largo('Arcane Lock', 3)] },
  'Firbolg@2014': { largo: ['Detect Magic', 'Disguise Self'] },
  // El Blade Ward, además de como truco, como acción adicional tantas veces como su competencia
  'Genasi (Earth)@2014': { largo: ['Pass Without Trace'], anade: [{ nombre: 'Blade Ward', desde: 1, uso: 'largo', usos: 'pb', adicional: true }] },
  'Half-Elf (Variant; Mark of Detection)@2014': { largo: ['Detect Magic', 'Detect Poison And Disease'], car: ['sab'] },
  'Half-Elf (Variant; Mark of Storm)@2014': { anade: [largo('Gust Of Wind', 3)] },
  'Half-Orc (Variant; Mark of Finding)@2014': RASTREADOR,
  'Human (Variant; Mark of Finding)@2014': RASTREADOR,
  'Halfling (Mark of Healing)@2014': { largo: ['Cure Wounds'] },
  'Halfling (Mark of Hospitality)@2014': { largo: ['Purify Food And Drink', 'Unseen Servant'] },
  'Hexblood@2014': { largo: ['Disguise Self', 'Hex'] },
  'Human (Mark of Making)@2014': { largo: ['Magic Weapon'] },
  'Human (Mark of Passage)@2014': { largo: ['Misty Step'] },
  'Human (Mark of Sentinel)@2014': { largo: ['Shield'] },
  'Tiefling (Mammon)@2014': { corto: ["Tenser's Floating Disk"] },
  'Tiefling (Variant; Infernal Legacy)@2014': { aNivel: { 'Hellish Rebuke': 2 } },
  // Las alas sustituyen al Infernal Legacy: su texto no trae ningún conjuro
  'Tiefling (Variant; Winged)@2014': { ninguno: true },
};

/** «You can also cast it using any spell slots you have»: el uso gratis no quita lanzarlo con espacios. */
const CON_ESPACIOS = /\balso (?:cast|use)\b[^.]*\bspell slots?\b|\bIf you have spell slots of\b[^.]*\bcast\b/i;

/** Marca los conjuros de usos contados que su texto deja lanzar también con espacios. Vale para razas y dotes. */
export function conEspacios(texto: string, lista: ConjurosOtorgados[] | undefined): ConjurosOtorgados[] | undefined {
  if (!lista || !CON_ESPACIOS.test(texto)) return lista;
  return lista.map((l) => ({ ...l, conjuros: l.conjuros.map((c) => ((c.uso === 'largo' || c.uso === 'corto') && !c.adicional ? { ...c, espacios: true as const } : c)) }));
}

/** Los conjuros de una raza, corregidos con lo que dice su texto. Aplicarla dos veces da lo mismo. */
export function corregirConjurosRaza(nombre: string, edicion: string, texto: string, lista: ConjurosOtorgados[] | undefined): ConjurosOtorgados[] | undefined {
  const c = CORRECCIONES[`${nombre}@${edicion}`];
  if (c?.ninguno) return undefined;
  if (!lista || !c) return conEspacios(texto, lista);
  const una = (x: ConjuroOtorgado): ConjuroOtorgado => {
    const uso = x.adicional ? undefined : c.largo?.includes(x.nombre ?? '') ? 'largo' : c.corto?.includes(x.nombre ?? '') ? 'corto' : undefined;
    const aNivel = c.aNivel?.[x.nombre ?? ''];
    return { ...x, ...(uso ? { uso, usos: 1 } : {}), ...(aNivel ? { aNivel } : {}) };
  };
  return conEspacios(texto, lista.map((l) => {
    const faltan = (c.anade ?? []).filter((x) => !l.conjuros.some((y) => y.nombre === x.nombre && !y.adicional === !x.adicional));
    return { ...l, ...(c.car ? { car: c.car } : {}), conjuros: [...l.conjuros.map(una), ...faltan].sort((a, b) => a.desde - b.desde) };
  }));
}

/** Las razas con corrección, para comprobar que siguen existiendo. */
export const RAZAS_CORREGIDAS = Object.keys(CORRECCIONES);
