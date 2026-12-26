// Los momentos de una escena: el mismo sitio en varios estados (el puente entero y el puente caído, la sala antes y después
// del incendio), que el Máster cambia con un clic en plena partida. Cada momento tiene su imagen, su cuadrícula, sus muros,
// sus luces, su terreno, sus figuras y su luz de escena; las fichas, la niebla, lo explorado y las puertas que ya se han
// abierto son de la escena y no cambian. Un objeto del mapa puede salir en todos o solo en algunos (`Ficha.pieza.momentos`).
//
// El que está puesto vive en la propia escena, como siempre: el resto de la app no sabe que hay momentos. Los demás, cada
// uno en una fila de e_escenas con `momentoDe`, como los encuentros preparados: nunca a la vista, así que el servidor no se la
// manda a los jugadores. Cambiar es guardar lo que hay en la fila del que se va y poner en la escena lo del que entra.
//
// El mapa de un momento que la party aún no ha visto tampoco le llega (`mapasSinEstrenar`, que mira tablas.ts): los mapas de
// Recursos son de todos, y ver «puente caído» en la lista lo destriparía. Las acciones, en accionesMesa.ts. Puro.

import { cuadriculaDe, escena, NOMBRE_ESCENA_MAX, PX_CASILLA_MAX, PX_CASILLA_MIN, type Cuadricula, type Escena } from './escenas';
import { fichasDe, type Ficha } from './fichas';
import { limpiarAbiertas } from './muros';
import type { Documento, Estado } from './tipos';

/** La fila de un momento. La del que está puesto guarda su nombre y su orden; lo demás de ella está sin poner al día. */
export type Momento = Escena & { momentoDe: string };

export const MOMENTOS_MAX = 20;
export const NOMBRE_INICIAL = 'Al principio';
/** Lo que cambia la proporción de la imagen de un momento a otro sin que se note (lo que se come un redondeo). */
const PROPORCION = 0.02;

const esMomento = (x: Escena): x is Momento => !!x.momentoDe;
export const momentosTodos = (e: Pick<Estado, 'escenas'>): Momento[] => (e.escenas ?? []).filter(esMomento);
export const momentosDe = (e: Pick<Estado, 'escenas'>, escenaId: string | undefined): Momento[] =>
  (escenaId ? momentosTodos(e).filter((x) => x.momentoDe === escenaId) : []);
export const momento = (e: Pick<Estado, 'escenas'>, id: string | null | undefined): Momento | undefined => (id ? momentosTodos(e).find((x) => x.id === id) : undefined);

/** La escena o el momento con ese id: lo que se mira y se pinta cuando el Máster prepara uno. */
export const escenaOMomentoDe = (e: Estado, id: string | null | undefined): Escena | undefined => momento(e, id) ?? escena(e, id);

/** Lo que es de cada momento, de una escena o de la fila de otro. */
function contenido(x: Escena): Partial<Escena> {
  const { mapaId, cuadricula, muros, abiertas, luces, dificil, sombra, sol, figuras, vision } = x;
  return Object.fromEntries(Object.entries({ mapaId, cuadricula, muros, abiertas, luces, dificil, sombra, sol, figuras, vision }).filter(([, v]) => v !== undefined));
}
function sinContenido(x: Escena): Escena {
  const { mapaId: _1, cuadricula: _2, muros: _3, abiertas: _4, luces: _5, dificil: _6, sombra: _7, sol: _8, figuras: _9, vision: _10, ...resto } = x;
  return resto;
}

/** La fila con lo que hay ahora en la escena. */
export const guardarEn = (fila: Momento, x: Escena, fecha: number): Momento => ({ ...sinContenido(fila), ...contenido(x), actualizada: fecha } as Momento);

/** La escena con lo de ese momento puesto. */
export function ponerMomento(x: Escena, fila: Momento, fecha: number): Escena {
  const muros = fila.muros ?? [];
  // Una puerta que está en los dos sigue como la dejaron; las que solo tiene el que entra, como las preparó el Máster
  const ya = new Set((x.muros ?? []).map((m) => m.id));
  const abiertas = limpiarAbiertas([...(x.abiertas ?? []), ...(fila.abiertas ?? []).filter((id) => !ya.has(id))], muros);
  const { abiertas: _a, vision, ...resto } = contenido(fila);
  // De la visión, el momento trae si la hay y su luz; compartirla con el grupo y las veces que se ha borrado lo explorado, no
  const deEscena = x.vision ?? vision;
  const reinicio = Math.max(x.vision?.reinicio ?? 0, vision?.reinicio ?? 0);
  return {
    ...sinContenido(x), ...resto,
    ...(abiertas.length ? { abiertas } : {}),
    ...(vision ? { vision: { ...(vision.ambiente ? { ambiente: vision.ambiente } : {}), ...(deEscena?.compartida ? { compartida: true as const } : {}), ...(reinicio ? { reinicio } : {}) } } : {}),
    momento: fila.id, actualizada: fecha,
  };
}

/** Lo que se enseña de cada momento: el que está puesto, con lo que hay ahora en la escena. */
export interface MomentoVisto { id: string; nombre: string; puesto: boolean; mapaId?: string }
export const momentosVistos = (e: Pick<Estado, 'escenas'>, x: Escena | undefined): MomentoVisto[] =>
  (x ? momentosDe(e, x.id).map((m) => { const puesto = m.id === x.momento, mapaId = puesto ? x.mapaId : m.mapaId; return { id: m.id, nombre: m.nombre, puesto, ...(mapaId ? { mapaId } : {}) }; }) : []);

type Mapa = Pick<Documento, 'recurso'> | undefined;

/** Si dos imágenes son del mismo sitio por su forma: la misma proporción, aunque una tenga más resolución. */
export function mismaProporcion(a: Mapa, b: Mapa): boolean {
  const p = (d: Mapa) => (d?.recurso && d.recurso.ancho > 0 && d.recurso.alto > 0 ? d.recurso.ancho / d.recurso.alto : null);
  const x = p(a), y = p(b);
  return !!x && !!y && Math.abs(x / y - 1) <= PROPORCION;
}

/**
 * La cuadrícula al cambiar la imagen de `antes` por la de `ahora`, para que cada casilla caiga en el mismo sitio del dibujo:
 * si es la misma vista con otra resolución, se escala; si no se parecen (o no había imagen), la medida que traiga la nueva.
 */
export function cuadriculaPara(x: Escena, antes: Mapa, ahora: Mapa): Cuadricula | undefined {
  const { px: _p, dx: _x, dy: _y, ...estilo } = x.cuadricula ?? {};
  const vacia = (g: Cuadricula) => (Object.keys(g).length ? g : undefined);
  if (!ahora?.recurso || !antes?.recurso || !mismaProporcion(antes, ahora)) return vacia(estilo);
  const k = ahora.recurso.ancho / antes.recurso.ancho, de = cuadriculaDe(x, antes);
  const r = (n: number) => Math.round(n * k * 100) / 100;
  const px = r(de.px);
  if (px < PX_CASILLA_MIN || px > PX_CASILLA_MAX) return vacia(estilo);
  return { ...estilo, px, ...(de.dx ? { dx: r(de.dx) } : {}), ...(de.dy ? { dy: r(de.dy) } : {}) };
}

/** La escena (o el momento) con otra imagen, y todo lo demás en su casilla. */
export function conImagen(x: Escena, mapaId: string | undefined, mapaDe: (id: string | undefined) => Mapa): Escena {
  if ((mapaId || undefined) === x.mapaId) return x;
  const cuadricula = cuadriculaPara(x, mapaDe(x.mapaId), mapaDe(mapaId || undefined));
  const { mapaId: _m, cuadricula: _c, ...resto } = x;
  return { ...resto, ...(mapaId ? { mapaId } : {}), ...(cuadricula ? { cuadricula } : {}) };
}

/** Un momento guardado al que se le cambia la imagen: la nueva no la ha visto nadie, aunque él ya se enseñara. */
export function sinEstrenar(x: Escena): Escena {
  const { estrenado: _e, ...resto } = x;
  return resto;
}

export function motivoNombreMomento(nombre: string): string | null {
  if (!nombre.trim()) return 'Ponle un nombre al momento';
  return nombre.trim().length > NOMBRE_ESCENA_MAX ? `El nombre, como mucho de ${NOMBRE_ESCENA_MAX} letras` : null;
}

// ── Los objetos del mapa ──────────────────────────────────────────

/** Si ese objeto sale en ese momento (sin lista, en todos). `momentoId`, el que se mira: el puesto o el que se prepara. */
export const saleEn = (f: Pick<Ficha, 'pieza'>, momentoId: string | undefined): boolean =>
  !f.pieza?.momentos || (!!momentoId && f.pieza.momentos.includes(momentoId));

/** Al sacar un momento de copia de otro: los objetos que solo salían en aquel, también en el nuevo. */
export const fichasConCopia = (e: Estado, deId: string, nuevoId: string): Ficha[] => fichasDe(e).map((f) =>
  (f.pieza?.momentos?.includes(deId) ? { ...f, pieza: { ...f.pieza, momentos: [...f.pieza.momentos, nuevoId] } } : f));

/** Los objetos sin ese momento: el que solo salía en él se va; si ya no quedan momentos (`ultimo`), los demás salen siempre. */
export function fichasSinMomento(e: Estado, momentoId: string, ultimo: boolean): Ficha[] {
  return fichasDe(e).flatMap((f) => {
    const l = f.pieza?.momentos;
    if (!l?.includes(momentoId) && !(ultimo && l && momento(e, momentoId)?.momentoDe === f.escenaId)) return [f];
    const momentos = l!.filter((id) => id !== momentoId);
    if (!momentos.length) return [];
    const { momentos: _m, ...pieza } = f.pieza!;
    return [{ ...f, pieza: ultimo ? pieza : { ...pieza, momentos } }];
  });
}

// ── Lo que no puede llegar antes de tiempo ────────────────────────

/**
 * Los mapas que solo están en momentos que la party no ha visto: su fila va con acceso «ninguno» hasta que se enseñen. En
 * cuanto una escena los lleva puestos (o los llevó a la vista de todos), son de todos, como los demás mapas.
 */
export function mapasSinEstrenar(e: Pick<Estado, 'escenas'>): ReadonlySet<string> {
  const filas = momentosTodos(e);
  if (!filas.length) return new Set();
  const puesto = new Map((e.escenas ?? []).filter((x) => !x.momentoDe && !x.encuentro).map((x) => [x.id, x]));
  const vistos = new Set<string | undefined>([...puesto.values()].map((x) => x.mapaId));
  // La fila del puesto no cuenta: lo suyo está en la escena
  const demas = filas.filter((m) => puesto.get(m.momentoDe)?.momento !== m.id);
  for (const m of demas) if (m.estrenado) vistos.add(m.mapaId);
  return new Set(demas.flatMap((m) => (m.mapaId && !vistos.has(m.mapaId) ? [m.mapaId] : [])));
}
