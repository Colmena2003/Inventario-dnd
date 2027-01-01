// Creador de personajes guiado: el borrador que rellena el asistente (origen, clase por niveles, características,
// conjuros, equipo), lo que le falta a cada etapa y el personaje que sale de él. Lee del compendio de la edición
// elegida para el personaje (progresion.ts: crear a nivel N es aplicar los niveles 1..N de la clase, cada uno con sus
// decisiones). La edición de los conjuros se elige aparte de la de las reglas. Puro; los ids se dan desde fuera.
// (creadorConjuro.ts es otra cosa: el editor de conjuros caseros.)

import { conCaseras } from './clasesCaseras';
import { idMaestria } from './maestrias';
import { CARACTERISTICAS, NOMBRE_HAB } from './catalogo';
import { conTamanoDeNivel } from './usosRaza';
import { anadirEntrada, motivoNotas, motivoRepetida, rasgoDeEntrada, rasgosDeOpcionesDote, tamanoDeRaza, type Eleccion, type EntradaClase, type EntradaCompendio, type EntradaDote, type EntradaRaza, type EntradaTrasfondo } from './compendio';
import { planDeConjuros } from './seleccionConjuros';
import type { Edicion } from './ediciones';
import { hoja } from './hoja';
import { personajeVacio } from './personajes';
import { entradaDeClase, aplicarNivel, catalogoDe, faltaEnNivel, gananciaDeNivel, nivelMaxConjuro, type Catalogo, type DecisionesNivel, type EleccionDote, type Ganancia } from './progresion';
import { conCaracteristica, faltaConjuros, rasgosDeConjuros, type ConConjuros } from './conjurosOtorgados';
import { gastoEnPc, monedasDe, pesoEntradaKg, resolverEquipo, saldoEnPc, type EleccionEquipo } from './equipoInicial';
import { competenciasMulticlase, habilidadesMulti, motivosMulticlase, principalesDe } from './multiclase';
import { conEleccionDeOrigen, eleccionDeOrigen, razaConVariante, soloConRaza } from './elegirRaza';
import { ajustarUsosPorNivel } from './rasgosAuto';
import { leerCompetencias } from './competenciasEquipo';
import { herramientasDeClase, herramientasDeTrasfondo, herramientasElegidas, herramientasFijas, type HerramientasAElegir } from './herramientasOrigen';
import { motivoReparto, origenCaracteristicas, razaConOrigen, repartoRelleno, trasfondoConOrigen, type OrigenCar } from './origenCaracteristicas';
import { tashaAplica, type BonosTasha } from './tasha';
import { mediaDado } from './armasMonje';
import { limiteCargaDe, modificador, moverObjeto, pesoPersonajeKg, RANURAS, ranuraDe } from './reglas';
import { claseDelCompendio } from './subclases';
import { faltaEnTiradas, puntuacionesDeTiradas, type Asignacion, type Tirada4d6 } from './tiradasCaracteristicas';
import { listaCon } from './texto';
import type { Caracteristica, Estado, Habilidad, HabilidadPj, Modificador, Objeto, Personaje } from './tipos';

/** Una clase adicional del personaje (multiclase): su nivel y lo decidido en cada uno de ellos, con su propia progresión. */
export interface ClaseExtra {
  claseId: string;
  nivel: number;
  /** `niveles[0]` es el nivel 1 de esta clase; si la multiclase da una habilidad, va en `habilidades`. */
  niveles: DecisionesNivel[];
}

export type MetodoCaracteristicas = 'tiradas' | 'estandar' | 'puntos' | 'manual';

export type Puntuaciones = Record<Caracteristica, number>;

export interface Borrador {
  /** Edición de las reglas del personaje. Sin ella, el asistente aún está en la pantalla de elegirla. */
  edicion?: Edicion;
  /** Edición del catálogo de conjuros; sin ella, la de las reglas. */
  edicionConjuros?: Edicion;
  /** Reglas opcionales de Tasha: los aumentos de característica se reparten a gusto (los de la raza en 2014, los del trasfondo en 2024). Es aparte de la edición. */
  tasha?: boolean;
  bonosTasha?: BonosTasha;
  nombre: string;
  color: string;
  descripcion?: string;
  imagenUrl?: string;
  /** La imagen del token, aparte del retrato. */
  tokenUrl?: string;
  claseId?: string;
  /** Nivel de la clase inicial; el nivel total del personaje es este más el de las clases adicionales (de 1 a 20). */
  nivel: number;
  /** Clases adicionales (multiclase), en el orden en que se toman. */
  extras?: ClaseExtra[];
  /** Homebrew: las clases y subclases caseras que se le han añadido (clasesCaseras.ts). */
  clasesCaseras?: Personaje['clasesCaseras'];
  subclasesCaseras?: Personaje['subclasesCaseras'];
  /** Regla de la casa: añadir clases sin cumplir sus requisitos de característica. */
  sinRequisitos?: boolean;
  /** Lo decidido en cada nivel: `niveles[0]` es el nivel 1 (con las habilidades de la clase), `niveles[6]` el 7. */
  niveles: DecisionesNivel[];
  /** Idiomas elegidos (C-6): los que dan a elegir la raza, el trasfondo, la clase o las dotes (idiomas.ts). */
  idiomas?: string[];
  /** Herramientas, instrumentos y juegos elegidos, por el id de la clase o del trasfondo que los da (herramientasOrigen.ts). */
  herramientas?: Record<string, string[]>;
  razaId?: string;
  raza?: Eleccion;
  trasfondoId?: string;
  trasfondo?: Eleccion;
  /** [5.5e] La dote de origen que da el trasfondo, si pide repartir algo (o los conjuros que da). */
  doteOrigen?: Eleccion & { /** La dote, si el trasfondo la deja elegir (`dotesDeTrasfondo`). */ doteId?: string };
  /** La dote que da la raza (humano variante; humano de 2024, de origen), con lo que pida elegir. */
  doteRaza?: EleccionDote;
  /** [2014] Las habilidades elegidas en lugar de las que la raza y el trasfondo dan dos veces (`repetidasDeOrigen`). */
  sustitutas?: Habilidad[];
  metodo: MetodoCaracteristicas;
  /** Puntuaciones base, sin los bonos de raza o trasfondo (con el método de tiradas salen de ellas). */
  base: Puntuaciones;
  /** Las tiradas de 4d6 hechas (hasta seis) y qué característica tiene cada una. */
  tiradas: Tirada4d6[];
  asignadas: Asignacion;
  /** Lo comprado en la tienda con el oro del equipo (objetos del compendio y cantidad). */
  equipo: { compendioId: string; cantidad: number }[];
  /** Las elecciones del equipo inicial de la clase y el trasfondo. */
  inicial?: EleccionEquipo;
  /** Oro extra que se añade al del equipo, en PO (lo acordado con el DM). */
  po?: number;
  /** El jugador ha dado por buena la etapa de equipo (aunque sea empezando sin nada). */
  equipoListo?: boolean;
}

export type Paso = 'clase' | 'origen' | 'caracteristicas' | 'conjuros' | 'equipo' | 'resumen';

/** Las etapas en el orden del asistente: Origen, Clase, Características, Conjuros, Equipo y Resumen. */
export const PASOS: { id: Paso; nombre: string }[] = [
  { id: 'origen', nombre: 'Origen' }, { id: 'clase', nombre: 'Clase' }, { id: 'caracteristicas', nombre: 'Características' },
  { id: 'conjuros', nombre: 'Conjuros' }, { id: 'equipo', nombre: 'Equipo' }, { id: 'resumen', nombre: 'Resumen' },
];

/** El compendio de las reglas del borrador, con los conjuros de su edición de conjuros si es otra. */
export function catalogoDeBorrador(lista: EntradaCompendio[], b: Pick<Borrador, 'edicion' | 'edicionConjuros' | 'clasesCaseras' | 'subclasesCaseras'>): Catalogo {
  const c = catalogoDe(lista, b.edicion ?? '2014');
  return conCaseras(b.edicionConjuros && b.edicionConjuros !== c.edicion ? { ...c, conjuros: catalogoDe(lista, b.edicionConjuros).conjuros } : c, b);
}

/** Cambia la edición de las reglas: lo que depende de ella (clase, origen, conjuros, equipo) se vacía; la identidad y las tiradas no. */
export function conEdicion(b: Borrador, edicion: Edicion): Borrador {
  if (b.edicion === edicion) return b;
  return {
    ...b, edicion, edicionConjuros: b.edicionConjuros && b.edicionConjuros !== b.edicion ? b.edicionConjuros : edicion, bonosTasha: undefined,
    claseId: undefined, niveles: [], extras: [], razaId: undefined, raza: undefined, trasfondoId: undefined, trasfondo: undefined, doteOrigen: undefined, equipo: [], inicial: undefined, equipoListo: false,
  };
}

// ── Características ────────────────────────────────────────────────

/** [5e] La matriz estándar: cada valor va a una característica. */
export const ESTANDAR = [15, 14, 13, 12, 10, 8];

/** [5e] Compra por puntos: 27 puntos, de 8 a 15. */
export const PUNTOS_COMPRA = 27;
export const costePuntos = (v: number) => (v <= 13 ? v - 8 : v === 14 ? 7 : 9);
export const puntosGastados = (b: Puntuaciones) => CARACTERISTICAS.reduce((s, [k]) => s + costePuntos(b[k]), 0);

const CARS = CARACTERISTICAS.map(([k]) => k);
const repartir = (valores: number[]) => Object.fromEntries(CARS.map((k, i) => [k, valores[i]])) as Puntuaciones;

/** Las puntuaciones con las que arranca cada método. */
export const baseDeMetodo = (m: MetodoCaracteristicas, clase?: EntradaClase): Puntuaciones => (m === 'estandar' && clase ? estandarPara(clase) : repartir(m === 'estandar' ? ESTANDAR : m === 'puntos' ? [8, 8, 8, 8, 8, 8] : [10, 10, 10, 10, 10, 10]));

/** La matriz estándar repartida para empezar: lo más alto, a lo principal de la clase; después CON y DES. El jugador la cambia. */
function estandarPara(clase: EntradaClase): Puntuaciones {
  const { cars, cualquiera } = principalesDe(clase);
  const orden = [...new Set<Caracteristica>([...(cualquiera ? cars.slice(0, 1) : cars), 'con', 'des', 'sab', 'int', 'car', 'fue'])];
  return Object.fromEntries(orden.map((k, i) => [k, ESTANDAR[i]])) as Puntuaciones;
}

/** Las puntuaciones base que valen ahora: las de las tiradas repartidas, o las del método elegido. */
export const puntuaciones = (b: Borrador): Puntuaciones => (b.metodo === 'tiradas' ? puntuacionesDeTiradas(b.tiradas, b.asignadas) : b.base);

function faltaEnCaracteristicas(b: Borrador): string[] {
  if (b.metodo === 'tiradas') return faltaEnTiradas(b.tiradas, b.asignadas);
  const v = CARS.map((k) => b.base[k]);
  if (v.some((n) => !Number.isInteger(n))) return ['Cada característica necesita un número'];
  if (b.metodo === 'estandar') {
    return [...v].sort((x, y) => y - x).join() === ESTANDAR.join() ? [] : [`Reparte ${ESTANDAR.join(', ')}: cada valor, a una característica`];
  }
  if (b.metodo === 'puntos') {
    if (v.some((n) => n < 8 || n > 15)) return ['Con compra por puntos, cada característica va de 8 a 15'];
    const g = puntosGastados(b.base);
    return g > PUNTOS_COMPRA ? [`Te has pasado ${g - PUNTOS_COMPRA} ${g - PUNTOS_COMPRA === 1 ? 'punto' : 'puntos'}`] : [];
  }
  return v.some((n) => n < 3 || n > 20) ? ['Las características van de 3 a 20'] : [];
}

// ── Lo elegido ─────────────────────────────────────────────────────

export interface Elegido {
  clase?: EntradaClase;
  raza?: EntradaRaza;
  trasfondo?: EntradaTrasfondo;
  /** [5.5e] La dote de origen del trasfondo, si está en el compendio. */
  dote?: EntradaDote;
  /** La dote elegida por la raza, si la raza da una. */
  doteRaza?: EntradaDote;
  /** Lo que da el nivel 1 de la clase. */
  ganancia?: Ganancia;
}

/** Lo decidido en el nivel `n` (de 1 a 20). */
export const decisionesDe = (b: Pick<Borrador, 'niveles'>, n: number): DecisionesNivel => b.niveles[n - 1] ?? {};

export function elegidoDe(b: Borrador, cat: Catalogo): Elegido {
  const clase = cat.clases.find((c) => c.id === b.claseId);
  const trasfondo = cat.trasfondos.find((t) => t.id === b.trasfondoId);
  const raza = razaConVariante(cat.razas.find((r) => r.id === b.razaId), b.raza?.deRaza);
  const doteRaza = raza?.dote ? dotesDeRaza(cat, raza).find((d) => d.id === b.doteRaza?.doteId) : undefined;
  return {
    clase, trasfondo, raza, dote: doteDeTrasfondo(cat, trasfondo, b.doteOrigen?.doteId), ...(doteRaza ? { doteRaza } : {}),
    ganancia: clase && gananciaDeNivel(clase, 1, undefined, decisionesDe(b, 1).subclaseId),
  };
}

/**
 * [5.5e] Las dotes entre las que elige un trasfondo que no da una fija: «Feat: A Dark Gift feat of your choice» (Mist Wanderer) o
 * «Survivor or a Dark Gift feat of your choice» (Haunted One). La que nombra, la primera. Vacía si no se elige.
 */
export function dotesDeTrasfondo(cat: Pick<Catalogo, 'dotes'>, t: EntradaTrasfondo | undefined): EntradaDote[] {
  if (!t || !/Feat: [^\n]*Dark Gift feat of your choice/.test(t.descripcion)) return [];
  return [...cat.dotes.filter((d) => d.id === t.dote?.id), ...cat.dotes.filter((d) => d.tipoDote === 'Don oscuro').sort((a, c) => a.nombre.localeCompare(c.nombre, 'en'))];
}

/** La dote de un trasfondo: la elegida, si deja elegir, o la que nombra. */
export const doteDeTrasfondo = (cat: Pick<Catalogo, 'dotes'>, t: EntradaTrasfondo | undefined, elegida?: string): EntradaDote | undefined =>
  dotesDeTrasfondo(cat, t).find((d) => d.id === elegida) ?? cat.dotes.find((d) => !!t?.dote?.id && d.id === t.dote.id);

/** Las dotes entre las que elige una raza que da una: las de origen en 2024; en 2014, cualquiera menos la mejora de característica. */
export function dotesDeRaza(cat: Catalogo, raza: EntradaRaza | undefined): EntradaDote[] {
  if (!raza?.dote) return [];
  const tipo = raza.dote.tipo;
  return cat.dotes.filter((d) => (tipo ? d.tipoDote === tipo : d.id !== 'dote:ability-improvement' && d.tipoDote !== 'Don épico'))
    .sort((a, c) => a.nombre.localeCompare(c.nombre, 'en'));
}

/**
 * [5.5e] La lista de conjuros que fija el trasfondo en su dote de origen: el Sabio da «Magic Initiate (Wizard)», así que
 * la lista no se elige. Devuelve su índice en la dote, o undefined si la dote deja elegirla.
 */
export function listaDelTrasfondo(el: Pick<Elegido, 'trasfondo' | 'dote'>): number | undefined {
  const clase = /\((\w+)\)$/.exec(el.trasfondo?.dote?.nombre ?? '')?.[1];
  const i = clase ? (el.dote?.conjuros ?? []).findIndex((l) => l.lista === `${clase} Spells`) : -1;
  return i >= 0 ? i : undefined;
}

const conListaDelTrasfondo = (el: Elegido, e: Eleccion | undefined): Eleccion | undefined => {
  const lista = listaDelTrasfondo(el);
  return lista == null ? e : { ...e, conjuros: { ...e?.conjuros, lista } };
};

/** Lo del origen que da conjuros, con lo elegido de cada uno: la raza, la dote de origen del trasfondo y la dote de la raza. */
export function conjurosDelOrigen(b: Borrador, el: Elegido): [ConConjuros, Eleccion | undefined][] {
  const r: [ConConjuros, Eleccion | undefined][] = [];
  if (el.raza?.conjuros) r.push([el.raza, b.raza]);
  if (el.dote?.conjuros) r.push([el.dote, conListaDelTrasfondo(el, b.doteOrigen)]);
  if (el.doteRaza?.conjuros) r.push([el.doteRaza, b.doteRaza]);
  return r;
}

/** Las habilidades entre las que elige la clase (todas si su lista está vacía) y cuántas. */
export function habilidadesDeClase(clase: EntradaClase): { elige: number; de: Habilidad[] } {
  const h = clase.competencias?.habilidades;
  return { elige: h?.elige ?? 0, de: h?.de.length ? h.de : (Object.keys(NOMBRE_HAB) as Habilidad[]) };
}

const fijas = (x: { modificadores: { objetivo: string; texto?: string }[] } | undefined) =>
  (x?.modificadores ?? []).filter((m) => m.objetivo === 'compHab' && m.texto).map((m) => m.texto as Habilidad);

/** Las habilidades que ya le dan su raza y su trasfondo (fijas y elegidas, y las sustitutas): la clase no debería repetirlas. */
export function habilidadesDeOrigen(b: Borrador, el: Elegido): Habilidad[] {
  return [...habilidadesDeRaza(b, el), ...habilidadesDeTrasfondo(b, el), ...sustitutasDe(b, el)];
}
const habilidadesDeRaza = (b: Borrador, el: Elegido): Habilidad[] => [...fijas(el.raza), ...(b.raza?.habilidades ?? []), ...fijas(el.doteRaza), ...(b.doteRaza?.habilidades ?? [])];
const habilidadesDeTrasfondo = (b: Borrador, el: Elegido): Habilidad[] => [...fijas(el.trasfondo), ...(b.trasfondo?.habilidades ?? []), ...fijas(el.dote), ...(b.doteOrigen?.habilidades ?? [])];

/**
 * [PHB 2014, cap. 4] «If a character would gain the same proficiency from two different sources, he or she can choose a
 * different proficiency of the same kind (skill or tool) instead»: las habilidades que dan a la vez la raza y el trasfondo.
 * El reglamento de 2024 no trae esa regla.
 */
export function repetidasDeOrigen(b: Borrador, el: Elegido): Habilidad[] {
  if (b.edicion === '2024') return [];
  const deTrasfondo = habilidadesDeTrasfondo(b, el);
  return [...new Set(habilidadesDeRaza(b, el).filter((h) => deTrasfondo.includes(h)))];
}

/** Las sustitutas que cuentan: tantas como repetidas haya (si se cambia la raza o el trasfondo, las de más no valen). */
export const sustitutasDe = (b: Borrador, el: Elegido): Habilidad[] => (b.sustitutas ?? []).slice(0, repetidasDeOrigen(b, el).length);

/** Por qué las sustitutas aún no valen, o null si no hace falta ninguna o ya están. */
export function motivoSustitutas(b: Borrador, el: Elegido): string | null {
  const rep = repetidasDeOrigen(b, el);
  if (!rep.length) return null;
  const sust = b.sustitutas ?? [], ya = [...habilidadesDeRaza(b, el), ...habilidadesDeTrasfondo(b, el)];
  if (sust.length === rep.length && new Set(sust).size === sust.length && !sust.some((h) => ya.includes(h))) return null;
  return `${listaCon(rep.map((h) => NOMBRE_HAB[h]))} ya ${rep.length === 1 ? 'te la da' : 'te las da'} la raza: elige otra habilidad en su lugar`;
}

/**
 * Las habilidades que ya tiene al elegir las de una clase: las del origen y, para la clase `indice` (0 la inicial,
 * 1.. las adicionales), las de las clases anteriores. Elegir una de ellas sería tirarla.
 */
export function habilidadesPrevias(b: Borrador, el: Elegido, indice: number): Habilidad[] {
  const deClases = indice > 0 ? [decisionesDe(b, 1).habilidades ?? [], ...(b.extras ?? []).slice(0, indice - 1).map((x) => decisionesDeExtra(x, 1).habilidades ?? [])].flat() : [];
  return [...new Set([...habilidadesDeOrigen(b, el), ...deClases])];
}

/** Si la raza elegida se personaliza con las reglas de Tasha en este borrador. */
export const usaTasha = (b: Pick<Borrador, 'tasha' | 'edicion'>, raza: EntradaRaza | undefined) => !!b.tasha && tashaAplica(b.edicion, raza);

/** La raza tal y como cuenta para la ficha: con los bonos de Tasha en lugar de los suyos si están activas. */
export const razaEfectiva = (b: Borrador, raza: EntradaRaza | undefined): EntradaRaza | undefined => razaConOrigen(b, raza);

/** El trasfondo tal y como cuenta para la ficha: con Tasha en 2024 sus aumentos pueden ir a cualquiera de las seis características. */
export const trasfondoEfectivo = (b: Borrador, t: EntradaTrasfondo | undefined): EntradaTrasfondo | undefined => trasfondoConOrigen(b, t);

/** Los aumentos de característica del origen elegido: los fijos, lo que hay que repartir y de dónde viene cada uno. */
export const origenDe = (b: Borrador, cat: Catalogo): OrigenCar => {
  const el = elegidoDe(b, cat);
  return origenCaracteristicas({
    edicion: b.edicion, tasha: b.tasha, bonosTasha: b.bonosTasha, raza: el.raza, razaEleccion: b.raza, trasfondo: el.trasfondo, trasfondoEleccion: b.trasfondo,
  });
};

/** La elección con un reparto de características válido de relleno: así se comprueba el resto (habilidades) sin que el reparto, que se hace en Características, lo tape. */
const sinReparto = (x: { eleccion?: { puntos: number; opciones: Caracteristica[]; maxCada?: number; enUna?: boolean } } | undefined, e: Eleccion | undefined): Eleccion | undefined =>
  x?.eleccion ? { ...e, reparto: repartoRelleno(x.eleccion) } : e;

const motivo = (f: () => unknown): string | null => { try { f(); return null; } catch (err) { return (err as Error).message; } };

// ── Recorrido por los niveles ──────────────────────────────────────

/** Lo que da y lo que falta por decidir en un nivel de la clase elegida. */
export interface PasoDeNivel {
  nivel: number;
  g: Ganancia;
  /** Subclase, mejora o dote y opciones de clase sin resolver. */
  falta: string[];
  /** Trucos y conjuros sin elegir, y lo que decide los de la subclase (la afinidad divina, la tierra del círculo). */
  faltaConjuros: string[];
  /** El personaje tal y como llega a este nivel (para saber, por ejemplo, entre qué competencias puede elegir Experto). */
  antes: Personaje;
}

/** El nivel total del personaje: el de la clase inicial más el de las adicionales. */
export const nivelTotalBorrador = (b: Pick<Borrador, 'nivel' | 'extras'>) => b.nivel + (b.extras ?? []).reduce((t, x) => t + x.nivel, 0);

/** Lo decidido en el nivel `n` de una clase adicional. */
export const decisionesDeExtra = (x: Pick<ClaseExtra, 'niveles'>, n: number): DecisionesNivel => x.niveles[n - 1] ?? {};

/** Una clase del personaje con su progresión: la inicial (índice 0) y las adicionales. */
export interface RecorridoClase {
  indice: number;
  clase?: EntradaClase;
  nivel: number;
  pasos: PasoDeNivel[];
}

/** La entrada de clase con su nivel actualizado, sin aplicar nada: para seguir el recorrido cuando un nivel está incompleto. */
const conNivelAproximado = (p: Personaje, clase: EntradaClase, nivel: number, subclaseId?: string): Personaje => {
  const entrada = { ...entradaDeClase(clase, nivel), ...(subclaseId ? { subclaseId } : {}) };
  const existe = p.clases.some((c) => claseDelCompendio([clase], c, clase.version));
  return { ...p, clases: existe ? p.clases.map((c) => (claseDelCompendio([clase], c, clase.version) ? { ...c, ...entrada } : c)) : [...p.clases, entrada] };
};

/**
 * Las opciones de clase que ya eligió en un nivel incompleto (dones del pacto, invocaciones…), como rasgos de texto: así
 * los niveles siguientes saben que las tiene aunque falten, por ejemplo, los conjuros de ese nivel.
 */
const conOpcionesElegidas = (p: Personaje, clase: EntradaClase, g: Ganancia, d: DecisionesNivel, ids: () => string): Personaje => {
  const tiene = new Set((p.habilidades ?? []).map((h) => h.nombre));
  const nuevas: HabilidadPj[] = g.elecciones.flatMap(({ eleccion, deSubclase }) => (d.elecciones?.[eleccion.nombre] ?? [])
    .filter((o) => !tiene.has(o.nombre) && eleccion.opciones?.some((x) => x.nombre === o.nombre))
    .map((o): HabilidadPj => ({ id: ids(), nombre: o.nombre, tipo: deSubclase ? 'subclase' : 'clase', mecanica: 'texto', descripcion: '',
      compendioId: idMaestria(eleccion.opciones!.find((x) => x.nombre === o.nombre)!) ?? `${clase.id}:opcion:${o.nombre}` })));
  return nuevas.length ? { ...p, habilidades: [...(p.habilidades ?? []), ...nuevas] } : p;
};

/** Recorre los niveles 1..N de una clase a partir del personaje tal y como llega (para la inicial, aún sin clases). */
function recorrerClase(clase: EntradaClase, nivelFin: number, decide: (n: number) => DecisionesNivel, acum0: Personaje, cat: Catalogo, ids: () => string): { pasos: PasoDeNivel[]; acum: Personaje } {
  let acum = acum0;
  const pasos: PasoDeNivel[] = [];
  let subclaseId: string | undefined;
  let subclasePedida = false;
  for (let n = 1; n <= nivelFin; n++) {
    const d = decide(n);
    let g = gananciaDeNivel(clase, n, acum, d.subclaseId, nivelMaxConjuro(clase, nivelFin));
    // La subclase se decide en el nivel en que se desbloquea: si sigue sin elegir, los niveles siguientes no la vuelven a pedir
    if (g.eligeSubclase && subclasePedida) g = { ...g, eligeSubclase: false };
    else if (g.eligeSubclase) subclasePedida = true;
    pasos.push({
      nivel: n, g, antes: acum, falta: faltaEnNivel(cat, { ...g, conjuros: null, elecciones: g.elecciones.filter((x) => !x.eleccion.enConjuros) }, d, acum),
      // Los conjuros de un rasgo (Arcano místico, «Savant») se eligen en Clase; lo que decide los de la subclase, aquí
      faltaConjuros: faltaEnNivel(cat, { ...g, eligeSubclase: false, mejora: false, experto: null, conjurosRasgo: [], elecciones: g.elecciones.filter((x) => x.eleccion.enConjuros) }, { conjuros: d.conjuros, elecciones: d.elecciones }, acum),
    });
    subclaseId = d.subclaseId ?? subclaseId;
    acum = previaDeNivel(acum, cat, clase, n, d, ids, nivelMaxConjuro(clase, nivelFin)) ?? conOpcionesElegidas(conNivelAproximado(acum, clase, n, subclaseId), clase, g, d, ids);
  }
  return { pasos, acum };
}

/** Lo que gana una clase adicional al entrar: solo competencias reducidas y, si las hay, una habilidad (no las del nivel 1 de personaje). */
function entrarEnClase(p: Personaje, clase: EntradaClase, x: ClaseExtra, ids: () => string): Personaje {
  const multi = competenciasMulticlase(clase, clase.version);
  const habs = (decisionesDeExtra(x, 1).habilidades ?? []).slice(0, multi.elige);
  const rasgo: HabilidadPj = { id: ids(), nombre: `Competencias de multiclase: ${clase.nombre}`, tipo: 'clase', mecanica: 'texto', descripcion: multi.texto, compendioId: `${clase.id}:competencias-multiclase` };
  return { ...p, competencias: { ...p.competencias, habilidades: [...new Set([...(p.competencias?.habilidades ?? []), ...habs])] }, habilidades: [...(p.habilidades ?? []), rasgo] };
}

/**
 * Los niveles de la clase inicial y de cada clase adicional, cada uno con lo que da y lo que falta. Cada nivel se
 * calcula con el personaje tal y como queda tras los anteriores (la subclase elegida antes cambia lo que dan los siguientes);
 * si un nivel está incompleto, se sigue con la subclase y las opciones que ya haya puesto el jugador. Cada clase avanza
 * con su propio nivel: las capacidades dependen del nivel de esa clase, no del total del personaje.
 */
export function recorridoCompleto(e: Estado, b: Borrador, cat: Catalogo, el: Elegido = elegidoDe(b, cat)): RecorridoClase[] {
  const clase = el.clase;
  if (!clase) return [];
  let k = 0;
  const ids = () => `rec-${k++}`;
  const primera = recorrerClase(clase, b.nivel, (n) => decisionesDe(b, n), { ...conClase(base(e, b, cat, el, ids, false), clase, decisionesDe(b, 1).habilidades), clases: [] }, cat, ids);
  const r: RecorridoClase[] = [{ indice: 0, clase, nivel: b.nivel, pasos: primera.pasos }];
  let acum = primera.acum;
  (b.extras ?? []).forEach((x, i) => {
    const c = cat.clases.find((y) => y.id === x.claseId);
    if (!c) { r.push({ indice: i + 1, nivel: x.nivel, pasos: [] }); return; }
    const t = recorrerClase(c, x.nivel, (n) => decisionesDeExtra(x, n), entrarEnClase(acum, c, x, ids), cat, ids);
    acum = t.acum;
    r.push({ indice: i + 1, clase: c, nivel: x.nivel, pasos: t.pasos });
  });
  return r;
}

/** Los niveles de la clase inicial (ver `recorridoCompleto` para todas las clases). */
export const recorrido = (e: Estado, b: Borrador, cat: Catalogo, el: Elegido = elegidoDe(b, cat)): PasoDeNivel[] => recorridoCompleto(e, b, cat, el)[0]?.pasos ?? [];

/** Si la etapa tiene algo que hacer con esta clase y este nivel (Conjuros no cuenta si la clase no lanza hasta ese nivel). */
export function pasosAplicables(e: Estado, b: Borrador, cat: Catalogo): Record<Paso, boolean> {
  const lanza = recorridoCompleto(e, b, cat).some((c) => c.pasos.some((x) => x.g.conjuros));
  return { origen: true, clase: true, caracteristicas: true, conjuros: lanza, equipo: true, resumen: true };
}

/** Las puntuaciones finales de característica del borrador (con los bonos de raza, trasfondo y mejoras), que son las que cuentan para los requisitos. */
export function puntuacionesTotales(e: Estado, b: Borrador, cat: Catalogo): Puntuaciones {
  const p = vistaPrevia(e, b, cat);
  const car = hoja({ ...e, personajes: [...e.personajes, p] }, p).car;
  return Object.fromEntries(Object.entries(car).map(([k, v]) => [k, v.total])) as Puntuaciones;
}

/** Lo que no cuadra en las clases adicionales: que existan, que no se repitan, que se cumplan los requisitos y que se elija la habilidad que dan. */
function faltaEnMulticlase(e: Estado, b: Borrador, cat: Catalogo, el: Elegido): string[] {
  const extras = b.extras ?? [];
  if (!extras.length || !el.clase) return [];
  const falta: string[] = [];
  const ya: EntradaClase[] = [el.clase];
  const ids = new Set([el.clase.id]);
  const todas = Object.keys(NOMBRE_HAB) as Habilidad[];
  const total = puntuacionesTotales(e, b, cat);
  extras.forEach((x, i) => {
    const c = cat.clases.find((y) => y.id === x.claseId);
    if (!c) { falta.push('Elige la clase adicional'); return; }
    if (ids.has(c.id)) { falta.push(`${c.nombre} ya está entre las clases del personaje`); return; }
    if (!(x.nivel >= 1 && Number.isInteger(x.nivel))) falta.push(`${c.nombre}: el nivel empieza en 1`);
    if (!b.sinRequisitos) falta.push(...motivosMulticlase(c, ya, total));
    const multi = competenciasMulticlase(c, c.version);
    if (multi.elige) {
      const mias = decisionesDeExtra(x, 1).habilidades ?? [];
      const de = habilidadesMulti(c, todas);
      if (mias.length !== multi.elige || mias.some((h) => !de.includes(h))) falta.push(`${c.nombre}: elige ${multi.elige} habilidad${multi.elige === 1 ? '' : 'es'} que da la multiclase`);
      const repetidas = mias.filter((h) => habilidadesPrevias(b, el, i + 1).includes(h));
      if (repetidas.length) falta.push(`${c.nombre}: ya tiene ${listaCon(repetidas.map((h) => NOMBRE_HAB[h]))}, elige otra habilidad`);
    }
    ya.push(c);
    ids.add(c.id);
  });
  return [...new Set(falta)];
}

/** Lo que le falta a cada etapa, en frases para el jugador. Sin nada en ninguna, se puede crear. */
export function pendientes(e: Estado, b: Borrador, cat: Catalogo): Record<Paso, string[]> {
  const el = elegidoDe(b, cat);
  const r: Record<Paso, string[]> = { clase: [], origen: [], caracteristicas: faltaEnCaracteristicas(b), conjuros: [], equipo: [], resumen: [] };

  if (!el.clase || !el.ganancia) r.clase.push('Elige una clase');
  else {
    const varias = (b.extras?.length ?? 0) > 0;
    for (const c of recorridoCompleto(e, b, cat, el)) {
      // Con varias clases, cada frase dice a cuál se refiere
      const prefijo = (n: number, t: string) => (varias ? `${c.clase?.nombre ?? 'Clase'} nivel ${n}: ${t}` : c.nivel > 1 ? `Nivel ${n}: ${t}` : t);
      for (const x of c.pasos) {
        r.clase.push(...x.falta.map((t) => prefijo(x.nivel, t)));
        r.conjuros.push(...x.faltaConjuros.map((t) => prefijo(x.nivel, t)));
      }
      // Si vuelve atrás y cambia la subclase, uno que ya había elegido puede ser ahora de los suyos: ocuparía un hueco de más
      const extra = c.indice > 0 ? b.extras?.[c.indice - 1] : undefined;
      const plan = planDeConjuros(cat, c, (n) => (extra ? decisionesDeExtra(extra, n) : decisionesDe(b, n)));
      r.conjuros.push(...(plan?.siempre ?? []).filter((x) => plan!.ids.includes(x.id)).map((x) => `${x.nombre} ya te lo da ${plan!.clase.nombre}: quítalo y elige otro`));
    }
    r.clase.push(...faltaEnMulticlase(e, b, cat, el));
    const { elige, de } = habilidadesDeClase(el.clase);
    const mias = decisionesDe(b, 1).habilidades ?? [];
    if (mias.length !== elige || new Set(mias).size !== elige || mias.some((h) => !de.includes(h))) r.clase.push(`Elige ${elige} ${elige === 1 ? 'habilidad' : 'habilidades'} de ${el.clase.nombre}`);
    const repetidas = mias.filter((h) => habilidadesDeOrigen(b, el).includes(h));
    if (repetidas.length) r.clase.push(`Ya tiene ${listaCon(repetidas.map((h) => NOMBRE_HAB[h]))} por su origen: elige otra habilidad de clase`);
  }
  if (!(b.nivel >= 1 && Number.isInteger(b.nivel)) || nivelTotalBorrador(b) > 20) r.clase.push('El nivel total va de 1 a 20');

  if (!el.trasfondo) r.origen.push('Elige un trasfondo');
  else {
    const t = trasfondoEfectivo(b, el.trasfondo)!;
    const m = motivo(() => rasgoDeEntrada(t, 'x', sinReparto(t, b.trasfondo)));
    if (m) r.origen.push(`${el.trasfondo.nombre}: ${m}`);
    const d = el.dote && (motivo(() => rasgoDeEntrada(el.dote!, 'x', b.doteOrigen)) ?? motivoNotas(el.dote, b.doteOrigen));
    if (d) r.origen.push(`${el.dote!.nombre}: ${d}`);
    if (!el.dote && dotesDeTrasfondo(cat, el.trasfondo).length) r.origen.push(`${el.trasfondo.nombre}: elige un don oscuro`);
    const sust = motivoSustitutas(b, el);
    if (sust) r.origen.push(`${el.trasfondo.nombre}: ${sust}`);
  }
  if (!el.raza) r.origen.push(cat.edicion === '2024' ? 'Elige una especie' : 'Elige una raza');
  else {
    const ef = razaEfectiva(b, el.raza)!;
    const m = motivo(() => rasgoDeEntrada(ef, 'x', sinReparto(ef, b.raza)));
    if (m) r.origen.push(`${el.raza.nombre}: ${m}`);
    // Lo que su texto deja elegir: las mejoras del Simic Hybrid, el dragón del Draconblood, el rasgo de los semielfos de un linaje
    const x = eleccionDeOrigen(conEleccionDeOrigen(soloConRaza(el.raza, nivelTotalBorrador(b)), b.raza?.deRaza))?.x;
    if (x && x.elegidas.length < x.cuantas) r.origen.push(`${el.raza.nombre}: elige ${x.titulo.charAt(0).toLowerCase()}${x.titulo.slice(1)}`);
    // La dote que da la raza (humano variante; humano de 2024, una de origen)
    if (el.raza.dote) {
      if (!el.doteRaza) r.origen.push(`${el.raza.nombre}: elige ${el.raza.dote.tipo === 'Origen' ? 'una dote de origen' : 'una dote'}`);
      else {
        // [5e] La misma dote dos veces, solo si se repite, y entonces con otra opción u otra lista
        const igual = el.dote?.id === el.doteRaza.id;
        const d = motivo(() => rasgoDeEntrada(el.doteRaza!, 'x', b.doteRaza)) ?? motivoNotas(el.doteRaza, b.doteRaza)
          ?? (!igual ? null : !el.doteRaza.repetible ? 'ya te la da el trasfondo, elige otra'
            : motivo(() => { const m = motivoRepetida(el.doteRaza!, { habilidades: [rasgoDeEntrada(el.dote!, 'y', conListaDelTrasfondo(el, b.doteOrigen))] }, b.doteRaza); if (m) throw new Error(m); }));
        if (d) r.origen.push(`${el.doteRaza.nombre}: ${d}`);
      }
    }
  }
  // Los conjuros que dan la raza y las dotes del origen: lista, característica y los que se eligen
  for (const [x, e2] of conjurosDelOrigen(b, el)) r.origen.push(...faltaConjuros(x, e2, nivelTotalBorrador(b), cat.conjuros));
  // Los idiomas a elegir no bloquean: se avisa en el paso de Origen y en la ficha (idiomas.ts)
  // Los aumentos de característica del origen se reparten en la etapa de Características
  const rep = origenDe(b, cat).reparto;
  const faltaRep = rep && motivoReparto(rep);
  if (faltaRep) r.caracteristicas.push(faltaRep);

  for (const x of b.equipo) if (!cat.objetos.some((o) => o.id === x.compendioId) || !(x.cantidad >= 1)) r.equipo.push('Hay un objeto que ya no está en el compendio');
  if (b.po != null && !(b.po >= 0)) r.equipo.push('El oro no puede ser negativo');
  const inicial = resolverEquipo(cat, b.claseId, b.trasfondoId, b.inicial);
  r.equipo.push(...inicial.falta);
  if (saldoEnPc(inicial.oroPc, b.po, gastoEnPc(cat, b.equipo)) < 0) r.equipo.push('Has gastado más oro del que tienes');
  if (!b.equipoListo) r.equipo.push('Confirma el equipo (también puedes empezar sin objetos)');

  const nombre = b.nombre.trim().toLowerCase();
  if (!nombre) r.origen.push('Ponle un nombre');
  else if (e.personajes.some((p) => p.nombre.trim().toLowerCase() === nombre)) r.origen.push('Ya hay un personaje con ese nombre');
  return r;
}

export const cuantosPendientes = (r: Record<Paso, string[]>) => PASOS.reduce((s, p) => s + r[p.id].length, 0);

/** completa · pendiente · atención (una decisión ya tomada dejó de valer) · bloqueada (depende de otra etapa) · no aplica. */
export type EstadoEtapa = 'completa' | 'pendiente' | 'atencion' | 'bloqueada' | 'noAplica';

/** Frases de pendientes que no son «falta elegir» sino «lo elegido ya no vale». */
export const ESDE_ATENCION = /ya no |ya tiene|ya está|pide [A-Z]|no es una de sus|incompatible|Has gastado más/;

/**
 * Cada etapa con su estado, para la barra de progreso: completa solo si lo que pide está decidido de verdad (visitarla
 * no basta), pendiente si falta algo y «no aplica» si el personaje no tiene nada que hacer en ella. El resumen se
 * completa cuando lo están todas las demás.
 */
export function etapas(e: Estado, b: Borrador, cat: Catalogo): { id: Paso; nombre: string; estado: EstadoEtapa; falta: string[] }[] {
  const f = pendientes(e, b, cat);
  const ap = pasosAplicables(e, b, cat);
  const el = elegidoDe(b, cat);
  // Lo que depende de otra decisión queda bloqueado hasta que esa se tome
  const bloqueada: Partial<Record<Paso, boolean>> = { conjuros: !el.clase, equipo: !el.clase || !el.trasfondo };
  const estado = (id: Paso): EstadoEtapa => (bloqueada[id] ? 'bloqueada' : !ap[id] ? 'noAplica' : f[id].some((t) => ESDE_ATENCION.test(t)) ? 'atencion' : f[id].length ? 'pendiente' : 'completa');
  const r = PASOS.map((p) => ({ ...p, falta: bloqueada[p.id] ? [] : f[p.id], estado: estado(p.id) }));
  const resto = r.filter((x) => x.id !== 'resumen').every((x) => x.estado === 'completa' || x.estado === 'noAplica');
  return r.map((x) => (x.id === 'resumen' ? { ...x, estado: (resto ? 'completa' : 'pendiente') as EstadoEtapa } : x));
}

/** Lo que lleva hecho el personaje, de 0 a 1, sobre las etapas que le tocan. */
export function progreso(et: { estado: EstadoEtapa }[]): number {
  const cuentan = et.filter((x) => x.estado !== 'noAplica');
  return cuentan.length ? cuentan.filter((x) => x.estado === 'completa').length / cuentan.length : 0;
}

// ── Construir ──────────────────────────────────────────────────────

/** Las competencias con armaduras, armas y herramientas no cambian la hoja: van como un rasgo que se lee. */
function rasgoCompetencias(clase: EntradaClase, id: string): HabilidadPj | null {
  const c = clase.competencias;
  if (!c) return null;
  const lineas = [['Armaduras', c.armaduras], ['Armas', c.armas], ['Herramientas', c.herramientas]] as const;
  const descripcion = lineas.filter(([, l]) => l.length).map(([k, l]) => `${k}: ${l.join(', ')}`).join('\n');
  return descripcion ? { id, nombre: `Competencias de ${clase.nombre}`, tipo: 'clase', mecanica: 'texto', descripcion, compendioId: `${clase.id}:competencias` } : null;
}

/**
 * El rasgo de una raza, un trasfondo o una dote con lo que ya se pueda enseñar cuando aún falta alguna elección (habilidades,
 * reparto a medias): lo fijo cuenta siempre, y del reparto, lo que ya esté puesto y quepa. Así la vista previa no pierde los
 * aumentos de característica por una elección pendiente. Solo para la vista previa: construir el personaje exige lo completo.
 */
function rasgoParcial(x: EntradaRaza | EntradaTrasfondo | EntradaDote, id: string, eleccion?: Eleccion): HabilidadPj {
  const h = rasgoDeEntrada({ ...x, eleccion: undefined, eligeHabilidades: undefined, ...('eligeResistencia' in x ? { eligeResistencia: undefined } : {}), ...('eligeOpcion' in x ? { eligeOpcion: undefined } : {}) } as typeof x, id);
  const el = x.eleccion;
  const puestos = Object.entries(eleccion?.reparto ?? {}).filter(([k, n]) => !!el && el.opciones.includes(k as Caracteristica) && n > 0 && Number.isInteger(n) && n <= (el.maxCada ?? el.puntos)) as [Caracteristica, number][];
  const cabe = !!el && puestos.reduce((t, [, n]) => t + n, 0) <= el.puntos && !(el.enUna && puestos.length > 1);
  const propios: Modificador[] = cabe ? puestos.map(([k, n]) => ({ objetivo: `car:${k}` as Modificador['objetivo'], valor: n, hasta: el!.hasta ?? 20 })) : [];
  return { ...h, modificadores: [...(h.modificadores ?? []), ...propios] };
}

/** El personaje sin nivel todavía: identidad, puntuaciones, raza y trasfondo con lo que se haya podido elegir. */
function base(e: Estado, b: Borrador, cat: Catalogo, el: Elegido, ids: () => string, estricto: boolean): Personaje {
  const rasgo = (x: EntradaRaza | EntradaTrasfondo | EntradaDote | undefined, eleccion?: Eleccion): HabilidadPj[] => {
    if (!x) return [];
    try { return [rasgoDeEntrada(x, ids(), eleccion), ...rasgosDeOpcionesDote(cat.opciones, x, eleccion, ids, (o, ids2, car) => rasgosDeConjuros(conCaracteristica(o, car), {}, nivelTotalBorrador(b), cat.conjuros, ids2))]; } catch (err) { if (estricto) throw err; return [rasgoParcial(x, ids(), eleccion)]; }
  };
  return {
    ...personajeVacio(e), nombre: b.nombre.trim(), color: b.color, ...(b.imagenUrl ? { imagenUrl: b.imagenUrl } : {}), ...(b.tokenUrl ? { tokenUrl: b.tokenUrl } : {}), clases: [], ...puntuaciones(b),
    ...(b.descripcion?.trim() ? { descripcion: b.descripcion.trim() } : {}),
    ...(b.edicion ? { edicion: b.edicion, edicionConjuros: b.edicionConjuros ?? b.edicion } : {}),
    ...(b.tasha && b.edicion ? { tasha: true } : {}),
    ...(b.clasesCaseras?.length ? { clasesCaseras: b.clasesCaseras } : {}), ...(b.subclasesCaseras?.length ? { subclasesCaseras: b.subclasesCaseras } : {}),
    raza: el.raza?.nombre ?? '', ...(el.raza ? { velocidad: el.raza.velocidad, tamano: tamanoDeRaza(razaEfectiva(b, el.raza) ?? el.raza, b.raza) } : {}),
    ...(el.trasfondo ? { trasfondo: el.trasfondo.nombre } : {}),
    ...(b.idiomas?.length ? { idiomas: [...b.idiomas] } : {}),
    habilidades: conConjuros([...rasgo(razaEfectiva(b, el.raza), b.raza), ...conSustitutas(rasgo(trasfondoEfectivo(b, el.trasfondo), b.trasfondo)), ...rasgo(el.dote, conListaDelTrasfondo(el, b.doteOrigen)), ...rasgo(el.doteRaza, b.doteRaza)]),
    monedas: { ppt: 0, po: 0, pe: 0, pp: 0, pc: 0 },
  };
  /** [2014] Las habilidades elegidas en lugar de las repetidas van con el trasfondo, que es quien las repetía. */
  function conSustitutas(rasgos: HabilidadPj[]): HabilidadPj[] {
    const sust = sustitutasDe(b, el);
    if (!sust.length || !rasgos.length) return rasgos;
    const [t, ...resto] = rasgos;
    return [{ ...t, modificadores: [...(t.modificadores ?? []), ...sust.map((texto): Modificador => ({ objetivo: 'compHab', texto }))] }, ...resto];
  }
  /** Detrás de los rasgos, los conjuros que dan la raza y las dotes del origen para el nivel final (lo que falte por elegir se salta). */
  function conConjuros(rasgos: HabilidadPj[]): HabilidadPj[] {
    const nivel = nivelTotalBorrador(b);
    return conjurosDelOrigen(b, el).reduce((acc, [x, e2]) => [...acc, ...rasgosDeConjuros(x, e2, nivel, cat.conjuros, ids, acc)], rasgos);
  }
}

const conClase = (p: Personaje, clase: EntradaClase, habilidades: Habilidad[] = []): Personaje => ({ ...p, competencias: { salvaciones: clase.salvaciones, habilidades } });

/** Las herramientas fijas del trasfondo y las elegidas de cada fuente. Las fijas de la clase van en su rasgo de competencias. */
function herramientasDelBorrador(b: Borrador, el: Elegido, cat: Catalogo): string[] {
  const elegidas = (id: string | undefined, x: HerramientasAElegir | null) => herramientasElegidas(x, id ? b.herramientas?.[id] : undefined);
  return [...new Set([
    ...(el.trasfondo ? [...herramientasFijas(el.trasfondo), ...elegidas(el.trasfondo.id, herramientasDeTrasfondo(el.trasfondo))] : []),
    ...(el.clase ? elegidas(el.clase.id, herramientasDeClase(el.clase)) : []),
    ...(b.extras ?? []).flatMap((x) => { const c = cat.clases.find((y) => y.id === x.claseId); return c ? elegidas(c.id, herramientasDeClase(c, true)) : []; }),
  ])];
}

/** Las herramientas que ya le llegan sin contar las que se eligen en esa clase o trasfondo: para avisar al repetir. */
export function herramientasDeOtros(b: Borrador, cat: Catalogo, id: string): string[] {
  const el = elegidoDe(b, cat);
  const deClase = (el.clase?.competencias?.herramientas ?? []).flatMap((h) => leerCompetencias(h, 'herramientas').herramientas);
  return [...deClase, ...herramientasDelBorrador({ ...b, herramientas: { ...b.herramientas, [id]: [] } }, el, cat)];
}

/** El personaje que sale del borrador, con todos sus niveles aplicados uno a uno. Lanza un error con lo primero que le falte. */
export function construirPersonaje(e: Estado, b: Borrador, cat: Catalogo, ids: () => string): Personaje {
  const falta = pendientes(e, b, cat);
  const primero = PASOS.map((p) => falta[p.id][0]).find(Boolean);
  if (primero) throw new Error(primero);
  const el = elegidoDe(b, cat);
  const clase = el.clase!;
  const competencias = rasgoCompetencias(clase, ids());
  // El oro que queda tras elegir el equipo y comprar en la tienda; las cosas sin ficha se anotan en la descripción
  const inicial = resolverEquipo(cat, b.claseId, b.trasfondoId, b.inicial);
  const sobrante = saldoEnPc(inicial.oroPc, b.po, gastoEnPc(cat, b.equipo));
  let p: Personaje = conClase(base(e, b, cat, el, ids, true), clase, decisionesDe(b, 1).habilidades);
  // [5e] Las herramientas del trasfondo y las elegidas de la clase: la ficha no guarda el trasfondo del compendio
  const herramientas = herramientasDelBorrador(b, el, cat);
  if (herramientas.length) p = { ...p, competencias: { ...p.competencias, herramientas } };
  p = { ...p, monedas: monedasDe(sobrante), ...(inicial.textos.length ? { descripcion: [p.descripcion, `Equipo personal: ${inicial.textos.join(', ')}.`].filter(Boolean).join('\n\n') } : {}) };
  for (let n = 1; n <= b.nivel; n++) p = aplicarNivel(p, cat, clase, n, decisionesDe(b, n), ids, nivelMaxConjuro(clase, b.nivel));
  // Cada clase adicional entra con sus competencias reducidas y avanza con su propio nivel
  for (const x of b.extras ?? []) {
    const c = cat.clases.find((y) => y.id === x.claseId)!;
    p = entrarEnClase(p, c, x, ids);
    for (let n = 1; n <= x.nivel; n++) p = aplicarNivel(p, cat, c, n, decisionesDeExtra(x, n), ids, nivelMaxConjuro(c, x.nivel));
  }
  p = conEleccionDeOrigen(conTamanoDeNivel(p), b.raza?.deRaza);
  return competencias ? { ...p, habilidades: [...(p.habilidades ?? []), competencias] } : p;
}

/** Un nivel para la vista previa: con sus conjuros si ya están todos; si no, sin ellos (se eligen en otra etapa). */
function previaDeNivel(p: Personaje, cat: Catalogo, clase: EntradaClase, nivel: number, d: DecisionesNivel, ids: () => string, nivelMax: number): Personaje | null {
  try { return aplicarNivel(p, cat, clase, nivel, d, ids, nivelMax); } catch { /* sigue sin conjuros */ }
  try { return aplicarNivel(p, cat, clase, nivel, d, ids, nivelMax, true); } catch { return null; }
}

/**
 * Lo que se puede enseñar ya de la hoja con el borrador a medias: puntuaciones, raza y trasfondo con lo elegido
 * hasta ahora y la clase con los niveles que ya estén resueltos. No lanza errores.
 */
export function vistaPrevia(e: Estado, b: Borrador, cat: Catalogo): Personaje {
  const el = elegidoDe(b, cat);
  let n = 0;
  const ids = () => `previa-${n++}`;
  const p = { ...base(e, b, cat, el, ids, false), id: '__creador' };
  if (!el.clase) return { ...p, clases: [{ clase: '', nivel: 1 }], pvMax: 1, pvActual: 1 };
  let acum = conClase(p, el.clase, decisionesDe(b, 1).habilidades);
  for (let lv = 1; lv <= b.nivel; lv++) {
    const sig = previaDeNivel(acum, cat, el.clase, lv, decisionesDe(b, lv), ids, nivelMaxConjuro(el.clase, b.nivel));
    if (!sig) break;
    acum = sig;
  }
  for (const x of b.extras ?? []) {
    const c = cat.clases.find((y) => y.id === x.claseId);
    if (!c || !acum.clases.length) continue;
    acum = entrarEnClase(acum, c, x, ids);
    for (let lv = 1; lv <= x.nivel; lv++) {
      const sig = previaDeNivel(acum, cat, c, lv, decisionesDeExtra(x, lv), ids, nivelMaxConjuro(c, x.nivel));
      if (!sig) break;
      acum = sig;
    }
  }
  if (acum.clases.length) return conEleccionDeOrigen(acum, b.raza?.deRaza);
  const pv = Math.max(1, el.clase.dadoGolpe + modificador(p.con));
  return { ...acum, clases: [entradaDeClase(el.clase, 1)], pvMax: pv, pvActual: pv };
}

export function borradorVacio(e: Estado): Borrador {
  return { nombre: '', color: personajeVacio(e).color, nivel: 1, niveles: [], metodo: 'tiradas', base: baseDeMetodo('manual'), tiradas: [], asignadas: {}, equipo: [] };
}

export interface OpcionesCrear {
  /** Id del personaje nuevo y de sus rasgos: se deciden fuera una vez, para que repetir el cambio no lo duplique. */
  id: string;
  ids: () => string;
  actor: string;
}

/**
 * Pone en su ranura lo que lleva el personaje y se equipa (armadura, escudo, armas): así la CA y los ataques salen ya
 * en la ficha. Usa el mismo movimiento que el resto de la app; lo que no cabe o no se puede equipar se queda en el inventario.
 */
function equiparLoQueSePueda(e: Estado, pjId: string, actor: string): Estado {
  let r = e;
  const suyo = (x: { propietario: { tipo: string; id?: string } }) => x.propietario.tipo === 'personaje' && x.propietario.id === pjId;
  // En «Cuerpo a cuerpo», primero un arma (el primer hueco es la mano del arma), luego el escudo y luego las demás armas: el
  // kit del clérigo o el paladín de 2024 trae «Shield, Mace» y, con el escudo delante, la ficha se quedaba sin ataque
  const lista = e.objetos.filter((x) => suyo(x) && !x.dentroDe && x.ranuraEquipo);
  // Y de las armas, la de más daño: el pícaro o el bardo de 2014 eligen «Rapier» y el kit fijo trae antes dos «Dagger», que
  // le quitaban la mano del arma (auditoría 2027-01, ciudad)
  const armas = lista.filter((x) => x.tipo !== 'escudo' && ranuraDe(x) === 'cuerpoACuerpo');
  const arma = armas.reduce<Objeto | undefined>((m, x) => (!m || mediaDado(x.dado ?? '') > mediaDado(m.dado ?? '') ? x : m), undefined);
  const orden = (x: Objeto) => (x.tipo === 'escudo' ? 1 : x !== arma && ranuraDe(x) === 'cuerpoACuerpo' ? 2 : 0);
  for (const o of [...lista].sort((a, b) => orden(a) - orden(b))) {
    const ranura = ranuraDe(o)!;
    const usados = new Set(r.objetos.filter((x) => suyo(x) && x.equipadoEn?.ranura === ranura).map((x) => x.equipadoEn!.indice));
    const indice = Array.from({ length: RANURAS[ranura] }, (_, i) => i).find((i) => !usados.has(i));
    if (indice === undefined) continue;
    try { r = moverObjeto(r, o.id, { propietario: o.propietario, equipar: { ranura, indice } }, actor); } catch { /* queda en el inventario */ }
  }
  return r;
}

/** Añade a la party el personaje del borrador, con su equipo en el inventario y los PV al máximo. */
export function crearPersonajeGuiado(e: Estado, b: Borrador, cat: Catalogo, op: OpcionesCrear): Estado {
  const p = { ...construirPersonaje(e, b, cat, op.ids), id: op.id };
  let r: Estado = { ...e, personajes: [...e.personajes, p] };
  // Primero el equipo que da la clase y el trasfondo y luego lo comprado: todos son objetos del compendio, como los del resto de la app
  const inicial = resolverEquipo(cat, b.claseId, b.trasfondoId, b.inicial).objetos.map((x) => ({ compendioId: x.id, cantidad: x.cantidad }));
  for (const x of [...inicial, ...b.equipo]) {
    const objeto = cat.objetos.find((o) => o.id === x.compendioId)!;
    for (let i = 0; i < x.cantidad; i++) {
      // Lo que pasa de su carga máxima se queda en el alijo: el equipo inicial no puede impedir crear a alguien con poca Fuerza
      const actual = r.personajes.find((y) => y.id === op.id)!;
      const cabe = pesoPersonajeKg(r, actual) + pesoEntradaKg(objeto) <= limiteCargaDe(r, actual) + 1e-9;
      r = anadirEntrada(r, op.id, objeto, { id: op.ids(), actor: op.actor, ...(cabe ? {} : { propietario: { tipo: 'alijo' } }) });
    }
  }
  r = equiparLoQueSePueda(r, op.id, op.actor);
  r = ajustarUsosPorNivel(r, op.id);
  // Los bonos de CON de la raza o del trasfondo suben los PV máximos: empieza con todos
  const lleno = hoja(r, r.personajes.find((x) => x.id === op.id)!).pvMax.total;
  return { ...r, personajes: r.personajes.map((x) => (x.id === op.id ? { ...x, pvActual: lleno } : x)) };
}
