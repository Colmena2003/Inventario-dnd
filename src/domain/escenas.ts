// Las escenas del tablero (B1, docs/vtt/ANALISIS.md): cada una es un mapa con su cuadrícula y, más adelante, sus fichas,
// niebla, muros y dibujos. El Máster las prepara en carpetas y en orden; una escena «preparada» solo la ve él (el
// servidor no se la manda a los jugadores: acceso 'ninguno' en supabase/16-escenas.sql). La escena activa del grupo
// es la que ven todos; el Máster puede llevar a un jugador a otra (`jugadores`).
//
// Se guardan en su tabla, e_escenas, y la escena activa en la fila `mesa` de e_party (domain/tablas.ts). Las acciones
// que las cambian, en accionesMesa.ts. Puro.

import type { Documento, Estado } from './tipos';
import type { FiguraMesa } from './figuras';
import type { Niebla } from './niebla';
import type { Muro } from './muros';
import type { Ambiente, LuzEscena } from './vision';

/** Cómo funciona la visión de una escena. */
export interface AjustesVision {
  /** La luz de la escena sin contar las luces; sin ella, de día. */
  ambiente?: Ambiente;
  /** Cada jugador ve también lo que ven las fichas de los demás personajes (la visión compartida del grupo). */
  compartida?: true;
  /** Cuántas veces ha borrado el Máster lo explorado: cada navegador olvida lo que recordaba de otra vuelta. */
  reinicio?: number;
}

/** Lo que cambia de la visión al editar una escena: lo que no se da se queda; `compartida: false` la apaga. */
export interface CambiosVision { ambiente?: Ambiente; compartida?: boolean; reinicio?: number }

export interface Escena {
  id: string;
  nombre: string;
  /** «Cripta», «Capítulo 2»… Sin carpeta, va suelta arriba. */
  carpeta?: string;
  /** El mapa de fondo: un recurso de tipo mapa de la biblioteca de recursos (un documento con `recurso`). */
  mapaId?: string;
  /** Lista para jugar: los jugadores la ven. Sin ella, está preparada y solo la ve el Máster. */
  visible?: true;
  /**
   * La escena principal de la campaña: la que ven los jugadores cuando no están en ninguna otra y adonde vuelven al
   * retirarlos de un mapa. Hay una siempre (`conPrincipal`), está siempre a la vista y no se puede borrar.
   */
  principal?: true;
  /** Cómo se dibuja la cuadrícula (M-1c). Lo que falte, de `cuadriculaDe`. */
  cuadricula?: Cuadricula;
  /** Terreno difícil que ha pintado el Máster (M-3): cuesta el doble moverse por él. */
  dificil?: ZonaDificil[];
  /** La niebla que pinta el Máster (M-5, niebla.ts): tapa en pantalla a los jugadores. Sin ella, nada tapado. */
  niebla?: Niebla;
  /** Las figuras de color que dibuja el Máster (B7, figuras.ts), en orden: la última, encima. */
  figuras?: FiguraMesa[];
  /** Muros y puertas (M-7, muros.ts): paran el paso de los jugadores y, con la visión encendida, la vista y la luz. */
  muros?: Muro[];
  /** Las puertas abiertas (sus ids). Aparte de los muros para que un jugador abra una sin tocarlos. */
  abiertas?: string[];
  /** Las luces que ha puesto el Máster (vision.ts). */
  luces?: LuzEscena[];
  /** La visión dinámica (M-7): con ella, cada jugador ve lo que ven sus fichas. Sin ella, se ve todo (salvo la niebla). */
  vision?: AjustesVision;
  /** Le da el sol de lleno (sol.ts): los ataques de quien es sensible a él van con desventaja. */
  sol?: true;
  /** Con sol, las casillas que quedan a la sombra (bajo un techo, un árbol): sol.ts. */
  sombra?: ZonaDificil[];
  /** No es una escena: es un encuentro preparado del Máster, que comparte su tabla (encuentrosPreparados.ts). */
  encuentro?: import('./encuentrosPreparados').DatosEncuentro;
  /** El momento que está puesto (momentos.ts), si la escena tiene varios. */
  momento?: string;
  /** No es una escena: es un momento de esa otra, guardado mientras no está puesto (momentos.ts). */
  momentoDe?: string;
  /** Un momento que la party ya ha visto: su mapa deja de ser secreto. */
  estrenado?: true;
  creada: number;
  actualizada: number;
}

/** Un rectángulo de terreno difícil, en casillas desde el origen de la cuadrícula. */
export interface ZonaDificil { x: number; y: number; ancho: number; alto: number }

/** La cuadrícula de una escena: casillas de 5 pies de `px` píxeles del mapa, movidas `dx`, `dy`. */
export interface Cuadricula {
  px?: number;
  dx?: number;
  dy?: number;
  /** Grosor de la línea en píxeles de pantalla. */
  grosor?: 1 | 2 | 3;
  /** De 0 a 1. */
  opacidad?: number;
  /** Uno de los colores de siempre (las escenas de antes) o cualquiera en «#rrggbb». */
  color?: ColorCuadricula | string;
  /** El fondo del tablero, «#rrggbb»: lo que queda fuera del mapa o alrededor. Sin él, el paño oscuro de siempre. */
  fondo?: string;
  /**
   * El lienzo, en casillas enteras (así las casillas siguen cuadradas). Sin ellas, lo que mida el mapa o, sin mapa,
   * 40 × 30. El mapa no se estira: va arriba a la izquierda, a su tamaño, y lo que sobre es fondo.
   */
  ancho?: number;
  alto?: number;
}

export type ColorCuadricula = 'negro' | 'laton' | 'blanco' | 'rojo';
export const COLORES_CUADRICULA: Record<ColorCuadricula, number> = { negro: 0x0b0907, laton: 0xc8a85e, blanco: 0xe8dfcc, rojo: 0x7a2e22 };
/** El paño del tablero vacío: el fondo cuando la escena no elige otro. */
export const FONDO_DEFECTO = '#1b1611';
/** El lienzo sin mapa: 40 × 30 casillas (200 × 150 pies). */
export const CASILLAS_DEFECTO = { ancho: 40, alto: 30 } as const;
export const CASILLAS_MIN = 1;
export const CASILLAS_MAX = 300;

const RE_HEX = /^#[0-9a-f]{6}$/i;
/** «#RRGGBB» o «#rgb» en minúsculas y con seis cifras; null si no es un color. */
export function normalizarHex(c: string): string | null {
  const t = c.trim().toLowerCase();
  const corto = /^#?([0-9a-f])([0-9a-f])([0-9a-f])$/.exec(t);
  if (corto) return `#${corto[1]}${corto[1]}${corto[2]}${corto[2]}${corto[3]}${corto[3]}`;
  const largo = /^#?([0-9a-f]{6})$/.exec(t);
  return largo ? `#${largo[1]}` : null;
}
/** El color de la cuadrícula en «#rrggbb» (los de siempre, por su nombre). */
export function colorHex(c: ColorCuadricula | string): string {
  if (c in COLORES_CUADRICULA) return `#${COLORES_CUADRICULA[c as ColorCuadricula].toString(16).padStart(6, '0')}`;
  return normalizarHex(c) ?? '#0b0907';
}
export const hexANumero = (h: string): number => Number.parseInt(h.slice(1), 16);
/** De «#rrggbb» a sus tres valores de 0 a 255, y al revés. */
export const hexARgb = (h: string): [number, number, number] => [0, 2, 4].map((i) => Number.parseInt(h.slice(1 + i, 3 + i), 16)) as [number, number, number];
export const rgbAHex = (r: number, g: number, b: number): string =>
  `#${[r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v) || 0)).toString(16).padStart(2, '0')).join('')}`;

/** Lo que mide una casilla de 5 pies si ni la escena ni su mapa dicen otra cosa (la cuadrícula de siempre). */
export const PX_CASILLA_DEFECTO = 70;
export const PX_CASILLA_MIN = 10;
export const PX_CASILLA_MAX = 400;

/** Qué escena ve cada uno (la fila `mesa` de e_party). */
export interface MesaEscenas {
  /** La escena del grupo. */
  activa?: string;
  /** Los jugadores que el Máster ha llevado a otra escena: id del personaje → id de la escena. */
  jugadores?: Record<string, string>;
  /** El Máster ha parado el movimiento: los jugadores no mueven sus fichas (fichas.ts). */
  pausa?: true;
}

/** Lo que el Máster puede cambiar de una escena. La cuadrícula, campo a campo; null vuelve a lo de siempre. */
export type CambiosEscena = Partial<Pick<Escena, 'nombre' | 'carpeta' | 'mapaId'>> & {
  visible?: boolean; cuadricula?: CambiosCuadricula; dificil?: ZonaDificil[] | null;
  /** Enciende la visión con estos ajustes (los que se pasen; el resto, como estaban); null la apaga. */
  vision?: CambiosVision | null;
  sol?: boolean;
  sombra?: ZonaDificil[] | null;
};

/** Por qué no valen estos ajustes de visión (null si valen). */
export function motivoVision(v: CambiosVision | null | undefined): string | null {
  if (v == null) return null;
  if (typeof v !== 'object') return 'Esos ajustes de visión no son válidos';
  if (v.ambiente !== undefined && !['dia', 'penumbra', 'oscuridad', 'reloj'].includes(v.ambiente)) return 'Esa luz de escena no existe';
  if (v.compartida !== undefined && typeof v.compartida !== 'boolean') return 'Esos ajustes de visión no son válidos';
  if (v.reinicio !== undefined && !(Number.isInteger(v.reinicio) && v.reinicio >= 0 && v.reinicio < 1e9)) return 'Esos ajustes de visión no son válidos';
  return null;
}

/** Trozos de terreno difícil que aguanta una escena. */
export const DIFICIL_MAX = 2000;

/** Por qué no vale un terreno difícil (null si vale). */
export function motivoDificil(z: ZonaDificil[] | null | undefined, que = 'terreno difícil'): string | null {
  if (!z) return null;
  if (!Array.isArray(z) || z.length > DIFICIL_MAX) return `Como mucho ${DIFICIL_MAX} trozos de ${que}`;
  const ok = (n: unknown, min: number) => typeof n === 'number' && Number.isFinite(n) && n >= min && n <= 1000 && Number.isInteger(n * 2);
  return z.every((x) => x && ok(x.x, -1000) && ok(x.y, -1000) && ok(x.ancho, 0.5) && ok(x.alto, 0.5)) ? null : `Eso no es ${que} que valga`;
}
export type CambiosCuadricula = { [K in keyof Cuadricula]?: Cuadricula[K] | null };

export const NOMBRE_ESCENA_MAX = 80;
export const CARPETA_MAX = 40;

const SIN_ESCENAS: Escena[] = [];
/** Las filas que comparten tabla con las escenas y no lo son. */
const aparte = (x: Escena) => !!x.encuentro || !!x.momentoDe;
const SOLO_ESCENAS = new WeakMap<Escena[], Escena[]>();
/** Las escenas, sin los encuentros preparados ni los momentos guardados, que van en su misma lista. La misma lista mientras no cambie. */
export function escenasDe(e: Estado): Escena[] {
  const todas = e.escenas ?? SIN_ESCENAS;
  if (!todas.some(aparte)) return todas;
  let r = SOLO_ESCENAS.get(todas);
  if (!r) SOLO_ESCENAS.set(todas, r = todas.filter((x) => !aparte(x)));
  return r;
}
export const escena = (e: Estado, id: string | null | undefined): Escena | undefined => (id ? escenasDe(e).find((x) => x.id === id) : undefined);

/**
 * La escena que ve un personaje: a la que le ha llevado el Máster o, si no, la del grupo. Para el Máster (sin
 * personaje), la del grupo. Undefined si no hay ninguna (o ya no existe).
 */
export function escenaDe(e: Estado, personajeId?: string | null): Escena | undefined {
  const m = e.mesa ?? {};
  const propia = personajeId ? m.jugadores?.[personajeId] : undefined;
  return escena(e, propia) ?? escena(e, m.activa) ?? principalDe(e);
}

/**
 * La escena que ve un espectador: siempre la que tiene más personajes en ese momento (la dueña, 2026-12-01). Si hay
 * empate, la del grupo; si no está entre las empatadas, la primera de la lista. Solo cuentan las escenas a la vista.
 */
export function escenaDelEspectador(e: Estado): Escena | undefined {
  const grupo = escenaDe(e);
  const cuantos = new Map<string, number>();
  for (const p of e.personajes) {
    const x = escenaDe(e, p.id);
    if (x?.visible) cuantos.set(x.id, (cuantos.get(x.id) ?? 0) + 1);
  }
  if (!cuantos.size) return grupo;
  const max = Math.max(...cuantos.values());
  const empatadas = escenasDe(e).filter((x) => cuantos.get(x.id) === max);
  return empatadas.find((x) => x.id === grupo?.id) ?? empatadas[0] ?? grupo;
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
    const c = x.principal ? '' : (x.carpeta ?? '');
    if (!grupos.has(c)) grupos.set(c, []);
    grupos.get(c)!.push(x);
  }
  // La principal, siempre la primera de todas
  const sueltas = grupos.get('')?.sort((x, y) => Number(!!y.principal) - Number(!!x.principal));
  grupos.delete('');
  return [...(sueltas ? [{ carpeta: '', escenas: sueltas }] : []), ...[...grupos].map(([carpeta, escenas]) => ({ carpeta, escenas }))];
}

/** Las carpetas plegadas que recuerda el navegador (una lista de nombres); si falta o está roto, ninguna. */
export function leerPlegadas(texto: string | null | undefined): Set<string> {
  try {
    const v: unknown = texto ? JSON.parse(texto) : [];
    return new Set(Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
  } catch {
    return new Set();
  }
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
  const { carpeta: _c, mapaId: _m, visible: _v, cuadricula: _g, dificil: _d, vision: _vi, sol: _s, sombra: _so, ...base } = x;
  const dificil = c.dificil !== undefined ? c.dificil : x.dificil;
  const sombra = c.sombra !== undefined ? c.sombra : x.sombra;
  const vision = c.vision === null ? undefined : c.vision !== undefined ? limpiarVision({ ...x.vision, ...c.vision }) : x.vision;
  const carpeta = c.carpeta !== undefined ? c.carpeta.trim() : x.carpeta;
  const mapaId = c.mapaId !== undefined ? c.mapaId : x.mapaId;
  const visible = c.visible !== undefined ? c.visible : !!x.visible;
  const cuadricula = c.cuadricula ? limpiarCuadricula({ ...x.cuadricula, ...c.cuadricula }) : x.cuadricula;
  return {
    ...base,
    ...(c.nombre !== undefined ? { nombre: c.nombre.trim() } : {}),
    ...(carpeta ? { carpeta } : {}),
    ...(mapaId ? { mapaId } : {}),
    ...(visible ? { visible: true as const } : {}),
    ...(cuadricula && Object.keys(cuadricula).length ? { cuadricula } : {}),
    ...(dificil?.length ? { dificil } : {}),
    ...(vision ? { vision } : {}),
    ...((c.sol ?? x.sol) ? { sol: true as const } : {}),
    ...(sombra?.length ? { sombra } : {}),
    actualizada: ahora,
  };
}

/**
 * Encender la visión de una escena ya con su luz (D-1, decidido por la dueña el 2026-12-26): el Máster elige antes la luz
 * y todo va en una sola acción. Encenderla primero a pleno día y bajar la luz después dejaba a las jugadoras, en ese
 * segundo, explorando el mapa entero.
 */
export const encenderVision = (ambiente: Ambiente): CambiosEscena => ({ vision: { ambiente } });

/** Sin campos vacíos: la luz «de día» es la de siempre y no se guarda. Encendida sin nada más, `{}`. */
function limpiarVision(v: CambiosVision): AjustesVision {
  return { ...(v.ambiente && v.ambiente !== 'dia' ? { ambiente: v.ambiente } : {}), ...(v.compartida ? { compartida: true as const } : {}), ...(v.reinicio ? { reinicio: v.reinicio } : {}) };
}

// ── Cuadrícula (M-1c) ─────────────────────────────────────────────

/** Por qué no vale esta cuadrícula (null si vale). */
export function motivoCuadricula(g: CambiosCuadricula | undefined): string | null {
  if (!g) return null;
  if (g.px != null && !(g.px >= PX_CASILLA_MIN && g.px <= PX_CASILLA_MAX)) return `Una casilla tiene que medir entre ${PX_CASILLA_MIN} y ${PX_CASILLA_MAX} píxeles`;
  if (g.grosor != null && ![1, 2, 3].includes(g.grosor)) return 'El grosor de la cuadrícula va de 1 a 3';
  if (g.opacidad != null && !(g.opacidad >= 0 && g.opacidad <= 1)) return 'La opacidad va de 0 a 1';
  if (g.color != null && !(g.color in COLORES_CUADRICULA) && !RE_HEX.test(g.color)) return 'Ese color de cuadrícula no existe';
  if (g.fondo != null && !RE_HEX.test(g.fondo)) return 'Ese color de fondo no existe';
  for (const k of ['ancho', 'alto'] as const) {
    const v = g[k];
    if (v != null && !(Number.isInteger(v) && v >= CASILLAS_MIN && v <= CASILLAS_MAX)) return `El lienzo tiene que medir entre ${CASILLAS_MIN} y ${CASILLAS_MAX} casillas enteras`;
  }
  for (const k of ['dx', 'dy'] as const) if (g[k] != null && !Number.isFinite(g[k])) return 'El desplazamiento de la cuadrícula no es un número';
  return null;
}

/** Sin campos vacíos y con el desplazamiento dentro de una casilla (mover 70 px una cuadrícula de 70 es no moverla). */
function limpiarCuadricula(g: CambiosCuadricula): Cuadricula {
  const r: Cuadricula = {};
  if (g.px != null) r.px = Math.round(g.px * 100) / 100;
  const px = r.px;
  for (const k of ['dx', 'dy'] as const) {
    const v = g[k];
    if (v == null) continue;
    const m = px ? ((v % px) + px) % px : v;
    if (Math.abs(m) > 1e-9) r[k] = Math.round(m * 100) / 100;
  }
  if (g.grosor != null) r.grosor = g.grosor;
  if (g.opacidad != null) r.opacidad = Math.round(g.opacidad * 100) / 100;
  if (g.color != null) r.color = g.color in COLORES_CUADRICULA ? g.color : (normalizarHex(g.color) ?? g.color);
  if (g.fondo != null) r.fondo = normalizarHex(g.fondo) ?? g.fondo;
  if (g.ancho != null) r.ancho = g.ancho;
  if (g.alto != null) r.alto = g.alto;
  return r;
}

/** La cuadrícula ya resuelta (sin el lienzo ni el fondo: esos, en `tableroDe`). */
export type CuadriculaResuelta = Required<Pick<Cuadricula, 'px' | 'dx' | 'dy' | 'grosor' | 'opacidad' | 'color'>>;

/** La cuadrícula entera de una escena: la suya, la medida del mapa (Recursos) o la de siempre. */
export function cuadriculaDe(x: Escena | undefined, mapa?: Pick<Documento, 'recurso'>): CuadriculaResuelta {
  const g = x?.cuadricula ?? {};
  const conMapa = !!mapa?.recurso;
  return {
    px: g.px ?? mapa?.recurso?.pxCasilla ?? PX_CASILLA_DEFECTO,
    dx: g.dx ?? 0,
    dy: g.dy ?? 0,
    grosor: g.grosor ?? 1,
    // Sobre un mapa, oscura y algo marcada; sobre el tablero vacío, de latón y suave
    opacidad: g.opacidad ?? (conMapa ? 0.45 : 0.16),
    color: g.color ?? (conMapa ? 'negro' : 'laton'),
  };
}

/** El tablero de una escena: cuánto mide (en casillas y en píxeles), su fondo y si eligió el tamaño o sale del mapa. */
export interface TableroResuelto {
  casillas: { ancho: number; alto: number };
  ancho: number;
  alto: number;
  fondo: string;
  /** El Máster ha puesto el tamaño a mano (si no, sale del mapa o de los 40 × 30 de siempre). */
  aMano: boolean;
  /** El mapa no cabe entero en el lienzo elegido: se corta por la derecha o por abajo. */
  mapaCortado: boolean;
}

export function tableroDe(x: Escena | undefined, mapa?: Pick<Documento, 'recurso'>): TableroResuelto {
  const g = x?.cuadricula ?? {};
  const px = cuadriculaDe(x, mapa).px;
  const r = mapa?.recurso;
  const deMapa = r && r.ancho > 0 && r.alto > 0 ? { ancho: r.ancho / px, alto: r.alto / px } : null;
  // Sin tamaño a mano, el del mapa (en píxeles exactos) o el de siempre
  const casillas = {
    ancho: g.ancho ?? (deMapa ? Math.round(deMapa.ancho * 100) / 100 : CASILLAS_DEFECTO.ancho),
    alto: g.alto ?? (deMapa ? Math.round(deMapa.alto * 100) / 100 : CASILLAS_DEFECTO.alto),
  };
  const ancho = g.ancho != null ? g.ancho * px : r && deMapa ? r.ancho : casillas.ancho * px;
  const alto = g.alto != null ? g.alto * px : r && deMapa ? r.alto : casillas.alto * px;
  return {
    casillas, ancho, alto, fondo: g.fondo ?? FONDO_DEFECTO, aMano: g.ancho != null || g.alto != null,
    mapaCortado: !!(r && deMapa && (r.ancho > ancho + 0.5 || r.alto > alto + 0.5)),
  };
}

// ── La escena principal ───────────────────────────────────────────

export const NOMBRE_PRINCIPAL = 'Escena principal';
/** Su id es siempre este: así nunca hay dos. */
export const ID_PRINCIPAL = 'principal';
export const principalDe = (e: Estado): Escena | undefined => escenasDe(e).find((x) => x.principal);

/**
 * La escena que ve cada uno cuando el Máster no le ha llevado a otra: la del grupo y, si no hay, la principal.
 */
export const escenaDelGrupo = (e: Estado): Escena | undefined => escena(e, e.mesa?.activa) ?? principalDe(e);

/**
 * «Alinear con el mapa»: el Máster marca, en píxeles del mapa, un rectángulo sobre una casilla del propio dibujo. Sale
 * el tamaño de la casilla (la media de los dos lados: nadie marca un cuadrado perfecto) y el desplazamiento para que
 * una línea pase por su esquina.
 */
export function alinearCon(r: { x: number; y: number; ancho: number; alto: number }): Pick<Cuadricula, 'px' | 'dx' | 'dy'> | null {
  const ancho = Math.abs(r.ancho), alto = Math.abs(r.alto);
  const x = r.ancho < 0 ? r.x + r.ancho : r.x, y = r.alto < 0 ? r.y + r.alto : r.y;
  const px = Math.round(((ancho + alto) / 2) * 100) / 100;
  if (!(px >= PX_CASILLA_MIN && px <= PX_CASILLA_MAX)) return null;
  const mod = (v: number) => Math.round((((v % px) + px) % px) * 100) / 100;
  return { px, dx: mod(x), dy: mod(y) };
}

/** La mesa sin referencias a escenas que ya no existen (al borrar una). */
export function limpiarMesa(m: MesaEscenas | undefined, quedan: Set<string>): MesaEscenas | undefined {
  if (!m) return m;
  const jugadores = Object.fromEntries(Object.entries(m.jugadores ?? {}).filter(([, id]) => quedan.has(id)));
  const activa = m.activa && quedan.has(m.activa) ? m.activa : undefined;
  const r: MesaEscenas = { ...(activa ? { activa } : {}), ...(Object.keys(jugadores).length ? { jugadores } : {}), ...(m.pausa ? { pausa: true as const } : {}) };
  return Object.keys(r).length ? r : undefined;
}
