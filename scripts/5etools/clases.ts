// Una clase de 5etools → una entrada del compendio con todo lo que el creador de personaje necesita: dado de golpe,
// salvaciones, competencias y habilidades a elegir, la tabla por nivel (con sus columnas: furias, espacios…), los
// rasgos de cada nivel con su texto, el nivel al que se elige subclase, lo que se elige por el camino (estilos de
// combate, invocaciones…), el lanzamiento de conjuros y, dentro, sus subclases con sus propios rasgos.

import type { EleccionClase, EntradaClase, FilaClase, OpcionClase, RasgoClase, SubclaseCompendio } from '../../src/domain/compendio';
import { CAR_INGLES, CLASE_INGLES } from '../../src/domain/compendioEfectos';
import type { Caracteristica, Habilidad } from '../../src/domain/tipos';
import type { Con } from './cargar';
import { slug } from './conjuros';
import { conjurosDe, HABILIDAD_INGLES, prerrequisitoDe } from './dotes';
import { MECANICAS_RASGOS, MODIFICADORES_RASGOS, RESISTENCIAS_RASGOS } from './mecanicasRasgos';
import { modificadoresDeTexto } from './pasivasRasgo';
import { aTexto, limpiar, type ResolverRef } from './texto';

const CLASE_ES: Record<string, string> = { ...CLASE_INGLES, artificer: 'Artífice' };
const ARMADURA: Record<string, string> = { light: 'ligera', medium: 'media', heavy: 'pesada', shield: 'escudos' };
const ARMAS: Record<string, string> = { simple: 'sencillas', martial: 'marciales' };
const PROGRESION: Record<string, NonNullable<EntradaClase['conjuros']>['progresion']> = {
  full: 'completo', '1/2': 'medio', '1/3': 'tercio', pact: 'pacto', artificer: 'artifice',
};

export const competenciaDe = (nivel: number) => Math.ceil(nivel / 4) + 1;

/** La clave con la que 5etools apunta a un rasgo: «Rage|Barbarian|XPHB|1» (la fuente de la clase, PHB si falta). */
export function claveRasgo(ref: string): string {
  const [nombre, clase, fuenteClase, nivel, fuente] = ref.split('|');
  const fc = fuenteClase || 'PHB';
  return [nombre, clase, fc, nivel, fuente || fc].map((s) => s.toLowerCase()).join('|');
}

/** Igual para los de subclase: «Frenzy|Barbarian|XPHB|Berserker|XPHB|3». */
export function claveRasgoSub(ref: string): string {
  const [nombre, clase, fuenteClase, corto, fuenteSub, nivel, fuente] = ref.split('|');
  const fc = fuenteClase || 'PHB';
  const fs = fuenteSub || fc;
  return [nombre, clase, fc, corto, fs, nivel, fuente || fs].map((s) => s.toLowerCase()).join('|');
}

export interface IndiceRasgos {
  clase: Map<string, Con>;
  subclase: Map<string, Con>;
}

export function indexarRasgos(rasgosClase: Con[], rasgosSubclase: Con[]): IndiceRasgos {
  const k = (...p: unknown[]) => p.map((s) => String(s ?? '').toLowerCase()).join('|');
  return {
    clase: new Map(rasgosClase.map((r) => [k(r.name, r.className, r.classSource, r.level, r.source), r])),
    subclase: new Map(rasgosSubclase.map((r) => [k(r.name, r.className, r.classSource, r.subclassShortName, r.subclassSource, r.level, r.source), r])),
  };
}

/** Las referencias dentro de un rasgo (`refSubclassFeature`) se sustituyen por su nombre y su texto. */
const resolverDe = (ind: IndiceRasgos): ResolverRef => (tipo, ref) => {
  const r = tipo === 'refSubclassFeature' ? ind.subclase.get(claveRasgoSub(ref)) : tipo === 'refClassFeature' ? ind.clase.get(claveRasgo(ref)) : undefined;
  if (!r) return null;
  return `${r.name}. ${aTexto(r.entries as never, resolverDe(ind))}`;
};

const esMejora = (nombre: string) => /^(ability score improvement|epic boon)$/i.test(nombre);

function rasgoDe(r: Con | undefined, nombre: string, nivel: number, ind: IndiceRasgos, deSubclase = false): RasgoClase {
  return {
    nombre: r ? String(r.name) : nombre, nivel,
    descripcion: r ? aTexto(r.entries as never, resolverDe(ind)) : '',
    ...(deSubclase ? { deSubclase: true } : {}), ...(esMejora(nombre) ? { mejora: true } : {}),
  };
}

/** Cabeceras de la tabla en español: son etiquetas de la app, no texto del manual. */
const COLUMNA_ES: Record<string, string> = {
  Rages: 'Furias', 'Rage Damage': 'Daño de furia', 'Weapon Mastery': 'Maestrías', 'Cantrips Known': 'Trucos', Cantrips: 'Trucos',
  'Spells Known': 'Conjuros conocidos', 'Prepared Spells': 'Conjuros preparados', 'Spell Slots': 'Espacios', 'Slot Level': 'Nivel de espacio',
  'Invocations Known': 'Invocaciones', Invocations: 'Invocaciones', 'Sorcery Points': 'Puntos de hechicería', 'Ki Points': 'Puntos de ki',
  'Focus Points': 'Puntos de concentración', 'Martial Arts': 'Artes marciales', 'Unarmored Movement': 'Movimiento sin armadura',
  'Sneak Attack': 'Ataque furtivo', 'Channel Divinity': 'Canalizar divinidad', 'Wild Shape': 'Forma salvaje', 'Second Wind': 'Nuevas energías',
  'Favored Enemy': 'Enemigo predilecto', 'Bardic Die': 'Dado de inspiración', 'Infusions Known': 'Infusiones', 'Infused Items': 'Objetos infundidos',
  'Plans Known': 'Planos', 'Magic Items': 'Objetos mágicos',
};

/** Las columnas propias de la clase y las de espacios, en una sola lista de cabeceras y valores por nivel. */
function tablaDe(x: Con): { columnas: string[]; filas: string[][] } {
  const columnas: string[] = [];
  const filas: string[][] = Array.from({ length: 20 }, () => []);
  const celda = (c: unknown): string => (typeof c === 'object' && c ? aTexto(c as never) : limpiar(String(c ?? '')));
  for (const g of (x.classTableGroups as { colLabels?: string[]; rows?: unknown[][]; rowsSpellProgression?: unknown[][] }[] | undefined) ?? []) {
    const etiquetas = (g.colLabels ?? []).map((c) => limpiar(String(c)));
    const filasG = g.rows ?? g.rowsSpellProgression ?? [];
    columnas.push(...etiquetas.map((e) => (g.rowsSpellProgression ? `Espacios de nivel ${e.replace(/(st|nd|rd|th)$/, '')}` : COLUMNA_ES[e] ?? e)));
    for (let i = 0; i < 20; i++) filas[i].push(...etiquetas.map((_, j) => celda(filasG[i]?.[j]) || '—'));
  }
  return { columnas, filas };
}

function competenciasDe(x: Con): NonNullable<EntradaClase['competencias']> {
  const sp = (x.startingProficiencies as Record<string, unknown> | undefined) ?? {};
  const lista = (v: unknown) => ((v as unknown[] | undefined) ?? []).map((a) => (typeof a === 'string' ? a : String((a as { full?: string; proficiency?: string }).full ?? (a as { proficiency?: string }).proficiency ?? '')));
  const armaduras = lista(sp.armor).map((a) => ARMADURA[a] ?? limpiar(a)).filter(Boolean);
  const armas = lista(sp.weapons).map((a) => ARMAS[a] ?? limpiar(a)).filter(Boolean);
  const herramientas = lista(sp.tools).map((a) => limpiar(a)).filter(Boolean);
  const hab = ((sp.skills as { choose?: { from?: string[]; count?: number }; any?: number }[] | undefined) ?? [])[0];
  const habilidades = hab?.choose
    ? { elige: hab.choose.count ?? 1, de: (hab.choose.from ?? []).map((h) => HABILIDAD_INGLES[h]).filter(Boolean) as Habilidad[] }
    : { elige: hab?.any ?? 0, de: [] as Habilidad[] };
  return { armaduras, armas, herramientas, habilidades };
}

/**
 * Lo que se elige al subir: opciones de clase (invocaciones, maniobras…, `featureType`) y, en 2024, dotes de una
 * categoría (el estilo de combate es una dote: su tipo va como «dote:FS»).
 */
/** Las opciones de clase y las dotes, para rellenar cada elección con lo que se puede coger. */
export interface FuentesOpciones {
  opcionales: Con[];
  dotes: Con[];
  nombreFuente: (src: string) => string;
}

function opcionDe(o: Con, nombreFuente: (src: string) => string): OpcionClase {
  const pre = o.prerequisite as { level?: number | { level: number } }[] | undefined;
  const nivel = pre?.map((p) => (typeof p.level === 'number' ? p.level : p.level?.level)).find((n) => n);
  const prerrequisito = prerrequisitoDe(pre as never);
  return {
    nombre: String(o.name), descripcion: aTexto(o.entries as never), fuente: o.source, libro: nombreFuente(o.source),
    ...(prerrequisito ? { prerrequisito } : {}), ...(nivel ? { nivel } : {}),
  };
}

/** Lo que se puede elegir de un tipo («EI», «dote:FS»), de la edición de la clase; si en ella no hay nada, de la otra. */
function opcionesDe(tipos: string[], edicion: string, f: FuentesOpciones): OpcionClase[] {
  const de = (ed: string | null) => tipos.flatMap((t) => (t.startsWith('dote:')
    ? f.dotes.filter((d) => d.category === t.slice(5) && (!ed || d.edicion === ed))
    : f.opcionales.filter((o) => (o.featureType as string[]).includes(t) && (!ed || o.edicion === ed))));
  const lista = de(edicion).length ? de(edicion) : de(null);
  const vistas = new Set<string>();
  return lista.filter((o) => !vistas.has(String(o.name)) && !!vistas.add(String(o.name)))
    .map((o) => opcionDe(o, f.nombreFuente)).sort((a, b) => a.nombre.localeCompare(b.nombre, 'en'));
}

function eleccionesDe(x: Con, f?: FuentesOpciones): EleccionClase[] {
  type Prog = { name: string; featureType?: string[]; category?: string[]; progression: number[] | Record<string, number> };
  const opciones = (x.optionalfeatureProgression as Prog[] | undefined) ?? [];
  const dotes = ((x.featProgression as Prog[] | undefined) ?? []).map((f) => ({ ...f, featureType: (f.category ?? []).map((c) => `dote:${c}`) }));
  const lista = [...opciones, ...dotes].map((o) => ({ ...o, featureType: o.featureType ?? [] }));
  return lista.map((o) => {
    const porNivel: Record<number, number> = {};
    if (Array.isArray(o.progression)) o.progression.forEach((n, i) => { if (n && n !== o.progression[i - 1 as never]) porNivel[i + 1] = n; });
    else for (const [nv, n] of Object.entries(o.progression)) porNivel[Number(nv)] = n;
    const opciones = f ? opcionesDe(o.featureType, x.edicion, f) : [];
    return { nombre: o.name, tipo: o.featureType, porNivel, ...(opciones.length ? { opciones } : {}) };
  });
}

/** «FUE 13 o DES 13», «SAB 13 y DES 13». */
function multiclaseDe(x: Con): string | undefined {
  const req = (x.multiclassing as { requirements?: Record<string, unknown> } | undefined)?.requirements;
  if (!req) return undefined;
  const { or, ...todos } = req as { or?: Record<string, number>[] } & Record<string, number>;
  const partes = [
    Object.keys(todos).length ? prerrequisitoDe([{ ability: [todos] }]) : undefined,
    or ? prerrequisitoDe([{ ability: or.flatMap((g) => Object.entries(g).map(([k, v]) => ({ [k]: v }))) }]) : undefined,
  ];
  return partes.filter(Boolean).join(', ') || undefined;
}

type Entrada = string | { type?: string; subclassFeature?: string };

/**
 * Un rasgo de subclase y, por separado, los que lleva dentro: 5etools mete «Form of the Beast» o «Disciple of Life»
 * como referencias (`refSubclassFeature`) dentro del primero, y antes salían pegados a él como un solo texto. Ahora
 * cada uno es su propio rasgo, con su nivel, para que la ficha los tenga separados y cada uno pueda llevar sus
 * mecánicas. Solo se separan las referencias del primer nivel del texto; las de más dentro siguen en el párrafo.
 */
function rasgosSubDe(ref: string, ind: IndiceRasgos, vistos = new Set<string>()): RasgoClase[] {
  const clave = claveRasgoSub(ref);
  if (vistos.has(clave)) return [];
  vistos.add(clave);
  const p = ref.split('|');
  const r = ind.subclase.get(clave);
  const entradas = (r?.entries as Entrada[] | undefined) ?? [];
  const hijos = entradas.filter((x): x is { type: string; subclassFeature: string } => typeof x === 'object' && x.type === 'refSubclassFeature' && !!x.subclassFeature && ind.subclase.has(claveRasgoSub(x.subclassFeature)));
  const propio = r ? { ...r, entries: entradas.filter((x) => !hijos.includes(x as never)) } : undefined;
  const rasgo = rasgoDe(propio, p[0], Number(p[5]), ind);
  return [rasgo, ...hijos.flatMap((h) => rasgosSubDe(h.subclassFeature, ind, vistos))];
}

export function subclaseDe5e(s: Con, ind: IndiceRasgos, nombreFuente: (src: string) => string, f?: FuentesOpciones): SubclaseCompendio {
  const otraFuente = ['PHB', 'XPHB'].includes(s.source) ? '' : `-${s.source.toLowerCase()}`;
  const id = `subclase:${slug(String(s.className))}-${slug(String(s.shortName))}${s.edicion === '2024' ? '-2024' : ''}${otraFuente}`;
  const vistos = new Set<string>();
  const rasgos = ((s.subclassFeatures as string[] | undefined) ?? []).flatMap((ref) => rasgosSubDe(ref, ind, vistos))
    // Un rasgo que solo anunciaba a los de dentro se queda sin texto propio: fuera
    .filter((r, i, xs) => r.descripcion || !xs.some((x, j) => j > i && x.nivel === r.nivel))
    .map((r) => {
      const mecanicas = MECANICAS_RASGOS[`${id}|${r.nombre}`];
      // Los curados a mano mandan; si no, las pasivas fijas que dice el texto (pasivasRasgo.ts)
      const deTexto = modificadoresDeTexto(r.descripcion);
      const modificadores = MODIFICADORES_RASGOS[`${id}|${r.nombre}`] ?? (deTexto.length ? deTexto : undefined);
      const resistenciaVariable = RESISTENCIAS_RASGOS[`${id}|${r.nombre}`];
      return { ...r, ...(mecanicas ? { mecanicas } : {}), ...(modificadores ? { modificadores } : {}), ...(resistenciaVariable ? { resistenciaVariable } : {}) };
    });
  const conjuros = conjurosDe(s.additionalSpells as never);
  const elecciones = eleccionesDe(s, f);
  return {
    id,
    nombre: String(s.name), corto: String(s.shortName), version: s.edicion, fuente: s.source, libro: nombreFuente(s.source), rasgos,
    ...(conjuros ? { conjuros: conjuros.replace(/\. Añádelos desde el compendio$/, '') } : {}),
    ...(elecciones.length ? { elecciones } : {}),
  };
}

export interface ContextoClase {
  ind: IndiceRasgos;
  subclases: Con[];
  nombreFuente: (src: string) => string;
  previo?: { id?: string; iconoUrl?: string; iconoArchivo?: string };
  opciones?: FuentesOpciones;
}

export function claseDe5e(x: Con, ctx: ContextoClase): EntradaClase {
  const { ind } = ctx;
  const ingles = String(x.name);
  const refs = (x.classFeatures as (string | { classFeature: string; gainSubclassFeature?: boolean })[] | undefined) ?? [];
  // Fuera las referencias a rasgos de libros que no entran (5etools mete en el Ranger de 2024 uno de World of Warcraft)
  const vivos = refs.filter((ref) => {
    const clave = typeof ref === 'string' ? ref : ref.classFeature;
    return !clave.split('|')[4] || ind.clase.has(claveRasgo(clave));
  });
  const rasgos: RasgoClase[] = vivos.map((ref) => {
    const clave = typeof ref === 'string' ? ref : ref.classFeature;
    const p = clave.split('|');
    return rasgoDe(ind.clase.get(claveRasgo(clave)), p[0], Number(p[3]), ind, typeof ref === 'object' && !!ref.gainSubclassFeature);
  });
  const nivelSubclase = rasgos.find((r) => r.deSubclase)?.nivel;
  const { columnas, filas } = tablaDe(x);
  const tabla: FilaClase[] = filas.map((valores, i) => ({
    nivel: i + 1, competencia: competenciaDe(i + 1), rasgos: rasgos.filter((r) => r.nivel === i + 1).map((r) => r.nombre), valores,
  }));
  const salvaciones = ((x.proficiency as string[] | undefined) ?? []).map((c) => CAR_INGLES[c]).filter(Boolean) as Caracteristica[];
  const primaria = (x.primaryAbility as Record<string, boolean>[] | undefined)?.[0];
  const principal = (primaria ? CAR_INGLES[Object.keys(primaria)[0]] : undefined) ?? CAR_INGLES[String(x.spellcastingAbility ?? '')] ?? salvaciones[0];
  const hd = (x.hd as { faces: number } | undefined)?.faces ?? 8;
  const progresion = PROGRESION[String(x.casterProgression ?? '')];
  const subclases = ctx.subclases.map((s) => subclaseDe5e(s, ind, ctx.nombreFuente, ctx.opciones)).sort((a, b) => a.nombre.localeCompare(b.nombre, 'en'));
  const elecciones = eleccionesDe(x, ctx.opciones);
  const multiclase = multiclaseDe(x);
  const equipo = (x.startingEquipment as { default?: string[] } | undefined)?.default;
  return {
    id: ctx.previo?.id ?? `clase:${slug(ingles)}${x.edicion === '2024' ? '-2024' : ''}`,
    version: x.edicion, categoria: 'clase', nombre: CLASE_ES[ingles.toLowerCase()] ?? ingles, ingles,
    descripcion: rasgos.filter((r) => !r.deSubclase).map((r) => `Level ${r.nivel}: ${r.nombre}`).join('\n'),
    wiki: `https://5e.tools/classes.html#${encodeURIComponent(ingles.toLowerCase())}_${x.source.toLowerCase()}`,
    fuente: x.source, libro: ctx.nombreFuente(x.source),
    automatizacion: 'parcial',
    ...(ctx.previo?.iconoUrl ? { iconoUrl: ctx.previo.iconoUrl } : {}), ...(ctx.previo?.iconoArchivo ? { iconoArchivo: ctx.previo.iconoArchivo } : {}),
    dadoGolpe: hd, principal, salvaciones, competencias: competenciasDe(x),
    ...(nivelSubclase ? { nivelSubclase } : {}),
    tituloSubclase: limpiar(String(x.subclassTitle ?? 'Subclass')),
    columnas, tabla, rasgos, subclases,
    ...(elecciones.length ? { elecciones } : {}),
    ...(progresion ? {
      conjuros: {
        caracteristica: CAR_INGLES[String(x.spellcastingAbility)] ?? principal, progresion,
        ...(x.cantripProgression ? { trucos: x.cantripProgression as number[] } : {}),
        ...(x.preparedSpellsProgression ? { preparados: x.preparedSpellsProgression as number[] } : {}),
        ...(x.spellsKnownProgression ? { conocidos: x.spellsKnownProgression as number[] } : {}),
      },
    } : {}),
    ...(multiclase ? { multiclase } : {}),
    ...(equipo ? { equipo: equipo.map((e) => limpiar(e)) } : {}),
  };
}
