// Creador de personajes guiado: el borrador que rellena el asistente por pestañas (clase, origen, características,
// conjuros, equipo), lo que le falta a cada pestaña y el personaje que sale de él. Lee del compendio de la edición de
// la party (progresion.ts: crear es aplicar el nivel 1 de la clase). Puro; los ids se dan desde fuera.
// (creadorConjuro.ts es otra cosa: el editor de conjuros caseros.)

import { CARACTERISTICAS, NOMBRE_HAB } from './catalogo';
import { anadirEntrada, rasgoDeEntrada, type Eleccion, type EntradaClase, type EntradaDote, type EntradaRaza, type EntradaTrasfondo } from './compendio';
import { hoja } from './hoja';
import { personajeVacio } from './personajes';
import { aplicarNivel, faltaEnNivel, gananciaDeNivel, type Catalogo, type DecisionesNivel, type Ganancia } from './progresion';
import { ajustarUsosPorNivel } from './rasgosAuto';
import { modificador } from './reglas';
import type { Caracteristica, Estado, Habilidad, HabilidadPj, Personaje } from './tipos';

export type MetodoCaracteristicas = 'estandar' | 'puntos' | 'manual';

export type Puntuaciones = Record<Caracteristica, number>;

export interface Borrador {
  nombre: string;
  color: string;
  imagenUrl?: string;
  claseId?: string;
  /** Lo elegido del nivel 1 de la clase: habilidades, opciones, subclase si la da ya, conjuros. */
  nivel1: DecisionesNivel;
  razaId?: string;
  raza?: Eleccion;
  trasfondoId?: string;
  trasfondo?: Eleccion;
  /** [5.5e] La dote de origen que da el trasfondo, si pide repartir algo. */
  doteOrigen?: Eleccion;
  metodo: MetodoCaracteristicas;
  /** Puntuaciones base, sin los bonos de raza o trasfondo. */
  base: Puntuaciones;
  /** Objetos del compendio con los que empieza. */
  equipo: { compendioId: string; cantidad: number }[];
  /** Monedas de oro con las que empieza. */
  po?: number;
}

export type Paso = 'clase' | 'origen' | 'caracteristicas' | 'conjuros' | 'equipo' | 'resumen';

export const PASOS: { id: Paso; nombre: string }[] = [
  { id: 'clase', nombre: 'Clase' }, { id: 'origen', nombre: 'Origen' }, { id: 'caracteristicas', nombre: 'Características' },
  { id: 'conjuros', nombre: 'Conjuros' }, { id: 'equipo', nombre: 'Equipo' }, { id: 'resumen', nombre: 'Resumen' },
];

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
export const baseDeMetodo = (m: MetodoCaracteristicas): Puntuaciones => repartir(m === 'estandar' ? ESTANDAR : m === 'puntos' ? [8, 8, 8, 8, 8, 8] : [10, 10, 10, 10, 10, 10]);

function faltaEnCaracteristicas(b: Borrador): string[] {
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
  /** Lo que da el nivel 1 de la clase. */
  ganancia?: Ganancia;
}

export function elegidoDe(b: Borrador, cat: Catalogo): Elegido {
  const clase = cat.clases.find((c) => c.id === b.claseId);
  const trasfondo = cat.trasfondos.find((t) => t.id === b.trasfondoId);
  return {
    clase, trasfondo, raza: cat.razas.find((r) => r.id === b.razaId), dote: cat.dotes.find((d) => !!trasfondo?.dote?.id && d.id === trasfondo.dote.id),
    ganancia: clase && gananciaDeNivel(clase, 1, undefined, b.nivel1.subclaseId),
  };
}

/** Las habilidades entre las que elige la clase (todas si su lista está vacía) y cuántas. */
export function habilidadesDeClase(clase: EntradaClase): { elige: number; de: Habilidad[] } {
  const h = clase.competencias?.habilidades;
  return { elige: h?.elige ?? 0, de: h?.de.length ? h.de : (Object.keys(NOMBRE_HAB) as Habilidad[]) };
}

const fijas = (x: { modificadores: { objetivo: string; texto?: string }[] } | undefined) =>
  (x?.modificadores ?? []).filter((m) => m.objetivo === 'compHab' && m.texto).map((m) => m.texto as Habilidad);

/** Las habilidades que ya le dan su raza y su trasfondo (fijas y elegidas): la clase no debería repetirlas. */
export function habilidadesDeOrigen(b: Borrador, el: Elegido): Habilidad[] {
  return [...fijas(el.raza), ...(b.raza?.habilidades ?? []), ...fijas(el.trasfondo), ...(b.trasfondo?.habilidades ?? []), ...fijas(el.dote), ...(b.doteOrigen?.habilidades ?? [])];
}

const motivo = (f: () => unknown): string | null => { try { f(); return null; } catch (err) { return (err as Error).message; } };

/** Lo que le falta a cada pestaña, en frases para el jugador. Sin nada en ninguna, se puede crear. */
export function pendientes(e: Estado, b: Borrador, cat: Catalogo): Record<Paso, string[]> {
  const el = elegidoDe(b, cat);
  const r: Record<Paso, string[]> = { clase: [], origen: [], caracteristicas: faltaEnCaracteristicas(b), conjuros: [], equipo: [], resumen: [] };

  if (!el.clase || !el.ganancia) r.clase.push('Elige una clase');
  else {
    const g = el.ganancia;
    r.clase.push(...faltaEnNivel(cat, { ...g, conjuros: null }, b.nivel1));
    r.conjuros.push(...faltaEnNivel(cat, { ...g, eligeSubclase: false, mejora: false, elecciones: [] }, { conjuros: b.nivel1.conjuros }));
    const { elige, de } = habilidadesDeClase(el.clase);
    const mias = b.nivel1.habilidades ?? [];
    if (mias.length !== elige || new Set(mias).size !== elige || mias.some((h) => !de.includes(h))) r.clase.push(`Elige ${elige} ${elige === 1 ? 'habilidad' : 'habilidades'} de ${el.clase.nombre}`);
    const repetidas = mias.filter((h) => habilidadesDeOrigen(b, el).includes(h));
    if (repetidas.length) r.clase.push(`Ya tiene ${repetidas.map((h) => NOMBRE_HAB[h]).join(' y ')} por su origen: elige otra habilidad de clase`);
  }

  if (!el.trasfondo) r.origen.push('Elige un trasfondo');
  else {
    const m = motivo(() => rasgoDeEntrada(el.trasfondo!, 'x', b.trasfondo));
    if (m) r.origen.push(`${el.trasfondo.nombre}: ${m}`);
    const d = el.dote && motivo(() => rasgoDeEntrada(el.dote!, 'x', b.doteOrigen));
    if (d) r.origen.push(`${el.dote!.nombre}: ${d}`);
  }
  if (!el.raza) r.origen.push(cat.edicion === '2024' ? 'Elige una especie' : 'Elige una raza');
  else {
    const m = motivo(() => rasgoDeEntrada(el.raza!, 'x', b.raza));
    if (m) r.origen.push(`${el.raza.nombre}: ${m}`);
  }

  for (const x of b.equipo) if (!cat.objetos.some((o) => o.id === x.compendioId) || !(x.cantidad >= 1)) r.equipo.push('Hay un objeto que ya no está en el compendio');
  if (b.po != null && !(b.po >= 0)) r.equipo.push('El oro no puede ser negativo');

  const nombre = b.nombre.trim().toLowerCase();
  if (!nombre) r.resumen.push('Ponle un nombre');
  else if (e.personajes.some((p) => p.nombre.trim().toLowerCase() === nombre)) r.resumen.push('Ya hay un personaje con ese nombre');
  return r;
}

export const cuantosPendientes = (r: Record<Paso, string[]>) => PASOS.reduce((s, p) => s + r[p.id].length, 0);

// ── Construir ──────────────────────────────────────────────────────

/** Las competencias con armaduras, armas y herramientas no cambian la hoja: van como un rasgo que se lee. */
function rasgoCompetencias(clase: EntradaClase, id: string): HabilidadPj | null {
  const c = clase.competencias;
  if (!c) return null;
  const lineas = [['Armaduras', c.armaduras], ['Armas', c.armas], ['Herramientas', c.herramientas]] as const;
  const descripcion = lineas.filter(([, l]) => l.length).map(([k, l]) => `${k}: ${l.join(', ')}`).join('\n');
  return descripcion ? { id, nombre: `Competencias de ${clase.nombre}`, tipo: 'clase', mecanica: 'texto', descripcion, compendioId: `${clase.id}:competencias` } : null;
}

/** El personaje sin nivel todavía: identidad, puntuaciones, raza y trasfondo con lo que se haya podido elegir. */
function base(e: Estado, b: Borrador, el: Elegido, ids: () => string, estricto: boolean): Personaje {
  const rasgo = (x: EntradaRaza | EntradaTrasfondo | EntradaDote | undefined, eleccion?: Eleccion): HabilidadPj[] => {
    if (!x) return [];
    try { return [rasgoDeEntrada(x, ids(), eleccion)]; } catch (err) { if (estricto) throw err; return []; }
  };
  return {
    ...personajeVacio(e), nombre: b.nombre.trim(), color: b.color, ...(b.imagenUrl ? { imagenUrl: b.imagenUrl } : {}), clases: [], ...b.base,
    raza: el.raza?.nombre ?? '', ...(el.raza ? { velocidad: el.raza.velocidad, tamano: el.raza.tamano } : {}),
    ...(el.trasfondo ? { trasfondo: el.trasfondo.nombre } : {}),
    habilidades: [...rasgo(el.raza, b.raza), ...rasgo(el.trasfondo, b.trasfondo), ...rasgo(el.dote, b.doteOrigen)],
    monedas: { ppt: 0, po: Math.max(0, Math.floor(b.po ?? 0)), pe: 0, pp: 0, pc: 0 },
  };
}

const conClase = (p: Personaje, clase: EntradaClase, habilidades: Habilidad[] = []): Personaje => ({ ...p, competencias: { salvaciones: clase.salvaciones, habilidades } });

/** El personaje de nivel 1 que sale del borrador. Lanza un error con lo primero que le falte. */
export function construirPersonaje(e: Estado, b: Borrador, cat: Catalogo, ids: () => string): Personaje {
  const falta = pendientes(e, b, cat);
  const primero = PASOS.map((p) => falta[p.id][0]).find(Boolean);
  if (primero) throw new Error(primero);
  const el = elegidoDe(b, cat);
  const clase = el.clase!;
  const competencias = rasgoCompetencias(clase, ids());
  const p = aplicarNivel(conClase(base(e, b, el, ids, true), clase, b.nivel1.habilidades), cat, clase, 1, b.nivel1, ids);
  return competencias ? { ...p, habilidades: [...(p.habilidades ?? []), competencias] } : p;
}

/**
 * Lo que se puede enseñar ya de la hoja con el borrador a medias: puntuaciones, raza y trasfondo con lo elegido
 * hasta ahora y la clase a nivel 1 con sus PV, sin sus rasgos. No lanza errores.
 */
export function vistaPrevia(e: Estado, b: Borrador, cat: Catalogo): Personaje {
  const el = elegidoDe(b, cat);
  let n = 0;
  const p = { ...base(e, b, el, () => `previa-${n++}`, false), id: '__creador' };
  if (!el.clase) return { ...p, clases: [{ clase: '', nivel: 1 }], pvMax: 1, pvActual: 1 };
  const pv = Math.max(1, el.clase.dadoGolpe + modificador(p.con));
  return { ...conClase(p, el.clase, b.nivel1.habilidades), clases: [{ clase: el.clase.nombre, nivel: 1 }], pvMax: pv, pvActual: pv };
}

export function borradorVacio(e: Estado): Borrador {
  return { nombre: '', color: personajeVacio(e).color, nivel1: {}, metodo: 'estandar', base: baseDeMetodo('estandar'), equipo: [] };
}

export interface OpcionesCrear {
  /** Id del personaje nuevo y de sus rasgos: se deciden fuera una vez, para que repetir el cambio no lo duplique. */
  id: string;
  ids: () => string;
  actor: string;
}

/** Añade a la party el personaje del borrador, con su equipo en el inventario y los PV al máximo. */
export function crearPersonajeGuiado(e: Estado, b: Borrador, cat: Catalogo, op: OpcionesCrear): Estado {
  const p = { ...construirPersonaje(e, b, cat, op.ids), id: op.id };
  let r: Estado = { ...e, personajes: [...e.personajes, p] };
  for (const x of b.equipo) {
    const objeto = cat.objetos.find((o) => o.id === x.compendioId)!;
    for (let i = 0; i < x.cantidad; i++) r = anadirEntrada(r, op.id, objeto, { id: op.ids(), actor: op.actor });
  }
  r = ajustarUsosPorNivel(r, op.id);
  // Los bonos de CON de la raza o del trasfondo suben los PV máximos: empieza con todos
  const lleno = hoja(r, r.personajes.find((x) => x.id === op.id)!).pvMax.total;
  return { ...r, personajes: r.personajes.map((x) => (x.id === op.id ? { ...x, pvActual: lleno } : x)) };
}
