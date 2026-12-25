// El HUD del tablero (rediseño a lo Baldur's Gate 3): la afiliación de cada participante (el color discreto que lo
// identifica en la iniciativa y en el mapa), el orden de iniciativa cambiado a mano por el Máster y el tono de lo que
// afecta a cada miembro del grupo (lo que ayuda frente a lo que perjudica). Reglas puras; la pantalla solo pinta.

import { escenaDe } from './escenas';
import { fichaALaVista, fichasVivas } from './fichas';
import type { EfectoTemporal, Estado, PuestoIniciativa } from './tipos';

/** Azul, la party; verde, aliados y criaturas amistosas; rojo, enemigos; amarillo, neutrales o sin saber. */
export type Afiliacion = 'party' | 'aliado' | 'enemigo' | 'neutral';

export const NOMBRE_AFILIACION: Record<Afiliacion, string> = {
  party: 'De la party', aliado: 'Aliado', enemigo: 'Enemigo', neutral: 'Neutral o desconocido',
};

/**
 * De qué lado está un actor: la única definición de bando de la mesa (también la de `hostiles`, movimiento.ts). Los
 * personajes son la party; lo que ha traído uno con un conjuro, aliado (salvo lo que ataca a todos: enemigo); una
 * criatura, según la actitud de su plantilla del bestiario («agresiva» → enemiga, «no agresiva» → aliada,
 * «desconocida» o sin plantilla → neutral).
 */
export function afiliacionDe(e: Pick<Estado, 'personajes' | 'instancias' | 'bestiario'>, actorId: string): Afiliacion {
  if (e.personajes.some((p) => p.id === actorId)) return 'party';
  const i = (e.instancias ?? []).find((x) => x.id === actorId);
  if (i?.invocada) return i.invocada.enemiga ? 'enemigo' : 'aliado';
  const c = i?.criaturaId ? (e.bestiario ?? []).find((x) => x.id === i.criaturaId) : undefined;
  if (!c) return 'neutral';
  return c.actitud === 'agresiva' ? 'enemigo' : c.actitud === 'no agresiva' ? 'aliado' : 'neutral';
}

/** Pelea del lado de la party: la party y sus aliados (los del Máster «no agresivos» y lo invocado por ellos). */
export const delLadoDeLaParty = (e: Pick<Estado, 'personajes' | 'instancias' | 'bestiario'>, actorId: string) => {
  const a = afiliacionDe(e, actorId);
  return a === 'party' || a === 'aliado';
};

/** Límites de la iniciativa puesta a mano (los mismos que el menú «Poner a mano»). */
export const INICIATIVA_MIN = -10;
export const INICIATIVA_MAX = 50;

/**
 * El orden que ha dejado el Máster arrastrando los retratos, pasado a iniciativas: cada puesto toma la iniciativa del
 * hueco en el que ha caído (las tiradas no cambian de sitio, solo de dueño) y, si dos quedarían empatadas, el de detrás
 * baja uno para que el orden sea exactamente el elegido. Devuelve solo los que cambian; null si el orden no vale (faltan
 * o sobran ids) o no cabe en los límites.
 */
export function reordenarIniciativa(orden: readonly PuestoIniciativa[], ids: readonly string[]): { id: string; iniciativa: number }[] | null {
  if (ids.length !== orden.length || new Set(ids).size !== ids.length || !ids.every((id) => orden.some((p) => p.id === id))) return null;
  const huecos = orden.map((p) => p.iniciativa).sort((a, b) => b - a);
  const nuevas: number[] = [];
  for (let i = 0; i < ids.length; i++) {
    let v = Math.min(INICIATIVA_MAX, huecos[i]);
    if (i > 0 && v >= nuevas[i - 1]) v = nuevas[i - 1] - 1;
    if (v < INICIATIVA_MIN) return null;
    nuevas.push(v);
  }
  return ids.flatMap((id, i) => (orden.find((p) => p.id === id)!.iniciativa === nuevas[i] ? [] : [{ id, iniciativa: nuevas[i] }]));
}

/** Lo que perjudica (rojo) frente a lo que ayuda (verde); lo que no se sabe, neutro. */
export type TonoEfecto = 'bueno' | 'malo' | 'neutro';

/** Un efecto temporal: malo si quita (números negativos, desventaja, daño cada turno); bueno si suma; si no, neutro. */
export function tonoEfecto(x: Pick<EfectoTemporal, 'modificadores' | 'porTurno'>): TonoEfecto {
  const pt = x.porTurno;
  if (pt && !pt.cura) return 'malo';
  const mods = x.modificadores ?? [];
  if (mods.some((m) => m.objetivo === 'desventaja' || (typeof m.valor === 'number' && m.valor < 0 && !m.fijar) || /^-/.test(m.dado ?? ''))) return 'malo';
  if (pt?.cura || mods.some((m) => m.objetivo === 'ventaja' || (typeof m.valor === 'number' && m.valor > 0) || !!m.dado || m.objetivo === 'caBase')) return 'bueno';
  return 'neutro';
}

/** Quién puede ser objetivo de un conjuro o un rasgo, y de qué lado está (para la ventana de elegir objetivos). */
export interface Candidato { id: string; afiliacion: Afiliacion; esPersonaje: boolean }

/**
 * Los posibles objetivos de lo que lanza un personaje: toda la party y las criaturas que están en el combate o tienen su
 * ficha en la escena de quien lanza. A un jugador no le salen las escondidas (ni las de una escena preparada). Primero
 * los aliados (la party y las amistosas), luego los neutrales y al final los enemigos; cada grupo, por nombre.
 */
export function candidatosObjetivo(e: Estado, lanzadorId: string, esDm: boolean): Candidato[] {
  const escenaId = escenaDe(e, lanzadorId)?.id;
  const ids = new Set<string>();
  for (const p of e.encuentro?.orden ?? []) if (p.tipo === 'criatura') ids.add(p.id);
  for (const f of fichasVivas(e, escenaId)) if (!e.personajes.some((p) => p.id === f.actorId) && (esDm || fichaALaVista(e, f))) ids.add(f.actorId);
  const criaturas = (e.instancias ?? []).filter((i) => ids.has(i.id) && (esDm || !i.oculta));
  const rango: Record<Afiliacion, number> = { party: 0, aliado: 1, neutral: 2, enemigo: 3 };
  return [
    ...e.personajes.map((p) => ({ id: p.id, afiliacion: 'party' as const, esPersonaje: true, nombre: p.nombre })),
    ...criaturas.map((i) => ({ id: i.id, afiliacion: afiliacionDe(e, i.id), esPersonaje: false, nombre: i.nombre })),
  ].sort((a, b) => rango[a.afiliacion] - rango[b.afiliacion] || (a.esPersonaje === b.esPersonaje ? 0 : a.esPersonaje ? -1 : 1) || a.nombre.localeCompare(b.nombre, 'es'))
    .map(({ nombre: _n, ...c }) => c);
}
