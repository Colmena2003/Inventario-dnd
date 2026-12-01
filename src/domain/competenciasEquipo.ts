// [5e] Competencias con armas, armaduras y herramientas (C-3.2). La ficha no las guarda en un sitio aparte: salen de lo
// que el personaje ya tiene. Puro.
//   · El rasgo «Competencias de <clase>» que pone el creador (las de la primera clase, completas).
//   · El rasgo «Competencias de multiclase: <clase>» (las reducidas de cada clase añadida).
//   · Los modificadores «Competencia con …» de razas, dotes y opciones elegidas (notas del compendio).
//   · Los rasgos de clase y subclase que dicen «you gain proficiency with …» o «training with … armor» (dominios del
//     clérigo, Colegio del Valor, Hexblade, Orden divina Protector…). Lo que es «of your choice» no cuenta: se elige.
//   · Lo que el jugador o el Máster añadan a mano en la ficha (`Personaje.competencias.armas/armaduras/herramientas`).
//   · Y, para las fichas que no traen esos rasgos (hechas antes o a mano), lo que da su clase según el manual
//     (CLASES_EQUIPO y la multiclase de multiclase.ts), y por los nombres de su raza y su subclase (RAZAS_EQUIPO,
//     SUBCLASES_EQUIPO).
// Si un personaje no tiene ninguna clase conocida (compañeros, criaturas, clases caseras), no se sabe con qué armas o
// armaduras es competente y cuenta como competente con todas, como antes de C-3.2.

import { ARMAS } from './catalogo';
import type { Edicion } from './ediciones';
import { competenciasMulticlase } from './multiclase';
import type { HabilidadPj, Modificador, Objeto, Personaje, TipoArmadura } from './tipos';

/** Armaduras: las tres categorías y los escudos. */
export type CompArmadura = 'ligera' | 'media' | 'pesada' | 'escudos';

/**
 * Armas: categorías («sencillas», «marciales»), categorías con condición del manual de 2024 (`marciales:ligeras`…) o un
 * tipo de arma concreto por su nombre en inglés como clave («longsword», «hand-crossbow»).
 */
export const GRUPOS_ARMAS: Record<string, string> = {
  sencillas: 'Armas sencillas',
  marciales: 'Armas marciales',
  'marciales:ligeras': 'Armas marciales ligeras',
  'marciales:sutiles-o-ligeras': 'Armas marciales sutiles o ligeras',
  'marciales:distancia': 'Armas marciales a distancia',
  'marciales:cac-una-mano': 'Armas marciales cuerpo a cuerpo sin a dos manos ni pesada',
  'armas-de-fuego': 'Armas de fuego',
  improvisadas: 'Armas improvisadas',
};

export const NOMBRE_ARMADURA_COMP: Record<CompArmadura, string> = { ligera: 'Armadura ligera', media: 'Armadura media', pesada: 'Armadura pesada', escudos: 'Escudos' };

export interface CompetenciasEquipo {
  /** null: no se sabe (cuenta como competente con todas). */
  armas: string[] | null;
  armaduras: CompArmadura[] | null;
  herramientas: string[];
}

export const clave = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** Tipo de arma (clave en inglés) por su nombre en inglés o en español, en singular o plural. */
function armaPorNombre(t: string): string | null {
  const k0 = clave(t.replace(/^(the|a|an|el|la|los|las)\s+/i, ''));
  if (!k0) return null;
  // «espadas cortas» → «espada corta»
  const k = ARMAS.some((a) => clave(a.nombre) === k0.split('-').map((w) => w.replace(/s$/, '')).join('-')) ? k0.split('-').map((w) => w.replace(/s$/, '')).join('-') : k0;
  for (const a of ARMAS) {
    const en = clave(a.ingles);
    const es = clave(a.nombre);
    if ([en, `${en}s`, `${en}es`, es, `${es}s`].includes(k)) return en;
    // Plurales irregulares: «quarterstaffs», «light crossbows»
    if (k.replace(/s$/, '') === en || k.replace(/es$/, '') === en) return en;
  }
  return null;
}

/** [5e] Las herramientas del manual en inglés con su nombre en español: así «thieves' tools» y «herramientas de ladrón» son una. */
const HERRAMIENTAS_ES: Record<string, string> = {
  "alchemist's supplies": 'útiles de alquimista', "brewer's supplies": 'útiles de cervecero', "calligrapher's supplies": 'útiles de calígrafo',
  "carpenter's tools": 'herramientas de carpintero', "cartographer's tools": 'herramientas de cartógrafo', "cobbler's tools": 'herramientas de zapatero',
  "cook's utensils": 'utensilios de cocinero', "glassblower's tools": 'herramientas de soplador de vidrio', "jeweler's tools": 'herramientas de joyero',
  "leatherworker's tools": 'herramientas de peletero', "mason's tools": 'herramientas de albañil', "painter's supplies": 'útiles de pintor',
  "potter's tools": 'herramientas de alfarero', "smith's tools": 'herramientas de herrero', "tinker's tools": 'herramientas de manitas',
  "weaver's tools": 'herramientas de tejedor', "woodcarver's tools": 'herramientas de tallador', 'disguise kit': 'útiles para disfrazarse',
  'forgery kit': 'útiles para falsificar', 'herbalism kit': 'útiles de herborista', "navigator's tools": 'herramientas de navegante',
  "poisoner's kit": 'útiles de envenenador', "thieves' tools": 'herramientas de ladrón',
  'vehicles (land)': 'vehículos terrestres', 'vehicles (water)': 'vehículos acuáticos', 'vehicles (air)': 'vehículos aéreos', 'vehicles (space)': 'vehículos espaciales',
};

/** Las herramientas del manual, en español, para elegirlas a mano. */
export const HERRAMIENTAS_CONOCIDAS = Object.values(HERRAMIENTAS_ES).sort((a, b) => a.localeCompare(b, 'es'));

/** El nombre de una herramienta en español, en minúscula; si no es del manual, tal cual. */
export const nombreHerramienta = (h: string): string => {
  const k = h.trim().toLowerCase().replace(/[’`]/g, "'");
  return HERRAMIENTAS_ES[k] ?? k;
};

const ES_HERRAMIENTA = /tools?\b|kit\b|supplies|utensils|instrument|set\b|herramienta|[uú]til(es|aje)|utensilios|juego de|vehicles?/i;
const ES_ELECCION = /^\s*(?:gaming sets?|musical instruments?)\s*$|chosen|those|these|choice|choose|elegir|elige|any\b|anyMusical|one type|one other|two other|three\b|\d+ herramientas?|un instrumento|una herramienta/i;

type Contexto = 'armadura' | 'armas' | 'herramientas' | null;

/** Lee una lista de competencias en inglés o en español («Armadura ligera y media, escudos», «martial weapons and heavy armor»). */
export function leerCompetencias(texto: string, pista: Contexto = null): Omit<CompetenciasEquipo, 'armas' | 'armaduras'> & { armas: string[]; armaduras: CompArmadura[] } {
  const r = { armas: [] as string[], armaduras: [] as CompArmadura[], herramientas: [] as string[] };
  let t = ` ${texto} `
    // «the artisan's tools of your choice: Smith's tools, brewer's supplies, or mason's tools»: todo es a elegir
    .replace(/[^,;\n]*\b(?:of your choice|a elegir)\s*:.*$/is, '').replace(/\buno de\s*:.*$/is, '')
    // «artisan's tools (tinker's tools)»
    .replace(/artisan's tools \(([^)]+)\)/gi, '$1');
  // «light and medium armor» → «light armor and medium armor»
  for (let i = 0; i < 3; i++) t = t.replace(/\b(light|medium|heavy)(\s*(?:,|and|or)\s*)(?=(?:light|medium|heavy)\b[^,;]*?armou?r)/gi, '$1 armor$2');
  // Las categorías con condición van primero: llevan «or» dentro
  const conCondicion: [RegExp, string][] = [
    [/martial weapons? that (?:have|has) the finesse or light property/gi, 'marciales:sutiles-o-ligeras'],
    [/martial weapons? that (?:have|has) the light property/gi, 'marciales:ligeras'],
    [/(?:all )?melee martial weapons? that (?:don't|do not) have the two-handed or heavy property/gi, 'marciales:cac-una-mano'],
    [/martial ranged weapons?/gi, 'marciales:distancia'],
    // Las mismas, como las escribe en español la nota de los rasgos (scripts/5etools/pasivasRasgo.ts)
    [/armas marciales cuerpo a cuerpo que no sean a dos manos ni pesadas/gi, 'marciales:cac-una-mano'],
    [/armas marciales a distancia/gi, 'marciales:distancia'],
    [/armas marciales (?:sutiles o ligeras|con la propiedad sutil o ligera)/gi, 'marciales:sutiles-o-ligeras'],
    [/armas marciales (?:ligeras|con la propiedad ligera)/gi, 'marciales:ligeras'],
  ];
  for (const [re, k] of conCondicion) if (re.test(t)) { r.armas.push(k); t = t.replace(re, ' , '); }
  // Lo que sea a elegir se queda fuera entero (con sus «or»): lo pide su propio menú
  const trozos = t.split(/,|;|\n/).filter((x) => !ES_ELECCION.test(x))
    .flatMap((x) => x.split(/\band\b|\bor\b|\by\b|\bo\b/i)).map((x) => x.trim()).filter(Boolean);
  let contexto: Contexto = pista;
  for (const trozo0 of trozos) {
    let trozo = trozo0.replace(/^(training with|proficiency with|competencia con|with)\s+/i, '').replace(/\.$/, '').trim();
    const low0 = trozo.toLowerCase();
    if (/^(armaduras?|armou?r)\b/.test(low0)) contexto = 'armadura';
    else if (/^armas?\b|weapons?$/.test(low0)) contexto = 'armas';
    else if (ES_HERRAMIENTA.test(low0)) contexto = 'herramientas';
    // «herramientas de ladrón y de manitas»
    if (contexto === 'herramientas' && /^de\s/i.test(trozo)) trozo = `herramientas ${trozo}`;
    const low = trozo.toLowerCase();
    const armadura = /\b(light|ligera)\b/.test(low) && (contexto === 'armadura' || /armou?r|armadura/.test(low) || low === 'ligera') ? 'ligera'
      : /\b(medium|media)\b/.test(low) && (/armou?r|armadura/.test(low) || low === 'media' || contexto === 'armadura') ? 'media'
        : /\b(heavy|pesada)\b/.test(low) && (/armou?r|armadura/.test(low) || low === 'pesada' || contexto === 'armadura') ? 'pesada'
          : /^(shields?|escudos?)\b/.test(low) ? 'escudos' : null;
    if (armadura) { if (!r.armaduras.includes(armadura)) r.armaduras.push(armadura); contexto = 'armadura'; continue; }
    const grupo = /\b(simple|sencillas?)\b/.test(low) ? 'sencillas' : /\b(martial|marciales?)\b/.test(low) ? 'marciales'
      : /firearms?|armas de fuego/.test(low) ? 'armas-de-fuego' : /improvised|improvisadas?/.test(low) ? 'improvisadas' : null;
    if (grupo) { if (!r.armas.includes(grupo)) r.armas.push(grupo); contexto = 'armas'; continue; }
    const arma = armaPorNombre(trozo);
    if (arma) { if (!r.armas.includes(arma)) r.armas.push(arma); continue; }
    if (ES_HERRAMIENTA.test(trozo) && trozo.length < 60) {
      const h = nombreHerramienta(trozo.replace(/^(the|a|an|el|la|los|las|unas?|unos?)\s+/i, ''));
      if (!r.herramientas.includes(h)) r.herramientas.push(h);
    }
  }
  return r;
}

/**
 * [5e] Lo que da cada clase con armaduras y armas (PHB 2014 y 2024; el artífice, de Tasha y del EFA), por su nombre en
 * la ficha. La primera clase da esto entero; las demás, lo de multiclase (multiclase.ts). Lo comprueba un test contra
 * el compendio.
 */
export const CLASES_EQUIPO: { re: RegExp; ingles: string; '2014': string; '2024': string }[] = [
  { re: /^b[aá]rbar/i, ingles: 'Barbarian', '2014': 'armadura ligera y media, escudos, armas sencillas y marciales', '2024': 'armadura ligera y media, escudos, armas sencillas y marciales' },
  { re: /^bard/i, ingles: 'Bard', '2014': 'armadura ligera, armas sencillas, hand crossbows, longswords, rapiers, shortswords', '2024': 'armadura ligera, armas sencillas' },
  { re: /^cl[eé]rig/i, ingles: 'Cleric', '2014': 'armadura ligera y media, escudos, armas sencillas', '2024': 'armadura ligera y media, escudos, armas sencillas' },
  { re: /^druid/i, ingles: 'Druid', '2014': 'armadura ligera y media, escudos, clubs, daggers, darts, javelins, maces, quarterstaffs, scimitars, sickles, slings, spears', '2024': 'armadura ligera, escudos, armas sencillas' },
  { re: /^explorador|^guardabosque/i, ingles: 'Ranger', '2014': 'armadura ligera y media, escudos, armas sencillas y marciales', '2024': 'armadura ligera y media, escudos, armas sencillas y marciales' },
  { re: /^guerrer/i, ingles: 'Fighter', '2014': 'armadura ligera, media y pesada, escudos, armas sencillas y marciales', '2024': 'armadura ligera, media y pesada, escudos, armas sencillas y marciales' },
  { re: /^brujo|^bruja/i, ingles: 'Warlock', '2014': 'armadura ligera, armas sencillas', '2024': 'armadura ligera, armas sencillas' },
  { re: /^hechicer/i, ingles: 'Sorcerer', '2014': 'daggers, darts, slings, quarterstaffs, light crossbows', '2024': 'armas sencillas' },
  { re: /^mag[oa]/i, ingles: 'Wizard', '2014': 'daggers, darts, slings, quarterstaffs, light crossbows', '2024': 'armas sencillas' },
  { re: /^monj/i, ingles: 'Monk', '2014': 'armas sencillas, shortswords', '2024': 'armas sencillas, Martial weapons that have the Light property' },
  { re: /^palad/i, ingles: 'Paladin', '2014': 'armadura ligera, media y pesada, escudos, armas sencillas y marciales', '2024': 'armadura ligera, media y pesada, escudos, armas sencillas y marciales' },
  { re: /^p[ií]car/i, ingles: 'Rogue', '2014': 'armadura ligera, armas sencillas, hand crossbows, longswords, rapiers, shortswords', '2024': 'armadura ligera, armas sencillas, Martial weapons that have the Finesse or Light property' },
  { re: /^art[ií]fic/i, ingles: 'Artificer', '2014': 'armadura ligera y media, escudos, armas sencillas', '2024': 'armadura ligera y media, escudos, armas sencillas' },
];

/**
 * [5e] Para las fichas hechas a mano, por el nombre de la raza (2014: en 2024 las especies no dan armas ni armaduras) y
 * de la subclase escrita en la clase. Las creadas con el creador ya lo traen en sus rasgos.
 */
const RAZAS_EQUIPO: { re: RegExp; texto: string }[] = [
  { re: /enan[oa]|dwarf/i, texto: 'battleaxe, handaxe, light hammer, warhammer' },
  { re: /^(?=.*(enan[oa]|dwarf))(?=.*(monta|mountain))/i, texto: 'armadura ligera y media' },
  { re: /drow|elf[oa] oscur/i, texto: 'rapiers, shortswords, hand crossbows' },
  { re: /^(alto |high )?(elf[oa]|elf|eladrin)(?!.*(drow|oscur|marin|sea|shadar|astral))/i, texto: 'longsword, shortsword, shortbow, longbow' },
  { re: /githyanki/i, texto: 'armadura ligera y media, shortswords, longswords, greatswords' },
];
const SUBCLASES_EQUIPO: { clase: RegExp; re: RegExp; texto: string }[] = [
  { clase: /^cl[eé]rig/i, re: /\b(vida|life|naturaleza|nature|orden|order)\b/i, texto: 'armadura pesada' },
  { clase: /^cl[eé]rig/i, re: /\b(forja|forge)\b/i, texto: "armadura pesada, smith's tools" },
  { clase: /^cl[eé]rig/i, re: /\b(tempestad|tempest|guerra|war|crep[uú]sculo|twilight)\b/i, texto: 'armadura pesada, armas marciales' },
  { clase: /^bard/i, re: /\bvalor\b/i, texto: 'armadura media, escudos, armas marciales' },
  { clase: /^bard/i, re: /\b(espadas|swords)\b/i, texto: 'armadura media, scimitar' },
  { clase: /^brujo|^bruja/i, re: /hexblade|hoja maldita|filo maldito/i, texto: 'armadura media, escudos, armas marciales' },
  { clase: /^art[ií]fic/i, re: /battle ?smith|herrero de batalla|forjador de batalla/i, texto: 'armas marciales' },
  { clase: /^art[ií]fic/i, re: /armorer|armero/i, texto: 'armadura pesada' },
]

/** Las frases de un rasgo que dan competencias fijas: «you gain proficiency with heavy armor and smith's tools». */
export function frasesDeRasgo(texto: string): string[] {
  const r: string[] = [];
  const re = /\b(?:gain|have) (?:proficiency|training) with ([^.]*?)(?=\.|$| if you| when you| while you)/gi;
  for (const m of texto.matchAll(re)) {
    // «…proficiency in the Insight and Medicine skills, and you gain proficiency with the herbalism kit»
    let frase = m[1].replace(/\band you (?:gain|have) (?:proficiency|training) (?:in|with)\b/gi, ',').replace(/\band training with\b/gi, ',');
    // «these weapons», «the weapon», «it»: se refieren a algo que se elige
    if (/^(these|this|the weapon|it|them)\b/i.test(frase.trim())) continue;
    // «…armor, and you gain proficiency in the Performance skill»: lo de habilidades no es de aquí
    frase = frase.replace(/\bin (?:the )?[A-Z][a-z]+(?: and [A-Z][a-z]+)? skills?\b.*$/, '');
    r.push(frase);
  }
  return r;
}

const PREFIJO_NOTA = /^Competencia con\s+/i;

const unir = <T>(a: T[], b: T[]) => [...new Set([...a, ...b])];

/** Las competencias con armas, armaduras y herramientas del personaje (ver arriba de dónde salen). */
export function competenciasEquipo(p: Pick<Personaje, 'clases' | 'habilidades' | 'competencias' | 'edicion'> & { raza?: string }, edicion: Edicion = p.edicion ?? '2024'): CompetenciasEquipo {
  const habs = (p.habilidades ?? []) as HabilidadPj[];
  let armas: string[] = [];
  let armaduras: CompArmadura[] = [];
  let herramientas: string[] = [];
  const sumarLista = (l: ReturnType<typeof leerCompetencias>) => {
    armas = unir(armas, l.armas); armaduras = unir(armaduras, l.armaduras); herramientas = unir(herramientas, l.herramientas);
  };
  // Las de sus clases: la primera entera, las demás las de multiclase
  let conocidas = false;
  p.clases.forEach((c, i) => {
    const t = CLASES_EQUIPO.find((x) => x.re.test(c.clase.trim()));
    if (!t) return;
    conocidas = true;
    sumarLista(leerCompetencias(i === 0 ? t[edicion] : competenciasMulticlase({ ingles: t.ingles }, edicion).texto));
  });
  for (const c of p.clases) for (const x of SUBCLASES_EQUIPO) if (c.subclase && x.clase.test(c.clase.trim()) && x.re.test(c.subclase)) sumarLista(leerCompetencias(x.texto));
  if (edicion === '2014') for (const x of RAZAS_EQUIPO) if (x.re.test(p.raza ?? '')) sumarLista(leerCompetencias(x.texto));
  for (const h of habs) {
    const id = h.compendioId ?? '';
    if (/:competencias(-multiclase)?$/.test(id) || /^Competencias de /.test(h.nombre)) {
      // «Armaduras: ligera, media\nArmas: sencillas, marciales»: cada línea con su contexto
      for (const linea of (h.descripcion ?? '').split('\n')) {
        const [, cab, resto] = /^(Armaduras|Armas|Herramientas):\s*(.*)$/.exec(linea) ?? [];
        sumarLista(cab ? leerCompetencias(resto, cab === 'Armaduras' ? 'armadura' : cab === 'Armas' ? 'armas' : 'herramientas') : leerCompetencias(linea));
      }
      continue;
    }
    for (const m of (h.modificadores ?? []) as Modificador[]) {
      if (m.objetivo === 'nota' && m.texto && PREFIJO_NOTA.test(m.texto)) sumarLista(leerCompetencias(m.texto.replace(PREFIJO_NOTA, '')));
    }
    if (h.descripcion && (h.tipo === 'clase' || h.tipo === 'subclase' || !h.tipo)) for (const f of frasesDeRasgo(h.descripcion)) sumarLista(leerCompetencias(f));
  }
  const c = p.competencias;
  herramientas = unir(herramientas, (c?.herramientas ?? []).map(nombreHerramienta));
  // Sin ninguna clase conocida (compañeros, criaturas, clases caseras), no se sabe: competente con todo
  if (!conocidas) return { armas: null, armaduras: null, herramientas };
  return { armas: unir(armas, c?.armas ?? []), armaduras: unir(armaduras, (c?.armaduras ?? []) as CompArmadura[]), herramientas };
}

/** Qué arma del catálogo es un objeto (por `armaBase` o su nombre), para saber su categoría y propiedades. */
export function armaDeObjeto(o: Pick<Objeto, 'nombre' | 'armaBase'>): string | null {
  if (o.armaBase) return armaPorNombre(o.armaBase) ?? clave(o.armaBase);
  const n = clave(o.nombre);
  const cand = ARMAS.flatMap((a) => [[clave(a.ingles), clave(a.ingles)], [clave(a.nombre), clave(a.ingles)]] as const)
    .filter(([k]) => n === k || n.startsWith(`${k}-`)).sort((a, b) => b[0].length - a[0].length)[0];
  return cand?.[1] ?? null;
}

/** [5e] ¿Es competente con esta arma? Si no se sabe qué arma es ni su categoría, sí (no se le quita nada por dudar). */
export function competenteConArma(c: CompetenciasEquipo, o: Pick<Objeto, 'nombre' | 'armaBase' | 'tipoArma' | 'propiedades'>): boolean {
  if (!c.armas) return true;
  const tipo = armaDeObjeto(o);
  const plantilla = ARMAS.find((a) => clave(a.ingles) === tipo);
  const categoria = o.tipoArma ?? plantilla?.tipoArma;
  if (!categoria && !tipo) return true;
  if (tipo && c.armas.includes(tipo)) return true;
  const props = new Set(o.propiedades ?? plantilla?.propiedades ?? []);
  if (categoria === 'sencilla') return c.armas.includes('sencillas');
  if (categoria !== 'marcial') return true;
  if (c.armas.includes('marciales')) return true;
  if (c.armas.includes('marciales:ligeras') && props.has('ligera')) return true;
  if (c.armas.includes('marciales:sutiles-o-ligeras') && (props.has('ligera') || props.has('sutil'))) return true;
  if (c.armas.includes('marciales:distancia') && (props.has('municion') || plantilla?.distancia)) return true;
  if (c.armas.includes('marciales:cac-una-mano') && !props.has('municion') && !plantilla?.distancia && !props.has('dosManos') && !props.has('pesada')) return true;
  return false;
}

/** [5e] ¿Es competente con esta armadura (o con los escudos)? */
export function competenteConArmadura(c: CompetenciasEquipo, tipo: TipoArmadura | 'escudo'): boolean {
  if (!c.armaduras || tipo === 'ropa') return true;
  return c.armaduras.includes(tipo === 'escudo' ? 'escudos' : tipo);
}

/** Lo que tiene, en frases cortas para la hoja: «Ligera, media, escudos». null = con todas (no se sabe). */
export function textosCompetencias(c: CompetenciasEquipo): { armaduras: string | null; armas: string | null; herramientas: string } {
  const lista = (xs: string[]) => (xs.length ? xs.join(', ') : '—');
  return {
    armaduras: c.armaduras ? lista(c.armaduras.map((k) => NOMBRE_ARMADURA_COMP[k])) : null,
    armas: c.armas ? lista(c.armas.map(nombreArmaComp)) : null,
    herramientas: lista(c.herramientas.map((h) => h[0].toUpperCase() + h.slice(1))),
  };
}

/** El nombre para enseñar de una competencia con armas («Armas marciales», «Espada larga»). */
export function nombreArmaComp(k: string): string {
  return GRUPOS_ARMAS[k] ?? ARMAS.find((a) => clave(a.ingles) === k)?.nombre ?? k;
}
