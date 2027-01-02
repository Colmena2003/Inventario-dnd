// El compendio de criaturas (herramienta del Máster en la Mesa): las fichas de 5etools ya traducidas a la ficha
// estructurada (fichaCriatura.ts), listas para meter en el bestiario del Máster y arrastrar al mapa. Los datos los
// genera scripts/importar-criaturas.ts en src/data/criaturas/ y la web los carga solo al abrir el compendio.
//
// También sabe qué bestias valen para la Forma salvaje del druida en cada edición y nivel, para el día en que el
// druida elija su forma desde su habilidad y se transforme.

import { valorDesafio } from './bestiario';
import { conjurosNombrados, unaVezPorRonda } from './fichaCriatura';
import { gastoDeMagia } from './magiaConAccion';
import type { Edicion } from './ediciones';
import { velocidadesDeTexto } from './actor';
import { norm } from './texto';
import type { Caracteristica, Criatura, HabilidadCriatura, HabilidadPj } from './tipos';
import { rasgoDeEntrada, type EntradaConjuro } from './compendio';
import { DESCRIPCION_MAX } from './registro';
import { aplicarModificaciones, CLAVE_COMPANERO_REANIMADO } from './companeroReanimado';

export type FichaCompendio = Omit<Criatura, 'id' | 'creada' | 'actualizada'>;

/**
 * Una criatura que sale de un conjuro o de un rasgo de clase y cambia con quien la trae (Summon Beast, la bestia del
 * explorador, el defensor de acero…): su CA, sus PV, sus ataques y sus CD dependen del nivel del conjuro, del nivel de
 * clase, de la competencia o de un modificador del personaje. La ficha del compendio va neutra; al añadirla se calcula
 * con `fichaInvocada`.
 */
export interface InvocacionCompendio {
  /** El conjuro del que sale: «Summon Beast». */
  conjuro?: string;
  /** O la clase que la trae, como la llaman las fichas: «Explorador». */
  clase?: string;
  /** El nivel más bajo al que se puede lanzar el conjuro (0 si es de clase). */
  nivelBase: number;
  /** La característica del personaje cuyo modificador suma («plus your Wisdom modifier»). */
  car?: Caracteristica;
  /** CA = base + (nivel del conjuro | competencia | modificador). */
  ca?: { base: number; nivel?: boolean; pb?: boolean; mod?: boolean };
  /** PV = base + porNivel × (nivel − nivelBase) + porNivelClase × nivel de clase (+ modificador). */
  pv?: { base: number; porNivel: number; porNivelClase?: number; mod?: boolean };
  /** Ataque múltiple: la mitad del nivel (redondeando abajo), más las acciones que usa además (su aliento). */
  multiataque?: { mas: number };
  /** Su bonificación por competencia es la del lanzador. */
  competenciaLanzador?: boolean;
  /** «Primal Bond»: el rasgo que suma la competencia del personaje a sus pruebas y salvaciones. */
  vinculo?: string;
  /** Lo que se rellena en cada acción. */
  acciones: {
    id: string;
    /** Su tirada es el ataque de conjuros del lanzador. */
    ataque?: boolean;
    /** Su tirada es este número más la competencia («+3 plus PB»). */
    ataquePb?: number;
    /** Las partes del daño (del ataque o de su salvación) que suman el nivel, la competencia o el modificador. */
    ajustes?: { en: 'danos' | 'salvacion'; i: number; nivel?: boolean; pb?: boolean; mod?: boolean; /** Un dado más por nivel por encima del más bajo (Animate Objects 2024). */ dados?: boolean }[];
    /** Su salvación usa la CD del lanzador. */
    salvacion?: boolean;
    /** La CD para escapar de su agarre es la del lanzador. */
    escapeLanzador?: boolean;
  }[];
}

/** Lo que hace falta para calcularla: el nivel del conjuro (o de clase) y los números de quien la trae. */
export interface DatosLanzamiento {
  /** Nivel del conjuro (en las de clase, no cuenta). */
  nivel: number;
  /** Su bono de ataque de conjuros. */
  ataque: number;
  /** Su CD de salvación de conjuros. */
  cd: number;
  /** Su bonificación por competencia. */
  competencia: number;
  /** Su nivel en la clase que la trae (la bestia del explorador). */
  nivelClase?: number;
  /** El modificador de la característica que suma (`InvocacionCompendio.car`). */
  mod?: number;
  /** Quién la trae (para el nombre): «Blancanieves». */
  lanzador?: string;
  /** Lo que eligió quien la trae y la cambia: las modificaciones del compañero reanimado (companeroReanimado.ts). */
  opciones?: string[];
}

/**
 * Un conjuro de su magia, guardado por referencia al compendio (los datos pesan la mitad): al cargar, `resolverConjuros`
 * lo copia entero con `rasgoDeEntrada`, como lo haría el taller.
 */
export interface ConjuroDeCriatura {
  /** Su id en la ficha. */
  id: string;
  /** El id del conjuro en el compendio: «conjuro:fireball». */
  ref: string;
  /** «self only», «level 4 version». */
  nota?: string;
  /** Innato: sin espacio. */
  innato?: boolean;
  /** Innato «X al día» (sin él, a voluntad). */
  usosMax?: number;
}

export interface EntradaCriatura {
  /** «wolf|xmm»: nombre y libro de 5etools, en minúsculas. */
  clave: string;
  /** Sigla del libro: «XMM». */
  fuente: string;
  /** Nombre del libro: «Monster Manual (2025)». */
  libro: string;
  edicion: Edicion;
  /** «familiar», «enjambre», «forma elemental»… */
  etiquetas?: string[];
  ficha: FichaCompendio;
  /** Si sale de un conjuro y cambia con su nivel y su lanzador. */
  invocacion?: InvocacionCompendio;
  /** Los conjuros de su magia, por referencia (se copian en `ficha.lanzador.conjuros` al cargar). */
  conjuros?: ConjuroDeCriatura[];
}

/** El conjuro entero de una referencia: el del compendio, con lo innato, sus usos y su nota. */
export function conjuroDeRef(x: ConjuroDeCriatura, entrada: EntradaConjuro): HabilidadPj {
  const h = rasgoDeEntrada(entrada, x.id);
  return {
    ...h, ...(x.nota ? { descripcion: `(${x.nota}.) ${h.descripcion ?? ''}`.slice(0, DESCRIPCION_MAX) } : {}),
    ...(x.innato ? { conjuro: { ...h.conjuro!, innato: true }, ...(x.usosMax ? { usosMax: x.usosMax, usos: x.usosMax, recarga: 'Descanso largo' } : {}) } : {}),
  };
}

/** Copia en su ficha los conjuros que trae por referencia (los que no estén en el compendio se quedan fuera). */
export function resolverConjuros(e: EntradaCriatura, porId: ReadonlyMap<string, EntradaConjuro>): EntradaCriatura {
  // «The succubus casts Dominate Person… using Charisma as the spellcasting ability (spell save DC 15)»: su única magia es esa acción
  const suya = (h: HabilidadCriatura) => h.tipo === 'accion' && !h.ataque && /^The [\w' -]+ casts (?!Invisibility on itself)[^.]*using (\w+) as the spellcasting ability(?: \(spell save DC (\d+)\))?/.exec(h.descripcion ?? '');
  const m = e.ficha.lanzador ? null : e.ficha.habilidades.map(suya).find(Boolean), car = m && (CAR_LARGA[m[1].toLowerCase()] ?? null);
  const lanzador = e.ficha.lanzador ?? (car ? { car, ...(m![2] ? { cd: Number(m![2]) } : {}), espacios: [], conjuros: [] } : undefined);
  if (!lanzador) return e;
  const conjuros = (e.conjuros ?? []).flatMap((x) => { const c = porId.get(x.ref); return c ? [conjuroDeRef(x, c)] : []; });
  // «The lich casts Fear… can't take this action again until the start of its next turn» (2024): es una legendaria que 5etools guarda
  // con su magia, y su conjuro no está entre los suyos
  const habilidades = e.ficha.habilidades.map((h) => {
    const legendaria = h.tipo === 'rasgo' && unaVezPorRonda(h);
    if (!legendaria && !gastoDeMagia(h) && !suya(h)) return h;
    const nuevos = conjurosNombrados(h.descripcion ?? '').flatMap(({ nombre, nivel }, n) => {
      if (conjuros.some((x) => x.nombre === nombre)) return [];
      const c = porId.get(`conjuro:${nombre.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${e.edicion}`);
      return c ? [conjuroDeRef({ id: `${h.id}-cj${n + 1}`, ref: c.id, innato: true, ...(nivel ? { nota: `level ${nivel} version` } : {}) }, c)] : [];
    });
    if (!nuevos.length) return h;
    conjuros.push(...nuevos.map((x) => ({ ...x, conjuro: { ...x.conjuro!, soloAccion: true as const } })));
    // Las demás las convierte en acción `plantillaDe`, también en las guardadas
    if (!legendaria) return h;
    return { ...h, tipo: 'legendaria' as const, gasto: 'legendaria' as const };
  });
  if (!conjuros.length) return e;
  return { ...e, ficha: { ...e.ficha, habilidades, lanzador: { ...lanzador, conjuros } } };
}

const CAR_LARGA: Record<string, Caracteristica> = { intelligence: 'int', wisdom: 'sab', charisma: 'car', constitution: 'con' };

/** Los bloques de datos, por si se quiere cargar solo uno. */
export const BLOQUES_COMPENDIO = ['bestias', 'invocaciones', 'companeros', 'conjuradas', 'manual'] as const;

/** Carga los bloques (cada uno es un archivo aparte: no pesa en la web hasta que se abre el compendio). */
export async function cargarCompendioCriaturas(): Promise<EntradaCriatura[]> {
  const [hechizos, ...partes] = await Promise.all([
    import('../data/compendio/hechizos.json').then((m) => m.default as unknown as EntradaConjuro[]),
    import('../data/criaturas/bestias.json').then((m) => m.default as unknown as EntradaCriatura[]),
    import('../data/criaturas/invocaciones.json').then((m) => m.default as unknown as EntradaCriatura[]),
    import('../data/criaturas/companeros.json').then((m) => m.default as unknown as EntradaCriatura[]),
    import('../data/criaturas/conjuradas.json').then((m) => m.default as unknown as EntradaCriatura[]),
    import('../data/criaturas/manual.json').then((m) => m.default as unknown as EntradaCriatura[]),
  ]);
  const porId = new Map(hechizos.map((x) => [x.id, x]));
  return partes.flat().map((e) => resolverConjuros(e, porId));
}

/** Solo las bestias (y los elementales de la Luna): lo que necesita la Forma salvaje, sin cargar lo demás. */
export async function cargarBestias(): Promise<EntradaCriatura[]> {
  return (await import('../data/criaturas/bestias.json')).default as unknown as EntradaCriatura[];
}

// ── Forma salvaje ───────────────────────────────────────────────────

export interface OpcionesForma {
  edicion: Edicion;
  /** Nivel de druida. */
  nivel: number;
  /** Círculo de la Luna. */
  luna?: boolean;
  /** De qué edición son las bestias, si no es la de sus reglas (un druida de 2024 con el Manual de 2014). */
  bestias?: Edicion;
}

/**
 * El desafío máximo y lo que no puede tener la forma a ese nivel de druida.
 * [2014] CR 1/4 sin volar ni nadar (nivel 2), CR 1/2 sin volar (4), CR 1 (8). Luna: CR 1 desde el 2 y nivel/3 desde el 6.
 * [2024] CR 1/4 sin volar (2), CR 1/2 sin volar (4), CR 1 (8). Luna: el mayor entre eso y nivel/3 (CR 1 al 3).
 */
export function limiteForma(o: OpcionesForma): { cr: number; sinVolar: boolean; sinNadar: boolean } | null {
  if (o.nivel < 2) return null;
  const base = o.nivel >= 8 ? 1 : o.nivel >= 4 ? 0.5 : 0.25;
  if (o.edicion === '2014') {
    const cr = o.luna ? Math.max(1, o.nivel >= 6 ? Math.floor(o.nivel / 3) : 1) : base;
    return { cr, sinVolar: o.nivel < 8, sinNadar: o.nivel < 4 };
  }
  const cr = o.luna && o.nivel >= 3 ? Math.max(base, 1, Math.floor(o.nivel / 3)) : base;
  return { cr, sinVolar: o.nivel < 8, sinNadar: false };
}

const esBestia = (c: Pick<FichaCompendio, 'tipo'>) => norm(c.tipo ?? '').startsWith('bestia');

/** ¿Vale esta criatura como forma salvaje? (las bestias; y los elementales del Círculo de la Luna de 2014 desde el 10). */
export function valeComoForma(e: Pick<EntradaCriatura, 'ficha' | 'etiquetas' | 'edicion'>, o: OpcionesForma): boolean {
  if (e.edicion !== (o.bestias ?? o.edicion)) return false;
  if (e.etiquetas?.includes('forma elemental')) return o.edicion === '2014' && !!o.luna && o.nivel >= 10;
  if (!esBestia(e.ficha) || e.etiquetas?.includes('enjambre')) return false;
  const l = limiteForma(o);
  if (!l) return false;
  // Sin desafío (la mosca gigante de la Figurilla de poder maravilloso) no es una forma que se pueda elegir
  if (!e.ficha.desafio || valorDesafio(e.ficha.desafio) > l.cr) return false;
  const v = velocidadesDeTexto(e.ficha.velocidad);
  if (l.sinVolar && v.volar) return false;
  if (l.sinNadar && v.nadar) return false;
  return true;
}

// ── Búsqueda ────────────────────────────────────────────────────────

export interface FiltroCompendio {
  texto?: string;
  edicion?: Edicion | 'todas';
  /** «Bestia», «Elemental»… */
  tipo?: string;
  /** Desafío mínimo y máximo (0,125 = 1/8). */
  crMin?: number;
  crMax?: number;
  /** Solo las formas que puede tomar un druida así. */
  forma?: OpcionesForma;
  etiqueta?: string;
}

export function filtrarCompendio(lista: readonly EntradaCriatura[], f: FiltroCompendio): EntradaCriatura[] {
  const q = norm(f.texto ?? '');
  return lista.filter((e) => {
    if (f.edicion && f.edicion !== 'todas' && e.edicion !== f.edicion) return false;
    if (f.tipo && norm(e.ficha.tipo ?? '') !== norm(f.tipo)) return false;
    const cr = valorDesafio(e.ficha.desafio);
    if ((f.crMin != null || f.crMax != null) && cr < 0) return false;
    if (f.crMin != null && cr < f.crMin) return false;
    if (f.crMax != null && cr > f.crMax) return false;
    if (f.etiqueta && !e.etiquetas?.includes(f.etiqueta)) return false;
    if (f.forma && !valeComoForma(e, f.forma)) return false;
    if (q && !norm(`${e.ficha.nombre} ${e.ficha.tipo ?? ''} ${e.ficha.subtipo ?? ''} ${e.libro} ${e.fuente} ${(e.etiquetas ?? []).join(' ')}`).includes(q)) return false;
    return true;
  });
}

/** La que ya está en el bestiario del Máster sacada de esta entrada (para no duplicarla). */
export const yaEnBestiario = (bestiario: readonly Criatura[] | undefined, e: Pick<EntradaCriatura, 'clave'>, l?: DatosLanzamiento) =>
  (bestiario ?? []).find((c) => c.compendio === claveEnBestiario(e, l) && (c.libro ?? 'dm') === 'dm');

/** La clave en el bestiario de lo que sale de esta entrada (una invocación, con su nivel y su lanzador). */
export const claveEnBestiario = (e: Pick<EntradaCriatura, 'clave'>, l?: DatosLanzamiento) =>
  (l ? `${e.clave}|n${l.nivel}|c${l.nivelClase ?? 0}|${norm(l.lanzador ?? '')}|${l.ataque}|${l.cd}|${l.competencia}|${l.mod ?? 0}${l.opciones?.length ? `|${l.opciones.map(norm).join('+')}` : ''}` : e.clave);

/** Los datos para crearla en el bestiario del Máster: su ficha tal cual, en el libro del Máster y sin que la vea la party. */
export function fichaParaBestiario(e: EntradaCriatura, l?: DatosLanzamiento): FichaCompendio {
  const f = e.invocacion && l ? fichaInvocada(e, l) : structuredClone(e.ficha);
  return { ...f, libro: 'dm', acceso: 'ninguno', compendio: claveEnBestiario(e, e.invocacion ? l : undefined) };
}

// ── Poner al día la que ya está en el bestiario ─────────────────────
// La del bestiario es una copia: si el compendio corrige un ataque, no le llega. Se compara acción por acción, por su nombre, y se
// trae lo que falta o ha cambiado; lo demás (PV, CA, nombre, imagen, notas, botín y lo que le haya añadido el Máster) no se toca.

const llano = (x: unknown): unknown => (Array.isArray(x) ? x.map(llano) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).filter(([, v]) => v !== undefined).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => [k, llano(v)])) : x);
const reglas = (h: HabilidadCriatura) => JSON.stringify(llano([h.descripcion ?? '', h.ataque, h.gasto, h.usosMax, h.recarga, h.gastoLegendario]));
const parejaDe = (l: readonly HabilidadCriatura[], h: HabilidadCriatura) => l.find((x) => x.nombre === h.nombre && x.tipo === h.tipo);

/** Los conjuros que solo lanza con una acción suya (Hellfire Spellcasting) y que su copia no trae. Los demás pudo quitarlos el Máster. */
const conjurosQueFaltan = (c: Pick<Criatura, 'lanzador'>, f: Pick<FichaCompendio, 'lanzador'>) =>
  (f.lanzador?.conjuros ?? []).filter((x) => x.conjuro?.soloAccion && !c.lanzador?.conjuros.some((y) => y.nombre === x.nombre));

/** Las acciones y rasgos que el compendio tiene y ella no, y los que tiene distintos. Null si está al día. */
export function atrasoDe(c: Pick<Criatura, 'habilidades' | 'lanzador'>, f: Pick<FichaCompendio, 'habilidades' | 'lanzador'>): { nuevas: string[]; cambian: string[] } | null {
  const de = (h: HabilidadCriatura) => h.nombre ?? 'Sin nombre';
  const nuevas = f.habilidades.filter((h) => !parejaDe(c.habilidades, h)).map(de), cambian = f.habilidades.filter((h) => { const ya = parejaDe(c.habilidades, h); return ya && reglas(ya) !== reglas(h); }).map(de);
  nuevas.push(...conjurosQueFaltan(c, f).map((x) => x.nombre));
  return nuevas.length || cambian.length ? { nuevas, cambian } : null;
}

/** Su ficha con esas acciones del compendio. Las suyas conservan su id, su icono y su sitio; las nuevas van tras la que llevan delante en el libro. */
export function puestaAlDia(c: Criatura, f: FichaCompendio): Criatura {
  const l = c.habilidades.map((h) => { const suya = parejaDe(f.habilidades, h); return suya && reglas(suya) !== reglas(h) ? { ...suya, id: h.id, ...(h.iconoUrl ? { iconoUrl: h.iconoUrl } : {}) } : h; });
  const ids = new Set(l.map((h) => h.id));
  f.habilidades.forEach((h, k) => {
    if (parejaDe(l, h)) return;
    const delante = f.habilidades.slice(0, k).reverse().map((x) => l.findIndex((y) => y.nombre === x.nombre && y.tipo === x.tipo)).find((x) => x >= 0) ?? -1;
    let id = h.id;
    for (let n = 2; ids.has(id); n++) id = `${h.id}-${n}`;
    ids.add(id);
    l.splice(delante + 1, 0, { ...h, id });
  });
  const faltan = conjurosQueFaltan(c, f);
  return { ...c, habilidades: l, ...(faltan.length ? { lanzador: { ...(c.lanzador ?? { ...f.lanzador!, conjuros: [] }), conjuros: [...(c.lanzador?.conjuros ?? []), ...faltan] } } : {}), ...(f.ataquesPorAccion ? { ataquesPorAccion: f.ataquesPorAccion } : {}), ...(f.multiataque ? { multiataque: f.multiataque } : {}) };
}

// ── Invocaciones ────────────────────────────────────────────────────

const signo = (n: number) => (n >= 0 ? `+${n}` : `−${Math.abs(n)}`);
const modDe = (f: FichaCompendio, car: string) => Math.floor(((f.caracteristicas?.[car as 'fue'] ?? 10) - 10) / 2);

/** El texto con los números del lanzamiento: «+⟦ataque⟧» → «+7», «DC ⟦cd⟧» → «DC 15», «4 + summonSpellLevel» → «7». */
export function textoInvocado(t: string, l: DatosLanzamiento): string {
  const pb = l.competencia, mod = l.mod ?? 0;
  return t.replace(/\+⟦ataque⟧/g, signo(l.ataque)).replace(/⟦ataque⟧/g, String(l.ataque)).replace(/⟦cd⟧/g, String(l.cd))
    .replace(/\+⟦(\d+)\+pb⟧/g, (_m, n: string) => signo(Number(n) + pb))
    .replace(/(?<![\dd])(\d+) \+ summonSpellLevel/g, (_m, n: string) => String(Number(n) + l.nivel)).replace(/summonSpellLevel/g, String(l.nivel))
    .replace(/(?<![\dd])(\d+) \+ ⟦pb⟧/g, (_m, n: string) => String(Number(n) + pb)).replace(/⟦pb⟧/g, String(pb))
    .replace(/(?<![\dd])(\d+) \+ ⟦mod⟧/g, (_m, n: string) => String(Number(n) + mod)).replace(/⟦mod⟧/g, String(mod));
}

/** El nivel al que se puede lanzar: del de la entrada al 9. */
export const nivelesInvocacion = (e: Pick<EntradaCriatura, 'invocacion'>) =>
  (e.invocacion?.conjuro ? Array.from({ length: 10 - e.invocacion.nivelBase }, (_, i) => e.invocacion!.nivelBase + i) : []);

/**
 * La ficha de una invocación con el nivel del conjuro y los números de quien la lanza: CA y PV por nivel, su Ataque
 * múltiple (la mitad del nivel), sus ataques con el bono de ataque de conjuros del lanzador, sus daños con el nivel y
 * sus salvaciones con su CD. El resto, como en el libro.
 */
export function fichaInvocada(e: EntradaCriatura, l: DatosLanzamiento): FichaCompendio {
  const inv = e.invocacion;
  const f = structuredClone(e.ficha);
  if (!inv) return f;
  const nivel = inv.conjuro ? Math.max(inv.nivelBase, Math.min(9, Math.floor(l.nivel))) : 0;
  const nivelClase = Math.max(1, Math.min(20, Math.floor(l.nivelClase ?? 1)));
  const pb = l.competencia;
  const mod = l.mod ?? 0;
  const ll = { ...l, nivel };
  const quien = inv.conjuro ? `nivel ${nivel}` : `${inv.clase ?? 'clase'} ${nivelClase}`;
  f.nombre = `${f.nombre} · ${quien}${l.lanzador ? ` · ${l.lanzador}` : ''}`;
  // Lucha del lado de quien la trae: en el tablero, aliada
  f.actitud = 'no agresiva';
  if (inv.ca) f.ca = inv.ca.base + (inv.ca.nivel ? nivel : 0) + (inv.ca.pb ? pb : 0) + (inv.ca.mod ? mod : 0);
  if (inv.pv) {
    f.pv = Math.max(1, inv.pv.base + inv.pv.porNivel * Math.max(0, nivel - inv.nivelBase) + (inv.pv.porNivelClase ?? 0) * (inv.clase ? nivelClase : 0) + (inv.pv.mod ? mod : 0));
    delete f.pvDados;
  }
  if (inv.multiataque) {
    const n = Math.floor(nivel / 2) + inv.multiataque.mas;
    if (n > 1) f.ataquesPorAccion = n; else delete f.ataquesPorAccion;
  }
  if (inv.competenciaLanzador) f.competencia = pb;
  f.habilidades = f.habilidades.map((h) => {
    const conTexto = { ...h, ...(h.descripcion ? { descripcion: textoInvocado(h.descripcion, ll) } : {}) };
    // «Primal Bond»: su competencia en todas sus pruebas y salvaciones, sola
    if (h.id === inv.vinculo) return { ...conTexto, automatizacion: 'auto' as const, modificadores: [{ objetivo: 'salv:todas' as const, valor: pb }, { objetivo: 'pruebas:todas' as const, valor: pb }] };
    const x = inv.acciones.find((y) => y.id === h.id);
    if (!x || !h.ataque) return conTexto;
    const a = structuredClone(h.ataque);
    const modCar = (car: string) => (car === 'magia' ? 0 : modDe(f, car));
    if (x.ataque && a.tirada) a.tirada = { ...a.tirada, competente: false, bono: l.ataque - modCar(a.tirada.car) };
    if (x.ataquePb !== undefined && a.tirada) a.tirada = { ...a.tirada, competente: false, bono: x.ataquePb + pb - modCar(a.tirada.car) };
    for (const y of x.ajustes ?? []) {
      const lista = y.en === 'danos' ? a.danos : a.salvacion?.danos;
      const p = lista?.[y.i];
      if (p) lista![y.i] = { ...p, bono: (p.bono ?? 0) + (y.nivel ? nivel : 0) + (y.pb ? pb : 0) + (y.mod ? mod : 0), ...(y.dados ? { cantidad: p.cantidad + Math.max(0, nivel - inv.nivelBase) } : {}) };
    }
    if (a.salvacion) {
      if (x.salvacion) a.salvacion = { ...a.salvacion, cd: l.cd };
      if (a.salvacion.alFallar) a.salvacion.alFallar = textoInvocado(a.salvacion.alFallar, ll);
    }
    if (a.impacto) a.impacto = a.impacto.map((y) => ({ ...y, ...(y.nota ? { nota: textoInvocado(y.nota, ll) } : {}), ...(x.escapeLanzador && y.condicion === 'agarrado' ? { escapeCd: l.cd } : {}) }));
    if (x.escapeLanzador && a.salvacion?.condicion === 'agarrado') a.salvacion = { ...a.salvacion, escapeCd: l.cd };
    return { ...conTexto, ataque: a };
  });
  // Las modificaciones del compañero reanimado y lo que da el nivel de artífice
  if (e.clave === CLAVE_COMPANERO_REANIMADO) aplicarModificaciones(f, l.opciones ?? [], nivelClase, mod);
  f.notasDm = [f.notasDm, `${inv.conjuro ? `${inv.conjuro} a nivel ${nivel}` : `${inv.clase} de nivel ${nivelClase}`}${l.lanzador ? `, de ${l.lanzador}` : ''}: ataque de conjuros ${signo(l.ataque)}, CD ${l.cd}, competencia +${pb}${inv.car ? `, modificador ${signo(mod)}` : ''}.`].filter(Boolean).join('\n');
  return f;
}
