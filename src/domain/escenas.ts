// Las escenas del tablero (B1, docs/vtt/ANALISIS.md): cada una es un mapa con su cuadrícula y, más adelante, sus fichas,
// niebla, muros y dibujos. El Máster las prepara en carpetas y en orden; una escena «preparada» solo la ve él (el
// servidor no se la manda a los jugadores: acceso 'ninguno' en supabase/16-escenas.sql). La escena activa del grupo
// es la que ven todos; el Máster puede llevar a un jugador a otra (`jugadores`).
//
// Se guardan en su tabla, e_escenas, y la escena activa en la fila `mesa` de e_party (domain/tablas.ts). Las acciones
// que las cambian, en accionesMesa.ts. Puro.

import type { Documento, Estado } from './tipos';

export interface Escena {
  id: string;
  nombre: string;
  /** «Cripta», «Capítulo 2»… Sin carpeta, va suelta arriba. */
  carpeta?: string;
  /** El mapa de fondo: un recurso de tipo mapa de la biblioteca de recursos (un documento con `recurso`). */
  mapaId?: string;
  /** Lista para jugar: los jugadores la ven. Sin ella, está preparada y solo la ve el Máster. */
  visible?: true;
  creada: number;
  actualizada: number;
}

/** Qué escena ve cada uno (la fila `mesa` de e_party). */
export interface MesaEscenas {
  /** La escena del grupo. */
  activa?: string;
  /** Los jugadores que el Máster ha llevado a otra escena: id del personaje → id de la escena. */
  jugadores?: Record<string, string>;
}

/** Lo que el Máster puede cambiar de una escena. */
export type CambiosEscena = Partial<Pick<Escena, 'nombre' | 'carpeta' | 'mapaId'>> & { visible?: boolean };

export const NOMBRE_ESCENA_MAX = 80;
export const CARPETA_MAX = 40;

export const escenasDe = (e: Estado): Escena[] => e.escenas ?? [];
export const escena = (e: Estado, id: string | null | undefined): Escena | undefined => (id ? escenasDe(e).find((x) => x.id === id) : undefined);

/**
 * La escena que ve un personaje: a la que le ha llevado el Máster o, si no, la del grupo. Para el Máster (sin
 * personaje), la del grupo. Undefined si no hay ninguna (o ya no existe).
 */
export function escenaDe(e: Estado, personajeId?: string | null): Escena | undefined {
  const m = e.mesa ?? {};
  const propia = personajeId ? m.jugadores?.[personajeId] : undefined;
  return escena(e, propia) ?? escena(e, m.activa);
}

/** El mapa (recurso) de una escena, si lo tiene y sigue en la biblioteca. */
export function mapaDe(e: Estado, x: Escena | undefined): Documento | undefined {
  if (!x?.mapaId) return undefined;
  const d = (e.documentos ?? []).find((y) => y.id === x.mapaId);
  return d?.recurso && d.imagenUrl ? d : undefined;
}

/** Las carpetas en el orden en que aparecen sus escenas; las sueltas (sin carpeta) son la primera, con nombre ''. */
export function porCarpetas(escenas: Escena[]): { carpeta: string; escenas: Escena[] }[] {
  const grupos = new Map<string, Escena[]>();
  for (const x of escenas) {
    const c = x.carpeta ?? '';
    if (!grupos.has(c)) grupos.set(c, []);
    grupos.get(c)!.push(x);
  }
  const sueltas = grupos.get('');
  grupos.delete('');
  return [...(sueltas ? [{ carpeta: '', escenas: sueltas }] : []), ...[...grupos].map(([carpeta, escenas]) => ({ carpeta, escenas }))];
}

/** Por qué no vale este nombre o carpeta (null si vale). */
export function motivoNombreEscena(nombre: string | undefined, carpeta?: string): string | null {
  if (nombre !== undefined) {
    if (!nombre.trim()) return 'La escena necesita un nombre';
    if (nombre.length > NOMBRE_ESCENA_MAX) return `El nombre de la escena no puede pasar de ${NOMBRE_ESCENA_MAX} letras`;
  }
  if (carpeta !== undefined && carpeta.length > CARPETA_MAX) return `El nombre de la carpeta no puede pasar de ${CARPETA_MAX} letras`;
  return null;
}

/** «Cripta (copia)», «Cripta (copia 2)»…, sin repetir un nombre que ya haya. */
export function nombreCopia(nombre: string, nombres: string[]): string {
  const base = `${nombre} (copia`;
  const usados = new Set(nombres);
  if (!usados.has(`${base})`)) return `${base})`.slice(0, NOMBRE_ESCENA_MAX);
  let n = 2;
  while (usados.has(`${base} ${n})`)) n++;
  return `${base} ${n})`.slice(0, NOMBRE_ESCENA_MAX);
}

/** Aplica unos cambios a una escena (carpeta '' o mapaId '' los quitan; visible false la deja preparada). */
export function conCambios(x: Escena, c: CambiosEscena, ahora: number): Escena {
  const { carpeta: _c, mapaId: _m, visible: _v, ...base } = x;
  const carpeta = c.carpeta !== undefined ? c.carpeta.trim() : x.carpeta;
  const mapaId = c.mapaId !== undefined ? c.mapaId : x.mapaId;
  const visible = c.visible !== undefined ? c.visible : !!x.visible;
  return {
    ...base,
    ...(c.nombre !== undefined ? { nombre: c.nombre.trim() } : {}),
    ...(carpeta ? { carpeta } : {}),
    ...(mapaId ? { mapaId } : {}),
    ...(visible ? { visible: true as const } : {}),
    actualizada: ahora,
  };
}

/** La mesa sin referencias a escenas que ya no existen (al borrar una). */
export function limpiarMesa(m: MesaEscenas | undefined, quedan: Set<string>): MesaEscenas | undefined {
  if (!m) return m;
  const jugadores = Object.fromEntries(Object.entries(m.jugadores ?? {}).filter(([, id]) => quedan.has(id)));
  const activa = m.activa && quedan.has(m.activa) ? m.activa : undefined;
  const r: MesaEscenas = { ...(activa ? { activa } : {}), ...(Object.keys(jugadores).length ? { jugadores } : {}) };
  return Object.keys(r).length ? r : undefined;
}
