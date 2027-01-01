// El estado partido en tablas (docs/vtt/ANALISIS.md, A1.5). En el servidor cada campaña ya no es una fila con todo,
// sino filas sueltas por tipo, cada una con su versión (supabase/08-tablas.sql):
//   party (ajustes y reglas; tesoro y su historial; el encuentro: iniciativa y turnos), personajes, objetos, biblioteca, bestiario, registro, peticiones,
//   récords, movimientos, instancias (las criaturas en combate; supabase/09-instancias.sql) y documentos (el diario;
//   supabase/11-documentos.sql).
// Aquí está cómo se reparte el Estado en filas (`repartir`), cómo se vuelve a juntar (`juntar`) y qué filas cambia una
// acción (`diferencias`): solo esas viajan al servidor, campo a campo. Algunas columnas dicen quién puede leer la fila
// (acceso.ts): `s`, el personaje para el que es secreta; `para` y `quien` en los mensajes; `acceso` en el bestiario y en
// las criaturas en combate (una oculta es «ninguno»).

import type { Encuentro, Estado, Party } from './tipos';
import { PETICIONES_MAX } from './peticiones';
import { privadaPara, REGISTRO_MAX } from './registro';
import { bolsasDe, cofreALaVista, columnasFicha, columnasObjeto, completarObjeto, conSitio, escenasALaVista } from './visibilidad';
import { columnasDocumento } from './diario';
import { mapasSinEstrenar, saleEn } from './momentos';
import { columnasConocido } from './conocidos';
import { columnasTienda, columnasTrato } from './tiendas';
import { HISTORIAL_MAX } from './reglas';
import { igualDatos } from './igual';

export type NombreTabla = 'party' | 'personajes' | 'objetos' | 'biblioteca' | 'bestiario' | 'registro' | 'peticiones' | 'records' | 'movimientos' | 'instancias' | 'documentos' | 'escenas' | 'fichas' | 'atlas' | 'conocidos' | 'tiendas' | 'tratos' | 'investigacion' | 'cofres';

export const TABLAS: NombreTabla[] = ['party', 'personajes', 'objetos', 'biblioteca', 'bestiario', 'registro', 'peticiones', 'records', 'movimientos', 'instancias', 'documentos', 'escenas', 'fichas', 'atlas', 'conocidos', 'tiendas', 'tratos', 'investigacion', 'cofres'];

/** Historiales: se añade y se recortan solos al leerlos; nadie borra una entrada al anotar otra. */
const HISTORIALES: Partial<Record<NombreTabla, number>> = { registro: REGISTRO_MAX, peticiones: PETICIONES_MAX, movimientos: HISTORIAL_MAX };
/** Listas con orden propio (el de la pantalla): cada fila guarda su puesto `o`. */
const CON_ORDEN = new Set<NombreTabla>(['personajes', 'objetos', 'biblioteca', 'bestiario', 'instancias', 'documentos', 'escenas', 'fichas', 'atlas', 'conocidos', 'tiendas', 'tratos', 'investigacion', 'cofres']);

export interface Fila {
  t: NombreTabla;
  id: string;
  /** Los datos de la fila (un personaje, un objeto…), tal como están en el Estado. */
  d: Record<string, unknown>;
  /** Puesto en su lista (solo las que tienen orden). */
  o?: number | null;
  /** Secreta para todos menos el jugador de este personaje (bolsa privada, ficha oculta de la biblioteca). */
  s?: string | null;
  /** Mensaje privado: a quién va y quién lo escribe. */
  para?: string | null;
  quien?: string | null;
  /** Bestiario e instancias: qué ven los jugadores (acceso.ts). */
  acceso?: string | null;
}

/** Una fila tal como la tiene un navegador: con la versión que le dio el servidor. */
export interface FilaGuardada { f: Fila; v: number }

/** Lo que una acción cambia en una fila: crearla (`v` null), cambiar campos sueltos o borrarla. */
export interface CambioFila {
  t: NombreTabla;
  id: string;
  /** La versión de la fila sobre la que se ha hecho el cambio; null si la fila es nueva. */
  v: number | null;
  set?: Record<string, unknown>;
  unset?: string[];
  borrar?: true;
  o?: number | null;
  s?: string | null;
  para?: string | null;
  quien?: string | null;
  acceso?: string | null;
}

export const clave = (t: NombreTabla, id: string) => `${t}:${id}`;

/**
 * Una fila que llega limitada (acceso.ts: una criatura «solo de vista», una ficha oculta de otro) trae solo unos
 * campos; las reglas cuentan con otros (el nombre de una ficha, las habilidades de una criatura). Se rellenan con
 * vacíos al recibirla, y así quedan también en lo guardado del navegador: las diferencias no los mandan de vuelta.
 */
export function completar(f: Fila): Fila {
  if (f.t === 'objetos' && !('nombre' in f.d)) return { ...f, d: completarObjeto(f.d) };
  if (f.t === 'biblioteca' && !('nombre' in f.d)) return { ...f, d: { nombre: '', ...f.d } };
  if (f.t === 'bestiario' && !('habilidades' in f.d && 'botin' in f.d)) return { ...f, d: { habilidades: [], botin: [], ...f.d } };
  return f;
}

/** Sin `undefined` ni prototipos: lo mismo que viaja en JSON. */
const limpio = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

/** Reparte el estado en filas, en el orden de sus listas. */
export function repartir(e: Estado): Fila[] {
  const filas: Fila[] = [];
  const { tesoro, ...ajustes } = e.party;
  filas.push({ t: 'party', id: 'ajustes', d: limpio({ ...ajustes, version: e.version }) });
  filas.push({ t: 'party', id: 'tesoro', d: limpio({ tesoro, registroMonedas: e.registroMonedas ?? [] }) });
  // La iniciativa y los turnos del combate (iniciativa.ts; supabase/10-turnos.sql): solo mientras hay combate
  if (e.encuentro) filas.push({ t: 'party', id: 'encuentro', d: limpio(e.encuentro) as never });
  // El reloj de la campaña (reloj.ts): su propia fila, que puede cambiar cualquiera que juegue (descansar, pasar el tiempo)
  if (e.reloj) filas.push({ t: 'party', id: 'reloj', d: limpio(e.reloj) as never });
  e.personajes.forEach((p, i) => filas.push({ t: 'personajes', id: p.id, d: limpio(p) as never, o: i }));
  const bolsas = bolsasDe(e.objetos);
  const aLaVista = escenasALaVista(e);
  // Lo de dentro de una bolsa privada es secreto para todos menos su jugador (la bolsa en sí se ve); y lo oculto, sin
  // identificar o de solo algunos, según su acceso (visibilidad.ts, A1.3)
  e.objetos.forEach((o, i) => filas.push({ t: 'objetos', id: o.id, d: limpio(o) as never, o: i, ...columnasObjeto(conSitio(o, aLaVista), bolsas) }));
  (e.biblioteca ?? []).forEach((f, i) => filas.push({ t: 'biblioteca', id: f.id, d: limpio(f) as never, o: i, ...columnasFicha(f) }));
  (e.bestiario ?? []).forEach((c, i) => filas.push({ t: 'bestiario', id: c.id, d: limpio(c) as never, o: i, acceso: c.acceso ?? 'observador' }));
  for (const r of e.registro ?? []) {
    // Lo privado (un mensaje privado, una tirada pedida solo para el DM) lleva a quién va: el servidor no se lo da a otros
    filas.push({ t: 'registro', id: r.id, d: limpio(r) as never, para: privadaPara(r), quien: r.quien ?? null });
  }
  for (const p of e.peticiones ?? []) filas.push({ t: 'peticiones', id: p.id, d: limpio(p) as never });
  for (const [id, r] of Object.entries(e.records ?? {})) filas.push({ t: 'records', id, d: limpio(r) as never });
  for (const m of e.movimientos ?? []) filas.push({ t: 'movimientos', id: m.id, d: limpio(m) as never });
  (e.instancias ?? []).forEach((x, i) => filas.push({ t: 'instancias', id: x.id, d: limpio(x) as never, o: i, acceso: x.oculta ? 'ninguno' : 'observador' }));
  // El diario (diario.ts; supabase/11-documentos.sql): a quién se enseña cada documento va en sus columnas
  // (el mapa de un momento que la party no ha visto, a nadie hasta que se enseñe)
  const sinEstrenar = mapasSinEstrenar(e);
  (e.documentos ?? []).forEach((x, i) => filas.push({
    t: 'documentos', id: x.id, d: limpio(x) as never, o: i, ...(sinEstrenar.has(x.id) ? { acceso: 'ninguno', para: null } : columnasDocumento(x)),
  }));
  // El tablero (escenas.ts; supabase/16-escenas.sql): las escenas preparadas solo las ve el DM; la escena activa, en su fila
  (e.escenas ?? []).forEach((x, i) => filas.push({ t: 'escenas', id: x.id, d: limpio(x) as never, o: i, acceso: x.visible ? 'observador' : 'ninguno' }));
  if (e.mesa) filas.push({ t: 'party', id: 'mesa', d: limpio(e.mesa) as never });
  // Las fichas del tablero (fichas.ts; supabase/17-fichas.sql): la escondida, la de una escena preparada o la de una
  // criatura oculta solo la ve el DM (la misma regla que fichaALaVista)
  const ocultas = new Set((e.instancias ?? []).filter((x) => x.oculta).map((x) => x.id));
  const momentoPuesto = new Map((e.escenas ?? []).map((x) => [x.id, x.momento]));
  (e.fichas ?? []).forEach((x, i) => filas.push({
    t: 'fichas', id: x.id, d: limpio(x) as never, o: i,
    acceso: !x.oculta && aLaVista.has(x.escenaId) && !ocultas.has(x.actorId) && saleEn(x, momentoPuesto.get(x.escenaId)) ? 'observador' : 'ninguno',
  }));
  // El Atlas (atlas.ts; supabase/19-atlas.sql): mapas y marcas, una fila cada uno. Lo secreto se esconde en pantalla
  (e.atlas ?? []).forEach((x, i) => filas.push({ t: 'atlas', id: x.id, d: limpio(x) as never, o: i }));
  // El registro de PNJ de la party (conocidos.ts; supabase/20-pnj-registro.sql): a quién se enseña, en sus columnas
  (e.conocidos ?? []).forEach((x, i) => filas.push({ t: 'conocidos', id: x.id, d: limpio(x) as never, o: i, ...columnasConocido(x) }));
  // Tiendas y tratos (tiendas.ts; supabase/21-tiendas.sql): la tienda cerrada solo para el Máster; el trato, para él y quien trata
  (e.tiendas ?? []).forEach((x, i) => filas.push({ t: 'tiendas', id: x.id, d: limpio(x) as never, o: i, ...columnasTienda(x) }));
  (e.tratos ?? []).forEach((x, i) => filas.push({ t: 'tratos', id: x.id, d: limpio(x) as never, o: i, ...columnasTrato(x) }));
  // El tablero de investigación (investigacion.ts; supabase/22-investigacion.sql): tableros, pergaminos y cordeles, a la vista
  (e.investigacion ?? []).forEach((x, i) => filas.push({ t: 'investigacion', id: x.id, d: limpio(x) as never, o: i }));
  // Los cofres de botín (cofres.ts; supabase/25-cofres.sql): el que no está a la vista, solo para el Máster; lo que
  // guardan dentro, en los campos del Máster (acceso.ts, CAMPOS_DM.cofres) aunque el cofre se vea
  (e.cofres ?? []).forEach((x, i) => filas.push({ t: 'cofres', id: x.id, d: limpio(x) as never, o: i, acceso: cofreALaVista(x, aLaVista) ? 'observador' : 'ninguno' }));
  return filas;
}

const porFechaDesc = (a: Fila, b: Fila) => ((b.d.fecha as number) ?? 0) - ((a.d.fecha as number) ?? 0) || (a.id < b.id ? -1 : 1);
const porOrden = (a: Fila, b: Fila) => (a.o ?? 0) - (b.o ?? 0) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

/** Vuelve a juntar las filas en un Estado (las listas en su orden; los historiales, los últimos). */
export function juntar(filas: Iterable<Fila>): Estado {
  const de = Object.fromEntries(TABLAS.map((t) => [t, [] as Fila[]])) as Record<NombreTabla, Fila[]>;
  for (const f of filas) de[f.t]?.push(f);
  const ajustes = de.party.find((f) => f.id === 'ajustes')?.d ?? {};
  const tesoro = de.party.find((f) => f.id === 'tesoro')?.d ?? {};
  const encuentro = de.party.find((f) => f.id === 'encuentro')?.d as Encuentro | undefined;
  const reloj = de.party.find((f) => f.id === 'reloj')?.d as Estado['reloj'];
  const mesa = de.party.find((f) => f.id === 'mesa')?.d as Estado['mesa'];
  const { version, ...party } = ajustes as { version?: number } & Record<string, unknown>;
  const lista = <T>(t: NombreTabla) => [...de[t]].sort(CON_ORDEN.has(t) ? porOrden : porFechaDesc).slice(0, HISTORIALES[t] ?? Infinity).map((f) => f.d as T);
  return {
    ...(version != null ? { version } : {}),
    party: { ...(party as unknown as Omit<Party, 'tesoro'>), tesoro: (tesoro.tesoro ?? { pp: 0, po: 0, pe: 0, pa: 0, pc: 0 }) as Party['tesoro'] },
    personajes: lista('personajes'),
    objetos: lista('objetos'),
    movimientos: lista('movimientos'),
    registroMonedas: (tesoro.registroMonedas ?? []) as Estado['registroMonedas'],
    biblioteca: lista('biblioteca'),
    bestiario: lista('bestiario'),
    ...(de.instancias.length ? { instancias: lista('instancias') } : {}),
    ...(de.documentos.length ? { documentos: lista('documentos') } : {}),
    ...(encuentro ? { encuentro } : {}),
    ...(reloj ? { reloj } : {}),
    registro: lista('registro'),
    peticiones: lista('peticiones'),
    records: Object.fromEntries(de.records.map((f) => [f.id, f.d])) as unknown as Estado['records'],
    ...(de.escenas.length ? { escenas: lista('escenas') } : {}),
    ...(mesa ? { mesa } : {}),
    ...(de.fichas.length ? { fichas: lista('fichas') } : {}),
    ...(de.atlas.length ? { atlas: lista('atlas') } : {}),
    ...(de.conocidos.length ? { conocidos: lista('conocidos') } : {}),
    ...(de.tiendas.length ? { tiendas: lista('tiendas') } : {}),
    ...(de.tratos.length ? { tratos: lista('tratos') } : {}),
    ...(de.investigacion.length ? { investigacion: lista('investigacion') } : {}),
    ...(de.cofres.length ? { cofres: lista('cofres') } : {}),
  };
}

const COLUMNAS = ['s', 'para', 'quien', 'acceso'] as const;
const igual = igualDatos;

/**
 * Qué filas cambian de `antes` (lo que el navegador tiene, con sus versiones) a `despues` (repartir del estado tras la
 * acción). Las nuevas van enteras; las que cambian, solo los campos que cambian, así dos jugadores que tocan campos
 * distintos de la misma fila no se pisan (si chocan las versiones, se repite la acción sobre lo nuevo). Una entrada
 * que se cae de un historial al anotar otra no se borra: solo al vaciarlo (`borrarHistoriales`).
 */
export function diferencias(antes: Map<string, FilaGuardada>, despues: Fila[], o: { borrarHistoriales?: boolean } = {}): CambioFila[] {
  const cambios: CambioFila[] = [];
  const vistas = new Set<string>();
  let siguienteOrden = Math.max(-1, ...[...antes.values()].map((x) => x.f.o ?? -1)) + 1;
  for (const f of despues) {
    const k = clave(f.t, f.id);
    vistas.add(k);
    const a = antes.get(k);
    const columnas = Object.fromEntries(COLUMNAS.filter((c) => f[c] !== undefined).map((c) => [c, f[c] ?? null]));
    if (!a) {
      cambios.push({ t: f.t, id: f.id, v: null, set: f.d, ...columnas, ...(CON_ORDEN.has(f.t) ? { o: siguienteOrden++ } : {}) });
      continue;
    }
    const set: Record<string, unknown> = {};
    const unset: string[] = [];
    for (const c of new Set([...Object.keys(a.f.d), ...Object.keys(f.d)])) {
      if (!(c in f.d)) unset.push(c);
      else if (!igual(a.f.d[c], f.d[c])) set[c] = f.d[c];
    }
    const colCambia = COLUMNAS.filter((c) => f[c] !== undefined && (a.f[c] ?? null) !== (f[c] ?? null));
    if (!Object.keys(set).length && !unset.length && !colCambia.length) continue;
    cambios.push({
      t: f.t, id: f.id, v: a.v,
      ...(Object.keys(set).length ? { set } : {}), ...(unset.length ? { unset } : {}),
      ...Object.fromEntries(colCambia.map((c) => [c, f[c] ?? null])),
    });
  }
  for (const [k, a] of antes) {
    if (vistas.has(k)) continue;
    if (HISTORIALES[a.f.t] && !o.borrarHistoriales) continue;
    cambios.push({ t: a.f.t, id: a.f.id, v: a.v, borrar: true });
  }
  return cambios;
}

/**
 * Lo que se manda al servidor por una acción: las filas que cambian de `filas` a `nuevo`. `base` es el estado sobre el que se
 * hizo, que al leerse se pone al día (migrar, sincronizarBiblioteca). Esa puesta al día la guarda el DM con lo que haga; un
 * jugador manda solo lo que cambia SU acción: si no, la fila de otro retocada al leer haría que el servidor le rechazara todo.
 */
export function cambiosDeAccion(filas: Map<string, FilaGuardada>, base: Estado, nuevo: Estado, a: { tipo: string; quien: { rol: { tipo: string } | null } }): CambioFila[] {
  const despues = repartir(nuevo), cambios = diferencias(filas, despues, { borrarHistoriales: a.tipo === 'vaciar-registro' });
  if (a.quien.rol?.tipo === 'dm' || !cambios.length) return cambios;
  const mapa = (l: Fila[]) => new Map(l.map((f) => [clave(f.t, f.id), f]));
  const antes = mapa(repartir(base)), luego = mapa(despues);
  const suyos = cambios.filter((c) => {
    const x = antes.get(clave(c.t, c.id)), y = luego.get(clave(c.t, c.id));
    if (!x || !y) return x !== y;
    return !igual(x.d, y.d) || COLUMNAS.some((k) => (x[k] ?? null) !== (y[k] ?? null));
  });
  // La ficha de biblioteca que se le acaba de dar al leerlo a un objeto que sí cambia va con él
  const fichas = new Set(suyos.map((c) => c.set?.fichaId).filter(Boolean));
  return suyos.length === cambios.length ? cambios : cambios.filter((c) => suyos.includes(c) || (c.t === 'biblioteca' && fichas.has(c.id)));
}

/** La fila que queda tras aplicar un cambio (para tenerla al día sin volver a leerla). */
export function conCambio(a: Fila | undefined, c: CambioFila): Fila | null {
  if (c.borrar) return null;
  const d = { ...(a?.d ?? {}), ...(c.set ?? {}) };
  for (const k of c.unset ?? []) delete d[k];
  const f: Fila = { ...(a ?? { t: c.t, id: c.id }), d };
  for (const col of [...COLUMNAS, 'o'] as const) if (c[col] !== undefined) (f as unknown as Record<string, unknown>)[col] = c[col];
  return f;
}
