// Una dote de 5etools → una entrada del compendio. De los datos estructurados salen el prerrequisito, la mejora de
// característica (fija o a elegir, con su tope), las competencias, resistencias y sentidos, y los conjuros que da.
// Encima va la ficha curada (scripts/5etools/curadoDotes.ts) para lo que solo cuenta el texto: +5 a la
// iniciativa, +10 de velocidad, usos por descanso…

import type { EntradaDote } from '../../src/domain/compendio';
import { CAR_INGLES, type Automatizacion } from '../../src/domain/compendioEfectos';
import type { Caracteristica, Habilidad, Modificador } from '../../src/domain/tipos';
import type { ConjurosOtorgados } from '../../src/domain/conjurosOtorgados';
import type { Con } from './cargar';
import { slug } from './conjuros';
import { conjurosOtorgadosDe } from './conjurosOtorgados';
import { aTexto, limpiar, tipoDano } from './texto';

const TODAS: Caracteristica[] = ['fue', 'des', 'con', 'int', 'sab', 'car'];
const ABREV: Record<Caracteristica, string> = { fue: 'FUE', des: 'DES', con: 'CON', int: 'INT', sab: 'SAB', car: 'CAR' };

export const HABILIDAD_INGLES: Record<string, Habilidad> = {
  acrobatics: 'acrobacias', arcana: 'arcanos', athletics: 'atletismo', deception: 'engano', history: 'historia', performance: 'interpretacion',
  intimidation: 'intimidacion', investigation: 'investigacion', 'sleight of hand': 'juegoDeManos', medicine: 'medicina', nature: 'naturaleza',
  perception: 'percepcion', insight: 'perspicacia', persuasion: 'persuasion', religion: 'religion', stealth: 'sigilo', survival: 'supervivencia',
  'animal handling': 'tratoConAnimales',
};

const CLASE_ES: Record<string, string> = {
  barbarian: 'bárbaro', bard: 'bardo', cleric: 'clérigo', druid: 'druida', fighter: 'guerrero', monk: 'monje', paladin: 'paladín', ranger: 'explorador',
  rogue: 'pícaro', sorcerer: 'hechicero', warlock: 'brujo', wizard: 'mago', artificer: 'artífice',
};

/** Categorías de dote de 2024 (y las dracomarcas de Eberron). */
export const CATEGORIA_DOTE: Record<string, string> = {
  O: 'Origen', G: 'General', FS: 'Estilo de combate', 'FS:P': 'Estilo de combate', 'FS:R': 'Estilo de combate', EB: 'Don épico', D: 'Dracomarca', DG: 'Dracomarca',
};

const ARMADURA: Record<string, string> = { light: 'armadura ligera', medium: 'armadura media', heavy: 'armadura pesada', shield: 'escudos' };
const ARMAS: Record<string, string> = { simple: 'armas sencillas', martial: 'armas marciales' };

/** Las armas, en español como en el catálogo de la app. */
const ARMA_ES: Record<string, string> = {
  longsword: 'espada larga', shortsword: 'espada corta', shortbow: 'arco corto', longbow: 'arco largo', battleaxe: 'hacha de batalla',
  handaxe: 'hacha de mano', 'light hammer': 'martillo ligero', warhammer: 'martillo de guerra', rapier: 'estoque', 'hand crossbow': 'ballesta de mano',
  spear: 'lanza', trident: 'tridente', net: 'red', 'light crossbow': 'ballesta ligera', 'heavy crossbow': 'ballesta pesada', scimitar: 'cimitarra',
  dagger: 'daga', javelin: 'jabalina', greataxe: 'gran hacha', greatsword: 'gran espada', maul: 'mazo', club: 'clava', quarterstaff: 'bastón',
  mace: 'maza', sling: 'honda', dart: 'dardo', whip: 'látigo', pike: 'pica', halberd: 'alabarda', glaive: 'guja', lance: 'lanza de caballería',
  morningstar: 'lucero del alba', flail: 'mangual', 'war pick': 'pico de guerra', sickle: 'hoz', greatclub: 'gran clava', blowgun: 'cerbatana',
};
const nombreDe = (s: string) => { const n = s.split('|')[0]; return ARMA_ES[n.toLowerCase()] ?? n; };
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** «pact of the blade» → «Pact of the Blade». */
const titulo = (s: string) => s.replace(/\b\w/g, (c) => c.toUpperCase()).replace(/(?<=.)\b(Of|The|A|An|And|To|In|On)\b/g, (m) => m.toLowerCase());

type Prereq = Record<string, unknown>;

/** «Nivel 4», «FUE 13 o DES 13», «Competencia con armadura media», «Halfling»… Las alternativas, unidas con «; o». */
export function prerrequisitoDe(lista: Prereq[] | undefined): string | undefined {
  if (!lista?.length) return undefined;
  const una = (p: Prereq): string => {
    const partes: string[] = [];
    const nivel = p.level as number | { level: number; class?: { name: string } } | undefined;
    if (nivel != null) {
      const n = typeof nivel === 'number' ? nivel : nivel.level;
      const clase = typeof nivel === 'object' && nivel.class ? ` de ${CLASE_ES[nivel.class.name.toLowerCase()] ?? nivel.class.name}` : '';
      partes.push(`Nivel ${n}${clase}`);
    }
    const car = p.ability as Record<string, number>[] | undefined;
    if (car?.length) partes.push(car.map((o) => Object.entries(o).map(([k, v]) => `${ABREV[CAR_INGLES[k]] ?? k} ${v}`).join(' y ')).join(' o '));
    const razas = p.race as { name: string; subrace?: string }[] | undefined;
    if (razas?.length) partes.push(razas.map((r) => cap(r.subrace ? `${r.name} (${r.subrace})` : r.name)).join(' o '));
    const dotes = p.feat as string[] | undefined;
    if (dotes?.length) partes.push(`Dote ${dotes.map((f) => cap(f.split('|')[2] ?? f.split('|')[0])).join(' o ')}`);
    const comp = p.proficiency as { armor?: string; weapon?: string }[] | undefined;
    if (comp?.length) partes.push(`Competencia con ${comp.map((c) => (c.armor ? ARMADURA[c.armor] ?? c.armor : ARMAS[c.weapon ?? ''] ?? c.weapon)).join(' o ')}`);
    if (p.spellcasting || p.spellcasting2020 || p.spellcastingFeature || p.spellcastingPrepared) partes.push('Poder lanzar conjuros');
    const rasgo = p.feature as string[] | undefined;
    const RASGO: Record<string, string> = { 'Fighting Style': 'Estilo de combate', Spellcasting: 'Lanzamiento de conjuros', 'Pact Magic': 'Magia de pacto' };
    if (rasgo?.length) partes.push(`Rasgo ${rasgo.map((r) => RASGO[r] ?? r).join(' o ')}`);
    const fondo = p.background as { name: string }[] | undefined;
    if (fondo?.length) partes.push(`Trasfondo ${fondo.map((b) => cap(b.name)).join(' o ')}`);
    const campana = p.campaign as string[] | undefined;
    if (campana?.length) partes.push(`Campaña de ${campana.join(' o ')}`);
    // Los de las opciones de clase (invocaciones, maniobras…)
    if (typeof p.pact === 'string') partes.push(`Pact of the ${p.pact}`);
    if (typeof p.patron === 'string') partes.push(`Patrón ${p.patron}`);
    // «Truco Eldritch Blast», «Pact of the Blade», «Objeto: A suit of armor…»
    const conjuros = p.spell as (string | { entry?: string; entrySummary?: string })[] | undefined;
    if (conjuros?.length) {
      // «hex/curse#X»: el conjuro Hex o un rasgo de brujo que maldiga
      partes.push(conjuros.map((s) => (typeof s === 'string'
        ? /\/curse#x$/i.test(s) ? `Conjuro ${titulo(s.split('/')[0])} o un rasgo que maldiga`
          : `${s.endsWith('#c') ? 'Truco' : 'Conjuro'} ${titulo(s.split('|')[0].replace(/#c$/, ''))}`
        : limpiar(s.entrySummary ?? s.entry ?? ''))).join(' o '));
    }
    const opciones = p.optionalfeature as string[] | undefined;
    if (opciones?.length) partes.push(opciones.map((o) => titulo(o.split('|')[0])).join(' o '));
    const objetos = p.item as string[] | undefined;
    if (objetos?.length) partes.push(`Objeto: ${objetos.map(limpiar).join(' o ')}`);
    const otro = p.otherSummary as { entrySummary?: string; entry?: string } | undefined;
    if (otro) partes.push(limpiar(otro.entry ?? otro.entrySummary ?? ''));
    if (typeof p.other === 'string') partes.push(limpiar(p.other));
    return partes.join(', ');
  };
  const todas = [...new Set(lista.map(una).filter(Boolean))];
  return todas.length ? todas.join('; o ') : undefined;
}

// ── Efectos ───────────────────────────────────────────────────────

type Elige = { choose?: { from: string[]; amount?: number; count?: number }; max?: number; hidden?: boolean } & Record<string, unknown>;

/**
 * Dotes cuya resistencia la fija lo que se elige en sus conjuros (por el orden de sus listas), no un menú aparte:
 * Scion of the Outer Planes, el plano (caótico: veneno; malvado: necrótico; bueno: radiante; legal: fuerza; las Tierras
 * Exteriores: psíquico), que da también el truco.
 */
export const RESISTENCIA_SEGUN_LISTA: Record<string, string[]> = {
  'Scion of the Outer Planes': ['veneno', 'necrótico', 'radiante', 'fuerza', 'psíquico'],
};

export interface EfectosDote {
  modificadores: Modificador[];
  eleccion?: EntradaDote['eleccion'];
  eligeHabilidades?: number;
  /** Resistencia a un tipo de daño a elegir (A2.12): un menú en el creador, no una nota. */
  eligeResistencia?: EntradaDote['eligeResistencia'];
  /** Los conjuros que da, estructurados (el creador los añade a la ficha). */
  conjuros?: ConjurosOtorgados[];
  /** Lo que se ha podido aplicar, para decidir hasta dónde llega la automatización. */
  hechos: string[];
}

export function efectosDe(x: Con): EfectosDote {
  const modificadores: Modificador[] = [];
  const hechos: string[] = [];
  let eleccion: EntradaDote['eleccion'];
  let eligeHabilidades: number | undefined;
  let eligeResistencia: EntradaDote['eligeResistencia'];

  const habilidad = ((x.ability as Elige[] | undefined) ?? [])[0];
  if (habilidad) {
    const hasta = habilidad.max ?? 20;
    if (habilidad.choose) {
      const opciones = habilidad.choose.from.map((k) => CAR_INGLES[k]).filter(Boolean);
      const puntos = habilidad.choose.amount ?? 1;
      const veces = habilidad.choose.count ?? 1;
      eleccion = { opciones: opciones.length ? opciones : TODAS, puntos: puntos * veces, ...(hasta !== 20 ? { hasta } : {}) };
    }
    for (const [k, v] of Object.entries(habilidad)) {
      if (CAR_INGLES[k] && typeof v === 'number') modificadores.push({ objetivo: `car:${CAR_INGLES[k]}`, valor: v, hasta });
    }
    hechos.push('característica');
  }

  // Competencia en la salvación de lo elegido (Resilient)
  if ((x.savingThrowProficiencies as Elige[] | undefined)?.some((s) => s.choose) && eleccion) { eleccion.competenciaSalv = true; hechos.push('salvación'); }

  for (const s of (x.skillProficiencies as Elige[] | undefined) ?? []) {
    for (const [k, v] of Object.entries(s)) if (v === true && HABILIDAD_INGLES[k]) modificadores.push({ objetivo: 'compHab', texto: HABILIDAD_INGLES[k] });
    if (typeof s.any === 'number') eligeHabilidades = (eligeHabilidades ?? 0) + s.any;
    if (s.choose) eligeHabilidades = (eligeHabilidades ?? 0) + (s.choose.count ?? s.choose.amount ?? 1);
    hechos.push('habilidades');
  }
  for (const s of (x.skillToolLanguageProficiencies as { choose?: { from: string[]; count?: number }[] }[] | undefined) ?? []) {
    for (const c of s.choose ?? []) {
      if (c.from.includes('anySkill')) { eligeHabilidades = (eligeHabilidades ?? 0) + (c.count ?? 1); hechos.push('habilidades'); }
      if (c.from.some((f) => f !== 'anySkill')) modificadores.push({ objetivo: 'nota', texto: 'Puede cambiar alguna habilidad por una herramienta' });
    }
  }
  for (const e of (x.expertise as Elige[] | undefined) ?? []) {
    for (const [k, v] of Object.entries(e)) if (v === true && HABILIDAD_INGLES[k]) modificadores.push({ objetivo: 'pericia', texto: HABILIDAD_INGLES[k] });
    if (e.anyProficientSkill || e.choose) modificadores.push({ objetivo: 'nota', texto: 'Pericia en una habilidad con la que ya tenga competencia, a elegir' });
    hechos.push('pericia');
  }

  for (const r of (x.resist as (string | Elige)[] | undefined) ?? []) {
    if (typeof r === 'string' && tipoDano(r)) modificadores.push({ objetivo: 'resistencia', texto: tipoDano(r) });
    else if (typeof r === 'object' && r.choose) {
      const de = r.choose.from.map((t) => tipoDano(t) ?? t);
      eligeResistencia = { de, cuantas: r.choose.count ?? r.choose.amount ?? 1, ...(RESISTENCIA_SEGUN_LISTA[x.name] ? { segunLista: RESISTENCIA_SEGUN_LISTA[x.name] } : {}) };
    }
    hechos.push('resistencia');
  }
  for (const i of (x.immune as string[] | undefined) ?? []) if (tipoDano(i)) { modificadores.push({ objetivo: 'inmunidad', texto: tipoDano(i) }); hechos.push('inmunidad'); }

  const sentidos = [...((x.senses as Record<string, number>[] | undefined) ?? []), ...((x.bonusSenses as Record<string, number>[] | undefined) ?? [])];
  const SENTIDO: Record<string, Modificador['objetivo']> = { darkvision: 'sentido:oscuridad', blindsight: 'sentido:ciega', tremorsense: 'sentido:temblor', truesight: 'sentido:verdadera' };
  for (const s of sentidos) for (const [k, v] of Object.entries(s)) if (SENTIDO[k] && typeof v === 'number') { modificadores.push({ objetivo: SENTIDO[k], valor: v, fijar: true }); hechos.push('sentido'); }

  const competencias: string[] = [];
  for (const a of (x.armorProficiencies as Record<string, boolean>[] | undefined) ?? []) competencias.push(...Object.keys(a).map((k) => ARMADURA[k] ?? k));
  for (const w of (x.weaponProficiencies as Record<string, unknown>[] | undefined) ?? []) {
    competencias.push(...Object.entries(w).map(([k, v]) => (ARMAS[k] ?? (k === 'choose' ? ((n: number) => `${n} ${n === 1 ? 'arma' : 'armas'} a elegir`)((v as { count?: number }).count ?? 1) : nombreDe(k)))));
  }
  for (const t of (x.toolProficiencies as Record<string, unknown>[] | undefined) ?? []) {
    competencias.push(...Object.entries(t).map(([k, v]) => (k === 'any' || k === 'anyArtisansTool' || k === 'choose' ? ((n) => `${n} ${n === 1 ? 'herramienta' : 'herramientas'} a elegir`)(typeof v === 'number' ? v : (v as { count?: number }).count ?? 1) : nombreDe(k))));
  }
  if (competencias.length) { modificadores.push({ objetivo: 'nota', texto: `Competencia con ${competencias.join(', ')}` }); hechos.push('competencias'); }
  const idiomas = ((x.languageProficiencies as Record<string, unknown>[] | undefined) ?? []).reduce((n, l) => n + (typeof l.anyStandard === 'number' ? l.anyStandard : typeof l.any === 'number' ? l.any : 0), 0);
  if (idiomas) { modificadores.push({ objetivo: 'nota', texto: `Aprende ${idiomas} ${idiomas === 1 ? 'idioma' : 'idiomas'} a elegir` }); hechos.push('idiomas'); }

  // Los conjuros van estructurados para que el creador los ponga en la ficha; solo si no se pueden, como nota
  const otorgados = conjurosOtorgadosDe(x.additionalSpells as never);
  const conjuros = otorgados ? undefined : conjurosDe(x.additionalSpells as never);
  if (conjuros) modificadores.push({ objetivo: 'nota', texto: conjuros });
  if (otorgados || conjuros) hechos.push('conjuros');

  return { modificadores, ...(eleccion ? { eleccion } : {}), ...(eligeHabilidades ? { eligeHabilidades } : {}), ...(eligeResistencia ? { eligeResistencia } : {}), ...(otorgados ? { conjuros: otorgados } : {}), hechos };
}

type BloqueConjuros = { name?: string; known?: Record<string, unknown>; innate?: Record<string, unknown>; prepared?: Record<string, unknown> };

/** «Conjuros: Misty Step, 1 a elegir» — los nombres en inglés, como en el compendio. */
export function conjurosDe(lista: BloqueConjuros[] | undefined): string | undefined {
  if (!lista?.length) return undefined;
  const fijos = new Set<string>();
  let aElegir = 0;
  const recorrer = (v: unknown) => {
    if (typeof v === 'string') fijos.add(v.split('|')[0].replace(/#c$/, ''));
    else if (Array.isArray(v)) v.forEach(recorrer);
    else if (v && typeof v === 'object') {
      if ('choose' in v) { aElegir += (v as { count?: number }).count ?? 1; return; }
      Object.values(v).forEach(recorrer);
    }
  };
  recorrer(lista[0].known); recorrer(lista[0].innate); recorrer(lista[0].prepared);
  const partes = [...fijos].map((n) => n.replace(/\b\w/g, (c) => c.toUpperCase()));
  if (aElegir) partes.push(`${aElegir} a elegir`);
  const opciones = lista.length > 1 ? ` (elige la lista: ${lista.map((b) => b.name ?? '').filter(Boolean).join(', ')})` : '';
  return partes.length ? `Conjuros: ${partes.join(', ')}${opciones}. Añádelos desde el compendio` : undefined;
}

/**
 * Frases que ya cubren los datos estructurados (mejora de característica, competencias, idiomas, conjuros…). Si al
 * quitarlas queda texto, la dote hace algo más que la mesa tiene que aplicar.
 */
const CUBIERTO = /^(.*\bthe following benefits[.:]?$|choose one ability score\b|.*\btraining with (light|medium|heavy)? ?armor|.*\b(gain|have) training with\b|ability score (increase|improvement)|increase (your|one|two|the)\b|.*\byou gain proficiency\b|.*\bproficiency (in|with)\b|you learn (one|two|three) (languages?|of the following)|you (learn|always have) .* spells?|.*\bspells? (prepared|known)\b|you can cast .* (once|without a spell slot)|.*\brepeatable\b|this feat can be taken|you can take this feat|.*\bexpertise\b|skill proficiency)/i;

/** El texto de la dote frase a frase, sin lo que ya hace la app. */
export function textoSinCubrir(entradas: unknown): string[] {
  return aTexto(entradas as never).split(/\n+/).map((l) => l.replace(/^•\s*/, '').trim())
    // «Ability Score Increase. Increase your…»: el título de un bloque cubierto no cuenta
    .map((l) => l.replace(/^[^.:]{1,40}[.:]\s*/, (m) => (CUBIERTO.test(m) ? '' : m)))
    .filter((l) => l && !CUBIERTO.test(l));
}

export interface CuradaDote {
  modificadores?: Modificador[];
  /** Una resistencia que se elige en la ficha y se cambia al descansar (Planar Wanderer): resistenciaVariable.ts. */
  resistenciaVariable?: EntradaDote['resistenciaVariable'];
  usosMax?: number;
  recarga?: string;
  /** Lo que la app no puede hacer y queda para la mesa; sin él, la dote es completa. */
  parcial?: boolean;
  /** Una opción que se elige al cogerla (Strike of the Giants). */
  eligeOpcion?: EntradaDote['eligeOpcion'];
}

export interface ContextoDote {
  curada?: CuradaDote;
  previo?: { id?: string };
  nombreFuente: (src: string) => string;
}

export function doteDe5e(x: Con, ctx: ContextoDote): EntradaDote {
  const e = efectosDe(x);
  const c = ctx.curada;
  const modificadores = [...e.modificadores, ...(c?.modificadores ?? [])];
  const entradas = (x.entries as unknown[] | undefined) ?? [];
  const textoLibre = textoSinCubrir(entradas).length > 0;
  const hay = modificadores.length > 0 || !!e.eleccion || !!e.eligeHabilidades || !!e.eligeResistencia || !!c?.usosMax || !!c?.resistenciaVariable || !!c?.eligeOpcion || !!e.conjuros;
  let automatizacion: Automatizacion = !hay ? 'texto' : textoLibre ? 'parcial' : 'completa';
  if (c) automatizacion = c.parcial ? 'parcial' : 'completa';
  const categoria = CATEGORIA_DOTE[String(x.category ?? '')];
  const prerrequisito = prerrequisitoDe(x.prerequisite as Prereq[]);
  const otraFuente = x.source === 'XPHB' || x.source === 'PHB' ? '' : `-${x.source.toLowerCase()}`;
  return {
    id: ctx.previo?.id ?? `dote:${slug(x.name)}${x.edicion === '2024' ? '-2024' : ''}${otraFuente}`,
    version: x.edicion, categoria: 'dote', nombre: x.name,
    descripcion: aTexto(entradas as never),
    wiki: `https://5e.tools/feats.html#${encodeURIComponent(x.name.toLowerCase())}_${x.source.toLowerCase()}`,
    fuente: x.source, libro: ctx.nombreFuente(x.source),
    automatizacion,
    ...(prerrequisito ? { prerrequisito } : {}),
    ...(categoria ? { tipoDote: categoria } : {}),
    ...(x.repeatable ? { repetible: true } : {}),
    modificadores,
    ...(e.eleccion ? { eleccion: e.eleccion } : {}),
    ...(e.eligeHabilidades ? { eligeHabilidades: e.eligeHabilidades } : {}),
    ...(e.eligeResistencia ? { eligeResistencia: e.eligeResistencia } : {}),
    ...(c?.resistenciaVariable ? { resistenciaVariable: c.resistenciaVariable } : {}),
    ...(c?.usosMax ? { usosMax: c.usosMax, ...(c.recarga ? { recarga: c.recarga } : {}) } : {}),
    ...(e.conjuros ? { conjuros: e.conjuros } : {}),
    ...(c?.eligeOpcion ? { eligeOpcion: c.eligeOpcion } : {}),
  };
}
