// [5e] Competencias con armas, armaduras y herramientas (C-3.2). La ficha no las guarda en un sitio aparte: salen de lo
// que el personaje ya tiene. Puro.
//   · El rasgo «Competencias de <clase>» que pone el creador (las de la primera clase, completas).
//   · El rasgo «Competencias de multiclase: <clase>» (las reducidas de cada clase añadida).
//   · Los modificadores «Competencia con …» de razas, dotes y opciones elegidas (notas del compendio).
//   · Los rasgos de clase y subclase que dicen «you gain proficiency with …» o «training with … armor» (dominios del
//     clérigo, Colegio del Valor, Hexblade, Orden divina Protector…). Lo que es «of your choice» no cuenta: se elige.
//   · Lo que el jugador o el Máster añadan a mano en la ficha (`Personaje.competencias.armas/armaduras/herramientas`).
// Si un personaje no tiene ninguna de las dos primeras (fichas hechas a mano, compañeros, criaturas), no se sabe con
// qué armas o armaduras es competente y cuenta como competente con todas, como antes de C-3.2.

import { ARMAS } from './catalogo';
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
export function competenciasEquipo(p: Pick<Personaje, 'clases' | 'habilidades' | 'competencias'>): CompetenciasEquipo {
  const habs = (p.habilidades ?? []) as HabilidadPj[];
  let armas: string[] = [];
  let armaduras: CompArmadura[] = [];
  let herramientas: string[] = [];
  const sumarLista = (l: ReturnType<typeof leerCompetencias>) => {
    armas = unir(armas, l.armas); armaduras = unir(armaduras, l.armaduras); herramientas = unir(herramientas, l.herramientas);
  };
  let conocidas = false;
  for (const h of habs) {
    const id = h.compendioId ?? '';
    if (/:competencias(-multiclase)?$/.test(id) || /^Competencias de /.test(h.nombre)) {
      conocidas = true;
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
  const aMano = (c?.armas?.length ?? 0) + (c?.armaduras?.length ?? 0) > 0;
  // Sin clase o sin el rasgo de competencias de su clase, no se sabe: competente con todo
  if (!p.clases.length || (!conocidas && !aMano)) return { armas: null, armaduras: null, herramientas };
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

/** El nombre para enseñar de una competencia con armas («Armas marciales», «Espada larga»). */
export function nombreArmaComp(k: string): string {
  return GRUPOS_ARMAS[k] ?? ARMAS.find((a) => clave(a.ingles) === k)?.nombre ?? k;
}
