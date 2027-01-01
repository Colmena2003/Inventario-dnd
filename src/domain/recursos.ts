// La biblioteca de recursos (docs/vtt/ANALISIS.md, A4.2): las imágenes de la campaña (mapas, fichas, retratos) con su
// carpeta y sus etiquetas, para encontrarlas y, cuando llegue el tablero, arrastrarlas a él. Cada recurso es un
// documento del diario (diario.ts) con `recurso`: así se comparte igual (con todos, con algunos o con nadie) y, con
// tablas, va en e_documentos sin SQL nuevo. Se importan varias a la vez: el nombre sale del archivo y el tipo, de su
// tamaño. Un mapa lleva su cuadrícula: cuántos píxeles mide una casilla de 5 pies en la imagen guardada.

import { tamanoSeguro } from './imagenes';
import type { Documento, Recurso, TipoRecurso } from './tipos';
import { norm, sinAcentos } from './texto';

export const TIPOS_RECURSO: { id: TipoRecurso; texto: string; plural: string }[] = [
  { id: 'mapa', texto: 'Mapa', plural: 'Mapas' },
  { id: 'ficha', texto: 'Ficha', plural: 'Fichas' },
  { id: 'retrato', texto: 'Retrato', plural: 'Retratos' },
  { id: 'otro', texto: 'Otro', plural: 'Otros' },
];

/** Pies que mide una casilla. */
export const PIES_CASILLA = 5;
export const ETIQUETAS_MAX = 20;
export const ETIQUETA_MAX = 30;
// Lado mayor con el que se guarda un mapa (los demás, como cualquier imagen: LADO_IMAGEN) y, sin servidor, el más pequeño
// con el que cabe en el navegador: imagenes.ts (A1.10)
export { LADO_MAPA, LADO_MAPA_LOCAL } from './imagenes';

export type DocRecurso = Documento & { recurso: Recurso; imagenUrl: string };

export const esRecurso = (d: Documento): d is DocRecurso => !!d.recurso && !!d.imagenUrl;

/** «mapa_cueva-goblins.final.webp» → «Mapa cueva goblins final». */
export function nombreDeArchivo(archivo: string): string {
  const sin = archivo.replace(/\.[a-z0-9]{2,5}$/i, '').replace(/[_\-.]+/g, ' ').replace(/\s+/g, ' ').trim();
  const t = sin || 'Imagen';
  return (t.charAt(0).toLocaleUpperCase('es') + t.slice(1)).slice(0, 120);
}

/** El tipo que parece por su tamaño: grande, mapa; cuadrada y pequeña, ficha; lo demás, retrato. */
export function tipoSugerido(ancho: number, alto: number): TipoRecurso {
  const mayor = Math.max(ancho, alto), menor = Math.min(ancho, alto);
  if (mayor >= 1500) return 'mapa';
  if (menor / Math.max(1, mayor) >= 0.9) return 'ficha';
  return 'retrato';
}

/** El tamaño con el que se guarda una imagen de ese tamaño si su lado mayor no puede pasar de `lado` (como convertirImagen). */
export const tamanoGuardado = (ancho: number, alto: number, lado: number) => tamanoSeguro(ancho, alto, lado);

/** Las etiquetas escritas separadas por comas: sin espacios de más, sin vacías ni repetidas. */
export function leerEtiquetas(texto: string): string[] {
  const vistas = new Set<string>();
  const r: string[] = [];
  for (const t of texto.split(',')) {
    const x = t.trim().replace(/\s+/g, ' ').slice(0, ETIQUETA_MAX);
    const k = x.toLocaleLowerCase('es');
    if (!x || vistas.has(k)) continue;
    vistas.add(k);
    r.push(x);
  }
  return r.slice(0, ETIQUETAS_MAX);
}

/**
 * Píxeles por casilla en la imagen guardada, a partir de lo que sabe el DM: los píxeles por casilla del archivo
 * original (su «DPI» en Roll20 o Foundry), o cuántas casillas de ancho tiene el mapa.
 */
export function pxCasillaDe(r: Pick<Recurso, 'ancho' | 'anchoOriginal'>, dato: { dpi: number } | { casillasAncho: number }): number | null {
  const v = 'dpi' in dato ? dato.dpi : dato.casillasAncho;
  if (!Number.isFinite(v) || v <= 0) return null;
  const px = 'dpi' in dato ? dato.dpi * (r.ancho / Math.max(1, r.anchoOriginal ?? r.ancho)) : r.ancho / dato.casillasAncho;
  return Math.round(px * 100) / 100;
}

/** Lo que mide un mapa con cuadrícula: en casillas y en pies (redondeado a media casilla). */
export function medidas(r: Recurso): { casillas: [number, number]; pies: [number, number] } | null {
  if (!r.pxCasilla) return null;
  const c = (px: number) => Math.round((px / r.pxCasilla!) * 2) / 2;
  const casillas: [number, number] = [c(r.ancho), c(r.alto)];
  return { casillas, pies: [casillas[0] * PIES_CASILLA, casillas[1] * PIES_CASILLA] };
}

export function textoMedidas(r: Recurso): string | null {
  const m = medidas(r);
  if (!m) return null;
  const n = (x: number) => x.toLocaleString('es');
  return `${n(m.casillas[0])} × ${n(m.casillas[1])} casillas (${n(m.pies[0])} × ${n(m.pies[1])} pies)`;
}

export function validarRecurso(d: Documento): string | null {
  const r = d.recurso;
  if (!r) return null;
  if (!d.imagenUrl) return 'Un recurso necesita su imagen';
  if (!TIPOS_RECURSO.some((t) => t.id === r.tipo)) return 'Ese tipo de recurso no existe';
  const entero = (x: unknown) => Number.isInteger(x) && (x as number) > 0 && (x as number) <= 20000;
  if (!entero(r.ancho) || !entero(r.alto) || (r.anchoOriginal !== undefined && !entero(r.anchoOriginal))) return 'El tamaño de la imagen no vale';
  if (r.pxCasilla !== undefined && (!Number.isFinite(r.pxCasilla) || r.pxCasilla < 4 || r.pxCasilla > 2000)) return 'Una casilla tiene que medir entre 4 y 2000 píxeles';
  const et = r.etiquetas ?? [];
  if (!Array.isArray(et) || et.length > ETIQUETAS_MAX || et.some((x) => typeof x !== 'string' || !x.trim() || x.length > ETIQUETA_MAX)) return `Hasta ${ETIQUETAS_MAX} etiquetas de ${ETIQUETA_MAX} letras como mucho`;
  return null;
}

/** Un recurso nuevo con lo que se sabe del archivo; se comparte con nadie hasta que el DM diga otra cosa (un mapa, con todos). */
export function nuevoRecurso(id: string, archivo: string, url: string, original: { ancho: number; alto: number }, guardada: { ancho: number; alto: number }, extra: { carpeta?: string; etiquetas?: string[]; miniatura?: string; bytes?: number } = {}): DocRecurso {
  return {
    id, titulo: nombreDeArchivo(archivo), texto: '', imagenUrl: url, compartido: tipoSugerido(original.ancho, original.alto) === 'mapa' ? 'todos' : 'nadie', creado: 0, actualizado: 0,
    ...(extra.carpeta?.trim() ? { carpeta: extra.carpeta.trim() } : {}),
    recurso: {
      tipo: tipoSugerido(original.ancho, original.alto), ancho: guardada.ancho, alto: guardada.alto,
      ...(original.ancho !== guardada.ancho ? { anchoOriginal: original.ancho } : {}),
      ...(extra.etiquetas?.length ? { etiquetas: extra.etiquetas } : {}),
      ...(extra.miniatura ? { miniatura: extra.miniatura } : {}),
      ...(extra.bytes ? { bytes: extra.bytes } : {}),
    },
  };
}

export interface FiltroRecursos { tipo?: TipoRecurso | null; etiqueta?: string | null; texto?: string }

export function filtrarRecursos(docs: DocRecurso[], f: FiltroRecursos): DocRecurso[] {
  const q = norm(f.texto ?? '');
  const et = f.etiqueta?.toLocaleLowerCase('es');
  return docs.filter((d) => (!f.tipo || d.recurso.tipo === f.tipo)
    && (!et || (d.recurso.etiquetas ?? []).some((x) => x.toLocaleLowerCase('es') === et))
    && (!q || [d.titulo, d.carpeta ?? '', ...(d.recurso.etiquetas ?? [])].some((x) => sinAcentos(x).includes(q))));
}

/** Todas las etiquetas que se usan, con cuántos recursos la llevan, de más a menos. */
export function etiquetasDe(docs: DocRecurso[]): { etiqueta: string; n: number }[] {
  const m = new Map<string, { etiqueta: string; n: number }>();
  for (const d of docs) for (const e of d.recurso.etiquetas ?? []) {
    const k = e.toLocaleLowerCase('es');
    const x = m.get(k);
    if (x) x.n++; else m.set(k, { etiqueta: e, n: 1 });
  }
  return [...m.values()].sort((a, b) => b.n - a.n || a.etiqueta.localeCompare(b.etiqueta, 'es'));
}
