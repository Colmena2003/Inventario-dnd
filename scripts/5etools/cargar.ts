// Lee los datos de 5etools de fuentes/5etools (clon parcial del repositorio 5etools-src: data/ y js/) y deja solo
// lo que entra en el compendio: conjuros, clases con sus rasgos, subclases con los suyos, razas y subrazas, dotes,
// trasfondos y opciones de clase (invocaciones, maniobras…). Cada entrada sale con su edición, las copias resueltas
// y sin las reimpresiones dentro de la misma edición (el Booming Blade de SCAG lo reimprime el Tasha's).

import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Edicion } from '../../src/domain/ediciones';
import { resolverCopias, type Crudo } from './copias';
import { esMagico } from './magicos';
import { FUENTES_OBJETOS, MUNICION_BASICA, tipoDe } from './objetos';
import { edicionFuente, fuenteAdmitida, grupoFuente, leerMetaFuentes, type GrupoFuente, type MetaFuentes } from './fuentes';

export const RAIZ_5ETOOLS = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'fuentes', '5etools');

export type Con<T = Crudo> = T & { edicion: Edicion };

export interface Datos5e {
  meta: MetaFuentes;
  conjuros: Con[];
  clases: Con[];
  subclases: Con[];
  rasgosClase: Con[];
  rasgosSubclase: Con[];
  razas: Con[];
  subrazas: Con[];
  dotes: Con[];
  trasfondos: Con[];
  opcionales: Con[];
  /** Objetos no mágicos (armas, armaduras y equipo) de los libros de reglas básicos. */
  objetos: Con[];
  /** Objetos mágicos de todos los libros oficiales (menos las pociones que ya van en `objetos`). */
  magicos: Con[];
  /** Los que se aplican a un arma, armadura o munición cualquiera («+1 Weapon»), con lo suyo ya en la raíz. */
  variantesMagicas: Con[];
  /** Las armas, armaduras y equipo base de 5etools, con sus marcas (`sword`, `bow`…). */
  objetosBase: Con[];
  plantillasObjeto: { name: string; source: string; entriesTemplate: unknown[] }[];
  /** Condiciones y estados (Concentration, Surprised…), con su tipo en `_tipo`. */
  condiciones: Con[];
  /** Cualquier objeto de los libros básicos por «nombre|fuente» en minúsculas, entre o no en el compendio. */
  objetosPorRef: Map<string, Con>;
  /** Las maestrías de arma de 2024 con su texto. */
  maestrias: { name: string; source: string; entries: unknown[] }[];
  /** Qué clases tienen cada conjuro: `fuente minúsculas → nombre minúsculas → {class, classVariant, subclass}`. */
  listasConjuros: Record<string, Record<string, ListaConjuro>>;
  /** Lo que se ha quedado fuera y por qué, para el informe. */
  descartes: Descarte[];
}

export interface ListaConjuro {
  class?: Record<string, Record<string, boolean>>;
  classVariant?: Record<string, Record<string, { definedInSources?: string[] }>>;
  subclass?: Record<string, Record<string, Record<string, Record<string, { name: string; subSubclasses?: string[] }>>>>;
}

export interface Descarte {
  categoria: string;
  nombre: string;
  fuente: string;
  motivo: GrupoFuente | 'sidekick' | 'reimpreso' | 'sin-fecha' | 'clase-de-otra-edicion' | 'clase-excluida' | 'subclase-excluida' | 'raza-excluida' | 'raza-pnj' | 'objeto-de-ambientacion' | 'objeto-sin-tipo';
}

// ── Claves (cómo 5etools identifica cada cosa) ────────────────────

const k = (...p: unknown[]) => p.map((x) => String(x ?? '').toLowerCase()).join('|');
export const claveClase = (x: Record<string, unknown>) => k(x.name, x.source);
export const claveSubclase = (x: Record<string, unknown>) => k(x.shortName, x.source, x.className, x.classSource);
export const claveRasgoClase = (x: Record<string, unknown>) => k(x.name, x.className, x.classSource, x.level, x.source);
export const claveRasgoSubclase = (x: Record<string, unknown>) =>
  k(x.name, x.className, x.classSource, x.subclassShortName, x.subclassSource, x.level, x.source);
const claveSimple = (x: Record<string, unknown>) => k(x.name, x.source);
const claveSubraza = (x: Record<string, unknown>) => k(x.name, x.source, x.raceName, x.raceSource);

/** La fuente a la que se reimprimió: «Name|XPHB», o en subclases «Short|Class|ClassSrc|SubSrc». */
export function fuenteReimpresion(r: unknown): string | null {
  const uid = typeof r === 'string' ? r : (r as { uid?: string } | null)?.uid;
  if (!uid) return null;
  const p = uid.split('|');
  return (p.length >= 4 ? p[3] : p[1]) || 'PHB';
}

// ── Lectura ───────────────────────────────────────────────────────

function leer<T = unknown>(...ruta: string[]): T {
  const f = join(RAIZ_5ETOOLS, ...ruta);
  if (!existsSync(f)) throw new Error(`Falta ${f}. Clona los datos: ver scripts/importar-5etools.ts`);
  return JSON.parse(readFileSync(f, 'utf8')) as T;
}

/** Filtra una lista: fuera lo no oficial, lo sin fecha y lo reimpreso dentro de su misma edición. */
function filtrar(meta: MetaFuentes, categoria: string, lista: Crudo[], descartes: Descarte[], extra?: (x: Con) => Descarte['motivo'] | null): Con[] {
  const out: Con[] = [];
  for (const x of lista) {
    const fuera = (motivo: Descarte['motivo']) => descartes.push({ categoria, nombre: String(x.name), fuente: x.source, motivo });
    const g = grupoFuente(meta, x.source);
    if (g !== 'oficial') { fuera(g); continue; }
    if (!fuenteAdmitida(meta, x.source)) { fuera('sin-fecha'); continue; }
    const ed = edicionFuente(meta, x.source);
    const reimpresa = ((x.reprintedAs as unknown[] | undefined) ?? []).some((r) => {
      const s = fuenteReimpresion(r);
      return !!s && fuenteAdmitida(meta, s) && edicionFuente(meta, s) === ed;
    });
    if (reimpresa) { fuera('reimpreso'); continue; }
    const c = { ...x, edicion: ed } as Con;
    const motivo = extra?.(c);
    if (motivo) { fuera(motivo); continue; }
    out.push(c);
  }
  return out;
}

export function cargar5etools(): Datos5e {
  const meta = leerMetaFuentes(readFileSync(join(RAIZ_5ETOOLS, 'js', 'parser.js'), 'utf8'));
  const descartes: Descarte[] = [];

  const indice = (carpeta: string) => Object.values(leer<Record<string, string>>('data', carpeta, 'index.json'));
  const conjurosCrudos = indice('spells').flatMap((f) => leer<{ spell?: Crudo[] }>('data', 'spells', f).spell ?? []);
  const ficheros = indice('class').map((f) => leer<Record<string, Crudo[] | undefined>>('data', 'class', f));
  const de = (campo: string) => ficheros.flatMap((j) => j[campo] ?? []);

  const conjuros = filtrar(meta, 'conjuro', resolverCopias(conjurosCrudos, claveSimple), descartes);

  const clases = filtrar(meta, 'clase', resolverCopias(de('class'), claveClase), descartes, (c) => (c.isSidekick ? 'sidekick' : null));
  const clasesVivas = new Set(clases.map(claveClase));
  const edClase = new Map(clases.map((c) => [claveClase(c), c.edicion]));

  const subclases = filtrar(meta, 'subclase', resolverCopias(de('subclass'), claveSubclase), descartes, (s) => {
    const kc = k(s.className, s.classSource);
    if (!clasesVivas.has(kc)) return 'clase-excluida';
    // 5etools copia las subclases de 2014 bajo la clase de 2024: aquí cada subclase va con la clase de su edición.
    return edClase.get(kc) !== s.edicion ? 'clase-de-otra-edicion' : null;
  });
  const subclasesVivas = new Set(subclases.map((s) => k(s.shortName, s.source, s.className, s.classSource)));

  const rasgosClase = filtrar(meta, 'rasgo de clase', resolverCopias(de('classFeature'), claveRasgoClase), descartes,
    (r) => (clasesVivas.has(k(r.className, r.classSource)) ? null : 'clase-excluida'));
  const rasgosSubclase = filtrar(meta, 'rasgo de subclase', resolverCopias(de('subclassFeature'), claveRasgoSubclase), descartes,
    (r) => (subclasesVivas.has(k(r.subclassShortName, r.subclassSource, r.className, r.classSource)) ? null : 'subclase-excluida'));

  const r = leer<{ race: Crudo[]; subrace: Crudo[] }>('data', 'races.json');
  // Las razas de la DMG de 2014 son la regla de «monstruos como personajes» (Kuo-Toa, Zombie…) y su Aasimar es
  // el antiguo, que rehicieron Volo y Mordenkainen Presents sin marcarlo como reimpresión.
  const razas = filtrar(meta, 'raza', resolverCopias(r.race, claveSimple), descartes,
    (x) => (x.source === 'DMG' || (x.traitTags as string[] | undefined)?.includes('NPC Race') ? 'raza-pnj' : null));
  const razasVivas = new Set(razas.map(claveSimple));
  const subrazas = filtrar(meta, 'subraza', resolverCopias(r.subrace, claveSubraza), descartes,
    (s) => (razasVivas.has(k(s.raceName, s.raceSource)) ? null : 'raza-excluida'));

  const dotes = filtrar(meta, 'dote', resolverCopias(leer<{ feat: Crudo[] }>('data', 'feats.json').feat, claveSimple), descartes);
  const trasfondos = filtrar(meta, 'trasfondo', resolverCopias(leer<{ background: Crudo[] }>('data', 'backgrounds.json').background, claveSimple), descartes);
  const opcionales = filtrar(meta, 'opción de clase', resolverCopias(leer<{ optionalfeature: Crudo[] }>('data', 'optionalfeatures.json').optionalfeature, claveSimple), descartes);

  const base = leer<{ baseitem: Crudo[]; itemMastery: Datos5e['maestrias']; itemEntry: Datos5e['plantillasObjeto'] }>('data', 'items-base.json');
  // Lo no mágico y, de lo mágico, las pociones
  const items = leer<{ item: Crudo[] }>('data', 'items.json').item.filter((x) => x.rarity === 'none' || x.rarity === undefined || String(x.type ?? '').split('|')[0] === 'P');
  const todosObjetos = resolverCopias([...base.baseitem, ...items].filter((x) => FUENTES_OBJETOS.has(x.source)), claveSimple);
  // Todo, aunque no entre como ficha: lo usan los paquetes para saber qué llevan dentro
  const objetosPorRef = new Map(todosObjetos.map((x) => [`${String(x.name).toLowerCase()}|${x.source.toLowerCase()}`, { ...x, edicion: edicionFuente(meta, x.source) } as Con]));
  const objetos = filtrar(meta, 'objeto', todosObjetos, descartes, (x) => {
    if (!FUENTES_OBJETOS.has(x.source)) return 'objeto-de-ambientacion';
    if (x.age === 'modern' || x.age === 'futuristic' || x.age === 'renaissance') return 'objeto-de-ambientacion';
    // La munición, solo la básica en paquete; las Psychic Blades del Soulknife son un rasgo, no algo que se compre
    if (String(x.type).split('|')[0] === 'A' && !MUNICION_BASICA.has(String(x.name))) return 'objeto-sin-tipo';
    return tipoDe(x) && x.name !== 'Psychic Blade' ? null : 'objeto-sin-tipo';
  });

  const enObjetos = new Set(objetos.map(claveSimple));
  const magicos = filtrar(meta, 'objeto mágico', resolverCopias([...base.baseitem, ...leer<{ item: Crudo[] }>('data', 'items.json').item], claveSimple).filter(esMagico), descartes)
    .filter((x) => !enObjetos.has(claveSimple(x)));
  // Lo heredable (`inherits`) pasa a la raíz, también en lo que cambian las copias
  const variantes = leer<{ magicvariant: Crudo[] }>('data', 'magicvariants.json').magicvariant.map((v) => {
    const { inherits, _copy, type: _t, ...x } = v as Crudo & { inherits?: Record<string, unknown>; _copy?: Record<string, unknown> & { _mod?: Record<string, unknown> } };
    const copia = _copy && { ..._copy, _mod: Object.fromEntries(Object.entries(_copy._mod ?? {}).map(([c, m]) => [c.replace('inherits.', ''), m])) };
    return { ...x, ...inherits, ...(copia ? { _copy: copia } : {}) } as Crudo;
  });
  const variantesMagicas = filtrar(meta, 'variante mágica', resolverCopias(variantes, claveSimple).filter(esMagico), descartes);
  const objetosBase = base.baseitem.filter((x) => fuenteAdmitida(meta, x.source)).map((x) => ({ ...x, edicion: edicionFuente(meta, x.source) }) as Con);

  const cd = leer<{ condition: Crudo[]; status: Crudo[] }>('data', 'conditionsdiseases.json');
  const condiciones = filtrar(meta, 'condición', [...cd.condition.map((x) => ({ ...x, _tipo: 'Condición' })), ...cd.status.map((x) => ({ ...x, _tipo: 'Estado' }))], descartes);

  return {
    meta, conjuros, condiciones, clases, subclases, rasgosClase, rasgosSubclase, razas, subrazas, dotes, trasfondos, opcionales, objetos, magicos, variantesMagicas, objetosBase, plantillasObjeto: base.itemEntry, objetosPorRef, maestrias: base.itemMastery,
    listasConjuros: leer('data', 'generated', 'gendata-spell-source-lookup.json'), descartes,
  };
}
