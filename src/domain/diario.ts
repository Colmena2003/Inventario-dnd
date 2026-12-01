// El diario (docs/vtt/ANALISIS.md, A4.1): documentos del DM (lugares, PNJ, cartas, notas de la sesión) con su carpeta
// y su imagen, que se comparten con toda la party, con algunos personajes o con nadie. Como los handouts de Roll20 o
// el diario de Foundry. Los jugadores también escriben: sus notas llevan su personaje como `autor`, son para ellos o
// para toda la party, y solo las cambia quien las escribió (y el DM, que ve todo el diario). Con tablas, el servidor
// solo le manda cada uno a quien puede verlo (acceso.ts y supabase/11-documentos.sql), y sin servidor la pantalla hace
// lo mismo (`puedeVerDocumento`).

import { CASEROS, parsearFormula } from './dados';
import { validarRecurso } from './recursos';
import type { Rol } from './roles';
import type { Documento, Estado } from './tipos';

export const TITULO_MAX = 120;
export const TEXTO_MAX = 20000;
export const CARPETA_MAX = 60;

export function validarDocumento(e: Estado, d: Documento): string | null {
  if (!d.id) return 'Documento sin id';
  if (!d.titulo.trim()) return 'Ponle un título';
  if (d.titulo.length > TITULO_MAX) return `El título no puede pasar de ${TITULO_MAX} letras`;
  if (d.texto.length > TEXTO_MAX) return `El texto no puede pasar de ${TEXTO_MAX} letras`;
  if ((d.carpeta?.length ?? 0) > CARPETA_MAX) return 'Nombre de carpeta demasiado largo';
  if (Array.isArray(d.compartido) && d.compartido.some((id) => !e.personajes.some((p) => p.id === id))) return 'Ese personaje ya no está';
  if (!Array.isArray(d.compartido) && d.compartido !== 'todos' && d.compartido !== 'nadie') return 'Con quién se comparte no es válido';
  if (d.autor && !e.personajes.some((p) => p.id === d.autor)) return 'Ese personaje ya no está';
  const r = validarRecurso(d);
  if (r) return r;
  if (d.tabla) {
    const f = d.tabla.filas;
    if (!Array.isArray(f) || !f.length || f.length > 200) return 'La tabla necesita entre 1 y 200 filas';
    if (f.some((x) => !Number.isInteger(x.desde) || !Number.isInteger(x.hasta) || x.desde > x.hasta || typeof x.texto !== 'string' || x.texto.length > 300)) return 'Hay una fila de la tabla que no vale';
    if (!parsearFormula(d.tabla.dado, CASEROS)) return 'El dado de la tabla no se entiende';
  }
  return null;
}

/**
 * Un mapa (recurso de tipo «mapa») lo ve siempre toda la party: es el fondo de las escenas del tablero y, escondido, los
 * jugadores veían la escena vacía. La dueña quitó la opción de esconderlos el 2026-12-01.
 */
export const esMapa = (d: Pick<Documento, 'recurso'>): boolean => d.recurso?.tipo === 'mapa';

/** Lo deja limpio: sin espacios de más, sin carpeta vacía y sin repetir personajes (y un mapa, para todos). */
export function limpiarDocumento(d: Documento): Documento {
  const { carpeta, imagenUrl, ...resto } = d;
  const c = carpeta?.trim();
  const lista = Array.isArray(d.compartido) ? [...new Set(d.compartido)] : d.compartido;
  return {
    ...resto, titulo: d.titulo.trim(), compartido: esMapa(d) ? 'todos' : Array.isArray(lista) && !lista.length ? 'nadie' : lista,
    ...(c ? { carpeta: c } : {}), ...(imagenUrl ? { imagenUrl } : {}),
  };
}

/** Crea o cambia un documento (conserva cuándo se creó). */
export function guardarDocumento(e: Estado, d: Documento, ahora = Date.now()): Estado {
  const lista = e.documentos ?? [];
  const antes = lista.find((x) => x.id === d.id);
  const nuevo = limpiarDocumento({ ...d, creado: antes?.creado ?? ahora, actualizado: ahora });
  return { ...e, documentos: antes ? lista.map((x) => (x.id === d.id ? nuevo : x)) : [...lista, nuevo] };
}

export const borrarDocumento = (e: Estado, id: string): Estado => ({ ...e, documentos: (e.documentos ?? []).filter((x) => x.id !== id) });

/** ¿Lo ve quien juega con esos personajes? (el DM, siempre). */
export function puedeVerDocumento(d: Pick<Documento, 'compartido' | 'recurso'>, esDm: boolean, personajes: string[]): boolean {
  if (esDm || d.compartido === 'todos' || esMapa(d)) return true;
  return Array.isArray(d.compartido) && d.compartido.some((id) => personajes.includes(id));
}

/** Las carpetas, en orden, con sus documentos (los sin carpeta, al final). */
export function porCarpetas(docs: Documento[]): { carpeta: string | null; docs: Documento[] }[] {
  const mapa = new Map<string | null, Documento[]>();
  for (const d of [...docs].sort((a, b) => a.titulo.localeCompare(b.titulo, 'es'))) {
    const k = d.carpeta ?? null;
    mapa.set(k, [...(mapa.get(k) ?? []), d]);
  }
  return [...mapa.entries()].sort(([a], [b]) => (a === null ? 1 : b === null ? -1 : a.localeCompare(b, 'es'))).map(([carpeta, docs]) => ({ carpeta, docs }));
}

// ── Las notas de los jugadores ──

/** ¿Puede cambiarlo y borrarlo? El DM, todo; un jugador, solo lo que escribió con su personaje. */
export function puedeEditarDocumento(d: Pick<Documento, 'autor'>, rol: Rol | null): boolean {
  if (rol?.tipo === 'dm') return true;
  return rol?.tipo === 'jugador' && !!d.autor && d.autor === rol.personajeId;
}

/** Con quién comparte un jugador su nota: solo con él (y el DM, que ve todo el diario) o con toda la party. */
export const COMPARTIR_NOTA: { id: 'yo' | 'todos'; texto: string }[] = [{ id: 'yo', texto: 'Solo yo' }, { id: 'todos', texto: 'Toda la party' }];
export const compartidoNota = (pj: string, con: 'yo' | 'todos'): Documento['compartido'] => (con === 'todos' ? 'todos' : [pj]);

/** Una nota nueva de un jugador, para él solo hasta que la comparta. */
export const notaNueva = (pj: string, id: string): Documento => ({ id, titulo: '', texto: '', compartido: [pj], autor: pj, creado: 0, actualizado: 0 });

/** Por qué un jugador no puede guardar ese documento (null si puede). El DM, siempre. */
export function motivoDocumento(e: Pick<Estado, 'documentos'>, rol: Rol, d: Documento): string | null {
  if (rol.tipo === 'dm') return null;
  if (rol.tipo !== 'jugador') return 'Modo espectador: solo puedes mirar';
  const antes = (e.documentos ?? []).find((x) => x.id === d.id);
  if (antes && antes.autor !== rol.personajeId) return 'Eso del diario no es tuyo: solo lo cambia quien lo escribió';
  if (d.autor !== rol.personajeId) return 'Tus notas del diario van con tu personaje';
  if (d.recurso) return 'Los mapas y recursos los sube el DM';
  const ok = d.compartido === 'todos' || (Array.isArray(d.compartido) && d.compartido.length === 1 && d.compartido[0] === rol.personajeId);
  return ok ? null : 'Tus notas son para ti o para toda la party';
}

export function motivoBorrarDocumento(e: Pick<Estado, 'documentos'>, rol: Rol, id: string): string | null {
  const d = (e.documentos ?? []).find((x) => x.id === id);
  if (!d || puedeEditarDocumento(d, rol)) return null;
  return 'Eso del diario no es tuyo: solo lo borra quien lo escribió';
}

/** Columnas de su fila en tablas: `acceso` y `para` (los personajes con los que se comparte, separados por comas). */
export function columnasDocumento(d: Pick<Documento, 'compartido' | 'recurso'>): { acceso: string; para: string | null } {
  if (d.compartido === 'todos' || esMapa(d)) return { acceso: 'observador', para: null };
  return { acceso: 'ninguno', para: Array.isArray(d.compartido) && d.compartido.length ? d.compartido.join(',') : null };
}
