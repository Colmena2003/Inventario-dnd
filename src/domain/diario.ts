// El diario (docs/vtt/ANALISIS.md, A4.1): documentos del DM (lugares, PNJ, cartas, notas de la sesión) con su carpeta
// y su imagen, que se comparten con toda la party, con algunos personajes o con nadie. Como los handouts de Roll20 o
// el diario de Foundry. Solo el DM los escribe; con tablas, el servidor solo le manda cada uno a quien puede verlo
// (acceso.ts y supabase/11-documentos.sql), y sin servidor la pantalla hace lo mismo (`puedeVerDocumento`).

import { CASEROS, parsearFormula } from './dados';
import { validarRecurso } from './recursos';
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

/** Lo deja limpio: sin espacios de más, sin carpeta vacía y sin repetir personajes. */
export function limpiarDocumento(d: Documento): Documento {
  const { carpeta, imagenUrl, ...resto } = d;
  const c = carpeta?.trim();
  const lista = Array.isArray(d.compartido) ? [...new Set(d.compartido)] : d.compartido;
  return {
    ...resto, titulo: d.titulo.trim(), compartido: Array.isArray(lista) && !lista.length ? 'nadie' : lista,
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
export function puedeVerDocumento(d: Pick<Documento, 'compartido'>, esDm: boolean, personajes: string[]): boolean {
  if (esDm || d.compartido === 'todos') return true;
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

/** Columnas de su fila en tablas: `acceso` y `para` (los personajes con los que se comparte, separados por comas). */
export function columnasDocumento(d: Pick<Documento, 'compartido'>): { acceso: string; para: string | null } {
  if (d.compartido === 'todos') return { acceso: 'observador', para: null };
  return { acceso: 'ninguno', para: Array.isArray(d.compartido) && d.compartido.length ? d.compartido.join(',') : null };
}
