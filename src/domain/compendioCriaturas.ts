// El compendio de criaturas (herramienta del Máster en la Mesa): las fichas de 5etools ya traducidas a la ficha
// estructurada (fichaCriatura.ts), listas para meter en el bestiario del Máster y arrastrar al mapa. Los datos los
// genera scripts/importar-criaturas.ts en src/data/criaturas/ y la web los carga solo al abrir el compendio.
//
// También sabe qué bestias valen para la Forma salvaje del druida en cada edición y nivel, para el día en que el
// druida elija su forma desde su habilidad y se transforme.

import { valorDesafio } from './bestiario';
import type { Edicion } from './ediciones';
import { velocidadesDeTexto } from './actor';
import { norm } from './texto';
import type { Criatura } from './tipos';

export type FichaCompendio = Omit<Criatura, 'id' | 'creada' | 'actualizada'>;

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
}

/** Los bloques de datos, por si se quiere cargar solo uno. */
export const BLOQUES_COMPENDIO = ['bestias'] as const;
export type BloqueCompendio = (typeof BLOQUES_COMPENDIO)[number];

/** Carga los bloques (cada uno es un archivo aparte: no pesa en la web hasta que se abre el compendio). */
export async function cargarCompendioCriaturas(): Promise<EntradaCriatura[]> {
  const partes = await Promise.all([
    import('../data/criaturas/bestias.json').then((m) => m.default as unknown as EntradaCriatura[]),
  ]);
  return partes.flat();
}

// ── Forma salvaje ───────────────────────────────────────────────────

export interface OpcionesForma {
  edicion: Edicion;
  /** Nivel de druida. */
  nivel: number;
  /** Círculo de la Luna. */
  luna?: boolean;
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
  if (e.edicion !== o.edicion) return false;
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
export const yaEnBestiario = (bestiario: readonly Criatura[] | undefined, e: Pick<EntradaCriatura, 'clave'>) =>
  (bestiario ?? []).find((c) => c.compendio === e.clave && (c.libro ?? 'dm') === 'dm');

/** Los datos para crearla en el bestiario del Máster: su ficha tal cual, en el libro del Máster y sin que la vea la party. */
export function fichaParaBestiario(e: EntradaCriatura): FichaCompendio {
  return { ...structuredClone(e.ficha), libro: 'dm', acceso: 'ninguno', compendio: e.clave };
}
